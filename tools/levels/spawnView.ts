/**
 * Czy wrogowie misji mają gdzie pojawić się poza wzrokiem gracza: dla każdego spotkania ustawia gracza
 * tam, gdzie spotkanie się zaczyna, i pyta tym samym testem co gra (`outOfView`) o każdy punkt spawnu.
 */
import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { World } from '@dimforge/rapier3d-compat';
import { tuning } from '../../src/core/tuning';
import { CollisionGroup, interactionGroups } from '../../src/physics';
import { outOfView } from '../../src/world/arenaSpawns';
import { levelDefinitions } from '../../src/world/levels';
import type { RoomScene } from '../../src/scenes/roomScene';

type P = { x: number; y: number; z: number };
export interface SightRow {
  id: string;
  /** Udział ujęć, w których choć jeden punkt jest niewidoczny. */
  covered: number;
  /** Dla każdego punktu: w ilu ujęciach jest niewidoczny. */
  points: { at: P; hidden: number }[];
  poses: number;
  bad: string[];
}

const EYE = 1.6;
const TURN = [0, 45, 90, 135, 180, 225, 270, 315];

type OpenRoom = (id: string) => Promise<{ scene: RoomScene }>;

/** Test widoczności z gry dla dowolnej pozy gracza w poziomie `id`. */
async function eyes(openRoom: OpenRoom, id: string) {
  const { scene } = await openRoom(id);
  const { world } = scene as unknown as { world: World };
  world.step();
  const groups = interactionGroups(CollisionGroup.Player, CollisionGroup.World);
  const cast = (o: P, d: P, length: number) =>
    world.castRay(
      new Ray(o, d),
      length,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS | QueryFilterFlags.ONLY_FIXED,
      groups,
    )?.timeOfImpact ?? null;
  const unseen = (feet: P, deg: number) => {
    const yaw = (deg * Math.PI) / 180;
    return outOfView(
      {
        origin: { ...feet, y: feet.y + EYE },
        dir: { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) },
        yaw,
        pitch: 0,
        fovDeg: tuning.camera.fov,
        aspect: 16 / 9,
      },
      tuning.arena.waveSpawnSightHeightM,
      cast,
    );
  };
  return { unseen, dispose: () => scene.dispose() };
}

/** Spotkanie, które zaczyna się wszędzie w poziomie (obrona), sprawdza się z całej jego podłogi. */
const everywhere = (length: number) => length > 60;

export async function spawnSight(
  openRoom: OpenRoom,
  id: string,
  floor: P[] = [],
): Promise<SightRow[]> {
  const level = [...levelDefinitions.values()].find((l) =>
    l.id.startsWith(id),
  )!;
  const { unseen, dispose } = await eyes(openRoom, id);
  const minM = tuning.missions.spawnMinM;
  const rows = level.encounters.map((e) => {
    const zone = e.zone as { position: P; size?: P; radiusM?: number };
    const length = zone.size?.x ?? (zone.radiusM ?? 4) * 2;
    const all = everywhere(length);
    const feet = all
      ? floor
      : [0, 5, 10].flatMap((dx) =>
          [-4, 0, 4].map((z) => ({
            x: zone.position.x - length / 2 + dx,
            y: 0,
            z: (zone.position.z ?? 0) + z,
          })),
        );
    const points = e.spawnPoints.map((p) => ({
      at: { x: p.x, y: e.spawnHeightM ?? p.y ?? 0, z: p.z },
      hidden: 0,
    }));
    let covered = 0,
      poses = 0;
    const bad: string[] = [];
    for (const f of feet)
      for (const deg of all ? TURN : [-60, -90, -120]) {
        const hidden = unseen(f, deg);
        poses++;
        const ok = points.filter(
          ({ at }) =>
            Math.hypot(at.x - f.x, at.y - f.y, at.z - f.z) >= minM &&
            hidden(at),
        );
        for (const p of ok) p.hidden++;
        if (ok.length) covered++;
        else bad.push(`(${f.x}; ${f.z}) ${deg}°`);
      }
    return { id: e.id, covered: covered / poses, points, poses, bad };
  });
  dispose();
  return rows;
}

/** Najlepsze miejsca na spawny: kolejno te, które pokrywają najwięcej ujęć jeszcze bez ukrytego punktu. */
export async function suggest(
  openRoom: OpenRoom,
  id: string,
  floor: P[],
  own: P[],
  candidates: P[],
  count = 6,
) {
  const { unseen, dispose } = await eyes(openRoom, id);
  const minM = tuning.missions.spawnMinM;
  const poses = floor.flatMap((f) =>
    TURN.map((deg) => ({ f, hidden: unseen(f, deg) })),
  );
  const cover = (at: P) =>
    poses.map(
      ({ f, hidden }) =>
        Math.hypot(at.x - f.x, at.y - f.y, at.z - f.z) >= minM && hidden(at),
    );
  let open = poses.map(() => true);
  for (const at of own) {
    const c = cover(at);
    open = open.map((o, i) => o && !c[i]);
  }
  const pool = candidates.map((at) => ({ at, c: cover(at) }));
  const left = () => open.filter(Boolean).length / poses.length;
  const picks: { at: P | null; own: number; left: number }[] = [
    { at: null, own: 0, left: left() },
  ];
  for (let n = 0; n < count; n++) {
    let best = pool[0]!,
      gain = -1;
    for (const p of pool) {
      const g = p.c.filter((v, i) => v && open[i]).length;
      if (g > gain) [best, gain] = [p, g];
    }
    open = open.map((o, i) => o && !best.c[i]);
    picks.push({
      at: best.at,
      own: best.c.filter(Boolean).length / poses.length,
      left: left(),
    });
  }
  dispose();
  return picks;
}
