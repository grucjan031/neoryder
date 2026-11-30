import { expect, it } from 'vitest';
import { MissionObjectives } from '../../src/world/missionObjectives';
import { missionCheckpointSchema } from '../../src/world/missionCheckpoint';
import {
  missionSchema,
  type MissionObjective,
} from '../../src/world/missionSchema';
import raw from '../../src/data/missions/m14-palacz.json';

const death = { x: 164.3, y: 0, z: 5.6 },
  away = { x: 0, y: 0, z: 0 };
const mission = missionSchema.parse(raw);
const pickup = mission.objectives.find((o) => o.id === 'tablet')!;
function fight() {
  const signals: string[] = [];
  let earned = false;
  const model = new MissionObjectives(
    mission,
    ['dowodca', 'tablet'],
    {},
    {
      signal(event) {
        signals.push(event);
        if (event === 'objective:tablet:done')
          earned = model.pickedWithin('tablet', 10);
      },
      explode() {},
    },
    1,
    1,
  );
  model.done('dowodca');
  model.dropPickup('tablet', death);
  return { model, signals, earned: () => earned };
}
it.each([
  [9, true],
  [10, true],
  [11, false],
] as const)('rozlicza czas przejęcia %s s', (seconds, eligible) => {
  const f = fight();
  expect(f.model.position(pickup)).toEqual(death);
  for (let i = 1; i < seconds * 60; i++) f.model.step(1 / 60, away);
  f.model.step(1 / 60, death);
  expect(f.model.objectives.tablet).toBe('done');
  expect(f.earned()).toBe(eligible);
  expect(f.model.wipe).toBeUndefined();
  expect(
    f.signals.filter((e) => e === 'objective:tablet:started'),
  ).toHaveLength(1);
});
it('odtwarza moment wyczyszczenia przy wznowieniu checkpointu', () => {
  const original = fight().model;
  original.step(9, away);
  const saved = missionCheckpointSchema
    .pick({ wipe: true })
    .parse(JSON.parse(JSON.stringify({ wipe: original.wipe })));
  const restored = fight().model;
  restored.wipe = saved.wipe;
  for (const model of [original, restored]) {
    model.step(10.99, away);
    expect(model.failed).toBeNull();
    model.step(0.01, death);
    expect(model.failed).toBe('tablet');
    expect(model.objectives.tablet).not.toBe('done');
  }
  expect(restored.wipe).toEqual(original.wipe);
});
it('zwykły pickup pozostaje przesunięty względem rodzica i nie wygasa', () => {
  const source: MissionObjective = {
    id: 'source',
    label: 'Terminal',
    kind: 'interact',
    position: away,
    holdS: 1,
    unlockAfter: [],
  };
  const item: MissionObjective = {
    id: 'item',
    label: 'Dane',
    kind: 'pickup',
    spawnAfter: 'source',
    offset: death,
  };
  const model = new MissionObjectives(
    { objectives: [source, item] },
    ['source', 'item'],
    {},
    { signal() {}, explode() {} },
    1,
    1,
  );
  model.done('source');
  model.step(60, away);
  expect(model.position(item)).toEqual(death);
  expect(model.wipe).toBeUndefined();
  model.step(1 / 60, death);
  expect(model.complete).toBe(true);
});
