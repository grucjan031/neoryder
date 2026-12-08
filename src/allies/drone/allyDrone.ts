import {
  Ball,
  ColliderDesc,
  QueryFilterFlags,
  Ray,
  RigidBodyDesc,
} from '@dimforge/rapier3d-compat';
import { Health } from '../../combat/damage';
import {
  add,
  distance,
  normalize,
  scale,
  sub,
  type Vec3,
} from '../../core/math';
import { Stats } from '../../core/stats';
import { CollisionGroup, interactionGroups } from '../../physics';
import type { SquadHost, SquadCommandRegister } from '../squad';
import {
  droneBase,
  resolveDrone,
  roleSchema,
  type DroneSelection,
} from './droneSchema';

const worldMask = interactionGroups(
  CollisionGroup.Player,
  CollisionGroup.World,
);
export class AllyDrone {
  readonly id;
  readonly health;
  readonly config;
  readonly role;
  previous: Vec3;
  position: Vec3;
  beam: Vec3 | null = null;
  private flashS = 0;
  shots = 0;
  remainingS = 0;
  private readonly body;
  private readonly collider;
  private readonly shape;
  private readonly off: (() => void)[] = [];
  private angle: number;
  private cooldown = 0;

  constructor(
    private readonly host: SquadHost,
    selection: DroneSelection,
  ) {
    const config = (this.config = resolveDrone(selection));
    this.role = selection.core;
    this.angle = host.ctx.rng.fork('allyDrone').float(0, Math.PI * 2);
    const feet = host.leader().position;
    this.previous = this.position = { ...feet, y: feet.y + config.heightM };
    this.id = host.entities.create('allyDrone', 'player');
    const stats = new Stats({ maxHealth: config.hp, moveSpeed: config.speed });
    this.health = new Health(() => stats.get('maxHealth'));
    host.damage.register(this.id, this.health, {
      stats,
      deathEvent: 'none',
      tagMultipliers: config.tagMultipliers,
    });
    this.body = host.world.createRigidBody(
      RigidBodyDesc.kinematicPositionBased().setTranslation(
        this.position.x,
        this.position.y,
        this.position.z,
      ),
    );
    this.collider = host.world.createCollider(
      ColliderDesc.ball(config.radiusM)
        .setSensor(true)
        .setCollisionGroups(
          interactionGroups(
            CollisionGroup.Player,
            CollisionGroup.EnemyProjectile | CollisionGroup.Enemy,
          ),
        ),
      this.body,
    );
    this.shape = new Ball(config.radiusM);
    host.entities.bindCollider(this.id, this.collider.handle);
    host.hurtboxes.add(this.id, this.collider);
    this.off.push(
      host.ctx.bus.on('damage_dealt', (e) => {
        if (e.target === this.id && e.killed) {
          this.remainingS = config.respawnS;
          this.collider.setEnabled(false);
          this.beam = null;
        }
      }),
    );
  }

  private visible(to: Vec3): boolean {
    const delta = sub(to, this.position);
    return !this.host.world.castRay(
      new Ray(this.position, normalize(delta)),
      distance(this.position, to),
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      worldMask,
    );
  }

  step(dt: number): void {
    const c = this.config;
    const leader = this.host.leader();
    this.previous = this.position;
    if (this.health.dead) {
      this.remainingS = Math.max(0, this.remainingS - dt);
      if (this.remainingS || !leader.alive) return;
      this.health.reset();
      this.previous = this.position = {
        ...leader.position,
        y: leader.position.y + c.heightM,
      };
      this.body.setTranslation(this.position, true);
      this.collider.setEnabled(true);
    }
    this.angle += c.orbitRadS * dt;
    const goal = add(leader.position, {
      x: Math.cos(this.angle) * c.orbitM,
      y: c.heightM,
      z: Math.sin(this.angle) * c.orbitM,
    });
    const delta = scale(
      normalize(sub(goal, this.position)),
      Math.min(c.speed * dt, distance(this.position, goal)),
    );
    const hit = this.host.world.castShape(
      this.position,
      { x: 0, y: 0, z: 0, w: 1 },
      delta,
      this.shape,
      0,
      1,
      false,
      QueryFilterFlags.EXCLUDE_SENSORS,
      worldMask,
    );
    this.position = add(this.position, scale(delta, hit?.time_of_impact ?? 1));
    this.body.setNextKinematicTranslation(this.position);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.flashS = Math.max(0, this.flashS - dt);
    if (!this.flashS) this.beam = null;
    if (!leader.alive) return;
    if (this.role === 'medic') {
      const hp = this.host.damage.health(leader.id);
      const to = {
        ...leader.position,
        y: leader.position.y + this.host.ctx.tuning.allies.colliderHeightM / 2,
      };
      if (
        !hp ||
        hp.dead ||
        hp.current >= hp.max * c.healThreshold ||
        distance(this.position, to) > c.rangeM ||
        !this.visible(to)
      )
        return;
      this.beam = to;
      if (this.cooldown) return;
      hp.heal(c.heal!);
      this.host.ctx.bus.emit('health_changed', {
        id: leader.id,
        current: hp.current,
        max: hp.max,
        tags: ['#drone_heal'],
      });
    } else {
      if (this.cooldown) return;
      let best: Vec3 | null = null;
      let bestScore = Infinity;
      for (const enemy of this.host.hostiles()) {
        const to = { ...enemy.position, y: enemy.position.y + enemy.centerM };
        const d = distance(this.position, to);
        const drone = this.host.entities.tags(enemy.id)?.has('#drone') ?? false;
        const score = d + (drone === (this.role === 'hunter') ? 0 : c.rangeM);
        if (d <= c.rangeM && score < bestScore && this.visible(to)) {
          best = to;
          bestScore = score;
        }
      }
      if (!best) return;
      this.beam = best;
      this.shots++;
      this.flashS = this.host.ctx.tuning.allyDrone.shotFlashS;
      this.host.projectiles.spawn({
        owner: this.id,
        team: 'player',
        origin: this.position,
        dir: normalize(sub(best, this.position)),
        speed: c.projectileSpeed,
        damage: c.damage!,
        tags: this.role === 'hunter' ? ['#elektrycznosc'] : ['#gun'],
        statuses: c.markS ? [{ id: 'marked', durationS: c.markS }] : undefined,
      });
    }
    this.cooldown = c.intervalS!;
  }

  snapshot() {
    return {
      role: this.role,
      hp: this.health.current,
      maxHp: this.health.max,
      respawnS: this.remainingS,
      position: this.position,
      activeBeam: !!this.beam,
      beam: this.beam,
      shots: this.shots,
    };
  }
  dispose(): void {
    for (const unsubscribe of this.off) unsubscribe();
    this.host.hurtboxes.removeEntity(this.id);
    this.host.damage.unregister(this.id);
    this.host.entities.destroy(this.id);
    this.host.world.removeRigidBody(this.body);
  }
}

export class DroneCompanion {
  active?: AllyDrone;
  constructor(
    private readonly host: SquadHost,
    private readonly selection?: DroneSelection,
  ) {
    this.reset();
  }
  reset(selection = this.selection): void {
    this.active?.dispose();
    this.active = selection ? new AllyDrone(this.host, selection) : undefined;
  }
  register(register: SquadCommandRegister): void {
    const spawn = (args: string[]) => {
      const role = roleSchema.safeParse(
        args[0] ?? this.selection?.core ?? droneBase.defaultCore,
      );
      if (!role.success) return 'hunter | gunship | medic';
      this.reset({ core: role.data });
      return JSON.stringify(this.active?.snapshot());
    };
    register('drone spawn', 'drone spawn [hunter|gunship|medic]', spawn);
    register('drone role', 'drone role <hunter|gunship|medic>', spawn);
    register('drone status', 'Stan drona', () =>
      JSON.stringify(this.active?.snapshot() ?? null),
    );
    register('drone kill', 'Zestrzel drona', () => {
      if (this.active)
        this.host.damage.deal(this.active.id, {
          source: null,
          amount: this.active.health.max,
          tags: ['#debug'],
        });
      return JSON.stringify(this.active?.snapshot() ?? null);
    });
  }
}
