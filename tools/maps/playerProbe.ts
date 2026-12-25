/**
 * Sonda gracza: prawdziwy PlayerController w świecie fizyki pokoju (RoomScene bez modeli i wrogów)
 * eksploruje mapę makroakcjami (chód, skok, podwójny skok ze zrywem) i zapisuje, dokąd dotarł.
 * Wykrywa upadki poza mapę, ucieczki poza obrys, pułapki bez wyjścia i nieosiągalne podłogi.
 */
import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import { Scene } from 'three';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import type { InputSnapshot } from '../../src/core/input';
import { CollisionGroup, interactionGroups } from '../../src/physics';
import { PlayerController } from '../../src/player/playerController';
import { RoomScene } from '../../src/scenes/roomScene';
import { roomTestRun } from '../../src/scenes/roomTest';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import type { RoomDefinition } from '../../src/world/roomSchema';
import { hubRoom } from './hubRoom';
import { missionRoom } from './missionRoom';
import waves from '../../src/data/waves/roomTest.json';

type P = { x: number; y: number; z: number };
export interface ProbeOptions {
  /** Bok komórki eksploracji (m). */
  cellM?: number;
  /** Z podwójnym skokiem i zrywem (talenty, implanty). */
  advanced?: boolean;
  maxCells?: number;
  /** Punkt, do którego wypisać drogę dojścia (diagnostyka ucieczek i pułapek). */
  trace?: P;
}
export interface ProbeResult {
  id: string;
  cells: P[];
  walked: P[];
  falls: { from: P; at: P }[];
  outside: P[];
  traps: P[];
  unreachable: P[];
  navOnly: P[];
  playerOnly: P[];
  spawnIssues: string[];
  route?: P[];
}

const HALF = tuning.player.capsuleHeight / 2 + tuning.player.controllerOffset;
const round = (p: P): P => ({
  x: +p.x.toFixed(2),
  y: +p.y.toFixed(2),
  z: +p.z.toFixed(2),
});

/** Pokój z prawdziwymi kolizjami sceny (drzwi, windy, skrzynie, ściany kuloodporne), bez wrogów. */
export async function openRoom(id: string) {
  const mission = missionRoom(id);
  const room = structuredClone(
    mission?.room ?? (id === 'hideout' ? hubRoom() : roomDefinitions.get(id)!),
  ) as RoomDefinition;
  delete room.bossEnemy;
  const params = new URLSearchParams({ seed: 'probe' });
  const scene = new RoomScene(
    room,
    roomTestRun(room, params),
    { ...waves, spawnPoints: room.spawnPoints, waves: [] } as never,
    { manualEncounter: true, loadModels: false },
  );
  const bus = new EventBus();
  await scene.init(
    {
      bus,
      commands: new CommandRegistry(),
      rng: new Rng('probe'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: false,
    } as never,
    new Scene(),
  );
  return { room, scene, seeds: mission?.seeds ?? [], mission: !!mission };
}

/** Kontroler gracza sondy w świecie pokoju; właściwy gracz sceny stoi z dala od mapy. */
function probePlayer(
  room: RoomDefinition,
  scene: RoomScene,
  advanced: boolean,
) {
  // Pola prywatne: narzędzie diagnostyczne, nie kod gry.
  const { world, player: resident } = scene as unknown as {
    world: World;
    player: PlayerController;
  };
  resident.teleport({ x: 0, y: 900, z: 0 });
  const player = new PlayerController(
    99_999 as never,
    world,
    { bus: new EventBus(), tuning: structuredClone(tuning) } as never,
    { ...room.playerSpawn, y: room.playerSpawn.y + HALF },
    { mouseSensitivity: 1 },
    advanced ? ({ extraJumps: 1 } as never) : {},
  );
  world.step();
  // Świat stoi (same bryły statyczne), więc zamiast pełnego kroku Rapiera wystarcza przenieść kapsułę.
  const body = (player as unknown as { body: RigidBody }).body;
  const tick = (input: InputSnapshot) => {
    player.step(SIM_DT, input);
    body.setTranslation(body.nextTranslation(), false);
    world.propagateModifiedBodyPositionsToColliders();
  };
  return { world, player, tick };
}

const none = {
  held: new Set<never>(),
  pressed: new Set<never>(),
  released: new Set<never>(),
  lookDelta: { x: 0, y: 0 },
} as unknown as InputSnapshot;

/**
 * Próba podłóg: gracz stoi, a potem idzie dokładnie po przekątnych i osiach każdej płyty. To jedyne
 * miejsca, w których rzut kształtu Rapiera zawodzi (`src/physics/moveGuard.ts`), a sonda z siatki
 * komórek trafia w nie tylko przypadkiem.
 */
export async function probeFloors(id: string, stepM = 0.5) {
  const { room, scene } = await openRoom(id);
  const { world, player, tick } = probePlayer(room, scene, false);
  const lost: { at: P; block: P; walking: boolean }[] = [];
  let tested = 0;
  const groups = interactionGroups(CollisionGroup.Player, CollisionGroup.World);
  const flags = QueryFilterFlags.EXCLUDE_SENSORS | QueryFilterFlags.ONLY_FIXED;
  for (const block of room.blocks) {
    const { size, position, rotation } = block;
    if (Math.min(size.x, size.z) < 2 || rotation?.x || rotation?.z) continue;
    const top = position.y + size.y / 2;
    const turn = rotation?.y ?? 0;
    const lines = [
      [1, 1],
      [1, -1],
      [1, 0],
      [0, 1],
    ] as const;
    for (const [lx, lz] of lines) {
      const half = Math.hypot((lx * size.x) / 2, (lz * size.z) / 2);
      const dx = (lx * size.x) / 2 / half;
      const dz = (lz * size.z) / 2 / half;
      const dir = {
        x: dx * Math.cos(turn) + dz * Math.sin(turn),
        z: -dx * Math.sin(turn) + dz * Math.cos(turn),
      };
      let n = 0;
      for (let d = -half + 0.4; d < half - 0.4; d += stepM) {
        const shift = [0, 1e-5, 1e-4, 1e-3][n++ % 4]!;
        const at = {
          x: position.x + dir.x * d + shift,
          y: top,
          z: position.z + dir.z * d,
        };
        const center = { ...at, y: top + HALF + 0.001 };
        // Tylko wolne miejsca, w których tę płytę naprawdę czuć pod nogami.
        let blocked = false;
        for (const side of [-1, 0, 1]) {
          const hit = world.projectPoint(
            {
              ...center,
              y:
                center.y +
                side *
                  (tuning.player.capsuleHeight / 2 -
                    tuning.player.capsuleRadius),
            },
            true,
            flags,
            groups,
          );
          if (!hit) continue;
          const gap = Math.hypot(
            hit.point.x - center.x,
            hit.point.y - center.y - side * 0.55,
            hit.point.z - center.z,
          );
          if (hit.isInside || gap < tuning.player.capsuleRadius) blocked = true;
        }
        const ground = world.castRay(
          new Ray(center, { x: 0, y: -1, z: 0 }),
          HALF + 0.05,
          true,
          flags,
          groups,
        );
        if (blocked || !ground) continue;
        tested++;
        for (const walking of [false, true]) {
          player.teleport(center);
          const yaw = Math.atan2(-dir.x, -dir.z);
          for (let i = 0; i < (walking ? 20 : 60); i++) {
            tick(
              walking
                ? ({
                    ...none,
                    held: new Set(['moveForward']),
                    lookDelta: {
                      x:
                        (player.getState().yaw - yaw) /
                        tuning.player.lookSensitivity,
                      y: 0,
                    },
                  } as unknown as InputSnapshot)
                : none,
            );
            const now = player.getState();
            // Stopy pod wierzchem płyty, a płyta wciąż pod środkiem gracza: przeleciał przez nią.
            const x = now.position.x - position.x;
            const z = now.position.z - position.z;
            const lx2 = x * Math.cos(turn) - z * Math.sin(turn);
            const lz2 = x * Math.sin(turn) + z * Math.cos(turn);
            if (
              now.position.y - HALF < top - 0.06 &&
              Math.abs(lx2) < size.x / 2 &&
              Math.abs(lz2) < size.z / 2
            ) {
              lost.push({ at: round(at), block: round(position), walking });
              break;
            }
          }
        }
      }
    }
  }
  scene.dispose();
  return { id, tested, lost };
}

export async function probe(
  id: string,
  { cellM = 1, advanced = false, maxCells = 20000, trace }: ProbeOptions = {},
): Promise<ProbeResult> {
  const { room, scene, seeds, mission } = await openRoom(id);
  const { player, tick } = probePlayer(room, scene, advanced);
  // Areny bossów nie mają `walkable`: podłogą jest każda płyta z wierzchem na wysokości startu.
  const marked = room.blocks.filter((b) => b.walkable);
  const floors = marked.length
    ? marked
    : room.blocks.filter(
        (b) =>
          Math.abs(b.position.y + b.size.y / 2 - room.playerSpawn.y) < 0.01,
      );
  // Misja oznacza `walkable` tylko tam, gdzie chodzą wrogowie; upadek to dopiero zejście pod wszystkie bryły.
  const lowest = mission
    ? Math.min(...room.blocks.map((b) => b.position.y - b.size.y / 2)) + 2.5
    : Math.min(
        room.playerSpawn.y,
        ...floors.map((b) => b.position.y + b.size.y / 2),
      );
  const bounds = {
    minX: Math.min(...floors.map((b) => b.position.x - b.size.x / 2)),
    maxX: Math.max(...floors.map((b) => b.position.x + b.size.x / 2)),
    minZ: Math.min(...floors.map((b) => b.position.z - b.size.z / 2)),
    maxZ: Math.max(...floors.map((b) => b.position.z + b.size.z / 2)),
  };
  const key = (p: P) =>
    `${Math.floor(p.x / cellM)}:${Math.round(p.y * 2)}:${Math.floor(p.z / cellM)}`;
  const feet = (p: P): P => ({ x: p.x, y: p.y - HALF, z: p.z });
  const cells = new Map<string, P>();
  const edges = new Map<string, Set<string>>();
  const parents = new Map<string, string>();
  const walkedKeys = new Set<string>();
  const queue: { k: string; walk: boolean }[] = [];
  const falls: { from: P; at: P }[] = [];
  const visit = (from: string | null, p: P, walk: boolean) => {
    const k = key(p);
    if (from && from !== k) {
      (edges.get(from) ?? edges.set(from, new Set()).get(from)!).add(k);
    }
    const isNew = !cells.has(k);
    if (isNew) {
      cells.set(k, p);
      if (from) parents.set(k, from);
    }
    const promoted = walk && !walkedKeys.has(k);
    if (promoted) walkedKeys.add(k);
    if (isNew || promoted) queue.push({ k, walk });
    return k;
  };
  const place = (p: P) =>
    player.teleport({ x: p.x, y: p.y + HALF + 0.01, z: p.z });
  const yawTo = (yaw: number) => ({
    x: (player.getState().yaw - yaw) / tuning.player.lookSensitivity,
    y: 0,
  });
  const settle = () => {
    for (let i = 0; i < 6; i++) tick(none);
  };
  place(room.playerSpawn);
  settle();
  const starts = [visit(null, feet(player.getState().position), true)];
  for (const seed of seeds) {
    place(seed);
    settle();
    starts.push(visit(null, feet(player.getState().position), true));
  }
  /** Makroakcja: kierunek, skok, liczba kroków. Zwraca, czy gracz wylądował. */
  const act = (
    from: string,
    p: P,
    yaw: number,
    mode: 'walk' | 'jump' | 'double',
    walk: boolean,
  ) => {
    place(p);
    tick(none);
    let last = from;
    const maxSteps = mode === 'walk' ? 14 : 240;
    for (let i = 0; i < maxSteps; i++) {
      const pressed = new Set<string>();
      if (mode !== 'walk' && i === 0) pressed.add('jump');
      if (mode === 'double' && i === 22) pressed.add('jump');
      if (mode === 'double' && i === 40) pressed.add('dash');
      tick({
        ...none,
        held: new Set(
          mode === 'walk' ? ['moveForward'] : ['moveForward', 'sprint'],
        ),
        pressed,
        lookDelta: yawTo(yaw),
      } as unknown as InputSnapshot);
      const s = player.getState();
      const at = feet(s.position);
      if (at.y < lowest - 3) {
        if (falls.length < 400) falls.push({ from: round(p), at: round(at) });
        return;
      }
      if (s.grounded) {
        const onWalk = walk && mode === 'walk';
        if (mode === 'walk' || i > 3) last = visit(last, at, onWalk);
        if (mode !== 'walk' && i > 3) return;
      }
    }
    // Zejście z krawędzi: dokończ lot bez sterowania.
    for (let i = 0; i < 180 && !player.getState().grounded; i++) {
      tick(none);
      const at = feet(player.getState().position);
      if (at.y < lowest - 3) {
        if (falls.length < 400) falls.push({ from: round(p), at: round(at) });
        return;
      }
    }
    if (player.getState().grounded)
      visit(last, feet(player.getState().position), false);
  };
  const doneWalk = new Set<string>();
  const doneJump = new Set<string>();
  while (queue.length && cells.size < maxCells) {
    const { k, walk } = queue.shift()!;
    const p = cells.get(k)!;
    if (!doneWalk.has(k) || walk) {
      doneWalk.add(k);
      for (let i = 0; i < 8; i++)
        act(k, p, (i * Math.PI) / 4, 'walk', walkedKeys.has(k));
    }
    if (!doneJump.has(k)) {
      doneJump.add(k);
      for (let i = 0; i < 8; i++) {
        act(k, p, (i * Math.PI) / 4, 'jump', false);
        if (advanced) act(k, p, (i * Math.PI) / 4 + 0.2, 'double', false);
      }
    }
  }
  // Pułapki: komórki, z których nie da się wrócić do startu.
  const reverse = new Map<string, string[]>();
  for (const [a, set] of edges)
    for (const b of set) (reverse.get(b) ?? reverse.set(b, []).get(b)!).push(a);
  const back = new Set(starts);
  const stack = [...starts];
  while (stack.length)
    for (const prev of reverse.get(stack.pop()!) ?? [])
      if (!back.has(prev)) {
        back.add(prev);
        stack.push(prev);
      }
  const traps = [...cells]
    .filter(([k]) => !back.has(k))
    .map(([, p]) => round(p));
  const outside = [...cells.values()]
    .filter(
      (p) =>
        p.x < bounds.minX ||
        p.x > bounds.maxX ||
        p.z < bounds.minZ ||
        p.z > bounds.maxZ,
    )
    .map(round);
  // Nawigacja wrogów kontra gracz.
  const near = new Set<string>();
  for (const p of cells.values())
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        near.add(
          `${Math.floor(p.x) + dx}:${Math.round(p.y)}:${Math.floor(p.z) + dz}`,
        );
  const unreachable: P[] = [];
  const spawnIssues: string[] = [];
  const playerOnly: P[] = [];
  const navOnly: P[] = [];
  if (room.arena) {
    const nav = new ArenaNavigation(room);
    for (const s of room.spawnPoints) {
      const at = { x: s.x, y: s.y ?? room.playerSpawn.y, z: s.z };
      const last = nav.path(at, room.playerSpawn).at(-1);
      if (
        !last ||
        Math.hypot(last.x - room.playerSpawn.x, last.z - room.playerSpawn.z) > 2
      )
        spawnIssues.push(`spawn ${at.x},${at.y},${at.z} bez trasy do startu`);
      if (
        ![...cells.values()].some(
          (c) =>
            Math.hypot(c.x - at.x, c.z - at.z) < 1.5 &&
            Math.abs(c.y - at.y) < 0.8,
        )
      )
        spawnIssues.push(
          `spawn ${at.x},${at.y},${at.z} nieosiągalny dla gracza`,
        );
    }
    for (const k of walkedKeys) {
      const p = cells.get(k)!;
      const last = nav.path(room.playerSpawn, p).at(-1);
      const d = last ? Math.hypot(last.x - p.x, last.z - p.z) : 99;
      if (d > 2 || Math.abs((last?.y ?? 99) - p.y) > 1.2)
        playerOnly.push(round(p));
    }
  }
  // Podłogi `walkable` ≥ 1 m² z miejscem na kapsułę, na które gracz nie wszedł.
  for (const f of floors) {
    if (f.rotation?.x || f.rotation?.z || f.size.x < 1 || f.size.z < 1)
      continue;
    const top = f.position.y + f.size.y / 2;
    for (
      let x = f.position.x - f.size.x / 2 + 0.5;
      x < f.position.x + f.size.x / 2;
      x++
    )
      for (
        let z = f.position.z - f.size.z / 2 + 0.5;
        z < f.position.z + f.size.z / 2;
        z++
      ) {
        if (near.has(`${Math.floor(x)}:${Math.round(top)}:${Math.floor(z)}`))
          continue;
        const blocked = room.blocks.some(
          (b) =>
            b !== f &&
            Math.abs(b.position.x - x) < b.size.x / 2 + 0.35 &&
            Math.abs(b.position.z - z) < b.size.z / 2 + 0.35 &&
            b.position.y - b.size.y / 2 < top + 1.8 &&
            b.position.y + b.size.y / 2 > top + 0.05,
        );
        if (!blocked) unreachable.push(round({ x, y: top, z }));
      }
  }
  let route: P[] | undefined;
  if (trace) {
    const near = [...cells].sort(
      ([, a], [, b]) =>
        Math.hypot(a.x - trace.x, a.y - trace.y, a.z - trace.z) -
        Math.hypot(b.x - trace.x, b.y - trace.y, b.z - trace.z),
    )[0]![0];
    route = [];
    for (let k: string | undefined = near; k; k = parents.get(k))
      route.unshift(round(cells.get(k)!));
  }
  const result: ProbeResult = {
    ...(route ? { route } : {}),
    id,
    cells: [...cells.values()].map(round),
    walked: [...walkedKeys].map((k) => round(cells.get(k)!)),
    falls,
    outside,
    traps,
    unreachable,
    navOnly,
    playerOnly,
    spawnIssues,
  };
  scene.dispose();
  return result;
}
