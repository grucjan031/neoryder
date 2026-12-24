import type { Vec3 } from '../../core/math';
import { distance, dot, normalize, scale, sub } from '../../core/math';
import { PIERCE_BLOCK_TAG } from '../damage/types';
import type { ProjectileHit } from '../weapons/projectiles';
import type { PowerDeps, PowerInput } from './power';
import type { BarrierPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

export interface BarrierRipple {
  /** Kierunek od środka kopuły do uderzenia. */
  dir: Vec3;
  ageS: number;
}

const RIPPLES = 6;

/**
 * Bariera: kopuła wokół gracza. Wrogie pociski gasną na jej powierzchni, od poziomu 2 wracają
 * do strzelców, na poziomie 3 kopuła na końcu wybucha. Własne pociski przechodzą. Ciosy wręcz
 * i ciężkie ataki obszarowe też: kopuła nie zastępuje uniku.
 */
export class BarrierPower extends SpellPower<BarrierPowerDefinition> {
  private remainingS = 0;
  private freeTailS = 0;
  private flashS = 0;
  private blockedShots = 0;
  private readonly hits: BarrierRipple[] = [];
  private offInterceptor: (() => void) | null = null;
  private offGuard: (() => void) | null = null;

  constructor(def: BarrierPowerDefinition, deps: PowerDeps) {
    super(def, deps);
    if (!deps.projectiles) throw new Error('Bariera wymaga ProjectileSystem.');
  }

  override get active(): boolean {
    return this.remainingS > 0;
  }

  get remaining(): number {
    return this.remainingS;
  }

  get reflectionFlashS(): number {
    return this.flashS;
  }

  /** Ślady uderzeń na kopule (obraz). */
  get ripples(): readonly BarrierRipple[] {
    return this.hits;
  }

  override use(): number | null {
    return this.active ? null : super.use();
  }

  override step(dt: number, input: PowerInput, worldDt = dt): void {
    super.step(
      dt,
      { ...input, pressed: input.pressed && !this.active },
      worldDt,
    );
  }

  protected override activate(): number {
    this.blockedShots = 0;
    this.deploy(this.def.durationS);
    this.emitEffect('open', this.center(), { radiusM: this.def.radiusM });
    return 0;
  }

  override repeat(strength: number): void {
    const extra = this.def.durationS * strength;
    this.deploy(this.remainingS + extra);
    this.freeTailS += extra;
  }

  grant(durationS: number): void {
    this.deploy(durationS);
  }

  deploy(durationS: number): void {
    this.remainingS = Math.max(this.remainingS, durationS);
    this.offInterceptor ??= this.deps.projectiles!.addInterceptor((hit) =>
      this.intercept(hit),
    );
    // Promień lasera zatrzymuje się na kopule; ciężkie ataki bossów przechodzą.
    this.offGuard ??= this.deps.damage.addGuard(this.deps.owner, (info) =>
      this.active &&
      info.tags.includes('#laser') &&
      !info.tags.includes(PIERCE_BLOCK_TAG) &&
      !info.tags.includes('#hazard')
        ? 0
        : 1,
    );
    this.emitActive(this.remainingS);
  }

  protected override stepEffect(dt: number): void {
    this.flashS = Math.max(0, this.flashS - dt);
    for (let i = this.hits.length - 1; i >= 0; i--) {
      this.hits[i]!.ageS += dt;
      if (this.hits[i]!.ageS > 0.5) this.hits.splice(i, 1);
    }
    if (!this.active) return;
    this.sweep();
    if (!this.active) return;
    this.remainingS = Math.max(0, this.remainingS - dt);
    this.freeTailS = Math.min(this.freeTailS, this.remainingS);
    if (this.remainingS > 1e-9) return;
    const { burst } = this.def;
    const center = this.center();
    const bonus = burst
      ? Math.min(burst.maxBonus, this.blockedShots * burst.perBlocked)
      : 0;
    this.resetEffect();
    this.emitEffect('end', center, { radiusM: this.def.radiusM });
    if (burst) this.burst(center, { ...burst, damage: burst.damage + bonus });
  }

  protected override resetEffect(): void {
    const wasActive = this.active;
    this.remainingS = 0;
    this.freeTailS = 0;
    this.flashS = 0;
    this.blockedShots = 0;
    this.hits.length = 0;
    this.offInterceptor?.();
    this.offInterceptor = null;
    this.offGuard?.();
    this.offGuard = null;
    if (wasActive) this.emitActive(0);
  }

  private center(): Vec3 {
    return this.deps.world?.body().position ?? this.deps.aim().origin;
  }

  /** Pociski, które wleciały pod kopułę i lecą do środka. */
  private sweep(): void {
    const projectiles = this.deps.projectiles!;
    const center = this.center();
    projectiles.forEachActive((id, position, dir, team) => {
      if (team !== 'enemy' || !this.active) return;
      const toCenter = sub(center, position);
      if (
        distance(center, position) > this.def.radiusM ||
        dot(toCenter, dir) <= 0
      )
        return;
      const point = { ...position };
      const heading = { ...dir };
      const shooter = projectiles.ownerOf(id);
      this.stop(id, shooter, point, heading);
    });
  }

  private intercept(hit: ProjectileHit): boolean {
    if (!this.active || hit.target !== this.deps.owner || hit.team !== 'enemy')
      return false;
    return this.stop(hit.projectile, hit.owner, hit.point, hit.dir);
  }

  private stop(
    projectile: number,
    shooterId: number | null,
    point: Vec3,
    dir: Vec3,
  ): boolean {
    const incoming = scale(normalize(dir), -1);
    if (this.def.arcDeg < 360) {
      const cosHalf = Math.cos((this.def.arcDeg * Math.PI) / 360);
      if (dot(normalize(this.deps.aim().dir), incoming) < cosHalf - 1e-9)
        return false;
    }
    if (
      this.def.costPerReflect > 0 &&
      this.remainingS > this.freeTailS &&
      !this.deps.energy.spend(this.def.costPerReflect)
    ) {
      this.resetEffect();
      return false;
    }
    this.blockedShots++;
    this.flashS = this.deps.tuning.powers.barrierFlashS;
    if (this.hits.length >= RIPPLES) this.hits.shift();
    this.hits.push({ dir: incoming, ageS: 0 });
    this.emitEffect('block', point, { dir: incoming });
    if (!this.def.reflect) {
      this.deps.projectiles!.dissolve(projectile);
      return true;
    }
    const shooter = this.deps.targets().find(({ id }) => id === shooterId);
    const toShooter = shooter ? sub(shooter.position, point) : incoming;
    this.deps.projectiles!.reflect(
      projectile,
      this.deps.owner,
      'player',
      Math.hypot(toShooter.x, toShooter.y, toShooter.z) > 0
        ? toShooter
        : incoming,
      { powerId: this.def.id },
    );
    return true;
  }
}
