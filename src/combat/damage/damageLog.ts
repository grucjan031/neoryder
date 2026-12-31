import { EventBus, type EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { tuning } from '../../core/tuning';
import text from '../../data/ui/deathReport.pl.json';
import defeatText from '../../data/ui/defeat.pl.json';

export type DamageDirection = 'front' | 'back' | 'left' | 'right';
export type AttackKind = keyof typeof text.attacks;
export type AdviceRule =
  'burst' | 'behind' | 'source' | 'environment' | 'default';

export interface DamageEntry {
  kind: 'damage' | 'heal';
  timeS: number;
  /** Zdrowie faktycznie zabrane (po osłonie i redukcji); przy leczeniu 0. */
  amount: number;
  /** Identyfikator wroga z danych albo nazwa źródła z `deathReport.pl.json`. */
  source: string;
  attacker: EntityId | null;
  attack: AttackKind;
  direction: DamageDirection | null;
  /** Podłoże albo efekt w czasie. */
  lingering: boolean;
  healthBefore: number;
  healthAfter: number;
}

export interface DamageLogOptions {
  playerId: EntityId;
  /** Obrót widoku gracza (rad) w chwili trafienia. */
  yaw(): number;
  /** Zdrowie gracza; czytane w chwili zdarzenia. */
  health: { readonly current: number; readonly max: number };
  /**
   * Położenie gracza albo wroga (`null`, gdy już go nie ma). Z niego bierze się kierunek ataków,
   * które go nie podają: laserów, fal i ciosów bossów.
   */
  locate?(id: EntityId): { readonly x: number; readonly z: number } | null;
}

export interface ReportSource {
  key: string;
  label: string;
  amount: number;
  percent: number;
}

export interface DeathReport {
  windowS: number;
  total: number;
  /** Do 4 największych źródeł i ewentualnie „inne”; udziały sumują się do 100. */
  sources: ReportSource[];
  lastHit: {
    source: string;
    label: string;
    amount: number;
    attack: AttackKind;
    direction: DamageDirection | null;
  };
  /** Udział kierunku w łącznych obrażeniach (%); otoczenie nie ma kierunku. */
  directions: Record<DamageDirection, number>;
  /** `agoS` ≤ 0 względem ostatniego ciosu, `ratio` 0–1. */
  health: { agoS: number; ratio: number }[];
  /** Najwyższa utrata zdrowia w czasie krótszym niż sekunda. */
  burst: number;
  advice: { rule: AdviceRule; text: string };
}

/** Margines na błędy sumowania kroków i ułamków. */
const EPSILON = 1e-6;
const MAX_SOURCES = 4;

/** `dir` to kierunek lotu ataku (źródło → gracz), `yaw` to obrót widoku. */
export function hitDirection(
  dir: { x: number; z: number },
  yaw: number,
): DamageDirection {
  const forward = dir.x * Math.sin(yaw) + dir.z * Math.cos(yaw);
  const right = -dir.x * Math.cos(yaw) + dir.z * Math.sin(yaw);
  if (Math.abs(right) <= Math.abs(forward) + EPSILON)
    return forward >= 0 ? 'front' : 'back';
  return right > 0 ? 'right' : 'left';
}

function attackKind(tags: readonly string[]): AttackKind {
  if (tags.includes('#fall')) return 'fall';
  if (
    tags.includes('#explosion') ||
    tags.includes('#eliteBlast') ||
    tags.includes('#wybuch') ||
    tags.includes('#kamikaze') ||
    tags.includes('#bomber')
  )
    return 'explosion';
  if (tags.includes('#laser')) return 'laser';
  if (tags.includes('#elektrycznosc')) return 'electric';
  if (tags.includes('#fire')) return 'fire';
  if (tags.includes('#bleeding')) return 'bleed';
  if (tags.includes('#hazard') && tags.includes('#status')) return 'toxic';
  if (tags.includes('#melee')) return 'melee';
  if (tags.includes('#power') || tags.includes('#hack')) return 'power';
  if (tags.includes('#gun')) return 'shot';
  return 'other';
}

/** Źródło bez wroga (albo z otoczenia) dostaje własną nazwę. */
function namedSource(tags: readonly string[], attack: AttackKind): string {
  if (tags.includes('#hazard')) {
    if (attack === 'fall') return 'fall';
    if (tags.includes('#eliteBlast')) return 'eliteBlast';
    if (attack === 'explosion') return 'explosion';
    if (attack === 'laser') return 'laserHazard';
    if (attack === 'electric') return 'electricHazard';
    return attack === 'toxic' ? 'toxicHazard' : 'hazard';
  }
  if (attack === 'fire') return 'burning';
  if (attack === 'electric') return 'overload';
  if (attack === 'bleed') return 'bleeding';
  return attack === 'explosion' ? 'explosion' : 'unknown';
}

const emptyEntry = (): DamageEntry => ({
  kind: 'damage',
  timeS: 0,
  amount: 0,
  source: 'unknown',
  attacker: null,
  attack: 'other',
  direction: null,
  lingering: false,
  healthBefore: 0,
  healthAfter: 0,
});

const newest: { log?: DamageLog } = {};

/** Dziennik obrażeń gracza: bufor stałej wielkości wypełniany ze zdarzeń. */
export class DamageLog {
  /** Przyczyna z `player_died`. */
  cause: string | undefined;
  private readonly buffer: DamageEntry[];
  private next = 0;
  private count = 0;
  private timeS = 0;
  private health = 0;
  private dead = false;
  private readonly enemies = new Map<EntityId, string>();
  private readonly off: (() => void)[];

  constructor(
    bus: EventBus,
    private readonly opts: DamageLogOptions,
  ) {
    this.buffer = Array.from(
      { length: Math.max(1, Math.floor(tuning.damageLog.capacity)) },
      emptyEntry,
    );
    this.health = opts.health.current;
    this.off = [
      bus.on('enemy_spawned', ({ id, enemyId }) => {
        this.enemies.set(id, enemyId);
      }),
      bus.on('enemy_ordnance', ({ id, owner }) => {
        const enemy = this.enemies.get(owner);
        if (enemy) this.enemies.set(id, enemy);
      }),
      bus.on('damage_dealt', (event) => {
        if (event.target === opts.playerId && event.amount > 0)
          this.hit(event.source, event.amount, event.tags, event.dir);
      }),
      bus.on('health_changed', ({ id, current }) => {
        if (id === opts.playerId) this.changed(current);
      }),
      bus.on('player_died', ({ id, cause }) => {
        if (id === opts.playerId) this.cause = cause;
      }),
    ];
    newest.log = this;
  }

  /** Czas symulacji gracza. */
  step(dt: number): void {
    if (dt > 0) this.timeS += dt;
  }

  /** Nowa próba: czysty dziennik. Rodzaje żyjących wrogów zostają. */
  reset(): void {
    this.next = 0;
    this.count = 0;
    this.dead = false;
    this.cause = undefined;
    this.health = this.opts.health.current;
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
  }

  get isDead(): boolean {
    return this.dead;
  }

  get maxHealth(): number {
    return this.opts.health.max;
  }

  /** Wpisy od najstarszego (kopia tablicy, tylko do odczytu po śmierci). */
  entries(): DamageEntry[] {
    const size = this.buffer.length;
    const start = (this.next - this.count + size) % size;
    return Array.from(
      { length: this.count },
      (_, i) => this.buffer[(start + i) % size]!,
    );
  }

  private last(): DamageEntry | undefined {
    if (!this.count) return undefined;
    return this.buffer[
      (this.next - 1 + this.buffer.length) % this.buffer.length
    ];
  }

  private push(): DamageEntry {
    const entry = this.buffer[this.next]!;
    this.next = (this.next + 1) % this.buffer.length;
    this.count = Math.min(this.count + 1, this.buffer.length);
    return entry;
  }

  private hit(
    attacker: EntityId | null,
    amount: number,
    tags: readonly string[],
    dir: Vec3 | null,
  ): void {
    const attack = attackKind(tags);
    const environment = tags.includes('#hazard');
    const status = tags.includes('#status');
    const self = attacker === this.opts.playerId;
    const enemy =
      attacker === null || self ? undefined : this.enemies.get(attacker);
    // Toksyczna mgła wroga to też `#hazard` + `#status`: liczy się na konto wroga.
    const source =
      self && !environment
        ? 'self'
        : enemy !== undefined && (!environment || status)
          ? enemy
          : namedSource(tags, attack);
    const flight =
      self || environment || status
        ? null
        : dir && (dir.x || dir.z)
          ? dir
          : this.flight(enemy === undefined ? null : attacker);
    const direction = flight ? hitDirection(flight, this.opts.yaw()) : null;
    const lingering = status || (environment && attack !== 'explosion');
    const after = this.opts.health.current;
    this.health = after;
    this.dead = after <= 0;
    const previous = this.last();
    if (
      previous &&
      previous.kind === 'damage' &&
      previous.source === source &&
      previous.attacker === attacker &&
      previous.direction === direction &&
      previous.attack === attack &&
      this.timeS - previous.timeS < tuning.damageLog.mergeS
    ) {
      previous.amount += amount;
      previous.healthAfter = after;
      return;
    }
    const entry = this.push();
    entry.kind = 'damage';
    entry.timeS = this.timeS;
    entry.amount = amount;
    entry.source = source;
    entry.attacker = attacker;
    entry.attack = attack;
    entry.direction = direction;
    entry.lingering = lingering;
    entry.healthBefore = after + amount;
    entry.healthAfter = after;
  }

  /** Kierunek od wroga do gracza, gdy atak sam go nie podał. */
  private flight(attacker: EntityId | null): { x: number; z: number } | null {
    if (attacker === null || !this.opts.locate) return null;
    const from = this.opts.locate(attacker);
    const to = this.opts.locate(this.opts.playerId);
    if (!from || !to) return null;
    const x = to.x - from.x;
    const z = to.z - from.z;
    return Math.hypot(x, z) > EPSILON ? { x, z } : null;
  }

  private changed(current: number): void {
    // Zdrowie po śmierci wraca tylko przy nowej próbie.
    if (this.dead && current > 0) {
      this.reset();
      return;
    }
    const before = this.health;
    this.health = current;
    if (!(current > before) || !this.count) return;
    const previous = this.last()!;
    if (
      previous.kind === 'heal' &&
      this.timeS - previous.timeS < tuning.damageLog.mergeS
    ) {
      previous.healthAfter = current;
      return;
    }
    const entry = this.push();
    entry.kind = 'heal';
    entry.timeS = this.timeS;
    entry.amount = 0;
    entry.healthBefore = before;
    entry.healthAfter = current;
  }
}

/** Raport z najnowszego dziennika, o ile gracz w nim zginął od obrażeń. */
export function latestDeathReport(cause?: string): DeathReport | null {
  const log = newest.log;
  return log?.isDead ? buildDeathReport(log, cause) : null;
}

function sourceLabel(key: string): string {
  if (Object.hasOwn(text.enemies, key))
    return text.enemies[key as keyof typeof text.enemies].name;
  return Object.hasOwn(text.sources, key)
    ? text.sources[key as keyof typeof text.sources]
    : text.sources.unknown;
}

/** Udziały całkowite sumujące się do 100 (metoda największych reszt). */
function percents(amounts: readonly number[], total: number): number[] {
  const exact = amounts.map((amount) => (amount / total) * 100);
  const result = exact.map(Math.floor);
  const missing = 100 - result.reduce((sum, value) => sum + value, 0);
  exact
    .map((value, index) => [value - result[index]!, index] as const)
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .slice(0, missing)
    .forEach(([, index]) => result[index]!++);
  return result;
}

/** Największa suma w oknie krótszym niż `withinS`; `minSources` wymaga różnych napastników. */
function worstBurst(
  hits: readonly DamageEntry[],
  withinS: number,
  minSources: number,
): number {
  let worst = 0;
  for (let i = 0; i < hits.length; i++) {
    let sum = 0;
    const sources = new Set<EntityId | string>();
    for (
      let j = i;
      j < hits.length && hits[j]!.timeS - hits[i]!.timeS < withinS - EPSILON;
      j++
    ) {
      sum += hits[j]!.amount;
      sources.add(hits[j]!.attacker ?? hits[j]!.source);
    }
    if (sources.size >= minSources) worst = Math.max(worst, sum);
  }
  return worst;
}

function defaultTip(cause: string | undefined): string {
  const key = cause?.startsWith('boss:') ? 'boss' : (cause ?? '');
  const entry = Object.hasOwn(defeatText.causes, key)
    ? defeatText.causes[key as keyof typeof defeatText.causes]
    : defeatText.causes.unknown;
  return entry.tips[0]!;
}

export function buildDeathReport(
  log: DamageLog,
  cause: string | undefined = log.cause,
): DeathReport | null {
  const all = log.entries();
  let end: number | undefined;
  for (const entry of all) if (entry.kind === 'damage') end = entry.timeS;
  if (end === undefined) return null;
  const windowS = tuning.damageLog.windowS;
  const recent = all.filter((entry) => end - entry.timeS <= windowS + EPSILON);
  const hits = recent.filter((entry) => entry.kind === 'damage');
  const last = hits[hits.length - 1]!;

  let total = 0;
  let lingering = 0;
  const bySource = new Map<string, number>();
  const directions = { front: 0, back: 0, left: 0, right: 0 };
  for (const hit of hits) {
    total += hit.amount;
    bySource.set(hit.source, (bySource.get(hit.source) ?? 0) + hit.amount);
    if (hit.direction) directions[hit.direction] += hit.amount;
    if (hit.lingering) lingering += hit.amount;
  }
  const behind = directions.back;
  const ranked = [...bySource].sort((a, b) => b[1] - a[1]);
  const shown = ranked.slice(0, MAX_SOURCES);
  const rest = ranked
    .slice(MAX_SOURCES)
    .reduce((sum, [, amount]) => sum + amount, 0);
  if (rest > 0) shown.push(['other', rest]);
  const shares = percents(
    shown.map(([, amount]) => amount),
    total,
  );
  for (const key of ['front', 'back', 'left', 'right'] as const)
    directions[key] = Math.round((directions[key] / total) * 100);

  const rules = text.rules;
  const atLeast = (amount: number, share: number): boolean =>
    amount >= total * share - EPSILON;
  const main = ranked.find(([key]) => Object.hasOwn(text.enemies, key));
  let advice: DeathReport['advice'];
  if (
    worstBurst(hits, rules.burst.withinS, rules.burst.minSources) >
    log.maxHealth * rules.burst.healthShare + EPSILON
  )
    advice = { rule: 'burst', text: rules.burst.tip };
  else if (atLeast(behind, rules.behind.share))
    advice = { rule: 'behind', text: rules.behind.tip };
  else if (main && atLeast(main[1], rules.source.share))
    advice = {
      rule: 'source',
      text: text.enemies[main[0] as keyof typeof text.enemies].tip,
    };
  else if (atLeast(lingering, rules.environment.share))
    advice = { rule: 'environment', text: rules.environment.tip };
  else
    advice = {
      rule: 'default',
      text: Object.hasOwn(text.enemies, last.source)
        ? text.enemies[last.source as keyof typeof text.enemies].tip
        : defaultTip(cause),
    };

  const max = Math.max(EPSILON, log.maxHealth);
  const point = (timeS: number, value: number) => ({
    agoS: timeS - end,
    ratio: Math.min(1, Math.max(0, value / max)),
  });
  return {
    windowS,
    total,
    sources: shown.map(([key, amount], i) => ({
      key,
      label: sourceLabel(key),
      amount,
      percent: shares[i]!,
    })),
    lastHit: {
      source: last.source,
      label: sourceLabel(last.source),
      amount: last.amount,
      attack: last.attack,
      direction: last.direction,
    },
    directions,
    health: [
      point(end - windowS, recent[0]!.healthBefore),
      ...recent.flatMap((entry) => [
        point(entry.timeS, entry.healthBefore),
        point(entry.timeS, entry.healthAfter),
      ]),
    ],
    burst: worstBurst(hits, rules.burst.withinS, 1),
    advice,
  };
}

/** Debug (`death demo <1..5>`): syntetyczny przebieg, który spełnia kolejną regułę rady. */
export function demoDeathReport(variant: number): DeathReport | null {
  // [sekunda, wróg, obrażenia, kierunek lotu przy widoku na −Z, tagi]
  type Hit = readonly [number, string, number, number, number, string[]];
  const front = [0, 1] as const;
  const back = [0, -1] as const;
  const right = [-1, 0] as const;
  const left = [1, 0] as const;
  const gun = ['#gun'];
  const melee = ['#melee'];
  const demos: Hit[][] = [
    [
      [3, 'gunner', 15, ...front, gun],
      [6, 'sniper', 40, ...left, gun],
      [6.3, 'gunner', 25, ...front, gun],
      [6.6, 'shotgunner', 20, ...right, gun],
    ],
    [
      [1, 'gunner', 20, ...front, gun],
      [3, 'hunter', 30, ...back, melee],
      [5, 'blinker', 30, ...back, melee],
      [7, 'assaulter', 20, ...right, melee],
    ],
    [
      [1, 'sniper', 35, ...front, gun],
      [3.5, 'sniper', 35, ...left, gun],
      [5, 'gunner', 10, ...right, gun],
      [7, 'drone', 20, ...front, gun],
    ],
    [
      [1, '', 30, 0, 0, ['#hazard', '#elektrycznosc']],
      [3, 'gunner', 25, ...front, gun],
      [5, '', 20, 0, 0, ['#fire', '#status']],
      [7, 'drone', 25, ...left, gun],
    ],
    [
      [1, 'gunner', 30, ...front, gun],
      [3, 'drone', 25, ...left, gun],
      [5, 'assaulter', 25, ...front, melee],
      [7, 'sniper', 20, ...right, gun],
    ],
  ];
  const hits = demos[variant - 1];
  if (!hits) return null;
  const bus = new EventBus();
  const health = { current: 100, max: 100 };
  const keep = newest.log;
  const log = new DamageLog(bus, { playerId: 0, yaw: () => 0, health });
  newest.log = keep;
  let now = 0;
  hits.forEach(([at, enemy, amount, x, z, tags], i) => {
    log.step(at - now);
    now = at;
    const source = enemy ? i + 1 : null;
    if (source !== null)
      bus.emit('enemy_spawned', { id: source, enemyId: enemy });
    health.current -= amount;
    bus.emit('damage_dealt', {
      source,
      target: 0,
      amount,
      tags,
      point: null,
      dir: x || z ? { x, y: 0, z } : null,
      knockback: 0,
      killed: health.current <= 0,
    });
  });
  const report = buildDeathReport(log);
  log.dispose();
  return report;
}
