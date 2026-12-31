import { z } from 'zod';
import type { Rng } from '../core/rng';
import type { StatModifier } from '../core/stats';
import data from '../data/modes/endless.json';
import freeplayData from '../data/modes/freeplay.json';
import { enemyRegistry } from '../enemies/registry';
import { implantDefinitions } from '../progression/implants';
import {
  arenaMutators,
  mutatorsCompatible,
  rollArenaMutator,
} from './arenaMutators';
import type { WavesDefinition } from './waves';

const count = z.int().positive();
const enemyId = z.string().refine((id) => enemyRegistry.has(id));
const endlessSchema = z
  .strictObject({
    baseCount: count,
    addEnemyEveryWaves: count,
    maxCount: count,
    roster: z.array(z.strictObject({ fromWave: count, enemy: enemyId })).min(1),
    eliteEveryWaves: count,
    eliteEnemy: enemyId,
    eliteEnemies: z.array(enemyId).nonempty().optional(),
    threatTierEveryWaves: count.optional(),
    stackMutatorsFromWave: count.optional(),
    events: z
      .array(
        z.strictObject({
          kind: z.enum(['elitePack', 'sniperNest', 'swarm']),
          label: z.string().min(1),
          everyWaves: count,
          offset: z.int().nonnegative(),
          pool: z.array(enemyId).nonempty().optional(),
          countScale: z.number().positive().default(1),
          healthScale: z.number().positive().default(1),
          eliteCount: count.optional(),
        }),
      )
      .optional(),
    mutatorEveryWaves: count,
    cycleMutators: z.boolean().optional(),
    implantEveryWaves: count,
    implantChoices: count,
    healthGrowth: z.number().positive(),
    damageGrowth: z.number().positive(),
    wavesPerRewardRoom: count,
    maxRewardRooms: count,
    /** Każda ukończona fala powyżej `afterWave` płaci swój numer podzielony przez `divisor` (NOX). */
    waveData: z.object({ afterWave: count, divisor: count }).optional(),
  })
  .refine(
    ({ baseCount, maxCount, roster, eliteEnemy }) =>
      baseCount <= maxCount &&
      roster[0]?.fromWave === 1 &&
      roster.every(
        ({ fromWave, enemy }, index) =>
          enemy !== eliteEnemy &&
          (index === 0 || fromWave >= roster[index - 1]!.fromWave),
      ) &&
      new Set(roster.map(({ enemy }) => enemy)).size === roster.length,
  );

export type EndlessProfile = z.infer<typeof endlessSchema>;
export const endless = endlessSchema.parse(data);
const { variety, ...campaignArena } = freeplayData;
const weeklyArena = endlessSchema.parse(campaignArena);
const freeplay = endlessSchema.parse({
  ...campaignArena,
  cycleMutators: variety.cycleMutators,
  events: [...campaignArena.events, variety.event],
});
export const endlessProfiles = new Map<
  'endless' | 'freeplay' | 'weekly',
  EndlessProfile
>([
  ['weekly', weeklyArena],
  ['endless', endless],
  ['freeplay', freeplay],
]);

export function endlessEvent(wave: number, profile: EndlessProfile) {
  return profile.events?.find(
    ({ everyWaves, offset }) => wave % everyWaves === offset,
  );
}

export function threatTier(wave: number, profile: EndlessProfile) {
  return profile.threatTierEveryWaves
    ? 1 + Math.floor(Math.max(0, wave - 1) / profile.threatTierEveryWaves)
    : null;
}

export function planEndlessWave(
  wave: number,
  rng: Rng,
  spawnIntervalS: number,
  countScale = 1,
  profile = endless,
): WavesDefinition['waves'][number] {
  const event = endlessEvent(wave, profile);
  const pool =
    event?.pool ??
    profile.roster
      .filter(({ fromWave }) => fromWave <= wave)
      .map(({ enemy }) => enemy);
  const count = Math.min(
    Math.ceil(profile.maxCount * (event?.countScale ?? 1)),
    Math.max(
      1,
      Math.round(
        (profile.baseCount +
          Math.floor((wave - 1) / profile.addEnemyEveryWaves)) *
          countScale *
          (event?.countScale ?? 1),
      ),
    ),
  );
  const groups = new Map<string, number>();
  for (let i = 0; i < count; i++) {
    const enemy = event?.pool && i < pool.length ? pool[i]! : rng.pick(pool);
    groups.set(enemy, (groups.get(enemy) ?? 0) + 1);
  }
  const elites = event
    ? (event.eliteCount ?? 0)
    : Number(wave % profile.eliteEveryWaves === 0);
  for (let i = 0; i < elites; i++) {
    const enemy = profile.eliteEnemies
      ? rng.pick(profile.eliteEnemies)
      : profile.eliteEnemy;
    groups.set(enemy, (groups.get(enemy) ?? 0) + 1);
  }
  return {
    spawnIntervalS,
    groups: [...groups].map(([enemy, count]) => ({ enemy, count })),
  };
}

export function endlessSpawnModifiers(
  wave: number,
  profile = endless,
): StatModifier[] {
  const growth = Math.log1p(wave - 1);
  return [
    {
      stat: 'maxHealth',
      type: 'mult',
      value:
        (1 + growth * profile.healthGrowth) *
        (endlessEvent(wave, profile)?.healthScale ?? 1),
      source: 'endless',
    },
    {
      stat: 'damage',
      type: 'mult',
      value: 1 + growth * profile.damageGrowth,
      source: 'endless',
    },
  ];
}

export function endlessMutator(wave: number, rng: Rng, profile = endless) {
  const rotation = Math.floor(wave / profile.mutatorEveryWaves);
  return rotation === 0
    ? null
    : rollArenaMutator(rng.fork(`endless:mutator:${rotation}`));
}

export function endlessMutators(wave: number, rng: Rng, profile = endless) {
  if (profile.cycleMutators) {
    const rotation = Math.floor(wave / profile.mutatorEveryWaves);
    if (!rotation) return [];
    const catalog = [...arenaMutators.values()];
    const stacked =
      profile.stackMutatorsFromWave && wave >= profile.stackMutatorsFromWave;
    const sets = stacked
      ? catalog.flatMap((first, i) =>
          catalog
            .slice(i + 1)
            .filter((second) => mutatorsCompatible(first, second))
            .map((second) => [first, second]),
        )
      : catalog.map((m) => [m]);
    const index =
      rotation -
      (stacked
        ? Math.floor(profile.stackMutatorsFromWave! / profile.mutatorEveryWaves)
        : 1);
    const deck = rng.fork('freeplay:mutators:' + sets.length).shuffle(sets);
    // Pierwsza karta rozdziela cykle. Pozostałe tasujemy na nowo w każdym cyklu.
    const [anchor, ...rest] = deck;
    const cycle = Math.floor(index / deck.length);
    return [anchor!, ...rng.fork('freeplay:cycle:' + cycle).shuffle(rest)][
      index % deck.length
    ]!;
  }
  const first = endlessMutator(wave, rng, profile);
  if (!first) return [];
  if (!profile.stackMutatorsFromWave || wave < profile.stackMutatorsFromWave)
    return [first];
  const others = [...arenaMutators.values()].filter(
    (other) => other.id !== first.id && mutatorsCompatible(first, other),
  );
  return [
    first,
    rng
      .fork(`freeplay:second:${Math.floor(wave / profile.mutatorEveryWaves)}`)
      .pick(others),
  ];
}

export function endlessImplantOffers(
  wave: number,
  owned: readonly string[],
  rng: Rng,
  profile = endless,
) {
  if (wave % profile.implantEveryWaves !== 0) return [];
  const available = [...implantDefinitions.values()].filter(
    ({ id }) => !owned.includes(id),
  );
  available.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return rng
    .fork(`endless:implants:${wave}`)
    .shuffle(available)
    .slice(0, profile.implantChoices);
}

/** Dodatkowe NOX za długą próbę; profil bez `waveData` nic nie dolicza. */
export function endlessWaveData(wave: number, profile = endless): number {
  const rule = profile.waveData;
  if (!rule || wave <= rule.afterWave) return 0;
  const sumTo = (n: number) => (n * (n + 1)) / 2;
  return Math.floor((sumTo(wave) - sumTo(rule.afterWave)) / rule.divisor);
}

export function endlessRewardRooms(wave: number, profile = endless): number {
  return Math.min(
    profile.maxRewardRooms,
    Math.floor(wave / profile.wavesPerRewardRoom),
  );
}
