import type { EntityId, EventBus, GameEvents } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { StatModifier } from '../../core/stats';
import type { Enemy, EnemyDependencies } from '../types';
import { trait, type Trait } from './traitSchema';

export interface TraitHooks {
  drainEnergy?: (amount: number) => void;
  reinforce?: (enemy: string, point: Vec3) => EntityId | null;
}
function near(a: Vec3, b: Vec3, r: number) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 <= r * r;
}

export function traitModifiers(ids: readonly string[]): StatModifier[] {
  return ids.flatMap((id) => {
    const t = trait(id);
    return [
      ...(t.modifiers ?? []),
      {
        stat: 'maxHealth' as const,
        type: 'mult' as const,
        value: t.healthMult,
        source: 'trait:' + id,
      },
    ];
  });
}

class ActiveTrait {
  elapsed = 0;
  pending = false;
  spent = false;
  dead = false;
  age = 0;
  readonly links: Enemy[] = [];
  readonly point: Vec3;
  private readonly aura: StatModifier;
  constructor(
    readonly enemy: Enemy,
    readonly def: Trait,
    private bus: EventBus,
    private deps: EnemyDependencies,
    private hooks: TraitHooks,
  ) {
    this.point = { ...enemy.current.position };
    this.aura = {
      stat: 'damageTaken',
      type: 'mult',
      value: def.effect.kind === 'commander' ? def.effect.mult : 1,
      source: 'commander:' + enemy.id,
    };
  }
  get id() {
    return this.enemy.id;
  }
  get hp() {
    return this.deps.damage.health(this.id);
  }
  get shield() {
    return this.deps.support?.shieldBy(this.id);
  }
  emit(phase: GameEvents['enemy_trait']['phase']) {
    this.bus.emit('enemy_trait', { id: this.id, trait: this.def.id, phase });
  }
  onSpawn() {
    this.emit('spawned');
    if (this.def.effect.kind === 'warded') this.restore();
  }
  private hit = () => {
    this.elapsed = 0;
  };
  private restore() {
    const e = this.def.effect,
      h = this.hp;
    if (e.kind !== 'warded' || !h) return;
    if (this.shield) {
      this.deps.support?.refillShield(this.id);
      return;
    }
    this.deps.support?.grantShield(
      this.id,
      this.id,
      h.max * e.fraction,
      this.hit,
    );
  }
  broken() {
    const e = this.def.effect;
    if (e.kind !== 'warded' || this.dead) return;
    this.hit();
    this.deps.statuses?.apply?.(
      this.id,
      { id: 'stunned', durationS: e.stunS },
      null,
    );
    this.emit('broken');
  }
  interrupt() {
    if (this.pending && this.def.effect.kind === 'beacon') {
      this.pending = false;
      this.emit('broken');
    }
  }
  private warn(kind: string, durationS: number) {
    this.pending = true;
    this.elapsed = 0;
    Object.assign(this.point, this.enemy.current.position);
    this.emit('telegraph');
    this.bus.emit('enemy_telegraph', {
      id: this.id,
      kind,
      durationS,
      point: this.point,
    });
  }
  onDamaged() {
    if (!this.pending) this.elapsed = 0;
    const e = this.def.effect,
      h = this.hp;
    if (
      e.kind === 'beacon' &&
      !this.spent &&
      h &&
      !h.dead &&
      h.current <= h.max * e.threshold
    ) {
      this.spent = true;
      this.warn('summon', e.delayS);
    }
  }
  onDealt() {
    const e = this.def.effect,
      h = this.hp;
    if (e.kind !== 'leech' || !h || h.dead) return;
    this.hooks.drainEnergy?.(e.energy);
    h.heal(h.max * e.fraction);
    this.emit('triggered');
  }
  clear() {
    for (const ally of this.links) ally.stats?.removeBySource(this.aura.source);
    this.links.length = 0;
    if (this.def.effect.kind === 'warded')
      this.deps.support?.dropShield(this.id);
  }
  onDeath() {
    this.dead = true;
    this.interrupt();
    this.clear();
    const e = this.def.effect;
    if (e.kind === 'volatile') this.warn('fuse', e.delayS);
  }
  private protect(radius: number, all: readonly Enemy[]) {
    const pos = this.enemy.current.position;
    for (let i = this.links.length - 1; i >= 0; i--) {
      const a = this.links[i]!;
      if (
        a.removed ||
        a.current.state === 'dead' ||
        !near(pos, a.current.position, radius)
      ) {
        a.stats?.removeBySource(this.aura.source);
        this.links[i] = this.links[this.links.length - 1]!;
        this.links.pop();
      }
    }
    for (const a of all) {
      if (
        a !== this.enemy &&
        a.stats &&
        !a.removed &&
        a.current.state !== 'dead' &&
        !this.links.includes(a) &&
        near(pos, a.current.position, radius)
      ) {
        a.stats.add(this.aura);
        this.links.push(a);
      }
    }
  }
  step(dt: number, all: readonly Enemy[]) {
    const e = this.def.effect;
    this.age += dt;
    this.elapsed += dt;
    if (this.dead) {
      if (
        e.kind === 'volatile' &&
        this.pending &&
        this.elapsed + 1e-9 >= e.delayS
      ) {
        this.pending = false;
        this.emit('triggered');
        const player = this.deps.getTarget();
        if (player && near(player.position, this.point, e.radiusM))
          this.deps.damage.deal(player.id, {
            source: null,
            amount: e.playerDamage,
            // Drugi znacznik czyta tylko raport śmierci: to wybuch elity, nie podłoże.
            tags: ['#hazard', '#eliteBlast'],
          });
        for (const a of all)
          if (
            a.id !== this.id &&
            near(a.current.position, this.point, e.radiusM)
          )
            this.deps.damage.deal(a.id, {
              source: null,
              amount: e.enemyDamage,
              tags: ['#hazard'],
            });
      }
      return;
    }
    const h = this.hp;
    if (!h || h.dead) return;
    switch (e.kind) {
      case 'selfRepair':
        if (this.elapsed > e.delayS && h.current < h.max * e.cap) {
          if (this.elapsed - dt <= e.delayS) this.emit('triggered');
          h.heal(
            Math.min(
              h.max * e.cap - h.current,
              h.max * e.rate * Math.min(dt, this.elapsed - e.delayS),
            ),
          );
        }
        break;
      case 'warded':
        if (
          this.elapsed + 1e-9 >= e.delayS &&
          (!this.shield || this.shield.hp < this.shield.maxHp)
        ) {
          this.restore();
          this.elapsed = 0;
          this.emit('triggered');
        }
        break;
      case 'commander':
        this.protect(e.radiusM, all);
        break;
      case 'beacon':
        if (!this.pending) break;
        if (
          this.enemy.current.state === 'stunned' ||
          this.deps.statuses?.has(this.id, 'stunned')
        ) {
          this.interrupt();
          break;
        }
        if (this.elapsed + 1e-9 >= e.delayS) {
          this.pending = false;
          const points = this.deps.spawnPoints;
          for (let i = 0; i < e.count; i++) {
            const point = points?.length
              ? points[i % points.length]!
              : this.enemy.current.position;
            const id = this.hooks.reinforce?.(e.enemy, point);
            if (id == null) break;
            this.bus.emit('trait_reinforcement', { id });
          }
          this.emit('triggered');
        }
    }
  }
}

export class TraitSystem {
  readonly active: ActiveTrait[] = [];
  private readonly off: (() => void)[];
  constructor(
    private bus: EventBus,
    private deps: EnemyDependencies,
    private hooks: TraitHooks,
  ) {
    this.off = [
      bus.on('damage_dealt', (d) => {
        if (d.amount <= 0) return;
        for (const a of this.active) {
          if (a.dead) continue;
          if (a.id === d.target) a.onDamaged();
          if (
            a.id === d.source &&
            !d.blocked &&
            !d.tags.includes('#status') &&
            d.target === deps.getTarget()?.id
          )
            a.onDealt();
        }
      }),
      bus.on('enemy_killed', ({ id }) => {
        for (const a of this.active) if (a.id === id && !a.dead) a.onDeath();
      }),
      bus.on('enemy_stunned', ({ id }) => {
        for (const a of this.active) if (a.id === id) a.interrupt();
      }),
      bus.on('enemy_shield_down', ({ id, sourceId, reason }) => {
        if (id === sourceId && reason === 'broken')
          for (const a of this.active) if (a.id === id) a.broken();
      }),
    ];
  }
  spawn(enemy: Enemy, ids: readonly string[]) {
    enemy.traits = ids;
    for (const id of ids) {
      const a = new ActiveTrait(
        enemy,
        trait(id),
        this.bus,
        this.deps,
        this.hooks,
      );
      this.active.push(a);
      a.onSpawn();
    }
  }
  step(dt: number, all: readonly Enemy[]) {
    if (dt <= 0) return;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i]!;
      a.step(dt, all);
      if (!a.pending && (a.dead || a.enemy.removed)) {
        a.clear();
        this.active[i] = this.active[this.active.length - 1]!;
        this.active.pop();
      }
    }
  }
  hasBlast() {
    for (const a of this.active) if (a.dead && a.pending) return true;
    return false;
  }
  query() {
    return this.active.map((a) => ({
      id: a.id,
      trait: a.def.id,
      elapsed: a.elapsed,
      pending: a.pending,
      spent: a.spent,
      dead: a.dead,
      shield: a.shield?.hp ?? 0,
      protected: a.links.map((x) => x.id),
    }));
  }
  clear() {
    for (const a of this.active) a.clear();
    this.active.length = 0;
  }
  dispose() {
    this.clear();
    for (const off of this.off) off();
  }
}
