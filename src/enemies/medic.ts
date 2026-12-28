import { Ray, QueryFilterFlags } from '@dimforge/rapier3d-compat';
import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import { CollisionGroup, interactionGroups } from '../physics';
import { Health } from '../combat/damage';
import { Stats } from '../core/stats';
import { EnemyBody } from './enemyBody';
import { deathDirection, deathDuration, heldDeath } from './enemyDeath';
import { turnToward, updateBodyPose } from './locomotion';
import type { Enemy, EnemySnapshot, EnemyState } from './types';
import type { EntityId } from '../core/events';
import { clearWorld, RouteNudge } from './tactics';
import { chestOf, pickHealTarget } from './medicHeal';
import type { HealParams } from './medicHeal';
import type { EnemyDefinition } from './enemySchema';
import type { EnemyDependencies } from './types';

type Parameters = NonNullable<EnemyDefinition['medic']>;
interface Flight {
  start: Vec3;
  end: Vec3;
  duration: number;
  age: number;
  previous: Vec3;
  position: Vec3;
  params: Parameters;
  source: number | null;
}
interface Zone {
  center: Vec3;
  remaining: number;
  params: Parameters;
  source: number | null;
}

function arc(flight: Flight, fraction: number): Vec3 {
  const { start, end, params } = flight;
  return {
    x: start.x + (end.x - start.x) * fraction,
    y:
      start.y +
      (end.y - start.y) * fraction +
      4 * params.arcHeightM * fraction * (1 - fraction),
    z: start.z + (end.z - start.z) * fraction,
  };
}

export class MedicFog {
  readonly flights: Flight[] = [];
  readonly zones: Zone[] = [];
  constructor(
    private readonly deps: EnemyDependencies,
    private readonly settings: Tuning['enemies']['medic'],
  ) {}

  launch(
    source: number | null,
    start: Vec3,
    target: Vec3,
    velocity: Vec3 | undefined,
    definition: EnemyDefinition,
  ): boolean {
    const params = definition.medic!;
    if (this.flights.length >= this.settings.maxZones) return false;
    const distance = Math.hypot(target.x - start.x, target.z - start.z);
    if (distance > definition.attackRange) return false;
    const duration = Math.max(1 / 60, distance / definition.projectileSpeed!);
    const above = {
      x: target.x + (velocity?.x ?? 0) * duration,
      y: target.y,
      z: target.z + (velocity?.z ?? 0) * duration,
    };
    if (
      Math.hypot(above.x - start.x, above.z - start.z) > definition.attackRange
    )
      return false;
    const ground = this.deps.world.castRay(
      new Ray(above, { x: 0, y: -1, z: 0 }),
      definition.attackRange,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    if (!ground) return false;
    const end = { ...above, y: above.y - ground.timeOfImpact + 0.01 };
    const flight: Flight = {
      source,
      start,
      end,
      duration,
      age: 0,
      previous: start,
      position: start,
      params,
    };
    let point = start;
    for (let i = 1; i <= this.settings.arcSegments; i++) {
      const next = arc(flight, i / this.settings.arcSegments);
      if (!clearWorld(this.deps, point, next)) return false;
      point = next;
    }
    this.flights.push(flight);
    return true;
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const zone = this.zones[i]!;
      zone.remaining -= dt;
      if (zone.remaining <= 0) this.zones.splice(i, 1);
    }
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const flight = this.flights[i]!;
      flight.previous = flight.position;
      flight.age += dt;
      flight.position = arc(flight, Math.min(1, flight.age / flight.duration));
      if (flight.age >= flight.duration) {
        this.flights.splice(i, 1);
        if (this.zones.length >= this.settings.maxZones) this.zones.shift();
        this.zones.push({
          source: flight.source,
          center: flight.end,
          remaining: flight.params.fogDurationS,
          params: flight.params,
        });
      }
    }
    if (this.zones.length === 0) return;
    const target = this.deps.getTarget();
    if (!target || this.deps.entities.team(target.id) !== 'player') return;
    const feet = target.position.y - (target.height ?? 0) / 2;
    const zone = this.zones.find(
      (z) =>
        Math.abs(feet - z.center.y) <= this.settings.fogHeightM &&
        Math.hypot(
          target.position.x - z.center.x,
          target.position.z - z.center.z,
        ) <= z.params.fogRadiusM,
    );
    if (
      zone &&
      (!this.deps.statuses?.has(target.id, 'slowed') ||
        this.deps.statuses.remaining(target.id, 'slowed') <=
          zone.params.lingerS - dt * 0.5)
    )
      this.deps.statuses?.apply?.(
        target.id,
        { id: 'slowed', durationS: zone.params.lingerS },
        zone.source,
      );
  }

  clear(): void {
    this.flights.length = 0;
    this.zones.length = 0;
  }
}

export class Medic implements Enemy {
  readonly id: number;
  readonly stats: Stats;
  readonly current: EnemySnapshot;
  previous: EnemySnapshot;
  removed = false;
  moveGoal?: Vec3;
  moveGoalFinal?: boolean;
  private readonly nudge = new RouteNudge();
  routeToPlayer?: boolean;
  private readonly body: EnemyBody;
  private readonly off: (() => void)[];
  private wait = 0;
  private cover?: Vec3;
  private exit?: Vec3;
  private healTarget: EntityId | null = null;
  private healChannelS = 0;
  private healTaken = 0;
  private healCooldownS = 0;
  private healSpot?: Vec3;
  private healSpotFor: EntityId | null = null;

  moveTo(feet: Vec3): void {
    this.body.teleport(feet);
  }

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'tuning' | 'rng'>,
    private readonly deps: EnemyDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    this.id = deps.entities.create('medic', 'enemy');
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
      definition.body!,
      position,
      definition,
    );
    this.current = {
      position: { ...position },
      state: 'idle',
      stateTimeS: 0,
      yaw: 0,
      speed: 0,
      distance: 0,
    };
    this.previous = { ...this.current };
    this.off = [
      ctx.bus.on('enemy_killed', ({ id, dir, tags }) => {
        if (id === this.id) {
          this.body.disableCollision();
          this.healTarget = null;
          delete this.current.healBeam;
          this.current.death = {
            dir: deathDirection(dir),
            durationS: deathDuration(tags, ctx.tuning.enemies, this.definition),
            ...heldDeath(ctx.bus, this.id),
          };
          this.change('dead');
        }
      }),
      ctx.bus.on('damage_dealt', (e) => {
        if (e.target === this.id && this.healTarget !== null)
          this.healTaken += e.amount;
        if (e.target !== this.id || e.killed || !e.dir || e.knockback <= 0)
          return;
        this.body.knockback(
          e.dir,
          e.knockback * (1 - definition.knockbackResist),
          ctx.tuning.enemies,
          { source: e.source, tags: e.tags },
        );
        if (e.knockback >= ctx.tuning.enemies.stunKnockback)
          this.change('stunned');
      }),
    ];
  }
  private change(state: EnemyState): void {
    if (this.current.state !== state) {
      this.current.state = state;
      this.current.stateTimeS = 0;
    }
  }
  private endHeal(params: HealParams): void {
    this.healTarget = null;
    this.healChannelS = 0;
    this.healTaken = 0;
    this.healSpot = undefined;
    this.healSpotFor = null;
    this.healCooldownS = params.cooldownS;
    delete this.current.healBeam;
  }
  /** Punkt za osłoną przed graczem, z którego sięga wiązka do rannego. */
  private findHealSpot(
    params: HealParams,
    chest: Vec3,
    player: Vec3,
  ): Vec3 | undefined {
    const here = this.current.position,
      t = this.ctx.tuning.enemies,
      eye = { ...here, y: here.y + this.definition.muzzle!.y };
    const offset = this.ctx.rng.float(0, Math.PI * 2);
    for (let i = 0; i < t.coverSamples; i++) {
      const angle = offset + (2 * Math.PI * i) / t.coverSamples;
      const point = {
        x: eye.x + t.coverRadiusM * Math.sin(angle),
        y: eye.y,
        z: eye.z + t.coverRadiusM * Math.cos(angle),
      };
      if (
        Math.hypot(point.x - chest.x, point.y - chest.y, point.z - chest.z) <=
          params.rangeM &&
        clearWorld(this.deps, eye, point) &&
        !clearWorld(this.deps, point, player) &&
        clearWorld(this.deps, point, chest) &&
        !clearWorld(this.deps, point, {
          ...point,
          y: here.y - t.coverGroundProbeM,
        })
      )
        return { x: point.x, y: here.y, z: point.z };
    }
    return undefined;
  }
  /**
   * Leczenie wiązką: kontynuuje trwającą wiązkę albo wybiera nowy cel.
   * `channel` — stoi i leczy, `approach` — idzie do `goal`, `none` — brak rannych/odnowienie.
   */
  private planHeal(
    dt: number,
    params: HealParams,
    origin: Vec3,
    player: Vec3,
    playerSees: boolean,
  ): { mode: 'channel' | 'approach' | 'none'; goal?: Vec3; look?: Vec3 } {
    const s = this.current;
    const allies = this.deps.allies?.() ?? [];
    const sees = (chest: Vec3) => clearWorld(this.deps, origin, chest);
    if (this.healTarget !== null) {
      const ally = allies.find((a) => a.id === this.healTarget);
      const health = ally ? this.deps.damage.health(ally.id) : undefined;
      const chest = ally ? chestOf(ally) : undefined;
      const self = ally?.id === this.id;
      const reach =
        chest &&
        Math.hypot(
          chest.x - origin.x,
          chest.y - origin.y,
          chest.z - origin.z,
        ) <=
          params.rangeM * 1.15;
      if (
        !ally ||
        !health ||
        health.dead ||
        health.current >= health.max ||
        !chest ||
        !reach ||
        this.healChannelS >= params.maxChannelS ||
        this.healTaken >=
          params.interruptDamageFrac * this.stats.get('maxHealth') ||
        (params.requiresLos && !self && !sees(chest))
      ) {
        this.endHeal(params);
      } else {
        const before = health.current;
        health.heal(params.hpPerS * dt);
        const amount = health.current - before;
        this.healChannelS += dt;
        if (amount > 0) {
          this.ctx.bus.emit('health_changed', {
            id: ally.id,
            current: health.current,
            max: health.max,
            tags: ['#heal'],
          });
          this.ctx.bus.emit('enemy_healed', {
            id: ally.id,
            sourceId: this.id,
            amount,
          });
        }
        if (self) delete s.healBeam;
        else
          s.healBeam = {
            target: ally.id,
            to: chest,
            feet: { ...ally.position },
          };
        return { mode: 'channel', look: chest };
      }
    }
    delete s.healBeam;
    if (this.healCooldownS > 0) return { mode: 'none' };
    const pick = pickHealTarget(this.id, origin, allies, params, sees);
    if (!pick) {
      this.healSpot = undefined;
      this.healSpotFor = null;
      return { mode: 'none' };
    }
    const { ally } = pick;
    if (this.healSpotFor !== ally.id) {
      this.healSpotFor = ally.id;
      this.healSpot =
        playerSees && ally.id !== this.id
          ? this.findHealSpot(params, chestOf(ally), player)
          : undefined;
    }
    if (this.healSpot) {
      if (
        Math.hypot(
          this.healSpot.x - s.position.x,
          this.healSpot.z - s.position.z,
        ) < this.ctx.tuning.enemies.tacticArrivalM
      )
        this.healSpot = undefined;
      else return { mode: 'approach', goal: this.healSpot };
    }
    if (!pick.ready) return { mode: 'approach', goal: { ...ally.position } };
    this.healTarget = ally.id;
    this.ctx.bus.emit('enemy_telegraph', {
      id: this.id,
      kind: 'heal',
      durationS: params.maxChannelS,
      point: { ...s.position },
    });
    this.healChannelS = 0;
    this.healTaken = 0;
    return { mode: 'channel', look: chestOf(ally) };
  }
  private seekCover(target: Vec3): void {
    const here = this.current.position,
      t = this.ctx.tuning.enemies,
      lift = this.definition.muzzle!.y;
    const eye = { ...here, y: here.y + lift };
    const offset = this.ctx.rng.float(0, Math.PI * 2);
    for (let i = 0; i < t.coverSamples; i++) {
      const angle = offset + (2 * Math.PI * i) / t.coverSamples;
      const point = {
        x: eye.x + t.coverRadiusM * Math.sin(angle),
        y: eye.y,
        z: eye.z + t.coverRadiusM * Math.cos(angle),
      };
      if (
        clearWorld(this.deps, eye, point) &&
        !clearWorld(this.deps, point, target) &&
        !clearWorld(this.deps, point, {
          ...point,
          y: here.y - t.coverGroundProbeM,
        })
      ) {
        this.cover = point;
        this.exit = { ...here };
        return;
      }
    }
  }
  step(dt: number): void {
    const s = this.current,
      d = this.definition,
      m = d.medic!;
    this.previous = { ...s, position: { ...s.position } };
    if (this.removed || !(dt > 0)) return;
    s.stateTimeS += dt;
    delete s.targetDistanceM;
    if (s.supportActionS !== undefined) {
      s.supportActionS += dt;
      if (s.supportActionS >= d.swingActiveS + d.recoveryS)
        delete s.supportActionS;
    }
    if (s.state === 'dead') {
      if (
        s.stateTimeS >=
        Math.max(
          this.ctx.tuning.enemies.corpseS,
          s.death ? s.death.durationS + dt : 0,
        )
      )
        this.dispose();
      return;
    }
    this.wait = Math.max(0, this.wait - dt);
    this.healCooldownS = Math.max(0, this.healCooldownS - dt);
    const target = this.deps.getTarget();
    let vx = 0,
      vz = 0;
    if (
      this.deps.statuses?.has(this.id, 'stunned') ||
      (s.state === 'stunned' && s.stateTimeS < d.stunOnHeavyS)
    ) {
      if (d.heal && this.healTarget !== null) this.endHeal(d.heal);
      this.change('stunned');
    } else if (!target) {
      if (d.heal && this.healTarget !== null) this.endHeal(d.heal);
      this.change('idle');
    } else {
      const dx = target.position.x - s.position.x,
        dz = target.position.z - s.position.z;
      const range = Math.hypot(dx, dz);
      const origin = { ...s.position, y: s.position.y + d.muzzle!.y };
      const sight =
        !target.guessed && clearWorld(this.deps, origin, target.position);
      s.targetDistanceM = sight ? range : undefined;
      const heal = d.heal;
      // Gracz tuż obok: Sanitariusz porzuca leczenie i ucieka jak zwykle.
      if (heal && range < m.panicRangeM && this.healTarget !== null)
        this.endHeal(heal);
      const plan =
        heal && range >= m.panicRangeM
          ? this.planHeal(dt, heal, origin, target.position, sight)
          : undefined;
      if (heal && range < m.panicRangeM) delete s.healBeam;
      s.yaw = turnToward(
        s.yaw,
        plan?.look
          ? Math.atan2(plan.look.x - s.position.x, plan.look.z - s.position.z)
          : Math.atan2(dx, dz),
        d.turnRateDegS,
        dt,
      );
      let goal: Vec3 | undefined;
      const near = d.preferredRange! - d.rangeTolerance!,
        far = d.preferredRange! + d.rangeTolerance!;
      if (range < m.panicRangeM) {
        this.cover = undefined;
        this.exit = undefined;
      }
      if (plan?.mode === 'channel') {
        this.change('telegraph');
      } else if (plan?.mode === 'approach' && plan.goal) {
        goal = plan.goal;
      } else if (
        // Odsuwa się tylko od gracza, którego widzi, i gdy nie ma czym rzucić: za ścianą cofanie
        // i trasa znosiły się nawzajem, a wróg drżał w miejscu.
        sight &&
        range < near &&
        (this.wait > 0 || range < m.panicRangeM)
      ) {
        const length = range || 1;
        goal = {
          x: s.position.x - (range ? dx / length : Math.sin(s.yaw)) * near,
          y: s.position.y,
          z: s.position.z - (range ? dz / length : Math.cos(s.yaw)) * near,
        };
      } else if (this.wait > 0 && this.cover) goal = this.cover;
      else if (this.exit) {
        goal = this.exit;
        this.cover = undefined;
        if (
          Math.hypot(goal.x - s.position.x, goal.z - s.position.z) <
          this.ctx.tuning.enemies.tacticArrivalM
        )
          this.exit = undefined;
      } else if (range > far || !sight) goal = this.moveGoal ?? target.position;
      if (goal) {
        this.change('reposition');
        const x = goal.x - s.position.x,
          z = goal.z - s.position.z,
          len = Math.hypot(x, z);
        if (len > 0) {
          const speed = Math.min(this.stats.get('moveSpeed'), len / dt);
          const straight = Math.atan2(x, z);
          const heading =
            goal === this.moveGoal
              ? this.nudge.heading(
                  straight,
                  dt,
                  s.position,
                  this.stats.get('moveSpeed'),
                  this.ctx.tuning.enemies.nudge,
                )
              : straight;
          vx = Math.sin(heading) * speed;
          vz = Math.cos(heading) * speed;
        }
      } else if (s.state === 'swing' && s.stateTimeS < d.swingActiveS) {
        // Końcówka zamachu po wypuszczeniu strzykawki.
      } else if (this.wait > 0 || heal) this.change('cooldown');
      else if (s.state !== 'telegraph') {
        this.change('telegraph');
        this.ctx.bus.emit('enemy_telegraph', {
          id: this.id,
          kind: 'aim',
          durationS: d.telegraphS,
        });
      } else if (s.stateTimeS >= d.telegraphS) {
        const thrown = this.deps.medicFog?.launch(
          this.id,
          origin,
          target.position,
          target.velocity,
          d,
        );
        this.change(thrown ? 'swing' : 'reposition');
        if (thrown) s.supportActionS = 0;
        this.wait = thrown ? m.throwCooldownS : d.recoveryS;
        if (thrown) this.seekCover(target.position);
      }
    }
    const move = this.body.move(dt, vx, vz, this.ctx.tuning);
    if (move.distance > 0)
      s.heading = Math.atan2(
        move.position.x - s.position.x,
        move.position.z - s.position.z,
      );
    s.position = move.position;
    s.speed = move.distance / dt;
    s.distance += move.distance;
    this.body.updatePose(s);
    updateBodyPose(
      this.previous,
      s,
      d.turnRateDegS,
      dt,
      this.ctx.tuning.enemies,
    );
  }
  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    for (const off of this.off) off();
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.body.dispose();
  }
}
