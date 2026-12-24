import type { Collider, World } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../combat/damage';
import { StatusSystem } from '../combat/status';
import { PlayerEnergy } from '../combat/powers/energy';
import type { Power, PowerInput } from '../combat/powers/power';
import type { PowerLevel } from '../combat/powers/powerSchema';
import { createPowerFromDefinition } from '../combat/powers/registry';
import { ProjectileSystem } from '../combat/weapons/projectiles';
import { EntityRegistry } from '../core/entities';
import { EventBus } from '../core/events';
import type { EntityId, GameEvents } from '../core/events';
import { SIM_DT } from '../core/loop';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { tuning as defaults } from '../core/tuning';
import { CollisionGroup, initPhysics, interactionGroups } from '../physics';
import { createPowerWorld } from '../physics/powerWorld';
import { powerAtLevel } from '../progression/patches';
import { PLAYER_STATS } from './simulator';

export interface LabEnemy {
  x: number;
  z: number;
  /** Środek ciała (m); domyślnie 1. */
  y?: number;
  hp?: number;
  kind?: string;
  neutral?: boolean;
}

export interface LabBox {
  center: Vec3;
  size: Vec3;
}

export interface SpellLabOptions {
  level?: PowerLevel;
  enemies?: readonly LabEnemy[];
  walls?: readonly LabBox[];
  /** Bez podłogi pod graczem i wrogami. */
  noFloor?: boolean;
  playerHp?: number;
  energyRegen?: number;
  freeCast?: boolean;
}

const idle: PowerInput = { pressed: false, held: false, released: false };
const EYE_M = 0.65;

/**
 * Sala pomiarowa jednego spella na prawdziwej fizyce: gracz w (0, 1, 0) patrzy ku −Z,
 * wrogowie to nieruchome hurtboxy. Służy pomiarom balansu i testom jednostkowym.
 */
export class SpellLab {
  readonly bus = new EventBus();
  readonly entities = new EntityRegistry(this.bus);
  readonly damage = new DamageSystem(this.bus, this.entities);
  readonly hurtboxes = new Hurtboxes();
  readonly statuses: StatusSystem;
  readonly projectiles: ProjectileSystem;
  readonly energy: PlayerEnergy;
  readonly power: Power;
  readonly player: EntityId;
  readonly health: Health;
  readonly enemies: { id: EntityId; position: Vec3; health: Health }[] = [];
  readonly effects: GameEvents['power_effect'][] = [];
  readonly tuning = structuredClone(defaults);
  /** Środek kapsuły gracza. */
  position: Vec3;
  dir: Vec3 = { x: 0, y: 0, z: -1 };
  yaw = 0;
  timeS = 0;
  private readonly world: World;
  private readonly body: Collider;

  static async create(
    id: string,
    options: SpellLabOptions = {},
  ): Promise<SpellLab> {
    return new SpellLab(await initPhysics(), id, options);
  }

  private constructor(
    rapier: Awaited<ReturnType<typeof initPhysics>>,
    id: string,
    options: SpellLabOptions,
  ) {
    const { bus, damage, entities, tuning } = this;
    const world = new rapier.World({ x: 0, y: 0, z: 0 });
    this.world = world;
    this.position = { x: 0, y: tuning.player.capsuleHeight / 2, z: 0 };
    const solid = ({ center, size }: LabBox) =>
      world.createCollider(
        rapier.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
          .setTranslation(center.x, center.y, center.z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
    if (!options.noFloor)
      solid({
        center: { x: 0, y: -0.5, z: 0 },
        size: { x: 80, y: 1, z: 80 },
      });
    options.walls?.forEach(solid);
    const stats = new Stats({
      ...PLAYER_STATS,
      damage: 1,
      energyRegen: options.energyRegen ?? PLAYER_STATS.energyRegen,
    });
    this.player = entities.create('player', 'player');
    this.health = new Health(() => options.playerHp ?? 100);
    damage.register(this.player, this.health, { stats });
    this.body = world.createCollider(
      rapier.ColliderDesc.capsule(
        tuning.player.capsuleHeight / 2 - tuning.player.capsuleRadius,
        tuning.player.capsuleRadius,
      )
        .setTranslation(this.position.x, this.position.y, this.position.z)
        .setCollisionGroups(interactionGroups(CollisionGroup.Player, 0xffff)),
    );
    this.hurtboxes.add(this.player, this.body);
    for (const enemy of options.enemies ?? []) {
      const entity = entities.create(
        enemy.kind ?? 'assaulter',
        enemy.neutral ? 'neutral' : 'enemy',
      );
      const health = new Health(() => enemy.hp ?? 100);
      damage.register(entity, health);
      const position = { x: enemy.x, y: enemy.y ?? 1, z: enemy.z };
      const collider = world.createCollider(
        rapier.ColliderDesc.capsule(0.55, 0.35)
          .setTranslation(position.x, position.y, position.z)
          .setCollisionGroups(interactionGroups(CollisionGroup.Enemy, 0xffff)),
      );
      this.hurtboxes.add(entity, collider);
      this.enemies.push({ id: entity, position, health });
    }
    world.step();
    this.statuses = new StatusSystem(bus, damage, {
      position: (target) =>
        this.enemies.find((enemy) => enemy.id === target)?.position ?? null,
      targets: () => this.living().map((enemy) => enemy.id),
    });
    this.projectiles = new ProjectileSystem(
      world,
      entities,
      this.hurtboxes,
      damage,
      bus,
      tuning,
    );
    this.energy = new PlayerEnergy(this.player, stats, bus, tuning);
    const definition = powerAtLevel(id, options.level ?? 1);
    this.power = createPowerFromDefinition(
      options.freeCast ? { ...definition, cost: 0, cooldownS: 0 } : definition,
      {
        owner: this.player,
        bus,
        tuning,
        damage,
        statuses: this.statuses,
        energy: this.energy,
        projectiles: this.projectiles,
        aim: () => ({
          origin: { ...this.position, y: this.position.y + EYE_M },
          dir: this.dir,
        }),
        targets: () =>
          this.living().map(({ id: target, position }) => ({
            id: target,
            position,
            ...(entities.team(target) === 'neutral' ? { neutral: true } : {}),
          })),
        castWall: (origin, dir, max) => {
          const hit = world.castRay(
            new rapier.Ray(origin, dir),
            max,
            true,
            undefined,
            interactionGroups(0xffff, CollisionGroup.World),
          );
          return hit ? hit.timeOfImpact : null;
        },
        kindOf: (target) => entities.kind(target),
        world: createPowerWorld({
          world,
          tuning,
          player: {
            getState: () =>
              ({
                position: { ...this.position },
                height: tuning.player.capsuleHeight,
                yaw: this.yaw,
                grounded: true,
              }) as ReturnType<
                Parameters<typeof createPowerWorld>[0]['player']['getState']
              >,
            teleport: (center) => {
              this.position = { ...center };
            },
          },
        }),
      },
    );
    bus.on('power_effect', (event) => this.effects.push(event));
  }

  living(): { id: EntityId; position: Vec3; health: Health }[] {
    return this.enemies.filter(({ health }) => !health.dead);
  }

  /** Wspólny krok: moc, energia, statusy i pociski, jak w scenie. */
  step(input: PowerInput = idle, worldScale = 1): void {
    const dt = SIM_DT;
    const world = dt * worldScale;
    this.timeS += dt;
    this.body.setTranslation(this.position);
    this.world.step();
    this.power.step(dt, input, world);
    this.energy.step(dt);
    this.damage.step(world);
    this.statuses.step(world);
    this.projectiles.step(world);
  }

  cast(): void {
    this.step({ pressed: true, held: true, released: false });
  }

  run(seconds: number, input: PowerInput = idle): void {
    for (let i = 0; i < Math.round(seconds / SIM_DT); i++) this.step(input);
  }

  /** Pocisk wroga lecący w gracza. */
  shoot(from: Vec3, damage = 12, speed = 20): EntityId {
    const to = { ...this.position, y: this.position.y + 0.3 };
    return this.projectiles.spawn({
      owner: this.enemies[0]!.id,
      team: 'enemy',
      origin: from,
      dir: { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z },
      speed,
      damage,
      tags: ['#gun'],
      lifetimeS: 4,
    });
  }

  /** Zabiera graczowi zdrowie bez trafienia. */
  hurt(amount: number): void {
    this.health.set(this.health.current - amount);
  }

  taken(index: number): number {
    const { health } = this.enemies[index]!;
    return health.max - health.current;
  }

  effect(kind: GameEvents['power_effect']['effect']): number {
    return this.effects.filter(({ effect }) => effect === kind).length;
  }

  dispose(): void {
    this.power.reset();
    this.projectiles.dispose();
    this.statuses.dispose();
    this.energy.dispose();
    this.world.free();
  }
}
