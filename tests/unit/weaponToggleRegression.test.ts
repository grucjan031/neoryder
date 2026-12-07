import { expect, it } from 'vitest';
import { HeldItem } from '../../src/combat/heldItem';
import { EventBus } from '../../src/core/events';
import type { Action, InputSnapshot } from '../../src/core/input';
import { tuning } from '../../src/core/tuning';

const input = (action?: Action): InputSnapshot => ({
  held: new Set(),
  pressed: new Set(action ? [action] : []),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
});

// Sloty 1/2/3: ponowny klawisz broni jej nie chowa (od tego jest klawisz 1 i R).
it.each(['weapon2', 'weapon3'] as const)(
  'ponowny %s zostawia broń w ręce; requestBlade (klawisz 1) chowa ją',
  (action) => {
    const bus = new EventBus();
    const hands = new HeldItem(bus, 1, tuning, 'blade');
    try {
      bus.emit('weapon_switched', { owner: 1, weapon: 'pistol', slot: 0 });
      hands.step(1 / 60, input(), { bladeBusy: false });
      hands.requestGun(); // Tak wołają arena i roomScene przed HeldItem.step.
      hands.step(tuning.hands.swapS, input(action), { bladeBusy: false });
      expect(hands.held).toBe('gun');
      hands.requestGun();
      hands.step(0, input(action), { bladeBusy: false });
      hands.step(tuning.hands.swapS, input(), { bladeBusy: false });
      expect(hands.held).toBe('gun');
      hands.requestBlade();
      hands.step(tuning.hands.swapS, input('weapon1'), { bladeBusy: false });
      expect(hands.held).toBe('blade');
      hands.requestBlade();
      hands.step(tuning.hands.swapS, input('weapon1'), { bladeBusy: false });
      expect(hands.held).toBe('blade');
    } finally {
      hands.dispose();
    }
  },
);
