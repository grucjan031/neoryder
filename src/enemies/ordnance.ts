import {
  ColliderDesc,
  QueryFilterFlags,
  Ray,
  RigidBodyDesc,
} from '@dimforge/rapier3d-compat';
import type { Collider, RigidBody } from '@dimforge/rapier3d-compat';
import { Health } from '../combat/damage';
import type { GameContext } from '../core/context';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { CollisionGroup, interactionGroups, shotObstacles } from '../physics';
import { leapPosition } from './assaulterMoves';
import type { BlastTarget } from './explosion';
import { detonateBlast } from './explosion';
import type { EnemyDefinition } from './enemySchema';
import type { Enemy, EnemyDependencies } from './types';

const epsilon = 1e-6;
const UP: Vec3 = { x: 0, y: 1, z: 0 };

export type OrdnanceKind = 'grenade' | 'shell' | 'rocket' | 'mine';
/**
 * `flight`: lot (granat, pocisk moździerza, rakieta); `fuse`: granat na ziemi przed wybuchem;
 * `arming`/`armed`/`beep`: kolejne fazy miny.
 */
export type OrdnancePhase = 'flight' | 'fuse' | 'arming' | 'armed' | 'beep';

type Params<K extends 'grenade' | 'mortar' | 'rocket' | 'mines'> = NonNullable<
  EnemyDefinition[K]
>;
export type GrenadeParams = Params<'grenade'>;
export type MortarParams = Params<'mortar'>;
export type RocketParams = Params<'rocket'>;
export type MineParams = Params<'mines'>;

interface Blast {
  radiusM: number;
  damage: number;
  falloff: number;
  hurtsEnemies: boolean;
}

/**
 * Stan ładunku (serializowalny, bez obiektów Three.js): widok czyta go do rysowania, symulacja
 * do prowadzenia toru, zapalnika i wybuchu.
 */
export interface OrdnanceItem {
  readonly id: EntityId;
  readonly kind: OrdnanceKind;
  readonly owner: EntityId;
  phase: OrdnancePhase;
  /** Czas w bieżącej fazie, s. */
  ageS: number;
  /** Czas trwania bieżącej fazy, s (rakieta: do końca żywotności; uzbrojona mina: 0). */
  durationS: number;
  position: Vec3;
  previous: Vec3;
  /** Tor łukowy (granat, pocisk moździerza): start i środek lądowania. */
  from: Vec3;
  to: Vec3;
  apexM: number;
  /** Rakieta: kierunek lotu (jednostkowy). */
  dir: Vec3;
  /** Poziom podłoża pod ładunkiem (rysowanie kręgu na ziemi). */
  groundY: number;
  blast: Blast;
  /** Czy gracz może go zestrzelić (ma ciało fizyczne i hurtbox). */
  shootable: boolean;
  /** B-Z20: bok rzucanej bryły (skrzynia Kolosa), 0 = zwykły granat (kula). */
  crateM: number;
  hitRadiusM: number;
  /** Rakieta. */
  speedMS: number;
  turnRateDegS: number;
  lifetimeS: number;
  triggerM: number;
  /** Mina. */
  armS: number;
  beepS: number;
  despawnS: number;
  /** Mina: odliczanie do zniknięcia po śmierci właściciela; null = właściciel żyje. */
  orphanS: number | null;
  done: boolean;
}

interface PooledBody {
  body: RigidBody;
  collider: Collider;
  busy: boolean;
}

type OrdnanceDeps = Pick<
  EnemyDependencies,
  'world' | 'entities' | 'damage' | 'hurtboxes' | 'getTarget'
>;

export interface OrdnanceTarget {
  position: Vec3;
  velocity?: Vec3;
  height?: number;
}

const length = (v: Vec3): number => Math.hypot(v.x, v.y, v.z);
const normalized = (v: Vec3): Vec3 => {
  const l = length(v);
  return l > epsilon ? { x: v.x / l, y: v.y / l, z: v.z / l } : { ...UP };
};

/** Nowy kierunek po skręcie `dir` ku `want` o co najwyżej `maxRad` (interpolacja sferyczna). */
export function turnDirection(dir: Vec3, want: Vec3, maxRad: number): Vec3 {
  const a = normalized(dir);
  const b = normalized(want);
  const cos = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const angle = Math.acos(cos);
  if (angle <= maxRad) return b;
  const sin = Math.sin(angle);
  if (sin < 1e-4) {
    // Cel dokładnie z tyłu: obrót wokół osi pionowej.
    const c = Math.cos(maxRad);
    const s = Math.sin(maxRad);
    return normalized({ x: a.x * c + a.z * s, y: a.y, z: -a.x * s + a.z * c });
  }
  const k0 = Math.sin(angle - maxRad) / sin;
  const k1 = Math.sin(maxRad) / sin;
  return normalized({
    x: a.x * k0 + b.x * k1,
    y: a.y * k0 + b.y * k1,
    z: a.z * k0 + b.z * k1,
  });
}

/**
 * Ładunki wrogów (B-Z14): granat, pocisk moździerza, rakieta i mina. Jedna ścieżka dla wszystkich:
 * pula ciał fizycznych (sensor w grupie wrogów, więc każda broń gracza może go trafić), Health
 * w DamageSystem i wspólny wybuch obszarowy z `explosion.ts`. Zestrzelony ładunek wybucha w miejscu.
 * Pocisk moździerza leci wysoko i nie jest zestrzeliwalny (nie ma ciała).
 */
export class OrdnanceSystem {
  readonly items: OrdnanceItem[] = [];
  private readonly pool: PooledBody[] = [];
  private readonly slots = new Map<EntityId, PooledBody>();
  private readonly off: (() => void)[];
  private readonly settings: GameContext['tuning']['enemies']['ordnance'];

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'tuning'>,
    private readonly deps: OrdnanceDeps,
    private readonly neighbors: () => readonly Enemy[],
  ) {
    this.settings = ctx.tuning.enemies.ordnance;
    this.off = [
      ctx.bus.on('damage_dealt', (e) => {
        if (!e.killed) return;
        const item = this.items.find((i) => i.id === e.target);
        if (item && !item.done) this.detonate(item);
      }),
      ctx.bus.on('enemy_killed', ({ id }) => {
        for (const item of this.items)
          if (item.owner === id && item.kind === 'mine' && !item.done)
            item.orphanS ??= item.despawnS;
      }),
    ];
  }

  get active(): number {
    return this.items.length;
  }

  /** Aktywne miny postawione przez `owner`. */
  minesOf(owner: EntityId): number {
    let n = 0;
    for (const item of this.items)
      if (item.kind === 'mine' && item.owner === owner && !item.done) n++;
    return n;
  }

  private room(): boolean {
    return this.items.length < this.settings.maxActive;
  }

  private clear3(a: Vec3, b: Vec3): boolean {
    const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (l <= epsilon) return true;
    return (
      this.deps.world.castRay(
        new Ray(a, {
          x: (b.x - a.x) / l,
          y: (b.y - a.y) / l,
          z: (b.z - a.z) / l,
        }),
        l,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.EnemyProjectile, shotObstacles),
      ) === null
    );
  }

  /** Podłoże pod punktem (promień w dół od `fromY`); null, gdy brak podłoża w zasięgu. */
  ground(x: number, fromY: number, z: number): number | null {
    const hit = this.deps.world.castRay(
      new Ray({ x, y: fromY, z }, { x: 0, y: -1, z: 0 }),
      this.settings.groundProbeM,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.EnemyProjectile, shotObstacles),
    );
    return hit ? fromY - hit.timeOfImpact : null;
  }

  private arcClear(from: Vec3, to: Vec3, apexM: number): boolean {
    let point = from;
    for (let i = 1; i <= this.settings.arcSegments; i++) {
      const next = leapPosition(from, to, i, this.settings.arcSegments, apexM);
      if (!this.clear3(point, next)) return false;
      point = next;
    }
    return true;
  }

  private acquire(position: Vec3, radius: number): PooledBody {
    let slot = this.pool.find((p) => !p.busy);
    if (!slot) {
      const body = this.deps.world.createRigidBody(
        RigidBodyDesc.kinematicPositionBased()
          .lockRotations()
          .setTranslation(position.x, position.y, position.z),
      );
      const collider = this.deps.world.createCollider(
        ColliderDesc.ball(radius)
          .setSensor(true)
          .setCollisionGroups(interactionGroups(CollisionGroup.Enemy, 0xffff)),
        body,
      );
      slot = { body, collider, busy: false };
      this.pool.push(slot);
    }
    slot.busy = true;
    slot.body.setEnabled(true);
    slot.collider.setRadius(radius);
    this.place(slot, position);
    return slot;
  }

  private place(slot: PooledBody, p: Vec3): void {
    slot.body.setTranslation(p, true);
    slot.body.setNextKinematicTranslation(p);
  }

  private create(
    kind: OrdnanceKind,
    owner: EntityId,
    init: Partial<OrdnanceItem> & {
      position: Vec3;
      blast: Blast;
      hitRadiusM: number;
      hp?: number;
    },
  ): OrdnanceItem {
    const id = this.deps.entities.create('ordnance', 'enemy');
    this.ctx.bus.emit('enemy_ordnance', { id, owner });
    const { hp, ...fields } = init;
    const shootable = hp !== undefined;
    const item: OrdnanceItem = {
      id,
      kind,
      owner,
      phase: 'flight',
      ageS: 0,
      durationS: 0,
      previous: { ...init.position },
      from: { ...init.position },
      to: { ...init.position },
      apexM: 0,
      dir: { ...UP },
      groundY: init.position.y,
      shootable,
      crateM: 0,
      speedMS: 0,
      turnRateDegS: 0,
      lifetimeS: 0,
      triggerM: 0,
      armS: 0,
      beepS: 0,
      despawnS: 0,
      orphanS: null,
      done: false,
      ...fields,
    };
    if (shootable) {
      const slot = this.acquire(item.position, init.hitRadiusM);
      this.slots.set(id, slot);
      this.deps.entities.bindCollider(id, slot.collider.handle);
      this.deps.hurtboxes.add(id, slot.collider);
      this.deps.damage.register(id, new Health(() => hp), {
        deathEvent: 'none',
      });
    }
    this.items.push(item);
    return item;
  }

  private telegraph(item: OrdnanceItem, kind: string, durationS: number): void {
    // Ładunek nie jest zarejestrowanym wrogiem, więc audio nie znajdzie go po id — dajemy punkt.
    this.ctx.bus.emit('enemy_telegraph', {
      id: item.id,
      kind,
      durationS,
      point: { ...item.position },
    });
  }

  /** Granat po łuku w pobliże celu (z rozrzutem i lekkim wyprzedzeniem); false, gdy rzut niemożliwy. */
  throwGrenade(
    owner: EntityId,
    rng: Rng,
    from: Vec3,
    target: OrdnanceTarget,
    p: GrenadeParams & { crateM?: number },
    damage: number,
  ): boolean {
    if (!this.room()) return false;
    const dist = Math.hypot(
      target.position.x - from.x,
      target.position.z - from.z,
    );
    if (dist < p.minRangeM || dist > p.maxRangeM) return false;
    const flightS = Math.max(this.settings.minFlightS, dist / p.speedMS);
    const lead = flightS * p.leadFactor;
    const angle = rng.float(0, Math.PI * 2);
    const radius = p.scatterM * Math.sqrt(rng.float(0, 1));
    const x =
      target.position.x +
      (target.velocity?.x ?? 0) * lead +
      Math.cos(angle) * radius;
    const z =
      target.position.z +
      (target.velocity?.z ?? 0) * lead +
      Math.sin(angle) * radius;
    const feetY = target.position.y - (target.height ?? 1.8) / 2;
    const groundY = this.ground(x, feetY + 1, z);
    if (groundY === null) return false;
    const land = { x, y: groundY + p.hitRadiusM, z };
    // Niski sufit albo przeszkoda nad torem: łuk spłaszcza się (60%, potem 30% wysokości).
    const apexM = [1, 0.6, 0.3]
      .map((k) => p.apexM * k)
      .find((apex) => this.arcClear(from, land, apex));
    if (apexM === undefined) return false;
    const item = this.create('grenade', owner, {
      position: { ...from },
      from: { ...from },
      to: land,
      apexM,
      durationS: flightS,
      groundY: groundY + this.settings.groundLiftM,
      blast: {
        radiusM: p.radiusM,
        damage,
        falloff: p.falloff,
        hurtsEnemies: p.hurtsEnemies,
      },
      hitRadiusM: p.hitRadiusM,
      hp: p.hp,
      crateM: p.crateM ?? 0,
      // Czas zapalnika po lądowaniu trzymamy w `beepS`, dopóki granat leci.
      beepS: p.fuseS,
    });
    this.telegraph(item, 'grenade', flightS + p.fuseS);
    return true;
  }

  /** Znacznik moździerza przy `aim` i pocisk spadający z wysokiego łuku; false poza zasięgiem. */
  fireMortar(
    owner: EntityId,
    from: Vec3,
    aim: OrdnanceTarget,
    p: MortarParams,
    damage: number,
  ): boolean {
    if (!this.room()) return false;
    const dist = Math.hypot(aim.position.x - from.x, aim.position.z - from.z);
    if (dist < p.minRangeM || dist > p.maxRangeM) return false;
    const feetY = aim.position.y - (aim.height ?? 1.8) / 2;
    const groundY = this.ground(aim.position.x, feetY + 1, aim.position.z);
    if (groundY === null) return false;
    const land = { x: aim.position.x, y: groundY, z: aim.position.z };
    const item = this.create('shell', owner, {
      position: { ...from },
      from: { ...from },
      to: land,
      apexM: p.apexM,
      durationS: p.markS,
      groundY: groundY + this.settings.groundLiftM,
      blast: {
        radiusM: p.radiusM,
        damage,
        falloff: p.falloff,
        hurtsEnemies: p.hurtsEnemies,
      },
      hitRadiusM: 0.2,
    });
    this.telegraph(item, 'mortar', p.markS);
    return true;
  }

  /** Rakieta z wylotu `from` w kierunku `dir`; false, gdy wylot zasłonięty albo cel za blisko. */
  fireRocket(
    owner: EntityId,
    from: Vec3,
    dir: Vec3,
    targetDistanceM: number,
    p: RocketParams,
    damage: number,
  ): boolean {
    if (!this.room() || targetDistanceM < p.minRangeM) return false;
    const d = normalized(dir);
    const ahead = {
      x: from.x + d.x * this.settings.muzzleClearM,
      y: from.y + d.y * this.settings.muzzleClearM,
      z: from.z + d.z * this.settings.muzzleClearM,
    };
    if (!this.clear3(from, ahead)) return false;
    const item = this.create('rocket', owner, {
      position: { ...from },
      dir: d,
      speedMS: p.speedMS,
      turnRateDegS: p.turnRateDegS,
      lifetimeS: p.lifetimeS,
      durationS: p.lifetimeS,
      triggerM: p.triggerM,
      blast: {
        radiusM: p.radiusM,
        damage,
        falloff: p.falloff,
        hurtsEnemies: p.hurtsEnemies,
      },
      hitRadiusM: p.hitRadiusM,
      hp: p.hp,
    });
    this.telegraph(item, 'rocket', p.lifetimeS);
    return true;
  }

  /** Mina w punkcie `point` (stopy); false przy limicie min właściciela albo bez podłoża. */
  placeMine(
    owner: EntityId,
    point: Vec3,
    p: MineParams,
    damage: number,
  ): boolean {
    if (!this.room() || this.minesOf(owner) >= p.maxMines) return false;
    const groundY = this.ground(point.x, point.y + 1, point.z);
    if (groundY === null) return false;
    const center = { x: point.x, y: groundY + p.hitRadiusM, z: point.z };
    const item = this.create('mine', owner, {
      position: center,
      phase: 'arming',
      durationS: p.armS,
      armS: p.armS,
      beepS: p.beepS,
      triggerM: p.triggerM,
      despawnS: p.despawnS,
      groundY: groundY + this.settings.groundLiftM,
      blast: {
        radiusM: p.radiusM,
        damage,
        falloff: p.falloff,
        hurtsEnemies: p.hurtsEnemies,
      },
      hitRadiusM: p.hitRadiusM,
      hp: p.hp,
    });
    this.telegraph(item, 'mineArm', p.armS);
    return true;
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    for (const item of [...this.items]) {
      if (item.done) continue;
      item.previous = { ...item.position };
      item.ageS += dt;
      if (item.orphanS !== null) {
        item.orphanS -= dt;
        if (item.orphanS <= 0) {
          this.release(item);
          continue;
        }
      }
      switch (item.kind) {
        case 'grenade':
          this.stepGrenade(item);
          break;
        case 'shell':
          this.stepShell(item);
          break;
        case 'rocket':
          this.stepRocket(item, dt);
          break;
        case 'mine':
          this.stepMine(item);
          break;
      }
    }
  }

  private move(item: OrdnanceItem, position: Vec3): void {
    item.position = position;
    const slot = this.slots.get(item.id);
    if (slot) this.place(slot, position);
  }

  private stepGrenade(item: OrdnanceItem): void {
    if (item.phase === 'flight') {
      this.move(
        item,
        leapPosition(
          item.from,
          item.to,
          Math.min(item.ageS, item.durationS),
          item.durationS,
          item.apexM,
        ),
      );
      if (item.ageS + epsilon >= item.durationS) {
        item.phase = 'fuse';
        item.ageS = 0;
        item.durationS = item.beepS;
        this.move(item, { ...item.to });
      }
    } else if (item.ageS + epsilon >= item.durationS) this.detonate(item);
  }

  private stepShell(item: OrdnanceItem): void {
    this.move(
      item,
      leapPosition(
        item.from,
        item.to,
        Math.min(item.ageS, item.durationS),
        item.durationS,
        item.apexM,
      ),
    );
    if (item.ageS + epsilon >= item.durationS) this.detonate(item);
  }

  private stepRocket(item: OrdnanceItem, dt: number): void {
    const target = this.deps.getTarget();
    if (target)
      item.dir = turnDirection(
        item.dir,
        {
          x: target.position.x - item.position.x,
          y: target.position.y - item.position.y,
          z: target.position.z - item.position.z,
        },
        (item.turnRateDegS * Math.PI * dt) / 180,
      );
    const step = item.speedMS * dt;
    const next = {
      x: item.position.x + item.dir.x * step,
      y: item.position.y + item.dir.y * step,
      z: item.position.z + item.dir.z * step,
    };
    const hit = this.deps.world.castRay(
      new Ray(item.position, item.dir),
      step,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.EnemyProjectile, shotObstacles),
    );
    if (hit) {
      this.move(item, {
        x: item.position.x + item.dir.x * hit.timeOfImpact,
        y: item.position.y + item.dir.y * hit.timeOfImpact,
        z: item.position.z + item.dir.z * hit.timeOfImpact,
      });
      this.detonate(item);
      return;
    }
    this.move(item, next);
    if (
      target &&
      Math.hypot(
        target.position.x - next.x,
        target.position.y - next.y,
        target.position.z - next.z,
      ) <= item.triggerM
    ) {
      this.detonate(item);
      return;
    }
    if (item.ageS + epsilon >= item.lifetimeS) this.detonate(item);
  }

  private stepMine(item: OrdnanceItem): void {
    if (item.phase === 'arming' && item.ageS + epsilon >= item.durationS) {
      item.phase = 'armed';
      item.ageS = 0;
      item.durationS = 0;
    }
    if (item.phase === 'beep') {
      if (item.ageS + epsilon >= item.durationS) this.detonate(item);
      return;
    }
    if (item.phase !== 'armed') return;
    const target = this.deps.getTarget();
    if (!target) return;
    const feet = target.position.y - (target.height ?? 1.8) / 2;
    if (
      Math.hypot(
        target.position.x - item.position.x,
        target.position.z - item.position.z,
      ) <= item.triggerM &&
      feet <= item.position.y + 1.2 &&
      feet >= item.position.y - 1.5
    ) {
      item.phase = 'beep';
      item.ageS = 0;
      item.durationS = item.beepS;
      this.telegraph(item, 'mineBeep', item.beepS);
    }
  }

  /** Wybuch w bieżącym miejscu ładunku: rani gracza (i wrogów z danych), potem ładunek znika. */
  detonate(item: OrdnanceItem): void {
    if (item.done) return;
    item.done = true;
    const targets: BlastTarget[] = [];
    const target = this.deps.getTarget();
    if (target)
      targets.push({
        id: target.id,
        point: { ...target.position },
      });
    if (item.blast.hurtsEnemies)
      for (const other of this.neighbors()) {
        if (
          other.removed ||
          other.current.state === 'dead' ||
          other.id === target?.id
        )
          continue;
        targets.push({
          id: other.id,
          point: {
            x: other.current.position.x,
            y: other.current.position.y + (other.definition.body?.centerY ?? 0),
            z: other.current.position.z,
          },
          friendly: true,
        });
      }
    detonateBlast(
      this.ctx.bus,
      this.deps.damage,
      {
        point: { ...item.position },
        radiusM: item.blast.radiusM,
        damage: item.blast.damage,
        falloff: item.blast.falloff,
        owner: item.id,
        tags: ['#explosion', `#${item.kind}`],
      },
      targets,
    );
    this.release(item);
  }

  /** Zdejmuje ładunek bez wybuchu (koniec fali, mina po śmierci właściciela). */
  release(item: OrdnanceItem): void {
    item.done = true;
    const slot = this.slots.get(item.id);
    if (slot) {
      this.deps.entities.unbindCollider(slot.collider.handle);
      slot.body.setEnabled(false);
      slot.busy = false;
      this.slots.delete(item.id);
      this.deps.hurtboxes.removeEntity(item.id);
      this.deps.damage.unregister(item.id);
    }
    this.deps.entities.destroy(item.id);
    const index = this.items.indexOf(item);
    if (index >= 0) this.items.splice(index, 1);
  }

  clear(): void {
    for (const item of [...this.items]) this.release(item);
  }

  dispose(): void {
    this.clear();
    for (const off of this.off) off();
    this.off.length = 0;
    for (const slot of this.pool) this.deps.world.removeRigidBody(slot.body);
    this.pool.length = 0;
  }
}
