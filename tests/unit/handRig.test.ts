import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  Euler,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SkinnedMesh,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { HandRig } from '../../src/render/handRig';
import {
  bladeGrip,
  handNodes,
  handPoses,
  handPosesSchema,
} from '../../src/render/handPoses';
import { FppBlade } from '../../src/render/fppBlade';
import { FppBlaster } from '../../src/render/fppBlaster';
import { FppOffhand } from '../../src/render/fppOffhand';
import { FppEquip } from '../../src/render/fppEquip';
import { FppMotion, shownHeld } from '../../src/render/fppMotion';
import { getMaterial } from '../../src/render/materials';
import { surfaceFor } from '../../src/render/fppMaterials';
import {
  bladeDefinitions,
  plasmaBladeDefinition,
  staffBladeDefinition,
  twinBladesDefinition,
} from '../../src/combat/melee/bladeSchema';
import type { BladeView } from '../../src/combat/melee/plasmaBlade';

const active: { dispose(): void }[] = [];
function keep<T extends { dispose(): void }>(value: T): T {
  active.push(value);
  return value;
}
const identity = new Matrix4();
const idle: BladeView = {
  state: 'idle',
  stage: 0,
  phase: null,
  phaseT: 0,
  charge: 0,
  blockAgeS: 0,
  guardBrokenS: 0,
  flight: null,
};
function closeMatrix(actual: Matrix4, expected: Matrix4): void {
  actual.elements.forEach((value, i) =>
    expect(Math.abs(value - expected.elements[i]!)).toBeLessThan(1e-5),
  );
}
/** Przejścia między pozami wygasają w ułamku sekundy: tyle klatek, by poza się ustała. */
function settle(blade: FppBlade, view: BladeView): void {
  for (let i = 0; i < 30; i++) blade.place(identity, view);
}
function worldVisible(node: Object3D): boolean {
  for (let current: Object3D | null = node; current; current = current.parent)
    if (!current.visible) return false;
  return true;
}
afterEach(() => {
  for (const item of active.splice(0)) item.dispose();
  vi.restoreAllMocks();
});

describe('hand data and joints', () => {
  it('validates all required poses and rejects unknown nodes and missing poses', () => {
    expect(handPosesSchema.safeParse({ poses: handPoses }).success).toBe(true);
    expect(
      handPosesSchema.safeParse({
        poses: { ...handPoses, open: { unknownJoint: [0, 0, 0] } },
      }).success,
    ).toBe(false);
    const missing = { ...handPoses, open: undefined };
    expect(handPosesSchema.safeParse({ poses: missing }).success).toBe(false);
    expect(
      handPosesSchema.safeParse({
        poses: { ...handPoses, open: { wrist: [Infinity, 0, 0] } },
      }).success,
    ).toBe(false);
  });

  it.each(['R', 'L'] as const)(
    'has every pose node and socket in the %s fallback',
    async (side) => {
      const rig = keep(new HandRig(side));
      await rig.load(false);
      for (const name of handNodes)
        expect(rig.root.getObjectByName(name), name).toBeDefined();
      for (const pose of Object.values(handPoses))
        for (const name of Object.keys(pose))
          expect(rig.root.getObjectByName(name)).toBeDefined();
      expect(rig.socketMatrix('socket_blade').determinant()).toBeCloseTo(1);
    },
  );

  it('slerps from rest × Euler XYZ without accumulating, including exact endpoints', () => {
    const rig = keep(new HandRig('R'));
    rig.setPose('open', 'open', 0);
    const node = rig.root.getObjectByName('thumb_1')!;
    const rest = node.quaternion.clone();
    const a = rest
      .clone()
      .multiply(
        new Quaternion().setFromEuler(
          new Euler(...handPoses.gripBlade.thumb_1!, 'XYZ'),
        ),
      );
    const b = rest
      .clone()
      .multiply(
        new Quaternion().setFromEuler(
          new Euler(...handPoses.gripGun.thumb_1!, 'XYZ'),
        ),
      );
    rig.setPose('gripBlade', 'gripGun', 0);
    expect(node.quaternion.equals(a)).toBe(true);
    rig.setPose('gripBlade', 'gripGun', 1);
    expect(node.quaternion.equals(b)).toBe(true);
    rig.setPose('gripBlade', 'gripGun', 0.5);
    expect(node.quaternion.angleTo(a.clone().slerp(b, 0.5))).toBeLessThan(1e-7);
    rig.setPose('gripBlade', 'gripGun', 0);
    expect(node.quaternion.equals(a)).toBe(true);
    // Pominięte stawy wracają do spoczynku.
    const wrist = rig.root.getObjectByName('wrist')!;
    wrist.rotation.x = 1;
    rig.setPose('relaxed', 'open', 1);
    expect(wrist.quaternion.equals(new Quaternion())).toBe(true);
  });

  it.each(['R', 'L'] as const)(
    'aligns %s blade and gun sockets in a nontrivial parent transform',
    (side) => {
      const rig = keep(new HandRig(side));
      const item = new Matrix4().compose(
        new Vector3(2, -0.4, -3),
        new Quaternion().setFromEuler(new Euler(0.7, -0.3, 1.2)),
        new Vector3(1, 1, 1),
      );
      for (const socket of [
        'socket_blade',
        'socket_gun',
        'socket_support',
      ] as const) {
        rig.setPose('gripBlade', 'gripGun', 0.4);
        rig.placeAt(item, socket);
        closeMatrix(
          rig.root.matrix.clone().multiply(rig.socketMatrix(socket)),
          item,
        );
      }
    },
  );
});

describe('FPP items and offhand', () => {
  it.each([plasmaBladeDefinition, staffBladeDefinition, twinBladesDefinition])(
    'keeps $id forward with its idle grip below the centre',
    async (definition) => {
      const blade = keep(new FppBlade(definition));
      await blade.load(false);
      blade.place(identity, idle);
      const items = blade.root.children.filter(
        (node) => node.name !== 'hand_R' && node.name !== 'hand_L',
      );
      for (const [index, rig] of (definition.offhand
        ? [blade.mainHand, blade.offHand]
        : [blade.mainHand]
      ).entries()) {
        expect(blade.supportMatrix() !== null).toBe(
          definition === plasmaBladeDefinition,
        );
        const item = items[index]!;
        const direction = new Vector3(0, 0, -1).transformDirection(item.matrix);
        // Pochylenie liczone na ekranie (rzut perspektywiczny z kamery w 0, patrzącej w -Z),
        // bo tak gracz widzi ostrze: część „do przodu” zbiega ku środkowi kadru.
        const hilt = new Vector3().setFromMatrixPosition(item.matrix);
        const tip = hilt.clone().addScaledVector(direction, 0.9);
        const dx = tip.x / -tip.z - hilt.x / -hilt.z;
        const dy = tip.y / -tip.z - hilt.y / -hilt.z;
        const inward = (Math.atan2(Math.abs(dx), dy) * 180) / Math.PI;
        if (definition === plasmaBladeDefinition) {
          // Pozycja przy prawym boku: cała klinga po prawej od celownika.
          expect(hilt.x).toBeGreaterThan(0);
          expect(dx).toBeGreaterThan(0);
          expect(inward).toBeGreaterThan(20);
          expect(inward).toBeLessThan(45);
        } else {
          expect(inward).toBeGreaterThanOrEqual(2);
          expect(inward).toBeLessThanOrEqual(12);
          expect(dx * hilt.x).toBeLessThan(0);
        }
        expect(direction.z).toBeLessThan(0);
        expect(item.matrix.elements[13]).toBeLessThanOrEqual(
          definition === plasmaBladeDefinition
            ? bladeGrip.twoHandPosition[1]
            : bladeGrip.idlePosition[1],
        );
        const socket = rig.root.matrix
          .clone()
          .multiply(rig.socketMatrix('socket_blade'));
        const unmirrored = item.matrix.clone();
        if (index === 1) unmirrored.scale(new Vector3(-1, 1, 1));
        closeMatrix(socket, unmirrored);
      }
    },
  );

  it('attaches blade hands without mirroring the left rig', async () => {
    const blade = keep(new FppBlade(twinBladesDefinition));
    await blade.load(false);
    blade.place(identity, idle);
    const items = blade.root.children.filter(
      (node) => node.name !== 'hand_R' && node.name !== 'hand_L',
    );
    closeMatrix(
      blade.mainHand.root.matrix
        .clone()
        .multiply(blade.mainHand.socketMatrix('socket_blade')),
      items[0]!.matrix,
    );
    const unmirrored = items[1]!.matrix.clone().scale(new Vector3(-1, 1, 1));
    closeMatrix(
      blade.offHand.root.matrix
        .clone()
        .multiply(blade.offHand.socketMatrix('socket_blade')),
      unmirrored,
    );
    expect(blade.offHand.root.matrix.determinant()).toBeCloseTo(1);
    expect(blade.offHand.root.visible).toBe(true);
  });

  it('wykończenie prowadzi prawą rękę osobnym ruchem i wraca do spoczynku', () => {
    const blade = keep(new FppBlade(twinBladesDefinition));
    blade.place(identity, idle);
    const rightIdle = blade.mainHand.root.matrix.clone();
    const leftIdle = blade.offHand.root.matrix.clone();
    blade.place(identity, {
      ...idle,
      state: 'light',
      stage: 1,
      phase: 'active',
      phaseT: 0.5,
    });
    const light = blade.mainHand.root.matrix.clone();
    blade.place(identity, {
      ...idle,
      execution: { phase: 'active', phaseT: 0.5 },
    });
    expect(blade.mainHand.root.matrix.equals(light)).toBe(false);
    expect(blade.mainHand.root.matrix.equals(rightIdle)).toBe(false);
    closeMatrix(blade.offHand.root.matrix, leftIdle);
    settle(blade, {
      ...idle,
      execution: { phase: 'recovery', phaseT: 1 },
    });
    closeMatrix(blade.mainHand.root.matrix, rightIdle);
  });

  it('keeps an open right hand on throw and hides hands throughout an active staff spin', () => {
    const blade = keep(new FppBlade());
    blade.place(identity, idle);
    const rest = blade.mainHand.root.matrix.clone();
    settle(blade, {
      ...idle,
      state: 'throwing',
      flight: {
        previous: { x: 0, y: 0, z: 0 },
        position: { x: 0, y: 0, z: -1 },
        previousAgeS: 0,
        ageS: 1,
        returning: false,
      },
    });
    expect(worldVisible(blade.mainHand.root)).toBe(true);
    expect(blade.root.children[0]!.visible).toBe(false);
    expect(blade.supportMatrix()).toBeNull();
    closeMatrix(blade.mainHand.root.matrix, rest);
    const expected = keep(new HandRig('R'));
    expected.setPose('open', 'open', 0);
    expect(
      blade.mainHand.root
        .getObjectByName('index_2')!
        .quaternion.equals(
          expected.root.getObjectByName('index_2')!.quaternion,
        ),
    ).toBe(true);
    const staff = keep(new FppBlade(staffBladeDefinition));
    for (const phaseT of [0, 0.5, 1]) {
      staff.place(identity, {
        ...idle,
        state: 'heavy',
        phase: 'active',
        phaseT,
      });
      expect(staff.mainHand.root.visible).toBe(false);
    }
    staff.place(identity, idle);
    expect(staff.mainHand.root.visible).toBe(true);
  });

  it('po geście wraca do dolnego chwytu także na poruszającym się ostrzu', () => {
    const bus = new EventBus();
    const blade = keep(new FppBlade());
    const left = keep(new FppOffhand(bus, 1));
    const camera = new Matrix4().makeRotationY(1).setPosition(3, 2, 1);
    const place = (dt: number) =>
      left.place(camera, dt, 'blade', false, blade.supportMatrix());
    blade.place(camera, idle);
    place(0);
    expect(left.root.visible).toBe(true);
    const rest = left.root.matrix.clone();
    bus.emit('power_used', { user: 1, power: 'push' });
    place(tuning.hands.castS / 2);
    expect(left.root.matrix.equals(rest)).toBe(false);
    blade.place(camera, { ...idle, state: 'blocking' });
    blade.place(camera, { ...idle, state: 'blocking' }, 1);
    place(tuning.hands.castS);
    closeMatrix(
      left.root.matrix.clone().multiply(left.rig.socketMatrix('socket_blade')),
      blade.supportMatrix()!,
    );
  });

  it('utrzymuje zamach po puszczeniu naładowanego ataku i od razu prowadzi cięcie', () => {
    const blade = keep(new FppBlade());
    settle(blade, { ...idle, state: 'charging', charge: 1 });
    const item = blade.root.children[0]!;
    const charged = item.matrix.clone();
    const heavy = { ...idle, state: 'heavy', phase: 'windup' } as const;
    blade.place(identity, heavy);
    blade.place(
      identity,
      { ...heavy, phaseT: 0.5 },
      tuning.melee.heavyWindupS / 2,
    );
    closeMatrix(item.matrix, charged);
    blade.place(identity, { ...heavy, phase: 'active', phaseT: 0.5 });
    expect(item.matrix.elements[14]).toBeLessThan(charged.elements[14]);
  });

  it('cofa broń, przekracza punkt spoczynku i wygasza odrzut niezależnie od FPS', () => {
    const bus = new EventBus();
    const gun = keep(new FppBlaster(bus, 1));
    const z = () => gun.root.matrix.elements[14];
    gun.place(identity, 0);
    const rest = z();
    const fire = () =>
      bus.emit('weapon_fired', { owner: 1, weapon: 'blaster' });
    fire();
    gun.place(identity, 0);
    expect(z()).toBeGreaterThan(rest);
    gun.place(identity, 0.1);
    expect(z()).toBeLessThan(rest);
    const after = gun.root.matrix.clone();
    fire();
    for (let i = 0; i < 6; i++) gun.place(identity, 1 / 60);
    closeMatrix(gun.root.matrix, after);
    for (let i = 0; i < 60; i++) gun.place(identity, 1 / 60);
    expect(z()).toBeCloseTo(rest, 5);
  });

  it('attaches the gun to the right hand and squeezes its finger only for the owner shot', async () => {
    const bus = new EventBus();
    const gun = keep(new FppBlaster(bus, 1));
    await gun.load(false);
    gun.place(identity, 0);
    gun.root.updateMatrixWorld(true);
    closeMatrix(
      gun.hand.root.matrixWorld
        .clone()
        .multiply(gun.hand.socketMatrix('socket_gun')),
      gun.root.matrixWorld,
    );
    expect(gun.root.matrix.elements[12]).toBeGreaterThan(0);
    const finger = gun.hand.root.getObjectByName('index_2')!;
    const rest = finger.quaternion.clone();
    bus.emit('weapon_fired', { owner: 2, weapon: 'blaster' });
    gun.place(identity, 0);
    expect(finger.quaternion.equals(rest)).toBe(true);
    bus.emit('weapon_fired', { owner: 1, weapon: 'blaster' });
    gun.place(identity, 0);
    expect(finger.quaternion.angleTo(rest)).toBeGreaterThan(0.1);
    for (let i = 0; i < 120; i++) gun.place(identity, 1 / 60);
    expect(finger.quaternion.angleTo(rest)).toBeLessThan(1e-5);
    expect(gun.supportMatrix()).toBeNull();
  });

  it('shows a free left hand only with a single blade, supports guns and returns after casting', () => {
    const bus = new EventBus();
    const left = keep(new FppOffhand(bus, 1));
    left.place(identity, 0, 'blade', false);
    expect(left.root.visible).toBe(false);
    const rest = left.root.matrix.clone();
    bus.emit('power_used', { user: 2, power: 'push' });
    left.place(identity, tuning.hands.castS * 0.22, 'blade', false);
    closeMatrix(left.root.matrix, rest);
    bus.emit('power_used', { user: 1, power: 'push' });
    left.place(identity, tuning.hands.castS * 0.22, 'blade', false);
    expect(left.root.matrix.elements[14]).toBeLessThan(rest.elements[14]!);
    left.place(identity, tuning.hands.castS, 'blade', false);
    closeMatrix(left.root.matrix, rest);
    left.place(identity, 0, 'blade', true);
    expect(left.root.visible).toBe(false);
    bus.emit('power_used', { user: 1, power: 'push' });
    left.place(identity, tuning.hands.castS / 2, 'blade', true);
    expect(left.root.visible).toBe(false);
    left.place(identity, 0, 'blade', false);
    closeMatrix(left.root.matrix, rest);

    const support = new Matrix4().makeTranslation(-0.08, -0.23, -0.7);
    left.place(identity, 0, 'gun', false, support);
    closeMatrix(
      left.root.matrix
        .clone()
        .multiply(left.rig.socketMatrix('socket_support')),
      support,
    );
    const supported = left.root.matrix.clone();
    bus.emit('power_used', { user: 1, power: 'push' });
    left.place(identity, 0, 'gun', false, support);
    closeMatrix(left.root.matrix, supported);
    left.place(identity, tuning.hands.castS * 0.22, 'gun', false, support);
    expect(left.root.matrix.equals(supported)).toBe(false);
    left.place(
      identity,
      tuning.hands.castS * (1 - 0.22),
      'gun',
      false,
      support,
    );
    closeMatrix(left.root.matrix, supported);
    left.place(identity, 0, 'gun', false);
    expect(left.root.visible).toBe(false);
    bus.emit('power_used', { user: 1, power: 'push' });
    left.place(identity, tuning.hands.castS / 2, 'gun', false);
    expect(left.root.visible).toBe(true);
    left.place(identity, tuning.hands.castS, 'gun', false);
    expect(left.root.visible).toBe(false);
  });

  it('brightens only the casting instance and restores its material', () => {
    const bus = new EventBus();
    const left = keep(new FppOffhand(bus, 1));
    const other = keep(new HandRig('L'));
    const original = getMaterial('power').color.clone();
    const core = left.root.getObjectByName('resonance_core') as Mesh;
    const material = core.material;
    expect(material).not.toBe(getMaterial('power'));
    expect(material).not.toBe(
      (other.root.getObjectByName('resonance_core') as Mesh).material,
    );
    left.place(identity, 0, 'blade', false);
    bus.emit('power_used', { user: 1, power: 'push' });
    left.place(identity, tuning.hands.castS * 0.22, 'blade', false);
    expect(getMaterial('power').color.equals(original)).toBe(true);
    expect(
      material instanceof MeshBasicMaterial && material.color.equals(original),
    ).toBe(false);
    left.place(identity, tuning.hands.castS, 'blade', false);
    expect(
      material instanceof MeshBasicMaterial &&
        material.color.equals(getMaterial('player').color),
    ).toBe(true);
  });
});

describe('frame-only hand motion', () => {
  it('lowers the old item then raises the target continuously across the midpoint', () => {
    const motion = new FppMotion();
    const view = {
      held: 'blade',
      target: 'gun',
      swapping: true,
      swapT: 0,
    } as const;
    const equip = new FppEquip(tuning.hands);
    const at = (swapT: number) => {
      const held = { ...view, swapT };
      equip.update(
        0,
        shownHeld(held),
        held,
        'rifle',
        plasmaBladeDefinition,
        false,
        false,
      );
      return motion.place(identity, 0, 0, equip);
    };
    closeMatrix(at(0), identity);
    const middle = at(0.5).clone();
    expect(middle.elements[13]).toBeCloseTo(-tuning.hands.swapDropM);
    for (const swapT of [0.5 - 1e-8, 0.5 + 1e-8])
      closeMatrix(at(swapT), middle);
    at(1);
    for (let i = 0; i < 20; i++)
      equip.update(
        1 / 60,
        'gun',
        undefined,
        'rifle',
        plasmaBladeDefinition,
        false,
        false,
      );
    closeMatrix(motion.place(identity, 0, 0, equip), identity);
    expect(shownHeld({ ...view, swapT: 0.49 })).toBe('blade');
    expect(shownHeld({ ...view, swapT: 0.5 })).toBe('gun');
  });

  it('lags behind camera rotation, clamps, recovers, and bobs only when moving', () => {
    const motion = new FppMotion();
    closeMatrix(motion.place(identity, 1 / 60, 0), identity);
    const camera = new Matrix4().makeRotationY(1);
    const result = motion.place(camera, 1 / 60, 0).clone();
    const lag = camera.clone().invert().multiply(result);
    const angle = new Euler().setFromRotationMatrix(lag).y;
    expect(angle).toBeLessThan(0);
    expect(Math.abs(angle)).toBeLessThanOrEqual(tuning.hands.swayMax);
    for (let i = 0; i < 240; i++) motion.place(camera, 1 / 60, 0);
    closeMatrix(motion.place(camera, 1 / 60, 0), camera);
    expect(motion.place(camera, 1 / 60, 7).equals(camera)).toBe(false);
    for (let i = 0; i < 240; i++) motion.place(camera, 1 / 60, 0);
    closeMatrix(motion.place(camera, 1 / 60, 0), camera);
  });
});

it('loads and caches both actual GLBs with independent joints and support transforms', async () => {
  const loader = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) => {
      const bytes = readFileSync(`public${url}`);
      return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
    });
  for (const side of ['R', 'L'] as const) {
    const a = keep(new HandRig(side));
    const b = keep(new HandRig(side));
    await Promise.all([a.load(), b.load()]);
    expect(a.root.getObjectByName('resonance_mount')).toBeDefined();
    for (const name of handNodes)
      expect(a.root.getObjectByName(name)).toBeDefined();
    const bladeSocket = new Vector3().setFromMatrixPosition(
      a.socketMatrix('socket_blade'),
    );
    expect(
      bladeSocket.distanceTo(new Vector3(...bladeGrip.socketPosition)),
    ).toBeLessThan(1e-6);
    const rest = b.root.getObjectByName('thumb_1')!.quaternion.clone();
    a.setPose('gripBlade', 'gripBlade', 0);
    expect(b.root.getObjectByName('thumb_1')!.quaternion.equals(rest)).toBe(
      true,
    );
    for (const socket of [
      'socket_blade',
      'socket_gun',
      'socket_support',
    ] as const) {
      const item = new Matrix4()
        .makeRotationX(0.6)
        .setPosition(0.2, -0.24, -0.45);
      a.placeAt(item, socket);
      closeMatrix(a.root.matrix.clone().multiply(a.socketMatrix(socket)), item);
    }
    await a.load(false);
    expect(a.root.getObjectByName('resonance_mount')).toBeUndefined();
    await a.load();
    expect(a.root.getObjectByName('resonance_mount')).toBeDefined();
  }
  expect(loader).toHaveBeenCalledTimes(2);

  const bus = new EventBus();
  const gun = keep(new FppBlaster(bus, 1, { modelOf: (id) => id }));
  bus.emit('weapon_switched', { owner: 1, weapon: 'rifle', slot: 0 });
  await gun.load();
  gun.place(new Matrix4().makeRotationY(0.3).setPosition(2, 1, -3), 0);
  const support = gun.supportMatrix();
  expect(support).not.toBeNull();
  const left = keep(new FppOffhand(bus, 1));
  await left.load();
  left.place(identity, 0, 'gun', false, support);
  expect(left.root.visible).toBe(true);
  closeMatrix(
    left.root.matrix.clone().multiply(left.rig.socketMatrix('socket_support')),
    support!,
  );
  expect(loader).toHaveBeenCalledTimes(3);
});

it('keeps the primitive hierarchy when a model file cannot load', async () => {
  vi.resetModules();
  const { HandRig: UncachedHandRig } = await import('../../src/render/handRig');
  const loader = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockRejectedValue(new Error('Brak modelu'));
  const rig = keep(new UncachedHandRig('R'));
  await rig.load(false);
  expect(loader).not.toHaveBeenCalled();
  await rig.load();
  for (const name of handNodes)
    expect(rig.root.getObjectByName(name)).toBeDefined();
  expect(rig.root.getObjectByName('armor')).toBeDefined();
  expect(loader).toHaveBeenCalledOnce();
});

describe('player_arm GLB contract', () => {
  const bones = [
    'upperarm',
    'forearm',
    'wrist',
    'palm',
    ...['index', 'middle', 'ring', 'pinky', 'thumb'].flatMap((finger) =>
      [1, 2, 3].map((joint) => `${finger}_${joint}`),
    ),
  ];
  // Części bez przedrostka plate_/trim_/grip_ — jawnie, z materiałem FPP z surfaceFor().
  const named: Record<string, string> = {
    tactical_glove: 'glove',
    resonance_mount: 'armor',
  };

  it.each(['R', 'L'] as const)(
    '%s: 19 bones, sockets, one skinned glove, budget and FPP material names',
    async (side) => {
      const bytes = readFileSync(`public/assets/models/player_arm_${side}.glb`);
      const { scene } = await new GLTFLoader().parseAsync(
        new Uint8Array(bytes).buffer,
        '',
      );
      const skins: SkinnedMesh[] = [];
      let triangles = 0;
      scene.traverse((node) => {
        expect(node.scale.x * node.scale.y * node.scale.z).toBeGreaterThan(0);
        if (!(node instanceof Mesh)) return;
        if (node instanceof SkinnedMesh) skins.push(node);
        triangles +=
          (node.geometry.index?.count ??
            node.geometry.getAttribute('position').count) / 3;
        const material = node.material as { name: string };
        expect([
          'mat_interactive',
          'mat_player_cyan',
          'mat_power_magenta',
        ]).toContain(material.name);
        // Każda czarna część dostaje w grze właściwy materiał FPP po nazwie węzła.
        if (material.name === 'mat_interactive') {
          if (/^(plate_|trim_|grip_)/.test(node.name)) return;
          expect(named[node.name], node.name).toBeDefined();
          expect(surfaceFor(node.name)).toBe(named[node.name]);
        }
      });
      expect(skins.map((skin) => skin.name)).toEqual(['tactical_glove']);
      expect(skins[0]!.skeleton.bones.map((bone) => bone.name).sort()).toEqual(
        [...bones].sort(),
      );
      for (const name of [...handNodes, 'resonance_mount'])
        expect(scene.getObjectByName(name), name).toBeDefined();
      expect(triangles).toBeGreaterThanOrEqual(6000);
      expect(triangles).toBeLessThanOrEqual(12000);
    },
  );
});

describe('ręka jako część ciała', () => {
  const views: [string, BladeView][] = [
    ['spoczynek', idle],
    ['garda', { ...idle, state: 'blocking' }],
    ['dash', { ...idle, state: 'dashCut' }],
    ['rozbita garda', { ...idle, guardBrokenS: tuning.melee.guardBreakLockS }],
    ['ładowanie', { ...idle, state: 'charging', charge: 1 }],
    ...([1, 2, 3] as const).flatMap((stage) =>
      [0, 0.3, 0.6, 1].map((phaseT): [string, BladeView] => [
        `cięcie ${stage}, ${phaseT}`,
        { ...idle, state: 'light', stage, phase: 'active', phaseT },
      ]),
    ),
    ...[0, 0.5, 1].map((phaseT): [string, BladeView] => [
      `ciężki, ${phaseT}`,
      { ...idle, state: 'heavy', phase: 'active', phaseT },
    ]),
    [
      'kontra',
      {
        ...idle,
        state: 'light',
        stage: 1,
        phase: 'active',
        phaseT: 1,
        riposte: true,
      },
    ],
  ];

  it.each(views)(
    '%s: rękaw kończy się za kamerą, a nadgarstek nie jest złamany',
    async (_, view) => {
      vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
        async (url) => {
          const bytes = readFileSync(`public${url}`);
          return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
        },
      );
      const blade = keep(new FppBlade());
      await blade.load();
      settle(blade, view);
      blade.root.updateMatrixWorld(true);
      const left = keep(new FppOffhand(new EventBus(), 1));
      await left.load();
      left.place(identity, 0, 'blade', false, blade.supportMatrix());
      const relative = blade.root.children[0]!.matrix.clone()
        .invert()
        .multiply(left.root.matrix)
        .multiply(left.rig.socketMatrix('socket_blade'));
      expect(
        new Vector3()
          .setFromMatrixPosition(relative)
          .distanceTo(new Vector3(0, 0, bladeGrip.supportOffsetM)),
      ).toBeLessThan(1e-5);
      // Dłonie nie powinny przekręcać się względem siebie podczas zamachu.
      closeMatrix(
        relative,
        new Matrix4()
          .makeRotationZ(bladeGrip.supportRollRad)
          .setPosition(0, 0, bladeGrip.supportOffsetM),
      );
      if (view === idle) {
        const wrist = (rig: HandRig) =>
          rig.root.getObjectByName('wrist')!.getWorldPosition(new Vector3());
        const rightWrist = wrist(blade.mainHand);
        const leftWrist = wrist(left.rig);
        expect(leftWrist.x).toBeLessThan(rightWrist.x);
        expect(leftWrist.y).toBeLessThan(rightWrist.y);
        for (const rig of [left.rig, blade.mainHand]) {
          const joint = rig.root
            .getObjectByName('upperarm')!
            .getWorldPosition(new Vector3());
          expect(joint.y).toBeLessThan(wrist(rig).y);
          expect(joint.z).toBeGreaterThan(wrist(rig).z);
        }
      }
      for (const rig of [blade.mainHand, left.rig]) {
        const upper = rig.root.getObjectByName('upperarm')!;
        // Koniec rękawa: 0,33 m za łokciem wzdłuż kości.
        const end = upper.localToWorld(new Vector3(0, 0.33, 0));
        expect(end.z).toBeGreaterThan(-0.03);
        const wrist = rig.root.getObjectByName('wrist')!;
        expect(
          2 * Math.acos(Math.min(1, Math.abs(wrist.quaternion.w))),
        ).toBeLessThan(tuning.hands.arm.gripWristMaxRad + 0.01);
      }
    },
  );

  it('zmiana ruchu nie przeskakuje: pierwsza klatka zostaje blisko poprzedniej', () => {
    const blade = keep(new FppBlade());
    settle(blade, idle);
    const at = () =>
      new Vector3().setFromMatrixPosition(blade.root.children[0]!.matrix);
    const before = at();
    blade.place(identity, { ...idle, state: 'blocking' });
    expect(at().distanceTo(before)).toBeLessThan(0.02);
    settle(blade, { ...idle, state: 'blocking' });
    expect(at().distanceTo(before)).toBeGreaterThan(0.08);
  });
});

it('akcenty obu rąk i chwytu broni palnej śledzą ostrze bez zmiany wspólnego materiału', async () => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(
    async (url) => {
      const bytes = readFileSync('public' + url);
      return new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer, '');
    },
  );
  const shared = getMaterial('player');
  const original = shared.color.clone();
  const support = keep(new HandRig('L'));
  const gun = keep(new HandRig('R'));
  const blade = keep(
    new FppBlade(bladeDefinitions.get('infernoBlade')!, [support, gun]),
  );
  await Promise.all([blade.load(), support.load(), gun.load()]);
  const check = (color: string) => {
    for (const rig of [blade.mainHand, blade.offHand, support, gun]) {
      let lights = 0;
      rig.root.traverse((node) => {
        if (
          !(node instanceof Mesh) ||
          !(node.material instanceof MeshBasicMaterial) ||
          node.material.name !== shared.name
        )
          return;
        expect(node.material).not.toBe(shared);
        expect(node.material.color.getHexString()).toBe(color.slice(1));
        lights++;
      });
      expect(lights).toBeGreaterThan(0);
    }
    expect(shared.color.equals(original)).toBe(true);
  };
  check('#ff7a1f');
  await blade.setDefinition(bladeDefinitions.get('cisza')!);
  check('#bb86ff');
  await blade.setDefinition(bladeDefinitions.get('voltBlade')!);
  check('#7f8dff');
  await blade.setDefinition(plasmaBladeDefinition);
  check(tuning.render.player);
});
