import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { HubTurnstiles } from '../../src/world/hubTurnstiles';

const GATES = [
  { x: 0, y: 0, z: -3 },
  { x: 0, y: 0, z: 0 },
];
const at = (x: number, z: number, y = 0) => ({ x, y, z });
const setup = () => {
  const bus = new EventBus();
  const toys: string[] = [];
  bus.on('hub_toy', ({ kind }) => toys.push(kind));
  return { gates: new HubTurnstiles(GATES, tuning.hub, bus), toys };
};

describe('bramki w śluzie', () => {
  it('przejście obok słupka liczy się raz i obraca tylko jego trójnóg', () => {
    const { gates, toys } = setup();
    for (let x = -1; x <= 1; x += 0.1) gates.step(SIM_DT, at(x, 1));
    expect(gates.passes).toBe(1);
    expect(toys).toEqual(['turnstile']);
    expect(gates.target[0]).toBe(0);
    expect(Math.abs(gates.target[1]!)).toBeCloseTo((Math.PI * 2) / 3);
    for (let i = 0; i < 300; i++) gates.step(SIM_DT, at(1, 1));
    expect(gates.angle[1]).toBeCloseTo(gates.target[1]!, 3);
  });

  it('powrót odkręca trójnóg, a licznik rośnie dalej', () => {
    const { gates } = setup();
    for (const x of [-0.5, 0.5, -0.5]) gates.step(SIM_DT, at(x, -2));
    expect(gates.passes).toBe(2);
    expect(gates.target[0]).toBeCloseTo(0);
  });

  it('zatrzymanie dokładnie w osi bramki nie gubi ani nie dubluje przejścia', () => {
    const { gates } = setup();
    for (const x of [-0.5, 0, 0, 0.5]) gates.step(SIM_DT, at(x, 1));
    expect(gates.passes).toBe(1);
  });

  it('teleport i przejście piętro wyżej się nie liczą', () => {
    const { gates } = setup();
    gates.step(SIM_DT, at(-10, 1));
    gates.step(SIM_DT, at(10, 1));
    gates.step(SIM_DT, at(-0.5, 1, 5.5));
    gates.step(SIM_DT, at(0.5, 1, 5.5));
    expect(gates.passes).toBe(0);
  });
});
