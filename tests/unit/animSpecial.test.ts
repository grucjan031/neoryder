import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  Vector3,
  Box3,
  Mesh,
  SphereGeometry,
  BoxGeometry,
  Quaternion,
} from 'three';
import { baselineProfile, difficultyArena } from './difficultyHarness';
import { OrdnanceView } from '../../src/vfx/ordnanceView';
import {
  footSwing,
  footTravel,
  swingHeight,
} from '../../src/enemies/animation/motion';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { enemyDefinitions } from '../../src/enemies/registry';
import { createEnemyView, prepareEnemyView } from '../../src/enemies/views';
import {
  animationTrack,
  previewFrame,
  shoeHeight,
} from '../../src/scenes/animTest';
import { EventBus } from '../../src/core/events';

beforeAll(() => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation((url) =>
    new GLTFLoader().parseAsync(
      Uint8Array.from(readFileSync('public' + url)).buffer,
      '',
    ),
  );
});
afterAll(() => vi.restoreAllMocks());

async function special(id: string) {
  const def = enemyDefinitions.get(id)!;
  await prepareEnemyView(def);
  const bus = new EventBus();
  const track = animationTrack(def, 'special', bus);
  const view = createEnemyView(track.enemy, true, bus);
  await Promise.resolve();
  const find = (name: string) => view.root.getObjectByName(name)!;
  const pos = (name: string) =>
    find('DEF-' + name).getWorldPosition(new Vector3());
  function frames(check: () => void) {
    const draw = () => {
      view.render(1, SIM_DT);
      const skin = find('armored_body');
      Reflect.apply(skin.onBeforeRender, skin, []);
      view.root.updateMatrixWorld(true);
      check();
    };
    try {
      draw();
      track.advance(track.length, draw);
    } finally {
      view.dispose();
    }
  }
  return { track, view, find, pos, frames, def };
}

it('A6 skrzynia Kolosa', async () => {
  const { track, find, pos, frames, def } = await special('colossus');
  const crate = find('heldCrate');
  // Model po scaleniu nie zachowuje wszystkich płyt jako osobnych siatek.
  const { scene } = await new GLTFLoader().loadAsync(
    '/assets/models/enemy_colossus.glb',
  );
  const parts = [
    'helmet',
    'visor',
    'chest_plate',
    'abdomen_plate',
    'engine',
    'yoke',
    'yoke_rim',
  ].map((n) => {
    const mesh = scene.getObjectByName(n)!;
    const bone = find(mesh.parent!.name);
    bone.add(mesh);
    mesh.visible = false;
    return mesh;
  });
  const samples: {
    height: number;
    distance: number;
    bottom: number;
    center: Vector3;
    angle: number;
  }[] = [];
  const collisions: string[] = [];
  frames(() => {
    const b = track.enemy.current;
    expect(crate.visible).toBe(!!b.move);
    if (!b.move) return;
    const box = new Box3().setFromObject(crate, true);
    for (const p of parts) {
      const body = new Box3().setFromObject(p, true);
      if (box.intersectsBox(body))
        collisions.push(
          p.name +
            ' ' +
            track.frame +
            ' ' +
            (body.max.y - box.min.y).toFixed(3) +
            ' ' +
            (body.max.z - box.min.z).toFixed(3),
        );
    }
    const center = crate.getWorldPosition(new Vector3());
    const left = pos('handL'),
      right = pos('handR');
    samples.push({
      height: (left.y + right.y) / 2,
      distance: center
        .clone()
        .sub(left)
        .cross(right.sub(left).normalize())
        .length(),
      bottom: box.min.y,
      center,
      angle: crate.rotation.y,
    });
  });
  const min = Math.min(...samples.map((s) => s.height));
  const grip = samples.findIndex((s) => s.height === min);
  const distances = samples.slice(grip).map((s) => s.distance);
  const variation = Math.max(...distances) - Math.min(...distances);
  const floor = Math.max(
    ...samples.slice(0, grip).map((s) => Math.abs(s.bottom)),
  );
  const release = samples
    .at(-1)!
    .center.distanceTo(new Vector3(0, def.body!.headY + 0.4, 0.5));
  console.log({ min, grip, variation, floor, release, collisions });
  expect(grip).toBeGreaterThan(0);
  for (const s of samples.slice(0, grip)) {
    expect(s.center).toEqual(samples[0]!.center);
    expect(s.angle).toBe(samples[0]!.angle);
  }
  expect(floor).toBeLessThanOrEqual(0.02);
  expect(variation).toBeLessThanOrEqual(0.03);
  expect(release).toBeLessThanOrEqual(0.35);
  expect(collisions).toEqual([]);
});

it('A6 przekazanie skrzyni z dłoni do pocisku w grze', async () => {
  const arena = await difficultyArena('normal', 'A6', false, baselineProfile);
  const enemy = arena.spawn('colossus', { x: -8, y: 0, z: -8 });
  await prepareEnemyView(enemy.definition);
  const view = createEnemyView(enemy, true, arena.bus);
  const ordnance = new OrdnanceView(arena.manager.ordnance, 1);
  await Promise.resolve();
  try {
    const held = view.root.getObjectByName('heldCrate')!;
    const last = new Vector3();
    const ground = new Vector3();
    const orientation = new Quaternion();
    let drift = 0;
    let pickup: number | undefined;
    let count = 0;
    for (let i = 0; i < 480; i++) {
      arena.step();
      view.render(1, SIM_DT);
      ordnance.render(1);
      const flying: Vector3[] = [];
      ordnance.root.traverseVisible((node) => {
        if (node instanceof Mesh && node.geometry instanceof BoxGeometry)
          flying.push(node.getWorldPosition(new Vector3()));
      });
      if (!count && !enemy.current.move) continue;
      expect(Number(held.visible) + flying.length).toBe(1);
      if (flying.length) {
        const gap = last.distanceTo(flying[0]!);
        console.log({ count, gap, drift, pickup });
        expect(drift).toBeLessThan(1e-5);
        expect(pickup).toBeLessThan(0.05);
        expect(count).toBeGreaterThan(0);
        expect(gap).toBeLessThanOrEqual(0.35);
        return;
      }
      held.getWorldPosition(last);
      if (count === 0) {
        ground.copy(last);
        held.getWorldQuaternion(orientation);
      }
      if (pickup === undefined) {
        if (held.rotation.x !== 0) pickup = last.distanceTo(ground);
        else {
          expect(
            held.getWorldQuaternion(new Quaternion()).angleTo(orientation),
          ).toBeLessThan(1e-6);
          drift = Math.max(drift, last.distanceTo(ground));
        }
      }
      count++;
    }
    throw Error('Brak wyrzutu');
  } finally {
    view.dispose();
    ordnance.dispose();
    arena.dispose();
  }
});

it('A6 prędkość stopy po obu stronach kontaktu', () => {
  const half = tuning.enemies.directionalGait.chargeContact / 2;
  for (const phase of [half, 1 - half]) {
    for (const h of [-1e-7, 1e-7]) {
      const swing = footSwing(phase + h, 1, true);
      const v =
        (footTravel(phase + h, swing, true) -
          footTravel(phase, footSwing(phase, 1, true), true)) /
        h;
      expect(v).toBeCloseTo(-1, 4);
      expect(swingHeight(swing, true) / h).toBeCloseTo(0, 4);
    }
  }
});

it('A6 hak Łańcuchowca', async () => {
  const { track, find, pos, frames } = await special('chainer');
  const held = find('baton'),
    anchor = find('hookAnchor'),
    glow = find('hookGlow');
  let error = 0,
    aim = 0,
    flight = 0;
  const size = new Box3().setFromObject(anchor, true).getSize(new Vector3());
  frames(() => {
    const m = track.enemy.current.move;
    expect(Number(held.visible) + Number(anchor.visible)).toBe(1);
    expect(held.visible).toBe(!m || m.phase === 'windup');
    if (!m) return;
    const windup = m.phase === 'windup';
    const segment = find(windup ? 'hookAim' : 'hookChain');
    expect(segment.visible).toBe(true);
    const start = segment.localToWorld(new Vector3(0, 0, -0.5));
    error = Math.max(error, start.distanceTo(pos('handR')));
    expect(glow.visible).toBe(windup);
    if (windup) {
      aim++;
      expect(glow.scale.x).toBeLessThanOrEqual(0.06);
      expect(
        glow.position.distanceTo(
          find('baton_tip').getWorldPosition(new Vector3()),
        ),
      ).toBeLessThan(1e-6);
      expect(segment.scale.x).toBeCloseTo(0.03 + (0.03 * m.t) / m.durationS);
      expect(segment.scale.z).toBeGreaterThanOrEqual(12);
      segment.parent!.traverseVisible((n) => {
        if (n instanceof Mesh)
          expect(n.geometry).not.toBeInstanceOf(SphereGeometry);
      });
    } else {
      flight++;
      const end = new Vector3().copy(m.hook!);
      expect(
        segment.localToWorld(new Vector3(0, 0, 0.5)).distanceTo(end),
      ).toBeLessThan(1e-6);
      expect(anchor.position.distanceTo(end)).toBeLessThan(1e-6);
      const prev = track.enemy.previous.move?.hook;
      if (prev && end.sub(prev).length() > 0)
        expect(
          anchor.getWorldDirection(new Vector3()).dot(end.normalize()),
        ).toBeCloseTo(1);
    }
  });
  console.log({ error, aim, flight, size });
  expect(size.z).toBeGreaterThanOrEqual(0.12);
  expect(size.z).toBeLessThanOrEqual(0.18);
  expect(aim * flight).toBeGreaterThan(0);
  expect(error).toBeLessThanOrEqual(0.05);
});

it('A6 szarża Tarana', async () => {
  const { track, view, pos, frames } = await special('ram');
  const soles = { L: shoeHeight(view, 'L'), R: shoeHeight(view, 'R') };
  let low = Infinity,
    high = -Infinity,
    spread = 0,
    knee = -Infinity,
    reach = 0,
    sole = Infinity,
    slip = 0,
    contacts = 0;
  const plants = new Map<string, Vector3>();
  const t = tuning.enemies.directionalGait;
  frames(() => {
    const b = track.enemy.current;
    if (b.move?.phase !== 'run') return;
    const y = pos('hips').y;
    low = Math.min(low, y);
    high = Math.max(high, y);
    spread = Math.max(spread, Math.abs(pos('footL').z - pos('footR').z));
    for (const s of ['L', 'R'] as const) {
      const bottom = soles[s]();
      expect(bottom).not.toBeNull();
      sole = Math.min(sole, bottom!);
      const ankle = pos('foot' + s),
        hip = pos('thigh' + s),
        shin = pos('shin' + s);
      reach = Math.max(reach, hip.distanceTo(ankle));
      if (ankle.z > hip.z) knee = Math.max(knee, shin.y - hip.y);
      const start = plants.get(s);
      if (bottom! > 0.003) plants.delete(s);
      else if (start) {
        contacts++;
        slip = Math.max(slip, Math.hypot(start.x - ankle.x, start.z - ankle.z));
      } else plants.set(s, ankle);
    }
  });
  console.log({
    low,
    high,
    bob: high - low,
    spread,
    knee,
    reach,
    sole,
    slip,
    contacts,
  });
  expect(Number.isFinite(sole)).toBe(true);
  expect(contacts).toBeGreaterThan(5);
  expect(slip).toBeLessThanOrEqual(0.03);
  expect(spread).toBeGreaterThanOrEqual(0.85);
  expect(knee).toBeGreaterThanOrEqual(-0.12);
  expect(sole).toBeGreaterThanOrEqual(0);
  expect(reach).toBeLessThanOrEqual(t.legLengthM * t.reachFraction);
  expect(high - low).toBeGreaterThanOrEqual(0.04);
  expect(high - low).toBeLessThanOrEqual(0.09);
});

it.each([
  ['assaulter', 1, 1],
  ['chainer', 1, 1],
  ['colossus', 1.21, 1],
  ['securityChief', 1.5, 1.25],
  ['paragon', 1.5, 1.25],
  ['executor', 1, 1.25],
  ['crusher', 1.15, 1.25],
  ['orbisDirector', 1.2, 1],
] as const)('A6 kadr %s', (id, scale, extra) => {
  const d = enemyDefinitions.get(id)!;
  const height = d.body!.height;
  for (const player of [false, true]) {
    const frame = previewFrame(d, player);
    const base = player ? 6 : 1.9 * height;
    expect(frame.distance).toBeCloseTo(base * scale * extra);
    expect(frame.target).toBeCloseTo(0.52 * height * scale);
    expect(frame.eye).toBeCloseTo(
      player ? tuning.player.eyeHeight : height * 0.78 * scale,
    );
    expect(frame.fov).toBeCloseTo(
      (Math.atan((height * 0.7) / base) * 360) / Math.PI,
    );
    if (!player) console.log(id, frame.distance, frame.target);
  }
});

it('aureola Wzorca trzyma się głowy w wyskoku i przysiadzie', async () => {
  const def = enemyDefinitions.get('paragon')!;
  await prepareEnemyView(def);
  const bus = new EventBus();
  const track = animationTrack(def, 'boss-slam', bus);
  const view = createEnemyView(track.enemy, true, bus);
  await Promise.resolve();
  let halo: Mesh | undefined;
  view.root.traverse((node) => {
    if (node instanceof Mesh && node.geometry.type === 'TorusGeometry')
      halo = node;
  });
  const head = view.root.getObjectByName('DEF-head')!;
  const at = new Vector3(),
    of = new Vector3();
  const heights: number[] = [];
  let min = Infinity,
    max = 0;
  const draw = () => {
    view.render(1, SIM_DT);
    view.root.updateMatrixWorld(true);
    head.getWorldPosition(of);
    const gap = halo!.getWorldPosition(at).distanceTo(of);
    heights.push(of.y);
    min = Math.min(min, gap);
    max = Math.max(max, gap);
  };
  try {
    draw();
    track.advance(track.length, draw);
    // Sam ruch musi być duży, inaczej próba niczego nie sprawdza.
    expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.8);
    // Nigdy nie wchodzi w głowę i nigdy nie zostaje daleko z tyłu.
    expect(min).toBeGreaterThan(0.35);
    expect(max).toBeLessThan(1.15);
  } finally {
    view.dispose();
  }
});
