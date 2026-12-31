import type { GearItem } from './metaTypes';
import type { PowerLevels } from '../combat/powers/powerSchema';
import type { ModeId } from '../world/modeSchema';
import type { Rng } from './rng';
import type { Loadout } from '../progression/loadout';
import type { PerkCounters } from '../progression/perks';
import type { RoomDefinition } from '../world/roomSchema';
import type { SectorDefinition } from '../world/sectorSchema';
import type { WavesDefinition } from '../world/waves';

export const NODE_TYPES = [
  'combat',
  'elite',
  'shop',
  'rest',
  'event',
  'boss',
] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export interface MapNode {
  id: string;
  layer: number;
  index: number;
  type: NodeType;
  next: string[];
  fixed?: { roomId: string; objectives: string[]; final?: boolean };
}

export interface SectorMap {
  sectorId: string;
  layers: MapNode[][];
}

export const RARITIES = ['common', 'rare', 'epic'] as const;
export type Rarity = (typeof RARITIES)[number];

export type RunOutcome = 'victory' | 'death';

export interface RunDamageStats {
  melee: number;
  power: number;
  gun: number;
  other: number;
}

export interface RunState {
  /** Rozstrzygnięte zdarzenia i aktywne skutki, bez powtórzeń. */
  events?: string[];
  boons?: string[];
  nextFight?: { budgetMult: number; creditsMult: number; rarityUp: boolean };
  modeId?: ModeId;
  missionId?: string;
  objectives?: Record<string, 'pending' | 'active' | 'done'>;
  objectiveProgress?: Record<string, number>;
  seed: string;
  sectorId: string;
  loadoutId: string;
  /** Pełna kopia ekwipunku z chwili startu runu (ADR 0007 pkt 6). */
  loadout: Loadout;
  /** Id talentów zamrożone na start runu. */
  talents: string[];
  gear?: GearItem[];
  /** Poziomy spelli zamrożone na start runu; brak = wszystkie 1. */
  powerLevels?: PowerLevels;
  /** Poziom zagrożenia zamrożony na start runu (0 = F3). */
  threatLevel: number;
  /** Kolejka map z poprzednich runów zamrożona na start (losowanie ma dać to samo po wczytaniu); brak = bez kolejki. */
  recentRooms?: string[];
  /** Mapy bossów pokonanych przed tym runem, zamrożone na start; finał losuje spoza nich. */
  defeatedBosses?: string[];
  startedAtMs: number;
  /** Czas symulacji w sekundach (nie zegar ściany). */
  elapsedS: number;
  map: SectorMap;
  currentNodeId: string | null;
  visited: string[];
  hp: number;
  /** Ciepło broni nie jest przenoszone między pokojami (broń startuje zimna). */
  energy: number;
  /** Udane aktywacje od ostatniego Echa; zapisywany jest tylko częściowy ładunek. */
  echoCharge?: number;
  /** Liczniki perków (Kataklizm, Awatar, Arsenał Iskry); brak = zera. */
  perkCounters?: PerkCounters;
  credits: number;
  /** Id posiadanych implantów, bez duplikatów. */
  implants: string[];
  implantDice?: number;
  implantOffer?: { nodeId: string; options: string[]; seen: string[] };
  stats: {
    kills: number;
    headshotKills?: number;
    damage: RunDamageStats;
  };
  /** Przyrosty osiągnięć z pokoi tego runu (zapis i `continue=1`); brak pola = nic nie zebrano. */
  achievementProgress?: RunAchievementProgress;
}

/** Przyrosty liczników i spełnione flagi osiągnięć z jednego runu (S4b-01). */
export interface RunAchievementProgress {
  /** Spotkania i zabójstwa do bestiariusza z tego runu (zbiera je ten sam tracker). */
  bestiary?: Record<string, number>;
  counters: Record<string, number>;
  /** Id osiągnięć-flag spełnionych w runie. */
  flags: string[];
}

export interface RunSummary {
  allies?: { id: string; kills: number }[];
  modeId?: ModeId;
  missionId?: string;
  missionCompleted?: boolean;
  outcome: RunOutcome;
  seed: string;
  loadoutId: string;
  elapsedS: number;
  kills: number;
  headshotKills?: number;
  roomsCleared: number;
  /** Ukończone pokoje typu elite. */
  elitesCleared: number;
  /** NOX doliczane do nagrody bez mnożnika zagrożenia (fale trybu swobodnego). */
  bonusData?: number;
  threatLevel: number;
  layerReached: number;
  implants: string[];
  damage: RunDamageStats;
  /** Dane osiągnięć zebrane w runie; brak pola = nic nie naliczamy (stare zapisy). */
  achievements?: RunAchievementProgress;
}

/** Planowanie fal pokoju na podstawie budżetu zagrożenia sektora (ADR 0005 pkt 3). */
export interface RoomPlanner {
  planWaves(
    room: RoomDefinition,
    sector: SectorDefinition,
    node: MapNode,
    rng: Rng,
    /** F4-05: Poziom zagrożenia z RunState (mnożnik budżetu); domyślnie 0 = F3. */
    threatLevel?: number,
    forcedTrait?: string,
  ): WavesDefinition;
}
