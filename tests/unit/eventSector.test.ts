import { expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { threatLevels } from '../../src/progression/threatSchema';
import { eventSector } from '../../src/world/eventSector';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import { planWaves } from '../../src/world/threat';

for (const sector of [kuroganeSector, bulwarSector]) {
  for (const type of ['combat', 'elite'] as const) {
    it(`budżet ×1,4 mieści się w falach: ${sector.id}, ${type}, wszystkie pokoje, warstwy i poziomy`, () => {
      const original = structuredClone(sector);
      const nextFight = { budgetMult: 1.4, creditsMult: 2, rarityUp: true };
      for (let layer = 1; layer <= sector.layers; layer++) {
        const node = { type, layer, index: 0, id: `L${layer}N1`, next: [] };
        for (const { level: threatLevel } of threatLevels) {
          for (const id of sector.roomPools![type]!) {
            const room = roomDefinitions.get(id)!;
            const scaled = eventSector(
              sector,
              node,
              { threatLevel, nextFight },
              room,
            );
            const plan = planWaves(
              room,
              scaled,
              node,
              new Rng(id),
              threatLevel,
            );
            expect(plan.waves.length).toBeGreaterThan(0);
            expect(scaled.threat!.base[type]).toBe(
              original.threat!.base[type]! * 1.4,
            );
            expect(scaled.threat!.perLayer[type]).toBe(
              original.threat!.perLayer[type]! * 1.4,
            );
          }
        }
      }
      expect(sector).toEqual(original);
    });
  }
}
