import { describe, expect, it } from 'vitest';
import { enemyLevel } from '../../src/enemies/enemyLevel';
import { tuning } from '../../src/core/tuning';
import { threatModifiers } from '../../src/world/threat';

const perThreat = tuning.enemies.overheadBar.levelPerThreat;

describe('enemyLevel', () => {
  it('rośnie z Poziomem zagrożenia', () => {
    const base = enemyLevel({ threatCost: 1 }, 0, perThreat);
    expect(base).toBe(1);
    expect(enemyLevel({ threatCost: 1 }, 5, perThreat)).toBeGreaterThan(base);
    expect(enemyLevel({ threatCost: 1 }, 10, perThreat)).toBe(
      1 + 10 * perThreat,
    );
  });

  it('silniejszy archetyp ma wyższy poziom', () => {
    expect(enemyLevel({ threatCost: 6 }, 0, perThreat)).toBe(6);
    expect(enemyLevel({}, 0, perThreat)).toBe(1);
  });

  it('wyższe zagrożenie daje wrogom więcej zdrowia i obrażeń', () => {
    const total = (level: number, stat: string) =>
      threatModifiers(level)
        .filter((m) => m.stat === stat)
        .reduce((sum, m) => sum + m.value, 0);
    expect(total(0, 'maxHealth')).toBe(0);
    expect(total(5, 'maxHealth')).toBeGreaterThan(total(1, 'maxHealth'));
    expect(total(5, 'damage')).toBeGreaterThan(total(1, 'damage'));
  });
});

import { traitLabel } from '../../src/enemies/overheadBar';
it('pasek pokazuje dwie cechy w jednym wierszu', () => {
  expect(traitLabel()).toBe('');
  expect(traitLabel(['warded', 'beacon'])).toBe(
    '⬡ OSŁONA FAZOWA  ·  ⚑ SYGNAŁ ALARMOWY',
  );
});
