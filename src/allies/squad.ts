import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { Collider, World } from '@dimforge/rapier3d-compat';
import { Health } from '../combat/damage';
import type { DamageSystem, Hurtboxes } from '../combat/damage';
import type { ProjectileSystem } from '../combat/weapons/projectiles';
import type { GameContext } from '../core/context';
import type { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import { allyStats, allyLevel, gearDefinitions } from './progression';
import type { AllyProgress } from '../core/metaTypes';
import type { PlayerEnergy } from '../combat/powers/energy';
import { BarrierPower } from '../combat/powers/barrier';
import { powerDefinitions } from '../combat/powers/definitions';
import type { StatusSystem } from '../combat/status/statusSystem';
import { length, normalize, sub, scale } from '../core/math';
import type { AbilityTarget } from './abilities';
import type { AllyAbility } from './allySchema';
import { CollisionGroup, interactionGroups } from '../physics';
import { resolveSquadOrder, type OrderHit, type SquadOrder } from './orders';
import { Ally } from './ally';
import type {
  AllyEnvironment,
  AllyEvent,
  AllyHostile,
  AllyLeader,
  AllyNavigation,
  AllyReviveSource,
  AllySnapshot,
} from './ally';
import { allyDefinitions } from './allySchema';
import type { SquadMemberState } from './roster';
import type { AllyBark } from './allySchema';
import { selectHostileTarget } from './targeting';
import type { HostileCandidate } from './targeting';

type RapierModule = typeof import('@dimforge/rapier3d-compat');

export interface SquadLeader extends AllyLeader {
  id: EntityId;
}

/** To, czego drużyna potrzebuje od sceny walki (RoomScene i kolejne tryby). */
export interface SquadHost {
  ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>;
  rapier: RapierModule;
  world: World;
  entities: EntityRegistry;
  damage: DamageSystem;
  hurtboxes: Hurtboxes;
  projectiles: ProjectileSystem;
  statuses?: Pick<StatusSystem, 'apply'>;
  energy?(): PlayerEnergy;
  aim?(): { origin: Vec3; dir: Vec3 };
  progress?(id: string): AllyProgress | undefined;
  navigation(): AllyNavigation | null;
  leader(): SquadLeader;
  /** Żywi wrogowie: stopy i wysokość środka sylwetki. */
  hostiles(
    includeUnalerted?: boolean,
  ): readonly Omit<AllyHostile, 'attackingPlayer'>[];
}

export interface AllyPose {
  position: Vec3;
  yaw: number;
}

interface Member {
  ally: Ally;
  collider: Collider;
  previous: AllyPose;
}

export type SquadCommandRegister = (
  name: string,
  help: string,
  run: (args: string[]) => string,
) => void;

/**
 * Drużyna gracza: tworzy sojuszników z danych, spina ich z modelem obrażeń (zdrowie, hurtbox,
 * pociski drużyny gracza), podaje im świat przez Rapiera i wybiera cele wrogom (`targetFor`).
 */
export class AllySquad {
  fieldBarrier?: BarrierPower;
  private readonly members: Member[] = [];
  private readonly off: (() => void)[] = [];
  /** Kto ostatnio ranił gracza: id wroga → czas drużyny. */
  private readonly attackers = new Map<EntityId, number>();
  /** Bieżący cel każdego wroga (histereza wyboru). */
  private readonly enemyTargets = new Map<EntityId, EntityId>();
  private hostileCache: AllyHostile[] = [];
  private timeS = 0;
  private _order: SquadOrder = { order: 'follow' };
  private resume: SquadOrder = { order: 'follow' };
  private focusUntil = 0;
  private formationYaw = 0;
  private hit: OrderHit = null;
  private readonly env: AllyEnvironment;

  /** Stojący towarzysze (Leczenie obejmuje drużynę). */
  standing(): { id: EntityId; position: Vec3 }[] {
    return this.members
      .filter(({ ally }) => !ally.down)
      .map(({ ally }) => ({ id: ally.entity, position: ally.center() }));
  }

  constructor(private readonly host: SquadHost) {
    const { bus } = host.ctx;
    this.env = {
      navigation: () => host.navigation(),
      clear: (from, to) => this.clear(from, to),
      ground: (point) => this.ground(point),
      hostiles: () => this.hostileCache,
      leader: () => {
        const leader = host.leader(),
          health = host.damage.health(leader.id);
        return {
          ...leader,
          hpFraction: health ? health.current / health.max : 1,
        };
      },
      useAbility: (self, ability, target, origin) =>
        this.useAbility(self, ability, target, origin),
      mates: (self) =>
        this.members
          .filter((m) => m.ally !== self && !m.ally.down)
          .map((m) => m.ally.position),
      fire: (self, shot) => {
        const w = self.definition.weapon;
        host.projectiles.spawn({
          owner: self.entity,
          team: 'player',
          origin: shot.origin,
          dir: shot.dir,
          speed: w.projectileSpeed,
          damage: host.damage.stats(self.entity)?.get('damage') ?? w.damage,
          lifetimeS: w.projectileLifetimeS,
          tags: w.tags,
        });
      },
      emit: (self, event) => this.emit(self, event),
    };
    this.off.push(
      bus.on('damage_dealt', ({ source, target, killed }) => {
        if (source !== null && target === host.leader().id)
          this.attackers.set(source, this.timeS);
        if (!killed) return;
        const member = this.members.find((m) => m.ally.entity === target);
        if (member) {
          member.ally.knockDown(source);
          this.sync(member);
        }
      }),
      bus.on('enemy_killed', ({ id, killer }) => {
        this.attackers.delete(id);
        this.enemyTargets.delete(id);
        const member = this.members.find((m) => m.ally.entity === killer);
        if (member) member.ally.kills++;
      }),
    );
  }

  get size(): number {
    return this.members.length;
  }
  get order(): SquadOrder {
    return this._order;
  }
  /** Zabójstwa całej drużyny (bez gracza). */
  get kills(): number {
    return this.members.reduce((sum, m) => sum + m.ally.kills, 0);
  }

  get(id: string): Ally | undefined {
    return this.members.find((m) => m.ally.definition.id === id)?.ally;
  }

  /** Dodaje sojusznika z `src/data/allies`; null, gdy już jest w drużynie albo brak miejsca. */
  add(id: string, feet: Vec3, hp?: number): Ally | null {
    const definition = allyDefinitions.get(id);
    if (!definition) throw new Error(`Nieznany sojusznik: ${id}`);
    const t = this.host.ctx.tuning.allies;
    if (this.get(id) || this.members.length >= t.maxSquad) return null;
    const { entities, damage, hurtboxes, world, rapier } = this.host;
    // Drużyna neutralna w rejestrze: powalenie nie emituje `player_died` ani `enemy_killed`.
    const entity = entities.create(`ally:${id}`, 'neutral');
    const progress = this.host.progress?.(id);
    const stats = allyStats(definition, progress);
    const health = new Health(() => stats.get('maxHealth'));
    const taken = new Set<number>(this.members.map((m) => m.ally.slot));
    let slot = 0;
    while (taken.has(slot)) slot++;
    const ally = new Ally(
      entity,
      definition,
      slot,
      feet,
      health,
      stats,
      this.env,
      t,
      this.host.ctx.rng.fork(`ally:${id}`),
    );
    ally.level = allyLevel(progress?.xp ?? 0);
    ally.reviveAfterS = gearDefinitions.get(progress?.gear ?? '')?.reviveAfterS;
    damage.register(entity, health, {
      stats,
      invulnerable: () => ally.invulnerable,
      // Gracz i drużyna nie ranią sojuszników (wybuchy, moce obszarowe).
      guard: (info) => (this.friendly(info.source) ? 0 : 1),
    });
    // Sensor: trafiają go pociski i ciosy wrogów, ale nikogo nie blokuje (gracz przechodzi).
    const collider = world.createCollider(
      rapier.ColliderDesc.capsule(
        Math.max(0.01, t.colliderHeightM / 2 - t.colliderRadiusM),
        t.colliderRadiusM,
      )
        .setSensor(true)
        .setCollisionGroups(
          interactionGroups(
            CollisionGroup.Player,
            CollisionGroup.EnemyProjectile | CollisionGroup.Enemy,
          ),
        ),
    );
    hurtboxes.add(entity, collider);
    entities.bindCollider(entity, collider.handle);
    const member: Member = { ally, collider, previous: pose(ally) };
    this.members.push(member);
    ally.setOrder(this._order, this.formationYaw);
    if (hp !== undefined) {
      if (hp <= 0) ally.knockDown(null);
      else health.set(Math.min(hp, health.max));
    }
    this.sync(member);
    this.host.ctx.bus.emit('ally_spawned', { id: entity, ally: id });
    return ally;
  }

  /** Dołącza sojusznika przy graczu (wejście do pokoju); `hp` z zapisu runu, 0 = powalony. */
  join(id: string, hp?: number, state?: SquadMemberState): Ally | null {
    const ally = this.add(
      id,
      this.spot(this.host.leader().position, this.members.length),
      hp,
    );
    if (state) ally?.restoreAttempt(state);
    return ally;
  }

  refreshProgress(id: string): void {
    const ally = this.get(id);
    if (!ally) return;
    const progress = this.host.progress?.(id);
    ally.level = allyLevel(progress?.xp ?? 0);
    ally.reviveAfterS = gearDefinitions.get(progress?.gear ?? '')?.reviveAfterS;
    ally.refreshStats(allyStats(ally.definition, progress));
  }

  /** Stan drużyny do zapisu runu; powalony ma zdrowie 0. */
  exportState(): SquadMemberState[] {
    return this.members.map(({ ally }) => {
      const { id, hp, maxHp } = ally.snapshot();
      const cooldowns = ally.exportCooldowns();
      return {
        id,
        hp,
        ...(maxHp !== ally.definition.hp ? { maxHp } : {}),
        ...(ally.kills ? { kills: ally.kills } : {}),
        ...(cooldowns && { cooldowns }),
        ...(ally.injectorUsed ? { injectorUsed: true } : {}),
      };
    });
  }

  remove(id: string): boolean {
    const index = this.members.findIndex((m) => m.ally.definition.id === id);
    if (index < 0) return false;
    this.release(this.members[index]!);
    this.members.splice(index, 1);
    return true;
  }

  /** Usuwa całą drużynę (reset sceny); rozkaz wraca do „za mną”. */
  dismiss(): void {
    this.fieldBarrier?.reset();
    for (const member of this.members.splice(0)) this.release(member);
    this.attackers.clear();
    this.enemyTargets.clear();
    this._order = { order: 'follow' };
    this.hit = null;
  }

  setOrder(order: 'hold' | 'follow'): void {
    if (order !== this.order.order) this.issue({ order });
  }

  toggleOrder(): 'hold' | 'follow' {
    const next = this.order.order === 'follow' ? 'hold' : 'follow';
    this.setOrder(next);
    return next;
  }

  issue(command: SquadOrder): void {
    this.applyOrder(command, false);
  }

  private applyOrder(command: SquadOrder, restoring: boolean): void {
    if (command.order === 'focus') {
      if (this.order.order !== 'focus')
        this.resume =
          this.order.order === 'move' ? this.order : { order: 'follow' };
      this.focusUntil = this.timeS + this.host.ctx.tuning.allies.focusTimeoutS;
    }
    if (command.order === 'move' && !restoring)
      this.formationYaw = this.host.leader().yaw;
    this._order = command;
    for (const { ally } of this.members)
      ally.setOrder(command, this.formationYaw);
    this.host.ctx.bus.emit('ally_order', command);
    const kind = {
      follow: 'orderFollow',
      cover: 'orderCover',
      focus: 'orderFocus',
      move: 'orderMove',
      hold: null,
    } as const;
    const bark = kind[command.order];
    if (bark && !restoring)
      this.members.find((m) => !m.ally.down)?.ally.bark(bark, true);
  }

  get nextOrder(): SquadOrder {
    return resolveSquadOrder(
      { hit: this.hit, current: this.order.order },
      this.host.ctx.tuning.allies,
    );
  }

  get focusTarget(): AllyHostile | undefined {
    const command = this.order;
    return command.order === 'focus'
      ? this.hostileCache.find((h) => h.id === command.targetId)
      : undefined;
  }

  aimCommand(
    { origin, dir }: { origin: Vec3; dir: Vec3 },
    pressed: boolean,
  ): void {
    const { world, hurtboxes, ctx } = this.host;
    const t = ctx.tuning.allies;
    const ray = new Ray(origin, dir);
    const hit = world.castRayAndGetNormal(
      ray,
      Math.max(t.orderRangeM, t.orderMoveRangeM),
      true,
      undefined,
      interactionGroups(
        CollisionGroup.PlayerProjectile,
        CollisionGroup.World | CollisionGroup.Enemy,
      ),
      undefined,
      undefined,
      (c) =>
        hurtboxes.get(c.handle) !== undefined ||
        ((c.collisionGroups() >>> 16) & CollisionGroup.World) !== 0,
    );
    this.hit = null;
    if (hit) {
      const distance = hit.timeOfImpact;
      const entity = hurtboxes.get(hit.collider.handle)?.entity;
      if (
        entity !== undefined &&
        this.host.entities.team(entity) === 'enemy' &&
        !this.host.damage.health(entity)?.dead
      )
        this.hit = { kind: 'enemy', distance, targetId: entity };
      else if (
        entity === undefined &&
        distance <= t.orderMoveRangeM &&
        hit.normal.y >=
          Math.cos((ctx.tuning.player.maxSlopeDeg * Math.PI) / 180)
      ) {
        const point = ray.pointAt(distance);
        this.hit = {
          kind: 'floor',
          point: { ...point },
          distance,
          reachable: this.canMove(point),
        };
      }
    }
    if (pressed) this.issue(this.nextOrder);
  }

  private canMove(point: Vec3): boolean {
    const nav = this.host.navigation();
    const from = this.host.leader().position;
    const t = this.host.ctx.tuning.allies;
    if (!nav)
      return (
        Math.abs(point.y - from.y) <= t.maxStepM && this.ground(point) !== null
      );
    const path = nav.path(from, point);
    const cell = path.at(-2);
    return (
      !!cell &&
      Math.abs(cell.y - point.y) <= t.maxStepM &&
      Math.hypot(cell.x - point.x, cell.z - point.z) <= t.navCellM
    );
  }

  /** Powalony sojusznik w zasięgu gracza (najbliższy), którego można teraz podnieść. */
  reviveCandidate(): Ally | null {
    const leader = this.host.leader();
    if (!leader.alive) return null;
    const t = this.host.ctx.tuning.allies;
    let best: Ally | null = null;
    let bestD = t.reviveRadiusM;
    for (const { ally } of this.members) {
      if (!ally.down || ally.evacuated) continue;
      const d = Math.hypot(
        ally.position.x - leader.position.x,
        ally.position.y - leader.position.y,
        ally.position.z - leader.position.z,
      );
      if (d <= bestD) {
        best = ally;
        bestD = d;
      }
    }
    return best;
  }

  /** `reviveHeld`: gracz trzyma klawisz interakcji (podnoszenie powalonego w zasięgu). */
  step(dt: number, reviveHeld: boolean): void {
    if (!(dt > 0)) return;
    this.fieldBarrier?.step(dt, {
      pressed: false,
      held: false,
      released: false,
    });
    if (this.members.length === 0) return;
    this.timeS += dt;
    const memory = this.host.ctx.tuning.allies.threatMemoryS;
    this.hostileCache = this.host
      .hostiles(this.order.order === 'focus')
      .map((hostile) => ({
        ...hostile,
        hpFraction: this.hpFraction(hostile.id),
        attackingPlayer:
          (this.order.order === 'cover' &&
            this.enemyTargets.get(hostile.id) === this.host.leader().id) ||
          (this.attackers.get(hostile.id) ?? -Infinity) > this.timeS - memory,
      }));
    if (
      this.order.order === 'focus' &&
      (this.timeS >= this.focusUntil || !this.focusTarget)
    )
      this.applyOrder(this.resume, true);
    if (reviveHeld) this.reviveCandidate()?.assist();
    for (const member of this.members) {
      member.previous = pose(member.ally);
      member.ally.step(dt);
      this.sync(member);
    }
  }

  /**
   * Cel wroga spośród drużyny gracza. `player` to gracz jako kandydat (null, gdy nie żyje);
   * bez aktywnych sojuszników wynik jest taki sam jak dawne `getTarget`.
   */
  targetFor(
    enemy: { id: EntityId | null; position: Vec3 },
    player: Omit<HostileCandidate, 'kind'> | null,
    companion?: Omit<HostileCandidate, 'kind'>,
  ): { id: EntityId; position: Vec3; yaw?: number } | null {
    const candidates: HostileCandidate[] = player
      ? [{ ...player, kind: 'player' }]
      : [];
    if (companion) candidates.push({ ...companion, kind: 'ally' });
    for (const { ally } of this.members)
      if (!ally.down)
        candidates.push({
          id: ally.entity,
          position: ally.center(),
          kind: 'ally',
          // Wrogowie liczą przód celu jak u gracza (−sin, −cos).
          yaw: ally.yaw + Math.PI,
        });
    const t = this.host.ctx.tuning.allies;
    const picked = selectHostileTarget(enemy.position, candidates, {
      allyBias: t.enemyAllyBias,
      stickyBias: t.enemyStickyBias,
      currentId: enemy.id === null ? null : this.enemyTargets.get(enemy.id),
    });
    if (!picked) return null;
    if (enemy.id !== null) this.enemyTargets.set(enemy.id, picked.id);
    return {
      id: picked.id,
      position: picked.position,
      ...(picked.yaw !== undefined ? { yaw: picked.yaw } : {}),
    };
  }

  /** Powala sojusznika (debug, skrypty misji). */
  knockDown(id: string): boolean {
    const ally = this.get(id);
    if (!ally || ally.down) return false;
    ally.knockDown(null);
    return true;
  }

  revive(id: string, by: AllyReviveSource = 'debug'): boolean {
    const ally = this.get(id);
    if (!ally?.down) return false;
    ally.revive(by);
    return true;
  }

  /**
   * Checkpoint: powaleni wstają z pełnym zdrowiem. Z `at` cała drużyna staje przy tym punkcie
   * (respawn gracza); bez niego wracają tylko ci, którzy nie doczekali pomocy — przy graczu.
   */
  restore(at?: Vec3): void {
    const leader = this.host.leader();
    for (const member of this.members) {
      const { ally } = member;
      if (!at && !ally.evacuated) continue;
      ally.revive('checkpoint', this.spot(at ?? leader.position, ally.slot));
      member.previous = pose(ally);
      this.sync(member);
    }
  }

  bark(kind: AllyBark): void {
    this.members.find((m) => !m.ally.down)?.ally.bark(kind);
  }

  snapshots(): AllySnapshot[] {
    return this.members.map((m) => m.ally.snapshot());
  }

  /** Pozy do interpolacji w `render(alpha)`. */
  forEachPose(
    cb: (ally: Ally, previous: AllyPose, current: AllyPose) => void,
  ): void {
    for (const member of this.members)
      cb(member.ally, member.previous, pose(member.ally));
  }

  registerCommands(register: SquadCommandRegister): void {
    const ids = [...allyDefinitions.keys()].join('|');
    register(
      'ally spawn',
      `ally spawn <${ids}> — sojusznik przy graczu`,
      (a) => {
        const id = a[0] ?? '';
        if (a.length !== 1 || !allyDefinitions.has(id))
          return `Użycie: ally spawn <${ids}>`;
        const ally = this.join(id);
        return ally
          ? `Sojusznik ${ally.definition.name} w drużynie.`
          : 'Sojusznik już jest w drużynie albo brak miejsca.';
      },
    );
    register(
      'ally ability',
      'ally ability <id> <abilityId>',
      ([id, abilityId, ...rest]) => {
        const ally = this.get(id ?? '');
        const ability = ally?.definition.abilities.find(
          (a) => a.id === abilityId,
        );
        if (!ally || !ability || rest.length)
          return 'Podaj sojusznika i jego umiejętność.';
        this.hostileCache = this.host.hostiles(true).map((h) => ({
          ...h,
          hpFraction: this.hpFraction(h.id),
          attackingPlayer: false,
        }));
        return ally.useAbility(ability, true)
          ? ability.name
          : 'Brak dostępnego celu.';
      },
    );
    register('ally down', 'ally down <id> — powal sojusznika', (a) =>
      a.length === 1 && this.knockDown(a[0]!)
        ? 'Sojusznik powalony.'
        : 'Brak takiego stojącego sojusznika.',
    );
    register('ally revive', 'ally revive <id> — podnieś sojusznika', (a) =>
      a.length === 1 && this.revive(a[0]!)
        ? 'Sojusznik podniesiony.'
        : 'Brak takiego powalonego sojusznika.',
    );
    register('ally hold', 'ally hold — drużyna trzyma pozycję', () => {
      this.setOrder('hold');
      return 'Drużyna trzyma pozycję.';
    });
    register('ally follow', 'ally follow — drużyna idzie za graczem', () => {
      this.setOrder('follow');
      return 'Drużyna idzie za graczem.';
    });
    register('ally cover', 'ally cover — osłaniaj gracza', () => {
      this.issue({ order: 'cover' });
      return 'Drużyna osłania gracza.';
    });
    register('ally focus', 'ally focus <enemyId|nearest>', (args) => {
      const from = this.host.leader().position;
      const distance = (h: Omit<AllyHostile, 'attackingPlayer'>) =>
        Math.hypot(
          h.position.x - from.x,
          h.position.y - from.y,
          h.position.z - from.z,
        );
      const enemies = this.host.hostiles(true);
      const target =
        args[0] === 'nearest'
          ? [...enemies].sort((a, b) => distance(a) - distance(b))[0]
          : enemies.find((h) => h.id === Number(args[0]));
      if (args.length !== 1 || !target)
        return 'Podaj identyfikator żywego wroga lub nearest.';
      this.issue({ order: 'focus', targetId: target.id });
      return 'Drużyna skupia ogień.';
    });
    register('ally move', 'ally move <x> <z>', (args) => {
      const [x, z] = args.map(Number);
      if (
        args.length !== 2 ||
        x === undefined ||
        z === undefined ||
        !Number.isFinite(x) ||
        !Number.isFinite(z)
      )
        return 'Użycie: ally move <x> <z>';
      const y = this.ground({ x, z, y: this.host.leader().position.y });
      if (y === null || !this.canMove({ x, y, z }))
        return 'Punkt nieosiągalny.';
      this.issue({ order: 'move', point: { x, y, z } });
      return 'Drużyna idzie na pozycję.';
    });
    register('ally status', 'ally status — stan drużyny', () =>
      JSON.stringify(this.snapshots()),
    );
  }

  dispose(): void {
    this.fieldBarrier?.reset();
    for (const off of this.off.splice(0)) off();
    for (const member of this.members.splice(0)) this.release(member);
    this.attackers.clear();
    this.enemyTargets.clear();
  }

  // ------------------------------------------------------------------ wnętrze

  private hpFraction(id: EntityId): number {
    const health = this.host.damage.health(id);
    return health ? health.current / health.max : 1;
  }

  private useAbility(
    self: Ally,
    ability: AllyAbility,
    target: AbilityTarget,
    origin: Vec3,
  ): boolean {
    const effect = ability.effect;
    const h = this.host;
    if (effect.kind === 'mark')
      return (
        target.id !== undefined &&
        !!h.statuses?.apply(
          target.id,
          { id: effect.status, durationS: effect.durationS },
          self.entity,
        )
      );
    if (effect.kind === 'barrier') {
      const def = powerDefinitions.get('barrier');
      if (def?.kind !== 'barrier' || !h.aim || !h.energy) return false;
      this.fieldBarrier ??= new BarrierPower(
        { ...def, reflect: true, costPerReflect: 0 },
        {
          owner: h.leader().id,
          bus: h.ctx.bus,
          tuning: h.ctx.tuning,
          damage: h.damage,
          energy: h.energy(),
          aim: () => h.aim!(),
          targets: () => this.hostileCache,
          projectiles: h.projectiles,
          castWall: () => null,
        },
      );
      this.fieldBarrier.deploy(effect.durationS);
      return true;
    }
    const offset = sub(target.position, origin),
      w = self.definition.weapon;
    if (
      !this.clear(self.center(), origin) ||
      !this.clear(origin, target.position)
    )
      return false;
    const shot = {
      owner: self.entity,
      team: 'player' as const,
      origin,
      tags: w.tags,
    };
    if (effect.kind === 'pierce') {
      h.projectiles.spawn({
        ...shot,
        dir: normalize(offset),
        speed: w.projectileSpeed,
        damage:
          (h.damage.stats(self.entity)?.get('damage') ?? w.damage) *
          effect.multiplier,
        pierce: { count: effect.targets, falloff: 0 },
        lifetimeS: w.projectileLifetimeS,
      });
    } else {
      const time = Math.max(1e-6, length(offset) / effect.speed);
      const velocity = scale(offset, 1 / time);
      velocity.y += (effect.gravity * time) / 2;
      h.projectiles.spawn({
        ...shot,
        dir: normalize(velocity),
        speed: length(velocity),
        gravity: effect.gravity,
        damage: 0,
        lifetimeS: time,
        explode: {
          enemiesOnly: true,
          radiusM: effect.radiusM,
          damage: effect.damage,
          tags: w.tags,
          statuses: [{ id: effect.status, durationS: effect.durationS }],
        },
      });
    }
    return true;
  }

  private release(member: Member): void {
    const { entities, damage, hurtboxes, world } = this.host;
    const id = member.ally.entity;
    hurtboxes.removeEntity(id);
    damage.unregister(id);
    entities.destroy(id);
    world.removeCollider(member.collider, false);
  }

  private friendly(source: EntityId | null): boolean {
    return (
      source !== null &&
      (this.host.entities.team(source) === 'player' ||
        this.members.some((m) => m.ally.entity === source))
    );
  }

  /** Hurtbox idzie za sojusznikiem; powalony nie przyjmuje trafień. */
  private sync(member: Member): void {
    const t = this.host.ctx.tuning.allies;
    const p = member.ally.position;
    member.collider.setTranslation({
      x: p.x,
      y: p.y + t.colliderHeightM / 2,
      z: p.z,
    });
    member.collider.setEnabled(!member.ally.down);
  }

  /** Miejsce dla sojusznika wokół punktu (pierścień wg slotu); bez podłoża sam punkt. */
  private spot(center: Vec3, slot: number): Vec3 {
    const t = this.host.ctx.tuning.allies;
    const angle = (slot * Math.PI * 2) / t.maxSquad + Math.PI / 4;
    const point = {
      x: center.x + Math.sin(angle) * t.regroupRadiusM,
      y: center.y,
      z: center.z + Math.cos(angle) * t.regroupRadiusM,
    };
    const ground = this.ground(point);
    const lift = (v: Vec3): Vec3 => ({ ...v, y: v.y + t.chestM });
    return ground !== null &&
      Math.abs(ground - center.y) <= t.maxStepM &&
      this.clear(lift(center), lift(point))
      ? { ...point, y: ground }
      : { ...center };
  }

  private clear(from: Vec3, to: Vec3): boolean {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dy, dz);
    if (length <= 1e-6) return true;
    return (
      this.host.world.castRay(
        new Ray(from, { x: dx / length, y: dy / length, z: dz / length }),
        length,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      ) === null
    );
  }

  private ground(point: Vec3): number | null {
    const t = this.host.ctx.tuning.allies;
    // Start tuż ponad progiem: stopień w górę jeszcze łapie, strop nad głową już nie.
    const lift = t.maxStepM + 0.2;
    const hit = this.host.world.castRay(
      new Ray(
        { x: point.x, y: point.y + lift, z: point.z },
        { x: 0, y: -1, z: 0 },
      ),
      lift + t.groundProbeM,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return hit ? point.y + lift - hit.timeOfImpact : null;
  }

  private emit(self: Ally, event: AllyEvent): void {
    const { bus } = this.host.ctx;
    const base = { id: self.entity, ally: self.definition.id };
    if (event.type === 'state')
      bus.emit('ally_state', { ...base, from: event.from, to: event.to });
    else if (event.type === 'downed')
      bus.emit('ally_downed', {
        ...base,
        source: event.source,
        point: { ...self.position },
      });
    else if (event.type === 'revived')
      bus.emit('ally_revived', {
        ...base,
        by: event.by,
        point: { ...self.position },
      });
    else if (event.type === 'evacuated') bus.emit('ally_evacuated', base);
    else bus.emit('ally_bark', { ...base, kind: event.kind, text: event.text });
  }
}

function pose(ally: Ally): AllyPose {
  return { position: { ...ally.position }, yaw: ally.yaw };
}
