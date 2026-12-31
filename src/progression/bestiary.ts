import entriesData from '../data/bestiary/entries.pl.json';
import rulesData from '../data/bestiary/rules.json';
import type { EntityId, EventBus } from '../core/events';
import { bestiaryEntriesSchema, bestiaryRulesSchema } from './bestiarySchema';
import type { BestiaryRules, BestiaryTally } from './bestiarySchema';

export type { BestiaryTally };
export type BestiaryRank = keyof BestiaryRules['identified'];
export type BestiaryState = 'unknown' | 'met' | 'identified' | 'studied';

export const bestiaryRules = bestiaryRulesSchema.parse(rulesData);
export const bestiaryContent = bestiaryEntriesSchema.parse(entriesData);
const listed = new Set(bestiaryContent.entries.map((entry) => entry.id));

export function bestiaryState(
  kills: number | undefined,
  rank: BestiaryRank,
  rules: BestiaryRules = bestiaryRules,
): BestiaryState {
  if (kills === undefined) return 'unknown';
  if (kills >= rules.studied[rank]) return 'studied';
  return kills >= rules.identified[rank] ? 'identified' : 'met';
}

/** Dolicza przyrosty do `target` (także same spotkania z licznikiem 0). */
export function addTally(
  target: BestiaryTally,
  added: BestiaryTally | undefined,
): BestiaryTally {
  for (const [id, kills] of Object.entries(added ?? {}))
    target[id] = (target[id] ?? 0) + kills;
  return target;
}

export interface BestiaryTrackerOptions {
  /** Zliczanie tylko w aktywnym runie. */
  active?: () => boolean;
}

/**
 * Zbiera ze strumienia `EventBus` spotkania i zabójstwa do bestiariusza. Nic nie zapisuje.
 * Liczą się zabójstwa gracza i sojuszników; śmierci od wrogów i bez sprawcy nie.
 */
export class BestiaryTracker {
  private progress: BestiaryTally = {};
  private readonly enemies = new Map<EntityId, string>();
  private readonly off: (() => void)[];

  constructor(bus: EventBus, options: BestiaryTrackerOptions = {}) {
    const live = () => options.active?.() ?? true;
    this.off = [
      bus.on('enemy_spawned', ({ id, enemyId }) => {
        this.enemies.set(id, enemyId);
        if (live() && listed.has(enemyId)) this.progress[enemyId] ??= 0;
      }),
      bus.on('enemy_killed', ({ id, killer }) => {
        const enemyId = this.enemies.get(id);
        if (enemyId === undefined) return;
        this.enemies.delete(id);
        if (!live() || !listed.has(enemyId)) return;
        const counted =
          killer === null
            ? bestiaryRules.countsWithoutKiller.includes(enemyId)
            : !this.enemies.has(killer);
        if (counted) this.progress[enemyId] = (this.progress[enemyId] ?? 0) + 1;
      }),
    ];
  }

  /** Bieżące przyrosty (kopia). */
  get tally(): BestiaryTally {
    return { ...this.progress };
  }

  get empty(): boolean {
    return Object.keys(this.progress).length === 0;
  }

  /** Odtwarza przyrosty z zapisanego runu lub misji. */
  restore(progress: BestiaryTally | undefined): void {
    this.progress = { ...progress };
  }

  /** Oddaje przyrosty do zapisu i zaczyna liczyć od zera. */
  drain(): BestiaryTally {
    const drained = this.progress;
    this.progress = {};
    return drained;
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
  }
}
