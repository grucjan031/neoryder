import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { AnimationMixer, SkinnedMesh, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Motion } from '../../src/enemies/animation/motion';
import { EnemyView } from '../../src/enemies/enemyView';
import { enemySchema } from '../../src/enemies/enemySchema';
import { sampleHitboxPose, hitboxPoint } from '../../src/enemies/hitboxRig';
import {
  maskedClip,
  loadEnemyAnimations,
} from '../../src/enemies/animation/clips';
import type { EnemySnapshot } from '../../src/enemies/types';
import { tuning } from '../../src/core/tuning';
import gunner from '../../src/data/enemies/gunner.json';
import trooper from '../../src/data/enemies/assaulter.json';

const loader = new GLTFLoader();
const load = (url: string) =>
  loader.parseAsync(Uint8Array.from(readFileSync('public' + url)).buffer, '');
const skull = new Vector3();
const rad = Math.PI / 180,
  dt = 1 / 60;
const snapshot = (): EnemySnapshot => ({
  state: 'idle',
  stateTimeS: 0,
  distance: 0,
  speed: 0,
  yaw: 0,
  position: { x: 0, y: 0, z: 0 },
});
beforeAll(async () => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(load);
  // Wspólny lokalny środek czaszki z pierwszej próbki wypieku manekina.
  const { scene, animations } = await load('/assets/models/enemy_trooper.glb');
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((a) => a.name === 'Idle_Loop')!).play();
  mixer.update(0);
  skull.fromArray(sampleHitboxPose(enemySchema.parse(trooper), snapshot())!);
  scene.getObjectByName('DEF-head')!.worldToLocal(skull);
});
afterAll(() => {
  vi.restoreAllMocks();
});

async function fixture(raw: typeof gunner | typeof trooper) {
  const definition = enemySchema.parse(raw);
  const a = snapshot(),
    b = snapshot();
  a.state = b.state = raw === gunner ? 'aim' : 'chase';
  const view = new EnemyView({
    id: 1,
    definition,
    previous: a,
    current: b,
    removed: false,
    step() {},
    dispose() {},
  });
  await vi.waitFor(() =>
    expect(view.root.getObjectByName('armored_body')).toBeDefined(),
  );
  const find = (name: string) => view.root.getObjectByName(name)!;
  const skin = find('armored_body') as SkinnedMesh;
  const position = (name: string) =>
    new Vector3().setFromMatrixPosition(find('DEF-' + name).matrixWorld);
  const frame = (degrees: number, speed = 1.5, pitch?: number, yaw = 0) => {
    Object.assign(a, b, { position: { ...b.position } });
    b.yaw = yaw;
    b.bodyYaw =
      yaw +
      Math.max(
        -tuning.enemies.torsoAimLimitRad,
        Math.min(tuning.enemies.torsoAimLimitRad, degrees * rad),
      );
    b.speed = speed;
    b.stateTimeS += dt;
    b.distance += speed * dt;
    b.position.x += speed * dt * Math.sin(degrees * rad + yaw);
    b.position.z += speed * dt * Math.cos(degrees * rad + yaw);
    view.render(1, dt, pitch);
    Reflect.apply(skin.onBeforeRender, skin, []);
  };
  return { a, b, view, find, skin, position, frame, definition };
}

it('biblioteka bez siatek, współdzielone rozłączne maski', async () => {
  const library = await loadEnemyAnimations();
  expect(await loadEnemyAnimations()).toBe(library);
  expect([...library.keys()]).toEqual([
    'Crouch_Idle_Loop',
    'Crouch_Fwd_Loop',
    'Pistol_Aim_Up',
    'Pistol_Aim_Down',
    'Pistol_Reload',
    'Sprint_Loop',
    'Roll',
  ]);
  const data = readFileSync('public/assets/models/enemy_animations.glb');
  const json = JSON.parse(
    data.subarray(20, 20 + data.readUInt32LE(12)).toString(),
  );
  for (const key of ['meshes', 'textures', 'images', 'skins'])
    expect(json[key]).toBeUndefined();
  for (const clip of library.values()) {
    const lower = maskedClip(clip, 'lower'),
      upper = maskedClip(clip, 'upper');
    expect(maskedClip(clip, 'lower')).toBe(lower);
    expect(maskedClip(clip, 'upper')).toBe(upper);
    expect(lower.tracks).toHaveLength(27);
    expect(upper.tracks.some((t) => t.name === 'DEF-spine001.quaternion')).toBe(
      true,
    );
    expect(upper.tracks.every((t) => !lower.tracks.includes(t))).toBe(true);
  }
});

function soleHeight(view: EnemyView, side: string) {
  const vertices: { skin: SkinnedMesh; i: number }[] = [];
  view.root.traverse((node) => {
    if (!(node instanceof SkinnedMesh)) return;
    const { skinIndex, skinWeight } = node.geometry.attributes;
    for (let i = 0; i < skinIndex!.count; i++) {
      let weight = 0;
      for (let j = 0; j < 4; j++) {
        const name = node.skeleton.bones[skinIndex!.getComponent(i, j)]!.name;
        if (name === 'DEF-foot' + side || name === 'DEF-toe' + side)
          weight += skinWeight!.getComponent(i, j);
      }
      if (weight >= 0.5) vertices.push({ skin: node, i });
    }
  });
  const point = new Vector3();
  return () => {
    let height = Infinity;
    for (const { skin, i } of vertices)
      height = Math.min(
        height,
        skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld).y,
      );
    return height;
  };
}
it('sprężyna działa w kierunku przyspieszenia, a histereza chroni granicę cofania', () => {
  const m = new Motion(),
    def = enemySchema.parse(gunner);
  let distance = 0;
  const step = (angle: number, speed: number) => {
    const initial = m.phase;
    m.update(
      def,
      dt,
      0,
      Math.sin(angle * rad) * speed,
      Math.cos(angle * rad) * speed,
      speed,
      (distance += speed * dt),
    );
    expect(m.lean.length()).toBeLessThanOrEqual(8 * rad + 1e-8);
    return ((m.phase - initial + 1.5) % 1) - 0.5;
  };
  step(0, 0);
  step(90, 1);
  expect(m.lean.x).toBeGreaterThan(0);
  for (let i = 0; i < 30; i++) step(98, 1);
  expect(step(98, 1)).toBeGreaterThan(0);
  for (let i = 0; i < 30; i++) step(102, 1);
  for (let i = 0; i < 30; i++) expect(step(90, 1)).toBeLessThan(0);
  for (let i = 0; i < 30; i++) step(80, 1);
  expect(step(90, 1)).toBeGreaterThan(0);
  for (let i = 0; i < 90; i++) step(0, 0);
  expect(m.lean.length()).toBeLessThan(1e-6);
});

const axis = (node: Object3D) =>
  new Vector3(0, 0, 1).transformDirection(node.matrixWorld);
const deg = (v: Vector3) => Math.atan2(v.x, v.z) / rad;

it.each([trooper, gunner])(
  '$model: podpora, celowanie, strefy',
  async (raw) => {
    const results = [];
    for (const angle of [0, 45, 90, 135, 180, -135, -90, -45]) {
      const { view, b, position, find, frame, definition } = await fixture(raw);
      const supports: Vector3[][][] = [[], []];
      const soles = ['L', 'R'].map((side) => soleHeight(view, side));
      const paths = [0, 0];
      let lowest = Infinity,
        maxPath = 0,
        plantCount = 0;
      let slip = 0,
        steps = 0,
        weapon = 0;
      const mismatch = [0, 0, 0];
      try {
        for (let i = 0; i < 170; i++) {
          frame(angle);
          if (i < 15) continue;
          if (raw === gunner)
            weapon = Math.max(weapon, Math.abs(deg(axis(find('rifle')))));
          for (const [index, side] of ['L', 'R'].entries()) {
            const ankle = position('foot' + side),
              toe = position('toe' + side);
            const contact = supports[index]!;
            const y = soles[index]!();
            lowest = Math.min(lowest, y);
            const prev = contact.at(-1)?.[0];
            if (y > 0.003) {
              paths[index] = 0;
            } else if (prev) {
              paths[index] =
                paths[index]! + Math.hypot(ankle.x - prev.x, ankle.z - prev.z);
              maxPath = Math.max(maxPath, paths[index]!);
              plantCount++;
            }
            if (y > 0.003) {
              if (contact.length >= 8) steps++;
              contact.length = 0;
            } else {
              for (const [p, q] of contact)
                slip = Math.max(
                  slip,
                  Math.hypot(p!.x - ankle.x, p!.z - ankle.z),
                  Math.hypot(q!.x - toe.x, q!.z - toe.z),
                );
              contact.push([ankle, toe]);
            }
          }
          if (Math.abs(angle) === 90 || angle === 180) {
            const pose = sampleHitboxPose(definition, b)!;
            const point = (idx: number) =>
              new Vector3()
                .copy(
                  hitboxPoint(
                    pose,
                    idx,
                    1,
                    b.bodyYaw!,
                    0,
                    (tuning.enemies.gaitMotion.forwardLeanRad * b.speed) /
                      definition.moveSpeed,
                  ),
                )
                .add(b.position);
            const check = (
              zone: number,
              start: number,
              v: Vector3,
              w: Vector3,
            ) => {
              mismatch[zone] = Math.max(
                mismatch[zone]!,
                point(start)
                  .lerp(point(start + 3), 0.5)
                  .distanceTo(v.lerp(w, 0.5)),
              );
            };
            const center = skull
              .clone()
              .applyMatrix4(find('DEF-head').matrixWorld);
            check(2, 0, center, center);
            check(1, 6, position('spine003'), position('neck'));
            check(0, 30, position('thighL'), position('footL'));
            check(0, 36, position('thighR'), position('footR'));
          }
        }
        results.push(
          [
            angle,
            steps,
            slip * 100,
            weapon,
            maxPath * 100,
            lowest * 100,
            ...mismatch.map((n) => n * 100),
          ].map((x) => +x.toFixed(4)),
        );
        expect.soft(steps, String(angle)).toBeGreaterThanOrEqual(4);
        expect
          .soft(slip, String(angle))
          .toBeLessThan(Math.abs(angle) === 90 ? 0.06 : 0.03);
        expect.soft(weapon).toBeLessThan(3);
        expect.soft(plantCount).toBeGreaterThan(60);
        expect.soft(maxPath).toBeLessThan(Math.abs(angle) === 90 ? 0.06 : 0.03);
        expect.soft(lowest).toBeGreaterThan(-0.003);
      } finally {
        view.dispose();
      }
    }
    console.log(
      raw.model,
      'kąt, podpory, ślizg cm, błąd °, droga i min. Y podeszwy cm, nogi/klatka/głowa cm',
      JSON.stringify(results),
    );
  },
  30000,
);

it.each([trooper, gunner])(
  '$model: ciągłość przy nawrotach, zatrzymanie i krok w miejscu',
  async (raw) => {
    const { view, frame, skin, position } = await fixture(raw);
    const bones = skin.skeleton.bones;
    const prev = bones.map(() => new Vector3());
    let jump = 0;
    try {
      frame(0, 0);
      const origin = position('footL');
      for (let i = 0; i < 360; i++) {
        const direction = [0, 90, 105, 95, 80, -90, 180, 0, 0][
          Math.floor(i / 40)
        ]!;
        frame(direction, i >= 320 ? 0 : 1.5);
        for (const [j, node] of bones.entries()) {
          const p = new Vector3().setFromMatrixPosition(node.matrixWorld);
          if (i) jump = Math.max(jump, prev[j]!.distanceTo(p));
          prev[j]!.copy(p);
        }
      }
      console.log(raw.model, 'maks. skok cm', jump * 100);
      expect(jump).toBeLessThan(0.25);
      const base = position('footL');
      expect(
        base.clone().sub(view.root.position).distanceTo(origin),
      ).toBeLessThan(0.015);
      frame(0, 0, 0, 30 * rad);
      expect(position('footL').distanceTo(base)).toBeLessThan(0.01);
      let lift = 0;
      for (let i = 0; i < 30; i++) {
        frame(0, 0, 0, 50 * rad);
        lift = Math.max(lift, position('footL').y - base.y);
      }
      expect(lift).toBeGreaterThan(0.04);
      expect(position('footL').distanceTo(base)).toBeGreaterThan(0.05);
    } finally {
      view.dispose();
    }
  },
);

it('oś karabinu trzyma cel w pionie, w serii i po powrocie', async () => {
  const { frame, b, view, find } = await fixture(gunner);
  try {
    let yawError = 0;
    for (const state of [
      'aim',
      'telegraph',
      'burst',
      'cooldown',
      'aim',
    ] as const) {
      b.state = state;
      for (let i = 0; i < 60; i++) {
        const pitch = [-60, -25, 40, 0][Math.floor(i / 15)]!;
        frame(-90, 1.5, pitch * rad, 0.7);
        const dir = axis(find('rifle'));
        yawError = Math.max(yawError, Math.abs(deg(dir) - 0.7 / rad));
        expect(Math.abs(deg(dir) - 0.7 / rad)).toBeLessThan(3);
        if (state !== 'burst')
          expect(Math.asin(dir.y) / rad).toBeCloseTo(
            Math.min(40, Math.max(-40, pitch)),
            1,
          );
      }
    }
    console.log('maksymalny błąd poziomy w walce [°]', yawError);
    b.aim = {
      x: b.position.x + gunner.muzzle.x,
      y: gunner.muzzle.y + 5,
      z: b.position.z + gunner.muzzle.z + 10,
    };
    frame(0, 0);
    expect(Math.asin(axis(find('rifle')).y)).toBeCloseTo(Math.atan2(5, 10), 3);
    Object.assign(b, { aimPitch: -0.3 });
    frame(0, 0);
    expect(Math.asin(axis(find('rifle')).y)).toBeCloseTo(-0.3, 3);
  } finally {
    view.dispose();
  }
});

it('brak biblioteki pozostawia pustą mapę i nie powtarza pobierania', async () => {
  vi.resetModules();
  const { loadEnemyAnimations: loadMissing } =
    await import('../../src/enemies/animation/clips');
  const request = vi.mocked(GLTFLoader.prototype.loadAsync);
  const before = request.mock.calls.length;
  request.mockRejectedValueOnce(new Error('404'));
  expect((await loadMissing()).size).toBe(0);
  expect((await loadMissing()).get('Roll')).toBeUndefined();
  expect(request.mock.calls.length).toBe(before + 1);
});
