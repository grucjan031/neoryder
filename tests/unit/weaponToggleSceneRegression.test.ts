// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { Scene } from 'three';
import { Arena } from '../../src/scenes/arena';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import type { Action, InputSnapshot } from '../../src/core/input';

afterEach(() => window.history.replaceState(null, '', '/'));

it.each(['classic', 'gunner'])(
  'arena %s: klawisz 1 dobywa ostrza, 2/3 broni, R nadal działa',
  async (loadout) => {
    window.history.replaceState(null, '', `/?scene=arena&loadout=${loadout}`);
    const scene = new Arena(false);
    const bus = new EventBus();
    await scene.init(
      {
        bus,
        rng: new Rng('weapon-toggle'),
        tuning: structuredClone(tuning),
        loop: new GameLoop({ step() {}, render() {} }),
        debug: false,
      },
      new Scene(),
    );
    const step = (action?: Action): void => {
      const input: InputSnapshot = {
        held: new Set(),
        pressed: new Set(action ? [action] : []),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      };
      scene.step(SIM_DT, input);
    };
    const finish = () => {
      for (let i = 0; i <= Math.ceil(tuning.hands.swapS / SIM_DT); i++) step();
    };
    try {
      if (scene.heldView().held === 'gun') {
        step('swap');
        finish();
      }
      expect(scene.heldView().held).toBe('blade');
      // Klawisz 1 to slot walki wręcz: z ostrzem w ręce nic nie zmienia.
      step('weapon1');
      finish();
      expect(scene.heldView().held).toBe('blade');
      const gunKey = loadout === 'gunner' ? 'weapon2' : 'weapon3';
      step(gunKey);
      finish();
      expect(scene.heldView().held).toBe('gun');
      // Ponowny numer aktywnej broni jej nie chowa; chowa klawisz 1.
      step(gunKey);
      finish();
      expect(scene.heldView().held).toBe('gun');
      step('weapon1');
      finish();
      expect(scene.heldView().held).toBe('blade');
      step(gunKey);
      finish();
      expect(scene.heldView().held).toBe('gun');
      step('swap');
      finish();
      expect(scene.heldView().held).toBe('blade');
      // Broń wybrana na początku cięcia: dalsze klikanie nie zabiera jej z ręki.
      step('attack');
      step(gunKey);
      for (let i = 0; i < 1.5 / SIM_DT; i++) step('attack');
      expect(scene.heldView().held).toBe('gun');
      step('weapon1');
      finish();
      expect(scene.heldView().held).toBe('blade');
      if (loadout === 'gunner') {
        step('weapon3');
        finish();
        expect(scene.heldView().held).toBe('gun');
        expect(scene.query('weapon')).toBe('scatter');
        step('weapon2');
        finish();
        expect(scene.heldView().held).toBe('gun');
        expect(scene.query('weapon')).toBe('rifle');
        step('weapon1');
        finish();
        expect(scene.heldView().held).toBe('blade');
      }
    } finally {
      scene.dispose();
    }
  },
);
