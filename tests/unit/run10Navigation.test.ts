import { readFile } from 'node:fs/promises';
import {
  Box3,
  BoxGeometry,
  DoubleSide,
  Euler,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector3,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { tuning } from '../../src/core/tuning';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { initPhysics } from '../../src/physics';
import { PlayerController } from '../../src/player/playerController';
import { blockCollider, blockQuaternion } from '../../src/scenes/staticBlocks';
import { coverBounds } from './runCoverBounds';
const room = roomDefinitions.get('run10')!;
const nav = new ArenaNavigation(room);
const point = (x: number, z: number, y = 0) => ({ x, y, z });
function reach(a: ReturnType<typeof point>, b: ReturnType<typeof point>) {
  const path = nav.path(a, b),
    arrived = path.at(-2);
  expect(arrived, JSON.stringify([a, b])).toBeDefined();
  expect(
    Math.hypot(arrived!.x - b.x, arrived!.z - b.z),
    JSON.stringify(b),
  ).toBeLessThan(1);
  expect(arrived!.y).toBeCloseTo(b.y, 1);
  return path;
}
it('łączy start z bramą wyjścia i osiemnastoma spawnami', () => {
  expect(room.spawnPoints).toHaveLength(18);
  for (const p of [...room.spawnPoints, point(14, -41.5)])
    reach(room.playerSpawn, point(p.x, p.z, 'y' in p ? (p.y ?? 0) : 0));
});
it('zasłania sylwetki spawnów od punktu startu i bramy wejściowej', async () => {
  const visible = room.blocks.filter(
    (b) => b.visible !== false && b.material !== 'glass_clear',
  );
  const names = new Set(
    [...visible, ...room.decor!].flatMap((b) => (b.model ? [b.model] : [])),
  );
  const loader = new GLTFLoader();
  const models = new Map(
    await Promise.all(
      [...names].map(async (name) => {
        const raw = await readFile(`public/assets/models/city/${name}.glb`);
        const { scene } = await loader.parseAsync(
          Uint8Array.from(raw).buffer,
          '',
        );
        return [name, scene] as const;
      }),
    ),
  );
  const opaque = new MeshBasicMaterial({ side: DoubleSide });
  const solids = visible.map((b) => {
    const r = new Euler(b.rotation?.x, b.rotation?.y, b.rotation?.z);
    const node = b.model
      ? models.get(b.model)!.clone()
      : new Mesh(new BoxGeometry(b.size.x, b.size.y, b.size.z), opaque);
    node.position.copy(b.position);
    node.rotation.copy(r);
    if (b.model)
      node.position.add(new Vector3(0, -b.size.y / 2, 0).applyEuler(r));
    return node;
  });
  for (const d of room.decor!) {
    const node = models.get(d.model)!.clone();
    node.position.copy(d.position);
    node.rotation.y = d.yaw ?? 0;
    node.scale.setScalar(d.scale ?? 1);
    solids.push(node);
  }
  const obstructions = solids.map((node) => {
    node.updateMatrixWorld(true);
    return { node, bounds: new Box3().setFromObject(node, true) };
  });
  const entry = room.doors.find((door) => door.role === 'entry')!;
  const ray = new Raycaster();
  for (const origin of [
    room.playerSpawn,
    { ...entry.position, y: entry.position.y - entry.size.y / 2 },
  ]) {
    const eye = new Vector3().copy(origin);
    eye.y += tuning.player.eyeHeight;
    for (const p of room.spawnPoints) {
      const feet = new Vector3(p.x, p.y ?? 0, p.z);
      const left = feet
        .clone()
        .sub(eye)
        .setY(0)
        .normalize()
        .cross(new Vector3(0, 1, 0));
      for (const y of [0.6, 1.2, 1.65]) {
        for (const x of [-0.22, 0, 0.22]) {
          const direction = feet
            .clone()
            .add(new Vector3(0, y, 0))
            .addScaledVector(left, x)
            .sub(eye);
          ray.far = direction.length() - 0.001;
          ray.set(eye, direction.normalize());
          expect(
            obstructions.some(
              ({ node, bounds }) =>
                ray.ray.intersectsBox(bounds) &&
                ray.intersectObject(node).length > 0,
            ),
            JSON.stringify({ origin, p, x, y }),
          ).toBe(true);
        }
      }
    }
  }
});
it('prowadzi przez oba progi na podesty przedsionków', () => {
  reach(room.playerSpawn, point(0, 42.8));
  reach(room.playerSpawn, point(14, -42.8));
});
it('generator opisuje sześć stref hali', async () => {
  const generators = import.meta.glob<() => {
    metadata: { zones: { name: string }[] };
  }>('../../tools/arenas/run/run10.mjs', { import: 'default' });
  const build = await generators['../../tools/arenas/run/run10.mjs']!();
  const names = build().metadata.zones.map((zone) => zone.name);
  expect(names).toEqual([
    'Doki załadunkowe',
    'Aleje wysokiego składu',
    'Niski skład',
    'Obozowisko',
    'Biuro na antresoli',
    'Kapliczka i wyłamana klatka',
  ]);
});

it('dochodzi na oba podesty doków od strony ramp i schodów', () => {
  for (const side of [-1, 1]) {
    const ramp = reach(point(side * 27.6, 32), point(side * 27.6, 39.4, 1.2));
    expect(ramp.some((p) => p.y > 0.3 && p.y < 0.9)).toBe(true);
    const stairs = reach(point(side * 6.7, 40.2), point(side * 9.5, 40.2, 1.2));
    expect(stairs.some((p) => p.y > 0.1 && p.y < 1.2)).toBe(true);
  }
});
it('ma w każdej strefie co najmniej dwa spawny', () => {
  const inside = (p: { x: number; z: number }, r: number[]) =>
    p.x >= r[0]! && p.x <= r[1]! && p.z >= r[2]! && p.z <= r[3]!;
  for (const [name, r] of [
    ['H1', [-30, 30, 18, 42]],
    ['H2', [-30, -12, -24, 18]],
    ['H3', [12, 30, -24, 18]],
    ['H4', [-12, 12, -6, 12]],
    ['H5', [-30, -8, -42, -24]],
    ['H6', [0, 30, -42, -24]],
  ] as const) {
    const n = room.spawnPoints.filter((p) => inside(p, [...r])).length;
    expect(n, name).toBeGreaterThanOrEqual(2);
  }
});
it('wchodzi na antresolę obojgiem schodów i dochodzi do obu końców pomostu', () => {
  const up = (a: ReturnType<typeof point>) => {
    const path = reach(room.playerSpawn, a);
    expect(path.some((p) => p.y > 3.9)).toBe(true);
  };
  const deckSpawn = room.spawnPoints.find((p) => p.y === 4.2)!;
  up(point(deckSpawn.x, deckSpawn.z, 4.2));
  // Schody od strony H6: dojście z posadzki przy x = −5 na pokład przy x = −13.
  const east = reach(point(-4.5, -33), point(-13, -33, 4.2));
  expect(east.some((p) => p.y > 2 && p.y < 3.9)).toBe(true);
  const south = reach(point(-16, -19.2), point(-16, -27.6, 4.2));
  expect(south.some((p) => p.y > 2 && p.y < 3.9)).toBe(true);
  // Północny odcinek pomostu: z antresoli i schodami z południa.
  reach(point(-16, -27.6, 4.2), point(-29, -17, 4.2));
  reach(point(-29, -12), point(-29, -17, 4.2));
  // Południowy odcinek jest ślepy: wejście tylko schodami od południa.
  reach(point(-29, 8.3), point(-29, -1.4, 4.2));
  // Zawalenie: pomiędzy odcinkami nie ma przejścia na wysokości pomostu.
  const direct = nav.path(point(-29, -17, 4.2), point(-29, -1.4, 4.2));
  expect(direct.every((p) => Math.abs(p.y - 4.2) > 0.001 || p.z < -10 || p.z > -4) ).toBe(true);
});
it('prowadzi tunelem pod opartym regałem i na leżący regał', () => {
  const tunnel = reach(point(-5.2, -14), point(-5.2, -4));
  expect(tunnel.every((p) => Math.abs(p.y) < 0.05)).toBe(true);
  expect(tunnel.some((p) => Math.abs(p.z + 9) < 1 && p.x > -7 && p.x < -3.6)).toBe(true);
  const top = reach(room.playerSpawn, point(-15, -15, 1.62));
  expect(top.some((p) => p.y > 0.5 && p.y < 1.6)).toBe(true);
  reach(room.playerSpawn, point(-17, -15, 1.62));
  reach(room.playerSpawn, point(-28, -6, 1.885));
});

it('wróg dochodzi do szczeliny przy wschodnim doku i pod regał przy słupie B2', () => {
  reach(room.playerSpawn, point(26.1, 34.4));
  reach(room.playerSpawn, point(-17.1, -11.8));
});

it('prowadzi kapsułę gracza przez progi, rampy, schody i tunel', async () => {
  const rapier = await initPhysics();
  const world = new rapier.World({ x: 0, y: tuning.physics.gravity, z: 0 });
  for (const b of room.blocks)
    world.createCollider(
      blockCollider(
        rapier.ColliderDesc,
        b.size,
        b.position,
        blockQuaternion(b.rotation),
      ),
    );
  const height =
    tuning.player.capsuleHeight / 2 + tuning.player.controllerOffset;
  const player = new PlayerController(
    42,
    world,
    { bus: new EventBus(), tuning },
    {
      ...room.playerSpawn,
      y: height,
    },
  );
  const idle = {
    held: new Set<never>(),
    pressed: new Set<never>(),
    released: new Set<never>(),
    lookDelta: { x: 0, y: 0 },
  };
  const settle = () => {
    for (let i = 0; i < 10; i++) {
      player.step(SIM_DT, idle);
      world.step();
    }
  };
  try {
    world.step();
    for (const [from, to] of [
      [point(0, 40), point(0, 43)],
      [point(14, -40), point(14, -43)],
      [point(27.6, 31), point(27.6, 39.4, 1.2)],
      [point(-27.6, 31), point(-27.6, 39.4, 1.2)],
      [point(6.7, 40.2), point(9.5, 40.2, 1.2)],
      [point(-6.7, 40.2), point(-9.5, 40.2, 1.2)],
      [point(-16, -19.2), point(-16, -27.6, 4.2)],
      [point(-4.5, -33), point(-13, -33, 4.2)],
      [point(-29, -9.1), point(-29, -17, 4.2)],
      [point(-29, 8.3), point(-29, -1.4, 4.2)],
      [point(-28.2, 0.9), point(-28.2, -4.1, 1.885)],
      [point(-5.2, -14), point(-5.2, -4)],
      [point(-15, -6.6), point(-15, -15, 1.62)],
    ] as const) {
      player.teleport({ ...from, y: from.y + height });
      settle();
      const state = player.getState();
      for (let i = 0; i < 240; i++) {
        const { position, yaw: facing } = player.getState();
        if (Math.hypot(position.x - to.x, position.z - to.z) < 0.15) break;
        const yaw = Math.atan2(position.x - to.x, position.z - to.z);
        player.step(SIM_DT, {
          ...idle,
          held: new Set(['moveForward']),
          lookDelta: {
            x: (facing - yaw) / tuning.player.lookSensitivity,
            y: 0,
          },
        });
        world.step();
      }
      const { position } = player.getState();
      const label = JSON.stringify({
        from,
        to,
        position,
        start: state.position,
      });
      expect(
        Math.hypot(position.x - to.x, position.z - to.z),
        label,
      ).toBeLessThan(0.15);
      settle();
      expect(player.getState().position.y - height, label).toBeCloseTo(to.y, 1);
    }
  } finally {
    player.dispose();
    world.free();
  }
});
function footprint(b: (typeof room.blocks)[number]) {
  const swap = Math.abs(Math.cos(b.rotation?.y ?? 0)) < 0.001;
  return {
    x: b.position.x,
    z: b.position.z,
    hx: (swap ? b.size.z : b.size.x) / 2,
    hz: (swap ? b.size.x : b.size.z) / 2,
  };
}
it('kapsuły spawnów mieszczą się między przeszkodami', () => {
  for (const p of [room.playerSpawn, ...room.spawnPoints]) {
    const y = p.y ?? 0;
    for (const b of room.blocks) {
      if (
        b.position.y - b.size.y / 2 >= y + tuning.player.capsuleHeight ||
        b.position.y + b.size.y / 2 <= y + 0.05
      )
        continue;
      const r = footprint(b);
      expect(
        Math.hypot(
          Math.max(0, Math.abs(p.x - r.x) - r.hx),
          Math.max(0, Math.abs(p.z - r.z) - r.hz),
        ),
        JSON.stringify([p, b]),
      ).toBeGreaterThanOrEqual(tuning.player.capsuleRadius);
    }
  }
});
it('żaden kwadrat większy niż osiem metrów nie jest pusty', () => {
  const covers = room.blocks
    .map(coverBounds)
    .filter(
      (b) =>
        !b.walkable &&
        !b.ceiling &&
        b.visible !== false &&
        b.size.y >= 0.8 &&
        b.position.y - b.size.y / 2 <= 1.2 &&
        b.position.y + b.size.y / 2 > 0.8,
    )
    .map(footprint);
  let prev = new Uint16Array(121);
  for (let j = 0; j < 168; j++) {
    const row = new Uint16Array(121);
    for (let i = 1; i <= 120; i++) {
      const x = -30 + (i - 0.5) * 0.5,
        z = -42 + (j + 0.5) * 0.5;
      if (
        covers.some(
          (b) =>
            Math.abs(x - b.x) <= b.hx + 0.2 && Math.abs(z - b.z) <= b.hz + 0.2,
        )
      )
        continue;
      row[i] = 1 + Math.min(row[i - 1]!, prev[i]!, prev[i - 1]!);
      expect(row[i]! * 0.5, JSON.stringify([x, z])).toBeLessThanOrEqual(8);
    }
    prev = row;
  }
});
