import type { PowerLevels } from '../combat/powers/powerSchema';
import type { RunOutcome } from './runTypes';
import type {
  TalentEffects,
  TalentNode,
  TalentTree,
} from '../progression/talentSchema';

/** Zakładki talentów w kolejności na ekranie. */
export const TREE_IDS = ['resonance', 'gunner', 'blade'] as const;
export type TreeId = (typeof TREE_IDS)[number];

export const HUB_STATION_IDS = [
  'talents',
  'workshop',
  'missions',
  'arena',
  'trophies',
  'equipment',
  'upgrades',
  'mentor',
] as const;
export type HubStationId = (typeof HUB_STATION_IDS)[number];

/** Ekwipunek złożony w warsztacie (ADR 0007 pkt 6); do pełnego `Loadout` dochodzi `id: 'custom'` i puste `tags`. */
export interface LoadoutChoice {
  cores?: { blade?: string; power?: string };
  blade: string;
  weapons: string[];
  powers: string[];
  modules: Record<string, string[]>;
  skins: Record<string, string>;
  bladeSkin?: string;
  weaponNeon?: string;
}

/** Starsi nadawcy wyboru wyposażenia mogą pominąć mapę skinów. */
export type LoadoutChoiceInput = Omit<LoadoutChoice, 'skins'> &
  Partial<Pick<LoadoutChoice, 'skins'>>;

export interface RunRewards {
  xp: number;
  /** NOX. */
  data: number;
}

export interface MetaRunRecord {
  /** `${seed}:${startedAtMs}`. */
  runId: string;
  outcome: RunOutcome;
  elapsedS: number;
  layerReached: number;
  threatLevel: number;
  rewards: RunRewards;
  /** Id naszywek zdobytych w tym runie (podsumowanie po odświeżeniu). */
  achievements?: string[];
}

export interface AllyProgress {
  xp: number;
  gear: string | null;
  outfit?: string;
}

export const GEAR_SLOTS = ['core', 'weave', 'servo', 'lens'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export type GearRarity = 1 | 2 | 3 | 4 | 5;
export interface GearAffix {
  id: string;
  roll: number;
}
export interface GearItem {
  uid: string;
  defId: string;
  rarity: GearRarity;
  affixes: GearAffix[];
  locked: boolean;
}
export interface GearState {
  items: GearItem[];
  equipped: Partial<Record<GearSlot, string>>;
  nextId: number;
  pity: number;
}
export type GearRoll = Omit<GearItem, 'uid' | 'locked'>;

/**
 * Karta nagrody po runie. Unia dyskryminowana po `kind`; nowy rodzaj (np. fragment legendy)
 * to nowy wariant, gałąź w `rollRunRewardCards`, `claimRewardCard` i komponent karty w UI.
 */
export type RewardCard =
  | { id: string; kind: 'gear'; item: GearRoll; salvageNox?: number }
  | { id: string; kind: 'weapon'; weaponId: string }
  | { id: string; kind: 'module'; moduleId: string; fits: string[] }
  | { id: string; kind: 'xp'; amount: number }
  | { id: string; kind: 'data'; amount: number }
  | { id: string; kind: 'legendFragment'; legendId: string; index: number };
export type RewardCardKind = RewardCard['kind'];

export interface PendingRewardChoice {
  runId: string;
  cards: RewardCard[];
  /** Stopień jakości kart 1–4: rośnie z etapem runu, zagrożeniem i elitami. */
  stage?: number;
  /** Który to wybór z ilu (trudny run daje dwa); brak = jedyny. */
  round?: number;
  rounds?: number;
  /** Karty kolejnych wyborów tego runu. */
  next?: RewardCard[][];
}

export interface MetaState {
  drone?: import('../allies/drone/droneSchema').DroneSelection | null;
  speedrun: Record<
    string,
    {
      bestS: number;
      medal: 'gold' | 'silver' | 'bronze' | null;
      history: { s: number; date: string }[];
    }
  >;
  /** Rekordy rewanży na stopień; brak pola = tryb nierozegrany. */
  rematch?: Record<'1' | '2' | '3', { bestS: number | null; bosses: number }>;
  /** Warunki walki, z którymi ukończono rewanże (id mutatorów). */
  rematchConditions?: string[];
  weekly: { lastClaimedWeek: string | null };
  allies: Record<string, AllyProgress>;
  /** W starszych stanach pole jest pominięte. */
  savedBuilds?: { id: number; name: string; loadout: LoadoutChoice }[];
  sideMissions?: { accepted: string[]; completed: string[] };
  /** Drobne sprawy kryjówki: zamknięte kroki każdej zaczętej; brak pola = nic nie zaczęte. */
  hubFavors?: Record<string, number>;
  /** Rekordy zabawek kryjówki, np. `knives`; brak pola = nic nie zagrane. */
  hubRecords?: Record<string, number>;
  /** Bestiariusz: liczba zabójstw według wroga; 0 = tylko spotkany. */
  bestiary?: Record<string, number>;
  /** Kolejka ostatnio granych map runów, najnowsza na końcu (`src/world/roomChain.ts`); brak = pusta. */
  recentRooms?: string[];
  /** Mapy bossów, na których gracz wygrał run (`boss1`–`boss6`); brak = żadna. */
  defeatedBosses?: string[];
  /** Rozbudowa kryjówki (`src/progression/hideout.ts`); brak pola = nic nie kupiono. */
  hideout?: import('../progression/hideout').HideoutState;
  campaign: {
    completed: string[];
    pendingDebrief: string | null;
    /** Wypłacone premie za cele dodatkowe (`<misja>:<premia>`); brak pola = żadna. */
    paidBonuses?: string[];
  };
  /** Łączne doświadczenie; poziom wynika z krzywej w danych. */
  xp: number;
  /** NOX — jedyna trwała waluta (id `data` ze starszych wersji). */
  data: number;
  /** Kupione perki. */
  talents: string[];
  /** `weapon:<id>` | `power:<id>` | `blade:<id>` | `slot:<id>` | `module:<id>` | `core:<id>`. */
  unlocks: string[];
  /** Poziomy spelli; brak wpisu posiadanej mocy = poziom 1. */
  powerLevels?: PowerLevels;
  /** Nagroda po runie (wybór 1 z 3 kart) czekająca na odebranie; brak pola = nic nie czeka. */
  pendingRewardChoice?: PendingRewardChoice | null;
  /** Klaser legend: indeksy (0–15) zebranych fragmentów każdej legendy; brak pola = nic nie zebrano. */
  legendFragments?: Record<string, number[]>;
  /** Wybory nagrody odebrane od ostatniego fragmentu legendy (litość: gwarantowany fragment). */
  legendPity?: number;
  gear?: GearState;
  /** Ekwipunek wybrany w warsztacie. */
  loadout: LoadoutChoice;
  threat: { max: number; selected: number };
  stats: {
    runs: number;
    victories: number;
    deaths: number;
    kills: number;
    bestVictoryS: number | null;
  };
  /** Najnowsze pierwsze, najwyżej 10. */
  lastRuns: MetaRunRecord[];
  /** Idempotencja nagród, najwyżej 20. */
  appliedRunIds: string[];
  /** Naszywki Iskry: zdobyte id i liczniki łączne (ADR 0007, S4b-01). */
  achievements: AchievementsState;
}

export interface AchievementsState {
  unlocked: string[];
  counters: Record<string, number>;
}

export const MAX_LAST_RUNS = 10;
export const MAX_APPLIED_RUN_IDS = 20;

/** Łatka definicji broni, mocy lub ostrza (ADR 0007 pkt 5). */
export interface DefinitionPatch {
  target: `weapon:${string}` | `power:${string}` | `blade:${string}`;
  op: 'set' | 'add' | 'mul' | 'append';
  /** Ścieżka w definicji, np. 'jumps', 'combo.2.knockback', 'statuses'. */
  path: string;
  /** Liczba dla add/mul; dowolna wartość JSON dla set. */
  value: unknown;
}

export type { TalentEffects, TalentNode, TalentTree };
