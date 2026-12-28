import { expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import { planWaves, planTraits, threatLevelDef } from '../../src/world/threat';
import {
  enemyThreatCost,
  enemyKinds,
  enemyRequiresCompany,
} from '../../src/world/sectorSchema';
import { trait, traits } from '../../src/enemies/traits/traitSchema';
import { loadRoom } from '../../src/world/roomSchema';
import raw from '../../src/data/rooms/combatYard.json';
const room = loadRoom(raw);
for (const sector of [bulwarSector, kuroganeSector])
  for (const type of ['combat', 'elite'] as const) {
    it(
      sector.id + ' ' + type + ' — 300 ziaren, wszystkie warstwy i zagrożenia',
      () => {
        const counts: Record<string, number> = {};
        let champions = 0,
          before = 0,
          after = 0,
          ordinary = 0,
          n = 0;
        const config = sector.threat!;
        const baseline = { ...sector, eliteTraits: undefined };
        let initial = 0;
        for (let layer = 1; layer <= sector.layers; layer++)
          for (let level = 0; level <= 10; level++) {
            const node = {
              id: type + '-' + layer,
              type,
              index: 0,
              next: [],
              layer,
            };
            const budget =
              (config.base[type]! + config.perLayer[type]! * (layer - 1)) *
              threatLevelDef(level).budgetMult *
              (room.threatMultiplier ?? 1);
            for (let seed = 0; seed < 300; seed++) {
              const rng = new Rng(seed);
              const plan = planWaves(room, sector, node, rng, level);
              for (const wave of planWaves(room, baseline, node, rng, level)
                .waves)
                for (const group of wave.groups)
                  initial += group.count * enemyThreatCost(group.enemy);
              const decision = planTraits(sector, node, seed, level);
              if (!seed)
                expect(plan).toEqual(planWaves(room, sector, node, rng, level));
              let cost = 0,
                regular = 0,
                found = 0;
              for (const [i, w] of plan.waves.entries())
                for (const g of w.groups) {
                  let price = enemyThreatCost(g.enemy) * g.count;
                  if (g.traits) {
                    found++;
                    if (
                      g.count !== 1 ||
                      decision?.enemy !== g.enemy ||
                      decision.traits.join() !== g.traits.join() ||
                      new Set(g.traits).size !== g.traits.length
                    )
                      throw Error('przydział');
                    if (type === 'combat') {
                      champions++;
                      if (
                        layer < 3 ||
                        i < 1 ||
                        i > 2 ||
                        enemyRequiresCompany(g.enemy) ||
                        [
                          'support',
                          'medic',
                          'drone',
                          'turret',
                          'beamTurret',
                        ].includes(enemyKinds.get(g.enemy)!)
                      )
                        throw Error('czempion ' + g.enemy);
                    } else if (
                      i !== plan.waves.length - 1 ||
                      g.traits.length !== (layer >= 6 && level >= 4 ? 2 : 1)
                    )
                      throw Error('elita');
                    for (const id of g.traits) {
                      counts[id] = (counts[id] ?? 0) + 1;
                      price *= trait(id).costMult;
                    }
                  } else regular += price;
                  cost += price;
                }
              if (found !== Number(!!decision) || cost > budget + 1e-8)
                throw Error(
                  JSON.stringify({ seed, layer, level, cost, budget, found }),
                );
              before += budget;
              after += cost;
              ordinary += regular;
              n++;
            }
          }
        if (type === 'combat')
          expect(champions / (300 * 11 * (sector.layers - 2))).toBeCloseTo(
            0.25,
            1,
          );
        for (const id of traits.keys()) expect(counts[id]).toBeGreaterThan(0);
        console.log(
          JSON.stringify({
            sector: sector.id,
            type,
            n,
            champions,
            counts,
            initial: initial / n,
            before: before / n,
            after: after / n,
            ordinary: ordinary / n,
          }),
        );
      },
      180000,
    );
  }
it('kopia sektora misji bez cech', () => {
  const sector = structuredClone(kuroganeSector);
  delete sector.eliteTraits;
  expect(
    planWaves(
      room,
      sector,
      { id: 'm', layer: 6, index: 0, next: [], type: 'elite' },
      new Rng(11),
      10,
    )
      .waves.flatMap((w) => w.groups)
      .every((g) => !g.traits),
  ).toBe(true);
});

import { scaledCounts, wavesSchema, WaveDirector } from '../../src/world/waves';
import { scaleWavesForSquad } from '../../src/allies/roster';
import { EventBus } from '../../src/core/events';
it('wymuszenie, skalowanie, walidacja i przekazanie cech do spawnu', () => {
  const node = {
    id: 'L6',
    type: 'elite' as const,
    layer: 6,
    index: 0,
    next: [],
  };
  const plan = planWaves(room, kuroganeSector, node, new Rng(123), 4, 'warded');
  const group = plan.waves.at(-1)!.groups[0]!;
  expect(group.traits?.[0]).toBe('warded');
  expect(group.traits).toHaveLength(2);
  expect(scaledCounts([group], 'nightmare')).toEqual([1]);
  expect(scaleWavesForSquad(plan, 3).waves.at(-1)!.groups[0]).toEqual(group);
  const bus = new EventBus();
  const spawns: string[][] = [];
  const director = new WaveDirector(
    {
      ...plan,
      firstBreakS: 0,
      waves: [{ groups: [group], spawnIntervalS: 1 }],
    },
    {
      spawn: (_, __, ids) => {
        spawns.push(ids!);
        return 1;
      },
      playerPosition: () => ({ x: 0, y: 0, z: 0 }),
    },
    bus,
    new Rng(3),
  );
  director.start();
  director.step(1);
  director.step(1);
  expect(spawns).toEqual([group.traits]);
  director.trackReinforcement(2);
  bus.emit('enemy_killed', { id: 1, killer: null, tags: [] });
  expect(director.aliveCount).toBe(1);
  director.dispose();
  group.count = 2;
  expect(wavesSchema.safeParse(plan).success).toBe(false);
  group.count = 1;
  group.traits = ['unknown'];
  expect(wavesSchema.safeParse(plan).success).toBe(false);
});
