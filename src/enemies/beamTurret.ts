import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import { Health, PIERCE_BLOCK_TAG } from '../combat/damage';
import { STUNNED } from '../combat/status/statusSystem';
import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { CollisionGroup, interactionGroups, shotObstacles } from '../physics';
import { beamHits } from './beam';
import { EnemyBody } from './enemyBody';
import type { EnemyDefinition } from './enemySchema';
import { turnToward } from './locomotion';
import { attackRate } from './supportAura';
import { WheelDrive } from './wheelDrive';
import { clearWorld } from './tactics';
import type {
  Enemy,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
} from './types';

const epsilon = 1e-6;
const copy = (s: EnemySnapshot): EnemySnapshot => ({
  ...s,
  position: { ...s.position },
});

/**
 * Wieżyczka laserowa (B-Z18): kopuła z ciągłą wiązką, na kołach (`drive`) albo na stałym stanowisku
 * (`stationary`). Zapowiedź zaczyna dopiero, gdy podwozie stoi; w przegrzaniu zmienia stanowisko. Gdy widzi gracza w zasięgu, pokazuje cienką
 * linię celowniczą (`telegraphS`), potem włącza wiązkę na wysokości `beam.heightM`, która obraca się
 * najwyżej `sweepDegS` w stronę punktu celowania spóźnionego o `aimLagS`. Wiązka rani tylko gdy dotyka
 * kapsuły gracza (kucnięcie i ślizg pod nią = 0 obrażeń). Po `onS` ciągłej pracy przegrzewa się na
 * `cooldownS` (wiązka wyłączona, soczewka stygnie). Soczewka to hurtbox o podwyższonym mnożniku.
 * `snapshot.yaw` = kierunek wiązki; `snapshot.state`: idle, aim (zapowiedź), burst (wiązka), cooldown
 * (przegrzanie), stunned (EMP / paraliż).
 */
export class BeamTurret implements Enemy {
  readonly id: number;
  readonly stats: Stats;
  previous: EnemySnapshot;
  current: EnemySnapshot;
  removed = false;
  moveGoal?: Vec3;
  moveGoalFinal?: boolean;
  routeToPlayer?: boolean;
  private readonly wheels?: WheelDrive;
  private readonly beam: NonNullable<EnemyDefinition['beam']>;
  private readonly body: EnemyBody;
  private readonly off: (() => void)[] = [];
  private stunS = 0;
  private tickS = 0;
  private aimPoint: Vec3 | null = null;
  private lengthM = 0;

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    private readonly deps: EnemyDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    if (!definition.beam || !definition.body)
      throw new Error('Wieżyczka laserowa wymaga danych beam i body.');
    this.beam = definition.beam;
    this.id = deps.entities.create(definition.kind, 'enemy');
    this.stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.moveSpeed,
      damage: definition.damage,
    });
    for (const mod of deps.spawnModifiers ?? []) this.stats.add(mod);
    deps.damage.register(
      this.id,
      new Health(() => this.stats.get('maxHealth')),
      { stats: this.stats },
    );
    this.body = new EnemyBody(
      deps,
      this.id,
      definition.body,
      position,
      definition,
    );
    if (definition.drive)
      this.wheels = new WheelDrive(
        this.id,
        ctx,
        deps,
        this.body,
        ctx.rng.fork('drive'),
        definition,
      );
    this.current = {
      position: { ...position },
      yaw: 0,
      speed: 0,
      state: 'idle',
      stateTimeS: 0,
      distance: 0,
      machine: {
        beam: { on: false, warning: false, lengthM: 0, heat: 0 },
      },
    };
    this.previous = copy(this.current);
    this.off.push(
      ctx.bus.on('damage_dealt', (event) => {
        if (
          event.target !== this.id ||
          this.current.state === 'dead' ||
          event.killed
        )
          return;
        if (
          event.tags.includes(PIERCE_BLOCK_TAG) ||
          event.knockback >= ctx.tuning.enemies.stunKnockback
        ) {
          this.stunS = definition.stunOnHeavyS;
          this.transition('stunned');
          ctx.bus.emit('enemy_stunned', { id: this.id, durationS: this.stunS });
        }
      }),
      ctx.bus.on('enemy_killed', ({ id }) => {
        if (id !== this.id || this.current.state === 'dead') return;
        this.body.disableCollision();
        this.transition('dead');
      }),
    );
  }

  private transition(state: EnemyState): void {
    const s = this.current;
    s.state = state;
    s.stateTimeS = 0;
    if (state === 'aim') {
      this.tickS = 0;
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind: 'aim',
        durationS: this.definition.telegraphS,
      });
    }
    if (state === 'burst') this.tickS = 0;
    if (state === 'idle' || state === 'stunned' || state === 'dead')
      this.aimPoint = null;
    this.publish();
  }

  /** Początek wiązki: soczewka na wysokości `beam.heightM` nad stopami. */
  private lens(): Vec3 {
    const { position: p } = this.current;
    return { x: p.x, y: p.y + this.beam.heightM, z: p.z };
  }

  /** Długość wiązki do pierwszej przeszkody świata, najwyżej `rangeM`. */
  private reach(): number {
    const { yaw } = this.current;
    const hit = this.deps.world.castRay(
      new Ray(this.lens(), { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }),
      this.beam.rangeM,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.EnemyProjectile, shotObstacles),
    );
    return hit ? hit.timeOfImpact : this.beam.rangeM;
  }

  private publish(): void {
    const s = this.current;
    const cool = Math.max(epsilon, this.definition.cooldownS);
    const heat =
      s.state === 'burst'
        ? Math.min(1, s.stateTimeS / this.beam.onS)
        : s.state === 'cooldown'
          ? Math.max(0, 1 - s.stateTimeS / cool)
          : s.state === 'aim'
            ? 0.15
            : 0;
    s.machine = {
      beam: {
        on: s.state === 'burst',
        warning: s.state === 'aim',
        lengthM: this.lengthM,
        heat,
      },
    };
  }

  private holdStun(): void {
    const remaining = this.deps.statuses?.remaining(this.id, STUNNED) ?? 0;
    const jammed = this.deps.statuses?.has(this.id, 'jammed') ?? false;
    if (!(remaining > 0) && !jammed) return;
    const duration = Math.max(remaining, jammed ? 0.5 : 0);
    if (this.current.state !== 'stunned') {
      this.transition('stunned');
      this.stunS = duration;
      this.ctx.bus.emit('enemy_stunned', { id: this.id, durationS: duration });
    } else
      this.stunS = Math.max(this.stunS, this.current.stateTimeS + duration);
  }

  step(dt: number): void {
    if (this.removed) return;
    this.previous = copy(this.current);
    if (!(dt > 0)) return;
    const s = this.current;
    const beam = this.beam;
    s.stateTimeS += dt;
    s.speed = 0;
    if (s.state === 'dead') {
      if (s.stateTimeS + epsilon >= this.ctx.tuning.enemies.corpseS)
        this.dispose();
      return;
    }
    this.holdStun();
    const target = this.deps.getTarget();
    const p = s.position;
    const dx = target ? target.position.x - p.x : 0;
    const dz = target ? target.position.z - p.z : 0;
    const distance = Math.hypot(dx, dz);
    const lens = this.lens();
    const seen =
      !!target &&
      !target.guessed &&
      distance <= beam.rangeM &&
      clearWorld(this.deps, lens, {
        x: target.position.x,
        y: lens.y,
        z: target.position.z,
      });
    const ready = seen && (this.wheels?.settled ?? true);
    if (s.state === 'stunned') {
      if (s.stateTimeS + epsilon >= this.stunS)
        this.transition(ready ? 'aim' : 'idle');
    } else if (s.state === 'idle') {
      if (ready) this.transition('aim');
    } else if (s.state === 'aim') {
      if (!target || distance > beam.rangeM) this.transition('idle');
      else if (s.stateTimeS + epsilon >= this.definition.telegraphS)
        this.transition('burst');
    } else if (s.state === 'burst') {
      if (s.stateTimeS + epsilon >= beam.onS) {
        this.transition('cooldown');
        this.wheels?.relocate();
      }
    } else if (s.state === 'cooldown') {
      if (
        s.stateTimeS + epsilon >=
        this.definition.cooldownS / attackRate(this.stats)
      )
        this.transition(ready ? 'aim' : 'idle');
    }
    // Punkt celowania dogania gracza z opóźnieniem; kopuła obraca się najwyżej `sweepDegS`.
    if (this.wheels)
      this.stepWheels(dt, target?.position ?? null, seen, distance);
    const turning = s.state === 'aim' || s.state === 'burst';
    if (turning && target) {
      const now = { x: target.position.x, y: 0, z: target.position.z };
      if (!this.aimPoint) {
        this.aimPoint = { ...now };
        s.yaw = Math.atan2(dx, dz);
      } else {
        const k = beam.aimLagS > epsilon ? 1 - Math.exp(-dt / beam.aimLagS) : 1;
        this.aimPoint.x += (now.x - this.aimPoint.x) * k;
        this.aimPoint.z += (now.z - this.aimPoint.z) * k;
      }
      s.yaw = turnToward(
        s.yaw,
        Math.atan2(this.aimPoint.x - p.x, this.aimPoint.z - p.z),
        beam.sweepDegS,
        dt,
      );
    }
    if (s.state === 'aim' || s.state === 'burst') {
      this.lengthM = this.reach();
      const end = {
        x: p.x + Math.sin(s.yaw) * this.lengthM,
        y: lens.y,
        z: p.z + Math.cos(s.yaw) * this.lengthM,
      };
      s.aim = end;
    } else s.aim = undefined;
    if (s.state === 'burst' && target) this.burn(dt, target);
    this.publish();
  }

  /** Jazda między cyklami wiązki; kopuła w marszu patrzy na cel, a bez niego przed siebie. */
  private stepWheels(
    dt: number,
    target: Vec3 | null,
    seen: boolean,
    distance: number,
  ): void {
    const s = this.current;
    const guided =
      this.moveGoal &&
      (this.routeToPlayer
        ? !!target
        : !target || distance > this.ctx.tuning.modes.conquest.detectRangeM)
        ? this.moveGoal
        : null;
    const movement = this.wheels!.step(dt, {
      target,
      los: seen,
      inRange: distance <= this.beam.rangeM,
      distance,
      route: guided ?? target,
      guided: !!guided,
      via: !!guided && this.moveGoalFinal === false,
      hold: s.state === 'aim' || s.state === 'burst' || s.state === 'stunned',
      speed: this.stats.get('moveSpeed'),
      eyeM: this.beam.heightM,
    });
    s.position = movement.position;
    s.speed = movement.distance / dt;
    s.distance += movement.distance;
    s.chassis = this.wheels!.snapshot();
    if (s.state === 'idle' || s.state === 'cooldown')
      s.yaw = turnToward(
        s.yaw,
        seen && target
          ? Math.atan2(target.x - s.position.x, target.z - s.position.z)
          : s.chassis.yaw,
        this.definition.turnRateDegS,
        dt,
      );
  }

  /** Tik obrażeń co `tickS`, gdy wiązka dotyka kapsuły celu (nie szybciej niż okno nietykalności gracza). */
  private burn(
    dt: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): void {
    this.tickS += dt;
    if (this.tickS + epsilon < this.beam.tickS) return;
    this.tickS = 0;
    const height = target.height ?? this.ctx.tuning.player.capsuleHeight;
    const lens = this.lens();
    if (
      !beamHits(lens, this.current.yaw, this.lengthM, this.beam.radiusM, {
        position: target.position,
        height,
        radius: this.ctx.tuning.player.capsuleRadius,
      })
    )
      return;
    this.deps.damage.deal(target.id, {
      source: this.id,
      amount: this.stats.get('damage'),
      tags: this.definition.attackTags ?? ['#gun', '#laser'],
      point: { x: target.position.x, y: lens.y, z: target.position.z },
      dir: {
        x: Math.sin(this.current.yaw),
        y: 0,
        z: Math.cos(this.current.yaw),
      },
    });
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    for (const off of this.off.splice(0)) off();
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.body.dispose();
  }
}
