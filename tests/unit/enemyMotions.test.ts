import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  Box3,
  AnimationMixer,
  Quaternion,
  Vector3,
  Mesh,
  Object3D,
  type SkinnedMesh,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EventBus } from '../../src/core/events';
import { PIERCE_BLOCK_TAG } from '../../src/combat/damage';
import { SIM_DT as dt } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import * as save from '../../src/core/save';
import { EnemyView, loadEnemyModel } from '../../src/enemies/enemyView';
import { enemyDefinitions } from '../../src/enemies/registry';
import { createEnemyView, prepareEnemyView } from '../../src/enemies/views';
import { deathDuration } from '../../src/enemies/enemyDeath';
import { EnemyFlinch } from '../../src/enemies/enemyFlinch';
import {
  advanceGait,
  type GaitSnapshot,
} from '../../src/enemies/enemyAnimation';
import {
  sampleHitboxPose,
  hitboxPoint,
  deathOrigins,
} from '../../src/enemies/hitboxRig';
import type { EnemyDefinition } from '../../src/enemies/enemySchema';
import type { EnemySnapshot, EnemyState } from '../../src/enemies/types';
import { animationTrack, previewCases } from '../../src/scenes/animTest';
import {
  MotionSample,
  bindMotion,
  watchMotions,
  variants,
  localDirection,
  motionSet,
  strikes,
  strikeFor,
} from '../../src/enemies/animation/motionSet';
import {
  motionClips,
  loadMotions,
} from '../../src/enemies/animation/motionPlayer';
import metadata from '../../src/data/enemyMotions.json';
import baked from '../../src/data/hitboxes/enemy_motions.json';
import { weaponEdge } from '../../src/enemies/animation/weaponTrail';
const load = (url: string) =>
  new GLTFLoader().parseAsync(
    Uint8Array.from(readFileSync('public' + url)).buffer,
    '',
  );
const trooper = enemyDefinitions.get('assaulter')!,
  gunner = enemyDefinitions.get('gunner')!;
/**
 * Wzorzec do porównań: ten sam klip w tym samym czasie, bez przenikania i warstw. Szybki cios ma prawo
 * przesunąć broń o metr na klatkę, więc szarpnięciem jest dopiero ruch, którego w klipie nie ma.
 */
async function clipReference(
  view: EnemyView,
  d: EnemyDefinition,
  nodes: Object3D[],
) {
  const { scene } = await load('/assets/models/' + d.model + '.glb');
  const scale = d.boss?.modelScale ?? d.modelScale ?? 1;
  const mixer = new AnimationMixer(scene);
  view.root.updateMatrixWorld(true);
  // Broń gra obraca w dłoni po wczytaniu, więc jej koniec liczymy z ułożenia w widoku.
  const parts = nodes.map((node) => {
    const hand = view.root.getObjectByName(
      node.name === 'tipL' ? 'DEF-handL' : 'DEF-handR',
    )!;
    const bone = scene.getObjectByName(
      node.name.startsWith('DEF-') ? node.name : hand.name,
    )!;
    const local = node.name.startsWith('DEF-')
      ? new Vector3()
      : hand.worldToLocal(node.getWorldPosition(new Vector3()));
    return {
      bone,
      local,
      p: new Vector3(),
      q: new Quaternion(),
      step: 0,
      turn: 0,
    };
  });
  let playing: string | undefined;
  return {
    parts,
    /** Ustawia wzorzec i zapisuje, o ile sam klip ruszył każdą część od poprzedniej klatki. */
    advance(sample: MotionSample) {
      const { clip } = sample;
      const source = clip && motionClips.get(clip);
      const same = clip === playing;
      playing = clip;
      if (!source) {
        for (const part of parts) part.step = part.turn = 0;
        return false;
      }
      if (!same) {
        mixer.stopAllAction();
        mixer.clipAction(source).play();
      }
      mixer.setTime(
        Math.min(sample.seconds(source.duration), source.duration - 1e-6),
      );
      scene.updateMatrixWorld(true);
      for (const part of parts) {
        const p = part.bone
          .localToWorld(part.local.clone())
          .multiplyScalar(scale);
        const q = part.bone.getWorldQuaternion(new Quaternion());
        part.step = same ? part.p.distanceTo(p) : 0;
        part.turn = same ? (part.q.angleTo(q) * 180) / Math.PI : 0;
        part.p.copy(p);
        part.q.copy(q);
      }
      return true;
    },
  };
}
const snapshot = (
  state: EnemyState = 'idle',
  stateTimeS = 0,
): EnemySnapshot => ({
  state,
  stateTimeS,
  position: { x: 0, y: 0, z: 0 },
  speed: 0,
  distance: 0,
  yaw: 0,
});
const skull = new Vector3();
beforeAll(async () => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(load);
  await loadMotions();
  const { scene, animations } = await load('/assets/models/enemy_trooper.glb');
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(animations.find((c) => c.name === 'Idle_Loop')!).play();
  mixer.update(0);
  scene
    .getObjectByName('DEF-head')!
    .worldToLocal(skull.fromArray(sampleHitboxPose(trooper, snapshot())!));
});
afterAll(() => vi.restoreAllMocks());

it.each(
  [
    'gunner',
    'sniper',
    'shotgunner',
    'grenadier',
    'heavyGunner',
    'helixGuard',
    'flamer',
    'illusionist',
    'minelayer',
    'mortarman',
    'pistolero',
    'rocketeer',
  ].flatMap((id) => [
    { id, live: false },
    { id, live: true },
  ]),
)('A5 klęk $id, czas symulacji $live', async ({ id, live }) => {
  const d = enemyDefinitions.get(id)!;
  await loadEnemyModel(d.model!);
  const bus = new EventBus();
  const track = animationTrack(d, 'cover-peek', bus);
  const view = new EnemyView(track.enemy, true, bus);
  try {
    await Promise.resolve();
    const skin = view.root.getObjectByName('armored_body')!;
    const at = (name: string) =>
      view.root.getObjectByName('DEF-' + name)!.getWorldPosition(new Vector3());
    const prev = new Map<string, Vector3>();
    const world = new Map<string, Vector3>();
    let kneelingStep = 0;
    let knee = Infinity,
      foot = Infinity,
      toe = Infinity,
      head = Infinity,
      jump = 0,
      worst = '';
    let crouch = 0;
    const draw = () => {
      const cover = track.enemy.current.cover!;
      if (live) {
        const low = ['settle', 'hide', 'peekIn'].includes(cover.phase);
        crouch = Math.max(
          0,
          Math.min(1, crouch + (low ? dt : -dt) / tuning.enemies.cover.crouchS),
        );
        cover.crouch = crouch;
      }
      view.render(1, dt);
      Reflect.apply(skin.onBeforeRender, skin, []);
      const { frame } = track;
      for (const side of ['L', 'R']) {
        const point = at('shin' + side);
        if (cover.crouch || track.enemy.previous.cover?.crouch)
          kneelingStep = Math.max(
            kneelingStep,
            world.get(side)?.distanceTo(point) ?? 0,
          );
        world.set(side, point);
        const k = view.root.worldToLocal(point.clone());
        knee = Math.min(knee, k.y);
        foot = Math.min(foot, at('foot' + side).y);
        toe = Math.min(toe, at('toe' + side).y);
        head = Math.min(head, at('head').y);
        const step = prev.get(side)?.distanceTo(k) ?? 0;
        if (step > jump) {
          jump = step;
          worst = side + frame;
        }
        prev.set(side, k);
      }
    };
    draw();
    track.advance(track.length, draw);
    console.log(
      id,
      live,
      ...[knee, foot, toe, jump, head, kneelingStep].map((x) => x.toFixed(5)),
      worst,
    );
    expect.soft(knee).toBeGreaterThanOrEqual(0.06);
    expect.soft(foot).toBeGreaterThanOrEqual(0.06);
    expect.soft(toe).toBeGreaterThanOrEqual(0);
    expect.soft(jump).toBeLessThanOrEqual(0.12);
    expect.soft(kneelingStep).toBeLessThanOrEqual(0.12);
    expect.soft(Math.abs(head - 0.8051)).toBeLessThanOrEqual(0.02);
  } finally {
    view.dispose();
  }
});

it('wspólny wypiek jest kompletny i zgodny z GLB', () => {
  expect([...motionClips.keys()].sort()).toEqual(Object.keys(metadata).sort());
  expect(Object.keys(baked.clips).sort()).toEqual(Object.keys(metadata).sort());
  for (const [name, data] of Object.entries(baked.clips)) {
    expect(data.duration).toBeCloseTo(motionClips.get(name)!.duration, 6);
    expect(data.frames).toHaveLength(Math.ceil(data.duration * 30) + 1);
  }
});
it('kierunek ciała w dwóch orientacjach', () => {
  for (const yaw of [0, 1.3]) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    for (const [x, z, side] of [
      [1, 0, 'L'],
      [-1, 0, 'R'],
      [0, 1, 'F'],
      [0, -1, 'B'],
    ] as const)
      expect(
        localDirection({ x: x * c + z * s, y: 0, z: z * c - x * s }, yaw),
      ).toBe(side);
    expect(localDirection(undefined, yaw)).toBe('B');
  }
  for (let i = 0; i < 20; i++) {
    expect(strikeFor(77, i, true)).toBe('Melee_Overhead');
    expect(strikeFor(77, i, false)).not.toBe(strikeFor(77, i + 1, false));
  }
});
it('kolos i egzekutor mają własne serie z ciężkim dobiciem', () => {
  const own = (id: string) => variants(enemyDefinitions.get(id)!);
  expect(own('colossus')).toEqual([
    'Giant_Haymaker',
    'Giant_Smash',
    'Giant_Slam',
  ]);
  expect(own('executor')).toEqual([
    'Execute_Cleave',
    'Execute_Reap',
    'Melee_Overhead',
  ]);
  expect(own('assaulter')).toEqual([...strikes]);
  for (const id of ['colossus', 'executor'])
    for (const name of own(id).slice(0, 2))
      expect(own('assaulter')).not.toContain(name);
});
it('podgląd wymusza wariant i kierunek', () => {
  const sample = new MotionSample();
  const ids = previewCases(trooper).map((c) => c.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const [i, name] of strikes.entries()) {
    const track = animationTrack(trooper, 'melee-' + (i + 1));
    expect(sample.select(trooper, track.enemy.current)).toBe(name);
    track.advance(track.length);
    expect(sample.select(trooper, track.enemy.current)).toBe(name);
  }
  for (const d of [trooper, gunner])
    for (const side of ['b', 'f', 'l', 'r']) {
      for (const kind of ['stun', 'death']) {
        const track = animationTrack(d, kind + '-' + side);
        track.advance(Math.round(d.telegraphS / dt));
        const prefix =
          kind === 'death'
            ? d === gunner
              ? 'Rifle_Death_'
              : 'Death_'
            : d === gunner
              ? 'Rifle_Stagger_'
              : 'Stagger_';
        expect(sample.select(d, track.enemy.current)).toBe(
          prefix + side.toUpperCase(),
        );
      }
    }
});

async function fixture(
  definition: EnemyDefinition,
  state: EnemyState = 'idle',
) {
  const bus = new EventBus();
  const b = snapshot(state),
    a = snapshot(state);
  const enemy = {
    id: 4,
    current: b,
    previous: a,
    definition,
    removed: false,
    step() {},
    dispose() {},
  };
  await loadEnemyModel(definition.model!);
  const view = new EnemyView(enemy, true, bus);
  await Promise.resolve();
  const find = (name: string) => view.root.getObjectByName(name)!;
  const skin = find('armored_body') as SkinnedMesh;
  const draw = () => {
    view.render(1, dt);
    Reflect.apply(skin.onBeforeRender, skin, []);
  };
  return { bus, view, find, skin, draw, a, b };
}

it.each([trooper, gunner])(
  'A8 $model powalenie, strefy i powrót z obrotu 180°',
  async (d) => {
    const { view, find, skin, draw, a, b } = await fixture(d, 'chase');
    const pos = (name: string) =>
      find('DEF-' + name).getWorldPosition(new Vector3());
    const rot = (name: string) =>
      find('DEF-' + name).getWorldQuaternion(new Quaternion());
    const sample = new MotionSample();
    const nodes = ['hips', 'head'];
    const reference = await clipReference(
      view,
      d,
      nodes.map((n) => find('DEF-' + n)),
    );
    const length = tuning.enemies.knockdownStunS;
    const count = Math.round(length / dt);
    let low = Infinity,
      gap = 0,
      peak = 0,
      jump = 0,
      turn = 0,
      yaw = 0,
      error = 0,
      impact = -1;
    const zones = [0, 0, 0];
    try {
      draw();
      const standing = pos('hips').y;
      for (let i = 0; i <= count + 1; i++) {
        const prev = nodes.map((n) => ({ p: pos(n), q: rot(n) }));
        const root = view.root.quaternion.clone();
        Object.assign(a, b);
        if (i < count) {
          b.knockdown = { x: 0, z: 1 };
          b.state = 'stunned';
          b.stateTimeS = i * dt;
        } else {
          delete b.knockdown;
          b.state = 'chase';
          b.stateTimeS = (i - count) * dt;
        }
        draw();
        yaw = Math.max(
          yaw,
          (root.angleTo(view.root.quaternion) * 180) / Math.PI,
        );
        if (i <= 1 || i >= count)
          nodes.forEach((n, j) => {
            jump = Math.max(jump, prev[j]!.p.distanceTo(pos(n)));
            turn = Math.max(turn, (prev[j]!.q.angleTo(rot(n)) * 180) / Math.PI);
          });
        if (i >= count) continue;
        expect(sample.select(d, b)).toBe(
          d === gunner ? 'Rifle_Knockdown' : 'Knockdown',
        );
        reference.advance(sample);
        const local = (p: Vector3) => view.root.worldToLocal(p);
        const frame = sampleHitboxPose(d, b)!;
        const head = find('DEF-head').localToWorld(skull.clone());
        for (const [j, p] of [head, pos('spine003'), pos('hips')].entries()) {
          zones[j] = Math.max(
            zones[j]!,
            local(p).distanceTo(new Vector3().fromArray(frame, j * 6)),
          );
        }
        if (i * dt >= tuning.vfx.enemyKnockdown.clipFadeS) {
          const offset =
            d === trooper
              ? Math.min(
                  0,
                  tuning.vfx.enemyKnockdown.clipGuardHipM -
                    reference.parts[0]!.p.y,
                )
              : 0;
          nodes.forEach((n, j) => {
            error = Math.max(
              error,
              local(pos(n)).distanceTo(
                reference.parts[j]!.p.clone().add(new Vector3(0, offset, 0)),
              ),
            );
          });
        }
        const min = Math.min(
          ...skin.skeleton.bones
            .filter((n) => n.name.startsWith('DEF-'))
            .map((bone) => bone.getWorldPosition(new Vector3()).y),
        );
        low = Math.min(low, min);
        if (i * dt >= 0.3) gap = Math.max(gap, min);
        peak = Math.max(peak, pos('hips').y);
        if (
          impact < 0 &&
          view.root.children.some(
            (node) => node.type === 'Points' && node.visible,
          )
        )
          impact = i;
      }
      console.log('A8', d.id, {
        standing,
        peak,
        low,
        gap,
        jump,
        turn,
        yaw,
        zones,
        error,
        impact,
      });
      expect(impact).toBe(Math.ceil(0.34 / dt));
      expect(peak).toBeLessThanOrEqual(standing);
      expect(low).toBeGreaterThanOrEqual(-0.03);
      expect(gap).toBeLessThanOrEqual(0.12);
      expect(jump).toBeLessThanOrEqual(0.06);
      expect(turn).toBeLessThanOrEqual(25);
      expect(yaw).toBeLessThanOrEqual(12);
      expect(Math.max(...zones)).toBeLessThanOrEqual(0.08);
      expect(error).toBeLessThanOrEqual(0.001);
    } finally {
      view.dispose();
    }
  },
);

it('A8 trafienie w leżeniu zachowuje 40% reakcji tułowia bez kroku', async () => {
  const hit = await fixture(gunner, 'stunned');
  const base = await fixture(gunner, 'stunned');
  try {
    for (const f of [hit, base]) {
      f.b.knockdown = { x: 0, z: -1 };
      f.b.stateTimeS = 0.32;
      f.draw();
    }
    hit.bus.emit('damage_dealt', {
      target: 4,
      source: null,
      amount: 25,
      point: { x: 0, y: 1.2, z: 0 },
      dir: { x: 0, y: 0, z: -1 },
      tags: ['#gun'],
      killed: false,
      knockback: 0,
    });
    const flinch = Reflect.get(hit.view, 'flinch');
    if (!(flinch instanceof EnemyFlinch))
      throw Error('Brak reakcji na trafienie');
    let peak = 0;
    for (let i = 0; i < 6; i++) {
      for (const f of [hit, base]) {
        f.b.stateTimeS += dt;
        f.draw();
      }
      const angle = hit
        .find('DEF-spine002')
        .quaternion.angleTo(base.find('DEF-spine002').quaternion);
      const raw = Math.hypot(...flinch.springs.x.slice(0, 3));
      peak = Math.max(peak, angle);
      expect(angle).toBeCloseTo(raw * 0.4, 5);
      for (const name of ['DEF-hips', 'DEF-footL', 'DEF-footR'])
        expect(
          hit
            .find(name)
            .getWorldPosition(new Vector3())
            .distanceTo(base.find(name).getWorldPosition(new Vector3())),
        ).toBeLessThan(1e-6);
    }
    expect(peak).toBeGreaterThan(0);
    console.log('A8 flinch', (peak * 180) / Math.PI);
  } finally {
    hit.view.dispose();
    base.view.dispose();
  }
});

it.each([trooper, gunner])(
  'A8 $model ruszenie, 1,5 → 5,5 i hamowanie',
  async (d) => {
    const { view, a, b, draw, find } = await fixture(d, 'chase');
    let worst = 0,
      frame = 0,
      bone = '';
    b.heading = 0;
    try {
      for (let i = 0; i <= 180; i++) {
        Object.assign(a, b, { position: { ...b.position } });
        b.speed =
          i < 15
            ? (1.5 * i) / 15
            : i <= 90
              ? 1.5 + (4 * (i - 15)) / 75
              : (5.5 * (180 - i)) / 90;
        b.distance += b.speed * dt;
        b.position.z = b.distance;
        b.stateTimeS += dt;
        advanceGait(d, a, b);
        draw();
        const restored: GaitSnapshot = JSON.parse(JSON.stringify(b));
        const pose = sampleHitboxPose(d, restored)!;
        for (const [k, name] of [
          'thighL',
          'footL',
          'thighR',
          'footR',
        ].entries()) {
          const p = find('DEF-' + name)
            .getWorldPosition(new Vector3())
            .sub(b.position);
          const error = p.distanceTo(new Vector3().fromArray(pose, 30 + 3 * k));
          if (error > worst) {
            worst = error;
            frame = i;
            bone = name;
          }
        }
      }
      console.log('A8 nogi', d.id, { worst, frame, bone });
      expect(worst).toBeLessThanOrEqual(0.1);
    } finally {
      view.dispose();
    }
  },
);

it.each(['sniper', 'rocketeer', 'gunner'])(
  'odrzut %s jest ostry: szczyt najdalej w trzeciej klatce, także przy kolejnym strzale',
  async (id) => {
    const { view, find, b, draw } = await fixture(
      enemyDefinitions.get(id)!,
      'aim',
    );
    const lift = () =>
      (Math.asin(
        new Vector3(0, 0, 1).transformDirection(find('rifle').matrixWorld).y,
      ) *
        180) /
      Math.PI;
    try {
      b.stateTimeS = 1;
      for (let i = 0; i < 30; i++) draw();
      b.state = 'burst';
      for (let shot = 0; shot < 2; shot++) {
        const rise: number[] = [];
        for (let i = 0; i < 12; i++) {
          b.shotTimeS = b.stateTimeS = i * dt;
          draw();
          rise.push(lift());
        }
        const peak = Math.max(...rise);
        expect(peak).toBeGreaterThan(12);
        expect(rise[3]!).toBeGreaterThan(peak * 0.9);
      }
    } finally {
      view.dispose();
    }
  },
);
it.each([false, true])(
  'podrzut ma tylko lufa, z której padł strzał (lewa: %s)',
  async (shotLeft) => {
    const d = enemyDefinitions.get('pistolero')!;
    const { view, find, b, draw } = await fixture(d, 'aim');
    try {
      b.stateTimeS = 1;
      for (let i = 0; i < 30; i++) draw();
      Object.assign(b, { state: 'burst', shotLeft });
      const lift = [0, 0];
      for (const age of [0, dt, 2 * dt, 3 * dt]) {
        b.shotTimeS = age;
        draw();
        for (const [j, name] of ['rifle', 'pistol_L'].entries())
          lift[j] = Math.max(
            lift[j]!,
            (Math.asin(
              new Vector3(0, 0, 1).transformDirection(find(name).matrixWorld).y,
            ) *
              180) /
              Math.PI,
          );
      }
      expect(lift[shotLeft ? 1 : 0]).toBeGreaterThan(25);
      expect(lift[shotLeft ? 0 : 1]).toBeLessThan(2);
    } finally {
      view.dispose();
    }
  },
);

it('A5 obie lufy w ruchu, kolejne strzały oraz koniec odrzutu', async () => {
  const d = enemyDefinitions.get('pistolero')!;
  const { view, find, a, b, draw } = await fixture(d, 'aim');
  const sample = new MotionSample();
  try {
    const errors = [0, 0];
    b.stateTimeS = 1;
    b.speed = 1.5;
    for (const pitch of [-35, 0, 35]) {
      b.aimPitch = (pitch * Math.PI) / 180;
      b.yaw = 0.6;
      b.bodyYaw = 0.95;
      const target = new Vector3(
        Math.sin(b.yaw) * Math.cos(b.aimPitch),
        Math.sin(b.aimPitch),
        Math.cos(b.yaw) * Math.cos(b.aimPitch),
      );
      for (let i = 0; i < 60; i++) {
        Object.assign(a, b, { position: { ...b.position } });
        b.position.x += b.speed * dt;
        b.distance += b.speed * dt;
        b.stateTimeS += dt;
        draw();
        for (const [j, name] of ['rifle', 'pistol_L'].entries()) {
          const axis = new Vector3(0, 0, 1).transformDirection(
            find(name).matrixWorld,
          );
          errors[j] = Math.max(
            errors[j]!,
            (axis.angleTo(target) * 180) / Math.PI,
          );
        }
      }
    }
    b.state = 'burst';
    for (const age of [0, 2 * dt, 0.12, 0, 0.18]) {
      b.stateTimeS += dt;
      b.shotTimeS = age;
      draw();
      const target = new Vector3(
        Math.sin(b.yaw) * Math.cos(b.aimPitch!),
        Math.sin(b.aimPitch!),
        Math.cos(b.yaw) * Math.cos(b.aimPitch!),
      );
      for (const [j, name] of ['rifle', 'pistol_L'].entries()) {
        if (j === 0 && age > 0) continue; // Po strzale prawa lufa ma odrzut.
        const axis = new Vector3(0, 0, 1).transformDirection(
          find(name).matrixWorld,
        );
        errors[j] = Math.max(
          errors[j]!,
          (axis.angleTo(target) * 180) / Math.PI,
        );
      }
      expect(sample.select(d, b)).toBe('Pistols_Fire');
      expect(sample.seconds(metadata.Pistols_Fire.durationS)).toBe(age);
    }
    console.log('pistols błędy luf [°]', errors);
    expect(Math.max(...errors)).toBeLessThanOrEqual(8);
    b.state = 'cooldown';
    b.shotTimeS = 0.28;
    expect(sample.select(d, b)).toBe('Pistols_Ready_Loop');
  } finally {
    view.dispose();
  }
});

it('A5 warta na postoju i patrolu, różne fazy i wyjście po alarmie', () => {
  const sample = new MotionSample();
  for (const d of [trooper, gunner]) {
    const times = [];
    for (const id of [1, 2]) {
      const { enemy } = animationTrack(d, 'guard');
      enemy.id = id;
      const p = { state: 'unaware', seesTarget: false };
      Object.assign(enemy, { perception: p });
      const watch = watchMotions(enemy);
      const b = enemy.current;
      try {
        const idle = d === gunner ? 'Rifle_Idle_Loop' : 'Melee_Idle_Loop';
        expect(sample.select(d, b)).toBe(idle);
        times.push(sample.time);
        b.state = 'chase';
        b.speed = 1;
        p.state = 'suspicious';
        expect(sample.select(d, b)).toBe(idle);
        expect(sample.layered).toBe(true);
        p.state = 'searching';
        expect(sample.select(d, b)).not.toBe(idle);
        p.state = 'alerted';
        p.seesTarget = true;
        watch.sync(dt);
        expect(sample.select(d, b)).toMatch(/_Alert$/);
      } finally {
        watch.dispose();
      }
    }
    expect(times[0]).not.toBe(times[1]);
  }
});

it.each([
  ['assaulter', 'melee-1', 1],
  ['executor', 'melee-1', 1],
  ['crusher', 'melee-1', 1],
  ['shielder', 'melee-1', 0],
  ['shielder', 'melee-2', 1],
  ['bladeDancer', 'melee-1', 2],
  ['gunner', 'aim-fire-reload', 0],
  ['paragon', 'boss-slam', 1],
  ['paragon', 'boss-fan', 1],
  ['paragon', 'boss-laser', 0],
  ['securityChief', 'boss-slam', 1],
] as const)('A5 smugi %s %s', async (id, name, count) => {
  const d = enemyDefinitions.get(id)!;
  await loadEnemyModel(d.model!);
  const bus = new EventBus();
  const track = animationTrack(d, name, bus);
  const view = new EnemyView(track.enemy, true, bus);
  try {
    await Promise.resolve();
    const trails = view.root.children.filter((n) => n.name === 'weapon_trail');
    const tips = [view.root.getObjectByName('DEF-hips')!];
    if (count) {
      const edge = weaponEdge(view.root.getObjectByName('hand_R'))!;
      const left = view.root.getObjectByName('leftBladeAxis');
      if (d.animation?.bladeSizeM)
        expect(edge.lengthM).toBeCloseTo(d.animation.bladeSizeM.z, 4);
      for (const [hand, length] of [
        [edge.hand, edge.lengthM],
        [left, left?.userData.lengthM],
      ] as const) {
        if (!hand) continue;
        const tip = new Object3D();
        tip.name = hand === left ? 'tipL' : 'tipR';
        tip.position.z = length;
        hand.add(tip);
        tips.push(tip);
      }
    }
    const reference = count ? await clipReference(view, d, tips) : undefined;
    const motion = new MotionSample();
    let impact = 0;
    let peak = 0;
    const draw = () => {
      view.render(1, dt);
      const skin = view.root.getObjectByName('armored_body')!;
      Reflect.apply(skin.onBeforeRender, skin, []);
      const visible = trails.filter((n) => n.visible).length;
      peak = Math.max(peak, visible);
      const b = track.enemy.current;
      if (reference) {
        motion.select(d, b);
        reference.advance(motion);
        if (b.state === 'recovery' && b.stateTimeS === 0) {
          const hips = tips[0]!.getWorldPosition(new Vector3());
          for (let i = 1; i < tips.length; i++) {
            const actual = tips[i]!.getWorldPosition(new Vector3()).sub(hips);
            const expected = reference.parts[i]!.p.clone().sub(
              reference.parts[0]!.p,
            );
            const distance = actual.distanceTo(expected);
            expect(distance).toBeLessThanOrEqual(0.03);
            console.log(
              id,
              name,
              tips[i]!.name,
              'odchylenie w recovery [m]',
              distance,
            );
            impact++;
          }
        }
      }
      if (
        b.state === 'recovery' &&
        b.stateTimeS >= tuning.enemies.enemyMotions.trail.lifeS
      )
        expect(visible).toBe(0);
    };
    draw();
    track.advance(track.length, draw);
    expect(peak).toBe(count);
    expect(impact).toBe(count);
    if (id === 'gunner') expect(trails).toHaveLength(0);
    for (const n of trails) {
      expect(n.userData.noOutline).toBe(true);
      expect(n.castShadow).toBe(false);
    }
  } finally {
    view.dispose();
  }
});

it('A5 ustawienia ruchu i błysków zmniejszają krycie smugi tylko raz', async () => {
  const { view, b, draw, find } = await fixture(trooper, 'swing');
  const trail = find('weapon_trail') as Mesh;
  const settings = { ...save.loadSettings() };
  const spy = vi.spyOn(save, 'loadSettings').mockReturnValue(settings);
  try {
    draw();
    for (const [reduceMotion, flashes] of [
      [false, true],
      [true, true],
      [false, false],
      [true, false],
    ] as const) {
      Object.assign(settings, { reduceMotion, flashes });
      b.stateTimeS += dt;
      draw();
      expect(trail.visible).toBe(true);
      expect(trail.geometry.getAttribute('color').getW(1)).toBeCloseTo(
        tuning.enemies.enemyMotions.trail.opacity *
          (reduceMotion || !flashes ? 0.5 : 1),
        5,
      );
    }
  } finally {
    spy.mockRestore();
    view.dispose();
  }
});

it('A5 smuga używa czasu renderu i znika po przerwaniu ataku', async () => {
  const { view, b, draw, find } = await fixture(trooper, 'telegraph');
  const trail = find('weapon_trail');
  try {
    b.stateTimeS = trooper.telegraphS * 0.74;
    draw();
    b.stateTimeS = trooper.telegraphS * 0.75;
    draw();
    expect(trail.visible).toBe(false);
    b.stateTimeS += dt;
    draw();
    expect(trail.visible).toBe(true);
    b.state = 'recovery';
    b.stateTimeS = 0;
    draw();
    for (let i = 0; i < 10; i++) draw();
    expect(trail.visible).toBe(true);
    b.stateTimeS = 0.001;
    view.render(1, tuning.enemies.enemyMotions.trail.lifeS);
    expect(trail.visible).toBe(false);
    for (const stop of ['teleport', 'cloak', 'stunned', 'dead'] as const) {
      delete b.cloak;
      b.state = 'swing';
      b.stateTimeS = 0;
      draw();
      b.stateTimeS = dt;
      draw();
      expect(trail.visible).toBe(true);
      if (stop === 'teleport') b.position.z += 1.51;
      else if (stop === 'cloak')
        b.cloak = { hidden: true, alpha: 0, glitch: 0 };
      else b.state = stop;
      draw();
      expect(trail.visible).toBe(false);
    }
  } finally {
    view.dispose();
  }
  expect(trail.parent).toBeNull();
});

it('czas zapowiedzi i ogłuszenia pochodzi ze zdarzenia, wybór nie zależy od liczby próbek', async () => {
  const { view, b, bus } = await fixture(trooper, 'telegraph');
  const motion = new MotionSample();
  try {
    for (const durationS of [0.24, 0.8]) {
      bus.emit('enemy_telegraph', { id: 4, kind: 'swing', durationS });
      b.stateTimeS = durationS;
      const clip = motion.select(trooper, b)!;
      const pose = sampleHitboxPose(trooper, b)!.slice();
      expect(motion.time).toBe(metadata.Melee_SlashR.windup);
      expect(motion.select(trooper, b)).toBe(clip);
      expect(sampleHitboxPose(trooper, b)).toEqual(pose);
    }
    expect(
      motion.select({ ...trooper, attackTags: [PIERCE_BLOCK_TAG] }, b),
    ).toBe('Melee_Overhead');
    b.state = 'stunned';
    b.stateTimeS = 0;
    bus.emit('enemy_stunned', { id: 4, durationS: 1.6 });
    b.stateTimeS = 0.8;
    expect(motion.select(trooper, b)).toBe('Stagger_B');
    expect(motion.time).toBeCloseTo(0.5);
    bus.emit('enemy_killed', { id: 4, killer: null, headshot: true, tags: [] });
    b.state = 'dead';
    expect(motion.select(trooper, b)).toBe('Death_Drop');
  } finally {
    view.dispose();
  }
});
it('ostatni strzał, krótkie okno i powrót po przeładowaniu', () => {
  const sample = new MotionSample();
  const s = snapshot('cooldown');
  s.shotTimeS = 0;
  expect(sample.select(gunner, s)).toBe('Rifle_Fire');
  s.stateTimeS = s.shotTimeS = 0.15;
  expect(sample.select({ ...gunner, cooldownS: 1.54 }, s)).toBe(
    'Rifle_Aim_Loop',
  );
  expect(sample.select(gunner, s)).toBe('Rifle_Reload');
  s.stateTimeS = 1.46;
  expect(sample.select(gunner, s)).toBe('Rifle_Ready_Loop');
});
it('brak klipu przełącza model i strefy na dotychczasowe celowanie', async () => {
  const missing = motionClips.get('Rifle_Raise')!;
  motionClips.delete(missing.name);
  try {
    const { view, b, draw } = await fixture(gunner, 'aim');
    try {
      draw();
      expect(new MotionSample().select(gunner, b)).toBeUndefined();
      expect(sampleHitboxPose(gunner, b)).toHaveLength(42);
      expect(Reflect.get(view, 'action').getClip().name).toBe(
        'Pistol_Aim_Neutral',
      );
    } finally {
      view.dispose();
    }
  } finally {
    motionClips.set(missing.name, missing);
  }
});
it('zatrzymanie czasu zachowuje pozycję dłoni i broni', async () => {
  const { view, b, draw, find } = await fixture(trooper, 'swing');
  try {
    for (let i = 0; i < 5; i++) {
      b.stateTimeS = i * dt;
      draw();
    }
    for (const name of ['DEF-handR', 'baton_tip']) {
      const node = find(name);
      const before = node.getWorldPosition(new Vector3());
      for (let i = 0; i < 4; i++) draw();
      expect(
        node.getWorldPosition(new Vector3()).distanceTo(before),
      ).toBeLessThan(0.00001);
    }
  } finally {
    view.dispose();
  }
});
it('chwyty w spoczynku i pozycja wylotu w celowaniu', async () => {
  const seen = new Set<string>();
  for (const d of enemyDefinitions.values()) {
    const set = motionSet(d);
    if (
      !d.model ||
      !set ||
      seen.has(d.model) ||
      set === 'support' ||
      set === 'shield' ||
      set === 'cast'
    )
      continue;
    seen.add(d.model);
    const { find, draw, view, b } = await fixture(d, 'aim');
    try {
      if (set !== 'rifle' && set !== 'pistols') {
        const axis = new Vector3(0, 0, 1).applyQuaternion(
          find('hand_R').getWorldQuaternion(new Quaternion()),
        );
        expect(
          Math.max(
            Math.abs(axis.x + 0.21),
            Math.abs(axis.y - 0.03),
            Math.abs(axis.z - 0.977),
          ),
          d.model,
        ).toBeLessThan(0.01);
      } else {
        b.stateTimeS = Math.min(0.4, (d.aimTelegraphS ?? d.telegraphS) * 0.6);
        draw();
        const p = find('muzzle').getWorldPosition(new Vector3());
        const gap = p.distanceTo(
          new Vector3().copy(d.muzzle ?? d.boss!.muzzle),
        );
        console.log(
          d.model,
          p
            .toArray()
            .map((n) => n.toFixed(3))
            .join(','),
          (gap * 100).toFixed(2),
        );
        expect(Number.isFinite(gap)).toBe(true);
      }
    } finally {
      view.dispose();
    }
  }
}, 30000);

it('podpór podczas wypadu od granicy zasięgu', async () => {
  const { view, find, draw, b, a } = await fixture(trooper, 'telegraph');
  const l = trooper.lunge!;
  const stop = trooper.attackRange * tuning.enemies.lunge.stopFrac;
  let slip = 0;
  const first = new Vector3();
  try {
    for (const state of ['telegraph', 'swing'] as const) {
      for (
        let i = 0;
        i <
        Math.ceil(
          (state === 'telegraph' ? trooper.telegraphS : trooper.swingActiveS) /
            dt,
        );
        i++
      ) {
        Object.assign(a, b, { position: { ...b.position } });
        b.state = state;
        b.stateTimeS = i * dt;
        b.speed = Math.max(
          0,
          Math.min(
            state === 'swing' ? l.speedMS : trooper.moveSpeed * l.approachScale,
            (l.rangeM - stop - b.distance) / dt,
          ),
        );
        b.distance += b.speed * dt;
        b.position.z = b.distance;
        draw();
        if (state === 'swing') {
          const p = find('DEF-footL').getWorldPosition(new Vector3());
          if (!i) first.copy(p);
          slip = Math.max(slip, Math.hypot(p.x - first.x, p.z - first.z));
          expect(p.y).toBeCloseTo(
            tuning.enemies.directionalGait.ankleHeightM,
            2,
          );
        }
      }
    }
    console.log(
      'wypad m',
      b.distance - trooper.telegraphS * trooper.moveSpeed * l.approachScale,
      'ślizg m',
      slip,
    );
    expect(slip).toBeLessThanOrEqual(0.03);
  } finally {
    view.dispose();
  }
});

it.each([trooper, gunner, enemyDefinitions.get('pistolero')!])(
  '$model pełny cykl 60 Hz, ciągłość i strefy',
  async (d) => {
    const { view, find, skin, draw, b, a, bus } = await fixture(d);
    const melee = d === trooper;
    const nodes = [
      ...skin.skeleton.bones,
      find(melee ? 'baton_tip' : 'muzzle'),
    ];
    const prev = nodes.map(() => new Vector3()),
      rot = nodes.map(() => new Quaternion());
    const motion = new MotionSample();
    const clean = await clipReference(view, d, nodes);
    const ref = await load('/assets/models/enemy_trooper.glb');
    const mixer = new AnimationMixer(ref.scene);
    let frames = 0,
      jump = 0,
      hand = 0,
      angle = 0,
      ankle = Infinity,
      boundary = 0,
      head = 0,
      chest = 0;
    let worst = '',
      worstHand = '',
      worstAngle = '';
    const clips = new Set<string>();
    function phase(state: EnemyState, span: number, speed = 0) {
      if (state === 'telegraph')
        bus.emit('enemy_telegraph', { id: 4, kind: 'swing', durationS: span });
      if (state === 'dead')
        b.death = { dir: { x: 0, y: 0, z: -1 }, durationS: span };
      for (let i = 0; i < Math.ceil(span / dt); i++) {
        Object.assign(a, b, { position: { ...b.position } });
        b.state = state;
        b.speed = speed;
        b.stateTimeS = i * dt;
        b.distance += speed * dt;
        if (melee) b.position.z += speed * dt;
        else b.position.x += speed * dt;
        if (state === 'burst') b.shotTimeS = (i % 12) * dt;
        else if (state === 'cooldown') b.shotTimeS = i * dt;
        else delete b.shotTimeS;
        draw();
        const clip = motion.select(d, b);
        if (clip) clips.add(clip);
        clean.advance(motion);
        for (const [j, node] of nodes.entries()) {
          const p = node.getWorldPosition(new Vector3()),
            q = node.getWorldQuaternion(new Quaternion());
          if (frames) {
            const dist = prev[j]!.distanceTo(p) - clean.parts[j]!.step,
              deg = (rot[j]!.angleTo(q) * 180) / Math.PI - clean.parts[j]!.turn;
            const label = [state, clip, i, node.name].join('/');
            if (
              (state === 'swing' || (state === 'recovery' && i === 0)) &&
              /hand|baton|thumb|f_/.test(node.name)
            ) {
              if (dist > hand) {
                hand = dist;
                worstHand = label;
              }
            } else if (dist > jump) {
              jump = dist;
              worst = label;
            }
            if (deg > angle) {
              angle = deg;
              worstAngle = label;
            }
          }
          prev[j]!.copy(p);
          rot[j]!.copy(q);
          if (node.name.startsWith('DEF-foot')) ankle = Math.min(ankle, p.y);
        }
        frames++;
        if (i === 0 && (state === 'swing' || state === 'recovery')) {
          const source = motionClips.get(clip!)!;
          mixer.stopAllAction();
          mixer.clipAction(source).play();
          const key = state === 'swing' ? 'windup' : 'impact';
          mixer.setTime(
            source.duration * metadata[clip as (typeof strikes)[number]][key],
          );
          for (const bone of skin.skeleton.bones) {
            const p = bone
              .getWorldPosition(new Vector3())
              .sub(view.root.position);
            const q = ref.scene
              .getObjectByName(bone.name)!
              .getWorldPosition(new Vector3());
            boundary = Math.max(boundary, p.distanceTo(q));
          }
        }
        if (
          ((state === 'telegraph' || state === 'aim' || state === 'stunned') &&
            i === Math.round(span / dt / 2)) ||
          (state === 'recovery' && i === 0) ||
          (state === 'cooldown' && i === 48)
        ) {
          const pose = sampleHitboxPose(d, b)!;
          const h = find('DEF-head')
            .localToWorld(skull.clone())
            .sub(b.position);
          const c = find('DEF-spine003')
            .getWorldPosition(new Vector3())
            .lerp(find('DEF-neck').getWorldPosition(new Vector3()), 0.5)
            .sub(b.position);
          head = Math.max(head, h.distanceTo(new Vector3().fromArray(pose)));
          chest = Math.max(
            chest,
            c.distanceTo(
              new Vector3()
                .fromArray(pose, 6)
                .lerp(new Vector3().fromArray(pose, 9), 0.5),
            ),
          );
        }
      }
    }
    try {
      phase('idle', 0.5);
      if (melee) {
        phase('chase', 0.5, 1.5);
        phase('chase', 0.5, d.moveSpeed);
        for (let i = 0; i < strikes.length; i++) {
          phase('telegraph', d.telegraphS);
          phase('swing', d.swingActiveS);
          phase('recovery', d.recoveryS);
        }
        phase('cooldown', 0.4);
      } else {
        phase('aim', d.aimTelegraphS!);
        phase('burst', 0.4);
        phase('cooldown', d.cooldownS);
        phase('reposition', 0.6, 1.5);
      }
      phase('stunned', d.stunOnHeavyS);
      phase('idle', 0.4);
      phase('dead', deathDuration([], tuning.enemies, d));
      console.log(d.model, {
        frames,
        jump,
        worst,
        hand,
        worstHand,
        angle,
        worstAngle,
        ankle,
        boundary,
        head,
        chest,
        clips: [...clips],
      });
      expect([...clips]).toEqual(
        expect.arrayContaining(
          melee
            ? [...strikes]
            : d.id === 'pistolero'
              ? [
                  'Pistols_Ready_Loop',
                  'Pistols_Raise',
                  'Pistols_Aim_Loop',
                  'Pistols_Fire',
                  'Stagger_B',
                  'Death_B',
                ]
              : ['Rifle_Fire', 'Rifle_Raise', 'Rifle_Aim_Loop', 'Rifle_Reload'],
        ),
      );
      expect.soft(jump, worst).toBeLessThanOrEqual(0.25);
      expect.soft(hand, worstHand).toBeLessThanOrEqual(0.45);
      expect.soft(angle, worstAngle).toBeLessThanOrEqual(80);
      expect.soft(ankle).toBeGreaterThanOrEqual(-0.02);
      expect.soft(boundary).toBeLessThanOrEqual(0.01);
      expect.soft(head).toBeLessThanOrEqual(0.06);
      expect.soft(chest).toBeLessThanOrEqual(0.06);
    } finally {
      view.dispose();
    }
  },
  30000,
);

it.each(
  [trooper, gunner].flatMap((d) => [false, true].map((run) => ({ d, run }))),
)(
  '$d.model odcinki nóg w ośmiu kierunkach, bieg $run',
  async ({ d, run }) => {
    const values = [];
    for (let i = 0; i < 8; i++) {
      const heading = (i * Math.PI) / 4;
      const { draw, view, find, a, b } = await fixture(d, 'chase');
      let error = 0;
      try {
        b.heading = heading;
        b.speed = run
          ? d.moveSpeed
          : d.moveSpeed * (d.animation?.jogFromSpeedFrac ?? 0.5);
        b.bodyYaw = Math.max(
          -tuning.enemies.torsoAimLimitRad,
          Math.min(
            tuning.enemies.torsoAimLimitRad,
            Math.atan2(Math.sin(heading), Math.cos(heading)),
          ),
        );
        for (let j = 0; j < 120; j++) {
          Object.assign(a, b, { position: { ...b.position } });
          b.distance += dt * b.speed;
          b.stateTimeS += dt;
          b.position.x = b.distance * Math.sin(heading);
          b.position.z = b.distance * Math.cos(heading);
          draw();
          const pose = sampleHitboxPose(d, b)!;
          for (const [k, name] of [
            'thighL',
            'footL',
            'thighR',
            'footR',
          ].entries()) {
            const p = find('DEF-' + name)
              .getWorldPosition(new Vector3())
              .sub(b.position);
            error = Math.max(
              error,
              p.distanceTo(
                new Vector3().copy(
                  hitboxPoint(pose, 30 + 3 * k, 1, b.bodyYaw, 0),
                ),
              ),
            );
          }
        }
        values.push((error * 100).toFixed(2));
        expect.soft(error, String(i * 45)).toBeLessThanOrEqual(0.1);
      } finally {
        view.dispose();
      }
    }
    console.log(d.model, run ? 'bieg' : 'chód', 'nogi cm', values.join(' '));
  },
  30000,
);

/** Wygięta tarcza obejmuje tors skrzydłami, więc przy zetknięciu pudełek liczą się punkty jej ścian. */
function touchesSurface(shield: Object3D, whole: Box3, part: Box3) {
  if (!whole.intersectsBox(part)) return false;
  const steps = 8;
  const corners = [new Vector3(), new Vector3(), new Vector3()];
  const point = new Vector3();
  let hit = false;
  shield.traverse((node) => {
    if (hit || !(node instanceof Mesh)) return;
    const position = node.geometry.getAttribute('position');
    const index = node.geometry.index;
    const count = index?.count ?? position.count;
    for (let i = 0; i + 2 < count && !hit; i += 3) {
      corners.forEach((c, n) =>
        c
          .fromBufferAttribute(position, index ? index.getX(i + n) : i + n)
          .applyMatrix4(node.matrixWorld),
      );
      for (let u = 0; u <= steps; u++)
        for (let v = 0; u + v <= steps; v++) {
          point
            .copy(corners[0]!)
            .multiplyScalar(1 - (u + v) / steps)
            .addScaledVector(corners[1]!, u / steps)
            .addScaledVector(corners[2]!, v / steps);
          hit ||= part.containsPoint(point);
        }
    }
  });
  return hit;
}
it.each([
  'crusher',
  'pistolero',
  'bladeDancer',
  'shielder',
  'carapace',
  'leaper',
  'ram',
  'caller',
  'sniper',
  'securityChief',
  'lind',
  'orbisDirector',
  'paragon',
  'executor',
  'chainer',
  'colossus',
  'bomber',
  'engineer',
  'poisoner',
  'helixMedic',
  'warden',
  'orbisStrikeLead',
])(
  'A4 %s ciągłość ruchu GLB',
  async (id) => {
    const d = enemyDefinitions.get(id)!;
    await loadEnemyModel(d.model!);
    const cases = previewCases(d).filter(
      (c) =>
        c.id.startsWith('boss-') ||
        c.id.startsWith('support-') ||
        [
          'melee-combo',
          'special',
          'aim-fire-reload',
          'guard',
          'pistols',
          'cover-peek',
          'run-rifle',
          'melee-4',
          'melee-5',
        ].includes(c.id),
    );
    expect(cases.length).toBeGreaterThan(0);
    let jump = 0,
      hand = 0,
      angle = 0,
      ankle = Infinity,
      impact = 0,
      impacts = 0,
      strike: EnemyState = 'idle',
      worst = '',
      wi = '',
      wh = '',
      wa = '';
    const used = new Set<string>();
    const contacts = new Map<string, Vector3>();
    let slip = 0,
      planted = 0;
    for (const entry of cases) {
      const bus = new EventBus();
      const track = animationTrack(d, entry.id, bus);
      const view = new EnemyView(track.enemy, true, bus);
      try {
        await Promise.resolve();
        const find = (n: string) => view.root.getObjectByName(n)!;
        const skin = find('armored_body') as SkinnedMesh;
        const tip = find('baton_tip') ?? find('muzzle');
        const nodes = [...skin.skeleton.bones, ...(tip ? [tip] : [])];
        const prev = nodes.map(() => new Vector3()),
          rot = nodes.map(() => new Quaternion());
        const motion = new MotionSample();
        const clean = await clipReference(view, d, nodes);
        const draw = () => {
          view.render(1, dt);
          Reflect.apply(skin.onBeforeRender, skin, []);
          const b = track.enemy.current;
          const clip = motion.select(d, b);
          if (clip) used.add(clip);
          clean.advance(motion);
          // Chwila zadania obrażeń: broń ma być tam, gdzie prowadzi ją klip, a nie w drodze.
          if (
            tip &&
            strike === 'swing' &&
            b.state === 'recovery' &&
            clip &&
            'impact' in metadata[clip] &&
            !motion.layered
          ) {
            const hips = nodes.findIndex((node) => node.name === 'DEF-hips');
            const at = (j: number) => nodes[j]!.getWorldPosition(new Vector3());
            const late = at(nodes.length - 1)
              .sub(at(hips))
              .distanceTo(
                clean.parts.at(-1)!.p.clone().sub(clean.parts[hips]!.p),
              );
            impacts++;
            if (late > impact) {
              impact = late;
              wi = [entry.id, clip, track.frame].join('/');
            }
          }
          strike = b.state;
          if (b.move?.kind === 'charge' && b.move.phase === 'run') {
            for (const side of ['L', 'R']) {
              const p = find('DEF-foot' + side).getWorldPosition(new Vector3());
              if (p.y > tuning.enemies.directionalGait.ankleHeightM + 0.001) {
                contacts.delete(side);
                continue;
              }
              const start = contacts.get(side);
              if (start) {
                planted++;
                slip = Math.max(slip, Math.hypot(p.x - start.x, p.z - start.z));
              } else contacts.set(side, p);
            }
          }
          if (d.shield) {
            const box = new Box3().setFromObject(find('shield'), true);
            for (const name of [
              'helmet',
              'visor',
              'chest_plate',
              'abdomen_plate',
            ]) {
              const part = find(name);
              if (part)
                expect(
                  touchesSurface(
                    find('shield'),
                    box,
                    new Box3().setFromObject(part, true),
                  ),
                  id + ' ' + name + ' ' + track.frame,
                ).toBe(false);
            }
          }
          for (const [j, node] of nodes.entries()) {
            const p = view.root.worldToLocal(
                node.getWorldPosition(new Vector3()),
              ),
              q = node.getWorldQuaternion(new Quaternion());
            const label = [entry.id, clip, track.frame, node.name].join('/');
            if (track.frame) {
              const dist = p.distanceTo(prev[j]!) - clean.parts[j]!.step,
                deg =
                  (rot[j]!.angleTo(q) * 180) / Math.PI - clean.parts[j]!.turn;
              if (
                (b.state === 'swing' ||
                  (b.state === 'recovery' && b.stateTimeS === 0)) &&
                /hand|baton|thumb|f_/.test(node.name)
              ) {
                if (dist > hand) {
                  hand = dist;
                  wh = label;
                }
              } else if (dist > jump) {
                jump = dist;
                worst = label;
              }
              if (deg > angle) {
                angle = deg;
                wa = label;
              }
            }
            if (node.name.startsWith('DEF-foot')) ankle = Math.min(ankle, p.y);
            prev[j]!.copy(p);
            rot[j]!.copy(q);
          }
        };
        draw();
        track.advance(track.length, draw);
      } finally {
        view.dispose();
      }
    }
    console.log(
      'A4',
      id,
      ...[jump, hand, angle, ankle, impact].map((v) => v.toFixed(4)),
      impacts,
      wi,
      worst,
      wh,
      wa,
      [...used].join(','),
    );
    if (d.charge) {
      console.log('Taran podpór', planted, 'ślizg [m]', slip);
      expect(planted).toBeGreaterThan(5);
      expect(slip).toBeLessThanOrEqual(0.03);
    }
    expect.soft(jump, worst).toBeLessThanOrEqual(0.25);
    expect.soft(hand, wh).toBeLessThanOrEqual(0.45);
    expect.soft(angle, wa).toBeLessThanOrEqual(80);
    expect.soft(ankle).toBeGreaterThanOrEqual(-0.02);
    expect.soft(impact, wi).toBeLessThanOrEqual(0.03);
  },
  30000,
);
it('A4 zestawy wszystkich modeli humanoidalnych', () => {
  for (const d of enemyDefinitions.values()) {
    if (
      !d.model ||
      d.boss?.view ||
      d.chimera ||
      d.model === 'enemy_crawler' ||
      ![
        'assaulter',
        'executor',
        'shielder',
        'support',
        'medic',
        'sniper',
        'gunner',
        'boss',
      ].includes(d.kind)
    )
      continue;
    const set = motionSet(d);
    expect(set, d.id).toBeDefined();
    const expected =
      d.id === 'pistolero'
        ? 'pistols'
        : d.kind === 'support' || d.kind === 'medic'
          ? 'support'
          : d.kind === 'shielder'
            ? 'shield'
            : d.kind === 'gunner' ||
                d.kind === 'sniper' ||
                d.id.startsWith('orbis')
              ? 'rifle'
              : d.id === 'lind'
                ? 'cast'
                : d.boss
                  ? 'boss'
                  : d.id === 'crusher'
                    ? 'hammer'
                    : d.id === 'bladeDancer'
                      ? 'twin'
                      : 'melee';
    expect(set, d.id).toBe(expected);
    for (const [i, name] of variants(d).entries()) {
      const b = animationTrack(d, 'melee-' + (i + 1)).enemy.current;
      expect(new MotionSample().select(d, b), d.id).toBe(name);
    }
  }
});

it('A4 kontakt, ponowienie alarmu, dystans gestu i przerwanie zapowiedzią', () => {
  const track = animationTrack(trooper, 'idle');
  const b = track.enemy.current;
  const orders = { rushing: false, visible: true };
  Object.assign(track.enemy, { orders });
  const watch = watchMotions(track.enemy);
  const motion = new MotionSample();
  const advance = (seconds: number) => {
    watch.sync(seconds);
    return motion.select(trooper, b);
  };
  try {
    expect(advance(0)).toBe('Melee_Alert');
    expect(advance(1)).not.toBe('Melee_Alert');
    orders.visible = false;
    advance(1);
    orders.visible = true;
    expect(advance(1)).not.toBe('Melee_Alert');
    orders.visible = false;
    advance(3);
    orders.visible = true;
    expect(advance(0)).toBe('Melee_Alert');
    b.state = 'telegraph';
    expect(advance(dt)).toMatch(/^Melee_Slash/);
    b.state = 'chase';
    orders.rushing = true;
    b.targetDistanceM = 5;
    expect(advance(dt)).not.toBe('Melee_Taunt');
    orders.rushing = false;
    advance(dt);
    orders.rushing = true;
    b.targetDistanceM = 5.1;
    expect(advance(dt)).toBe('Melee_Taunt');
    expect(advance(1.3)).not.toBe('Melee_Taunt');
    b.shaken = true;
    expect(advance(dt)).toBe('Melee_Shaken_Loop');
  } finally {
    watch.dispose();
  }
});
it.each([
  ['orbisStrikeLead', 'fan'],
  ['orbisDirector', 'fan'],
  ['orbisDirector', 'laser'],
] as const)('A8 %s %s lufa w chwili strzału', async (id, kind) => {
  const d = enemyDefinitions.get(id)!;
  const { view, a, b, find, draw } = await fixture(d);
  const track = animationTrack(d, 'boss-' + kind);
  try {
    while (track.frame < track.length - 1 && b.state !== 'swing') {
      Object.assign(a, b);
      track.advance(1);
      Object.assign(b, track.enemy.current);
      draw();
    }
    expect(b.state).toBe('swing');
    expect(b.stateTimeS).toBe(0);
    const sample = new MotionSample();
    const name = kind === 'fan' ? 'Rifle_Fan' : 'Rifle_Laser';
    expect(sample.select(d, b)).toBe(name);
    expect(sample.time).toBe(metadata[name].windup);
    const axis = new Vector3(0, 0, 1).transformDirection(
      find('rifle').matrixWorld,
    );
    if (kind === 'laser') axis.y = 0;
    const deg =
      (axis.angleTo(new Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw))) * 180) /
      Math.PI;
    console.log('A8 lufa', id, kind, deg);
    expect(deg).toBeLessThanOrEqual(12);
  } finally {
    view.dispose();
  }
});

it('A4 bossowie pobierają granice faz z metadanych i czasu wzorca', () => {
  const motion = new MotionSample();
  for (const id of [
    'paragon',
    'securityChief',
    'lind',
    'orbisDirector',
    'orbisStrikeLead',
  ]) {
    const d = enemyDefinitions.get(id)!;
    const specs = d.boss!.attackAnimations!;
    for (const attack of d.boss!.phases.flatMap((p) => p.patterns)) {
      const name =
        id.startsWith('orbis') && attack.kind === 'fan'
          ? 'Rifle_Fan'
          : id.startsWith('orbis') && attack.kind === 'laser'
            ? 'Rifle_Laser'
            : (specs[attack.kind as keyof typeof specs]!
                .clip as keyof typeof metadata);
      const data = metadata[name];
      const b = { ...snapshot('telegraph', attack.telegraphS), attack };
      expect(motion.select(d, b)).toBe(name);
      if ('windup' in data) {
        expect(motion.time).toBeCloseTo(data.windup);
        b.state = 'swing';
        b.stateTimeS = d.swingActiveS;
        expect(motion.select(d, b)).toBe(name);
        expect(motion.time).toBeCloseTo(data.impact);
        b.state = 'recovery';
        b.stateTimeS = attack.recoveryS;
        expect(motion.select(d, b)).toBe(name);
        expect(motion.time).toBeCloseTo(1);
      } else {
        expect(motion.time).toBeCloseTo(1);
        expect(
          motion.select(d, {
            ...b,
            state: 'swing',
            stateTimeS: 0,
            shieldUp: true,
          }),
        ).toBe('Cast_Barrier_Loop');
      }
    }
    // Lind ma własny finał: zostaje na kolanach.
    expect(motion.select(d, snapshot('dead'))).toBe(
      id === 'lind'
        ? undefined
        : id.startsWith('orbis')
          ? 'Rifle_Death_Boss'
          : 'Death_Boss',
    );
  }
});
it('A8 pełny klip w odnowieniu, krótsze okno i brak czasu na przeładowanie', () => {
  const sample = new MotionSample();
  for (const id of [
    'rocketeer',
    'grenadier',
    'mortarman',
    'netter',
    'sniper',
    'shotgunner',
  ]) {
    const d = enemyDefinitions.get(id)!;
    const state = { ...snapshot('cooldown', 0.5), shotTimeS: 0.5 };
    const launcher = id !== 'sniper' && id !== 'shotgunner';
    const threshold =
      metadata.Launcher_Fire.durationS +
      metadata.Launcher_Reload.durationS +
      tuning.enemies.enemyMotions.reloadMarginS;
    bindMotion(state, { cooldownS: threshold });
    expect(sample.select(d, state), id).toBe(
      launcher ? 'Launcher_Reload' : 'Rifle_Reload',
    );
    bindMotion(state, { cooldownS: threshold - dt });
    expect(sample.select(d, state)).toBe('Rifle_Reload');
    bindMotion(state, { cooldownS: 1.5 });
    expect(sample.select(d, state)).toBe('Rifle_Aim_Loop');
  }
});
it('A8 czas upadku i koniec klipu w podglądzie', () => {
  for (const d of [trooper, gunner]) {
    const t = animationTrack(d, 'death-b');
    t.advance(t.length);
    const b = t.enemy.current;
    expect(b.death?.durationS).toBe(0.52);
    const sample = new MotionSample();
    const name = sample.select(d, b, 0.52)!;
    expect(sample.seconds(metadata[name].durationS)).toBeCloseTo(0.56);
    expect(deathDuration(['#execute'], tuning.enemies, d)).toBeCloseTo(0.21);
  }
  // Chimera nie ma wspólnego zestawu ruchów, ale pada własnym klipem.
  expect(
    deathDuration([], tuning.enemies, enemyDefinitions.get('chimera')!),
  ).toBe(tuning.enemies.chimeraDeathClipS);
  for (const id of ['drone', 'lind', 'kane']) {
    expect(deathDuration([], tuning.enemies, enemyDefinitions.get(id)!)).toBe(
      0.34,
    );
  }
});
it.each(['securityChief', 'paragon', 'orbisDirector', 'orbisStrikeLead'])(
  '%s: boss klęka, zastyga i pada w miejscu, zanim skończą się efekty śmierci',
  async (id) => {
    const d = { ...enemyDefinitions.get(id)! };
    expect(deathDuration([], tuning.enemies, d)).toBe(1.6);
    expect(deathDuration([], tuning.enemies, d)).toBeLessThan(
      tuning.vfx.bossDeathFxS,
    );
    await prepareEnemyView(d);
    const track = animationTrack(d, 'death-b');
    const view = createEnemyView(track.enemy, true);
    await Promise.resolve();
    const at = (name: string) =>
      view.root.getObjectByName(name)!.getWorldPosition(new Vector3());
    const size = view.root
      .getObjectByName('DEF-hips')!
      .getWorldScale(new Vector3()).y;
    const head: number[] = [];
    let moved = 0;
    track.advance(Math.round(1.55 / dt), () => {
      view.render(1, dt);
      const skin = view.root.getObjectByName('armored_body') as SkinnedMesh;
      Reflect.apply(skin.onBeforeRender, skin, []);
      view.root.updateMatrixWorld(true);
      head.push(at('DEF-head').y / size);
      moved = Math.max(
        moved,
        Math.hypot(view.root.position.x, view.root.position.z),
      );
    });
    view.dispose();
    const height = (s: number) => head[Math.round(s / dt)]!;
    expect(height(0)).toBeGreaterThan(1.4);
    for (const s of [0.7, 0.85, 1]) {
      expect(height(s)).toBeGreaterThan(0.95);
      expect(height(s)).toBeLessThan(1.25);
    }
    expect(height(1.5)).toBeLessThan(0.4);
    expect(moved).toBe(0);
  },
);
it.each([
  'gunner',
  'heavyGunner',
  'rocketeer',
  'orbisDirector',
  'securityChief',
])(
  '%s: przy upadku broń zostaje nad posadzką',
  async (id) => {
    const d = { ...enemyDefinitions.get(id)! };
    await prepareEnemyView(d);
    const point = new Vector3();
    for (const name of [
      'death-b',
      'death-f',
      'death-l',
      'death-r',
      'death-head',
    ]) {
      const track = animationTrack(d, name);
      const view = createEnemyView(track.enemy, true);
      await Promise.resolve();
      const size = view.root
        .getObjectByName('DEF-hips')!
        .getWorldScale(new Vector3()).y;
      let lowest = Infinity;
      track.advance(Math.floor((d.boss ? 1.6 : 0.5) / dt), () => {
        view.render(1, dt);
        const skin = view.root.getObjectByName('armored_body') as SkinnedMesh;
        Reflect.apply(skin.onBeforeRender, skin, []);
        view.root.updateMatrixWorld(true);
        view.root.getObjectByName('hand_R')!.traverse((node) => {
          if (!(node instanceof Mesh) || !node.visible) return;
          const vertices = node.geometry.getAttribute('position');
          for (let i = 0; i < vertices.count; i += 3)
            lowest = Math.min(
              lowest,
              point
                .fromBufferAttribute(vertices, i)
                .applyMatrix4(node.matrixWorld).y,
            );
        });
      });
      view.dispose();
      expect.soft(lowest / size, name).toBeGreaterThan(-0.18);
    }
  },
  30000,
);
it('A4 wyrzutnie, pojedynczy odrzut śrutówki, osłona i ściana', () => {
  const motion = new MotionSample();
  for (const id of [
    'grenadier',
    'rocketeer',
    'netter',
    'mortarman',
    'sniper',
    'shotgunner',
  ]) {
    const d = enemyDefinitions.get(id)!;
    const b = { ...snapshot('burst', 0.1), shotTimeS: 0, burstAgeS: 0.1 };
    expect(motion.select(d, b)).toBe('Launcher_Fire');
    expect(motion.time).toBe(id === 'shotgunner' ? 0.1 : 0);
  }
  const ram = enemyDefinitions.get('ram')!;
  expect(
    motion.select(ram, { ...snapshot('stunned'), finishedMove: 'charge' }),
  ).toBe('Stagger_B');
  const b = snapshot('aim');
  for (const phase of ['peekIn', 'peekOut', 'hide'] as const) {
    b.cover = {
      phase,
      phaseT: 0.3,
      crouch: 0.5,
      height: 'low',
      side: 'over',
      yaw: 0,
    };
    expect(motion.select(gunner, b)).toBe(
      phase === 'hide' ? 'Rifle_Cover_Loop' : 'Rifle_Cover_Raise',
    );
    if (phase !== 'hide')
      expect(motion.time).toBeCloseTo(phase === 'peekIn' ? 0.7 : 0.3);
  }
  expect(() => animationTrack(trooper, 'support-build')).toThrow(
    /support-build.*assaulter/,
  );
  const bus = new EventBus();
  const hits: number[] = [];
  const track = animationTrack(trooper, 'flinch-burst', bus);
  bus.on('damage_dealt', () => hits.push(track.frame));
  track.advance(track.length);
  expect(hits.length).toBe(6);
  hits.forEach((frame, i) =>
    expect(Math.abs((frame - hits[0]!) * dt - i * 0.09)).toBeLessThan(dt / 2),
  );
});
it('A4 odłamki trafiają w głowę i środek ostatniej pozy, z obrotem i przesunięciem', async () => {
  const { view, b, bus } = await fixture(gunner, 'dead');
  b.yaw = Math.PI / 2;
  b.position = { x: 1, y: 2, z: 3 };
  b.death = {
    dir: { x: -1, y: 0, z: 0 },
    durationS: deathDuration([], tuning.enemies, gunner),
  };
  try {
    for (const headshot of [false, true]) {
      bus.emit('enemy_killed', { id: 4, killer: null, tags: [], headshot });
      const frame =
        baked.clips[headshot ? 'Rifle_Death_Drop' : 'Rifle_Death_B'].frames.at(
          -1,
        )!;
      const slide = tuning.enemies.deathCollapseSlideM;
      const origins = deathOrigins(bus, 4, slide)!;
      expect(origins.head.x).toBeCloseTo(1 + frame[2]! - slide);
      expect(origins.head.y).toBeCloseTo(2 + frame[1]!);
      expect(origins.head.z).toBeCloseTo(3 - frame[0]!);
      expect(origins.body.x).toBeCloseTo(
        1 + (frame[8]! + frame[14]!) / 2 - slide,
      );
    }
  } finally {
    view.dispose();
  }
  expect(deathOrigins(bus, 4, 0)).toBeUndefined();
});

it('inżynier klęka przed budową i wstaje tym samym klipem od końca', () => {
  const definition = enemyDefinitions.get('engineer')!;
  const track = animationTrack(definition, 'support-build');
  const sample = new MotionSample();
  const kneelS = metadata.Support_Kneel.durationS;
  const seen: { clip?: string; time: number; progress: number }[] = [];
  const look = () => {
    const b = track.enemy.current;
    if (!b.support?.deploy) return;
    sample.select(definition, b);
    seen.push({
      clip: sample.clip,
      time: sample.time,
      progress: b.support.deploy.progress,
    });
  };
  look();
  track.advance(track.length, look);
  const clips = seen.map((s) => s.clip);
  const from = clips.indexOf('Support_Build_Loop');
  const to = clips.lastIndexOf('Support_Build_Loop');
  expect(from * dt).toBeCloseTo(kneelS, 1);
  expect((seen.length - 1 - to) * dt).toBeCloseTo(kneelS, 1);
  expect(new Set(clips.slice(from, to + 1)).size).toBe(1);
  // Zejście i wstanie nie przeskakują: kolejne próbki dzieli najwyżej krok symulacji.
  for (const part of [seen.slice(0, from), seen.slice(to + 1)])
    part.slice(1).forEach((s, i) => {
      expect(s.clip).toBe('Support_Kneel');
      expect(Math.abs(s.time - part[i]!.time)).toBeLessThan(dt * 1.5);
    });
  expect(seen[0]!.time).toBeLessThan(dt);
  expect(seen.at(-1)!.time).toBeLessThan(dt * 1.5);
});
