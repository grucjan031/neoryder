import { it, expect } from 'vitest';
import {
  simulate,
  enemyDefinitions,
  type Attack,
} from '../../src/balance/simulator';
import { plasmaBladeDefinition } from '../../src/combat/melee/bladeSchema';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { implantDefinitions } from '../../src/progression/implants';

it('sprawdza wszystkie karty przeciw egzekutorom na trzech ścieżkach', () => {
  const powers: Attack = { kind: 'powers', ids: ['chain', 'push'] };
  const attacks: [Attack, number][] = [
    [{ kind: 'blade', definition: plasmaBladeDefinition, mode: 'combo' }, 5],
    [{ kind: 'weapon', definition: weaponDefinitions.get('arcCaster')! }, 5],
    [powers, 3],
    [powers, 5],
    [powers, 8],
  ];
  const enemy = enemyDefinitions.get('executor')!;
  for (const [attack, count] of attacks) {
    const scenario =
      attack.kind === 'powers' ? { count } : { arcGroupSize: count };
    const baseline = simulate(attack, enemy, scenario);
    expect(baseline.warnings).toEqual([]);
    expect(baseline.kills).toBe(count);
    expect(baseline.dps).toBeGreaterThan(0);
    let peak = 0,
      best = '';
    for (const id of implantDefinitions.keys()) {
      const result = simulate(attack, enemy, { ...scenario, implants: [id] });
      expect(result.kills, id).toBe(baseline.kills);
      const ratio = result.dps / baseline.dps;
      expect(ratio, id).toBeGreaterThan(0);
      expect(ratio, id).toBeLessThan(2);
      if (ratio > peak) {
        peak = ratio;
        best = id;
      }
    }
    console.info(attack.kind, count, best, peak);
  }
});
