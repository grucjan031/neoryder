import { PATHS, type PathId } from '../bot/fighter/profile';
import { fighterKits } from '../bot/fighter/kit';
import { GEAR_SLOTS, type GearItem } from '../core/metaTypes';
import { Rng } from '../core/rng';
import type { StatId } from '../core/stats';
import { gearConfig, gearDefinition, gearModifiers } from '../progression/gear';
import { autoPick } from '../progression/gearCrafting';
import { MetaManager } from '../progression/meta';
import { createStarterMetaState } from '../progression/progressionSchema';
import { missionCatalog } from '../world/missionCatalog';
import { settings } from './economySim';
import { TYPICAL_RUNS, typicalSummary } from './metaSim';

/** Statystyki, na które patrzy gracz danej ścieżki, i zestawy pod jego styl. */
const TASTE: Record<PathId, { stats: StatId[]; sets: string[] }> = {
  resonance: {
    stats: ['damage', 'maxHealth', 'damageTaken', 'maxEnergy', 'energyRegen'],
    sets: ['echo', 'pulse'],
  },
  gunner: {
    stats: ['damage', 'maxHealth', 'damageTaken', 'attackSpeed', 'coolingRate'],
    sets: ['scope', 'salvo'],
  },
  blade: {
    stats: ['damage', 'maxHealth', 'damageTaken', 'attackSpeed', 'moveSpeed'],
    sets: ['fang', 'edge'],
  },
};
/** Komplet czterech części wyceniony jak dwie części z bonusem ok. 6% obrażeń. */
const FULL_SET = 55;

function worth(path: PathId, item: GearItem): number {
  return gearModifiers(item, '').reduce(
    (sum, m) =>
      TASTE[path].stats.includes(m.stat)
        ? sum + m.value * gearConfig.weights[m.stat]!
        : sum,
    0,
  );
}

/** Najlepszy komplet: po jednej sztuce na slot, z premią za zestaw ścieżki. */
export function bestGear(path: PathId, items: readonly GearItem[]): GearItem[] {
  let sets: { items: GearItem[]; score: number }[] = [{ items: [], score: 0 }];
  for (const slot of GEAR_SLOTS) {
    const best = new Map<string, GearItem>();
    for (const item of items) {
      const def = gearDefinition(item.defId);
      if (def.slot !== slot) continue;
      const held = best.get(def.set);
      if (!held || worth(path, item) > worth(path, held))
        best.set(def.set, item);
    }
    if (best.size)
      sets = sets.flatMap((s) =>
        [...best.values()].map((item) => ({
          items: [...s.items, item],
          score: s.score + worth(path, item),
        })),
      );
  }
  const full = (list: GearItem[]) =>
    TASTE[path].sets.reduce((sum, set) => {
      const pieces = list.filter(
        (i) => gearDefinition(i.defId).set === set,
      ).length;
      return (
        sum + (pieces === 4 ? FULL_SET * 1.5 : pieces >= 2 ? FULL_SET / 2 : 0)
      );
    }, 0);
  return sets.reduce((a, b) =>
    b.score + full(b.items) > a.score + full(a.items) ? b : a,
  ).items;
}

export interface GearRow {
  path: PathId;
  level: number;
  /** Rozegrane runy i misje do osiągnięcia poziomu. */
  games: number;
  equipped: { defId: string; rarity: number }[];
}

/**
 * Sprzęt gracza, który po każdym runie i misji bierze kartę przedmiotu, zakłada
 * najlepszy komplet, a resztę od razu łączy.
 */
export function simulateGear(
  path: PathId,
  seed: string,
  levels: readonly number[],
): GearRow[] {
  const rng = new Rng(`gear:${path}:${seed}`);
  const meta = new MetaManager(createStarterMetaState());
  const missions = missionCatalog.size;
  const rows: GearRow[] = [];
  const deaths = TYPICAL_RUNS.filter((r) => r.outcome === 'death');
  const last = Math.max(...levels);
  const note = (games: number) => {
    for (const level of levels)
      if (meta.level >= level && !rows.some((r) => r.level === level))
        rows.push({
          path,
          level,
          games,
          equipped: meta
            .runGear()
            .map(({ defId, rarity }) => ({ defId, rarity })),
        });
  };
  note(0);
  const claim = () => {
    const choice = meta.pendingRewardChoice;
    if (!choice) return;
    const card =
      choice.cards.find((c) => c.kind === 'legendFragment') ??
      choice.cards.find((c) => c.kind === 'gear') ??
      choice.cards[0]!;
    meta.claimRunRewardCard(choice.runId, card.id);
    claim(); // Trudny run daje dwa wybory.
    const equip = () =>
      bestGear(path, meta.gearItems()).forEach((i) => meta.equipGear(i.uid));
    equip();
    for (const rarity of [1, 2, 3, 4] as const)
      for (;;) {
        const uids = autoPick(meta.state.gear!, rarity);
        if (!uids.length) break;
        meta.mergeGear(uids);
        equip();
      }
  };
  for (let i = 0, games = 0; meta.level < last && i < 400; i++) {
    const threat = Object.entries(fighterKits.threatByLevel).reduce(
      (best, [level, value]) => (Number(level) <= meta.level ? value : best),
      0,
    );
    const chance = Math.min(
      settings.cap,
      settings.baseWin + (meta.level - 1) * settings.gain,
    );
    const run = typicalSummary(
      rng.chance(chance) ? TYPICAL_RUNS[2]! : rng.pick(deaths),
      threat,
    );
    meta.applyRun({ ...run, seed: `${seed}:run:${i}` }, `run:${i}`);
    claim();
    note(++games);
    if (i >= missions) continue;
    const id = [...missionCatalog.keys()][i]!;
    meta.applyRun(
      {
        ...run,
        outcome: 'victory',
        seed: `${seed}:${id}`,
        missionId: id,
        missionCompleted: true,
        roomsCleared: 0,
        elitesCleared: 0,
        layerReached: 0,
      },
      `mission:${i}`,
    );
    claim();
    note(++games);
  }
  return rows;
}

export { PATHS };
