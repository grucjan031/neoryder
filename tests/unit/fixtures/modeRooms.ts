import { loadRoom } from '../../../src/world/roomSchema';
import corridorData from './combatCorridor.json';
import ringData from './combatRing.json';

/** Małe układy trybów (Szturm: korytarz, Kradzież rdzenia i Przejęcie: rotunda), których nie ma już w grze. */
export const combatCorridor = loadRoom(corridorData);
export const combatRing = loadRoom(ringData);
