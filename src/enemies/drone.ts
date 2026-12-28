import { deathDirection, deathDuration, heldDeath } from './enemyDeath';
import { arrivalSpeed, steerVelocity, updateBodyPose } from './locomotion';
import type { GrabTarget } from '../combat/powers/grabTypes';
import {
  Ball,
  ColliderDesc,
  QueryFilterFlags,
  Ray,
  RigidBodyDesc,
} from '@dimforge/rapier3d-compat';
import type { Collider, RigidBody } from '@dimforge/rapier3d-compat';
import { Health, PIERCE_BLOCK_TAG } from '../combat/damage';
import { STUNNED } from '../combat/status/statusSystem';
import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { detonateBlast } from './explosion';
import { clearWorld, leadPoint } from './tactics';
import { attackRate } from './supportAura';
import { pickScreenAnchor, screenPoint } from './supportPick';
import type { EntityId } from '../core/events';
import { CollisionGroup, interactionGroups } from '../physics';
import { droneFields, gunnerFields } from './enemySchema';
import type { EnemyDefinition } from './enemySchema';
import {
  resolveWallSlam,
  wallSlamContact,
  type WallSlam,
  type ImpactSource,
} from './enemyWallImpact';
import type {
  Enemy,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
} from './types';

const epsilon = 1e-6;
const identity = { x: 0, y: 0, z: 0, w: 1 };
const isOrbiting = (state: EnemyState): boolean =>
  state === 'reposition' || state === 'cooldown';
const copy = (s: EnemySnapshot): EnemySnapshot => ({
  ...s,
  position: { ...s.position },
});

/**
 * Dron (F2-13): lata bez character controllera — kinematyczna kula na stałej wysokości
 * (`hoverHeightM` nad podłogą), krąży wokół celu w odległości `preferredRange` i strzela seriami
 * jak Strzelec (token 'shot' dyrektora). Ruch sprawdza `castShape` kuli po świecie: przy ścianie
 * ślizga się po niej, a po utknięciu może poszukać nowej pozycji na orbicie. Bez widoku gracza leci
 * jego śladem po trasie nawigacji (`flierRoute`), więc trafia też na inne piętro.
 * Pozycja snapshotów to środek drona.
 */
export class Drone implements Enemy {
  readonly id: number;
  readonly stats: Stats;
  previous: EnemySnapshot;
  current: EnemySnapshot;
  removed = false;
  moveGoal?: Vec3;
  moveGoalFinal?: boolean;
  routeToPlayer?: boolean;
  /** Podłoga pod dronem; ruch po trasie ją zmienia. */
  private floorM: number;
  private ceilingM = Infinity;
  private floorProbeS = 0;
  private lostS = 0;
  private stuckS = 0;
  private stuckAt: Vec3 | null = null;
  private liftStep = 0;
  private readonly ranged;
  private readonly flight;
  private readonly projectiles;
  private readonly body: RigidBody;
  private readonly hurtbox: Collider;
  private readonly shape: Ball;
  private readonly off: (() => void)[] = [];
  private readonly rng;
  private readonly impulse = { x: 0, y: 0, z: 0 };
  private readonly velocity = { x: 0, z: 0 };
  private orbit: 1 | -1;
  private orbitReverseWaitS = 0;
  private orbitWatch: {
    start: Vec3;
    elapsedS: number;
    reversals: number;
  } | null = null;
  private escapeGoal: Vec3 | null = null;
  private stunS = 0;
  private impulseSource: ImpactSource | null = null;
  private shots = 0;
  private nextShotS = 0;
  private token = false;
  private fuseS = 0;
  private readonly weavePhase: number;
  /** B-Z15: dron-tarcza — przypisany sojusznik (`anchorId`) i odliczanie do zmiany przypisania. */
  private readonly screen;
  private anchorId: EntityId | null = null;
  private reassignS = 0;
  private screenScale = 1;
  /** B-Z18: kula roju — zagłuszona opada przy ziemi, atakuje tylko ze slotem grupy. */
  private readonly swarmMember;

  constructor(
    protected readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    protected readonly deps: EnemyDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    this.ranged = gunnerFields.parse(definition);
    this.screen =
      definition.shieldAlly?.variant === 'screen'
        ? definition.shieldAlly
        : undefined;
    this.flight = droneFields.parse(definition.drone);
    this.swarmMember = definition.swarmMember;
    if (!deps.projectiles) throw new Error('Dron wymaga ProjectileSystem.');
    this.projectiles = deps.projectiles;
    this.id = deps.entities.create(definition.kind, 'enemy');
    this.rng = ctx.rng.fork('ai');
    this.orbit = this.rng.chance(0.5) ? 1 : -1;
    this.weavePhase = this.rng.float(0, Math.PI * 2);
    this.stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.moveSpeed,
      damage: this.ranged.projectileDamage,
    });
    for (const mod of deps.spawnModifiers ?? []) this.stats.add(mod);
    deps.damage.register(
      this.id,
      new Health(() => this.stats.get('maxHealth')),
      { stats: this.stats },
    );
    this.floorM = position.y;
    this.findCeiling(position.x, position.z);
    const center = { x: position.x, y: this.altitude, z: position.z };
    this.body = deps.world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased()
        .lockRotations()
        .setTranslation(center.x, center.y, center.z),
    );
    this.hurtbox = deps.world.createCollider(
      ColliderDesc.ball(this.flight.radiusM)
        .setMass(this.flight.massKg)
        .setSensor(true)
        .setCollisionGroups(interactionGroups(CollisionGroup.Enemy, 0xffff)),
      this.body,
    );
    deps.entities.bindCollider(this.id, this.hurtbox.handle);
    deps.hurtboxes.add(this.id, this.hurtbox, this.flight.hurtboxMultiplier);
    this.shape = new Ball(this.flight.radiusM);
    this.current = {
      position: center,
      yaw: 0,
      speed: 0,
      state: 'idle',
      stateTimeS: 0,
      distance: 0,
    };
    this.clearSpawn();
    this.previous = copy(this.current);
    this.off.push(
      ctx.bus.on('damage_dealt', (event) => {
        if (
          event.target !== this.id ||
          this.current.state === 'dead' ||
          this.current.controlled ||
          event.killed
        )
          return;
        this.onDamage();
        const dir = event.dir;
        const push = event.knockback * (1 - definition.knockbackResist);
        if (dir && push > 0) {
          const length = Math.hypot(dir.x, dir.y, dir.z) || 1;
          this.impulse.x += (dir.x / length) * push;
          this.impulse.y += (dir.y / length) * push;
          this.impulse.z += (dir.z / length) * push;
          this.impulseSource = event;
        }
        if (
          event.tags.includes(PIERCE_BLOCK_TAG) ||
          event.knockback >= ctx.tuning.enemies.stunKnockback
        ) {
          this.stunS = definition.stunOnHeavyS;
          this.transition('stunned');
          ctx.bus.emit('enemy_stunned', { id: this.id, durationS: this.stunS });
        }
      }),
      ctx.bus.on('enemy_killed', ({ id, dir, tags }) => {
        if (id !== this.id || this.current.state === 'dead') return;
        this.deps.hurtboxes.removeEntity(this.id);
        this.deps.entities.unbindCollider(this.hurtbox.handle);
        this.deps.world.removeCollider(this.hurtbox, false);
        this.current.death = {
          dir: deathDirection(dir),
          durationS: deathDuration(tags, ctx.tuning.enemies),
          ...heldDeath(ctx.bus, this.id),
        };
        this.transition('dead');
      }),
    );
  }

  moveTo(feet: Vec3): void {
    this.floorM = feet.y;
    this.findCeiling(feet.x, feet.z);
    const at = { x: feet.x, y: this.altitude, z: feet.z };
    this.body.setTranslation(at, true);
    this.body.setNextKinematicTranslation(at);
    this.current.position = { ...at };
    this.clearSpawn();
  }

  /** Punkt przy ścianie albo meblu: kula wchodząca w bryłę nie ruszyłaby już z miejsca. */
  private clearSpawn(): void {
    const { radiusM, skinM } = this.flight;
    const touching = this.deps.world.intersectionWithShape(
      this.current.position,
      identity,
      new Ball(radiusM + skinM),
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    if (touching) this.recoverClearance();
  }

  get groundM(): number {
    return this.floorM;
  }

  private get altitude(): number {
    return Math.min(
      this.floorM + this.flight.hoverHeightM,
      this.ceilingM - this.flight.radiusM - 0.1,
    );
  }

  /**
   * Strop nad podłogą. W niskim pokoju wysokość zawisu sięgała ponad sufit: dron pojawiał się na dachu,
   * skąd nie widział gracza i nie dało się go zestrzelić. Punkt wewnątrz mebla liczy podłogę od jego
   * wierzchu; inaczej mebel byłby „stropem” i dron powstawałby w jego środku. Bryła wyższa niż pułap
   * lotu to ściana: jej wierzch bywa już dachem, więc podłoga zostaje, a z muru wypycha `clearSpawn`.
   */
  private findCeiling(x: number, z: number): void {
    const { radiusM, hoverHeightM } = this.flight;
    const up = (solid: boolean) =>
      this.deps.world.castRay(
        new Ray({ x, y: this.floorM + radiusM, z }, { x: 0, y: 1, z: 0 }),
        hoverHeightM + 0.1,
        solid,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      );
    const floorM = this.floorM;
    let hit = up(true);
    for (let i = 0; i < 4 && hit?.timeOfImpact === 0; i++) {
      const exit = up(false);
      if (!exit || exit.timeOfImpact <= 0) break;
      this.floorM += radiusM + exit.timeOfImpact;
      hit = up(true);
    }
    if (this.floorM - floorM > hoverHeightM) {
      this.floorM = floorM;
      hit = up(true);
    }
    this.ceilingM = hit
      ? Math.max(
          this.floorM + radiusM + hit.timeOfImpact,
          this.floorM + radiusM * 2 + 0.1,
        )
      : Infinity;
  }

  /** Punkt trasy do gracza, gdy dron go nie widzi; `null` = lata jak zwykle. */
  private route(dt: number, los: boolean): Vec3 | null {
    const t = this.ctx.tuning.enemies.flierRoute;
    this.lostS = los ? 0 : this.lostS + dt;
    if (!this.routeToPlayer || !this.moveGoal || this.lostS < t.lostS)
      return null;
    const p = this.current.position;
    this.floorProbeS -= dt;
    if (this.floorProbeS <= 0) {
      this.floorProbeS = t.floorProbeS;
      const hit = this.deps.world.castRay(
        new Ray(p, { x: 0, y: -1, z: 0 }),
        t.floorProbeM,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      );
      if (hit) {
        this.floorM = p.y - hit.timeOfImpact;
        this.findCeiling(p.x, p.z);
      }
    }
    const goal = this.moveGoal;
    // Schody i rampy: wznosi się przed stopniem, a opada dopiero nad niższą podłogą.
    const at = this.stuckAt;
    if (
      !at ||
      Math.hypot(p.x - at.x, p.z - at.z) > this.flight.radiusM ||
      los
    ) {
      this.stuckAt = { ...p };
      this.stuckS = 0;
    } else if ((this.stuckS += dt) >= t.stuckS) {
      // Półka albo belka na wysokości lotu: próbuje przelecieć niżej, potem wyżej.
      this.stuckS = 0;
      this.liftStep = (this.liftStep + 1) % t.liftsM.length;
    }
    const lift = Math.max(t.liftsM[this.liftStep]!, this.flight.radiusM * 2);
    const climb = Math.min(t.hoverM, Math.max(0, goal.y - this.floorM));
    return { x: goal.x, y: this.floorM + climb + lift, z: goal.z };
  }

  /** Prędkość lotu do punktu trasy: pełna w poziomie, w pionie najwyżej tyle samo. */
  private toward(goal: Vec3, dt: number): Vec3 {
    const p = this.current.position;
    const speed = this.stats.get('moveSpeed');
    const x = goal.x - p.x,
      z = goal.z - p.z;
    const flat = Math.hypot(x, z);
    const ratio = Math.min(speed, flat / dt) / Math.max(flat, epsilon);
    const vy = (goal.y - p.y) / Math.max(dt, epsilon);
    return {
      x: x * ratio,
      y: Math.max(-speed, Math.min(speed, vy)),
      z: z * ratio,
    };
  }

  protected onDamage(): void {}

  protected get aimTelegraphS(): number {
    return this.ranged.aimTelegraphS;
  }

  protected get cooldownS(): number {
    return this.definition.cooldownS / attackRate(this.stats);
  }

  protected transition(state: EnemyState): void {
    this.current.state = state;
    this.current.stateTimeS = 0;
    if (!isOrbiting(state)) this.orbitWatch = null;
    if (state === 'idle' || state === 'stunned' || state === 'dead')
      this.escapeGoal = null;
    if (state !== 'aim' && state !== 'burst') {
      this.current.aim = undefined;
      if (this.token) this.deps.director?.releaseToken(this.id);
      this.token = false;
      this.deps.swarm?.end(this.id);
    }
    if (state === 'aim')
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind: 'aim',
        durationS: this.aimTelegraphS,
      });
    if (state === 'burst') {
      this.shots = 0;
      this.nextShotS = 0;
    }
  }

  protected muzzle(): Vec3 {
    const { position: p, yaw } = this.current;
    const m = this.ranged.muzzle;
    return {
      x: p.x + Math.cos(yaw) * m.x + Math.sin(yaw) * m.z,
      y: p.y + m.y,
      z: p.z - Math.sin(yaw) * m.x + Math.cos(yaw) * m.z,
    };
  }

  private hasLos(target: Vec3): boolean {
    if (!this.ranged.losRequired) return true;
    // Odcinek środek → lufa też: przy narożniku lufa może wystawać za przeszkodę.
    const origin = this.muzzle();
    return (
      clearWorld(this.deps, this.current.position, origin) &&
      clearWorld(this.deps, origin, target)
    );
  }

  protected fire(target: Vec3): void {
    const origin = this.muzzle();
    // Zamrożony punkt strzału (`aimLockS`) to obietnica dla gracza: bez wyprzedzenia.
    const at =
      this.ranged.aimLockS === undefined
        ? leadPoint(
            this.deps,
            origin,
            target,
            this.ranged.projectileSpeed,
            this.ctx.tuning.enemies.leadMaxS,
          )
        : target;
    const dx = at.x - origin.x,
      dy = at.y - origin.y,
      dz = at.z - origin.z;
    const spread = (this.ranged.spreadDeg * Math.PI) / 180;
    const yaw = Math.atan2(dx, dz) + this.rng.float(-spread, spread);
    const pitch =
      Math.atan2(dy, Math.hypot(dx, dz)) + this.rng.float(-spread, spread);
    this.current.shotTimeS = 0;
    this.projectiles.spawn({
      owner: this.id,
      team: 'enemy',
      origin,
      dir: {
        x: Math.sin(yaw) * Math.cos(pitch),
        y: Math.sin(pitch),
        z: Math.cos(yaw) * Math.cos(pitch),
      },
      speed: this.ranged.projectileSpeed,
      damage: this.stats.get('damage'),
      lifetimeS: this.ranged.projectileLifetimeS,
      tags: this.ranged.projectileTags ?? ['#gun'],
    });
  }

  syncControlled(): void {
    if (!this.removed && this.current.controlled)
      this.current.position = { ...this.body.translation() };
  }

  grabTarget(): GrabTarget {
    return {
      id: this.id,
      body: this.body,
      enemy: true,
      controlled: this.current.controlled ?? false,
      grabbable: this.definition.grabbable ?? false,
      massKg: this.flight.massKg,
      setControlled: (controlled) => {
        if (this.removed) return;
        this.current.controlled = controlled;
        this.velocity.x = this.velocity.z = 0;
        this.deps.director?.releaseToken(this.id);
        this.token = false;
        this.hurtbox.setSensor(!controlled);
        this.impulse.x = this.impulse.y = this.impulse.z = 0;
        this.current.position = { ...this.body.translation() };
        if (!controlled) this.recoverClearance();
        if (this.current.state !== 'dead') {
          this.transition('idle');
          const remaining =
            this.deps.statuses?.remaining(this.id, STUNNED) ?? 0;
          if (!controlled && remaining > 0) {
            this.stunS = remaining;
            this.transition('stunned');
          }
        }
      },
    };
  }

  step(dt: number): void {
    if (this.removed) return;
    this.previous = copy(this.current);
    if (!(dt > 0)) return;
    const s = this.current,
      d = this.definition,
      r = this.ranged;
    s.stateTimeS += dt;
    if (s.shotTimeS !== undefined) s.shotTimeS += dt;
    s.speed = 0;
    if (s.state === 'dead') {
      if (
        s.stateTimeS + epsilon >=
        Math.max(
          this.ctx.tuning.enemies.corpseS,
          s.death ? s.death.durationS + dt : 0,
        )
      )
        this.dispose();
      return;
    }
    if (s.controlled) {
      s.position = { ...this.body.translation() };
      return;
    }
    const stunned = this.deps.statuses?.remaining(this.id, STUNNED) ?? 0;
    this.orbitReverseWaitS = Math.max(0, this.orbitReverseWaitS - dt);
    if (stunned > 0) {
      if (s.state !== 'stunned') {
        this.transition('stunned');
        this.stunS = stunned;
        this.ctx.bus.emit('enemy_stunned', { id: this.id, durationS: stunned });
      } else this.stunS = Math.max(this.stunS, s.stateTimeS + stunned);
    }
    const target = this.deps.getTarget();
    const dx = target ? target.position.x - s.position.x : 0;
    const dz = target ? target.position.z - s.position.z : 0;
    const distance = Math.hypot(dx, dz);
    const kamikaze = this.flight.kamikaze;
    if (kamikaze) return this.stepKamikaze(dt, target, kamikaze);
    if (this.swarmMember) {
      const downed = this.deps.statuses?.has(this.id, 'jammed') ?? false;
      if (downed || this.current.machine?.downed) {
        this.stepDowned(dt, downed, this.swarmMember);
        if (downed) return;
      }
    }
    if (this.screen) return this.stepScreen(dt, target, this.screen);
    const los =
      target !== null && !target.guessed && this.hasLos(target.position);
    const route = target ? this.route(dt, los) : null;
    if (s.state === 'stunned') {
      if (s.stateTimeS + epsilon >= this.stunS)
        this.transition(target ? 'reposition' : 'idle');
    } else if (!target) {
      if (s.state !== 'idle') this.transition('idle');
    } else {
      const yaw = Math.atan2(dx, dz);
      const delta = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
      const turn = ((d.turnRateDegS * Math.PI) / 180) * dt;
      s.yaw += Math.max(-turn, Math.min(turn, delta));
      if (s.state === 'idle') this.transition('reposition');
      // Zagłuszony (EMP) dron i haker nie celuje ani nie strzela, dopóki trwa status.
      const jammed = this.deps.statuses?.has(this.id, 'jammed') ?? false;
      if ((s.state === 'aim' || s.state === 'burst') && (!los || jammed))
        this.transition('reposition');
      if (
        s.state === 'reposition' &&
        los &&
        !jammed &&
        Math.abs(distance - r.preferredRange) <= r.rangeTolerance + epsilon &&
        Math.abs(delta) <= turn + epsilon &&
        this.engage()
      )
        this.transition('aim');
      else if (
        s.state === 'aim' &&
        s.stateTimeS + epsilon >= this.aimTelegraphS
      )
        this.transition('burst');
      else if (
        s.state === 'cooldown' &&
        s.stateTimeS + epsilon >= this.cooldownS
      )
        this.transition('reposition');
      if (s.state === 'aim' || s.state === 'burst')
        s.aim = { ...target.position };
      if (s.state === 'burst' && s.stateTimeS + epsilon >= this.nextShotS) {
        this.fire(target.position);
        this.shots++;
        this.nextShotS += r.burstIntervalS;
        if (this.shots >= r.burstCount) this.transition('cooldown');
      }
    }
    // Krąży w reposition i cooldown; celując i strzelając zawisa w miejscu.
    let vx = 0,
      vy = 0,
      vz = 0;
    const scale = this.flight.locomotionScale ?? 1;
    const settings = this.ctx.tuning.enemies;
    const orbiting = target !== null && isOrbiting(s.state);
    if (orbiting && this.escapeGoal) {
      const x = this.escapeGoal.x - s.position.x;
      const y = this.escapeGoal.y - s.position.y;
      const z = this.escapeGoal.z - s.position.z;
      const distance = Math.hypot(x, y, z);
      const speed = Math.min(
        this.stats.get('moveSpeed'),
        arrivalSpeed(distance, settings.brakingMps2 * scale, dt),
      );
      const ratio = speed / Math.max(distance, epsilon);
      vx = x * ratio;
      vy = y * ratio;
      vz = z * ratio;
    } else if (orbiting && route)
      ({ x: vx, y: vy, z: vz } = this.toward(route, dt));
    else if (orbiting) {
      // Krążenie = składowa styczna (prędkość kątowa na bieżącym promieniu) + korekta promienia
      // do preferredRange. Gdy ściana blokuje korektę, ślizg zachowuje pełne krążenie.
      const speed = this.stats.get('moveSpeed');
      const rx = s.position.x - target.position.x,
        rz = s.position.z - target.position.z;
      const radius = Math.hypot(rx, rz);
      const ux = radius > epsilon ? rx / radius : 0,
        uz = radius > epsilon ? rz / radius : 1;
      const tangential = Math.min(
        speed,
        ((this.flight.orbitSpeedDegS * Math.PI) / 180) * radius,
      );
      const radial = Math.max(
        -speed,
        Math.min(speed, (r.preferredRange - radius) / dt),
      );
      vx = uz * this.orbit * tangential + ux * radial;
      vz = -ux * this.orbit * tangential + uz * radial;
      const horizontal = Math.hypot(vx, vz);
      if (horizontal > speed) {
        vx *= speed / horizontal;
        vz *= speed / horizontal;
      }
      vy = Math.max(
        -speed,
        Math.min(speed, (this.altitude - s.position.y) / dt),
      );
    } else if (s.state !== 'stunned') {
      // Powrót na wysokość lotu po odrzucie.
      vy = (this.altitude - s.position.y) / Math.max(dt, epsilon);
      vy = Math.max(
        -this.stats.get('moveSpeed'),
        Math.min(this.stats.get('moveSpeed'), vy),
      );
    }
    for (const neighbor of this.deps.getLocalNeighbors?.() ??
      this.deps.getNeighbors?.() ??
      []) {
      if (neighbor.id === this.id || neighbor.current.state === 'dead')
        continue;
      const x = s.position.x - neighbor.current.position.x,
        y = s.position.y - neighbor.current.position.y,
        z = s.position.z - neighbor.current.position.z;
      const length = Math.hypot(x, y, z),
        radius = this.ctx.tuning.enemies.separationRadius;
      if (length >= radius || length <= epsilon) continue;
      const strength =
        ((radius - length) / radius) * this.stats.get('moveSpeed');
      vx += (x / length) * strength;
      vz += (z / length) * strength;
    }
    steerVelocity(
      this.velocity,
      vx,
      vz,
      settings.accelerationMps2 * scale,
      settings.brakingMps2 * scale,
      dt,
    );
    vx = this.velocity.x;
    vz = this.velocity.z;
    const moved = this.move({
      x: (vx + this.impulse.x) * dt,
      y: (vy + this.impulse.y) * dt,
      z: (vz + this.impulse.z) * dt,
    });
    if (this.deps.damage.health(this.id)?.dead) return;
    if (target && isOrbiting(s.state))
      this.updateOrbitProgress(target.position, dt);
    const damping = Math.exp(-this.flight.knockbackDamping * dt);
    this.impulse.x *= damping;
    this.impulse.y *= damping;
    this.impulse.z *= damping;
    s.speed = moved / dt;
    s.distance += moved;
    updateBodyPose(this.previous, s, d.turnRateDegS, dt, settings);
  }

  /**
   * Dron-tarcza (B-Z15): wisi `standoffM` przed przypisanym sojusznikiem, na linii sojusznik → gracz,
   * na wysokości jego piersi. Nie strzela; jego hurtbox i HP zasłaniają linię strzału. Zagłuszony (EMP)
   * traci kontakt z sojusznikiem i opada na `offHeightM` nad podłoże, czyli schodzi z linii strzału.
   */
  private stepScreen(
    dt: number,
    target: ReturnType<EnemyDependencies['getTarget']>,
    cfg: Extract<
      NonNullable<EnemyDefinition['shieldAlly']>,
      { variant: 'screen' }
    >,
  ): void {
    const s = this.current;
    const settings = this.ctx.tuning.enemies;
    const scale = this.flight.locomotionScale ?? 1;
    const hub = this.deps.support;
    const allies = this.deps.allies?.() ?? [];
    const jammed = this.deps.statuses?.has(this.id, 'jammed') ?? false;
    const floor = this.floorM;
    // Wyłączony panel leży przy ziemi: jego hurtbox maleje i nie zasłania już piersi sojusznika.
    const panel = jammed ? 0.4 : 1;
    if (panel !== this.screenScale) {
      this.hurtbox.setRadius(this.flight.radiusM * panel);
      this.screenScale = panel;
    }
    this.reassignS = Math.max(0, this.reassignS - dt);
    if (this.anchorId !== null) {
      const ally = allies.find((a) => a.id === this.anchorId);
      const lost =
        !ally ||
        Math.hypot(
          ally.position.x - s.position.x,
          ally.position.z - s.position.z,
        ) >
          cfg.rangeM * 2;
      if (lost) {
        hub?.releaseScreen(this.id);
        this.anchorId = null;
        this.reassignS = 0;
      }
    }
    if (this.anchorId === null && this.reassignS <= 0 && !jammed) {
      const pick = pickScreenAnchor(
        { id: this.id, defId: this.definition.id },
        s.position,
        allies,
        cfg.rangeM,
        (id) => hub?.isScreened(id) ?? false,
      );
      if (pick && hub?.claimScreen(this.id, pick.id)) this.anchorId = pick.id;
      else this.reassignS = cfg.reassignS;
    }
    const anchor = allies.find((a) => a.id === this.anchorId);
    // Bez sojusznika do osłony albo z sojusznikiem za ścianą nie wisi w miejscu, tylko leci za graczem.
    const route =
      target && !jammed
        ? this.route(
            dt,
            anchor
              ? clearWorld(this.deps, s.position, {
                  ...anchor.position,
                  y: anchor.position.y + anchor.chestY,
                })
              : !target.guessed &&
                  Math.hypot(
                    target.position.x - s.position.x,
                    target.position.z - s.position.z,
                  ) <=
                    this.ranged.preferredRange + this.ranged.rangeTolerance &&
                  this.hasLos(target.position),
          )
        : null;
    let goal: Vec3 | null = null;
    if (jammed)
      goal = { x: s.position.x, y: floor + cfg.offHeightM, z: s.position.z };
    else if (anchor) {
      const point = screenPoint(
        anchor.position,
        target?.position ?? null,
        cfg.standoffM,
      );
      goal = {
        x: point.x,
        y: Math.max(
          floor + this.flight.radiusM,
          anchor.position.y + anchor.chestY,
        ),
        z: point.z,
      };
    }
    if (s.state === 'stunned') {
      if (s.stateTimeS + epsilon >= this.stunS) this.transition('reposition');
    } else if (s.state === 'idle') this.transition('reposition');
    let vx = 0,
      vy = 0,
      vz = 0;
    if (route && s.state !== 'stunned')
      ({ x: vx, y: vy, z: vz } = this.toward(route, dt));
    else if (goal && s.state !== 'stunned') {
      const x = goal.x - s.position.x,
        y = goal.y - s.position.y,
        z = goal.z - s.position.z;
      const distance = Math.hypot(x, y, z);
      const speed = Math.min(
        this.stats.get('moveSpeed'),
        arrivalSpeed(distance, settings.brakingMps2 * scale, dt),
      );
      const ratio = speed / Math.max(distance, epsilon);
      vx = x * ratio;
      vy = y * ratio;
      vz = z * ratio;
    } else if (!jammed && s.state !== 'stunned') {
      vy = Math.max(
        -1,
        Math.min(1, (this.altitude - s.position.y) / Math.max(dt, epsilon)),
      );
    }
    if (target && !jammed) {
      const yaw = Math.atan2(
        target.position.x - s.position.x,
        target.position.z - s.position.z,
      );
      const delta = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
      const turn = ((this.definition.turnRateDegS * Math.PI) / 180) * dt;
      s.yaw += Math.max(-turn, Math.min(turn, delta));
    }
    steerVelocity(
      this.velocity,
      vx,
      vz,
      settings.accelerationMps2 * scale,
      settings.brakingMps2 * scale,
      dt,
    );
    const moved = this.move({
      x: (this.velocity.x + this.impulse.x) * dt,
      y: (vy + this.impulse.y) * dt,
      z: (this.velocity.z + this.impulse.z) * dt,
    });
    if (this.deps.damage.health(this.id)?.dead) return;
    const damping = Math.exp(-this.flight.knockbackDamping * dt);
    this.impulse.x *= damping;
    this.impulse.y *= damping;
    this.impulse.z *= damping;
    s.speed = moved / dt;
    s.distance += moved;
    s.support = { screen: { anchor: this.anchorId, off: jammed } };
    updateBodyPose(
      this.previous,
      s,
      this.definition.turnRateDegS,
      dt,
      settings,
    );
  }

  /** Dron kamikaze: lot wprost na cel (z lekkim wężykiem), wybuch przy celu albo po zapalniku. */
  private stepKamikaze(
    dt: number,
    target: ReturnType<EnemyDependencies['getTarget']>,
    k: NonNullable<typeof this.flight.kamikaze>,
  ): void {
    const s = this.current;
    const settings = this.ctx.tuning.enemies;
    const scale = this.flight.locomotionScale ?? 1;
    this.fuseS += dt;
    let vx = 0,
      vy = 0,
      vz = 0;
    if (s.state === 'stunned' && s.stateTimeS + epsilon < this.stunS) {
      vy = Math.max(-2, (this.altitude - s.position.y) / Math.max(dt, epsilon));
    } else if (target) {
      if (s.state !== 'chase') this.transition('chase');
      const dx = target.position.x - s.position.x,
        dy = target.position.y - s.position.y,
        dz = target.position.z - s.position.z;
      const distance = Math.hypot(dx, dy, dz);
      if (distance <= k.triggerM) return this.detonate(k, target);
      const route = this.route(
        dt,
        !target.guessed && clearWorld(this.deps, s.position, target.position),
      );
      if (route) ({ x: vx, y: vy, z: vz } = this.toward(route, dt));
      else {
        const speed = this.stats.get('moveSpeed');
        const weave = Math.sin(this.fuseS * 5 + this.weavePhase) * k.weaveRadS;
        const yaw = Math.atan2(dx, dz) + weave;
        const flat = Math.hypot(dx, dz);
        const pitch = Math.atan2(dy, flat);
        vx = Math.sin(yaw) * Math.cos(pitch) * speed;
        vz = Math.cos(yaw) * Math.cos(pitch) * speed;
        vy = Math.sin(pitch) * speed;
      }
      const delta = Math.atan2(
        Math.sin(Math.atan2(dx, dz) - s.yaw),
        Math.cos(Math.atan2(dx, dz) - s.yaw),
      );
      const turn = ((this.definition.turnRateDegS * Math.PI) / 180) * dt;
      s.yaw += Math.max(-turn, Math.min(turn, delta));
    } else if (s.state !== 'idle') this.transition('idle');
    if (this.fuseS >= k.fuseS) return this.detonate(k, target);
    steerVelocity(
      this.velocity,
      vx,
      vz,
      settings.accelerationMps2 * scale,
      settings.brakingMps2 * scale,
      dt,
    );
    const moved = this.move({
      x: (this.velocity.x + this.impulse.x) * dt,
      y: (vy + this.impulse.y) * dt,
      z: (this.velocity.z + this.impulse.z) * dt,
    });
    if (this.deps.damage.health(this.id)?.dead) return;
    const damping = Math.exp(-this.flight.knockbackDamping * dt);
    this.impulse.x *= damping;
    this.impulse.y *= damping;
    this.impulse.z *= damping;
    s.speed = moved / dt;
    s.distance += moved;
    updateBodyPose(
      this.previous,
      s,
      this.definition.turnRateDegS,
      dt,
      settings,
    );
  }

  private detonate(
    k: NonNullable<typeof this.flight.kamikaze>,
    target: ReturnType<EnemyDependencies['getTarget']>,
  ): void {
    detonateBlast(
      this.ctx.bus,
      this.deps.damage,
      {
        point: { ...this.current.position },
        radiusM: k.blastRadiusM,
        damage: this.stats.get('damage'),
        falloff: 0,
        owner: this.id,
        tags: k.burnS
          ? ['#explosion', '#kamikaze', '#fire']
          : ['#explosion', '#kamikaze'],
        ...(k.burnS ? { burnS: k.burnS } : {}),
      },
      target ? [{ id: target.id, point: target.position }] : [],
    );
    this.deps.damage.deal(this.id, {
      source: null,
      amount: Number.MAX_VALUE,
      tags: ['#kamikaze'],
    });
  }

  private updateOrbitProgress(target: Vec3, dt: number): void {
    const recovery = this.flight.cornerEscape;
    if (!recovery) return;
    const position = this.current.position;
    const goal = this.escapeGoal;
    if (
      goal &&
      Math.hypot(
        goal.x - position.x,
        goal.y - position.y,
        goal.z - position.z,
      ) <= this.flight.skinM
    ) {
      this.escapeGoal = this.orbitWatch = null;
      return;
    }
    const watch = this.orbitWatch;
    if (!watch) return;
    watch.elapsedS += dt;
    const windowEnded = watch.elapsedS + epsilon >= recovery.stuckWindowS;
    if (!windowEnded && watch.reversals <= recovery.maxOrbitReversals) return;
    this.orbitWatch = null;
    if (
      watch.reversals > recovery.maxOrbitReversals ||
      Math.hypot(position.x - watch.start.x, position.z - watch.start.z) <
        recovery.stuckDistanceM
    )
      this.escapeGoal = this.findEscapeGoal(target, recovery.sampleCount);
  }

  private findEscapeGoal(target: Vec3, sampleCount: number): Vec3 | null {
    const from = this.current.position;
    const turn = 2 * Math.PI;
    const offset = this.rng.float(0, turn);
    let best: Vec3 | null = null;
    let bestDistance = Infinity;
    for (let i = 0; i < sampleCount; i++) {
      const angle = offset + (i * turn) / sampleCount;
      const candidate = {
        x: target.x + this.ranged.preferredRange * Math.cos(angle),
        y: this.altitude,
        z: target.z + this.ranged.preferredRange * Math.sin(angle),
      };
      const delta = {
        x: candidate.x - from.x,
        y: candidate.y - from.y,
        z: candidate.z - from.z,
      };
      const distance = Math.hypot(delta.x, delta.y, delta.z);
      if (distance <= this.flight.skinM || distance >= bestDistance) continue;
      // Tak jak przy ślizgu, mniejszy zapas pozwala ruszyć z granicy kontaktu.
      if (this.sweep(from, delta, this.flight.skinM / 2)) continue;
      best = candidate;
      bestDistance = distance;
    }
    return best;
  }

  private recoverClearance(): void {
    const point = { ...this.body.translation() };
    this.deps.world.forEachCollider((collider) => {
      if (
        collider.isSensor() ||
        ((collider.collisionGroups() >>> 16) & CollisionGroup.World) === 0
      )
        return;
      const contact = collider.contactShape(
        this.shape,
        point,
        identity,
        this.flight.skinM,
      );
      if (!contact || contact.distance >= this.flight.skinM) return;
      const distance = this.flight.skinM - contact.distance + epsilon;
      point.x += contact.normal1.x * distance;
      point.y += contact.normal1.y * distance;
      point.z += contact.normal1.z * distance;
    });
    this.body.setTranslation(point, true);
    this.body.setNextKinematicTranslation(point);
    this.current.position = point;
  }

  private sweep(from: Vec3, delta: Vec3, clearance = this.flight.skinM) {
    return this.deps.world.castShape(
      from,
      identity,
      delta,
      this.shape,
      clearance,
      1,
      false,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      undefined,
      this.body,
    );
  }

  private move(delta: Vec3): number {
    const length = Math.hypot(delta.x, delta.y, delta.z);
    if (length <= epsilon) return 0;
    const pos = { ...this.current.position };
    const orbiting = isOrbiting(this.current.state);
    const clearance =
      orbiting && this.escapeGoal ? this.flight.skinM / 2 : this.flight.skinM;
    const hit = this.sweep(pos, delta, clearance);
    const t = hit ? Math.max(0, Math.min(1, hit.time_of_impact)) : 1;
    pos.x += delta.x * t;
    pos.y += delta.y * t;
    pos.z += delta.z * t;
    let moved = length * t;
    let slam: WallSlam | null = null;
    if (hit && t < 1) {
      const recovery = this.flight.cornerEscape;
      if (orbiting && recovery && !this.orbitWatch)
        this.orbitWatch = {
          start: this.current.position,
          elapsedS: 0,
          reversals: 0,
        };
      const n = hit.normal1;
      slam = wallSlamContact(
        this.impulse,
        hit.collider,
        hit.witness1,
        n,
        this.impulseSource,
        this.ctx.tuning.enemies,
      );
      if (!slam) this.impulse.x = this.impulse.y = this.impulse.z = 0;
      const normalSpeed = this.velocity.x * n.x + this.velocity.z * n.z;
      if (normalSpeed < 0) {
        this.velocity.x -= normalSpeed * n.x;
        this.velocity.z -= normalSpeed * n.z;
      }
      const dot = delta.x * n.x + delta.y * n.y + delta.z * n.z;
      const slide = {
        x: (delta.x - dot * n.x) * (1 - t),
        y: (delta.y - dot * n.y) * (1 - t),
        z: (delta.z - dot * n.z) * (1 - t),
      };
      const tangentLength = Math.hypot(slide.x, slide.y, slide.z);
      if (tangentLength > epsilon) {
        // The first cast stopped at the skin boundary. A tangent cast with the
        // same inflated radius can hit that wall again at time zero after f32 rounding.
        const second = this.sweep(pos, slide, this.flight.skinM / 2);
        const fraction = second
          ? Math.max(0, Math.min(1, second.time_of_impact))
          : 1;
        pos.x += slide.x * fraction;
        pos.y += slide.y * fraction;
        pos.z += slide.z * fraction;
        moved += tangentLength * fraction;
      }
      if (
        moved <= epsilon &&
        orbiting &&
        !this.escapeGoal &&
        this.orbitReverseWaitS <= epsilon
      ) {
        this.orbit = this.orbit === 1 ? -1 : 1;
        this.orbitReverseWaitS = recovery?.orbitReverseLockS ?? 0;
        if (this.orbitWatch) this.orbitWatch.reversals++;
      }
    }
    this.body.setNextKinematicTranslation(pos);
    this.current.position = pos;
    if (slam) {
      const extra = this.ctx.tuning.enemies.wallSlamExtraStunS;
      if (extra > 0) {
        if (this.current.state !== 'stunned') {
          this.transition('stunned');
          this.stunS = 0;
        }
        this.stunS = Math.max(this.stunS, this.current.stateTimeS) + extra;
        this.ctx.bus.emit('enemy_stunned', {
          id: this.id,
          durationS: this.stunS - this.current.stateTimeS,
        });
      }
      resolveWallSlam(this.ctx, this.deps.damage, this.id, slam);
    }
    return moved;
  }

  /**
   * Kula roju po EMP (B-Z18): traci ciąg, opada na `fallToM` nad podłoże i leży do końca zakłócenia
   * (stan `stunned`, bez celowania i strzałów). Po zakłóceniu wraca na wysokość lotu zwykłą ścieżką.
   */
  private stepDowned(
    dt: number,
    downed: boolean,
    cfg: NonNullable<EnemyDefinition['swarmMember']>,
  ): void {
    const s = this.current;
    if (downed) {
      if (s.state !== 'stunned') {
        this.transition('stunned');
        this.ctx.bus.emit('enemy_stunned', {
          id: this.id,
          durationS: this.deps.statuses?.remaining(this.id, 'jammed') ?? 0,
        });
      }
      this.stunS = s.stateTimeS + 0.5;
      s.machine = { ...s.machine, downed: true };
      const floor = this.floorM + cfg.fallToM;
      const fall = Math.max(
        -cfg.fallSpeedMS * dt,
        Math.min(0, floor - s.position.y),
      );
      this.velocity.x = this.velocity.z = 0;
      this.move({ x: this.impulse.x * dt, y: fall, z: this.impulse.z * dt });
      s.speed = 0;
      return;
    }
    s.machine = { ...s.machine, downed: false };
  }

  protected engage(): boolean {
    if (this.deps.swarm && !this.deps.swarm.begin(this.id)) return false;
    const director = this.deps.director;
    if (!director) return true;
    this.token = director.requestToken(this.id, 'shot');
    if (!this.token) this.deps.swarm?.end(this.id);
    return this.token;
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    if (this.token) this.deps.director?.releaseToken(this.id);
    this.token = false;
    for (const off of this.off.splice(0)) off();
    this.deps.support?.releaseScreen(this.id);
    this.deps.swarm?.forget(this.id);
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.deps.world.removeRigidBody(this.body);
  }
}
