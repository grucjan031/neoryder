import kuroganeData from '../data/sectors/kurogane.json';
import bulwarData from '../data/sectors/bulwar.json';
import { Rng } from '../core/rng';
import { loadSector, type SectorDefinition } from './sectorSchema';

export const kuroganeSector = loadSector(kuroganeData);
export const bulwarSector = loadSector(bulwarData);

/**
 * Zestaw wrogów dla jednej mapy zwykłego runu (pule, budżet fal, gwarancja elity).
 * Losuje osobny strumień z seeda i węzła, więc wczytanie runu daje ten sam zestaw.
 */
export function pickEnemySector(
  seed: string | number,
  nodeId: string,
): SectorDefinition {
  return new Rng(seed)
    .fork(`enemy-sector:${nodeId}`)
    .pick([kuroganeSector, bulwarSector]);
}
