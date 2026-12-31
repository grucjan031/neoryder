import { describe, it, expect } from 'vitest';
import {
  runEvents,
  runBoons,
  runEventsSchema,
  runEventSchema,
} from '../../src/world/runEventSchema';

describe('dane zdarzeń', () => {
  it('wczytuje wszystkie zdarzenia i skutki', () => {
    expect(runEvents).toHaveLength(12);
    expect(runBoons).toHaveLength(6);
    expect(
      runEventsSchema.safeParse([...runEvents, runEvents[0]]).success,
    ).toBe(false);
  });
  const base = runEvents.find((e) => e.id === 'streetSurgeon')!;
  it('wymaga opcji bez warunków oraz unikalnych id', () => {
    expect(
      runEventSchema.safeParse({ ...base, choices: base.choices.slice(0, 2) })
        .success,
    ).toBe(false);
    expect(
      runEventSchema.safeParse({
        ...base,
        choices: [base.choices[2], base.choices[2]],
      }).success,
    ).toBe(false);
  });
  it.each([
    [{ kind: 'credits', amount: -6 }, { credits: 5 }],
    [{ kind: 'loseImplant' }, undefined],
    [{ kind: 'upgradeImplant' }, { implants: 1 }],
    [{ kind: 'boon', id: 'unknown' }, undefined],
    [{ kind: 'health', fraction: 0.1, other: true }, undefined],
    [{ kind: 'health', fraction: 0.1 }, { tag: '#gun' }],
    [{ kind: 'nextFight', creditsMult: -1 }, undefined],
  ])('odrzuca nieprawidłową opcję %j %j', (effect, requires) => {
    const choice = {
      id: 'bad',
      label: '!',
      requires,
      outcomes: [{ weight: 1, text: '!', effects: [effect] }],
    };
    expect(
      runEventSchema.safeParse({ ...base, choices: [choice, base.choices[2]] })
        .success,
    ).toBe(false);
  });
});
