import { describe, expect, it } from 'vitest';
import {
  advanceIdleClock,
  parseIdleClock,
  startIdleClock,
} from '../../src/core/idleClock';

const rules = { playGapMs: 90_000, awayCapMs: 24 * 3_600_000 };
describe('zegar dochodu pasywnego', () => {
  it('zalicza krótkie przerwy i granicę progu do czasu gry', () => {
    const start = startIdleClock(1000);
    const next = advanceIdleClock(start, 11_000, rules);
    expect(next).toEqual({ playMs: 10_000, awayMs: 0, at: 11_000 });
    expect(advanceIdleClock(next, 101_000, rules)).toEqual({
      playMs: 100_000,
      awayMs: 0,
      at: 101_000,
    });
    expect(start).toEqual({ playMs: 0, awayMs: 0, at: 1000 });
  });
  it('liczy długą przerwę jako nieobecność i ogranicza ją do 24 h', () => {
    const start = startIdleClock(0);
    expect(advanceIdleClock(start, 90_001, rules)).toMatchObject({
      playMs: 0,
      awayMs: 90_001,
    });
    const later = advanceIdleClock(start, 72 * 3_600_000, rules);
    expect(later.awayMs).toBe(rules.awayCapMs);
    expect(advanceIdleClock(later, later.at + 1000, rules)).toMatchObject({
      playMs: 1000,
      awayMs: rules.awayCapMs,
    });
  });
  it('nie dodaje dochodu po cofnięciu lub zatrzymaniu zegara', () => {
    const state = { playMs: 4000, awayMs: 8000, at: 20_000 };
    expect(advanceIdleClock(state, 10_000, rules)).toEqual({
      ...state,
      at: 10_000,
    });
    expect(advanceIdleClock(state, 20_000, rules)).toEqual(state);
  });
  it('odczytuje poprawny zapis i odrzuca uszkodzone dane', () => {
    const state = { playMs: 1000, awayMs: 2000, at: 3000 };
    expect(parseIdleClock(JSON.stringify(state))).toEqual(state);
    for (const raw of [
      null,
      '',
      '{',
      'null',
      '[]',
      '1',
      '{}',
      '{"playMs":-1,"awayMs":0,"at":0}',
      '{"playMs":"1","awayMs":0,"at":0}',
      '{"playMs":0,"awayMs":1e999,"at":0}',
      '{"playMs":0,"awayMs":0,"at":-1}',
    ])
      expect(parseIdleClock(raw)).toBeNull();
  });
});
