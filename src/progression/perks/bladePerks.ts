import type { DamageInfo } from '../../combat/damage/types';
import { PIERCE_BLOCK_TAG } from '../../combat/damage/types';
import type { BladePerks, WaveSpec } from '../../combat/melee/plasmaBlade';
import type { EntityId, GameEvents } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { add, distance, dot, normalize, scale, sub } from '../../core/math';
import type { DamageDealt, EnemyKilled, PerkRuntime } from './runtime';
import { PERK_TAG } from './runtime';

const SUNDERED = 'sundered';
/** Najgłębsza podłoga pod graczem, po której biegnie jeszcze Wstrząs (m). */
const QUAKE_DROP_M = 2.5;
/** Fala Wstrząsu sprawdza ściany na tej wysokości nad podłogą (m). */
const QUAKE_SIGHT_M = 0.8;

interface Quake {
  delayS: number;
  origin: Vec3 | null;
  radiusM: number;
  hit: Set<EntityId>;
}

/** Perki zakładki Walka wręcz. */
export class MeleePerks implements BladePerks {
  private riposte: { untilS: number; swinging: boolean } | null = null;
  private readonly homing: { projectile: EntityId; target: EntityId }[] = [];
  private stacks = 0;
  private rhythmS = 0;
  private dash: { from: Vec3; leftS: number; hit: Set<EntityId> } | null = null;
  private killTimes: number[] = [];
  private readonly quakes: Quake[] = [];
  private saved = false;
  private saveBlast = false;
  private invulnS = 0;

  constructor(private readonly rt: PerkRuntime) {}

  get parryWindow(): number {
    return 1 + (this.rt.get('melPerfectParry')?.window ?? 0);
  }
  get blockDamage(): number {
    return 1 - (this.rt.get('melHardGuard')?.reduction ?? 0);
  }
  get blockEnergy(): number {
    return 1 - (this.rt.get('melHardGuard')?.energy ?? 0);
  }
  get throwReturn(): number {
    return this.rt.get('melBoomerang')?.damage ?? 0;
  }

  comboWave(strikeDamage: number): WaveSpec | null {
    const wave = this.rt.get('melBladeWave');
    if (!wave) return null;
    this.rt.notify('melBladeWave');
    return {
      damage: strikeDamage * wave.damage,
      rangeM: wave.rangeM,
      speed: wave.speed,
      widthM: wave.widthM,
      heavy: false,
    };
  }

  /** Dla `ExecuteSystem`. */
  readonly execution = (): { threshold: number; invulnS: number } | null =>
    this.rt.get('melExecutioner');

  /** Odporność po ocaleniu; scena dokłada ją do nietykalności gracza. */
  get invulnerable(): boolean {
    return this.invulnS > 0;
  }

  /** Śmiertelny cios: `true`, gdy Nieśmiertelny zostawia 1 punkt zdrowia. */
  readonly lastStand = (): boolean => {
    const undying = this.rt.get('melUndying');
    if (!undying || this.saved) return false;
    this.saved = this.saveBlast = true;
    this.invulnS = undying.invulnS;
    return true;
  };

  /** Arena nie ma kolejnych pokoi, więc ratunek wraca co `arenaWaves` fal. */
  waveCleared(wave: number): void {
    const waves = this.rt.get('melUndying')?.arenaWaves;
    if (waves && wave % waves === 0) this.saved = false;
  }

  outgoing(target: EntityId, hit: DamageInfo): number {
    let value = 1;
    const riposte = this.rt.get('melRiposte');
    if (riposte && this.riposte?.swinging && hit.tags.includes('#bladeCut')) {
      value *= 1 + riposte.damage;
      this.rt.notify('melRiposte');
    }
    // Pęknięty pancerz: odporność z danych wroga nie działa na ciosy gracza.
    if (
      this.rt.get('melTitanArm') &&
      this.rt.ctx.statuses.has(target, SUNDERED)
    ) {
      const resistance = this.rt.ctx.damage.resistance(target, hit.tags);
      if (resistance > 0 && resistance < 1) value /= resistance;
    }
    return value;
  }

  swung({ stage }: GameEvents['melee_swing']): void {
    if (this.riposte) {
      if (this.riposte.swinging || this.rt.timeS > this.riposte.untilS)
        this.riposte = null;
      else this.riposte.swinging = true;
    }
    if (stage === 'heavy' && this.rt.get('melQuake'))
      this.quakes.push({
        delayS: this.rt.ctx.tuning.melee.heavyWindupS,
        origin: null,
        radiusM: 0,
        hit: new Set(),
      });
  }

  parried(): void {
    const perfect = this.rt.get('melPerfectParry');
    if (perfect) {
      this.rt.ctx.energy.add(perfect.energy);
      this.rt.notify('melPerfectParry');
    }
    const riposte = this.rt.get('melRiposte');
    if (riposte)
      this.riposte = {
        untilS: this.rt.timeS + riposte.durationS,
        swinging: false,
      };
  }

  reflected({ id, previousOwner }: GameEvents['projectile_reflected']): void {
    const back = this.rt.get('melReturnFire');
    if (!back) return;
    this.rt.ctx.projectiles.empower(id, 1 + back.damage);
    if (previousOwner !== undefined)
      this.homing.push({ projectile: id, target: previousOwner });
    this.rt.notify('melReturnFire');
  }

  dealt(event: DamageDealt): void {
    if (!event.tags.includes('#melee')) return;
    const { rt } = this;
    const rhythm = rt.get('melRhythm');
    if (rhythm && event.tags.includes('#bladeCut')) {
      this.stacks = Math.min(rhythm.stacks, this.stacks + 1);
      this.rhythmS = rhythm.durationS;
      this.applyRhythm();
      if (this.stacks === rhythm.stacks) rt.notify('melRhythm');
    }
    const titan = rt.get('melTitanArm');
    if (titan && !event.killed && event.tags.includes(PIERCE_BLOCK_TAG)) {
      rt.ctx.statuses.apply(
        event.target,
        { id: SUNDERED, durationS: titan.durationS },
        rt.ctx.user,
      );
      rt.notify('melTitanArm');
    }
  }

  killed(event: EnemyKilled): void {
    const { rt } = this;
    const pulse = rt.get('melBloodPulse');
    if (pulse && event.tags.includes('#melee') && rt.heal(pulse.health) > 0)
      rt.notify('melBloodPulse');
    if (rt.get('melThroatLeap')) {
      rt.ctx.refreshDash();
      rt.notify('melThroatLeap');
    }
    const frenzy = rt.get('melFrenzy');
    if (!frenzy) return;
    this.killTimes.push(rt.timeS);
    this.killTimes = this.killTimes.filter(
      (time) => rt.timeS - time <= frenzy.windowS,
    );
    if (this.killTimes.length < frenzy.kills) return;
    this.killTimes = [];
    rt.buff(
      'melFrenzy',
      [
        { stat: 'damage', type: 'percent', value: frenzy.damage },
        { stat: 'attackSpeed', type: 'percent', value: frenzy.attackSpeed },
        { stat: 'moveSpeed', type: 'percent', value: frenzy.moveSpeed },
      ],
      frenzy.durationS,
    );
  }

  dashed(): void {
    if (this.rt.get('melThroatLeap'))
      this.dash = {
        from: { ...this.rt.ctx.userPosition() },
        leftS: this.rt.ctx.tuning.player.dashDurationS,
        hit: new Set(),
      };
  }

  held(): void {
    this.applyRhythm();
  }

  /** Rytm przyspiesza tylko ostrze; ta sama statystyka steruje bronią palną. */
  private applyRhythm(): void {
    const rhythm = this.rt.get('melRhythm');
    this.rt.setModifiers(
      'melRhythm',
      rhythm && this.stacks > 0 && this.rt.ctx.held() === 'blade'
        ? [
            {
              stat: 'attackSpeed',
              type: 'percent',
              value: rhythm.attackSpeed * this.stacks,
            },
          ]
        : [],
    );
  }

  step(dt: number): void {
    this.invulnS = Math.max(0, this.invulnS - dt);
    if (this.stacks > 0) {
      this.rhythmS -= dt;
      if (this.rhythmS <= 0) {
        this.stacks = 0;
        this.applyRhythm();
      }
    }
    if (this.saveBlast) this.repel();
    this.stepDash(dt);
    this.stepHoming(dt);
    this.stepQuakes(dt);
  }

  private repel(): void {
    this.saveBlast = false;
    const undying = this.rt.get('melUndying');
    if (!undying) return;
    this.rt.notify('melUndying', undying.invulnS);
    this.rt.blast('melUndying', this.rt.ctx.userPosition(), {
      damage: undying.damage,
      radiusM: undying.radiusM,
      knockback: undying.knockback,
      tags: ['#melee'],
      explosion: false,
    });
  }

  private stepDash(dt: number): void {
    const { dash } = this;
    if (!dash) return;
    const leap = this.rt.get('melThroatLeap');
    const { ctx } = this.rt;
    const end = { ...ctx.userPosition() };
    const segment = sub(end, dash.from);
    const lengthSq = dot(segment, segment);
    if (leap && lengthSq > 1e-9)
      for (const target of this.rt.alive()) {
        if (dash.hit.has(target.id)) continue;
        const along = Math.min(
          1,
          Math.max(0, dot(sub(target.position, dash.from), segment) / lengthSq),
        );
        const closest = add(dash.from, scale(segment, along));
        if (
          distance(closest, target.position) > leap.radiusM ||
          !this.rt.clear(closest, target.position)
        )
          continue;
        dash.hit.add(target.id);
        ctx.damage.deal(target.id, {
          amount: leap.damage,
          source: ctx.user,
          tags: ['#melee', PERK_TAG],
          point: { ...target.position },
          dir: normalize(segment),
        });
      }
    dash.from = end;
    dash.leftS -= dt;
    if (dash.leftS <= -1e-9) this.dash = null;
  }

  private stepHoming(dt: number): void {
    const back = this.rt.get('melReturnFire');
    for (let i = this.homing.length - 1; i >= 0; i--) {
      const { projectile, target } = this.homing[i]!;
      const body = this.rt.target(target);
      // Środek ciała zasłaniają ręce trzymające broń; pocisk ma dojść w tors.
      const lift = this.rt.ctx.tuning.melee.returnAimLift;
      if (
        !back ||
        !body ||
        !this.rt.ctx.projectiles.steer(
          projectile,
          {
            ...body.position,
            y: body.position.y + (body.position.y - body.footY) * lift,
          },
          back.turnRadS * dt,
        )
      )
        this.homing.splice(i, 1);
    }
  }

  private stepQuakes(dt: number): void {
    const params = this.rt.get('melQuake');
    const { ctx } = this.rt;
    for (let i = this.quakes.length - 1; i >= 0; i--) {
      const quake = this.quakes[i]!;
      if (!params) {
        this.quakes.splice(i, 1);
        continue;
      }
      if (!quake.origin) {
        quake.delayS -= dt;
        if (quake.delayS > 1e-9) continue;
        const from = ctx.userPosition();
        const drop = ctx.castWall(from, { x: 0, y: -1, z: 0 }, QUAKE_DROP_M);
        // W powietrzu nie ma ziemi, która poniosłaby falę.
        if (drop === null) {
          this.quakes.splice(i, 1);
          continue;
        }
        quake.origin = { ...from, y: from.y - drop };
        this.rt.notify('melQuake');
        this.rt.show('melQuake', 'ring', quake.origin, {
          radiusM: params.radiusM,
          durationS: params.radiusM / params.speed,
        });
      }
      const { origin } = quake;
      quake.radiusM = Math.min(
        params.radiusM,
        quake.radiusM + params.speed * dt,
      );
      const sight = { ...origin, y: origin.y + QUAKE_SIGHT_M };
      for (const target of this.rt.alive()) {
        const away = sub(target.position, origin);
        if (
          quake.hit.has(target.id) ||
          Math.hypot(away.x, away.z) > quake.radiusM ||
          Math.abs(target.footY - origin.y) > params.heightM ||
          !this.rt.clear(sight, target.position)
        )
          continue;
        quake.hit.add(target.id);
        const flat = Math.hypot(away.x, away.z);
        ctx.damage.deal(target.id, {
          amount: params.damage,
          source: ctx.user,
          tags: ['#melee', PERK_TAG],
          point: { ...target.position },
          ...(flat > 1e-6
            ? { dir: { x: away.x / flat, y: 0, z: away.z / flat } }
            : {}),
          knockback: params.knockback,
        });
      }
      if (quake.radiusM >= params.radiusM) this.quakes.splice(i, 1);
    }
  }

  reset(): void {
    this.riposte = null;
    this.homing.length = 0;
    this.stacks = this.rhythmS = this.invulnS = 0;
    this.applyRhythm();
    this.dash = null;
    this.killTimes = [];
    this.quakes.length = 0;
    this.saved = this.saveBlast = false;
  }
}
