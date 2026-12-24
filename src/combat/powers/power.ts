import type { EntityId, EventBus, PowerEffectKind } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import type { DamageSystem } from '../damage';
import type { ProjectileSystem } from '../weapons/projectiles';
import type { PlayerEnergy } from './energy';
import type { PowerDefinition } from './powerSchema';
import type { PushTarget } from './push';
import type { GrabPhysics } from '../../physics/grabPhysics';
import type { StatusQuery } from '../status/statusSystem';
import type { PowerWorld } from './powerWorld';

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

/** Warunki jednego rzucenia po perkach; `commit` rozlicza je dopiero po pobraniu energii. */
export interface CastTerms {
  energy: number;
  strength: number;
  commit(): void;
}

/** Perki talentów zmieniające koszt i siłę spelli (`PerkSystem`). */
export interface SpellPerks {
  terms(power: PowerBase): CastTerms;
}

export interface PowerDeps {
  perks?: SpellPerks;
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
  /** Ruch gracza i nawigacja pokoju: teleporty, przywołańcy, punkt studni. */
  world?: PowerWorld;
  /** Rodzaj encji, np. `boss` (krótsze ogłuszenie). */
  kindOf?(id: EntityId): string | undefined;
  /** Żywi sojusznicy gracza (Leczenie). */
  friends?(): readonly { id: EntityId; position: Vec3 }[];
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

  step(dt: number, input: PowerInput, worldDt = dt): void {
    if (input.pressed) this.queued = true;
    if (!(dt > 0)) return;
    if (this.cooldownS > 0 && this.cooldownRuns(dt))
      this.cooldownS = Math.max(0, this.cooldownS - dt);
    this.stepEffect(dt, input);
    if (worldDt > 0) this.stepWorld(worldDt);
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
    const terms = this.deps.perks?.terms(this);
    if (!energy.spend(terms?.energy ?? this.def.cost)) {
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
    terms?.commit();
    return this.activate(terms?.strength);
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

  /** Czy odnowienie biegnie w tym kroku (Leczenie: tylko w walce). */
  protected cooldownRuns(dt: number): boolean {
    return dt >= 0;
  }

  /** Efekty żyjące w czasie świata (przywołańcy, studnia), wolniejsze w Skupieniu. */
  protected stepWorld(worldDt: number): void {
    void worldDt;
  }

  protected deny(reason: 'out_of_range' | 'full_health' | 'no_space'): false {
    this.deps.bus.emit('power_denied', {
      power: this.def.id,
      user: this.deps.owner,
      reason,
    });
    return false;
  }

  /** Czas trwania na HUD; 0 = koniec. */
  protected emitActive(remainingS: number): void {
    this.deps.bus.emit('power_active', {
      power: this.def.id,
      user: this.deps.owner,
      remainingS,
    });
  }

  /** Chwila warta obrazu i dźwięku. */
  protected emitEffect(
    effect: PowerEffectKind,
    point: Vec3,
    extra: { dir?: Vec3; radiusM?: number } = {},
  ): void {
    this.deps.bus.emit('power_effect', {
      power: this.def.id,
      user: this.deps.owner,
      effect,
      point: { ...point },
      ...extra,
    });
  }

  protected shake(intensity: number, durationS: number): void {
    this.deps.bus.emit('camera_shake', { intensity, durationS, dir: null });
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
