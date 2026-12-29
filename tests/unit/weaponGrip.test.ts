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

  it.each(['kineticScatter', 'parallax', 'loom'])(
    '%s synchronizuje mechanizm z cyklem strzału',
    async (weapon) => {
      vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
        async (url) =>
          new GLTFLoader().parseAsync(
            new Uint8Array(readFileSync('public' + url)).buffer,
            '',
          ),
      );
      const bus = new EventBus();
      const gun = new FppBlaster(bus, 1, {
        modelOf: (id) => weaponDefinitions.get(id)?.model,
      });
      const shot = { owner: 1, weapon };
      const part = (name: string) => gun.root.getObjectByName(name)!;
      const frame = () => gun.place(new Matrix4(), 0.1);
      try {
        bus.emit('weapon_switched', { ...shot, slot: 0 });
        await gun.load();
        frame();
        const start = part('support').position.z;
        if (weapon === 'loom') {
          expect(part('ready_l').visible).toBe(true);
          bus.emit('weapon_fired', shot);
          frame();
          expect(part('shuttle_l').rotation.z).toBeGreaterThan(0);
          expect(part('shuttle_r').rotation.z).toBeCloseTo(0);
        }
        bus.emit('weapon_cycle', { ...shot, progress: 1 });
        frame();
        if (weapon === 'kineticScatter') {
          expect(part('gauge_4').visible).toBe(true);
          bus.emit('weapon_cycle', { ...shot, progress: 0 });
          bus.emit('weapon_fired', shot);
          frame();
          frame();
          expect(part('gauge_0').visible).toBe(false);
          expect(part('carriage').position.z).toBeGreaterThan(0.04);
          expect(part('support').position.z - start).toBeCloseTo(
            part('carriage').position.z,
            6,
          );
        } else if (weapon === 'loom') {
          expect(part('ready_r').visible).toBe(true);
          expect(part('ready_l').visible).toBe(false);
          bus.emit('weapon_fired', shot);
          frame();
          expect(part('shuttle_r').rotation.z).toBeLessThan(0);
          expect(part('shuttle_l').rotation.z).toBe(0);
        } else {
          bus.emit('weapon_cycle', { ...shot, progress: 0.5 });
          frame();
          expect(part('phase_wheel').rotation.z).toBeCloseTo(Math.PI / 2);
          expect(part('gate_left').position.z).toBeGreaterThan(0);
          expect(part('gate_right').position.z).toBeCloseTo(
            -part('gate_left').position.z,
          );
          bus.emit('weapon_cycle', { ...shot, progress: 0 });
          bus.emit('weapon_echo', shot);
        }
        for (let i = 0; i < 6; i++) frame();
        expect(part('support').position.z).toBeCloseTo(start, 6);
        if (weapon === 'parallax') expect(part('gate_left').position.z).toBe(0);
      } finally {
        gun.dispose();
      }
    },
  );

  it('łuk nie ma przyrządów, cięciwa podąża za ramionami i wraca do pozycji początkowej', async () => {
    const loader = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation(async (url) =>
        new GLTFLoader().parseAsync(
          new Uint8Array(readFileSync('public' + url)).buffer,
          '',
        ),
      );
    const bus = new EventBus();
    const gun = new FppBlaster(bus, 1, {
      modelOf: (id) => weaponDefinitions.get(id)?.model,
    });
    const shot = { owner: 1, weapon: 'pulseBow' };
    try {
      bus.emit('weapon_switched', { ...shot, slot: 0 });
      await gun.load();
      const camera = new Matrix4();
      gun.place(camera, 0.1);
      expect(gun.adsEye()).toBeUndefined();
      expect(weaponDefinitions.get('pulseBow')!.ironSight).toBeUndefined();
      const nock = gun.root.getObjectByName('nock')!;
      const start = nock.position.clone();
      const sides = ['top', 'bottom'].map((key) => {
        const cord = gun.root.getObjectByName('string_' + key)!;
        const tip = gun.root.getObjectByName('tip_' + key)!;
        const end = cord.worldToLocal(tip.getWorldPosition(new Vector3()));
        return { cord, tip, end };
      });
      const verify = () => {
        for (const { cord, tip, end } of sides) {
          expect(cord.position.distanceTo(nock.position)).toBeLessThan(1e-5);
          expect(
            cord
              .localToWorld(end.clone())
              .distanceTo(tip.getWorldPosition(new Vector3())),
          ).toBeLessThan(1e-5);
        }
      };
      bus.emit('weapon_draw', { ...shot, progress: 1, perfect: true });
      gun.place(camera, 0.1, 1);
      expect(nock.position.z - start.z).toBeGreaterThan(0.2);
      verify();
      bus.emit('weapon_draw', { ...shot, progress: 0, perfect: false });
      bus.emit('weapon_fired', shot);
      for (let i = 0; i < 30; i++) {
        gun.place(camera, 1 / 60);
        verify();
      }
      expect(nock.position.distanceTo(start)).toBeLessThan(1e-5);
    } finally {
      gun.dispose();
      loader.mockRestore();
    }
  });

  it('każda broń ma chwyt z istniejącymi pozami dłoni', () => {
    expect(weaponDefinitions.size).toBe(29);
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
    'parallax',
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
