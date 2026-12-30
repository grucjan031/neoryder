import data from '../data/modes/conquest.json';
import assaultData from '../data/modes/assault.json';
import heistData from '../data/modes/heist.json';
import { assaultSchema, conquestModeSchema, heistSchema } from './modeSchema';

export const conquestMode = conquestModeSchema.parse(data);
export const conquestDefinition = conquestMode;

/** Szturm: `assaultMode` i `assaultDefinition` to dziś ten sam układ (`roomId`). */
export const assaultMode = assaultSchema.parse(assaultData);
export const assaultDefinition = assaultMode;
/** Kradzież rdzenia: `heistMode` i `heistDefinition` to dziś ten sam układ. */
export const heistMode = heistSchema.parse(heistData);
export const heistDefinition = heistMode;

/**
 * Tryby czekają na nowe mapy (`src/data/modes/locked.json`). Reguły i liczby zostają,
 * a `roomId` wskazuje mały układ z testów (`tests/unit/fixtures`), którego nie ma w grze.
 * Nowa mapa trybu: wpis w `arenas` i `validateMode` w teście danych.
 */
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
