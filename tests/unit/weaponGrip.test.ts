import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FppOffhand } from '../../src/render/fppOffhand';
import { tuning } from '../../src/core/tuning';
import { Euler, Matrix4, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  loadWeapon,
  weaponDefinitions,
  weaponGripOfModel,
  weaponGripSchema,
} from '../../src/combat/weapons/weaponSchema';
import { isHandPose } from '../../src/render/handPoses';
import { FppBlaster } from '../../src/render/fppBlaster';
import { EventBus } from '../../src/core/events';
import pistol from '../../src/data/weapons/pistol.json';

const grip = {
  offset: [0.001, -0.01, 0.02],
  rotation: [0.1, 0, 0],
  pose: 'gripPistol',
  firePose: 'gripPistolFire',
  support: { offset: [0, 0.01, 0], pose: 'supportRifle' },
};

afterEach(() => vi.restoreAllMocks());

describe('chwyt broni (pole grip)', () => {
  it('waliduje przesunięcie, obrót, pozy i opcjonalną dłoń podpierającą', () => {
    expect(weaponGripSchema.safeParse(grip).success).toBe(true);
    const minimal = {
      offset: grip.offset,
      pose: grip.pose,
      firePose: grip.firePose,
    };
    expect(weaponGripSchema.safeParse(minimal).success).toBe(true);
    expect(
      weaponGripSchema.safeParse({ ...grip, offset: [0, Infinity, 0] }).success,
    ).toBe(false);
    expect(
      weaponGripSchema.safeParse({ ...grip, offset: [0, 0] }).success,
    ).toBe(false);
    expect(weaponGripSchema.safeParse({ ...grip, pose: '' }).success).toBe(
      false,
    );
    expect(
      weaponGripSchema.safeParse({ ...grip, extra: 1 } as unknown).success,
    ).toBe(false);
    expect(
      weaponGripSchema.safeParse({
        ...grip,
        support: { offset: [0, 0, 0] },
      }).success,
    ).toBe(false);
    expect(() =>
      loadWeapon({ ...pistol, grip: { offset: [0, 0, 0] } }),
    ).toThrow();
    expect(loadWeapon({ ...pistol, grip }).grip).toEqual(grip);
  });

  it('każda broń ma chwyt z istniejącymi pozami dłoni', () => {
    expect(weaponDefinitions.size).toBe(25);
    for (const definition of weaponDefinitions.values()) {
      const g = definition.grip;
      expect(g, definition.id).toBeDefined();
      for (const name of [g!.pose, g!.firePose, g!.support?.pose ?? 'support'])
        expect(isHandPose(name), `${definition.id}: ${name}`).toBe(true);
      // Kilka broni może dzielić model (np. karabiny przed własnymi modelami) — chwyt modelu jest wtedy wspólny.
      expect(weaponGripOfModel(definition.model!)).toEqual(g);
    }
    expect(weaponGripOfModel('brak_modelu')).toBeUndefined();
  });

  it.each([
    'pistol',
    'blaster',
    'revolver',
    'stunner',
    'empPistol',
    'grawiton',
  ])(
    '%s: dłoń podpierająca obejmuje palce prawej od przodu, kciuki są nad małymi palcami',
    async (weapon) => {
      vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
        async (url) => {
          const bytes = readFileSync(`public${url}`);
          return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
        },
      );
      const bus = new EventBus();
      const gun = new FppBlaster(bus, 1, {
        modelOf: (id) => weaponDefinitions.get(id)?.model,
      });
      const left = new FppOffhand(bus, 1);
      const camera = new Matrix4().makeRotationY(0.5).setPosition(3, 2, 1);
      try {
        bus.emit('weapon_switched', { owner: 1, weapon, slot: 0 });
        await Promise.all([gun.load(), left.load()]);
        for (const aim of [0, 1]) {
          for (const firing of [false, true]) {
            if (firing) bus.emit('weapon_fired', { owner: 1, weapon });
            gun.place(camera, firing ? 0 : 0.1, aim);
            left.place(
              camera,
              0,
              'gun',
              false,
              gun.supportMatrix(),
              gun.supportPose,
            );
            const inverse = gun.root.matrix.clone().invert();
            const point = (rig: typeof gun.hand, name: string) =>
              rig.root
                .getObjectByName(name)!
                .getWorldPosition(new Vector3())
                .applyMatrix4(inverse);
            for (const rig of [gun.hand, left.rig]) {
              expect(point(rig, 'index_1').y).toBeGreaterThan(
                point(rig, 'pinky_1').y,
              );
              expect(point(rig, 'thumb_3').y).toBeGreaterThan(
                point(rig, 'middle_1').y,
              );
              const joint = rig.root.getObjectByName('wrist')!;
              expect(2 * Math.acos(Math.abs(joint.quaternion.w))).toBeLessThan(
                tuning.hands.arm.gripWristMaxRad + 0.001,
              );
            }
            expect(point(left.rig, 'wrist').x).toBeLessThan(
              point(gun.hand, 'wrist').x,
            );
            expect(point(left.rig, 'index_2').z).toBeLessThan(
              point(gun.hand, 'middle_2').z,
            );
            expect(point(left.rig, 'index_1').x).toBeLessThan(0);
            expect(point(left.rig, 'index_3').x).toBeGreaterThan(0);
          }
        }
      } finally {
        gun.dispose();
        left.dispose();
      }
    },
  );

  it('FppBlaster stawia dłoń i pozę według chwytu bieżącego modelu', async () => {
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
      async (url) => {
        const bytes = readFileSync(`public${url}`);
        return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
      },
    );
    const bus = new EventBus();
    const gun = new FppBlaster(bus, 1, {
      modelOf: (id) => weaponDefinitions.get(id)?.model,
    });
    try {
      await gun.load();
      for (const id of ['pistol', 'rifle'] as const) {
        bus.emit('weapon_switched', { owner: 1, weapon: id, slot: 0 });
        await gun.load();
        gun.place(new Matrix4(), 0);
        const g = weaponDefinitions.get(id)!.grip!;
        const [rx = 0, ry = 0, rz = 0] = g.rotation ?? [];
        const expected = new Matrix4()
          .makeRotationFromEuler(new Euler(rx, ry, rz, 'XYZ'))
          .setPosition(...g.offset);
        const actual = gun.hand.root.matrix
          .clone()
          .multiply(gun.hand.socketMatrix('socket_gun'));
        actual.elements.forEach((value, i) =>
          expect(value).toBeCloseTo(expected.elements[i]!, 5),
        );
        expect(gun.supportPose).toBe(g.support?.pose ?? 'support');
      }
    } finally {
      gun.dispose();
    }
  });
});
