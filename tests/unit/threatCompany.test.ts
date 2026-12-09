import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import type { MapNode } from '../../src/core/runTypes';
import roomRaw from '../../src/data/rooms/combatYard.json';
import sectorRaw from '../../src/data/sectors/bulwar.json';
import { enemySchema } from '../../src/enemies/enemySchema';
import helixMedic from '../../src/data/enemies/helixMedic.json';
import { loadRoom } from '../../src/world/roomSchema';
import { enemyRequiresCompany, loadSector } from '../../src/world/sectorSchema';
import { planWaves } from '../../src/world/threat';

const room = loadRoom(roomRaw);
const node = (type: 'combat' | 'elite', layer: number): MapNode => ({
  id: `n-${type}-${layer}`,
  type,
  layer,
  index: 0,
  next: [],
});

describe('Sanitariusz wymaga towarzystwa w fali (B-Z13)', () => {
  it('dane: helixMedic ma requiresCompany, Truciciel nie', () => {
    expect(enemySchema.parse(helixMedic).requiresCompany).toBe(true);
    expect(enemyRequiresCompany('helixMedic')).toBe(true);
    expect(enemyRequiresCompany('poisoner')).toBe(false);
  });

  it('pula z samym Sanitariuszem i jednym tanim wrogiem: żadna fala nie ma samego Sanitariusza', () => {
    const raw = structuredClone(sectorRaw) as typeof sectorRaw;
    raw.threat.pools.combat = { helixMedic: 50, assaulter: 1 } as never;
    raw.threat.pools.elite = { helixMedic: 50, assaulter: 1 } as never;
    const sector = loadSector(raw);
    let medics = 0;
    for (let seed = 0; seed < 150; seed++)
      for (const type of ['combat', 'elite'] as const)
        for (let layer = 1; layer <= 6; layer++) {
          const plan = planWaves(
            room,
            sector,
            node(type, layer),
            new Rng(seed),
          );
          for (const wave of plan.waves) {
            const enemies = wave.groups.reduce((n, g) => n + g.count, 0);
            const medic = wave.groups
              .filter((g) => g.enemy === 'helixMedic')
              .reduce((n, g) => n + g.count, 0);
            medics += medic;
            if (medic > 0) expect(enemies).toBeGreaterThan(medic);
          }
        }
    expect(medics).toBeGreaterThan(0);
  });
});
