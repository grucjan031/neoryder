import { expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import {
  endlessProfiles,
  endlessEvent,
  endlessMutators,
  endlessSpawnModifiers,
  planEndlessWave,
  threatTier,
} from '../../src/world/endless';
import { createMemorySaveStore } from '../../src/core/save';

const profile = endlessProfiles.get('freeplay')!;
it('odblokowuje skład kampanii i podnosi zagrożenie co pięć fal', () => {
  const seen = new Set<string>();
  for (let wave = 1; wave <= 50; wave++) {
    const plan = () =>
      planEndlessWave(wave, new Rng('strefa:' + wave), 0.7, 1, profile);
    expect(plan()).toEqual(plan());
    for (const { enemy } of plan().groups) {
      seen.add(enemy);
      const unlock = profile.roster.find((row) => row.enemy === enemy);
      if (unlock) expect(wave).toBeGreaterThanOrEqual(unlock.fromWave);
    }
  }
  expect([...seen]).toEqual(
    expect.arrayContaining(profile.roster.map((row) => row.enemy)),
  );
  expect([1, 5, 6, 15, 16].map((w) => threatTier(w, profile))).toEqual([
    1, 1, 2, 3, 4,
  ]);
  for (const wave of [14, 15, 16, 30]) {
    const draw = () =>
      endlessMutators(wave, new Rng('mutatory'), profile).map((m) => m.id);
    expect(new Set(draw()).size).toBe(wave < 15 ? 1 : 2);
    expect(draw()).toEqual(draw());
  }
});
it('planuje trzy powtarzalne wydarzenia i osłabia zdrowie roju', () => {
  for (const start of [0, 12, 24]) {
    for (const [offset, kind] of [
      [3, 'swarm'],
      [7, 'sniperNest'],
      [11, 'elitePack'],
    ] as const) {
      const wave = start + offset;
      expect(endlessEvent(wave, profile)?.kind).toBe(kind);
      const { groups } = planEndlessWave(
        wave,
        new Rng('wydarzenie'),
        1,
        1,
        profile,
      );
      if (kind === 'elitePack')
        expect(
          groups
            .filter((g) => profile.eliteEnemies!.includes(g.enemy))
            .reduce((n, g) => n + g.count, 0),
        ).toBe(2);
      else
        expect(groups.map((g) => g.enemy)).toEqual(
          kind === 'swarm' ? ['assaulter', 'drone'] : ['sniper', 'drone'],
        );
    }
  }
  expect(endlessSpawnModifiers(3, profile)[0]!.value).toBeLessThan(1);
});

it('przycina i sortuje tylko tabelę wybranego profilu', async () => {
  const port = createMemorySaveStore().endless!;
  for (let i = 0; i < 12; i++)
    await port.finish({ wave: i, elapsedS: 60 }, undefined, 'freeplay');
  const result = await port.finish(
    { wave: 11, elapsedS: 30 },
    undefined,
    'freeplay',
  );
  expect(result.rank).toBe(1);
  expect(result.board.map((row) => row.wave)).toEqual([
    11, 11, 10, 9, 8, 7, 6, 5, 4, 3,
  ]);
  expect(await port.loadBoard('endless')).toEqual([]);
  expect(await port.loadBest('freeplay')).toEqual({ wave: 11, elapsedS: 30 });
});

it('zachowuje skład i kolejność grup oryginalnej strefy', () => {
  const rng = new Rng('r11-regresja');
  const waves = [2, 5, 12, 45].map((wave) =>
    planEndlessWave(wave, rng.fork(`endless:wave:${wave}`), 0.7)
      .groups.map(({ enemy, count }) => `${enemy}×${count}`)
      .join(', '),
  );
  expect(waves).toMatchInlineSnapshot(`
    [
      "gunner×2, assaulter×1",
      "gunner×1, assaulter×2, drone×2, executor×1",
      "shielder×4, sniper×1, drone×2, hacker×1",
      "drone×7, sniper×5, shielder×3, gunner×3, hacker×5, assaulter×1, executor×1",
    ]
  `);
});
