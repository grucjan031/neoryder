import type { MapNode, RunState } from '../core/runTypes';
import { tuning } from '../core/tuning';
import type { RoomDefinition } from './roomSchema';
import { enemyThreatCost, type SectorDefinition } from './sectorSchema';
import { threatLevelDef } from './threat';

/** Dodatkowe fale mieszczą także skumulowany budżet przy losowaniu tanich wrogów. */
export function eventSector(
  sector: SectorDefinition,
  node: MapNode,
  state: Pick<RunState, 'threatLevel' | 'nextFight'>,
  room: RoomDefinition,
): SectorDefinition {
  const { type } = node;
  const mult = state.nextFight?.budgetMult ?? 1;
  const threat = sector.threat;
  if (!threat || mult === 1 || (type !== 'elite' && type !== 'combat'))
    return sector;
  const base = threat.base[type];
  const perLayer = threat.perLayer[type];
  const count = threat.waveCount[type];
  const pool = threat.pools[type];
  if (base === undefined || perLayer === undefined || !count || !pool)
    return sector;

  const budget =
    (base + perLayer * (node.layer - 1)) *
    mult *
    (room.threatMultiplier ?? 1) *
    threatLevelDef(state.threatLevel).budgetMult;
  const minCost = Math.min(...Object.keys(pool).map(enemyThreatCost));
  // Ostatnia fala ma największą wagę i na elicie jedno miejsce zajęte.
  // Każda wcześniejsza waży co najmniej tyle co pierwsza.
  const capacity =
    (tuning.arena.maxEnemies - Number(type === 'elite')) * minCost;
  const weights = threat.waveWeights;
  const required =
    1 + Math.ceil(((budget / capacity - 1) * weights.at(-1)!) / weights[0]!);
  return {
    ...sector,
    threat: {
      ...threat,
      base: { ...threat.base, [type]: base * mult },
      perLayer: { ...threat.perLayer, [type]: perLayer * mult },
      waveCount: {
        ...threat.waveCount,
        [type]: {
          min: Math.max(count.min, required),
          max: Math.max(count.max, required),
        },
      },
    },
  };
}
