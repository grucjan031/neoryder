import { Rng } from '../../core/rng';
import type { MapNode } from '../../core/runTypes';
import {
  enemyKinds,
  enemyRequiresCompany,
  type SectorDefinition,
} from '../../world/sectorSchema';
import { traits } from './traitSchema';

export function planTraits(
  sector: SectorDefinition,
  node: MapNode,
  seed: Rng | string | number,
  threatLevel: number,
  forced?: string,
) {
  const config = sector.eliteTraits;
  if (!config || (node.type !== 'elite' && node.type !== 'combat')) return null;
  const rng = (seed instanceof Rng ? seed : new Rng(seed)).fork(
    'traits:' + node.id,
  );
  const { elite, champion } = config;
  let enemy = sector.eliteGuarantee ?? 'executor',
    wave = -1,
    count = 1;
  if (node.type === 'combat') {
    if (node.layer < champion.fromLayer || rng.next() >= champion.chance)
      return null;
    const pool = Object.keys(sector.threat?.pools.combat ?? {}).filter(
      (id) =>
        node.layer >= (sector.threat?.unlockLayer?.[id] ?? 1) &&
        !enemyRequiresCompany(id) &&
        ['assaulter', 'executor', 'gunner', 'shielder', 'chimera'].includes(
          enemyKinds.get(id) ?? '',
        ),
    );
    if (!pool.length) return null;
    enemy = rng.pick(pool);
    wave = rng.int(1, 2);
  } else
    count =
      elite.count +
      Number(
        node.layer >= elite.secondFromLayer &&
          threatLevel >= elite.secondFromThreat,
      );
  const available = [...traits.values()].filter(
    (t) =>
      node.layer >= t.minLayer && !t.exclude?.includes(enemyKinds.get(enemy)!),
  );
  const ids: string[] = [];
  while (ids.length < count && available.length) {
    let roll = rng.next() * available.reduce((s, t) => s + t.weight, 0);
    const chosen =
      (wave < 0 && !ids.length && available.find((t) => t.id === forced)) ||
      available.find((t) => (roll -= t.weight) < 0) ||
      available[available.length - 1]!;
    ids.push(chosen.id);
    available.splice(available.indexOf(chosen), 1);
  }
  return ids.length ? { enemy, wave, traits: ids } : null;
}
