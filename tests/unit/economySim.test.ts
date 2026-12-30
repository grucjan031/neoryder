import { describe, expect, it } from 'vitest';
import {
  profiles,
  simulateEconomy,
  settings,
} from '../../src/balance/economySim';
import { simulateTypicalRuns } from '../../src/balance/metaSim';

describe('Ekonomia warsztatu R28', () => {
  it('powtarza przebieg z seeda, a inny seed zmienia losowanie', () => {
    const options = { seed: 'kontrola', runs: 15 };
    const sim = simulateEconomy('Strzelec', options);
    expect(simulateEconomy('Strzelec', options)).toEqual(sim);
    expect(simulateEconomy('Strzelec', { runs: 15 })).not.toEqual(sim);
  });
  it.each(profiles)('%s zachowuje zakupy i bilans walut', (profile) => {
    const sim = simulateEconomy(profile);
    const short = simulateEconomy(profile, { runs: 12 });
    expect(sim.rows.slice(0, short.rows.length)).toEqual(short.rows);
    expect(sim.rows.flatMap((x) => x.bought).length).toBeGreaterThanOrEqual(
      short.rows.flatMap((x) => x.bought).length,
    );
    const end = sim.rows.at(-1)!;
    for (const currency of ['data'] as const) {
      expect(
        Object.values(sim.income).reduce((sum, x) => sum + x[currency], 0),
      ).toBe(end[currency] + sim.spent[currency]);
    }
    expect(
      sim.rows.every(
        (row, i) => row.owned >= (sim.rows[i - 1]?.owned ?? 0) && row.data >= 0,
      ),
    ).toBe(true);
    expect(sim.cards).toHaveLength(
      settings.runs + Math.floor(settings.runs / settings.arenaEvery),
    );
    expect(sim.rows.filter((x) => x.session === 'story')).toHaveLength(20);
    expect(sim.rows.filter((x) => x.session === 'side')).toHaveLength(6);
    // Z ostrzami żywiołów i dwoma rdzeniami ostrza, które odsłaniają w warsztacie.
    // Łuk i cztery dedykowane moduły powiększają ofertę o pięć pozycji.
    expect(sim.total).toBe(135);
    expect(sim.missing).toEqual([]);
    expect(sim.marks.path).toBeGreaterThanOrEqual(sim.marks.drone!);
    expect(sim.marks.all).toBeGreaterThanOrEqual(sim.marks.half!);
  });
  it('bez misji, kart i dodatkowych zdarzeń zachowuje każdy krok F4', () => {
    const f4 = simulateTypicalRuns();
    const sim = simulateEconomy('Kolekcjoner', { f4: true, runs: 5 });
    expect(sim.rows.map((x) => [x.level, x.bought, x.data])).toEqual(
      f4.rows.map((x) => [x.levelAfter, x.unlocksBought, x.dataAfter]),
    );
  });
  it('same środki nie wystarczą do zakupu rdzeni za osiągnięcia', () => {
    expect(
      simulateEconomy('Strzelec', { specialist: true }).missing.sort(),
    ).toEqual(['core:feedbackLoop', 'core:homingMirror']);
  });
});
