import { Ball, Cuboid, QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { Collider, World } from '@dimforge/rapier3d-compat';
import type { EntityRegistry } from '../../core/entities';
import type { EntityId, EventBus, Team } from '../../core/events';
import {
  add,
  directionInCone,
  distance,
  normalize,
  scale,
  sub,
} from '../../core/math';
import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import type { DamageSystem, Hurtboxes } from '../damage';
import type { StatusApplication } from '../damage/types';
import {
  CollisionGroup,
  interactionGroups,
  shotObstacles,
} from '../../physics';
import { queryHurtboxes, struckHurtbox } from '../damage/hurtbox';
import type { Rng } from '../../core/rng';
import {
  blastDamageTags,
  blastRadius,
  sampleClusterCharge,
} from './fireModes/projectile';
import { spreadDirection } from './fireModes/spread';
import type { WeaponDefinition } from './weaponSchema';
import { blasterDefinition } from './weaponSchema';

type TripwireConfig = NonNullable<
  Extract<WeaponDefinition, { fireMode: 'projectile' }>['tripwire']
>;

export interface Tripwire {
  from: Vec3;
  to?: Vec3;
  owner: EntityId;
  weapon: string;
  damage: number;
  tags: readonly string[];
  config: TripwireConfig;
  remainingS: number;
  flashS: number;
  hit: Set<EntityId>;
}

export interface ProjectileSpec {
  tripwire?: TripwireConfig;
  damageFalloff?: Extract<
    WeaponDefinition,
    { fireMode: 'projectile' }
  >['damageFalloff'];
  headshotMultiplier?: number;
  powerId?: string;
  weaponId?: string;
  owner: EntityId;
  team: Team;
  origin: Vec3;
  dir: Vec3;
  speed: number;
  damage: number;
  tags: readonly string[];
  /** Domyślnie czas życia z danych blastera. */
  lifetimeS?: number;
  statuses?: readonly StatusApplication[];
  pierce?: { count: number; falloff: number };
  /** Legenda: pocisk przechodzi przez cienkie osłony (`BulletBlocker`); ściany go zatrzymują. */
  piercesBlockers?: boolean;
  /** Legenda: zabójstwo w głowę rozsyła wiązki do głów `count` najbliższych wrogów w `rangeM`. */
  headKillBeam?: { count: number; rangeM: number };
  ricochets?: number;
  split?: Extract<WeaponDefinition, { fireMode: 'projectile' }>['onKillSplit'];
  effectRng?: Rng;
  ignoreTarget?: EntityId;
  sticky?: boolean;
  timed?: boolean;
  gravity?: number;
  /** Render: mnożnik wielkości bryły pocisku (np. ciężkie pociski bossa). */
  visualScale?: number;
  explode?: {
    enemiesOnly?: boolean;
    /** Ściana między wybuchem a celem chroni (spelle); wybuchy broni ją ignorują. */
    wallsShield?: boolean;
    cluster?: Extract<WeaponDefinition, { fireMode: 'lob' }>['cluster'];
    radiusM: number;
    damage: number;
    tags: readonly string[];
    statuses?: readonly StatusApplication[];
  };
}

/** Trafienie pocisku w hurtbox, zanim zada obrażenia (np. parowanie ostrzem). */
export interface ProjectileHit {
  projectile: EntityId;
  owner: EntityId;
  team: Team;
  target: EntityId;
  point: Vec3;
  dir: Vec3;
  speed: number;
}

/** Zwraca true, gdy przejął trafienie (np. odbił pocisk przez reflect) — obrażeń nie ma. */
export type ProjectileInterceptor = (hit: ProjectileHit) => boolean;

interface Projectile {
  tripwire?: TripwireConfig;
  distanceM: number;
  damageFalloff?: Extract<
    WeaponDefinition,
    { fireMode: 'projectile' }
  >['damageFalloff'];
  headshotMultiplier?: number;
  powerId?: string;
  weaponId?: string;
  id: EntityId | null;
  owner: EntityId;
  team: Team;
  pos: Vec3;
  firearmKnockback: boolean;
  dir: Vec3;
  speed: number;
  damage: number;
  tags: readonly string[];
  remainingS: number;
  lifetimeS: number;
  order: number;
  statuses: readonly StatusApplication[] | undefined;
  hitsRemaining: number;
  piercesBlockers?: boolean;
  headKillBeam?: { count: number; rangeM: number };
  ricochetsRemaining: number;
  falloff: number;
  hitTargets: EntityId[];
  gravity: number;
  velocityY: number;
  velocityX: number;
  velocityZ: number;
  split?: ProjectileSpec['split'];
  effectRng?: Rng;
  sticky?: boolean;
  timed?: boolean;
  attachment?: {
    handle: number;
    entity: EntityId;
    offset: Vec3;
    multiplier: number;
  };
  explode: ProjectileSpec['explode'];
  visualScale: number;
}

export class ProjectileSystem {
  private readonly pool: Projectile[];
  private readonly interceptors: ProjectileInterceptor[] = [];
  private sequence = 0;
  private readonly wires: Tripwire[] = [];

  get tripwires(): readonly Readonly<Tripwire>[] {
    return this.wires;
  }

  pendingPin(owner: EntityId): boolean {
    return this.wires.some((w) => w.owner === owner && !w.to);
  }

  private plant(p: Projectile, point: Vec3, normal: Vec3): void {
    const config = p.tripwire;
    // Przebicie i rykoszet nie tworzą kolejnych zaczepów tej samej igły.
    p.tripwire = undefined;
    if (!config || !p.weaponId || p.team !== 'player') return;
    const pin = add(point, scale(normal, config.offsetM));
    const i = this.wires.findIndex((w) => w.owner === p.owner && !w.to);
    const first = i < 0 ? undefined : this.wires.splice(i, 1)[0];
    const span = first ? distance(first.from, pin) : 0;
    const connects =
      first &&
      span >= config.minSpanM &&
      span <= config.maxSpanM &&
      !this.wallBetween(first.from, pin);
    if (connects) {
      const oldest = this.wires.findIndex((w) => w.to);
      if (this.wires.length >= this.tuning.weapons.maxTripwires && oldest >= 0)
        this.wires.splice(oldest, 1);
    }
    this.wires.push({
      owner: p.owner,
      weapon: p.weaponId,
      config,
      tags: p.tags,
      from: connects ? first.from : pin,
      to: connects ? pin : undefined,
      damage: connects
        ? ((first.damage + p.damage) * config.damageScale) / 2
        : p.damage,
      remainingS: config.durationS,
      flashS: 0,
      hit: new Set(),
    });
    if (connects)
      this.bus.emit('weapon_link', { owner: p.owner, weapon: p.weaponId });
  }

  private stepWires(dt: number): void {
    for (let i = this.wires.length - 1; i >= 0; i--) {
      const wire = this.wires[i]!;
      wire.remainingS -= dt;
      wire.flashS = Math.max(0, wire.flashS - dt);
      const { from, to, owner, config } = wire;
      if (wire.remainingS <= 0 || (to && this.wallBetween(from, to))) {
        this.wires.splice(i, 1);
        continue;
      }
      if (!to) continue;
      const dir = normalize(sub(to, from));
      const diameter = 2 * config.radiusM;
      const { hits } = this.sweepRibbon(
        from,
        dir,
        distance(from, to),
        diameter,
        diameter,
      );
      for (const { entity, colliderHandle } of hits) {
        if (
          wire.hit.has(entity) ||
          !this.damage.canDamage(owner, entity) ||
          this.damage.health(entity)?.dead
        )
          continue;
        const collider = this.world.getCollider(colliderHandle);
        if (!collider) continue;
        wire.hit.add(entity);
        wire.flashS = this.tuning.weapons.wireView.rippleS;
        this.damage.deal(entity, {
          source: owner,
          weaponId: wire.weapon,
          amount: wire.damage,
          tags: wire.tags,
          point: { ...collider.translation() },
          dir,
        });
      }
    }
  }

  constructor(
    private readonly world: World,
    private readonly entities: EntityRegistry,
    private readonly hurtboxes: Hurtboxes,
    private readonly damage: DamageSystem,
    private readonly bus: EventBus,
    private readonly tuning: Pick<Tuning, 'weapons'>,
  ) {
    this.pool = Array.from(
      { length: Math.max(1, Math.floor(tuning.weapons.maxProjectiles)) },
      (): Projectile => ({
        id: null,
        owner: 0,
        team: 'neutral',
        firearmKnockback: false,
        pos: { x: 0, y: 0, z: 0 },
        dir: { x: 0, y: 0, z: -1 },
        speed: 0,
        damage: 0,
        tags: [],
        distanceM: 0,
        remainingS: 0,
        lifetimeS: 0,
        order: 0,
        statuses: undefined,
        hitsRemaining: 1,
        ricochetsRemaining: 0,
        falloff: 0,
        hitTargets: [],
        gravity: 0,
        velocityY: 0,
        velocityX: 0,
        velocityZ: 0,
        explode: undefined,
        visualScale: 1,
      }),
    );
  }

  /** Położenie i prędkość aktywnego pocisku (kule osobliwości); `null`, gdy pocisk już nie istnieje. */
  inspect(id: EntityId): { pos: Vec3; speed: number } | null {
    const p = this.pool.find((entry) => entry.id === id);
    return p ? { pos: { ...p.pos }, speed: p.speed } : null;
  }

  /** Skraca albo wydłuża pozostały czas życia pocisku (wybuch następuje po jego upływie). */
  setRemainingS(id: EntityId, remainingS: number): void {
    const p = this.pool.find((entry) => entry.id === id);
    if (p) p.remainingS = remainingS;
  }

  /** Znaczniki lecącego pocisku (wygląd spella). */
  tagsOf(id: EntityId): readonly string[] {
    return this.pool.find((entry) => entry.id === id)?.tags ?? [];
  }

  /** Właściciel lecącego pocisku albo `null`. */
  ownerOf(id: EntityId): EntityId | null {
    return this.pool.find((entry) => entry.id === id)?.owner ?? null;
  }

  /** Gasi pocisk bez wybuchu i trafienia (Bariera, studnia); `false`, gdy już go nie ma. */
  dissolve(id: EntityId): boolean {
    const p = this.pool.find((entry) => entry.id === id);
    if (!p) return false;
    this.release(p);
    return true;
  }

  spawn(spec: ProjectileSpec): EntityId {
    const dir = normalized(spec.dir);
    const slot =
      this.pool.find((p) => p.id === null) ??
      this.pool.reduce((oldest, p) => (p.order < oldest.order ? p : oldest));
    this.release(slot);
    slot.hitTargets.length = 0;
    if (spec.ignoreTarget !== undefined)
      slot.hitTargets.push(spec.ignoreTarget);
    const id = this.entities.create('projectile', spec.team);
    Object.assign(slot, {
      id,
      powerId: spec.powerId,
      weaponId: spec.weaponId,
      tripwire: spec.tripwire,
      owner: spec.owner,
      team: spec.team,
      firearmKnockback: spec.team === 'player' && spec.tags.includes('#gun'),
      speed: spec.speed,
      damage: spec.damage,
      distanceM: 0,
      damageFalloff: spec.damageFalloff,
      headshotMultiplier: spec.headshotMultiplier,
      tags: [...spec.tags],
      remainingS: spec.lifetimeS ?? blasterDefinition.projectileLifetimeS,
      lifetimeS: spec.lifetimeS ?? blasterDefinition.projectileLifetimeS,
      order: this.sequence++,
      split: spec.split,
      effectRng: spec.effectRng,
      sticky: spec.sticky,
      timed: spec.timed,
      attachment: undefined,
      statuses: spec.statuses?.map((status) => ({ ...status })),
      hitsRemaining: spec.pierce?.count ?? 1,
      piercesBlockers: spec.piercesBlockers,
      headKillBeam: spec.headKillBeam,
      ricochetsRemaining: spec.ricochets ?? 0,
      falloff: spec.pierce?.falloff ?? 0,
      gravity: spec.gravity ?? 0,
      velocityY: dir.y * spec.speed,
      velocityX: dir.x * spec.speed,
      velocityZ: dir.z * spec.speed,
      visualScale: spec.visualScale ?? 1,
      explode: spec.explode
        ? {
            ...spec.explode,
            tags: [...spec.explode.tags],
            statuses: spec.explode.statuses?.map((status) => ({ ...status })),
          }
        : undefined,
    });
    Object.assign(slot.pos, spec.origin);
    Object.assign(slot.dir, dir);
    this.bus.emit('projectile_spawned', {
      id,
      owner: spec.owner,
      team: spec.team,
    });
    return id;
  }

  nearbyTargets(point: Vec3, radius: number, owner: EntityId) {
    return queryHurtboxes(this.world, this.hurtboxes, new Ball(radius), point, {
      x: 0,
      y: 0,
      z: 0,
      w: 1,
    })
      .filter(
        (box) =>
          this.entities.team(box.entity) === 'enemy' &&
          this.damage.canDamage(owner, box.entity) &&
          !this.damage.health(box.entity)?.dead,
      )
      .map((box) => ({
        id: box.entity,
        position: {
          ...this.world.getCollider(box.colliderHandle).translation(),
        },
      }))
      .filter((target) => distance(target.position, point) <= radius);
  }

  wallBetween(from: Vec3, to: Vec3): boolean {
    const length = distance(from, to);
    return (
      length > 0 &&
      !!this.world.castRay(
        new Ray(from, normalize(sub(to, from))),
        length,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.PlayerProjectile, shotObstacles),
      )
    );
  }

  nearestEnemyInCone(
    origin: Vec3,
    forward: Vec3,
    degrees: number,
  ): Vec3 | null {
    const cosHalf = Math.cos((degrees * Math.PI) / 360);
    let bestDistance = Infinity;
    let bestHandle = Infinity;
    let best: Vec3 | null = null;
    for (const box of this.hurtboxes.values()) {
      if (
        this.entities.team(box.entity) !== 'enemy' ||
        this.damage.health(box.entity)?.dead !== false
      )
        continue;
      const collider = this.world.getCollider(box.colliderHandle);
      if (!collider?.isEnabled()) continue;
      const point = collider.translation();
      if (!directionInCone(point, origin, forward, bestDistance, cosHalf))
        continue;
      const dist = distance(origin, point);
      if (dist < bestDistance || collider.handle < bestHandle) {
        bestDistance = dist;
        bestHandle = collider.handle;
        best = { ...point };
      }
    }
    return best;
  }

  sweepRibbon(
    from: Vec3,
    dir: Vec3,
    travel: number,
    width: number,
    thickness: number,
  ) {
    const yaw = Math.atan2(dir.x, dir.z) / 2;
    const pitch = -Math.asin(Math.max(-1, Math.min(1, dir.y))) / 2;
    const rotation = {
      x: Math.cos(yaw) * Math.sin(pitch),
      y: Math.sin(yaw) * Math.cos(pitch),
      z: -Math.sin(yaw) * Math.sin(pitch),
      w: Math.cos(yaw) * Math.cos(pitch),
    };
    const halfWidth = width / 2;
    const halfHeight = thickness / 2;
    const wall = this.world.castShape(
      from,
      rotation,
      dir,
      new Cuboid(halfWidth, halfHeight, 0),
      0,
      travel,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.PlayerProjectile, shotObstacles),
    );
    const advance = wall?.time_of_impact ?? travel;
    const end = add(from, scale(dir, advance));
    const hits = queryHurtboxes(
      this.world,
      this.hurtboxes,
      new Cuboid(halfWidth, halfHeight, advance / 2),
      add(from, scale(dir, advance / 2)),
      rotation,
      interactionGroups(CollisionGroup.PlayerProjectile, CollisionGroup.Enemy),
    );
    return { end, hits, blocked: wall !== null };
  }

  /** Rejestruje przechwytywanie trafień; zwraca funkcję wyrejestrowania. */
  addInterceptor(interceptor: ProjectileInterceptor): () => void {
    this.interceptors.push(interceptor);
    return () => {
      const i = this.interceptors.indexOf(interceptor);
      if (i >= 0) this.interceptors.splice(i, 1);
    };
  }

  reflect(
    id: EntityId,
    newOwner: EntityId,
    newTeam: Team,
    dir: Vec3,
    opts: {
      speedMult?: number;
      damageMult?: number;
      explosionDamageMult?: number;
      powerId?: string;
    } = {},
  ): void {
    const p = this.pool.find((p) => p.id === id);
    if (!p) return;
    Object.assign(p.dir, normalized(dir));
    p.speed *= opts.speedMult ?? 1;
    p.velocityY = p.dir.y * p.speed;
    p.velocityX = p.dir.x * p.speed;
    p.velocityZ = p.dir.z * p.speed;
    p.damage *= opts.damageMult ?? 1;
    if (p.explode) p.explode.damage *= opts.explosionDamageMult ?? 1;
    p.powerId = opts.powerId;
    const previousOwner = p.owner;
    p.owner = newOwner;
    p.team = newTeam;
    p.firearmKnockback = false;
    p.hitTargets.length = 0;
    p.remainingS = p.lifetimeS;
    this.entities.setTeam(id, newTeam);
    this.bus.emit('projectile_reflected', { id, newOwner, previousOwner });
  }

  /** Mnoży obrażenia lecącego pocisku, razem z wybuchem. */
  empower(id: EntityId, damageMult: number): void {
    const p = this.pool.find((entry) => entry.id === id);
    if (!p) return;
    p.damage *= damageMult;
    if (p.explode) p.explode.damage *= damageMult;
  }

  /** Skręca lecący pocisk ku punktowi najwyżej o `maxRad`; `false`, gdy pocisku już nie ma. */
  steer(id: EntityId, target: Vec3, maxRad: number): boolean {
    const p = this.pool.find((entry) => entry.id === id);
    if (!p) return false;
    const to = sub(target, p.pos);
    if (Math.hypot(to.x, to.y, to.z) < 1e-6) return true;
    const wanted = normalize(to);
    const cos = p.dir.x * wanted.x + p.dir.y * wanted.y + p.dir.z * wanted.z;
    const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
    const k = angle <= maxRad ? 1 : maxRad / angle;
    const mixed = add(scale(p.dir, 1 - k), scale(wanted, k));
    // Lot dokładnie w przeciwną stronę: mieszanka się znosi, więc pocisk zawraca od razu.
    Object.assign(
      p.dir,
      Math.hypot(mixed.x, mixed.y, mixed.z) < 1e-6 ? wanted : normalize(mixed),
    );
    p.velocityX = p.dir.x * p.speed;
    p.velocityY = p.dir.y * p.speed;
    p.velocityZ = p.dir.z * p.speed;
    return true;
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    const endOrder = this.sequence;
    if (this.wires.length) this.stepWires(dt);
    for (const p of this.pool) {
      if (p.id === null || p.order >= endOrder) continue;
      if (p.attachment) {
        const { handle, entity, offset } = p.attachment;
        const collider = this.world.getCollider(handle);
        if (collider && this.hurtboxes.get(handle)?.entity === entity)
          Object.assign(p.pos, add(collider.translation(), offset));
      }
      const id = p.id;
      const travelS = Math.min(dt, Math.max(0, p.remainingS));
      let distance = p.speed * travelS;
      if (p.gravity !== 0) {
        const dx = p.velocityX * travelS;
        const dy = p.velocityY * travelS - (p.gravity * travelS * travelS) / 2;
        const dz = p.velocityZ * travelS;
        p.velocityY -= p.gravity * travelS;
        distance = Math.hypot(dx, dy, dz);
        if (distance > 0)
          Object.assign(p.dir, {
            x: dx / distance,
            y: dy / distance,
            z: dz / distance,
          });
      }
      let intercepted = false;
      while (distance > 0 && p.id === id) {
        const member =
          p.team === 'player'
            ? CollisionGroup.PlayerProjectile
            : p.team === 'enemy'
              ? CollisionGroup.EnemyProjectile
              : CollisionGroup.PlayerProjectile |
                CollisionGroup.EnemyProjectile;
        const targets =
          shotObstacles |
          (p.team === 'player'
            ? CollisionGroup.Enemy
            : p.team === 'enemy'
              ? CollisionGroup.Player
              : CollisionGroup.Player | CollisionGroup.Enemy);
        const ray = new Ray(p.pos, p.dir);
        const hit = this.world.castRayAndGetNormal(
          ray,
          distance,
          true,
          undefined,
          interactionGroups(member, targets),
          undefined,
          undefined,
          (collider) => this.canHit(collider, p),
        );
        if (hit) {
          const box = struckHurtbox(this.world, this.hurtboxes, ray, hit);
          const point = {
            x: p.pos.x + p.dir.x * hit.timeOfImpact,
            y: p.pos.y + p.dir.y * hit.timeOfImpact,
            z: p.pos.z + p.dir.z * hit.timeOfImpact,
          };
          p.distanceM += hit.timeOfImpact;
          const curve = p.damageFalloff;
          const progress =
            curve && p.distanceM > curve.startM
              ? Math.min(
                  1,
                  (p.distanceM - curve.startM) / (curve.endM - curve.startM),
                )
              : 0;
          const zone = box?.headshot
            ? (p.headshotMultiplier ?? box.multiplier)
            : (box?.multiplier ?? 1);
          const amount =
            p.damage * (1 - progress * (1 - (curve?.minScale ?? 1))) * zone;
          const weapons = this.tuning.weapons;
          const info = {
            amount,
            distanceM: p.distanceM,
            powerId: p.powerId,
            source: p.owner,
            weaponId: p.weaponId,
            tags: p.tags,
            point,
            dir: { ...p.dir },
            ...(box?.headshot ? { headshot: true } : {}),
            ...(p.firearmKnockback
              ? {
                  knockback: Math.min(
                    weapons.hitKnockbackMax,
                    amount * weapons.hitKnockbackPerDamage,
                  ),
                }
              : {}),
            ...(p.statuses ? { statuses: p.statuses } : {}),
          };
          if (box && p.id !== null) {
            const hitInfo: ProjectileHit = {
              projectile: p.id,
              owner: p.owner,
              team: p.team,
              target: box.entity,
              point,
              dir: { ...p.dir },
              speed: p.speed,
            };
            if (
              [...this.interceptors].some((intercept) => intercept(hitInfo))
            ) {
              if (p.id !== id) break;
              // Przejęty (np. odbity): pocisk zostaje tuż przed punktem trafienia i leci dalej.
              p.pos.x = point.x - hitInfo.dir.x * 0.05;
              p.pos.y = point.y - hitInfo.dir.y * 0.05;
              p.pos.z = point.z - hitInfo.dir.z * 0.05;
              intercepted = true;
              break;
            }
          }
          if (p.id !== id) break;
          if (!box)
            this.bus.emit('world_hit', {
              point: { ...point },
              normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
              owner: p.owner,
              tags: p.tags,
            });
          if (p.tripwire) this.plant(p, point, hit.normal);
          if (!box && p.ricochetsRemaining > 0) {
            const normal = hit.normal;
            const dot =
              p.dir.x * normal.x + p.dir.y * normal.y + p.dir.z * normal.z;
            p.dir.x -= 2 * dot * normal.x;
            p.dir.y -= 2 * dot * normal.y;
            p.dir.z -= 2 * dot * normal.z;
            const velocityDot =
              p.velocityX * normal.x +
              p.velocityY * normal.y +
              p.velocityZ * normal.z;
            p.velocityX -= 2 * velocityDot * normal.x;
            p.velocityY -= 2 * velocityDot * normal.y;
            p.velocityZ -= 2 * velocityDot * normal.z;
            p.ricochetsRemaining--;
            // Tolerancja numeryczna Rapier: kolejny ray zaczyna się poza powierzchnią.
            const separation = 1e-4;
            p.pos.x = point.x + p.dir.x * separation;
            p.pos.y = point.y + p.dir.y * separation;
            p.pos.z = point.z + p.dir.z * separation;
            distance = Math.max(0, distance - hit.timeOfImpact - separation);
            continue;
          }
          if (
            p.timed ||
            (p.sticky && box && this.damage.canDamage(p.owner, box.entity))
          ) {
            Object.assign(p.pos, point);
            p.speed = 0;
            p.gravity = 0;
            if (p.sticky && box)
              p.attachment = {
                entity: box.entity,
                handle: hit.collider.handle,
                offset: sub(point, hit.collider.translation()),
                multiplier: box.multiplier,
              };
            break;
          }
          if (p.explode) {
            // Centra podpocisków po uderzeniu w ścianę leżą po dostępnej stronie powierzchni.
            Object.assign(
              p.pos,
              !box && p.explode.cluster
                ? add(point, scale(hit.normal, 1e-4))
                : point,
            );
            const directTarget = box?.entity;
            this.detonate(
              p,
              directTarget === undefined
                ? undefined
                : () => this.damage.deal(directTarget, info),
            );
            break;
          }
          // Zapisujemy trafienie lub zwalniamy slot przed synchroniczną emisją obrażeń.
          const split = p.split;
          const rng = p.effectRng;
          const fragment =
            box && split
              ? {
                  owner: p.owner,
                  powerId: p.powerId,
                  weaponId: p.weaponId,
                  headshotMultiplier: p.headshotMultiplier,
                  damageFalloff: p.damageFalloff,
                  team: p.team,
                  origin: point,
                  dir: { ...p.dir },
                  speed: p.speed,
                  damage: p.damage * split.damageScale,
                  tags: p.tags,
                  lifetimeS: p.lifetimeS,
                  ignoreTarget: box.entity,
                }
              : undefined;
          const health = box && this.damage.health(box.entity);
          const headBeam =
            box?.headshot && p.headKillBeam
              ? {
                  beam: p.headKillBeam,
                  from: { ...point },
                  damage: p.damage,
                  owner: p.owner,
                  weaponId: p.weaponId,
                  tags: p.tags,
                  headshotMultiplier: p.headshotMultiplier,
                }
              : undefined;
          if (box) {
            p.hitTargets.push(box.entity);
            p.hitsRemaining--;
            p.damage *= 1 - p.falloff;
          }
          Object.assign(p.pos, point);
          distance = Math.max(0, distance - hit.timeOfImpact);
          if (!box || p.hitsRemaining <= 0) this.release(p);
          if (
            box &&
            this.damage.deal(box.entity, info) > 0 &&
            health?.dead &&
            fragment &&
            split &&
            rng
          )
            for (let i = 0; i < split.count; i++)
              this.spawn({
                ...fragment,
                dir: spreadDirection(fragment.dir, split.coneDeg / 2, rng),
              });
          if (box && headBeam && health?.dead)
            this.fireHeadBeams(
              headBeam.from,
              box.entity,
              headBeam,
              headBeam.beam,
              weapons.headshotMultiplier,
            );
          continue;
        }
        p.distanceM += distance;
        p.pos.x += p.dir.x * distance;
        p.pos.y += p.dir.y * distance;
        p.pos.z += p.dir.z * distance;
        break;
      }
      if (p.id !== id || intercepted) continue;
      p.remainingS -= dt;
      if (p.remainingS <= Number.EPSILON) {
        if (p.explode) this.detonate(p);
        else this.release(p);
      }
    }
  }

  /**
   * Pocisk trafia tylko hurtboxy (nie właściciela) i geometrię świata. Collidery ruchu postaci
   * (kapsuła character controllera wroga) nie są celami — inaczej „połykają” strzały w głowę,
   * bo obejmują sensor głowy.
   */
  private canHit(collider: Collider, p: Projectile): boolean {
    const box = this.hurtboxes.get(collider.handle);
    if (box)
      return (
        !p.timed && box.entity !== p.owner && !p.hitTargets.includes(box.entity)
      );
    const membership = collider.collisionGroups() >>> 16;
    if (
      p.piercesBlockers &&
      (membership & CollisionGroup.World) === 0 &&
      (membership & CollisionGroup.BulletBlocker) !== 0
    )
      return false;
    return !collider.isSensor() && (membership & shotObstacles) !== 0;
  }

  /**
   * Wiązka legendy po zabójstwie w głowę: do głów `count` najbliższych żywych wrogów w zasięgu
   * `rangeM` od `from`, widocznych (ściany świata zasłaniają, cienkie osłony nie). Zadaje
   * obrażenia jak strzał w głowę; wiązki nie wywołują kolejnych wiązek.
   */
  private fireHeadBeams(
    from: Vec3,
    killed: EntityId,
    p: {
      owner: EntityId;
      weaponId?: string;
      tags: readonly string[];
      damage: number;
      headshotMultiplier?: number;
    },
    beam: { count: number; rangeM: number },
    multiplierFallback: number,
  ): void {
    const heads: { id: EntityId; position: Vec3; distance: number }[] = [];
    for (const box of this.hurtboxes.values()) {
      if (
        !box.headshot ||
        box.entity === killed ||
        this.entities.team(box.entity) !== 'enemy' ||
        !this.damage.canDamage(p.owner, box.entity) ||
        this.damage.health(box.entity)?.dead !== false
      )
        continue;
      const collider = this.world.getCollider(box.colliderHandle);
      if (!collider?.isEnabled()) continue;
      const position = { ...collider.translation() };
      const d = distance(from, position);
      if (d > beam.rangeM || this.worldBetween(from, position)) continue;
      heads.push({ id: box.entity, position, distance: d });
    }
    heads.sort((a, b) => a.distance - b.distance || a.id - b.id);
    const targets = heads.filter(
      (head, index) => heads.findIndex((h) => h.id === head.id) === index,
    );
    const hits = targets.slice(0, beam.count);
    if (hits.length === 0) return;
    this.bus.emit('head_beam', {
      owner: p.owner,
      from: { ...from },
      to: hits.map((hit) => ({ ...hit.position })),
    });
    const amount = p.damage * (p.headshotMultiplier ?? multiplierFallback);
    for (const hit of hits)
      this.damage.deal(hit.id, {
        source: p.owner,
        weaponId: p.weaponId,
        amount,
        tags: p.tags,
        point: { ...hit.position },
        dir: normalize(sub(hit.position, from)),
        distanceM: hit.distance,
        headshot: true,
      });
  }

  /** Czy ściana świata (bez cienkich osłon) leży na odcinku. */
  private worldBetween(from: Vec3, to: Vec3): boolean {
    const length = distance(from, to);
    return (
      length > 0 &&
      !!this.world.castRay(
        new Ray(from, normalize(sub(to, from))),
        length,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(
          CollisionGroup.PlayerProjectile,
          CollisionGroup.World,
        ),
      )
    );
  }

  forEachActive(
    cb: (
      id: EntityId,
      pos: Vec3,
      dir: Vec3,
      team: Team,
      visualScale: number,
      /** Ciężki wybuchowy pocisk `#fire` rysowany jako kula ognia. */
      fireball: boolean,
      /** Rzucone ostrze plazmowe (`#blade_throw`) rysowane jako wirująca klinga. */
      thrownBlade: boolean,
      /** Pocisk spella (`#spell`), który rysuje `SpellFx`. */
      spell: boolean,
    ) => void,
  ): void {
    for (const p of this.pool)
      if (p.id !== null)
        cb(
          p.id,
          p.pos,
          p.dir,
          p.team,
          p.visualScale,
          !!p.explode && p.tags.includes('#fire') && p.tags.includes('#heavy'),
          p.tags.includes('#blade_throw'),
          p.tags.includes('#spell'),
        );
  }

  get activeCount(): number {
    return this.pool.reduce((count, p) => count + Number(p.id !== null), 0);
  }

  dispose(): void {
    this.wires.length = 0;
    for (const p of this.pool) this.release(p);
  }

  private detonate(p: Projectile, directHit?: () => void): void {
    const explosion = p.explode!;
    const point = { ...p.pos };
    const owner = p.owner;
    const team = p.team;
    const weaponId = p.weaponId;
    const powerId = p.powerId;
    const rng = p.effectRng;
    const radiusM = blastRadius(explosion.radiusM, this.damage.stats(owner));
    const blastTags = blastDamageTags(explosion.tags);
    const contactTags = p.tags;
    const targets = queryHurtboxes(
      this.world,
      this.hurtboxes,
      new Ball(radiusM),
      point,
      { x: 0, y: 0, z: 0, w: 1 },
    );
    const attached = p.attachment;
    const contactDamage = p.damage * (attached?.multiplier ?? 1);
    this.release(p);
    directHit?.();
    if (
      attached &&
      this.hurtboxes.get(attached.handle)?.entity === attached.entity
    )
      this.damage.deal(attached.entity, {
        source: owner,
        weaponId,
        powerId,
        amount: contactDamage,
        tags: contactTags,
        point,
      });
    for (const box of targets) {
      if (
        box.entity === owner ||
        (explosion.enemiesOnly && this.entities.team(box.entity) !== 'enemy')
      )
        continue;
      const cover =
        explosion.wallsShield && this.world.getCollider(box.colliderHandle);
      if (cover && this.wallBetween(point, cover.translation())) continue;
      this.damage.deal(box.entity, {
        source: owner,
        weaponId,
        powerId,
        amount: explosion.damage,
        tags: blastTags,
        point,
        ...(explosion.statuses ? { statuses: explosion.statuses } : {}),
      });
    }
    if (explosion.cluster && rng) {
      const cluster = explosion.cluster;
      for (let i = 0; i < cluster.count; i++) {
        const { dir, distanceM, lifetimeS } = sampleClusterCharge(
          rng,
          cluster.scatterM,
          this.tuning.weapons,
        );
        this.spawn({
          owner,
          team,
          origin: point,
          weaponId,
          powerId,
          dir,
          speed: distanceM / lifetimeS,
          damage: 0,
          tags: explosion.tags,
          lifetimeS,
          timed: true,
          explode: {
            radiusM: cluster.radiusM,
            damage: cluster.damage,
            tags: explosion.tags,
          },
        });
      }
    }
    this.bus.emit('explosion', {
      point,
      radiusM,
      owner,
      tags: blastTags,
    });
  }

  private release(p: Projectile): void {
    if (p.id === null) return;
    const id = p.id;
    p.id = null;
    this.entities.destroy(id);
  }
}

function normalized(dir: Vec3): Vec3 {
  const length = Math.hypot(dir.x, dir.y, dir.z);
  if (!(length > 0) || !Number.isFinite(length))
    throw new Error('Kierunek pocisku musi być skończony i niezerowy.');
  return { x: dir.x / length, y: dir.y / length, z: dir.z / length };
}
