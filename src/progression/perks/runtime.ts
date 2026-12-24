import type { DamageSystem } from '../../combat/damage';
import type { Health } from '../../combat/damage/health';
import type { StatusApplication } from '../../combat/damage/types';
import { DERIVED_DAMAGE_TAG } from '../../combat/damage/types';
import type { HeldKind } from '../../combat/heldItem';
import type { PlayerEnergy } from '../../combat/powers/energy';
import type { StatusSystem } from '../../combat/status';
import { blastRadius } from '../../combat/weapons/fireModes/projectile';
import type { ProjectileSystem } from '../../combat/weapons/projectiles';
import type { Weapon } from '../../combat/weapons/weapon';
import type { EntityId, EventBus, GameEvents } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { distance, normalize, scale, sub } from '../../core/math';
import type { StatModifier, Stats } from '../../core/stats';
import type { Tuning } from '../../core/tuning';
import { SYNERGY_TAG } from '../synergies';
import type { PerkId, PerkParams } from '../talentSchema';
import { perkParams } from '../talentSchema';

/** Obrażenia zadane przez perk; perki nie reagują na własne trafienia, więc nie ma pętli. */
export const PERK_TAG = '#perk';
/** Ten sam perk nie zgłasza jednorazowego odpalenia częściej (HUD i dźwięk). */
const NOTIFY_GAP_S = 0.5;

export interface PerkTarget {
  id: EntityId;
  /** Środek ciała. */
  position: Vec3;
  /** Wysokość stóp; latające cele mają ją wysoko nad podłogą. */
  footY: number;
}

/** Liczniki, które przechodzą między pokojami jednego runu. */
export interface PerkCarry {
  key: string;
  casts: number;
  spentEnergy: number;
  sparkKills: number;
}

export function emptyPerkCarry(key = ''): PerkCarry {
  return { key, casts: 0, spentEnergy: 0, sparkKills: 0 };
}

/** Wszystko, czego perki potrzebują od sceny. */
export interface PerkContext {
  user: EntityId;
  bus: EventBus;
  tuning: Tuning;
  damage: DamageSystem;
  statuses: Pick<StatusSystem, 'has' | 'list' | 'remaining' | 'apply'>;
  health: Health;
  energy: PlayerEnergy;
  /** Te same instancje co u `TalentSystem` (walka i ruch). */
  stats: readonly Stats[];
  projectiles: Pick<ProjectileSystem, 'steer' | 'empower'>;
  weapon(): Weapon | undefined;
  held(): HeldKind;
  /** Postęp celowania 0–1. */
  aim(): number;
  targets(): readonly PerkTarget[];
  userPosition(): Vec3;
  castWall(origin: Vec3, dir: Vec3, max: number): number | null;
  refreshDash(): void;
  carry?: PerkCarry;
}

export type DamageDealt = GameEvents['damage_dealt'];
export type EnemyKilled = GameEvents['enemy_killed'];

interface Buff {
  modifiers: Omit<StatModifier, 'source'>[];
  remainingS: number;
}

/** Wspólny stan i narzędzia perków jednej sceny. */
export class PerkRuntime {
  timeS = 0;
  readonly carry: PerkCarry;
  private readonly buffs = new Map<PerkId, Buff>();
  private readonly notified = new Map<PerkId, number>();
  private readonly hitGaps = new Map<string, number>();

  constructor(
    readonly ctx: PerkContext,
    private readonly owned: (id: string) => boolean,
  ) {
    this.carry = ctx.carry ?? emptyPerkCarry();
  }

  /** Liczby perka albo `null`, gdy gracz go nie ma. */
  get<K extends PerkId>(id: K): PerkParams<K> | null {
    return this.owned(id) ? perkParams(id) : null;
  }

  notify(perk: PerkId, activeS?: number): void {
    const { bus, user } = this.ctx;
    if (activeS === undefined) {
      const last = this.notified.get(perk);
      if (last !== undefined && this.timeS - last < NOTIFY_GAP_S) return;
      this.notified.set(perk, this.timeS);
    }
    bus.emit('perk_triggered', {
      perk,
      user,
      ...(activeS === undefined ? {} : { activeS }),
    });
  }

  show(
    perk: PerkId,
    kind: GameEvents['perk_effect']['kind'],
    point: Vec3,
    extra: Pick<
      GameEvents['perk_effect'],
      'from' | 'radiusM' | 'durationS'
    > = {},
  ): void {
    this.ctx.bus.emit('perk_effect', {
      perk,
      user: this.ctx.user,
      kind,
      point: { ...point },
      ...extra,
    });
  }

  /** Czasowe modyfikatory ze źródłem `perk:<id>`; ponowne nałożenie odświeża czas. */
  buff(perk: PerkId, modifiers: Buff['modifiers'], durationS: number): void {
    this.buffs.set(perk, { modifiers, remainingS: durationS });
    this.setModifiers(perk, modifiers);
    this.notify(perk, durationS);
  }

  setModifiers(perk: PerkId, modifiers: Buff['modifiers']): void {
    const source = `perk:${perk}`;
    for (const stats of this.ctx.stats) {
      stats.removeBySource(source);
      for (const modifier of modifiers) stats.add({ ...modifier, source });
    }
  }

  buffed(perk: PerkId): boolean {
    return this.buffs.has(perk);
  }

  step(dt: number): void {
    this.timeS += dt;
    for (const [perk, buff] of [...this.buffs]) {
      buff.remainingS -= dt;
      if (buff.remainingS <= 1e-9) this.endBuff(perk);
    }
    for (const [key, until] of this.hitGaps)
      if (until <= this.timeS) this.hitGaps.delete(key);
  }

  /** `true` najwyżej raz na `gapS` dla danej pary perk–cel. */
  ready(perk: PerkId, target: EntityId, gapS: number): boolean {
    const key = `${perk}:${target}`;
    if (this.hitGaps.has(key)) return false;
    this.hitGaps.set(key, this.timeS + gapS);
    return true;
  }

  heal(amount: number): number {
    const { health } = this.ctx;
    const before = health.current;
    health.heal(amount);
    const healed = health.current - before;
    if (healed > 0) this.emitHealth();
    return healed;
  }

  emitHealth(): void {
    const { health, bus, user } = this.ctx;
    bus.emit('health_changed', {
      id: user,
      current: health.current,
      max: health.max,
    });
  }

  /** Czy ściana nie dzieli dwóch punktów. */
  clear(from: Vec3, to: Vec3): boolean {
    const reach = distance(from, to);
    if (reach <= 1e-6) return true;
    const wall = this.ctx.castWall(
      from,
      scale(sub(to, from), 1 / reach),
      reach,
    );
    return wall === null || wall >= reach - 1e-6;
  }

  target(id: EntityId): PerkTarget | undefined {
    return this.ctx.targets().find((target) => target.id === id);
  }

  alive(): PerkTarget[] {
    const { damage, user } = this.ctx;
    return this.ctx
      .targets()
      .filter(
        ({ id }) => damage.canDamage(user, id) && !damage.health(id)?.dead,
      );
  }

  /** Najbliżsi żywi wrogowie od punktu. */
  nearest(from: Vec3, rangeM: number, skip: EntityId): PerkTarget[] {
    return this.alive()
      .filter(
        ({ id, position }) => id !== skip && distance(from, position) <= rangeM,
      )
      .sort(
        (a, b) =>
          distance(from, a.position) - distance(from, b.position) ||
          a.id - b.id,
      );
  }

  /** Iskra z trafionego celu na najbliższego widocznego sąsiada; ułamek już zadanych obrażeń. */
  arc(
    perk: 'resSplit' | 'gunArcRelay',
    hit: DamageDealt,
    tags: readonly string[],
  ): void {
    const params = this.get(perk);
    if (!params) return;
    const from = this.target(hit.target)?.position ?? hit.point;
    if (!from) return;
    const next = this.nearest(from, params.rangeM, hit.target).find((target) =>
      this.clear(from, target.position),
    );
    if (!next || !this.ready(perk, hit.target, params.cooldownS)) return;
    this.show(perk, 'arc', next.position, { from: { ...from } });
    this.notify(perk);
    this.ctx.damage.deal(next.id, {
      amount: hit.amount * params.damage,
      source: this.ctx.user,
      ...(hit.powerId ? { powerId: hit.powerId } : {}),
      ...(hit.weaponId ? { weaponId: hit.weaponId } : {}),
      tags: [...tags, DERIVED_DAMAGE_TAG, SYNERGY_TAG, PERK_TAG],
      point: { ...next.position },
      dir: normalize(sub(next.position, from)),
    });
  }

  /** Wybuch perka: promień ze `Stats`, ściany chronią, gracz i drużyna bezpieczni. */
  blast(
    perk: PerkId,
    point: Vec3,
    options: {
      damage: number;
      radiusM: number;
      tags: readonly string[];
      knockback?: number;
      statuses?: readonly StatusApplication[];
      powerId?: string;
      /** Zdarzenie `explosion` (obraz i dźwięk wybuchu); bez niego sam efekt perka. */
      explosion?: boolean;
    },
  ): void {
    const { damage, user, bus } = this.ctx;
    const center = { ...point };
    const explosive = options.explosion ?? true;
    const tags = [
      ...options.tags,
      ...(explosive ? ['#explosion'] : []),
      SYNERGY_TAG,
      PERK_TAG,
    ];
    const radiusM = explosive
      ? blastRadius(options.radiusM, damage.stats(user))
      : options.radiusM;
    for (const target of this.alive()) {
      const reach = distance(center, target.position);
      if (reach > radiusM || !this.clear(center, target.position)) continue;
      damage.deal(target.id, {
        amount: options.damage,
        source: user,
        tags,
        point: { ...target.position },
        ...(reach > 1e-6
          ? { dir: normalize(sub(target.position, center)) }
          : {}),
        ...(options.knockback ? { knockback: options.knockback } : {}),
        ...(options.statuses ? { statuses: options.statuses } : {}),
        ...(options.powerId ? { powerId: options.powerId } : {}),
      });
    }
    this.show(perk, 'burst', center, { radiusM });
    if (explosive)
      bus.emit('explosion', { point: center, radiusM, owner: user, tags });
  }

  /** Zdejmuje wszystko, co perki nałożyły na statystyki. */
  reset(): void {
    for (const perk of [...this.buffs.keys()]) this.endBuff(perk);
    this.notified.clear();
    this.hitGaps.clear();
  }

  private endBuff(perk: PerkId): void {
    this.buffs.delete(perk);
    this.setModifiers(perk, []);
    this.notify(perk, 0);
  }
}

/** Trafienie albo zabójstwo spellem gracza (także tik statusu, który spell nałożył). */
export function bySpell(event: { powerId?: string }): boolean {
  return event.powerId !== undefined;
}

export function isTick(tags: readonly string[]): boolean {
  return tags.includes('#status');
}

/** Bezpośrednie trafienie bronią palną: bez tików statusów, synergii i innych perków. */
export function byGun(event: {
  weaponId?: string;
  tags: readonly string[];
}): boolean {
  return (
    event.weaponId !== undefined &&
    event.tags.includes('#gun') &&
    !isTick(event.tags) &&
    !event.tags.includes(SYNERGY_TAG)
  );
}
