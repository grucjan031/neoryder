import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { directionInCone, normalize } from '../../core/math';
import { PowerBase } from './power';
import type { StatusApplication } from '../damage/types';
import type { ConePowerDefinition } from './powerSchema';

interface PendingSlam {
  strength: number;
  target: EntityId;
  remainingS: number;
  point: Vec3;
  dir: Vec3;
}

export class ConePower extends PowerBase<ConePowerDefinition> {
  private readonly pending: PendingSlam[] = [];
  private readonly echoes: { delayS: number; strength: number }[] = [];

  protected override stepEffect(dt: number): void {
    this.stepSlams(dt);
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const echo = this.echoes[i]!;
      echo.delayS -= dt;
      if (echo.delayS > 1e-9) continue;
      this.echoes.splice(i, 1);
      this.emitEffect('pulse', this.deps.aim().origin, {
        radiusM: this.def.range,
      });
      this.wave(echo.strength);
    }
  }

  protected override resetEffect(): void {
    this.pending.length = 0;
    this.echoes.length = 0;
  }

  protected override activate(strength = 1): number {
    const { echoWaves } = this.def;
    for (let i = 1; i <= (echoWaves?.count ?? 0); i++)
      this.echoes.push({
        delayS: echoWaves!.delayS * i,
        strength: strength * echoWaves!.strength ** i,
      });
    return this.wave(strength);
  }

  private statusesFor(id: EntityId): readonly StatusApplication[] | undefined {
    const { statuses } = this.def;
    if (!statuses || this.deps.kindOf?.(id) !== 'boss') return statuses;
    const scale = this.deps.tuning.powers.bossShareScale;
    return statuses.map((status) => ({
      ...status,
      durationS: status.durationS * scale,
    }));
  }

  private wave(strength: number): number {
    const { owner } = this.deps;
    const knockback = this.def.knockback * strength;
    this.deps.bus.emit('camera_shake', {
      intensity: this.deps.tuning.powers.pushShake,
      durationS: this.def.shakeDurationS,
      dir: null,
    });

    const { origin, dir } = this.deps.aim();
    const forward = normalize(dir);
    const cosHalf = Math.cos(((this.def.coneAngleDeg / 2) * Math.PI) / 180);
    if (this.def.id === 'push' && this.def.knockback > 0)
      this.deps.bus.emit('resonance_push', {
        origin,
        forward,
        cosHalf,
        range: this.def.range,
        knockback,
        lift: this.def.knockbackLift,
      });
    let hits = 0;
    for (const target of this.deps.targets()) {
      const away = directionInCone(
        target.position,
        origin,
        forward,
        this.def.range,
        cosHalf,
      );
      if (!away) continue;
      // Odrzut głównie poziomy, lekko w górę — czytelny lot.
      const push = normalize({
        x: away.x,
        y: Math.max(this.def.knockbackLift, away.y),
        z: away.z,
      });
      const dealt = this.deps.damage.deal(target.id, {
        amount: this.def.damage * strength,
        powerId: this.def.id,
        source: owner,
        tags: this.def.tags,
        point: target.position,
        dir: push,
        knockback,
        ...(this.def.statuses ? { statuses: this.statusesFor(target.id) } : {}),
      });
      if (
        dealt <= 0 &&
        !this.deps.damage.canDamage(owner, target.id, this.def.tags)
      )
        continue;
      hits++;
      if (target.physical) continue;
      const flat = normalize({ x: push.x, y: 0, z: push.z });
      const wall =
        flat.x === 0 && flat.z === 0
          ? null
          : this.deps.castWall(target.position, flat, this.def.wallSlamRange);
      if (wall !== null && this.def.knockback > 0)
        this.pending.push({
          target: target.id,
          remainingS: wall / knockback,
          strength,
          point: {
            x: target.position.x + flat.x * wall,
            y: target.position.y,
            z: target.position.z + flat.z * wall,
          },
          dir: flat,
        });
    }
    if (hits > 0)
      this.deps.bus.emit('hitstop', {
        ms: this.deps.tuning.powers.pushHitstopMs,
      });
    return hits;
  }

  private stepSlams(dt: number): void {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const slam = this.pending[i] as PendingSlam;
      slam.remainingS -= dt;
      if (slam.remainingS > 0) continue;
      this.pending.splice(i, 1);
      this.deps.damage.deal(slam.target, {
        amount: this.def.wallSlamDamage * slam.strength,
        powerId: this.def.id,
        source: this.deps.owner,
        tags: [...this.def.tags, '#wall'],
        point: slam.point,
        dir: slam.dir,
      });
    }
  }
}
