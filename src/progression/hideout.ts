import { z } from 'zod';
import upgradeData from '../data/hub/upgrades.json';

/** Poziom kryjówki: 1 na starcie, 10 po wykupieniu wszystkiego. */
export const HIDEOUT_MAX_LEVEL = 10;
const MS_PER_H = 3_600_000;

const count = z.number().int().nonnegative();
const tierSchema = z
  .object({
    /** Wymagany poziom kryjówki. */
    level: z.number().int().min(1).max(HIDEOUT_MAX_LEVEL),
    cost: count.positive(),
    /** Dochód dodany przez ten stopień (NOX na godzinę gry). */
    income: z.number().positive(),
  })
  .strict();
const facilitySchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]+$/),
    accent: z.enum(['amber', 'green', 'violet', 'blue', 'white']),
    tiers: z.array(tierSchema).min(1),
  })
  .strict();
export type HideoutFacility = z.infer<typeof facilitySchema>;

export const hideoutUpgradesSchema = z
  .object({
    income: z
      .object({
        /** Mnożnik dochodu, gdy gra jest wyłączona. */
        awayRate: z.number().min(0).max(1),
        awayCapH: z.number().positive(),
        /** Premia do całego dochodu za każdy poziom ponad 1. */
        levelBonus: z.number().nonnegative(),
      })
      .strict(),
    clock: z
      .object({ tickS: z.number().positive(), playGapS: z.number().positive() })
      .strict(),
    facilities: z.array(facilitySchema).min(1),
  })
  .strict()
  .superRefine(({ facilities }, ctx) => {
    const issue = (message: string): void =>
      ctx.addIssue({ code: 'custom', path: ['facilities'], message });
    if (new Set(facilities.map(({ id }) => id)).size !== facilities.length)
      issue('Placówki muszą mieć różne id.');
    const total = facilities.reduce((sum, { tiers }) => sum + tiers.length, 0);
    if (levelFor(total) !== HIDEOUT_MAX_LEVEL)
      issue(`Komplet ${total} zakupów musi dawać poziom ${HIDEOUT_MAX_LEVEL}.`);
    // Progi poziomów nie mogą zablokować gracza: zawsze jest co kupić.
    const next = facilities.map(() => 0);
    for (let bought = 0; bought < total; bought++) {
      const level = levelFor(bought);
      const open = facilities.findIndex(
        ({ tiers }, i) => (tiers[next[i]!]?.level ?? Infinity) <= level,
      );
      if (open < 0)
        return issue(`Po ${bought} zakupach nie ma dostępnego ulepszenia.`);
      next[open]!++;
    }
  });

/** Pierwszy zakup daje od razu poziom 2, potem co drugi kolejny. */
function levelFor(bought: number): number {
  return Math.min(HIDEOUT_MAX_LEVEL, 1 + Math.ceil(bought / 2));
}

export const hideoutUpgrades = hideoutUpgradesSchema.parse(upgradeData);
export type HideoutUpgrades = typeof hideoutUpgrades;

/** Stan w `MetaState.hideout`; brak pola = nic nie kupiono. */
export interface HideoutState {
  /** Kupione stopnie placówek (id → liczba). */
  tiers: Record<string, number>;
  /** Ułamek NOX niewypłacony przy ostatnim rozliczeniu. */
  carry: number;
  /** Suma dochodu od początku gry. */
  earned: number;
}
export const hideoutStateSchema: z.ZodType<HideoutState> = z.object({
  tiers: z.record(z.string().min(1), count),
  carry: z.number().min(0).max(1),
  earned: count,
});

type Tiers = Readonly<Record<string, number>>;
const NONE: Tiers = {};

export const hideoutTier = (
  state: HideoutState | undefined,
  facility: HideoutFacility,
): number => Math.min(state?.tiers[facility.id] ?? 0, facility.tiers.length);

export function hideoutLevel(
  state: HideoutState | undefined,
  rules: HideoutUpgrades = hideoutUpgrades,
): number {
  return levelFor(
    rules.facilities.reduce((sum, f) => sum + hideoutTier(state, f), 0),
  );
}

/** Dochód placówki przy danej liczbie stopni, bez premii za poziom (NOX/h gry). */
export const facilityIncome = (
  facility: HideoutFacility,
  tier: number,
): number =>
  facility.tiers.slice(0, tier).reduce((sum, { income }) => sum + income, 0);

export interface HideoutIncome {
  /** NOX na godzinę gry (1×), z premią za poziom. */
  play: number;
  /** NOX na godzinę po wyjściu z gry. */
  away: number;
  byFacility: Record<string, number>;
}

export function hideoutIncome(
  state: HideoutState | undefined,
  rules: HideoutUpgrades = hideoutUpgrades,
): HideoutIncome {
  const bonus = 1 + rules.income.levelBonus * (hideoutLevel(state, rules) - 1);
  const byFacility: Record<string, number> = {};
  let play = 0;
  for (const facility of rules.facilities) {
    const income =
      facilityIncome(facility, hideoutTier(state, facility)) * bonus;
    if (income > 0) byFacility[facility.id] = income;
    play += income;
  }
  return { play, away: play * rules.income.awayRate, byFacility };
}

export type HideoutLock = 'max' | 'level' | 'cost' | null;

/** Następny stopień placówki i powód, dla którego nie można go teraz kupić. */
export function hideoutOffer(
  state: HideoutState | undefined,
  facility: HideoutFacility,
  data: number,
  rules: HideoutUpgrades = hideoutUpgrades,
): {
  tier: number;
  next: HideoutFacility['tiers'][number] | null;
  lock: HideoutLock;
} {
  const tier = hideoutTier(state, facility);
  const next = facility.tiers[tier] ?? null;
  const lock = !next
    ? 'max'
    : hideoutLevel(state, rules) < next.level
      ? 'level'
      : data < next.cost
        ? 'cost'
        : null;
  return { tier, next, lock };
}

/** Rozliczony dochód; `byFacility` sumuje się do `total`. */
export interface HideoutPayout {
  total: number;
  play: number;
  away: number;
  playMs: number;
  awayMs: number;
  byFacility: Record<string, number>;
}

/** Dzieli całkowitą kwotę proporcjonalnie do wag (metoda największych reszt). */
function share(total: number, weights: Tiers): Record<string, number> {
  const entries = Object.entries(weights);
  const sum = entries.reduce((all, [, w]) => all + w, 0);
  if (!(sum > 0)) return {};
  const parts = entries.map(([id, w]) => {
    const exact = (total * w) / sum;
    return { id, whole: Math.floor(exact), rest: exact - Math.floor(exact) };
  });
  let left = total - parts.reduce((all, { whole }) => all + whole, 0);
  for (const part of [...parts].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    part.whole++;
    left--;
  }
  return Object.fromEntries(parts.map(({ id, whole }) => [id, whole]));
}

/** Zmienia `state` (reszta i suma) i zwraca kwotę do dopisania. */
export function settleHideout(
  state: HideoutState,
  time: { playMs: number; awayMs: number },
  rules: HideoutUpgrades = hideoutUpgrades,
): HideoutPayout {
  const rate = hideoutIncome(state, rules);
  const playMs = Math.max(0, time.playMs);
  const awayMs = Math.min(
    Math.max(0, time.awayMs),
    rules.income.awayCapH * MS_PER_H,
  );
  const awayExact = (rate.away * awayMs) / MS_PER_H;
  const exact = state.carry + awayExact + (rate.play * playMs) / MS_PER_H;
  // Tolerancja domyka sumy typu 0,1 + 0,9, które w liczbach binarnych dają 0,999…
  const total = Math.floor(exact + 1e-9);
  const away = Math.min(total, Math.round(awayExact));
  state.carry = Math.min(1, Math.max(0, exact - total));
  state.earned += total;
  return {
    total,
    play: total - away,
    away,
    playMs,
    awayMs,
    byFacility: share(total, rate.play > 0 ? rate.byFacility : NONE),
  };
}
