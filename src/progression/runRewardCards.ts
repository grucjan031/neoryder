import { gearDefinitions, rollGear } from './gear';
import type { GearRoll, GearRarity } from '../core/metaTypes';
import { z } from 'zod';
import type { Rng } from '../core/rng';
import type { RewardCard, RewardCardKind } from '../core/metaTypes';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';
import { moduleDefinitions, moduleFitsWeapon } from './moduleSchema';
import {
  LEGEND_FRAGMENTS,
  availableLegends,
  legendaryDefinitions,
} from './legendarySchema';
import runRewardsData from '../data/meta/runRewards.json';

const amount = z.number().int().min(0);
const weight = z.number().finite().min(0);

/** Dane losowania nagrody po runie (`src/data/meta/runRewards.json`). */
export const runRewardsConfigSchema = z
  .object({
    cardCount: z.number().int().min(1).max(6),
    /** Wagi rodzajów kart z puli; rodzaj bez kandydatów jest pomijany. */
    weights: z.object({ weapon: weight, module: weight }).strict(),
    /** Zapas (XP albo NOX) w kolejności użycia, gdy pula broni i dodatków jest za mała. */
    stock: z
      .array(z.object({ kind: z.enum(['xp', 'data']), amount }).strict())
      .min(1),
    /** Mnożnik kwot zapasu po śmierci. */
    deathStockMult: z.number().finite().min(0).max(1),
    /** Część zwykłej nagrody (XP i NOX) za powtórkę ukończonej misji fabularnej. */
    missionRepeatMult: z.number().finite().min(0).max(1),
    /** Szansa, że jedna z kart wyboru zamieni się w fragment legendy (Klaser). */
    legendChance: z.number().finite().min(0).max(1),
    /** Litość: po tylu odebranych wyborach bez fragmentu następny go zawiera na pewno. */
    legendPityRuns: z.number().int().min(1),
    gearChance: weight.max(1),
    gearPityRuns: amount.min(1),
    gearWeights: z
      .array(
        z.object({
          minMult: weight,
          victory: z
            .array(weight)
            .length(4)
            .refine((a) => a.some(Boolean)),
          death: z
            .array(weight)
            .length(3)
            .refine((a) => a.some(Boolean)),
        }),
      )
      .min(1),
    /** Skalowanie jakości dropów wg głębokości runu, pokonanych elit i poziomu zagrożenia. */
    scaling: z
      .object({
        earlyDeathMaxRooms: amount,
        earlyDeathData: amount,
        earlyDeathZeroKillData: amount,
        weaponMinRooms: amount,
        legendMinRooms: amount,
        shallowDeathMaxRooms: amount,
        shallowDeathMaxGearRarity: z.number().int().min(1).max(3),
        deathDepthRooms: z.number().int().min(1),
        deathMinStockMult: z.number().finite().min(0).max(1),
        deathMaxStockMult: z.number().finite().min(0).max(1.5),
        eliteStockBonus: weight,
        eliteQualityBonus: weight,
        legendEliteBonus: z.number().finite().min(0).max(1),
        legendMaxChance: z.number().finite().min(0).max(1),
        shallowGearChanceScale: z.number().finite().min(0).max(1),
        deepGearChanceBonus: z.number().finite().min(0).max(1),
        eliteGearChanceBonus: z.number().finite().min(0).max(1),
      })
      .strict(),
  })
  .strict();
export type RunRewardsConfig = z.infer<typeof runRewardsConfigSchema>;

export const runRewardsConfig: RunRewardsConfig =
  runRewardsConfigSchema.parse(runRewardsData);

/** Stan potrzebny do losowania: posiadane odblokowania, wynik, głębokość runu i pokonane elity. */
export interface RewardRollState {
  unlocks: readonly string[];
  outcome: 'victory' | 'death';
  /** `rewardMult` poziomu zagrożenia runu (jak w `computeRunRewards`). */
  rewardMult: number;
  /** Ukończone pokoje w runie (0 przy porażce = zgon na 1. warstwie, bez kart dropu). */
  roomsCleared?: number;
  /** Pokonane pokoje elitarne w runie (podbijają rzadkość sprzętu, zapas i szansę na fragment legendy). */
  elitesCleared?: number;
  /** Najwyższy poziom postaci: karty doświadczenia nic by nie dały, więc nie wchodzą do wyboru. */
  maxLevel?: boolean;
  /**
   * Stan Klasera: zebrane fragmenty i licznik litości. Brak pola = bez fragmentów w losowaniu.
   * `force` (debug) wymusza kartę fragmentu.
   */
  gear?: { pity: number };
  legend?: {
    fragments: Readonly<Record<string, readonly number[]>>;
    pity: number;
    force?: boolean;
  };
}

/** Czy próba skończyła się porażką przed wyczyszczeniem choć jednego pokoju (1. warstwa). */
export function isEarlyDeathRun(
  state: Pick<RewardRollState, 'outcome' | 'roomsCleared'>,
  config: RunRewardsConfig = runRewardsConfig,
): boolean {
  return (
    state.outcome === 'death' &&
    state.roomsCleared !== undefined &&
    state.roomsCleared <= config.scaling.earlyDeathMaxRooms
  );
}

/** Postęp głębokości runu w [0, 1] (0 = 1 wyczyszczony pokój, 1 = boss / zwycięstwo). */
function runDepthProgress(
  state: Pick<RewardRollState, 'outcome' | 'roomsCleared'>,
  config: RunRewardsConfig,
): number {
  if (state.outcome === 'victory' || state.roomsCleared === undefined) return 1;
  const span = Math.max(config.scaling.deathDepthRooms - 1, 1);
  return Math.min(1, Math.max(0, (state.roomsCleared - 1) / span));
}

/** Brakujące fragmenty legend dostępnych w losowaniu (posortowane po id legendy i indeksie). */
export function missingLegendFragments(
  fragments: Readonly<Record<string, readonly number[]>>,
): { legendId: string; index: number }[] {
  const missing: { legendId: string; index: number }[] = [];
  for (const legend of availableLegends().sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    const owned = new Set(fragments[legend.id] ?? []);
    for (let index = 0; index < LEGEND_FRAGMENTS; index += 1)
      if (!owned.has(index)) missing.push({ legendId: legend.id, index });
  }
  return missing;
}

/** Kolejność ważności kart w wyborze (rosnąco). */
const KIND_RANK: Record<RewardCardKind, number> = {
  legendFragment: -1,
  gear: 1,
  weapon: 0,
  module: 1,
  xp: 2,
  data: 2,
};

/** Bronie `source: "drop"`, których gracz nie ma (posortowane po id). */
export function dropWeaponPool(unlocks: readonly string[]): string[] {
  return [...weaponDefinitions.values()]
    .filter(
      (weapon) =>
        weapon.source === 'drop' && !unlocks.includes(`weapon:${weapon.id}`),
    )
    .map((weapon) => weapon.id)
    .sort();
}

/** Posiadane bronie, które istnieją w danych. */
function ownedWeaponIds(unlocks: readonly string[]): string[] {
  return unlocks
    .filter((id) => id.startsWith('weapon:'))
    .map((id) => id.slice('weapon:'.length))
    .filter((id) => weaponDefinitions.has(id))
    .sort();
}

/** Nieodblokowane dodatki zgodne z co najmniej jedną posiadaną bronią (id → pasujące bronie). */
export function modulePool(unlocks: readonly string[]): Map<string, string[]> {
  const owned = ownedWeaponIds(unlocks);
  const pool = new Map<string, string[]>();
  for (const module of [...moduleDefinitions.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  )) {
    if (unlocks.includes(`module:${module.id}`)) continue;
    const fits = owned.filter((weaponId) => moduleFitsWeapon(module, weaponId));
    if (fits.length > 0) pool.set(module.id, fits);
  }
  return pool;
}

/**
 * Losuje karty wyboru po runie (czysta funkcja: ten sam stan i `rng` dają te same karty).
 * Każde miejsce losuje rodzaj z wag wśród rodzajów, które mają jeszcze kandydata (najwyżej jedna
 * broń na wybór); brakujące miejsca wypełnia zapas z konfiguracji. Wynik jest uporządkowany wg
 * ważności: broń, dodatek, zapas. Z dwóch kart zapasu tego samego rodzaju zostaje większa, więc
 * kart może być mniej niż `cardCount`.
 */
export function rollRunRewardCards(
  state: RewardRollState,
  rng: Rng,
  config: RunRewardsConfig = runRewardsConfig,
): RewardCard[] {
  // Porażka przed wyczyszczeniem choć jednego pokoju nie daje kart dropu (zostają tylko drobne NOX).
  if (isEarlyDeathRun(state, config)) return [];
  const s = config.scaling;
  const depth01 = runDepthProgress(state, config);
  const elites = Math.max(0, state.elitesCleared ?? 0);
  const allowWeapons =
    state.outcome === 'victory' ||
    state.roomsCleared === undefined ||
    state.roomsCleared >= s.weaponMinRooms;
  const weapons = allowWeapons ? dropWeaponPool(state.unlocks) : [];
  const modules = modulePool(state.unlocks);
  const moduleIds = [...modules.keys()];
  const cards: RewardCard[] = [];
  let weaponTaken = false;
  while (cards.length < config.cardCount) {
    const options: { kind: 'weapon' | 'module'; weight: number }[] = [];
    if (!weaponTaken && weapons.length > 0 && config.weights.weapon > 0)
      options.push({ kind: 'weapon', weight: config.weights.weapon });
    if (moduleIds.length > 0 && config.weights.module > 0)
      options.push({ kind: 'module', weight: config.weights.module });
    const total = options.reduce((sum, option) => sum + option.weight, 0);
    if (total <= 0) break;
    let roll = rng.next() * total;
    let kind = options[options.length - 1]!.kind;
    for (const option of options) {
      roll -= option.weight;
      if (roll < 0) {
        kind = option.kind;
        break;
      }
    }
    if (kind === 'weapon') {
      const [weaponId] = weapons.splice(rng.int(0, weapons.length - 1), 1);
      weaponTaken = true;
      cards.push({ id: `weapon:${weaponId!}`, kind, weaponId: weaponId! });
    } else {
      const [moduleId] = moduleIds.splice(rng.int(0, moduleIds.length - 1), 1);
      cards.push({
        id: `module:${moduleId!}`,
        kind,
        moduleId: moduleId!,
        fits: [...(modules.get(moduleId!) ?? [])],
      });
    }
  }
  const baseStockMult =
    state.roomsCleared === undefined
      ? state.outcome === 'death'
        ? config.deathStockMult
        : 1
      : state.outcome === 'victory'
        ? 1
        : s.deathMinStockMult +
          (s.deathMaxStockMult - s.deathMinStockMult) * depth01;
  const mult = baseStockMult + elites * s.eliteStockBonus;
  const stock = state.maxLevel
    ? config.stock.filter((entry) => entry.kind !== 'xp')
    : config.stock;
  for (
    let index = 0;
    cards.length < config.cardCount && index < stock.length;
    index += 1
  ) {
    const entry = stock[index]!;
    cards.push({
      id: `${entry.kind}:stock${index}`,
      kind: entry.kind,
      amount: Math.round(entry.amount * state.rewardMult * mult),
    });
  }
  rollLegendFragmentCard(state, rng, config, cards, depth01, elites);
  rollGearCard(state, rng.fork('gear'), config, cards, depth01, elites);
  return cards
    .filter((card) => !outbid(card, cards))
    .map((card, index) => ({ card, index }))
    .sort(
      (a, b) =>
        KIND_RANK[a.card.kind] - KIND_RANK[b.card.kind] || a.index - b.index,
    )
    .map(({ card }) => card);
}

/** Karta XP albo NOX, obok której leży większa tego samego rodzaju: nikt by jej nie wybrał. */
function outbid(card: RewardCard, cards: readonly RewardCard[]): boolean {
  return (
    (card.kind === 'xp' || card.kind === 'data') &&
    cards.some(
      (other) => other.kind === card.kind && other.amount > card.amount,
    )
  );
}

/**
 * Klaser: z szansą `legendChance` (albo na pewno po litości / z `force`) zamienia jedną kartę
 * w fragment losowej brakującej legendy. Osobny `Rng` (fork), więc reszta losowania się nie zmienia.
 */
function rollLegendFragmentCard(
  state: RewardRollState,
  rng: Rng,
  config: RunRewardsConfig,
  cards: RewardCard[],
  depth01: number,
  elites: number,
): void {
  const legend = state.legend;
  if (!legend || cards.length === 0) return;
  const s = config.scaling;
  const shallowBlock =
    state.outcome === 'death' &&
    state.roomsCleared !== undefined &&
    state.roomsCleared < s.legendMinRooms;
  if (shallowBlock && legend.force !== true) return;
  const missing = missingLegendFragments(legend.fragments);
  if (missing.length === 0) return;
  const legendRng = rng.fork('legendFragment');
  const forced = legend.force === true || legend.pity >= config.legendPityRuns;
  const baseChance =
    state.roomsCleared === undefined && elites === 0
      ? config.legendChance
      : Math.min(
          s.legendMaxChance,
          config.legendChance *
            (state.outcome === 'victory' ? 1 : 0.4 + 0.6 * depth01) *
            state.rewardMult +
            elites * s.legendEliteBonus,
        );
  const lucky = legendRng.chance(baseChance);
  if (!forced && !lucky) return;
  const pick = legendRng.pick(missing);
  const slot = legendRng.int(0, cards.length - 1);
  cards[slot] = {
    id: `legend:${pick.legendId}:${pick.index}`,
    kind: 'legendFragment',
    legendId: pick.legendId,
    index: pick.index,
  };
}

/** Skutek odebrania karty: lista nowych odblokowań i przyrost walut (stosuje `MetaManager`). */
export interface RewardCardGrant {
  gear?: GearRoll;
  unlock?: string;
  xp?: number;
  data?: number;
  fragment?: { legendId: string; index: number };
}

/** Co daje karta. Nowy rodzaj karty dopisuje tu gałąź (kompilator pilnuje kompletności). */
export function claimRewardCard(card: RewardCard): RewardCardGrant {
  switch (card.kind) {
    case 'gear':
      return { gear: card.item };
    case 'weapon':
      return { unlock: `weapon:${card.weaponId}` };
    case 'module':
      return { unlock: `module:${card.moduleId}` };
    case 'xp':
      return { xp: card.amount };
    case 'data':
      return { data: card.amount };
    case 'legendFragment':
      if (!legendaryDefinitions.has(card.legendId))
        throw new Error(`Nieznana legenda: ${card.legendId}`);
      return { fragment: { legendId: card.legendId, index: card.index } };
    default: {
      const unknown: never = card;
      throw new Error(`Nieznana karta nagrody: ${JSON.stringify(unknown)}`);
    }
  }
}

function rollGearCard(
  state: RewardRollState,
  rng: Rng,
  config: RunRewardsConfig,
  cards: RewardCard[],
  depth01: number,
  elites: number,
) {
  if (!state.gear) return;
  const s = config.scaling;
  const shallowDeath =
    state.outcome === 'death' &&
    state.roomsCleared !== undefined &&
    state.roomsCleared <= s.shallowDeathMaxRooms;
  const chance =
    config.gearChance <= 0
      ? 0
      : state.roomsCleared === undefined && elites === 0
        ? config.gearChance
        : shallowDeath
          ? Math.min(
              1,
              config.gearChance * s.shallowGearChanceScale +
                elites * s.eliteGearChanceBonus,
            )
          : Math.min(
              1,
              config.gearChance +
                depth01 * s.deepGearChanceBonus +
                elites * s.eliteGearChanceBonus,
            );
  if (state.gear.pity < config.gearPityRuns && !rng.chance(chance)) return;
  const slotsOf = (fits: (kind: RewardCardKind) => boolean) =>
    cards.flatMap((card, i) => (fits(card.kind) ? [i] : []));
  // Najpierw zapas XP: karta NOX zostaje w wyborze, więc ekwipunek nie spowalnia warsztatu.
  const stock = slotsOf((kind) => kind === 'xp');
  // Na najwyższym poziomie kart XP nie ma: przedmiot zajmuje puste miejsce po nich.
  const free = !!state.maxLevel && cards.length < config.cardCount;
  const slots = stock.length
    ? stock
    : slotsOf((kind) => kind !== 'legendFragment');
  if (!free && !slots.length) return;
  const rawQuality = state.rewardMult + elites * s.eliteQualityBonus;
  const effectiveMult =
    state.outcome === 'death' && state.roomsCleared !== undefined
      ? Math.max(1, 1 + (rawQuality - 1) * (0.4 + 0.6 * depth01))
      : rawQuality;
  const tier =
    config.gearWeights.filter((t) => effectiveMult >= t.minMult).at(-1) ??
    config.gearWeights[0]!;
  const rawWeights = tier[state.outcome];
  const weights = shallowDeath
    ? rawWeights.slice(0, s.shallowDeathMaxGearRarity)
    : rawWeights;
  let roll = rng.next() * weights.reduce((a, b) => a + b, 0);
  const index = weights.findIndex((w) => (roll -= w) < 0);
  const rarity = (index < 0 ? weights.length : index + 1) as GearRarity;
  const defId = rng.pick([...gearDefinitions.keys()]);
  cards[free ? cards.length : rng.pick(slots)] = {
    id: 'gear:' + defId,
    kind: 'gear',
    item: rollGear(defId, rarity, rng),
  };
}
