import { expect, it } from 'vitest';
import { Stats } from '../../src/core/stats';
import {
  MissionObjectives,
  type Shutdown,
  type ShutdownHostile,
} from '../../src/world/missionObjectives';
const origin = { x: 0, y: 0, z: 0 },
  far = { x: 40, y: 0, z: 0 };
const consoleDef: Shutdown = {
  kind: 'shutdown',
  id: 'east',
  label: 'Wschód',
  position: origin,
  holdS: 2.5,
  stabilizeS: 15,
  interruptRadiusM: 2.5,
  interruptS: 1,
  interruptPenalty: 0.5,
  suppressRadiusM: 25,
  suppressS: 20,
  unlockAfter: [],
  waves: [
    { atProgress: 0, wave: 'first' },
    { atProgress: 0.5, wave: 'second' },
  ],
};
function fixture() {
  const signals: string[] = [],
    waves: string[] = [],
    enemies: ShutdownHostile[] = [];
  const model = new MissionObjectives(
    { objectives: [consoleDef] },
    ['east'],
    {},
    {
      signal: (s) => signals.push(s),
      explode() {},
      reinforce: (_, k) => waves.push(k),
    },
    2,
    1,
  );
  model.shutdownEnemies = () => enemies;
  const tick = (count: number, player = origin) => {
    for (let i = 0; i < count; i++) model.step(1 / 60, player);
  };
  return { model, signals, waves, enemies, tick };
}
it('wymaga ciągłego przytrzymania, rozpoczyna fale na progach i kończy bez gracza', () => {
  const { model, signals, waves, tick } = fixture();
  tick(160);
  model.shutdownHeld = true;
  tick(100);
  tick(1, far);
  tick(149);
  expect(model.activeShutdown).toBeUndefined();
  tick(1);
  expect(model.activeShutdown?.id).toBe('east');
  model.shutdownHeld = false;
  tick(900, far);
  expect(signals).toEqual([
    'objective:east:started',
    'objective:east:done',
    'objectivesDone',
  ]);
  expect(waves).toEqual(['east:0', 'east:1']);
  expect(model.shutdownBonus(['east'])).toBe('done');
});
it('mierzy kontakt osobno dla każdego wroga i nakłada karę raz na zajęcie', () => {
  const run = () => {
    const { model, enemies, tick, signals } = fixture();
    model.shutdownHeld = true;
    tick(150);
    tick(300, far);
    enemies.push({ id: 1, position: origin });
    tick(59, far);
    enemies[0] = { id: 2, position: { x: 2.5, y: 0, z: 0 } };
    tick(59, far);
    const before = model.progress.east!;
    expect(model.interruptions.east).toBeUndefined();
    tick(1, far);
    expect(model.progress.east).toBeCloseTo(before / 2);
    tick(120, far);
    expect(model.interruptions.east).toBe(1);
    enemies.length = 0;
    tick(1, far);
    expect(model.progress.east).toBeGreaterThan(before / 2);
    enemies.push({ id: 1, position: origin });
    tick(60, far);
    expect(model.interruptions.east).toBe(2);
    expect(model.shutdownBonus(['east'])).toBe('failed');
    return [signals, model.progress, model.interruptions];
  };
  expect(run()).toEqual(run());
});
it('nakłada czasowy modyfikator Stats tylko na wrogów w kuli 25 m', () => {
  const { model, enemies, tick } = fixture();
  const near = new Stats({ damageTaken: 1 }),
    outside = new Stats({ damageTaken: 1 });
  near.add({ stat: 'damageTaken', type: 'mult', value: 0.8, source: 'armor' });
  enemies.push(
    { id: 1, position: { x: 0, y: 0, z: 25 }, stats: near },
    { id: 2, position: { x: 0, y: 25.01, z: 0 }, stats: outside },
  );
  model.shutdownHeld = true;
  tick(1050);
  expect(near.get('damageTaken')).toBeCloseTo(1.2);
  expect(outside.get('damageTaken')).toBe(1);
  tick(1199);
  expect(near.get('damageTaken')).toBeCloseTo(1.2);
  tick(1);
  expect(near.get('damageTaken')).toBe(0.8);
});
