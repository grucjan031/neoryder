import { z } from 'zod';

const positive = z.number().finite().positive();
const nonnegative = z.number().finite().nonnegative();
const count = z.number().int().positive();
const angle = positive.max(360);
const tags = z.array(z.string().startsWith('#'));

const statusApplicationSchema = z.object({
  id: z.string().min(1),
  durationS: positive,
  stacks: count.optional(),
});

/** Wybuch lub fala wokół punktu; brak `knockback` = bez odrzutu. */
const burstSchema = z.object({
  radiusM: positive,
  damage: nonnegative,
  knockback: nonnegative.optional(),
  /** Czas ogłuszenia trafionych (s). */
  stunS: positive.optional(),
});
export type PowerBurst = z.infer<typeof burstSchema>;

export const POWER_LEVELS = [1, 2, 3] as const;
/** Poziomy posiadanych mocy; brak wpisu = 1. */
export const powerLevelsSchema = z.record(
  z.string().min(1),
  z.union([z.literal(1), z.literal(2), z.literal(3)]),
);
export type PowerLevels = z.infer<typeof powerLevelsSchema>;
export type PowerLevel = (typeof POWER_LEVELS)[number];

/** Łatka poziomu: format z `docs/systems/patches.md`, bez `target` (celem jest zawsze ta moc). */
export const powerLevelPatchSchema = z
  .object({
    op: z.enum(['set', 'add', 'mul', 'append']),
    path: z.string().min(1),
    value: z.unknown(),
  })
  .strict();

export const powerLevelSchema = z.object({
  description: z.string(),
  /** Łącznie względem poziomu 1. */
  patches: z.array(powerLevelPatchSchema),
});
export type PowerLevelDefinition = z.infer<typeof powerLevelSchema>;

const levelsSchema = z
  .array(powerLevelSchema)
  .length(POWER_LEVELS.length)
  .refine((levels) => levels[0]?.patches.length === 0, {
    message: 'Poziom 1 to definicja bazowa: `patches` musi być puste.',
  });

const common = {
  id: z.string().min(1),
  name: z.string().min(1),
  /** Jedno zdanie do sklepu i ekwipunku. */
  summary: z.string().optional(),
  /** Ścieżka ikony bez rozszerzenia, np. `powers/push`. */
  icon: z.string().optional(),
  levels: levelsSchema.optional(),
  cost: nonnegative,
  cooldownS: nonnegative,
  tags,
};

export const conePowerSchema = z.object({
  ...common,
  kind: z.literal('cone'),
  /** Pełny kąt stożka; 360° pomija filtr kierunku. */
  coneAngleDeg: angle,
  range: positive,
  knockback: nonnegative,
  knockbackLift: nonnegative,
  damage: nonnegative,
  wallSlamDamage: nonnegative,
  wallSlamRange: positive,
  shakeDurationS: nonnegative,
  statuses: z.array(statusApplicationSchema).optional(),
  /** Kolejne fale po głównej, słabsze o `strength`. */
  echoWaves: z
    .object({ count, delayS: positive, strength: positive.max(1) })
    .optional(),
});
export type ConePowerDefinition = z.infer<typeof conePowerSchema>;

export const chainPowerSchema = z.object({
  ...common,
  kind: z.literal('chain'),
  rangeM: positive,
  coneDeg: angle,
  jumps: z.number().int().nonnegative(),
  jumpRangeM: positive,
  damage: nonnegative,
  falloff: z.number().finite().min(0).max(1),
  statuses: z.array(statusApplicationSchema).optional(),
  /** Dodatkowe gałęzie z pierwszego celu. */
  forks: z.number().int().nonnegative().optional(),
  /** Wyładowanie w ostatnim trafionym celu. */
  finale: burstSchema.optional(),
  vfx: z.object({
    arcLifeS: positive,
    jitterM: nonnegative,
    segments: count,
  }),
});

const timed = { ...common, durationS: positive };

export const focusPowerSchema = z.object({
  ...timed,
  kind: z.literal('focus'),
  worldScale: positive.max(1),
  drainPerS: nonnegative,
  /** Zabójstwo w Skupieniu wydłuża je o tyle sekund. */
  killExtendS: positive.optional(),
  /** Fala przy powrocie czasu do normy. */
  release: burstSchema.optional(),
});

export const barrierPowerSchema = z.object({
  ...timed,
  kind: z.literal('barrier'),
  /** Promień kopuły (m), środek w graczu. */
  radiusM: positive,
  /** Łuk ochrony; 360° = pełna kopuła. */
  arcDeg: angle,
  /** Pociski wracają do strzelca zamiast gasnąć. */
  reflect: z.boolean(),
  costPerReflect: nonnegative,
  /** Wybuch na końcu; każdy zatrzymany pocisk dodaje `perBlocked` obrażeń do `maxBonus`. */
  burst: burstSchema
    .extend({ perBlocked: nonnegative, maxBonus: nonnegative })
    .optional(),
});

export const grabPowerSchema = z.object({
  ...common,
  kind: z.literal('grab'),
  aimConeDeg: angle,
  rangeM: positive,
  maxMassKg: positive,
  drainPerS: nonnegative,
  maxHoldS: positive,
  holdDistanceM: positive,
  throwSpeed: positive,
  minImpactSpeed: nonnegative,
  impactDamage: nonnegative,
  landingNormalY: positive.max(1),
  landingSpeedMps: positive,
  /** Fala w miejscu zderzenia rzuconego celu. */
  impactBurst: burstSchema.optional(),
});

export const fireballPowerSchema = z.object({
  ...common,
  kind: z.literal('fireball'),
  speed: positive,
  gravity: nonnegative,
  lifetimeS: positive,
  directDamage: nonnegative,
  radiusM: positive,
  damage: nonnegative,
  burnS: positive,
  /** Płonąca plama w miejscu wybuchu. */
  patch: z
    .object({ radiusM: positive, durationS: positive, dps: positive })
    .optional(),
  /** Żarzące się odłamki wyrzucone z wybuchu. */
  embers: z
    .object({ count, radiusM: positive, damage: nonnegative, speed: positive })
    .optional(),
});

export const timeRewindPowerSchema = z.object({
  ...common,
  kind: z.literal('timeRewind'),
  /** Jak daleko wstecz sięga ślad (s). */
  rewindS: positive,
  /** Część zdrowia utraconego w tym czasie, która wraca. */
  restoreFraction: positive.max(1),
  /** Górna granica oddanego zdrowia (HP). */
  maxRestore: positive,
  /** Fala w punkcie powrotu. */
  arrival: burstSchema,
  /** Echo zostawione w punkcie odejścia. */
  departure: burstSchema.optional(),
  /** Rażenie wrogów przeciętych śladem. */
  trail: z.object({ damage: positive, widthM: positive }).optional(),
});

export const healPowerSchema = z.object({
  ...common,
  kind: z.literal('heal'),
  instant: positive,
  overTime: positive,
  durationS: positive,
  /** Odnowienie biegnie tylko przez tyle sekund od ostatnich obrażeń zadanych lub otrzymanych. */
  combatWindowS: positive,
  /** Zdejmuje negatywne statusy gracza. */
  cleanse: z.boolean().optional(),
  allies: z.object({ radiusM: positive, fraction: positive.max(1) }).optional(),
  pulse: burstSchema.extend({ intervalS: positive }).optional(),
});

export const quantumAlliesPowerSchema = z.object({
  ...common,
  kind: z.literal('quantumAllies'),
  durationS: positive,
  count,
  markRangeM: positive,
  markConeDeg: angle,
  speedMps: positive,
  damage: nonnegative,
  knockback: nonnegative,
  /** Przerwa między szarżami jednego pomocnika (s). */
  recoverS: positive,
  /** Pomocnicy rozpadają się w fali. */
  finale: burstSchema.optional(),
});

export const stunPowerSchema = z.object({
  ...common,
  kind: z.literal('stun'),
  rangeM: positive,
  coneDeg: angle,
  damage: nonnegative,
  stunS: positive,
  /** Zachwianie bossa (s). */
  bossStunS: positive,
  exposedS: positive.optional(),
  /** Po ogłuszeniu cel wyładowuje się na sąsiadów. */
  aftershock: burstSchema.optional(),
});

export const spectralArmorPowerSchema = z.object({
  ...timed,
  kind: z.literal('spectralArmor'),
  /** Część obrażeń pochłaniana przez pancerz (0–1). */
  reduction: positive.max(1),
  /** Obrażenia oddawane atakującym wręcz. */
  thorns: positive.optional(),
  /** Śmiertelny cios zostawia 1 zdrowia i rozbija pancerz. */
  lastStand: burstSchema.optional(),
});

export const spectralDaggersPowerSchema = z.object({
  ...common,
  kind: z.literal('spectralDaggers'),
  count,
  fanDeg: angle,
  speed: positive,
  rangeM: positive,
  damage: nonnegative,
  /** Ilu wrogów przebija jeden sztylet (1 = zatrzymuje się na pierwszym). */
  pierce: count,
  bleed: z.object({ durationS: positive, stacks: count }),
  /** Sztylety wracają do dłoni po tylu sekundach. */
  returnAfterS: positive.optional(),
});

export const spectralWolfPowerSchema = z.object({
  ...timed,
  kind: z.literal('spectralWolf'),
  count,
  speedMps: positive,
  /** Wilk szuka celu w tym promieniu od gracza. */
  seekRangeM: positive,
  leapRangeM: positive,
  leapS: positive,
  leapCooldownS: positive,
  damage: nonnegative,
  knockback: nonnegative,
  bleed: z.object({ durationS: positive, stacks: count }).optional(),
  /** Fala przy lądowaniu skoku. */
  shock: burstSchema.optional(),
});

export const gravityWellPowerSchema = z.object({
  ...timed,
  kind: z.literal('gravityWell'),
  rangeM: positive,
  radiusM: positive,
  pull: positive,
  tickHz: positive,
  crushDps: nonnegative,
  /** Zapaść na końcu. */
  collapse: burstSchema.optional(),
  /** Pochłania wrogie pociski; każdy dodaje tyle obrażeń zapaści. */
  swallowDamage: positive.optional(),
});

export const phaseStepPowerSchema = z.object({
  ...common,
  kind: z.literal('phaseStep'),
  distanceM: positive,
  arrival: burstSchema,
  /** Odbicie zostawione w punkcie startu wybucha po `delayS`. */
  echo: burstSchema.extend({ delayS: positive }).optional(),
  /** Drugi skok za darmo w tym oknie (s). */
  secondStepS: positive.optional(),
});

export const soulBindPowerSchema = z.object({
  ...timed,
  kind: z.literal('soulBind'),
  rangeM: positive,
  coneDeg: angle,
  linkRangeM: positive,
  maxTargets: count.min(2),
  /** Część obrażeń jednego celu, którą dostaje każdy z pozostałych. */
  share: positive.max(1),
  slowS: positive.optional(),
  /** Śmierć powiązanego razi pozostałych. */
  deathDamage: positive.optional(),
});

export const powerSchema = z.discriminatedUnion('kind', [
  conePowerSchema,
  chainPowerSchema,
  focusPowerSchema,
  barrierPowerSchema,
  grabPowerSchema,
  fireballPowerSchema,
  timeRewindPowerSchema,
  healPowerSchema,
  quantumAlliesPowerSchema,
  stunPowerSchema,
  spectralArmorPowerSchema,
  spectralDaggersPowerSchema,
  spectralWolfPowerSchema,
  gravityWellPowerSchema,
  phaseStepPowerSchema,
  soulBindPowerSchema,
]);

type NoKnockback = { readonly knockback?: undefined };
export type ChainPowerDefinition = z.infer<typeof chainPowerSchema> &
  NoKnockback;
export type FocusPowerDefinition = z.infer<typeof focusPowerSchema> &
  NoKnockback;
export type BarrierPowerDefinition = z.infer<typeof barrierPowerSchema> &
  NoKnockback;
export type GrabPowerDefinition = z.infer<typeof grabPowerSchema> & NoKnockback;
export type FireballPowerDefinition = z.infer<typeof fireballPowerSchema> &
  NoKnockback;
export type TimeRewindPowerDefinition = z.infer<typeof timeRewindPowerSchema> &
  NoKnockback;
export type HealPowerDefinition = z.infer<typeof healPowerSchema> & NoKnockback;
export type QuantumAlliesPowerDefinition = z.infer<
  typeof quantumAlliesPowerSchema
>;
export type StunPowerDefinition = z.infer<typeof stunPowerSchema> & NoKnockback;
export type SpectralArmorPowerDefinition = z.infer<
  typeof spectralArmorPowerSchema
> &
  NoKnockback;
export type SpectralDaggersPowerDefinition = z.infer<
  typeof spectralDaggersPowerSchema
> &
  NoKnockback;
export type SpectralWolfPowerDefinition = z.infer<
  typeof spectralWolfPowerSchema
>;
export type GravityWellPowerDefinition = z.infer<
  typeof gravityWellPowerSchema
> &
  NoKnockback;
export type PhaseStepPowerDefinition = z.infer<typeof phaseStepPowerSchema> &
  NoKnockback;
export type SoulBindPowerDefinition = z.infer<typeof soulBindPowerSchema> &
  NoKnockback;

export type PowerDefinition =
  | ConePowerDefinition
  | ChainPowerDefinition
  | FocusPowerDefinition
  | BarrierPowerDefinition
  | GrabPowerDefinition
  | FireballPowerDefinition
  | TimeRewindPowerDefinition
  | HealPowerDefinition
  | QuantumAlliesPowerDefinition
  | StunPowerDefinition
  | SpectralArmorPowerDefinition
  | SpectralDaggersPowerDefinition
  | SpectralWolfPowerDefinition
  | GravityWellPowerDefinition
  | PhaseStepPowerDefinition
  | SoulBindPowerDefinition;
