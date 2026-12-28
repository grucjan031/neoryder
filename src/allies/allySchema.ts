import { z } from 'zod';
import { physiqueSchema } from '../world/physiqueSchema';

const id = z.string().min(1);
const positive = z.number().finite().positive();
const lines = z.array(z.string().min(1)).min(1);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const ALLY_ROLES = ['rifleman', 'support'] as const;
export const ALLY_BARKS = [
  'contact',
  'reload',
  'downed',
  'revived',
  'objective',
  'orderFocus',
  'orderMove',
  'orderFollow',
  'orderCover',
] as const;
type BasicBark = (typeof ALLY_BARKS)[number];
export type AllyBark = BasicBark | `ability_${string}`;

const fraction = z.number().min(0).max(1);
export const abilitySchema = z.object({
  id,
  name: id,
  description: id,
  unlockLevel: z.union([z.literal(2), z.literal(4)]),
  cooldownS: positive,
  trigger: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('elite') }),
    z.object({ kind: z.literal('focusOrHealthy'), minHp: fraction }),
    z.object({
      kind: z.literal('woundedLeader'),
      belowHp: fraction,
      radiusM: positive,
    }),
    z.object({
      kind: z.literal('cluster'),
      count: z.number().int().positive(),
      radiusM: positive,
    }),
  ]),
  effect: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('mark'), status: id, durationS: positive }),
    z.object({
      kind: z.literal('pierce'),
      multiplier: positive,
      targets: z.number().int().positive(),
    }),
    z.object({ kind: z.literal('barrier'), durationS: positive }),
    z.object({
      kind: z.literal('lob'),
      radiusM: positive,
      damage: positive,
      status: id,
      durationS: positive,
      speed: positive,
      gravity: positive,
    }),
  ]),
});
export type AllyAbility = z.infer<typeof abilitySchema>;

/** Profil strzału jak u Strzelca: seria pocisków, przerwa, co kilka serii przeładowanie albo chłodzenie. */
export const allyWeaponSchema = z
  .object({
    /** Model z `public/assets/models` trzymany w dłoni (np. `rifle`, `scatter`). */
    model: id,
    damage: positive,
    projectileSpeed: positive,
    projectileLifetimeS: positive,
    burstCount: z.number().int().positive(),
    burstIntervalS: positive,
    cooldownS: positive,
    /** Pociski na strzał (rozpraszacz) i ich dodatkowy rozrzut. */
    pellets: z.number().int().positive().default(1),
    pelletSpreadDeg: z.number().finite().nonnegative().default(0),
    burstsPerReload: z.number().int().positive(),
    reloadS: positive,
    tags: z.array(z.string().startsWith('#')).min(1).default(['#gun']),
  })
  .strict();

export const allySchema = z
  .object({
    id,
    name: id,
    role: z.enum(ALLY_ROLES),
    hp: positive,
    moveSpeed: positive,
    weapon: allyWeaponSchema,
    /** 0–1: 1 = strzał w punkt, 0 = rozrzut `tuning.allies.maxSpreadDeg`. */
    accuracy: z.number().finite().min(0).max(1),
    followDistanceM: positive,
    engageRangeM: positive,
    reviveS: positive,
    /** Warunek dołączenia do drużyny w kryjówce; brak pola = dostępny od początku. */
    unlock: z.object({ mission: id }).strict().optional(),
    /** Strój z części `npc_civilian.glb`; kolory bez czerwieni, cyanu i magenty (ADR 0006). */
    look: z
      .object({
        torso: z.enum(['none', 'vest', 'jacket', 'hoodie', 'coat']),
        parts: z.array(id).default([]),
        outerColor: color,
        pantsColor: color,
        accentColor: color,
        /** Sylwetka względem manekina, jak u mieszkańców kryjówki. */
        physique: physiqueSchema.optional(),
      })
      .strict(),
    abilities: z.tuple([abilitySchema, abilitySchema]),
    barks: z
      .object(
        Object.fromEntries(
          ALLY_BARKS.map((kind) => [
            kind,
            kind.startsWith('order') ? lines.length(2) : lines,
          ]),
        ) as Record<BasicBark, typeof lines>,
      )
      .catchall(lines),
  })
  .strict()
  .superRefine((ally, ctx) => {
    const [first, second] = ally.abilities;
    if (
      first.unlockLevel !== 2 ||
      second.unlockLevel !== 4 ||
      first.id === second.id
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Wymagane są różne umiejętności na poziomie 2 i 4.',
      });
    for (const ability of ally.abilities)
      if (!ally.barks[`ability_${ability.id}`])
        ctx.addIssue({
          code: 'custom',
          message: `Brak kwestii umiejętności ${ability.id}.`,
        });
  });
export type AllyDefinition = z.infer<typeof allySchema>;
export type AllyWeapon = AllyDefinition['weapon'];

export function loadAlly(data: unknown): AllyDefinition {
  const result = allySchema.safeParse(data);
  if (!result.success)
    throw new Error(`Nieprawidłowy sojusznik: ${result.error.message}`);
  return result.data;
}

export function loadAllyDefinitions(
  data: readonly unknown[],
): ReadonlyMap<string, AllyDefinition> {
  const definitions = new Map<string, AllyDefinition>();
  for (const raw of data) {
    const definition = loadAlly(raw);
    if (definitions.has(definition.id))
      throw new Error(`Powtórzone id sojusznika: ${definition.id}`);
    definitions.set(definition.id, definition);
  }
  return definitions;
}

const modules = import.meta.glob(
  [
    '../data/allies/*.json',
    '!../data/allies/gear.json',
    '!../data/allies/progression.json',
  ],
  {
    eager: true,
    import: 'default',
  },
);

export const allyDefinitions = loadAllyDefinitions(Object.values(modules));
