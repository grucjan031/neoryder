import { QueryFilterFlags } from '@dimforge/rapier3d-compat';
import type {
  Collider,
  KinematicCharacterController,
  World,
} from '@dimforge/rapier3d-compat';
import type { GameContext } from '../core/context';
import type { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { Health } from '../combat/damage';
import type { DamageSystem, Hurtboxes } from '../combat/damage';
import { CollisionGroup, interactionGroups } from '../physics';
import { guardFloor } from '../physics/moveGuard';
import type { RoomDefinition } from '../world/roomSchema';
import type { AllyNavigation } from '../allies/ally';
import { Civilian } from './civilian';
import { BloodPools, chooseBlood, type BloodPool } from './bloodPools';
import { chooseDeadPose } from './deadPose';
import { CivilianRagdolls, type RagdollPose } from './ragdoll';
import { motionFade, sampleRig } from './rigPose';
import {
  civilianDefinitions,
  type CivilianDefinition,
  type CivilianTemper,
} from './civilianSchema';
import { automaticHideSpots, CivilianHiding } from './hiding';

export interface CivilianHost {
  ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>;
  rapier: typeof import('@dimforge/rapier3d-compat');
  world: World;
  entities: EntityRegistry;
  damage: DamageSystem;
  hurtboxes: Hurtboxes;
  navigation(): AllyNavigation | null;
  playerId: EntityId;
  /** Stopy strzelającego wroga lub sojusznika; `null`, gdy nieznane. */
  positionOf?(id: EntityId): Vec3 | null;
}

interface Member {
  civilian: Civilian;
  collider: Collider;
  controller: KinematicCharacterController;
  shape: Posture;
}

type Posture = 'standing' | 'crouching' | 'prone';
const PRONE_TURNS = [0, 1, -1, 2, -2, 3, -3, 4].map((n) => (n * Math.PI) / 4);

function pickTemper(
  { reactions: w }: CivilianDefinition,
  roll: number,
): CivilianTemper {
  const at = roll * (w.flee + w.surrender + w.prone);
  return at < w.flee
    ? 'flee'
    : at < w.flee + w.surrender
      ? 'surrender'
      : 'prone';
}

/** Neutralne encje poza EnemyManager; żadnego atakowania ani wyboru celów wrogów. */
export class CivilianPopulation {
  private readonly members: Member[] = [];
  private readonly hiding: CivilianHiding;
  private readonly off: (() => void)[];
  private player: Vec3 | null = null;
  private choosing = false;
  /** Hałasy z bieżącego kroku: seria i śrut to jedno zdarzenie na strzelca. */
  private readonly noises = new Map<
    EntityId | string,
    { point: Vec3; range: number }
  >();
  private readonly ragdolls: CivilianRagdolls;
  private readonly blood: BloodPools;
  /** Świeże plamy podążają za upadającym ciałem aż do zamrożenia pozy. */
  private readonly spreading: {
    pool: BloodPool;
    serial: number;
    pose: RagdollPose;
  }[] = [];

  constructor(
    private readonly host: CivilianHost,
    room: RoomDefinition,
  ) {
    const t = host.ctx.tuning.civilians;
    this.ragdolls = new CivilianRagdolls(
      host.world,
      t.ragdoll,
      host.ctx.tuning.physics,
    );
    this.blood = new BloodPools(t.blood);
    this.hiding = new CivilianHiding(
      room.hideSpots ?? automaticHideSpots(room, t.hideInsetM),
      host.ctx.rng.fork('civilian-hiding'),
      t,
      (from, to) => {
        const navigation = host.navigation();
        if (!navigation || !this.free(to)) return false;
        return (
          navigation.reachable?.(from, to) ??
          navigation.path(from, to).length > 0
        );
      },
      (from, to) => this.visible(from, to),
    );
    const { bus } = host.ctx;
    const shot = (owner: EntityId) => {
      const point =
        owner === host.playerId
          ? this.player
          : (host.positionOf?.(owner) ?? null);
      if (point) this.noises.set(owner, { point, range: t.hearShotM });
    };
    const harmed = bus.on('damage_dealt', (event) => {
      const member = this.members.find(
        (m) => m.civilian.current.id === event.target,
      );
      if (!member) return;
      const origin = this.player ?? member.civilian.current.position;
      this.witness(member, origin);
      if (!event.killed) {
        member.civilian.alarm(origin, true);
        return;
      }
      if (!member.civilian.kill(event.dir)) return;
      member.collider.setEnabled(false);
      host.hurtboxes.removeEntity(event.target);
      const { civilian } = member;
      const { position, yaw } = civilian.current;
      civilian.ragdoll = this.ragdolls.spawn(
        sampleRig(
          civilian.motion,
          motionFade(civilian.motion, t),
          position,
          yaw,
        ),
        civilian.velocity,
        event.dir,
        event.knockback,
        event.point,
      );
      const pool = this.blood.add(
        {
          ...chooseBlood(
            host.ctx.rng.fork(`civilian-blood:${event.target}`),
            t.blood,
          ),
          x: position.x,
          y: position.y,
          z: position.z,
        },
        false,
      );
      this.spreading.push({
        pool,
        serial: pool.serial,
        pose: civilian.ragdoll,
      });
      host.ctx.bus.emit('civilianKilled', {
        id: event.target,
        by: event.source,
      });
    });
    this.off = [
      harmed,
      bus.on('weapon_fired', ({ owner }) => shot(owner)),
      bus.on('projectile_spawned', ({ owner, team }) => {
        if (team !== 'player') shot(owner);
      }),
      bus.on('explosion', ({ point }) =>
        this.noises.set(`blast:${point.x}:${point.z}`, {
          point: { ...point },
          range: t.hearExplosionM,
        }),
      ),
    ];
    for (const spawn of room.civilians ?? [])
      this.add(spawn.id, spawn.position, spawn.yaw, spawn.state);
  }

  add(id: string, feet: Vec3, yaw = 0, state?: 'dead' | 'cowering'): Civilian {
    const definition = civilianDefinitions.get(id);
    if (!definition) throw new Error(`Nieznany cywil: ${id}`);
    const { ctx, rapier, world, entities, damage, hurtboxes } = this.host;
    const t = ctx.tuning.civilians;
    const entity = entities.create(`civilian:${id}`, 'neutral');
    const stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.fleeSpeedMps,
    });
    const health = new Health(() => stats.get('maxHealth'));
    const collider = world.createCollider(
      rapier.ColliderDesc.capsule(t.bodyHeightM / 2 - t.radiusM, t.radiusM)
        .setTranslation(feet.x, feet.y + t.bodyHeightM / 2, feet.z)
        .setCollisionGroups(
          interactionGroups(
            CollisionGroup.Enemy,
            CollisionGroup.World |
              CollisionGroup.Player |
              CollisionGroup.PlayerProjectile,
          ),
        ),
    );
    const controller = world.createCharacterController(t.controllerOffsetM);
    controller.enableSnapToGround(ctx.tuning.player.snapToGroundDistance);
    const index = this.members.length;
    const civilian = new Civilian(
      entity,
      definition,
      feet,
      yaw,
      ctx.rng
        .fork(`civilian-look:${index}`)
        .int(0, definition.clothingVariants.length - 1),
      health,
      stats,
      t,
      {
        visible: (from, to) => this.visible(from, to),
        reserve: (from, threat) => {
          // Jeden wybór na krok: panika tłumu nie liczy wszystkich tras w jednej klatce.
          if (this.choosing) return undefined;
          this.choosing = true;
          return this.hiding.reserve(from, threat);
        },
        proneYaw: (from, wanted) => this.proneYaw(entity, from, wanted),
        next: (from, to) => this.host.navigation()?.next(from, to) ?? from,
        move: (from, delta) => {
          controller.computeColliderMovement(
            collider,
            delta,
            QueryFilterFlags.EXCLUDE_SENSORS,
            interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
          );
          const moved = controller.computedMovement();
          guardFloor(
            world,
            {
              halfSegment: t.bodyHeightM / 2 - t.radiusM,
              radius: t.radiusM,
              offset: t.controllerOffsetM,
              member: CollisionGroup.Enemy,
            },
            collider.translation(),
            moved,
          );
          const result = {
            x: from.x + moved.x,
            y: from.y + moved.y,
            z: from.z + moved.z,
          };
          collider.setTranslation({
            ...result,
            y: result.y + t.bodyHeightM / 2,
          });
          return result;
        },
        panicked: (id) => ctx.bus.emit('civilianPanicked', { id }),
      },
      pickTemper(definition, ctx.rng.fork(`civilian-temper:${index}`).next()),
      state,
    );
    damage.register(entity, health, {
      stats,
      guard: (info) => (info.source === this.host.playerId ? 1 : 0),
    });
    if (state !== 'dead') hurtboxes.add(entity, collider);
    else {
      collider.setEnabled(false);
      const rng = ctx.rng.fork(`civilian-dead:${index}`);
      const laid = this.ragdolls.resting(
        sampleRig(civilian.motion, motionFade(civilian.motion, t), feet, yaw),
        feet,
        yaw,
        chooseDeadPose(rng, t),
        t.residentBodyClearanceM,
      );
      civilian.ragdoll = laid.pose;
      if (!definition.bloodless)
        this.blood.add(
          {
            ...chooseBlood(rng, t.blood),
            x: laid.center.x,
            y: feet.y,
            z: laid.center.z,
          },
          true,
        );
    }
    entities.bindCollider(entity, collider.handle);
    this.members.push({ civilian, collider, controller, shape: 'standing' });
    return civilian;
  }

  step(dt: number, player: Vec3 | null): void {
    this.player = player && { ...player };
    this.choosing = false;
    for (const { point, range } of this.noises.values())
      this.hear(point, range);
    this.noises.clear();
    for (const member of this.members) {
      member.civilian.step(dt, player);
      this.fit(member);
    }
    this.blood.step(dt);
  }

  /** Plamy krwi do narysowania; pole `ageS` < 0 oznacza jeszcze niewidoczną. */
  bloodPools(): readonly BloodPool[] {
    return this.blood.list();
  }

  private hear(point: Vec3, range: number): void {
    const t = this.host.ctx.tuning.civilians;
    for (const { civilian } of this.members) {
      const { position, state } = civilian.current;
      if (state === 'dead') continue;
      const distance = Math.hypot(
        point.x - position.x,
        point.y - position.y,
        point.z - position.z,
      );
      if (distance > range) continue;
      const near = distance <= t.closeShotM;
      if (!near && distance <= range * t.hearMuffle) {
        civilian.alarm(point, false);
        continue;
      }
      const clear = this.visible(
        { ...position, y: position.y + t.eyeHeightM },
        { ...point, y: point.y + t.eyeHeightM },
      );
      if (near || clear) civilian.alarm(point, near && clear);
    }
  }

  /** Kto widzi trafienie innej osoby, traktuje je jak strzał tuż obok. */
  private witness(victim: Member, threat: Vec3): void {
    const t = this.host.ctx.tuning.civilians;
    const eye = (p: Vec3) => ({ ...p, y: p.y + t.eyeHeightM });
    const at = victim.civilian.current.position;
    for (const other of this.members) {
      const s = other.civilian.current;
      if (other === victim || s.state === 'dead') continue;
      if (
        Math.hypot(
          at.x - s.position.x,
          at.y - s.position.y,
          at.z - s.position.z,
        ) <= t.witnessM &&
        this.visible(eye(s.position), eye(at))
      )
        other.civilian.alarm(threat, true);
    }
  }

  /** Kapsuła dopasowana do postawy; leżąca obraca się razem z ciałem. */
  private fit(member: Member): void {
    const s = member.civilian.current;
    if (s.state === 'dead') return;
    const shape: Posture = member.civilian.posture();
    if (shape === member.shape) return;
    member.shape = shape;
    const t = this.host.ctx.tuning.civilians;
    const { Capsule } = this.host.rapier;
    const prone = shape === 'prone';
    const height = shape === 'crouching' ? t.crouchHeightM : t.bodyHeightM;
    member.collider.setShape(
      prone
        ? new Capsule(t.proneLengthM / 2 - t.proneRadiusM, t.proneRadiusM)
        : new Capsule(height / 2 - t.radiusM, t.radiusM),
    );
    // Oś kapsuły Y obrócona o 90° wokół X, potem o yaw wokół Y.
    const h = Math.SQRT1_2,
      c = Math.cos(s.yaw / 2),
      n = Math.sin(s.yaw / 2);
    member.collider.setRotation(
      prone
        ? { x: c * h, y: n * h, z: -n * h, w: c * h }
        : { x: 0, y: 0, z: 0, w: 1 },
    );
    member.collider.setTranslation({
      ...s.position,
      y:
        s.position.y +
        (prone ? t.proneRadiusM + t.controllerOffsetM : height / 2),
    });
  }

  private proneYaw(id: EntityId, from: Vec3, wanted: number): number | null {
    const { world, rapier, ctx } = this.host;
    const t = ctx.tuning.civilians;
    const groups = interactionGroups(
      CollisionGroup.Enemy,
      CollisionGroup.World,
    );
    const reach = t.proneLengthM / 2 + t.proneRadiusM;
    const y = from.y + t.proneRadiusM * 1.5;
    const fits = (x: number, z: number) => {
      const end = { x: from.x + x * reach, y, z: from.z + z * reach };
      if (!this.visible({ ...from, y }, end)) return false;
      // Podłoga pod głową i stopami na tym samym poziomie: bez schodów i krawędzi peronu.
      const ground = world.castRay(
        new rapier.Ray(end, { x: 0, y: -1, z: 0 }),
        t.proneRadiusM * 2,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        groups,
      );
      if (!ground) return false;
      const floor = y - ground.timeOfImpact;
      if (Math.abs(floor - from.y) > t.proneRadiusM / 2) return false;
      return this.members.every(({ civilian }) => {
        const s = civilian.current;
        if (s.id === id || civilian.posture() !== 'prone' || s.state === 'dead')
          return true;
        return (
          Math.hypot(end.x - s.position.x, end.z - s.position.z) >
          t.proneRadiusM * 3
        );
      });
    };
    for (const turn of PRONE_TURNS) {
      const yaw = wanted + turn;
      const x = Math.sin(yaw),
        z = Math.cos(yaw);
      if (fits(x, z) && fits(-x, -z)) return yaw;
    }
    return null;
  }

  snapshots() {
    return this.members.map(({ civilian }) => ({
      ...civilian.snapshot(),
      ...(civilian.ragdoll
        ? { ragdoll: structuredClone(civilian.ragdoll) }
        : {}),
    }));
  }
  captureRagdolls(dt: number) {
    this.ragdolls.capture(dt);
    const { rapier, world, ctx } = this.host;
    for (let i = this.spreading.length - 1; i >= 0; i--) {
      const { pool, serial, pose } = this.spreading[i]!;
      if (pool.serial === serial) {
        const hips = pose.current[0]!.position;
        const head = pose.current[1]!.position;
        const center = {
          x: (hips.x + head.x) / 2,
          y: (hips.y + head.y) / 2,
          z: (hips.z + head.z) / 2,
        };
        const ground = world.castRay(
          new rapier.Ray(center, { x: 0, y: -1, z: 0 }),
          ctx.tuning.civilians.bodyHeightM,
          true,
          QueryFilterFlags.EXCLUDE_SENSORS,
          interactionGroups(CollisionGroup.Corpse, CollisionGroup.World),
        );
        pool.supported = ground !== null;
        if (ground) {
          pool.x = center.x;
          pool.y = center.y - ground.timeOfImpact;
          pool.z = center.z;
        } else {
          pool.ageS = -ctx.tuning.civilians.blood.startDelayS;
        }
      }
      if (pool.serial !== serial || pose.frozen) this.spreading.splice(i, 1);
    }
  }
  reserveBody() {
    this.ragdolls.trim(1);
  }
  forEachPose(cb: (civilian: Civilian) => void): void {
    for (const { civilian } of this.members) cb(civilian);
  }
  targets(): {
    id: EntityId;
    position: Vec3;
    physical: true;
    neutral: true;
  }[] {
    const t = this.host.ctx.tuning.civilians;
    return this.members
      .filter((m) => m.civilian.current.state !== 'dead')
      .map(({ civilian }) => ({
        id: civilian.current.id,
        physical: true,
        neutral: true,
        position: {
          ...civilian.current.position,
          y:
            civilian.current.position.y +
            (civilian.posture() === 'crouching'
              ? t.crouchHeightM
              : civilian.posture() === 'prone'
                ? t.proneRadiusM * 2
                : t.bodyHeightM) /
              2,
        },
      }));
  }

  private visible(from: Vec3, to: Vec3): boolean {
    const dx = to.x - from.x,
      dy = to.y - from.y,
      dz = to.z - from.z;
    const length = Math.hypot(dx, dy, dz);
    return (
      length === 0 ||
      !this.host.world.castRay(
        new this.host.rapier.Ray(from, {
          x: dx / length,
          y: dy / length,
          z: dz / length,
        }),
        length,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      )
    );
  }

  private free(feet: Vec3): boolean {
    const { world, rapier, ctx } = this.host,
      t = ctx.tuning.civilians;
    let blocked = false;
    world.intersectionsWithShape(
      { ...feet, y: feet.y + t.bodyHeightM / 2 + t.controllerOffsetM },
      { x: 0, y: 0, z: 0, w: 1 },
      new rapier.Capsule(t.bodyHeightM / 2 - t.radiusM, t.radiusM),
      () => {
        blocked = true;
        return false;
      },
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    const support = world.castRay(
      new rapier.Ray(
        { ...feet, y: feet.y + t.controllerOffsetM },
        { x: 0, y: -1, z: 0 },
      ),
      ctx.tuning.player.snapToGroundDistance,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return !blocked && support !== null;
  }

  dispose(): void {
    for (const off of this.off) off();
    this.ragdolls.dispose();
    for (const { civilian, collider, controller } of this.members.splice(0)) {
      const id = civilian.current.id;
      this.host.hurtboxes.removeEntity(id);
      this.host.damage.unregister(id);
      this.host.entities.destroy(id);
      this.host.world.removeCollider(collider, true);
      this.host.world.removeCharacterController(controller);
    }
  }
}
