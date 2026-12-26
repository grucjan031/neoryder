import { describe, expect, it } from 'vitest';
import { resolveBlade } from '../../src/combat/melee/bladeSchema';
import { simulate, enemyDefinitions } from '../../src/balance/simulator';

/** Cele nie giną, więc łuki i wyładowania mają najlepsze możliwe warunki. */
describe('ostrza żywiołów na trwałych celach: jeden ±12%, grupa do +35%', () => {
  const enemy = {
    ...[...enemyDefinitions.values()].find((e) => e.kind !== 'boss')!,
    maxHealth: 100000,
  };
  const dps = (id: string, mode: 'combo' | 'heavy', arcGroupSize: number) =>
    simulate({ kind: 'blade', definition: resolveBlade(id), mode }, enemy, {
      arcGroupSize,
      maxTimeS: 60,
    }).dps;
  for (const mode of ['combo', 'heavy'] as const)
    for (const size of [1, 2, 3, 4])
      it(`${mode}, cele: ${size}`, () => {
        const base = dps('plasmaBlade', mode, size);
        for (const id of ['infernoBlade', 'voltBlade']) {
          const ratio = dps(id, mode, size) / base;
          expect(ratio, id).toBeGreaterThanOrEqual(0.88);
          expect(ratio, id).toBeLessThanOrEqual(size === 1 ? 1.12 : 1.35);
        }
      });
});
