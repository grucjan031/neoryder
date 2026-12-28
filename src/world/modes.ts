import data from '../data/modes/conquest.json';
import assaultData from '../data/modes/assault.json';
import heistData from '../data/modes/heist.json';
import {
  assaultForArena,
  assaultSchema,
  conquestModeSchema,
  heistForArena,
  heistSchema,
  modeForArena,
  selectArena,
  validateMode,
} from './modeSchema';
import { roomDefinitions } from './rooms';
import type { RoomDefinition } from './roomSchema';
import { enemyDefinitions } from '../enemies/registry';

function arenaRoom(id: string, mode: string): RoomDefinition {
  const room = roomDefinitions.get(id);
  if (!room) throw new Error(`Brak areny ${mode}: ${id}`);
  return room;
}

export const conquestMode = conquestModeSchema.parse(data);
export const conquestDefinition = modeForArena(
  conquestMode,
  arenaRoom(selectArena(conquestMode), 'Przejęcia'),
);

/** Szturm: `assaultMode` z listą aren, `assaultDefinition` to dawny mały pokój (`roomId`). */
export const assaultMode = assaultSchema.parse(assaultData);
export const assaultDefinition = assaultMode;
/** Kradzież rdzenia: `heistMode` z listą aren, `heistDefinition` to dawny mały pokój. */
export const heistMode = heistSchema.parse(heistData);
export const heistDefinition = heistMode;

/**
 * Sprawdza tryby na wszystkich arenach: strefy na wolnej podłodze, trasy między nimi, pierścień
 * spawnów. Wczytuje przy tym każdą arenę i buduje jej nawigację (0,7 s), a wynik zależy tylko od
 * danych w paczce, więc gotowa gra tego nie powtarza: pilnują tego testy i `npm run dev`.
 */
function validateModes(): void {
  const enemies = [...enemyDefinitions.keys()];
  for (const id of conquestMode.arenas ?? [conquestMode.roomId!]) {
    const arena = arenaRoom(id, 'Przejęcia');
    validateMode(modeForArena(conquestMode, arena), arena, enemies);
  }
  validateMode(assaultMode, arenaRoom(assaultMode.roomId, 'Szturmu'), enemies);
  for (const id of assaultMode.arenas ?? []) {
    const arena = arenaRoom(id, 'Szturmu');
    validateMode(assaultForArena(assaultMode, arena), arena, enemies);
  }
  validateMode(
    heistMode,
    arenaRoom(heistMode.roomId, 'Kradzieży rdzenia'),
    enemies,
  );
  for (const id of heistMode.arenas ?? []) {
    const arena = arenaRoom(id, 'Kradzieży rdzenia');
    validateMode(heistForArena(heistMode, arena), arena, enemies);
  }
}
if (import.meta.env?.PROD !== true) validateModes();

export const modeDefinitions = {
  conquest: conquestDefinition,
  assault: assaultDefinition,
  heist: heistDefinition,
};
/** Definicje z listami aren (do `selectArena`) dla każdego trybu. */
export const modeSources = {
  conquest: conquestMode,
  assault: assaultMode,
  heist: heistMode,
};
