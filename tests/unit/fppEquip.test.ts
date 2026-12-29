import { readFileSync } from 'node:fs';
import { Matrix4, Vector3, SkinnedMesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bladeDefinitions,
  plasmaBladeDefinition,
} from '../../src/combat/melee/bladeSchema';
import type { BladeView } from '../../src/combat/melee/plasmaBlade';
import {
  weaponDefinitions,
  weaponModelOf,
} from '../../src/combat/weapons/weaponSchema';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { FppEquip, equipData } from '../../src/render/fppEquip';
import { FppViewModel } from '../../src/render/fppViewModel';
import { getBladeGlowState } from '../../src/render/bladeGlowState';

const camera = new Matrix4();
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
const introFrames = Math.ceil(tuning.hands.equip.introS / SIM_DT);
const swapFrames = Math.ceil(tuning.hands.swapS / SIM_DT);

function loadFiles() {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation((url) =>
    new GLTFLoader().parseAsync(
      new Uint8Array(readFileSync('public' + url)).buffer,
      '',
    ),
  );
}

// Względem ruchomego gniazda GLB dłoń nie może się przesunąć ani obrócić.
function socketError(parent: Object3D, socket: Object3D) {
  const relative = () =>
    parent.matrixWorld.clone().invert().multiply(socket.matrixWorld);
  const rest = relative();
  return () =>
    Math.max(
      ...relative().elements.map((n, i) => Math.abs(n - rest.elements[i]!)),
    );
}

// Przekrój rękojeści wokół gniazda. Sama zgodność macierzy nie wykrywa
// kciuka przechodzącego przez środek podczas domykania palców.
function gripClearance(hand: Object3D) {
  const mesh = hand.getObjectByName('tactical_glove');
  if (!(mesh instanceof SkinnedMesh)) throw new Error('Brak siatki dłoni');
  const socket = hand.getObjectByName('socket_blade')!;
  const point = new Vector3();
  const local = new Matrix4();
  return () => {
    local.copy(socket.matrixWorld).invert().multiply(mesh.matrixWorld);
    let radiusSq = Infinity;
    for (let i = 0; i < mesh.geometry.attributes.position!.count; i++) {
      mesh.getVertexPosition(i, point).applyMatrix4(local);
      if (Math.abs(point.z) < 0.06)
        radiusSq = Math.min(radiusSq, point.x ** 2 + point.y ** 2);
    }
    return Math.sqrt(radiusSq);
  };
}

afterEach(() => vi.restoreAllMocks());

describe('Dobycie i schowanie FPP na modelach gry, 60 kl./s', () => {
  it.each([...weaponDefinitions.values()])(
    '$id — mechanizm i oba chwyty',
    async (def) => {
      loadFiles();
      expect(equipData.weight[def.category]).toBeDefined();
      const bus = new EventBus();
      const play = vi.fn(() => true);
      const view = new FppViewModel(bus, 1, {
        modelOf: weaponModelOf,
        audio: { play },
      });
      try {
        bus.emit('weapon_switched', { owner: 1, weapon: def.id, slot: 0 });
        await view.load();
        const gun = view.root.children[1]!;
        const left = view.root.children[2]!;
        const model = gun.getObjectByName(def.model!)!;
        const support = model.getObjectByName('support')!;
        const nock = model.getObjectByName('nock');
        const moving = [
          'bolt',
          'carriage',
          'shuttle_l',
          'gate_left',
          'limb_top',
        ]
          .map((name) => model.getObjectByName(name))
          .find(Boolean)!;
        expect(moving).toBeDefined();
        const frame = (swapT?: number) => {
          view.place(camera, SIM_DT, {
            horizontalSpeed: 0,
            blade: idle,
            held:
              swapT === undefined
                ? 'gun'
                : { held: 'gun', target: 'blade', swapping: true, swapT },
          });
          view.root.updateMatrixWorld(true);
        };
        frame();
        const rightError = socketError(
          nock ?? model,
          gun.getObjectByName('socket_gun')!,
        );
        const leftError = socketError(
          support,
          left.getObjectByName(nock ? 'socket_gun' : 'socket_support')!,
        );
        let error = 0;
        const travel: number[] = [];
        const sample = () => {
          error = Math.max(error, rightError(), leftError());
          travel.push(nock ? moving.rotation.x : moving.position.z);
        };
        for (let i = 0; i < introFrames; i++) {
          frame();
          sample();
        }
        expect(play).toHaveBeenCalledExactlyOnceWith('weaponSwitch', {
          level: tuning.hands.equip.gunLevel,
        });
        expect(Math.max(...travel) - Math.min(...travel)).toBeGreaterThan(
          0.001,
        );
        const rest = gun.matrix.clone();
        for (let i = 1; i < swapFrames / 2; i++) {
          frame(i / swapFrames);
          sample();
        }
        expect(error).toBeLessThan(1e-5);
        expect(gun.matrix.elements[13]).toBeLessThan(rest.elements[13] - 0.3);
        frame(0.5);
        expect(gun.visible).toBe(false);
      } finally {
        view.dispose();
      }
    },
  );

  it.each([...bladeDefinitions.values()])(
    '$id — zapłon, gniazda, wygaszenie',
    async (def) => {
      loadFiles();
      const play = vi.fn(() => true);
      const view = new FppViewModel(new EventBus(), 1, {
        bladeDefinition: def,
        audio: { play },
      });
      try {
        await view.load();
        const root = view.root.children[0]!;
        const main = root.children[0]!;
        const secondary = root.children[1]!;
        const edge = main.getObjectByName('blade')!;
        const frame = (swapT?: number) => {
          view.place(camera, SIM_DT, {
            horizontalSpeed: 0,
            blade: idle,
            held:
              swapT === undefined
                ? 'blade'
                : { held: 'blade', target: 'gun', swapping: true, swapT },
          });
          view.root.updateMatrixWorld(true);
        };
        frame();
        expect(edge.visible).toBe(false);
        expect(getBladeGlowState().active).toBe(false);
        const rightError = socketError(
          main,
          root.getObjectByName('hand_R')!.getObjectByName('socket_blade')!,
        );
        const left = def.offhand
          ? root.getObjectByName('hand_L')!
          : view.root.children[2]!;
        const leftError = def.doubleEnded
          ? () => 0
          : socketError(
              def.offhand ? secondary : main,
              left.getObjectByName('socket_blade')!,
            );
        const rightRadius = gripClearance(root.getObjectByName('hand_R')!);
        const leftRadius = def.doubleEnded
          ? () => Infinity
          : gripClearance(left);
        let clearance = Math.min(rightRadius(), leftRadius());
        const finger = root.getObjectByName('index_1')!;
        const open = finger.quaternion.clone();
        let error = 0;
        let partial = false;
        for (let i = 0; i < introFrames; i++) {
          frame();
          error = Math.max(error, rightError(), leftError());
          clearance = Math.min(clearance, rightRadius(), leftRadius());
          if (edge.scale.z > 0 && edge.scale.z < 1) partial = true;
          if (def.doubleEnded)
            expect(main.getObjectByName('blade_back')!.scale.z).toBe(
              edge.scale.z,
            );
          if (def.offhand)
            expect(
              secondary.getObjectByName('blade')!.scale.z,
            ).toBeLessThanOrEqual(edge.scale.z);
        }
        expect(partial).toBe(true);
        expect(finger.quaternion.angleTo(open)).toBeGreaterThan(0.01);
        expect(edge.scale.z).toBeCloseTo(1);
        expect(play).toHaveBeenCalledExactlyOnceWith('bladeReturn', {
          level: tuning.hands.equip.bladeLevel,
        });
        for (let i = 1; i < swapFrames / 2; i++) {
          frame(i / swapFrames);
          clearance = Math.min(clearance, rightRadius(), leftRadius());
          error = Math.max(error, rightError(), leftError());
        }
        expect(error).toBeLessThan(1e-5);
        expect(clearance).toBeGreaterThan(0.02);
        expect(edge.visible).toBe(false);
        expect(getBladeGlowState().active).toBe(false);
      } finally {
        view.dispose();
      }
    },
  );

  it('zmienia model poniżej kadru, strzał od razu pokazuje właściwą broń', async () => {
    loadFiles();
    const bus = new EventBus();
    const view = new FppViewModel(bus, 1, { modelOf: weaponModelOf });
    const frame = () =>
      view.place(camera, SIM_DT, { held: 'gun', horizontalSpeed: 0 });
    const select = (weapon: string) =>
      bus.emit('weapon_switched', { owner: 1, weapon, slot: 0 });
    try {
      select('rifle');
      await view.load();
      for (let i = 0; i <= introFrames; i++) frame();
      select('pistol');
      await view.load();
      frame();
      expect(view.root.getObjectByName('rifle')).toBeDefined();
      for (let i = 0; i < Math.ceil(tuning.hands.equip.holsterS / SIM_DT); i++)
        frame();
      expect(view.root.getObjectByName('pistol')).toBeDefined();
      expect(view.root.children[1]!.matrix.elements[13]).toBeLessThan(-0.6);
      select('rifle');
      await view.load();
      bus.emit('weapon_fired', { owner: 1, weapon: 'rifle' });
      frame();
      expect(view.root.getObjectByName('rifle')).toBeDefined();
      expect(view.root.children[1]!.matrix.elements[13]).toBeGreaterThan(-0.4);
    } finally {
      view.dispose();
    }
  });

  it('podgląd zatrzymuje zapłon bez dźwięku także po zmianie wariantu', () => {
    const play = vi.fn(() => true);
    const equip = new FppEquip(tuning.hands, { play }, 0.63);
    for (const blade of bladeDefinitions.values()) {
      equip.update(SIM_DT, 'blade', undefined, undefined, blade, false, false);
      const length = equip.length;
      expect(length).toBeGreaterThan(0);
      expect(length).toBeLessThan(1);
      equip.update(0.1, 'blade', undefined, undefined, blade, false, false);
      expect(equip.length).toBe(length);
    }
    expect(play).not.toHaveBeenCalled();
  });

  it('zmiana slotu w połowie uniesienia nie przeskakuje do spoczynku', () => {
    const equip = new FppEquip(tuning.hands);
    const update = (id: string) =>
      equip.update(
        SIM_DT,
        'gun',
        undefined,
        id,
        plasmaBladeDefinition,
        false,
        false,
      );
    for (let i = 0; i < introFrames / 2; i++) update('sniper');
    const before = equip.matrix.clone();
    update('rifle');
    expect(equip.holstering).toBe(true);
    expect(equip.matrix.equals(before)).toBe(true);
    update('pistol');
    expect(equip.holstering).toBe(true);
    for (let i = 0; i < 30; i++) update('pistol');
    expect(equip.matrix.equals(camera)).toBe(true);
  });

  it('atak anuluje pierwsze dobycie, a jego dźwięk nie wraca po czasie', () => {
    const audio = { play: vi.fn(() => true) };
    const equip = new FppEquip(tuning.hands, audio);
    for (let i = 0; i <= introFrames; i++) {
      equip.update(
        SIM_DT,
        'blade',
        undefined,
        undefined,
        plasmaBladeDefinition,
        i === 1,
        false,
      );
      if (i > 0) {
        expect(equip.matrix.equals(camera)).toBe(true);
        expect(equip.length).toBe(1);
        expect(equip.open).toBe(0);
      }
    }
    expect(audio.play).not.toHaveBeenCalled();
  });
});
