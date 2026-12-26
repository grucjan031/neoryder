import { readFileSync } from 'node:fs';
import { Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import {
  bindMotion,
  MotionSample,
  reloadClip,
} from '../../src/enemies/animation/motionSet';
import { enemyDefinitions } from '../../src/enemies/registry';
import { prepareEnemyView, createEnemyView } from '../../src/enemies/views';
import { animationTrack } from '../../src/scenes/animTest';
import { getMaterial } from '../../src/render/materials';

beforeAll(() => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation((url) =>
    new GLTFLoader().parseAsync(
      Uint8Array.from(readFileSync('public' + url)).buffer,
      '',
    ),
  );
});
afterAll(() => vi.restoreAllMocks());

async function fixture(id: string) {
  const d = enemyDefinitions.get(id)!;
  await prepareEnemyView(d);
  const bus = new EventBus();
  const track = animationTrack(d, 'aim-fire-reload', bus);
  const view = createEnemyView(track.enemy, true, bus);
  await Promise.resolve();
  const find = (name: string) => view.root.getObjectByName(name)!;
  const hand = find('DEF-handL');
  const rifle = find('rifle');
  const draw = (dt: number) => {
    view.render(1, dt);
    const skin = find('armored_body');
    Reflect.apply(skin.onBeforeRender, skin, []);
    view.root.updateMatrixWorld(true);
  };
  return { d, track, view, find, hand, rifle, draw };
}

it.each([
  'gunner',
  'sniper',
  'shotgunner',
  'rocketeer',
  'netter',
  'grenadier',
  'mortarman',
  'pistolero',
])('A9 %s używa rekwizytu tylko w przeładowaniu w podglądzie', async (id) => {
  const { view, track, draw, find, d } = await fixture(id);
  const sample = new MotionSample();
  let seen = 0;
  try {
    expect(find('reloadProp')).toBeUndefined();
    track.advance(track.length, () => {
      draw(1 / 60);
      const clip = sample.select(d, track.enemy.current);
      if (find('reloadProp')?.visible) {
        expect(clip).toBe(reloadClip(d));
        seen++;
      }
    });
    console.log('A9 preview', id, seen);
    if (id === 'pistolero') expect(find('reloadProp')).toBeUndefined();
    else expect(seen).toBeGreaterThan(0);
  } finally {
    view.dispose();
  }
});

it.each(['gunner', 'sniper', 'shotgunner', 'rocketeer', 'netter'])(
  'A9 %s chwyt, okna klipu, przerwanie i zwolnienie geometrii',
  async (id) => {
    for (const speed of [0.7, 1.65]) {
      const { view, track, draw, find, d, hand, rifle } = await fixture(id);
      const state = track.enemy.current;
      state.state = 'cooldown';
      bindMotion(state, { cooldownS: 4 });
      const launcher = reloadClip(d) === 'Launcher_Reload';
      const frame =
        id === 'gunner' || id === 'sniper' ? find('rifle_frame') : undefined;
      const full = frame instanceof Mesh ? frame.geometry : undefined;
      if (id === 'gunner' || id === 'sniper') expect(full).toBeDefined();
      const windows = launcher
        ? [[0.72, 1.62] as const]
        : [[0.3, 0.46] as const, [0.52, 0.8] as const];
      const times = new Set([
        0,
        ...windows.flatMap(([a, b]) => [
          a - 0.0001,
          a,
          a + 0.0001,
          b - 0.0001,
          b,
          b + 0.0001,
        ]),
      ]);
      for (let i = 1; (i * speed) / 60 < (launcher ? 1.7 : 1); i++)
        times.add((i * speed) / 60);
      if (!launcher) for (const t of [0.72, 0.79, 0.79999]) times.add(t);
      else times.add(1.4);
      const sample = new MotionSample();
      let prev = 0,
        maxGrip = 0,
        seat = 0,
        angle = 0;
      const start = new Vector3();
      const released = vi.fn();
      try {
        for (const t of [...times].sort((a, b) => a - b)) {
          state.stateTimeS = 0.15 + t;
          draw((t - prev) / speed);
          prev = t;
          expect(sample.select(d, state)).toBe(reloadClip(d));
          expect(sample.time).toBeCloseTo(t, 8);
          const mesh = find('reloadProp');
          if (!(mesh instanceof Mesh)) throw Error('Brak rekwizytu');
          if (!t) mesh.geometry.addEventListener('dispose', released);
          if (frame instanceof Mesh) {
            if (t >= 0.3 && t < 0.8)
              expect(frame.geometry.index.count).toBe(
                full.index.count - 60 * 3,
              );
            else expect(frame.geometry).toBe(full);
          }
          expect(mesh.visible, String(t)).toBe(
            windows.some(([a, b]) => t >= a && t < b),
          );
          if (!mesh.visible && !(launcher && t === 1.62)) continue;
          expect(mesh.parent).toBe(hand);
          expect(mesh.material).toEqual([
            getMaterial(launcher ? 'enemyDark' : 'enemy'),
            getMaterial('enemyGlow'),
          ]);
          const center = mesh.getWorldPosition(new Vector3());
          const palm = hand
            .getWorldPosition(new Vector3())
            .lerp(find('DEF-f_middle01L').getWorldPosition(new Vector3()), 0.5);
          if (!launcher || t <= 1.4)
            maxGrip = Math.max(maxGrip, center.distanceTo(palm));
          if (t === 0.72) start.copy(rifle.worldToLocal(center.clone()));
          if (!launcher && id !== 'shotgunner' && t >= 0.79) {
            const tip = rifle.worldToLocal(
              mesh.localToWorld(new Vector3(0, 0.085, 0)),
            );
            seat = Math.max(
              seat,
              tip.distanceTo(
                new Vector3(
                  0,
                  id === 'gunner' ? -0.022 : -0.018,
                  id === 'gunner' ? 0.135 : 0.101,
                ),
              ),
            );
            // Broń schodzi dłoni naprzeciw, więc kierunek wbicia mierzymy względem broni.
            if (t === 0.79999)
              angle =
                (rifle
                  .worldToLocal(center)
                  .sub(start)
                  .angleTo(
                    tip.sub(rifle.worldToLocal(mesh.getWorldPosition(palm))),
                  ) *
                  180) /
                Math.PI;
          }
          if (launcher && t >= 1.4) {
            const p = rifle.worldToLocal(center);
            const muzzle = find('muzzle').position;
            seat = Math.max(seat, Math.hypot(p.x - muzzle.x, p.y - muzzle.y));
            expect(seat).toBeLessThan(0.001);
            if (t === 1.4) start.copy(p);
            if (t === 1.62) console.log('A9 slide', id, speed, start.z - p.z);
            expect(p.z).toBeLessThanOrEqual(start.z);
            expect(p.z + (id === 'rocketeer' ? 0.18 : 0.08)).toBeLessThan(
              muzzle.z,
            );
            expect(
              new Vector3(0, 1, 0)
                .transformDirection(mesh.matrixWorld)
                .dot(
                  new Vector3(0, 0, -1).transformDirection(rifle.matrixWorld),
                ),
            ).toBeCloseTo(1, 5);
          }
        }
        console.log('A9 grip', id, speed, maxGrip, seat, angle);
        expect(maxGrip).toBeLessThanOrEqual(0.08);
        expect(seat).toBeLessThanOrEqual(0.04);
        expect(angle).toBeLessThan(5);
        for (const next of ['idle', 'stunned', 'knockdown', 'dead'] as const) {
          state.state = 'cooldown';
          delete state.knockdown;
          state.stateTimeS = launcher ? 1 : 0.75;
          draw(0.2);
          expect(find('reloadProp').visible).toBe(true);
          state.state = next === 'knockdown' ? 'stunned' : next;
          if (next === 'knockdown') state.knockdown = { x: 0, z: -1 };
          state.stateTimeS = 0;
          draw(1 / 60);
          expect(find('reloadProp').visible).toBe(false);
        }
      } finally {
        view.dispose();
      }
      expect(hand.getObjectByName('reloadProp')).toBeUndefined();
      expect(released).toHaveBeenCalledTimes(1);
    }
  },
);
