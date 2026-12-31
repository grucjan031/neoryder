import { planTraits } from '../enemies/traits/plan';
import { trait } from '../enemies/traits/traitSchema';
export { planTraits };
import type { RoomPlanner } from '../core/runTypes';
import type { StatModifier } from '../core/stats';
import { threatLevels } from '../progression/threatSchema';
import type { ThreatLevel } from '../progression/threatSchema';
import { tuning } from '../core/tuning';
import {
  enemyMaxPerWave,
  enemyRequiresCompany,
  enemyThreatCost,
  sectorThreatSchema,
  threatPacingSchema,
} from './sectorSchema';
import { wavesSchema } from './waves';
import type { WavesDefinition } from './waves';

/** Definicja Poziomu zagrożenia z danych (`threat.json`); nieznany poziom to błąd. */
export function threatLevelDef(level: number): ThreatLevel {
  const def = Number.isInteger(level) ? threatLevels[level] : undefined;
  if (!def) throw new Error(`Nieznany Poziom zagrożenia: ${level}.`);
  return def;
}

/**
 * Modyfikatory wrogów dla poziomu (źródło `threat:<poziom>`); poziom 0 nic nie zmienia. Bossowie mają
 * osobny przyrost zdrowia (`bossHealth`).
 */
export function threatModifiers(level: number, boss = false): StatModifier[] {
  const def = threatLevelDef(level);
  const health = (boss ? def.bossHealth : undefined) ?? def.enemyHealth;
  const source = `threat:${level}`;
  const mods: StatModifier[] = [];
  if (health !== 0)
    mods.push({
      stat: 'maxHealth',
      type: 'percent',
      value: health,
      source,
    });
  if (def.enemyDamage !== 0)
    mods.push({
      stat: 'damage',
      type: 'percent',
      value: def.enemyDamage,
      source,
    });
  return mods;
}

/** Tokeny ataku pokoju powiększone o presję Poziomu zagrożenia. */
export function threatDirector<
  T extends { attackTokens: number; shotTokens: number },
>(director: T, level: number): T {
  const def = threatLevelDef(level);
  return {
    ...director,
    attackTokens: director.attackTokens + def.attackTokens,
    shotTokens: director.shotTokens + def.shotTokens,
  };
}

export const planWaves: RoomPlanner['planWaves'] = (
  room,
  sector,
  node,
  rng,
  threatLevel = 0,
  forcedTrait,
) => {
  if (node.type !== 'combat' && node.type !== 'elite')
    throw new Error('Budżet zagrożenia obsługuje tylko combat i elite.');
  const threat = sectorThreatSchema.parse(sector.threat);
  const { type } = node;
  const base = threat.base[type];
  const perLayer = threat.perLayer[type];
  const range = threat.waveCount[type];
  const pool = threat.pools[type];
  if (base === undefined || perLayer === undefined || !range || !pool)
    throw new Error(`Niepełna konfiguracja threat dla ${type}.`);
  if (!Number.isInteger(node.layer) || node.layer < 1)
    throw new Error('Warstwa pokoju musi być dodatnią liczbą całkowitą.');
  const budget =
    (base + perLayer * (node.layer - 1)) *
    (room.threatMultiplier ?? 1) *
    threatLevelDef(threatLevel).budgetMult;
  if (!Number.isFinite(budget) || budget < 0)
    throw new Error('Nieprawidłowy budżet zagrożenia.');
  const random = rng.fork(`room:${node.id}`);
  const count = random.int(range.min, range.max);
  // Próbkowanie liniowe zachowuje pierwszy i ostatni ciężar dla każdej liczby fal.
  const weights = Array.from({ length: count }, (_, i) => {
    const position =
      count === 1 ? 0 : (i * (threat.waveWeights.length - 1)) / (count - 1);
    const lower = Math.floor(position);
    const first = threat.waveWeights[lower]!;
    const last = threat.waveWeights[Math.ceil(position)]!;
    return first + (last - first) * (position - lower);
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const groups = Array.from({ length: count }, () => new Map<string, number>());
  const sizes = Array<number>(count).fill(0);
  const add = (wave: number, id: string) => {
    const group = groups[wave]!;
    group.set(id, (group.get(id) ?? 0) + 1);
    sizes[wave] = sizes[wave]! + 1;
  };
  const guaranteedEnemy = sector.eliteGuarantee ?? 'executor';
  let special = planTraits(sector, node, rng, threatLevel, forcedTrait);
  const slot =
    special && special.wave >= 0
      ? Math.min(count - 1, special.wave)
      : count - 1;
  const cost = special
    ? special.traits.reduce(
        (sum, id) => sum * trait(id).costMult,
        enemyThreatCost(special.enemy),
      )
    : 0;
  if (type === 'combat' && (slot === 0 || cost >= budget)) special = null;
  const guaranteedCost = special
    ? cost
    : type === 'elite'
      ? enemyThreatCost(guaranteedEnemy)
      : 0;
  if (special) add(slot, special.enemy);
  else if (type === 'elite') add(count - 1, guaranteedEnemy);
  let remaining = Math.max(0, budget - guaranteedCost);
  const distributable = remaining;
  const eligible = Object.entries(pool)
    .map(([id, weight]) => ({
      id,
      weight,
      cost: enemyThreatCost(id),
    }))
    .filter(({ id }) => node.layer >= (threat.unlockLayer?.[id] ?? 1));
  let carry = 0;
  for (let i = 0; i < count; i++) {
    let allowance =
      i === count - 1
        ? remaining
        : Math.min(
            remaining,
            carry + (distributable * weights[i]!) / totalWeight,
          );
    while (sizes[i]! < tuning.arena.maxEnemies) {
      const affordable = eligible.filter(
        ({ id, cost }) =>
          cost <= allowance &&
          (sizes[i]! > 0 || !enemyRequiresCompany(id)) &&
          (groups[i]!.get(id) ?? 0) < (enemyMaxPerWave(id) ?? Infinity),
      );
      if (affordable.length === 0) break;
      let roll =
        random.next() *
        affordable.reduce((sum, entry) => sum + entry.weight, 0);
      let chosen = affordable[affordable.length - 1]!;
      for (const entry of affordable) {
        roll -= entry.weight;
        if (roll < 0) {
          chosen = entry;
          break;
        }
      }
      add(i, chosen.id);
      allowance -= chosen.cost;
      remaining -= chosen.cost;
    }
    carry = allowance;
  }
  const minimum = Math.min(
    ...eligible
      .filter(({ id }) => !enemyRequiresCompany(id))
      .map(({ cost }) => cost),
  );
  if (remaining > 0 && remaining >= minimum)
    throw new Error(
      'Budżet przekracza pojemność fal; zwiększ waveCount lub koszty wrogów.',
    );
  const pacing = threat.pacing[type] ?? threatPacingSchema.parse({});
  const waves: WavesDefinition['waves'] = groups
    .map((group, i) => {
      const entries: WavesDefinition['waves'][number]['groups'] = [];
      for (const [enemy, n] of group) {
        let count = n;
        if (i === slot && special?.enemy === enemy) {
          entries.push({ enemy, count: 1, traits: special.traits });
          count--;
        }
        if (count) entries.push({ enemy, count });
      }
      return { spawnIntervalS: pacing.spawnIntervalS, groups: entries };
    })
    .filter((w) => w.groups.length);
  if (waves.length === 0)
    throw new Error('Budżet nie pozwala utworzyć żadnej fali.');
  return wavesSchema.parse({
    id: `room:${node.id}`,
    firstBreakS: pacing.firstBreakS,
    breakS: pacing.breakS,
    emptyBreakCapS: tuning.run.emptyBreakCapS,
    overlapAlive:
      pacing.overlapAlive + threatLevelDef(threatLevel).overlapAlive,
    maxAlive: Math.min(
      room.maxAlive ?? tuning.arena.maxEnemies,
      tuning.arena.maxEnemies,
    ),
    minSpawnDistance: room.minSpawnDistance ?? 0,
    spawnPoints: room.spawnPoints.map((point) => ({ ...point })),
    waves,
  });
};

export const roomPlanner: RoomPlanner = { planWaves };
