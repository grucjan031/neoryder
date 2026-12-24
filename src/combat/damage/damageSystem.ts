import type { EntityId, EventBus } from '../../core/events';
import type { EntityRegistry } from '../../core/entities';
import { computeStat } from '../../core/stats';
import type { Stats } from '../../core/stats';
import type { Health } from './health';
import {
  BLOCK_SOURCE,
  DERIVED_DAMAGE_TAG,
  FRIENDLY_FIRE_TAG,
  PIERCE_BLOCK_TAG,
} from './types';
import type { DamageInfo } from './types';

export interface DamageTargetOptions {
  /** Profil pocisków źródła, gdy samo trafienie nie nadpisuje mnożników. */
  tagMultipliers?: DamageInfo['tagMultipliers'];
  /** Wybiera zdarzenie śmierci niezależnie od drużyny, np. przy zestrzeleniu sojusznika. */
  deathEvent?: 'default' | 'none';
  /** Mnożnik obrażeń zadawanych; pomijany dla #hazard, #status i #derived. */
  outgoing?: () => number;
  damageTakenScale?: { ranged?: number; melee?: number; power?: number };
  /** Statystyki celu: modyfikatory 'damageTaken' (np. blok −70% = mult 0.3) zmieniają obrażenia. */
  stats?: Stats;
  /** Okno nietykalności po trafieniu w ms (np. () => tuning.damage.playerInvulnMs). */
  invulnMs?: () => number;
  /** Chwilowa nietykalność niezależna od trafień (np. dash) — sprawdzana przed obrażeniami. */
  invulnerable?: () => boolean;
  /** Obrona kierunkowa lub parowanie: mnożnik 0–1, po nietykalności, przed damageTaken. */
  guard?: (info: DamageInfo) => number;
}

interface Target {
  health: Health;
  opts: DamageTargetOptions;
  invulnUntilS: number;
}

/**
 * Jedyna droga zadawania obrażeń. Sprawdza drużyny, nietykalność i modyfikatory,
 * emituje damage_dealt, health_changed oraz enemy_killed / player_died.
 */
export class DamageSystem {
  private readonly targets = new Map<EntityId, Target>();
  private timeS = 0;
  private readonly outgoingModifiers = new Map<
    EntityId,
    Set<(target: EntityId, hit: DamageInfo) => number>
  >();

  addOutgoingModifier(
    source: EntityId,
    modifier: (target: EntityId, hit: DamageInfo) => number,
  ): () => void {
    const modifiers = this.outgoingModifiers.get(source) ?? new Set();
    modifiers.add(modifier);
    this.outgoingModifiers.set(source, modifiers);
    return () => {
      modifiers.delete(modifier);
      if (!modifiers.size) this.outgoingModifiers.delete(source);
    };
  }
  private readonly weakPoints = new Map<
    EntityId,
    (info: DamageInfo) => number | undefined
  >();

  /**
   * Słaby punkt celu: resolver zwraca mnożnik obrażeń (>1) dla trafienia w ten punkt albo undefined.
   * Mnożnik działa po obronie (zablokowane trafienie nie dochodzi tu) i oznacza damage_dealt flagą weakPoint.
   */
  setWeakPoint(
    target: EntityId,
    resolve: (info: DamageInfo) => number | undefined,
  ): void {
    this.weakPoints.set(target, resolve);
  }

  private readonly extraGuards = new Map<
    EntityId,
    ((info: DamageInfo) => number)[]
  >();

  constructor(
    private readonly bus: EventBus,
    private readonly registry: EntityRegistry,
  ) {}

  register(id: EntityId, health: Health, opts: DamageTargetOptions = {}): void {
    this.targets.set(id, {
      health,
      opts,
      invulnUntilS: Number.NEGATIVE_INFINITY,
    });
  }

  setDamageTakenScale(
    id: EntityId,
    scale: DamageTargetOptions['damageTakenScale'],
  ): void {
    const target = this.targets.get(id);
    if (target) target.opts.damageTakenScale = scale;
  }

  unregister(id: EntityId): void {
    this.targets.delete(id);
    this.lastStands.delete(id);
    this.weakPoints.delete(id);
  }

  private readonly lastStands = new Map<
    EntityId,
    (info: DamageInfo) => boolean
  >();

  /**
   * Ostatnia deska ratunku celu: pytana o trafienie, które naprawdę by zabiło (po obronie,
   * odpornościach i premiach). `true` zostawia celowi 1 punkt zdrowia.
   */
  setLastStand(
    target: EntityId,
    survives: ((info: DamageInfo) => boolean) | null,
  ): void {
    if (survives) this.lastStands.set(target, survives);
    else this.lastStands.delete(target);
  }

  /** Mnożnik odporności celu na rodzaj obrażeń z tagów (dane wroga, faza bossa). */
  resistance(id: EntityId, tags: readonly string[]): number {
    const scales = this.targets.get(id)?.opts.damageTakenScale;
    if (!scales) return 1;
    if (tags.includes('#melee')) return scales.melee ?? 1;
    if (tags.includes('#power')) return scales.power ?? 1;
    if (tags.includes('#gun')) return scales.ranged ?? 1;
    return 1;
  }

  health(id: EntityId): Health | undefined {
    return this.targets.get(id)?.health;
  }

  isInvulnerable(id: EntityId): boolean {
    const entry = this.targets.get(id);
    return (
      !!entry &&
      (this.timeS < entry.invulnUntilS || !!entry.opts.invulnerable?.())
    );
  }

  /** Statystyki celu przekazane w register. */
  stats(id: EntityId): Stats | undefined {
    return this.targets.get(id)?.opts.stats;
  }

  /** Czas symulacji dla okien nietykalności. Scena woła w każdym kroku. */
  step(dt: number): void {
    if (dt > 0) this.timeS += dt;
  }

  /** Czy source może zranić target (rejestracja, drużyny, samotrafienie). Bez skutków ubocznych. */
  canDamage(
    source: EntityId | null,
    target: EntityId,
    tags: readonly string[] = [],
  ): boolean {
    if (!this.targets.has(target)) return false;
    if (source === null || tags.includes(FRIENDLY_FIRE_TAG)) return true;
    if (source === target) return false;
    const a = this.registry.team(source);
    const b = this.registry.team(target);
    return a === undefined || b === undefined || a === 'neutral' || a !== b;
  }

  /**
   * Dodatkowa obrona celu (np. parowanie ostrza); działa niezależnie od kolejności rejestracji.
   * Zwraca funkcję zdejmującą obronę (wywołać przy dispose właściciela).
   */
  addGuard(target: EntityId, guard: (info: DamageInfo) => number): () => void {
    const list = this.extraGuards.get(target) ?? [];
    list.push(guard);
    this.extraGuards.set(target, list);
    return () => {
      const current = this.extraGuards.get(target);
      if (!current) return;
      const index = current.indexOf(guard);
      if (index >= 0) current.splice(index, 1);
      if (current.length === 0) this.extraGuards.delete(target);
    };
  }

  /** Zwraca faktycznie zadane obrażenia (0, gdy trafienie zostało zignorowane). */
  deal(target: EntityId, info: DamageInfo): number {
    const entry = this.targets.get(target);
    if (!entry || entry.health.dead) return 0;
    if (!this.canDamage(info.source, target, info.tags)) return 0;
    // Tik statusu (np. podpalenie) nie przepada w oknie nietykalności po trafieniu i go nie odnawia.
    const statusTick = info.tags.includes('#status');
    if (!statusTick && this.timeS < entry.invulnUntilS) return 0;
    if (entry.opts.invulnerable?.()) return 0;
    const outgoing =
      info.source !== null &&
      !info.tags.includes('#hazard') &&
      !info.tags.includes('#status') &&
      !info.tags.includes(DERIVED_DAMAGE_TAG)
        ? (this.targets.get(info.source)?.opts.outgoing?.() ?? 1)
        : 1;
    let guard = Math.max(0, Math.min(1, entry.opts.guard?.(info) ?? 1));
    for (const extra of this.extraGuards.get(target) ?? [])
      guard *= Math.max(0, Math.min(1, extra(info)));
    if (guard <= 0) return 0;

    // 'damageTaken' ma zawsze bazę 1 — liczą się tylko modyfikatory.
    // Blok (modyfikatory BLOCK_SOURCE) chroni tylko przed atakami: pomija go ciężki cios (#heavy),
    // a nie dotyczy tików statusów (#status) ani zagrożeń otoczenia (#hazard).
    const bypassBlock =
      info.tags.includes(PIERCE_BLOCK_TAG) ||
      statusTick ||
      info.tags.includes('#hazard');
    const modifiers = entry.opts.stats?.modifiers('damageTaken') ?? [];
    const unblocked = modifiers.filter((mod) => mod.source !== BLOCK_SOURCE);
    const takenNoBlock = computeStat(1, unblocked);
    const taken = bypassBlock ? takenNoBlock : computeStat(1, modifiers);
    const scale = this.resistance(target, info.tags);
    const weakMultiplier = this.weakPoints.get(target)?.(info);
    const weak = weakMultiplier !== undefined && weakMultiplier > 0;
    let base =
      info.amount * outgoing * guard * scale * (weak ? weakMultiplier : 1);
    const tagMultipliers =
      info.tagMultipliers ??
      (info.source === null
        ? undefined
        : this.targets.get(info.source)?.opts.tagMultipliers);
    if (tagMultipliers) {
      for (const tag of this.registry.tags(target) ?? [])
        base *= tagMultipliers[tag] ?? 1;
    }
    if (
      base * taken > 0 &&
      info.source !== null &&
      !statusTick &&
      !info.tags.includes('#hazard') &&
      !info.tags.includes(DERIVED_DAMAGE_TAG)
    ) {
      for (const modifier of this.outgoingModifiers.get(info.source) ?? [])
        base *= modifier(target, info);
    }
    let amount = base * taken;
    if (amount >= entry.health.current && this.lastStands.get(target)?.(info))
      amount = Math.max(0, entry.health.current - 1);
    const dealt = entry.health.apply({ amount });
    if (dealt <= 0) return 0;
    const blocked = Math.max(0, base * (takenNoBlock - taken));

    const invulnMs = entry.opts.invulnMs?.() ?? 0;
    if (invulnMs > 0 && !statusTick)
      entry.invulnUntilS = this.timeS + invulnMs / 1000;

    const killed = entry.health.dead;
    const cause = killed ? this.deathCause(info) : undefined;
    this.bus.emit('damage_dealt', {
      source: info.source,
      target,
      amount: dealt,
      tags: info.tags,
      point: info.point ?? null,
      dir: info.dir ?? null,
      knockback: info.knockback ?? 0,
      killed,
      ...(info.weaponId ? { weaponId: info.weaponId } : {}),
      ...(info.powerId ? { powerId: info.powerId } : {}),
      ...(info.distanceM !== undefined ? { distanceM: info.distanceM } : {}),
      ...(info.headshot ? { headshot: true } : {}),
      ...(weak ? { weakPoint: true } : {}),
      ...(blocked > 0 ? { blocked } : {}),
      ...(info.statuses !== undefined ? { statuses: info.statuses } : {}),
    });
    this.bus.emit('health_changed', {
      id: target,
      current: entry.health.current,
      max: entry.health.max,
    });
    if (killed && entry.opts.deathEvent !== 'none') {
      if (this.registry.team(target) === 'player')
        this.bus.emit('player_died', {
          id: target,
          ...(cause !== undefined ? { cause } : {}),
        });
      else if (this.registry.team(target) !== 'neutral')
        this.bus.emit('enemy_killed', {
          id: target,
          killer: info.source,
          ...(info.headshot ? { headshot: true } : {}),
          ...(info.powerId ? { powerId: info.powerId } : {}),
          tags: info.tags,
          ...(info.dir ? { dir: info.dir } : {}),
        });
    }
    return dealt;
  }

  private deathCause(info: DamageInfo): string {
    if (info.tags.includes('#hazard')) {
      if (info.tags.includes('#explosion')) return 'explosion';
      if (info.tags.includes('#laser')) return 'laserHazard';
      if (info.tags.includes('#elektrycznosc')) return 'electricHazard';
      return 'hazard';
    }
    if (info.tags.includes('#status')) {
      if (info.tags.includes('#fire')) return 'burning';
      if (info.tags.includes('#elektrycznosc')) return 'overload';
    }
    if (info.source === null) return 'unknown';
    const kind = this.registry.kind(info.source) ?? 'unknown';
    const label = this.registry.label(info.source);
    return kind === 'boss' && label ? `boss:${label}` : kind;
  }
}
