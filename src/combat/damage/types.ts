import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';

export interface StatusApplication {
  id: string;
  durationS: number;
  /** Liczba stosów, domyślnie 1. */
  stacks?: number;
}

/** Opis pojedynczego trafienia. Liczby (obrażenia, odrzut) pochodzą z danych lub tuning.ts. */
export interface DamageInfo {
  tagMultipliers?: Readonly<Record<string, number>>;
  amount: number;
  source: EntityId | null;
  weaponId?: string;
  powerId?: string;
  /** '#melee' | '#gun' | '#power' | '#elektrycznosc' | '#heavy' | '#friendly_fire' | ... */
  tags: readonly string[];
  /** Punkt trafienia w świecie. */
  point?: Vec3;
  /** Kierunek ciosu (znormalizowany). */
  dir?: Vec3;
  /** Impuls odrzutu w N·s. */
  knockback?: number;
  headshot?: boolean;
  distanceM?: number;
  statuses?: readonly StatusApplication[];
}

export const FRIENDLY_FIRE_TAG = '#friendly_fire';

/** Obrażenia wyliczone z już zadanych — bez ponownego mnożnika outgoing. */
export const DERIVED_DAMAGE_TAG = '#derived';

/** Tag ciosu przebijającego blok (ciężki atak ostrzem, ciężkie ataki wrogów). */
export const PIERCE_BLOCK_TAG = '#heavy';

/** Źródło modyfikatora damageTaken nakładanego przez blok (ignorowane przy PIERCE_BLOCK_TAG). */
export const BLOCK_SOURCE = 'block';
