import { z } from 'zod';
import rules from '../data/modes/rematch.json';
import { enemySchema, type EnemyDefinition } from '../enemies/enemySchema';
import {
  arenaMutators,
  mutatorModifiers,
  type ArenaMutator,
} from './arenaMutators';

export const REMATCH_TIERS = ['1', '2', '3'] as const;
export type RematchTier = (typeof REMATCH_TIERS)[number];
export type RematchRecords = Record<
  RematchTier,
  { bestS: number | null; bosses: number }
>;

const positive = z.number().positive();
const phase = z.int().positive();
/** Pola wzorca, po których łatka go rozpoznaje. */
const match = z.strictObject({
  kind: z.string().min(1),
  projectileCount: z.int().positive().optional(),
  enemyId: z.string().optional(),
  arcDeg: positive.optional(),
  count: z.int().positive().optional(),
});
const twistOp = z.discriminatedUnion('op', [
  /** Kopiuje wzorzec z fazy `from` do faz `to` (bez zmian w liczbach; `times` zwiększa szansę). */
  z.strictObject({
    op: z.literal('add'),
    from: phase,
    to: z.array(phase).min(1),
    match,
    times: z.int().positive().default(1),
  }),
  /** Zmienia wzorce we wszystkich fazach. Czasów zapowiedzi i obrażeń nie da się tu ruszyć. */
  z.strictObject({
    op: z.literal('set'),
    match,
    values: z.strictObject({
      minRangeM: positive.optional(),
      pool: z
        .strictObject({
          radiusM: positive,
          durationS: positive,
          damage: positive,
        })
        .optional(),
      echoS: positive.optional(),
      mergeHeal: z.number().min(0).max(1).optional(),
    }),
  }),
  z.strictObject({
    op: z.literal('deflect'),
    chance: z.array(z.number().min(0).max(1)).min(1),
    frontDeg: positive.max(360),
  }),
]);
export type TwistOp = z.infer<typeof twistOp>;

const tier = z.strictObject({
  twist: z.boolean(),
  earlyFinisher: z.boolean(),
  healthMult: positive.max(1.25),
  cooldownMult: positive.max(1),
  reward: z.int().nonnegative(),
});

export const rematchSchema = z.strictObject({
  unlock: z.string().min(1),
  threatLevel: z.int().nonnegative(),
  /** Tylko podpowiedź na karcie: niższy poziom postaci nie blokuje startu. */
  recommendedLevel: positive.int(),
  healMissing: z.number().min(0).max(1),
  implantChoices: z.int().positive(),
  introS: positive,
  /** Warunki walki: mutatory areny do wyboru i nagroda za pierwsze ukończenie z każdym. */
  conditions: z.strictObject({
    reward: z.int().nonnegative(),
    mutators: z.array(z.string().refine((id) => arenaMutators.has(id))).min(1),
  }),
  tiers: z.strictObject({ '1': tier, '2': tier, '3': tier }),
  bosses: z
    .array(
      z.strictObject({
        enemy: z.string().min(1),
        room: z.string().min(1),
        twist: z.array(twistOp).min(1),
        /** Wzorzec ostatniej fazy, który na stopniu 3 pojawia się o fazę wcześniej. */
        finisher: match,
      }),
    )
    .length(6),
});

export const rematchRules = rematchSchema.parse(rules);

export function emptyRematchRecords(): RematchRecords {
  return {
    '1': { bestS: null, bosses: 0 },
    '2': { bestS: null, bosses: 0 },
    '3': { bestS: null, bosses: 0 },
  };
}

export function rematchUnlocked(achievements: readonly string[]): boolean {
  return achievements.includes(rematchRules.unlock);
}

/** Najwyższy dostępny stopień: kolejny otwiera ukończenie poprzedniego. */
export function highestRematchTier(records?: RematchRecords): 1 | 2 | 3 {
  if (!records || records['1'].bestS === null) return 1;
  return records['2'].bestS === null ? 2 : 3;
}

export const rematchConditions: readonly ArenaMutator[] =
  rematchRules.conditions.mutators.map((id) => arenaMutators.get(id)!);

export const parseRematchCondition = (
  value: string | null,
): ArenaMutator | null =>
  rematchConditions.find(({ id }) => id === value) ?? null;

/** Bossowie nie czytają `attackSpeed`: częstsze ataki to u nich krótsze przerwy między wzorcami. */
export const conditionCooldownMult = (condition: ArenaMutator | null): number =>
  mutatorModifiers(condition ? [condition] : [])
    .enemies.filter(({ stat }) => stat === 'attackSpeed')
    .reduce((mult, { value }) => mult / value, 1);

export function parseRematchTier(value: string | null): RematchTier {
  return REMATCH_TIERS.find((id) => id === value) ?? '1';
}

type Pattern = NonNullable<
  EnemyDefinition['boss']
>['phases'][number]['patterns'][number];

const matches = (pattern: Pattern, wanted: z.infer<typeof match>): boolean =>
  Object.entries(wanted).every(
    ([key, value]) => Reflect.get(pattern, key) === value,
  );

function sourcePattern(
  patterns: readonly Pattern[],
  wanted: z.infer<typeof match>,
  where: string,
): Pattern {
  const found = patterns.find((pattern) => matches(pattern, wanted));
  if (!found) throw new Error(`Rewanż: brak wzorca ${wanted.kind} (${where}).`);
  return found;
}

/**
 * Definicja bossa dla stopnia: kopia danych z łatkami (zwrot, finał fazę wcześniej, zdrowie, przerwy),
 * sprawdzona ponownie schematem wroga. `cooldownMult` dokłada warunek walki. Kopie wzorców biorą się z danych sprzed łatek.
 */
export function rematchBoss(
  base: EnemyDefinition,
  tierId: RematchTier,
  cooldownMult = 1,
): EnemyDefinition {
  const entry = rematchRules.bosses.find((boss) => boss.enemy === base.id);
  if (!entry) throw new Error(`Rewanż: nieznany boss ${base.id}.`);
  const rules = rematchRules.tiers[tierId];
  const definition = structuredClone(base);
  const phases = definition.boss!.phases;
  const original = base.boss!.phases;
  const originalPhase = (number: number) => {
    const found = original[number - 1];
    if (!found) throw new Error(`Rewanż: ${base.id} nie ma fazy ${number}.`);
    return found.patterns;
  };
  if (rules.twist)
    for (const op of entry.twist) {
      if (op.op === 'deflect')
        definition.boss!.deflect = {
          ...definition.boss!.deflect!,
          chance: [...op.chance],
          frontDeg: op.frontDeg,
        };
      else if (op.op === 'add') {
        const pattern = sourcePattern(
          originalPhase(op.from),
          op.match,
          base.id,
        );
        for (const to of op.to)
          for (let i = 0; i < op.times; i++)
            phases[to - 1]!.patterns.push(structuredClone(pattern));
      } else
        for (const current of phases)
          for (const pattern of current.patterns)
            if (matches(pattern, op.match))
              Object.assign(pattern, structuredClone(op.values));
    }
  if (rules.earlyFinisher) {
    // Po zwrocie, żeby finał miał te same zmiany pól co w ostatniej fazie.
    const last = phases[phases.length - 1]!.patterns;
    phases[phases.length - 2]!.patterns.push(
      structuredClone(sourcePattern(last, entry.finisher, base.id)),
    );
  }
  definition.maxHealth *= rules.healthMult;
  const pause = rules.cooldownMult * cooldownMult;
  definition.cooldownS *= pause;
  for (const current of phases)
    for (const pattern of current.patterns) pattern.cooldownS *= pause;
  return enemySchema.parse(definition);
}
