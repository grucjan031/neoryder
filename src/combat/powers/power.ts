import type { EntityId, EventBus } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import type { DamageSystem } from '../damage';
import type { ProjectileSystem } from '../weapons/projectiles';
import type { PlayerEnergy } from './energy';
import type { PowerDefinition } from './powerSchema';
import type { PushTarget } from './push';
import type { GrabPhysics } from '../../physics/grabPhysics';
import type { StatusQuery } from '../status/statusSystem';

export interface PowerInput {
  pressed: boolean;
  held: boolean;
  released: boolean;
}

export interface Power {
  readonly def: PowerDefinition;
  readonly cooldownRemaining: number;
  readonly active: boolean;
  step(dt: number, input: PowerInput, worldDt?: number): void;
  interrupt?(): void;
  reset(): void;
}

export interface PowerDeps {
  owner: EntityId;
  bus: EventBus;
  tuning: Tuning;
  damage: DamageSystem;
  energy: PlayerEnergy;
  aim(): { origin: Vec3; dir: Vec3 };
  targets(): readonly PushTarget[];
  castWall(origin: Vec3, dir: Vec3, maxDistance: number): number | null;
  projectiles?: ProjectileSystem;
  grab?: GrabPhysics;
  statuses?: StatusQuery;
}

export type PowerFactory = (def: PowerDefinition, deps: PowerDeps) => Power;

/** Wspólny koszt, odnowienie i bufor wciśnięcia podczas hitstopu. */
export abstract class PowerBase<
  Definition extends PowerDefinition = PowerDefinition,
> implements Power {
  private cooldownS = 0;
  private queued = false;
  onCast?: () => void;

  get coreContext(): Pick<PowerDeps, 'owner' | 'energy' | 'bus'> {
    return this.deps;
  }

  constructor(
    readonly def: Definition,
    protected readonly deps: PowerDeps,
  ) {}

  get cooldownRemaining(): number {
    return this.cooldownS;
  }

  get active(): boolean {
    return false;
  }

  step(dt: number, input: PowerInput): void {
    if (input.pressed) this.queued = true;
    if (!(dt > 0)) return;
    this.cooldownS = Math.max(0, this.cooldownS - dt);
    this.stepEffect(dt, input);
    if (this.queued) {
      this.queued = false;
      this.use();
    }
  }

  reset(): void {
    this.cooldownS = 0;
    this.queued = false;
    this.resetEffect();
  }

  interrupt(): void {
    this.queued = false;
    this.resetEffect();
  }

  /** Liczba trafień lub null przy odmowie; zachowuje API Pchnięcia z F1. */
  use(): number | null {
    const { owner, bus, energy } = this.deps;
    if (this.deps.statuses?.has(owner, 'jammed')) {
      bus.emit('power_denied', {
        power: this.def.id,
        user: owner,
        reason: 'jammed',
      });
      return null;
    }
    if (this.cooldownS > 0) {
      bus.emit('power_denied', {
        power: this.def.id,
        user: owner,
        reason: 'cooldown',
      });
      return null;
    }
    if (!this.canActivate()) return null;
    if (!energy.spend(this.def.cost)) {
      bus.emit('power_denied', {
        power: this.def.id,
        user: owner,
        reason: 'no_energy',
      });
      return null;
    }
    if (this.cooldownOnActivation) this.startCooldown();
    bus.emit('power_used', { power: this.def.id, user: owner });
    this.onCast?.();
    return this.activate();
  }

  repeat(strength: number): void {
    this.activate(strength);
  }

  reduceCooldown(seconds: number): void {
    this.cooldownS = Math.max(0, this.cooldownS - seconds);
    this.emitCooldown();
  }

  protected canActivate(): boolean {
    return true;
  }

  protected get cooldownOnActivation(): boolean {
    return true;
  }

  protected get activationQueued(): boolean {
    return this.queued;
  }

  protected startCooldown(): void {
    this.cooldownS = this.def.cooldownS;
    this.emitCooldown();
  }

  private emitCooldown(): void {
    this.deps.bus.emit('power_cooldown', {
      power: this.def.id,
      user: this.deps.owner,
      cooldownS: this.cooldownS,
    });
  }

  protected abstract activate(strength?: number): number;
  protected abstract stepEffect(dt: number, input: PowerInput): void;
  protected abstract resetEffect(): void;
}
