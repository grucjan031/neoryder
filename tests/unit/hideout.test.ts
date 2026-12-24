import { describe, expect, it } from 'vitest';
import {
  hideoutIncome,
  hideoutLevel,
  hideoutOffer,
  hideoutUpgrades,
  hideoutUpgradesSchema,
  settleHideout,
} from '../../src/progression/hideout';
import type { HideoutState } from '../../src/progression/hideout';
import { advanceIdleClock, startIdleClock } from '../../src/core/idleClock';

const hour = 3_600_000;
const empty = (): HideoutState => ({ tiers: {}, carry: 0, earned: 0 });
const hackers = hideoutUpgrades.facilities.find((f) => f.id === 'hackers')!;

describe('ekonomia kryjówki', () => {
  it('przechodzi przez poziomy 1–10 bez martwego punktu i kończy po 18 zakupach', () => {
    const state = empty();
    const levels = new Set([hideoutLevel(state)]);
    for (let bought = 0; bought < 18; bought++) {
      expect(hideoutLevel(state)).toBe(1 + Math.ceil(bought / 2));
      const available = hideoutUpgrades.facilities.find(
        (f) => !hideoutOffer(state, f, Infinity).lock,
      );
      expect(available).toBeDefined();
      state.tiers[available!.id] = (state.tiers[available!.id] ?? 0) + 1;
      levels.add(hideoutLevel(state));
    }
    expect([...levels]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    for (const f of hideoutUpgrades.facilities)
      expect(hideoutOffer(state, f, Infinity).lock).toBe('max');
  });

  it('rozróżnia brak NOX, próg poziomu, dostępną ofertę i pełną rozbudowę', () => {
    expect(hideoutOffer(undefined, hackers, 79).lock).toBe('cost');
    expect(hideoutOffer(undefined, hackers, 80).lock).toBeNull();
    const miners = hideoutUpgrades.facilities.find((f) => f.id === 'miners')!;
    expect(hideoutOffer(undefined, miners, 0).lock).toBe('level');
    const state = empty();
    state.tiers.hackers = 3;
    expect(hideoutOffer(state, hackers, 0)).toMatchObject({
      tier: 3,
      next: null,
      lock: 'max',
    });
  });

  it('liczy 1× podczas gry, 0,5× poza grą i premię poziomu', () => {
    const state = empty();
    state.tiers.hackers = 1;
    const income = hideoutIncome(state);
    expect(income.play).toBeCloseTo(3 * 1.02);
    expect(income.away).toBeCloseTo(income.play * 0.5);
    const payout = settleHideout(state, { playMs: hour, awayMs: hour });
    expect(payout.total).toBe(Math.floor(income.play + income.away));
    expect(payout.play + payout.away).toBe(payout.total);
    expect(state.earned).toBe(payout.total);
  });

  it('rozlicza najwyżej 24 h jednej nieobecności po ograniczeniu przez zegar', () => {
    const state = empty();
    state.tiers.hackers = 1;
    const time = advanceIdleClock(startIdleClock(0), 72 * hour, {
      playGapMs: hideoutUpgrades.clock.playGapS * 1000,
      awayCapMs: hideoutUpgrades.income.awayCapH * hour,
    });
    const payout = settleHideout(state, time);
    expect(payout.awayMs).toBe(24 * hour);
    expect(payout.total).toBe(Math.floor(hideoutIncome(state).away * 24));
  });

  it('przenosi ułamkową resztę pomiędzy rozliczeniami bez utraty NOX', () => {
    const state = empty();
    state.tiers.hackers = 1;
    const rate = hideoutIncome(state).play;
    const time = { playMs: hour / rate / 10, awayMs: 0 };
    let paid = 0;
    for (let i = 0; i < 10; i++) paid += settleHideout(state, time).total;
    expect(paid).toBe(1);
    expect(state.carry).toBeCloseTo(0);
    expect(state.earned).toBe(1);
  });

  it('rozdziela pełną wypłatę pomiędzy placówki, również dla małych kwot', () => {
    for (const minutes of [1, 17, 60, 400]) {
      const state = empty();
      for (const f of hideoutUpgrades.facilities) state.tiers[f.id] = 3;
      const payout = settleHideout(state, {
        playMs: minutes * 60_000,
        awayMs: hour,
      });
      expect(
        Object.values(payout.byFacility).reduce((sum, n) => sum + n, 0),
      ).toBe(payout.total);
      expect(
        Object.values(payout.byFacility).every(
          (n) => Number.isInteger(n) && n >= 0,
        ),
      ).toBe(true);
    }
  });

  it('nie zarabia bez kupionych placówek', () => {
    expect(hideoutIncome(undefined)).toEqual({
      play: 0,
      away: 0,
      byFacility: {},
    });
    expect(
      settleHideout(empty(), { playMs: 20 * hour, awayMs: 24 * hour }),
    ).toMatchObject({ total: 0, byFacility: {} });
  });

  it('schemat odrzuca blokadę startu oraz martwy punkt po pierwszym zakupie', () => {
    expect(hideoutUpgradesSchema.safeParse(hideoutUpgrades).success).toBe(true);
    for (const stopAfter of [0, 1]) {
      const rules = structuredClone(hideoutUpgrades);
      for (const f of rules.facilities) for (const t of f.tiers) t.level = 10;
      if (stopAfter === 1) rules.facilities[0]!.tiers[0]!.level = 1;
      const result = hideoutUpgradesSchema.safeParse(rules);
      expect(result.success).toBe(false);
      if (!result.success)
        expect(
          result.error.issues.some((issue) =>
            issue.message.includes(`Po ${stopAfter} zakupach`),
          ),
        ).toBe(true);
    }
  });
});
