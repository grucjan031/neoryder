import { clearWorld } from './tactics';
import type { CoverMap } from './cover/coverMap';
import { CoverReservations } from './cover/coverSelect';
import type { GameContext } from '../core/context';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { GrabTarget } from '../combat/powers/grabTypes';
import { MedicFog } from './medic';
import { OrdnanceSystem } from './ordnance';
import { PlayerControl } from './playerControl';
import { SupportHub } from './supportHub';
import { SwarmCoordinator } from './swarm';
import { EnemyDirector } from './director';
import type { DirectorConfig } from './director';
import type { StatModifier } from '../core/stats';
import { createEnemy, enemyDefinitions } from './registry';
import type { AllyView, Enemy, EnemyDependencies } from './types';
import { EnemyBatch } from '../world/enemyBatch';
import { Perception, observerPose, type StealthSpawn } from './perception';
import { StealthEncounter } from './stealthEncounter';
import { HuntTracker } from './hunt';
import { SquadTactics } from './tactics/squad';
import { weakPointMultiplier } from './weakPoint';
import type { ArenaNavigation } from '../world/arenaNavigation';
import {
  difficulties,
  difficultyModifiers,
  selectedDifficulty,
  bindCombatDifficulty,
  runDifficulty,
  type DifficultyId,
  type DifficultyProfile,
} from '../world/difficulty';

/** Źródło modyfikatora prędkości dobiegu. */
const HURRY = 'hurry';

/** Liczba tokenów typowego pokoju walki dziś (`src/data/rooms/*.json`). */
export const REFERENCE_TOKENS = { melee: 3, shot: 2 } as const;

import {
  TraitSystem,
  traitModifiers,
  type TraitHooks,
} from './traits/traitSystem';
export interface EnemyManagerOptions extends TraitHooks {
  /** Symulacja porównawcza sprzed wprowadzenia taktyki oddziału. */
  squadTactics?: boolean;
  difficulty?: DifficultyId;
  /** Stan runu (zamrożona trudność) albo stan walki misji. */
  run?: object;
  /** Testy i symulacja: profil spoza danych, np. linia bazowa bez taktyk. */
  profile?: DifficultyProfile;
  /** Dane `director` sceny; bez nich wrogowie atakują bez koordynacji (F1). */
  director?: DirectorConfig;
  /** F3-17: punkty spawnu pokoju dla wezwań bossa (opcjonalne). */
  spawnPoints?: readonly Vec3[];
  /** Polowanie: po utracie kontaktu wrogowie szukają gracza zamiast znać jego pozycję (wymaga `los`). */
  hunt?: boolean;
  /** Mapa osłon pokoju; bez niej Strzelec zachowuje się po staremu. */
  cover?: CoverMap;
}

export interface SpawnOptions {
  traits?: string[];
  /** Stanowisko stałe zamiast podwozia (pole `mounted` spotkania lub straży). */
  mounted?: boolean;
  /** Początkowy kierunek patrzenia (rad). */
  yaw?: number;
}

export class EnemyManager {
  readonly traits: TraitSystem;
  readonly medicFog: MedicFog;
  readonly ordnance: OrdnanceSystem;
  readonly support: SupportHub;
  readonly control: PlayerControl;
  readonly swarm = new SwarmCoordinator();
  private readonly coverReservations = new CoverReservations();
  frozen = false;
  readonly difficulty: DifficultyId;
  private enemies: Enemy[] = [];
  private readonly hurried = new WeakSet<Enemy>();
  private stealth?: StealthEncounter;
  private readonly batch = new EnemyBatch();
  private nearby?: Enemy[];
  /** Numer spawnu w runie — źródło losowości AI niezależne od rosnących ID encji. */
  private sequence = 0;
  private spawnModifiers: readonly StatModifier[] = [];
  private bossSpawnModifiers: readonly StatModifier[] = [];
  private readonly difficultyMods: readonly StatModifier[];
  private readonly deps: EnemyDependencies;
  readonly director: EnemyDirector | null;
  readonly hunt: HuntTracker | null;
  private readonly offRoles?: () => void;
  private readonly offWave?: () => void;
  constructor(
    private readonly ctx: Pick<
      GameContext,
      'bus' | 'rng' | 'tuning' | 'commands'
    >,
    deps: EnemyDependencies,
    options: EnemyManagerOptions = {},
  ) {
    this.difficulty =
      options.difficulty ??
      // RunState ma `seed`; stan walki misji (bez runu) bierze bieżące ustawienie.
      (options.run && 'seed' in options.run
        ? runDifficulty(options.run)
        : selectedDifficulty());
    bindCombatDifficulty(ctx.bus, this.difficulty);
    const profile = options.profile ?? difficulties[this.difficulty];
    // Tokeny w danych dotyczą typowego pokoju (3 wręcz, 2 strzały); inne pokoje przesuwa ta sama różnica.
    const tokens = (room: number, level: number, reference: number) =>
      Math.max(1, room + level - reference);
    const directorConfig = options.director
      ? {
          ...options.director,
          attackTokens: tokens(
            options.director.attackTokens,
            profile.attackTokens,
            REFERENCE_TOKENS.melee,
          ),
          shotTokens: tokens(
            options.director.shotTokens,
            profile.shotTokens,
            REFERENCE_TOKENS.shot,
          ),
        }
      : undefined;
    this.director = directorConfig
      ? new EnemyDirector(
          ctx.bus,
          directorConfig,
          {
            target: () => {
              const target = deps.getTarget();
              const anchor = this.hunt?.searchAnchor;
              return target && anchor
                ? { ...target, position: anchor }
                : target;
            },
            position: (id) => this.position(id),
            clear: (from, to) => clearWorld(deps, from, to),
          },
          {
            profile,
            rng: ctx.rng.fork('coordination'),
            tuning: ctx.tuning.enemies,
          },
        )
      : null;
    const los = deps.los;
    this.hunt =
      options.hunt && los
        ? new HuntTracker(
            ctx.tuning.enemies.hunt,
            {
              target: () => deps.getTarget(),
              enemies: () => this.enemies,
              clear: los,
            },
            ctx.bus,
          )
        : null;
    this.difficultyMods = difficultyModifiers(profile);
    const readModifiers = () => [
      ...this.difficultyMods,
      ...this.spawnModifiers,
    ];
    this.medicFog = new MedicFog(deps, ctx.tuning.enemies.medic);
    this.ordnance = new OrdnanceSystem(ctx, deps, () => this.enemies);
    this.support = new SupportHub(ctx.bus, deps.damage, deps.entities);
    this.control = new PlayerControl(ctx.bus, deps.damage);
    this.deps = {
      ...deps,
      medicFog: this.medicFog,
      allies: () => this.allyViews(),
      ordnance: this.ordnance,
      support: this.support,
      control: this.control,
      swarm: this.swarm,
      ...(options.cover?.points.length
        ? {
            cover: {
              map: options.cover,
              reservations: this.coverReservations,
            },
          }
        : {}),
      difficulty: profile,
      targetForward: () => {
        if (deps.targetForward) return deps.targetForward();
        const yaw = deps.getTarget()?.yaw;
        return yaw === undefined
          ? { x: 0, y: 0, z: 0 }
          : { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
      },
      getNeighbors: () => this.enemies,
      getLocalNeighbors: () => this.nearby ?? this.enemies,
      get spawnModifiers() {
        return readModifiers();
      },
      spawnEnemy: (id: string, position: Vec3) => this.spawn(id, position),
      ...(options.spawnPoints ? { spawnPoints: options.spawnPoints } : {}),
      ...(this.director ? { director: this.director } : {}),
    };
    this.traits = new TraitSystem(ctx.bus, this.deps, options);
    if (this.director && options.squadTactics !== false) {
      const squad = new SquadTactics(
        ctx.tuning.enemies,
        profile,
        this.difficulty === 'easy',
        ctx.rng.fork('squad'),
        this.deps,
        () => this.enemies,
      );
      this.director.squad = squad;
      this.offWave = ctx.bus.on('wave_started', ({ wave }) =>
        squad.startWave(wave),
      );
    }
    this.offRoles = ctx.commands?.register(
      'ai roles',
      'ai roles — przydział, temperament i wypieranie',
      () => {
        const left = this.director?.squad?.camp.leftS ?? 0;
        const lines = [`flush ${left.toFixed(2)} s`];
        for (const e of this.enemies)
          if (!e.removed && e.current.state !== 'dead')
            lines.push(
              `${e.id} ${e.definition.id} ${e.current.role ?? '—'} ${e.definition.temperament ?? 'disciplined'}${e.current.shaken ? ' shaken' : e.orders?.rushing ? ' rush' : ''}`,
            );
        return lines.join('\n');
      },
    );
  }
  /** Widok żywych wrogów dla Sanitariusza (leczenie wiązką). */
  private allyViews(): AllyView[] {
    const views: AllyView[] = [];
    for (const enemy of this.enemies) {
      if (enemy.removed || enemy.current.state === 'dead') continue;
      const health = this.deps.damage.health(enemy.id);
      if (!health || health.dead) continue;
      const body = enemy.definition.body;
      views.push({
        id: enemy.id,
        position: enemy.current.position,
        health: health.current,
        maxHealth: health.max,
        boss: enemy.definition.kind === 'boss',
        chestY: body ? body.centerY : (enemy.definition.drone?.radiusM ?? 0.5),
        defId: enemy.definition.id,
        kind: enemy.definition.kind,
        ...(enemy.stats ? { stats: enemy.stats } : {}),
      });
    }
    return views;
  }
  private position(id: EntityId): Vec3 | null {
    for (const enemy of this.enemies)
      if (enemy.id === id && !enemy.removed) return enemy.current.position;
    return null;
  }
  /** Daleko od gracza wróg dobiega, zamiast iść krokiem walki. */
  private hurry(enemy: Enemy, player: Vec3): void {
    if (!enemy.stats || !enemy.routeToPlayer) return;
    const t = this.ctx.tuning.enemies.hurry;
    const p = enemy.current.position;
    const distance = Math.hypot(player.x - p.x, player.z - p.z);
    const hurried = this.hurried.has(enemy);
    if (hurried ? distance >= t.untilM : distance <= t.fromM) return;
    if (hurried) {
      this.hurried.delete(enemy);
      enemy.stats.removeBySource(HURRY);
      return;
    }
    this.hurried.add(enemy);
    enemy.stats.add({
      stat: 'moveSpeed',
      type: 'mult',
      value: enemy.definition.hurryScale ?? t.scale,
      source: HURRY,
    });
  }
  /**
   * Modyfikatory nakładane na Stats każdego nowo spawnowanego wroga (także pomocników). `bossMods`
   * zastępują je dla bossów; bez nich boss dostaje te same.
   */
  setSpawnModifiers(
    mods: readonly StatModifier[],
    bossMods: readonly StatModifier[] = mods,
  ): void {
    this.spawnModifiers = [...mods];
    this.bossSpawnModifiers = [...bossMods];
  }
  forceAlarm(groupId: string): void {
    this.stealth?.force(groupId);
  }
  spawn(
    id: string,
    position: Vec3,
    stealth?: StealthSpawn,
    options: SpawnOptions = {},
  ): Enemy {
    const rng = this.ctx.rng.fork(`spawn:${this.sequence++}`);
    // Z `getTargetFor` każdy wróg pyta o własny cel; dyrektor nadal ustawia szyk wokół `getTarget`.
    const pick = this.deps.getTargetFor;
    let self: Enemy | null = null;
    const deps: EnemyDependencies = pick
      ? {
          ...this.deps,
          getTarget: () =>
            pick(
              self
                ? { id: self.id, position: self.current.position }
                : { id: null, position },
            ),
        }
      : this.deps;
    const hunt = this.hunt;
    const hunted: EnemyDependencies =
      hunt && !stealth
        ? {
            ...deps,
            getTarget: () => {
              const real = deps.getTarget();
              const player = this.deps.getTarget();
              if (!real || !self || !player || real.id !== player.id)
                return real;
              if (self.definition.kind === 'boss' || self.definition.tracker)
                return real;
              const goal = hunt.believed({
                id: self.id,
                position: self.current.position,
              });
              return goal
                ? {
                    ...real,
                    position: goal,
                    velocity: { x: 0, y: 0, z: 0 },
                    guessed: true,
                  }
                : real;
            },
          }
        : deps;
    let localDeps = hunted;
    let perception: Perception | undefined;
    if (stealth) {
      if (!deps.los) throw new Error('Skradanie wymaga funkcji los.');
      const guard = new Perception(
        this.ctx.tuning.enemies.perception,
        stealth,
        deps.los,
      );
      perception = guard;
      localDeps = {
        ...deps,
        vulnerableToBlade: (source) => {
          const player = this.deps.getTarget();
          return (
            !!self &&
            !!player &&
            player.id === source &&
            guard.vulnerable(observerPose(self), player.position)
          );
        },
        getTarget: () =>
          guard.state === 'alerted' &&
          (!stealth.sentry || this.stealth?.reported(stealth.groupId))
            ? deps.getTarget()
            : null,
      };
    }
    if (options.mounted) localDeps = { ...localDeps, mounted: true };
    if (enemyDefinitions.get(id)?.kind === 'boss')
      localDeps = {
        ...localDeps,
        spawnModifiers: [...this.difficultyMods, ...this.bossSpawnModifiers],
      };
    if (options.traits)
      localDeps = {
        ...localDeps,
        spawnModifiers: [
          ...(localDeps.spawnModifiers ?? []),
          ...traitModifiers(options.traits),
        ],
      };
    const enemy = createEnemy({ ...this.ctx, rng }, localDeps, id, position);
    if (options.yaw !== undefined)
      enemy.current.yaw = enemy.previous.yaw = options.yaw;
    if (perception) {
      enemy.perception = perception;
      this.stealth ??= new StealthEncounter(this.ctx, this.deps, (id) =>
        this.position(id),
      );
      this.stealth.add(enemy, perception);
    }
    self = enemy;
    const weakPoint = enemy.definition.weakPoint;
    if (weakPoint)
      this.deps.damage.setWeakPoint(enemy.id, (info) =>
        weakPointMultiplier(weakPoint, enemy.current, info),
      );
    this.nearby = undefined;
    this.enemies.push(enemy);
    if (options.traits) this.traits.spawn(enemy, options.traits);
    this.director?.squad?.spawn(enemy);
    this.ctx.bus.emit('enemy_spawned', { id: enemy.id, enemyId: id });
    return enemy;
  }
  step(dt: number, navigation?: ArenaNavigation): void {
    this.medicFog.step(dt);
    if (this.frozen) return;
    this.traits.step(dt, this.enemies);
    this.ordnance.step(dt);
    this.control.step(dt);
    this.stealth?.step(dt);
    this.hunt?.step(dt);
    const player = this.deps.getTarget();
    const squad = this.director?.squad;
    squad?.step(dt, player, !!navigation);
    const count = this.enemies.length;
    const settings = this.ctx.tuning.enemies;
    let radius = settings.separationRadius;
    for (const enemy of this.enemies)
      radius = Math.max(radius, 2 * (enemy.definition.body?.radius ?? 0));
    // Extra radius bounds movement of earlier actors in this sequential tick.
    // A teleport, strong impulse or mid-tick spawn invalidates the remaining rows.
    const margin = radius;
    const packed =
      (dt > 0 && count > 1) || (dt > 0 && navigation && count)
        ? navigation
          ? navigation.nextBatch(
              this.enemies,
              radius + margin,
              settings.pathLookaheadCells,
            )
          : this.batch.run(this.enemies, radius + margin, 0)
        : undefined;
    let valid = !!packed;
    const local: Enemy[] = [];
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i]!;
      if (valid && packed) {
        local.length = 0;
        for (let j = packed[i]!; j < packed[i + 1]!; j++)
          local.push(this.enemies[packed[j]!]!);
        this.nearby = local;
      }
      const { x, z } = enemy.current.position;
      if (player) this.hurry(enemy, player.position);
      enemy.step(dt);
      squad?.restore(enemy);
      if (
        count !== this.enemies.length ||
        Math.abs(enemy.current.position.x - x) >= margin ||
        Math.abs(enemy.current.position.z - z) >= margin
      ) {
        valid = false;
        this.nearby = undefined;
      }
    }
    this.nearby = undefined;
    this.enemies = this.enemies.filter((enemy) => {
      if (enemy.removed) this.coverReservations.release(enemy.id);
      return !enemy.removed;
    });
    this.director?.step(dt);
  }
  forEach(cb: (enemy: Enemy) => void): void {
    this.enemies.forEach(cb);
  }
  grabTargets(): GrabTarget[] {
    return this.enemies.flatMap((enemy) => {
      if (enemy.removed || enemy.current.state === 'dead') return [];
      const target = enemy.grabTarget?.();
      return target ? [target] : [];
    });
  }
  captureControlled(): void {
    for (const enemy of this.enemies) enemy.syncControlled?.();
  }
  despawnAll(): void {
    this.traits.clear();
    this.medicFog.clear();
    this.ordnance.clear();
    this.support.clear();
    this.control.clear();
    this.swarm.clear();
    this.stealth?.dispose();
    this.stealth = undefined;
    for (const enemy of this.enemies) enemy.dispose();
    this.enemies = [];
    this.coverReservations.clear();
    this.sequence = 0;
    this.hunt?.contact();
    this.director?.reset();
  }
  dispose(): void {
    this.offRoles?.();
    this.offWave?.();
    this.batch.dispose();
    this.despawnAll();
    this.ordnance.dispose();
    this.traits.dispose();
    this.support.dispose();
    this.control.dispose();
    this.director?.dispose();
    this.hunt?.dispose();
  }
}
