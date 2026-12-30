import type { PhotoHost } from '../core/photo';
import { createPhotoHost } from '../physics/photoHost';
import { executionCamera } from '../render/fppBlade';
import {
  addBulletBlockers,
  blockGroups,
  bodyOnlyBlocks,
} from '../world/bulletBlockers';
import copy from '../data/ui/gameplay.pl.json';
import { format } from '../core/i18n';
import { padAimTargets } from './padAimTargets';
import { blockMaterialSchema, dressingFields } from '../world/dressingSchema';
import { worldEnvelope } from '../render/horizon';
import { SceneAtmosphere } from '../render/sceneAtmosphere';
import { batchStaticGeometry } from '../render/staticBatch';
import { CityDressing } from '../render/city/dressing';
import {
  cloneCityModel,
  isCityModelFile,
  loadDecor,
} from '../render/cityModels';
import { cloneRoomModel } from './roomModels';
import { PropPhysicsSystem } from '../world/propPhysics';
import type { PropKind } from '../world/propPhysics';
import { PropRenderer, propTemplatesFromModel } from '../render/propRenderer';
import { placeBlockModel } from './roomScene';
import { FppViewModel } from '../render/fppViewModel';
import {
  queryBladeArc,
  queryBladeSegment,
  queryBladeSpin,
} from '../combat/melee/bladeQueries';
import { FlyingBlade } from '../render/flyingBlade';
import { BoxGeometry, Euler, Group, Mesh, Quaternion } from 'three';
import type { BufferGeometry, Scene as ThreeScene } from 'three';
import type { World } from '@dimforge/rapier3d-compat';
import { z } from 'zod';
import { sceneCores } from '../progression/coreEquipment';
import { TalentSystem } from '../progression/talents';
import { ScenePerks } from './scenePerks';
import type { GameContext } from '../core/context';
import { replayChoice } from '../core/replayChoices';
import { hashSeed } from '../core/rng';
import { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import type { Vec3 } from '../core/math';
import {
  createIndexedDbSaveStore,
  loadSettings,
  SAVE_VERSION,
  type EndlessSavePort,
  type SaveStore,
} from '../core/save';
import type {
  BoardResult,
  EndlessEntry,
  EndlessScore,
  ProfileId,
} from '../core/endlessSave';
import type { RunRewards, MetaState } from '../core/metaTypes';
import { Stats, type StatModifier } from '../core/stats';
import {
  DamageSystem,
  Health,
  Hurtboxes,
  struckHurtbox,
} from '../combat/damage';
import { withBladeOverride } from '../combat/melee/bladeSchema';
import type { HitShape } from '../combat/melee/bladeSchema';
import { PlasmaBlade } from '../combat/melee/plasmaBlade';
import { ExecuteSystem, type ExecuteEnemy } from '../combat/melee/execute';
import { HeldItem } from '../combat/heldItem';
import type { HeldItemView } from '../combat/heldItem';
import { PlayerEnergy } from '../combat/powers/energy';
import { PowerSlots } from '../combat/powers/slots';
import { Weapon } from '../combat/weapons/weapon';
import {
  weaponCategoryOf,
  weaponModelOf,
} from '../combat/weapons/weaponSchema';
import {
  WEAPON_KEY_ACTIONS,
  weaponKeyTarget,
} from '../combat/weapons/weaponSlots';
import { ProjectileSystem } from '../combat/weapons/projectiles';
import sceneData from '../data/scenes/arena.json';
import wavesData from '../data/waves/arena.json';
import { statusDefinitions, StatusSystem } from '../combat/status';
import { directorConfigSchema } from '../enemies/director';
import { supportMoves } from '../enemies/supportMoves';
import { cloakMoves } from '../enemies/cloakMoves';
import { machineMoves } from '../enemies/machineMoves';
import { reachMoves } from '../enemies/reachQuery';
import { zoneMoves } from '../enemies/zoneQuery';
import { EnemyManager } from '../enemies/manager';
import { enemyWarmUp } from '../enemies/enemyWarmUp';
import { renderWarmUpActive } from '../render/renderWarmUp';
import { WarmShow } from '../render/warmShow';
import { createEnemyView } from '../enemies/views';
import { enemyLevel } from '../enemies/enemyLevel';
import type { EnemyViewLike } from '../enemies/views';
import {
  availableEnemyIds,
  enemyAlias,
  enemyDefinitions,
  enemyRegistry,
} from '../enemies/registry';
import type { Enemy } from '../enemies/types';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
  shotObstacles,
} from '../physics';
import {
  FpsCamera,
  adsFovScale,
  adsSensitivityScale,
} from '../player/fpsCamera';
import { ScopeVignette } from '../render/scopeVignette';
import { FppLegs } from '../render/fppLegs';
import { PlayerController } from '../player/playerController';
import { staminaStatsSchema } from '../player/stamina';
import type { PlayerState } from '../player/playerController';
import { BeamRenderer } from '../render/beamRenderer';
import { EmpWaveRenderer } from '../render/empWaveRenderer';
import { LegendaryFxRenderer } from '../render/legendaryFxRenderer';
import { SingularitySystem } from '../combat/weapons/singularity';
import { StunArcRenderer } from '../render/stunArcRenderer';
import { BarrierRenderer } from '../render/barrierRenderer';
import { LightningRenderer } from '../render/lightningRenderer';
import { OrdnanceView } from '../vfx/ordnanceView';
import { BarrierPower } from '../combat/powers/barrier';
import { ExplosionRenderer } from '../render/explosionRenderer';
import { SUMMON_KINDS } from '../combat/powers/registry';
import { GrabPower } from '../combat/powers/grab';
import { GrabPhysics } from '../physics/grabPhysics';
import { GrabRenderer } from '../render/grabRenderer';
import { SpellFx } from '../render/spells/spellFx';
import { createPowerWorld } from '../physics/powerWorld';
import type { PowerWorld } from '../combat/powers/powerWorld';
import { loadoutDefinitions, startWeaponIndex } from '../progression/loadout';
import type { Loadout } from '../progression/loadout';
import { resolveLoadout } from '../progression/patches';
import type { ResolvedLoadout } from '../progression/patches';
import { SynergySystem } from '../progression/synergies';
import { ImplantSystem, type ImplantDefinition } from '../progression/implants';
import { MetaManager } from '../progression/meta';
import { currentWeek, weeklyChallenge, weeklyRules } from '../world/weekly';
import { nextStamp, updateMetaManager } from '../progression/metaSave';
import { addTally, BestiaryTracker } from '../progression/bestiary';
import { createStarterMetaState } from '../progression/progressionSchema';
import { createStyleLights } from '../render/lights';
import { getMaterial } from '../render/materials';
import { ProjectileRenderer } from '../render/projectileRenderer';
import { BuildSelect } from '../ui/buildSelect';
import { Hud } from '../ui/hud';
import { DamageLog, demoDeathReport } from '../combat/damage/damageLog';
import { Minimap } from '../ui/minimap';
import { addSummonMarks, addUnitMarks } from '../ui/minimapMarks';
import {
  EndlessScreens,
  endlessRecordLabel,
  freeplayText,
  threatLabel,
} from '../ui/endlessScreens';
import endlessText from '../data/ui/endless.pl.json';
import { preserveLiteFx } from '../render/fxMode';
import { RunInventoryMenu, buildRunInventoryView } from '../ui/runInventory';
import { DebrisSystem } from '../vfx/debris';
import { DebrisRenderer } from '../vfx/debrisRenderer';
import { EnemyShatter } from '../vfx/enemyShatter';
import { WorldDebris } from '../vfx/worldDebris';
import { enemyBody } from '../vfx/enemyBody';
import { HitSparks } from '../vfx/hitSparks';
import { HitSparksRenderer, StatusVfxRenderer } from '../vfx/fxRenderer';
import { StatusVfx } from '../vfx/statusVfx';
import { outOfView, pickHiddenSpawn } from '../world/arenaSpawns';
import { loadWaves, WaveDirector } from '../world/waves';
import type { WavesDefinition } from '../world/waves';
import { AllySquad } from '../allies/squad';
import type { SquadHost } from '../allies/squad';
import { DroneCompanion } from '../allies/drone/allyDrone';
import { AllyDroneView } from '../render/allyDroneView';
import { SceneAllyProgress } from '../allies/sceneProgress';
import {
  buildFloorNavigation,
  SquadPresenter,
  withoutAction,
} from '../allies/squadPresenter';
import {
  parseSquadParam,
  sanitizeSquad,
  scaleWavesForSquad,
  squadCountScale,
} from '../allies/roster';
import type { AllyNavigation } from '../allies/ally';
import {
  endlessImplantOffers,
  endlessMutators,
  endlessProfiles,
  endlessEvent,
  threatTier,
  endlessRewardRooms,
  endlessWaveData,
  endlessSpawnModifiers,
  planEndlessWave,
} from '../world/endless';
import {
  arenaMutators,
  mutatorEffects,
  rollArenaMutator,
  type ArenaMutator,
} from '../world/arenaMutators';
import type { CameraPose, Scene } from './index';

const vec3 = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});
export const arenaLayoutSchema = z.object({
  ...staminaStatsSchema.shape,
  ...dressingFields,
  playerHealth: z.number().positive(),
  playerSpawn: vec3,
  blocks: z.array(
    z.object({
      size: vec3,
      position: vec3,
      model: z.string().optional(),
      material: blockMaterialSchema.optional(),
    }),
  ),
  director: directorConfigSchema.optional(),
});
const layout = arenaLayoutSchema.parse(sceneData);
const waves = loadWaves(wavesData);
const MUTATOR_SOURCE = 'arena:mutator';

export const ARENA_MUTATORS_SCENE = 'arena-mutators';

/** Modele dla bloków układu; 'wall' to rozciągnięta bryła świata (bez modelu). */
const MODEL_FILES: Record<string, string> = {
  pillar: 'pillar',
  cover_low: 'cover_low',
  crate: 'crate',
  crate_small: 'crate_small',
};

/** 'select' — ekran wyboru buildu przed falą 1 (F2-17): fale stoją, gracz czeka. */
type ArenaState = 'select' | 'playing' | 'intermission' | 'dead';

interface EndlessAttempt {
  id: string;
  wave: number;
  elapsedS: number;
  practice: boolean;
  settlement?: 'saving' | 'saved' | 'error' | 'practice';
  rewards?: RunRewards;
  result?: BoardResult;
}

/**
 * Arena z falami (F1 #16) — pierwsza pełna pętla walki: gracz z ostrzem (combo, ciężki, blok,
 * parowanie), Pchnięciem Rezonansu i blasterem przeciw falom Szturmowców i Strzelców
 * z danych (src/data/waves/arena.json). Ten sam ?seed= daje ten sam przebieg fal.
 */
export class Arena implements Scene {
  private ctx!: GameContext;
  private inventory?: RunInventoryMenu;
  private rapier!: Awaited<ReturnType<typeof initPhysics>>;
  private world!: World;
  private entities!: EntityRegistry;
  private damage!: DamageSystem;
  private statuses!: StatusSystem;
  private readonly hurtboxes = new Hurtboxes();
  private projectiles!: ProjectileSystem;
  private projectileView!: ProjectileRenderer;
  private manager!: EnemyManager;
  private director!: WaveDirector;
  private player!: PlayerController;
  private legs?: FppLegs;
  private previous!: PlayerState;
  private fpsCamera!: FpsCamera;
  private scopeVignette!: ScopeVignette;
  private energy!: PlayerEnergy;
  private perks!: ScenePerks;
  private talentSystem!: TalentSystem;
  /** Talenty z zapisu mety; preset tygodnia gra bez nich. */
  private metaTalents: string[] = [];
  private blade!: PlasmaBlade;
  private execute!: ExecuteSystem;
  private executeTarget: EntityId | null = null;
  private heldItem!: HeldItem;
  private readonly flyingBlade = new FlyingBlade();
  private powers!: PowerSlots;
  private loadout: Loadout = loadoutDefinitions.get('classic')!;
  /** Definicje ekwipunku presetu (arena nie używa łatek talentów). */
  private resolved: ResolvedLoadout = resolveLoadout(this.loadout, []);
  /** Wariant ostrza wybrany na ekranie buildu albo z `?blade=`; nadpisuje ostrze ekwipunku. */
  private bladeOverride: string | null = null;
  private weapons: Weapon[] = [];
  private weaponSlot = 0;
  private beamView!: BeamRenderer;
  private stunView!: StunArcRenderer;
  private empView!: EmpWaveRenderer;
  private legendaryView!: LegendaryFxRenderer;
  private singularities!: SingularitySystem;
  private barrierView!: BarrierRenderer;
  private lightningView!: LightningRenderer;
  private spellFx!: SpellFx;
  private powerWorld!: PowerWorld;
  private grabBeam?: GrabRenderer;
  private ordnanceView?: OrdnanceView;
  private explosionView!: ExplosionRenderer;
  private readonly playerStats = new Stats({
    damage: 1,
    attackSpeed: 1,
    maxStamina: layout.maxStamina,
    staminaRegen: layout.staminaRegen,
    extraJumps: layout.extraJumps,
    maxHealth: layout.playerHealth,
    maxEnergy: 100,
    energyRegen: 25,
    heatCapacity: 100,
    coolingRate: 45,
    arenaLightScale: 1,
  });
  private mutator: ArenaMutator | null = null;
  private ammoRemaining: number | null = null;
  private readonly ammo = {
    available: () => this.ammoRemaining === null || this.ammoRemaining > 0,
    consume: () => {
      if (this.ammoRemaining === null) return;
      this.ammoRemaining--;
      this.updateMutatorHud();
    },
  };
  private readonly health = new Health(() => this.playerStats.get('maxHealth'));
  private fppView!: FppViewModel;
  private readonly views = new Map<EntityId, EnemyViewLike>();
  private readonly seenEnemyIds = new Set<EntityId>();
  private disposed = false;
  private readonly root = new Group();
  private readonly lights = createStyleLights();
  private atmosphere?: SceneAtmosphere;
  private dressing?: CityDressing;
  private readonly geometries = new Set<BufferGeometry>();
  private readonly off: (() => void)[] = [];
  private readonly tmpEuler = new Euler(0, 0, 0, 'YXZ');
  private readonly tmpQuat = new Quaternion();
  private state: ArenaState = 'playing';
  private deadS = 0;
  private god = false;
  private kills = 0;
  private hud?: Hud;
  private damageLog?: DamageLog;
  private minimap?: Minimap;
  private minimapAlpha = 1;
  private debris!: DebrisSystem;
  private debrisView!: DebrisRenderer;
  private shatter!: EnemyShatter;
  private props?: PropPhysicsSystem;
  private propView?: PropRenderer;
  private worldDebris!: WorldDebris;
  private statusVfx!: StatusVfx;
  private statusView!: StatusVfxRenderer;
  private hitSparks!: HitSparks;
  private hitSparksView!: HitSparksRenderer;
  private synergies!: SynergySystem;
  private buildSelect?: BuildSelect;
  private squad!: AllySquad;
  private presenter?: SquadPresenter;
  private drone!: DroneCompanion;
  private droneView?: AllyDroneView;
  private droneSelection?: import('../allies/drone/droneSchema').DroneSelection;
  /** Drużyna wybrana w kryjówce, na ekranie buildu albo `?squad=`; wraca przy każdym resecie. */
  private squadPicks: string[] = [];
  private completedMissions: string[] = [];
  private readonly allyProgress = new SceneAllyProgress();
  private roundId = '';
  private roundPractice = false;
  private bestiary?: BestiaryTracker;
  private bestiarySave: Promise<unknown> = Promise.resolve();
  private readonly pendingRounds = new Map<string, () => Promise<void>>();
  private allyNav: AllyNavigation | null | undefined;
  private scaledWaves: { scale: number; def: WavesDefinition } = {
    scale: 1,
    def: waves,
  };
  private endlessScreens?: EndlessScreens;
  private implants?: ImplantSystem;
  private endlessSave?: EndlessSavePort;
  private attempt?: EndlessAttempt;
  private best: EndlessScore | null = null;
  private attemptNumber = 0;
  private retry!: () => void;
  private offers: ImplantDefinition[] = [];
  private preparedWave = 0;
  private secondMutator?: ArenaMutator;
  /** Zestaw mutatorów, o którym gracz już wie; zmiana w przerwie pokazuje komunikat. */
  private announced = '';
  private noticeShown = false;
  private seed: string | null = null;
  private weekly?: ReturnType<typeof weeklyChallenge>;
  private get canChooseBuild() {
    return this.selectBuild && (!this.weekly || this.weekly.loadout === 'any');
  }
  private get infinite() {
    return (
      this.id === 'endless' || this.id === 'freeplay' || this.id === 'weekly'
    );
  }
  private get profileId(): ProfileId {
    return this.weekly?.key ?? (this.id === 'freeplay' ? this.id : 'endless');
  }
  private get profile() {
    return endlessProfiles.get(
      this.id === 'weekly' || this.id === 'freeplay' ? this.id : 'endless',
    )!;
  }
  private get briefing() {
    if (this.weekly)
      return format(copy.weeklyIntro, {
        n: this.weekly.goal,
        mutators: this.weekly.mutators.map((m) => m.name).join(' · '),
      });
    return this.id === 'freeplay'
      ? freeplayText.description
      : endlessText.briefing;
  }

  /**
   * @param selectBuild F2-17: bez `?loadout=` arena zaczyna od ekranu wyboru buildu
   *   (rejestr scen). Domyślnie wyłączone, żeby testy i sceny F1 startowały od razu z `classic`.
   */
  constructor(
    private readonly loadModels = true,
    private readonly selectBuild = false,
    readonly id:
      | 'arena'
      | typeof ARENA_MUTATORS_SCENE
      | 'endless'
      | 'freeplay'
      | 'weekly' = 'arena',
    private readonly endlessSaveOverride?: EndlessSavePort,
    /** Testy map: bez fal i wrogów. */
    private readonly peaceful = false,
    private readonly metaStore: SaveStore = createIndexedDbSaveStore(),
  ) {}

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    this.retry = replayChoice(ctx.replayChoices, 'retry', () => {
      this.reset();
      ctx.resume?.();
    });
    if (this.id === ARENA_MUTATORS_SCENE)
      this.mutator = rollArenaMutator(ctx.rng);
    if (this.id === 'weekly')
      this.weekly = weeklyChallenge(ctx.replayWeek ?? currentWeek(ctx.debug));
    const requested =
      this.weekly && this.weekly.loadout !== 'any'
        ? this.weekly.loadout
        : typeof location === 'undefined'
          ? null
          : new URLSearchParams(location.search).get('loadout');
    this.setLoadout(
      loadoutDefinitions.get(requested ?? 'classic') ??
        loadoutDefinitions.get('classic')!,
    );
    if (requested !== null && !loadoutDefinitions.has(requested) && ctx.debug)
      console.warn(`Nieznany ekwipunek: ${requested}. Wybrano classic.`);
    this.bladeOverride =
      (this.weekly && this.weekly.loadout !== 'any') ||
      typeof location === 'undefined'
        ? null
        : new URLSearchParams(location.search).get('blade');
    const choosing = this.selectBuild && requested === null;
    const requestedSquad =
      typeof location === 'undefined'
        ? []
        : parseSquadParam(new URLSearchParams(location.search).get('squad'));
    await this.loadSquadMeta();
    if (this.disposed) return;
    this.squadPicks = this.sanitizePicks(requestedSquad);
    this.rapier = await initPhysics();
    if (this.disposed) return;
    this.world = new this.rapier.World({
      x: 0,
      y: ctx.tuning.physics.gravity,
      z: 0,
    });
    this.entities = new EntityRegistry(ctx.bus);
    for (const { kind, tags } of enemyDefinitions.values())
      if (tags) this.entities.setKindTags(kind, tags);
    this.damage = new DamageSystem(ctx.bus, this.entities);
    this.statuses = new StatusSystem(ctx.bus, this.damage, {
      position: (id) => this.enemyPosition(id),
      targets: () => this.enemyIds(),
    });
    this.atmosphere = new SceneAtmosphere(
      three,
      layout.theme,
      'arena',
      layout.playerSpawn.y,
      undefined,
      worldEnvelope(layout.blocks, layout.playerSpawn),
      ctx.camera,
    );
    three.add(this.root);
    this.root.add(this.lights);
    this.props = new PropPhysicsSystem({
      world: this.world,
      bus: ctx.bus,
      damage: this.damage,
      entities: this.entities,
      hurtboxes: this.hurtboxes,
      tuning: ctx.tuning,
      deferActivation: true,
    });
    const bodyOnly = bodyOnlyBlocks(layout.blocks, layout.decor);
    await this.buildLayout(bodyOnly);
    if (this.disposed) return;
    const decor = new Group();
    decor.name = 'static-decor';
    this.root.add(decor);
    addBulletBlockers(
      this.world,
      layout.decor,
      ctx.tuning.physics.bulletBlockerMinThicknessM,
      layout.setPieces,
      layout.signs,
      bodyOnly,
    );
    await loadDecor(decor, layout.decor, this.loadModels);
    if (this.disposed) return;
    batchStaticGeometry(decor, this.geometries);
    this.dressing = new CityDressing(
      this.root,
      layout,
      this.atmosphere.theme,
      layout.playerSpawn.y,
      'arena',
      ctx.audio,
    );
    ctx.audio?.setFloors(layout.blocks);

    const playerId = this.entities.create('player', 'player');
    this.player = new PlayerController(
      playerId,
      this.world,
      ctx,
      this.spawnPosition(),
      loadSettings(),
      { ...staminaStatsSchema.parse(layout), damage: 1, attackSpeed: 1 },
    );
    this.registerPlayer();
    this.damageLog = new DamageLog(ctx.bus, {
      playerId,
      yaw: () => this.player.getState().yaw,
      health: this.health,
      locate: (id) =>
        id === playerId
          ? this.player.getState().position
          : (this.enemy(id)?.current.position ?? null),
    });
    this.props?.activate();
    if ((this.props?.bodyCount ?? 0) > 0)
      this.player.enableDynamicPush(ctx.tuning.puzzle.pushMassKg);
    this.hurtboxes.add(playerId, this.player.colliderHandle);
    this.entities.bindCollider(playerId, this.player.colliderHandle);
    this.previous = this.player.getState();
    this.fpsCamera = new FpsCamera(ctx.tuning, playerId, ctx.bus);
    this.scopeVignette = new ScopeVignette(ctx.tuning.player.aim.scopeVignette);
    if (ctx.camera && this.loadModels)
      this.legs = new FppLegs(three, ctx.tuning);

    this.projectiles = new ProjectileSystem(
      this.world,
      this.entities,
      this.hurtboxes,
      this.damage,
      ctx.bus,
      ctx.tuning,
    );
    this.singularities = new SingularitySystem({
      bus: ctx.bus,
      projectiles: this.projectiles,
      damage: this.damage,
    });
    this.projectileView = new ProjectileRenderer(
      this.projectiles,
      ctx.tuning.weapons.maxProjectiles,
    );
    this.root.add(this.projectileView.root);
    this.beamView = new BeamRenderer(ctx.bus);
    this.stunView = new StunArcRenderer(ctx.bus);
    this.empView = new EmpWaveRenderer(ctx.bus);
    this.legendaryView = new LegendaryFxRenderer(ctx.bus);
    this.explosionView = new ExplosionRenderer(ctx.bus, {
      floorY: layout.playerSpawn.y,
      playerPosition: () => this.player.getState().position,
      burstSparks: (point, count, color) =>
        this.hitSparks.burst(point, null, color, count),
    });
    this.root.add(
      this.beamView.root,
      this.stunView.root,
      this.empView.root,
      this.legendaryView.root,
      this.explosionView.root,
    );
    this.barrierView = new BarrierRenderer(ctx.tuning);
    this.root.add(this.barrierView.root);
    this.lightningView = new LightningRenderer(ctx.tuning, ctx.bus, playerId);
    this.root.add(this.lightningView.root);
    this.powerWorld = createPowerWorld({
      world: this.world,
      player: this.player,
      tuning: this.ctx.tuning,
      navigation: () => this.allyNavigation(),
    });
    this.spellFx = new SpellFx({
      tuning: this.ctx.tuning,
      bus: this.ctx.bus,
      owner: playerId,
      projectiles: this.projectiles,
      previousOf: (id) => this.projectileView.previousOf(id),
      floorAt: (point) => this.powerWorld.ground(point, 6),
      positionOf: (id) => {
        const p = this.enemyPosition(id);
        return p && { ...p, y: p.y + 1 };
      },
      loadModels: this.loadModels,
    });
    this.root.add(this.spellFx.root);

    this.manager = new EnemyManager(
      ctx,
      {
        projectiles: this.projectiles,
        world: this.world,
        entities: this.entities,
        damage: this.damage,
        hurtboxes: this.hurtboxes,
        statuses: this.statuses,
        getTarget: () =>
          this.health.dead ? null : { id: playerId, ...this.player.getState() },
        // Każdy wróg wybiera cel z drużyny gracza; bez sojuszników to nadal gracz.
        getTargetFor: (enemy) => {
          const player = this.health.dead
            ? null
            : { id: playerId, ...this.player.getState() };
          const drone = this.drone?.active;
          return this.squad.size > 0 || drone
            ? this.squad.targetFor(
                enemy,
                player,
                drone?.health.dead ? undefined : drone,
              )
            : player;
        },
      },
      layout.director ? { director: layout.director } : {},
    );
    this.player.setAimTargets(() => padAimTargets(this.manager));

    const squadHost: SquadHost = {
      ctx,
      rapier: this.rapier,
      world: this.world,
      entities: this.entities,
      damage: this.damage,
      hurtboxes: this.hurtboxes,
      projectiles: this.projectiles,
      progress: (id) => this.allyProgress.get(id),
      statuses: this.statuses,
      energy: () => this.energy,
      aim: () => this.aim(),
      navigation: () => this.allyNavigation(),
      leader: () => {
        const state = this.player.getState();
        return {
          id: playerId,
          position: {
            x: state.position.x,
            y: state.position.y - state.height / 2,
            z: state.position.z,
          },
          yaw: state.yaw,
          alive: !this.health.dead,
        };
      },
      hostiles: () => {
        const list: {
          id: EntityId;
          position: Vec3;
          centerM: number;
          elite: boolean;
        }[] = [];
        this.manager.forEach((enemy) => {
          if (!enemy.removed && enemy.current.state !== 'dead')
            list.push({
              id: enemy.id,
              position: enemy.current.position,
              centerM: enemy.definition.body?.centerY ?? 0,
              elite: !!(enemy.definition.elite || enemy.definition.boss),
            });
        });
        return list;
      },
    };
    this.squad = new AllySquad(squadHost);
    this.drone = new DroneCompanion(squadHost, this.droneSelection);
    this.presenter = new SquadPresenter(
      this.squad,
      this.root,
      ctx.tuning,
      ctx.bus,
      this.loadModels,
    );
    if (typeof document !== 'undefined')
      this.hud = new Hud(ctx.bus, {
        playerId,
        threats: () => {
          const sources: Enemy[] = [];
          this.manager.forEach((enemy) => sources.push(enemy));
          return sources;
        },
        threatOrigin: () => this.player.getState().position,
        loadout: this.loadout,
        affords: (cost) => this.perks?.spells.affords(cost) ?? true,
        totalWaves: this.infinite ? undefined : waves.waves.length,
        deathScreen: !this.infinite,
        damageLog: this.damageLog,
        waveCaption:
          this.id === 'freeplay'
            ? (wave) =>
                [
                  threatLabel(threatTier(wave, this.profile)!),
                  endlessEvent(wave, this.profile)?.label,
                ]
                  .filter(Boolean)
                  .join(' · ')
            : undefined,
        onRetry: () => this.retry(),
        ...(this.canChooseBuild
          ? { onChangeBuild: () => this.openBuildSelect() }
          : {}),
      });
    if (typeof document !== 'undefined')
      this.inventory = new RunInventoryMenu(ctx, () =>
        buildRunInventoryView({
          loadout: this.loadout,
          implants: this.implants?.ids(),
        }),
      );
    if (typeof document !== 'undefined')
      this.minimap = new Minimap(
        {
          layout,
          marks: (add) => {
            addUnitMarks(add, this.manager, this.squad, this.minimapAlpha);
            addSummonMarks(add, this.powers.all, this.minimapAlpha);
          },
        },
        ctx.tuning,
      );
    this.player.stamina.set(this.player.stamina.max);
    this.energy = new PlayerEnergy(
      playerId,
      this.playerStats,
      ctx.bus,
      ctx.tuning,
    );
    this.root.add(this.flyingBlade.root);
    this.talentSystem = new TalentSystem({
      stats: [this.playerStats, this.player.stats],
      health: this.health,
    });
    this.talentSystem.set(this.metaTalents);
    this.perks = new ScenePerks(this.root, {
      ctx,
      player: this.player,
      playerStats: this.playerStats,
      manager: () => this.manager,
      owned: (id) => this.talentSystem.has(id),
      damage: this.damage,
      statuses: this.statuses,
      health: this.health,
      energy: this.energy,
      projectiles: this.projectiles,
      weapon: () => this.weapons?.[this.weaponSlot],
      held: () => this.heldItem?.held ?? this.loadout.startHeld ?? 'blade',
      aim: () => this.heldItem?.aim ?? 0,
      castWall: (origin, dir, max) => this.castWall(origin, dir, max),
    });
    this.createExecute();
    this.blade = new PlasmaBlade(
      withBladeOverride(this.resolved.blade, this.bladeOverride),
      {
        owner: playerId,
        team: 'player',
        damage: this.damage,
        statuses: this.statuses,
        targets: () => this.enemyIds(),
        stats: this.playerStats,
        attackSpeed: () => this.playerStats.get('attackSpeed'),
        tryExecute: () => this.execute.tryExecute(),
        perks: this.perks.blade,
        energy: this.energy.pool,
        queryArc: (reach, width, shape) => this.queryArc(reach, width, shape),
        querySegment: (from, to, radius, dash, dir) =>
          queryBladeSegment(
            this.world,
            this.hurtboxes,
            from,
            to,
            radius,
            dash,
            ctx.tuning.melee.dashCutHeightM,
            dir,
          ),
        hurtboxPosition: (box) =>
          this.world.getCollider(box.colliderHandle)?.translation() ?? null,
        castWall: (origin, dir, max, ignore) =>
          this.castWall(origin, dir, max, ignore),
        dashActive: () => this.player.getState().dashS > 0,
        aim: () => this.aim(),
        projectiles: this.projectiles,
        positionOf: (id) => this.enemy(id)?.current.position ?? null,
      },
      ctx.bus,
      ctx.tuning,
    );
    this.off.push(
      this.projectiles.addInterceptor(this.blade.interceptProjectile),
    );
    this.heldItem = new HeldItem(
      ctx.bus,
      playerId,
      ctx.tuning,
      this.loadout.startHeld,
    );
    ctx.audio?.setBladeHeld(this.loadout.startHeld === 'blade');
    this.createEquipment();
    this.debris = new DebrisSystem({
      maxDebris: ctx.tuning.vfx.maxDebris,
      walls: (pos, dir, dist) => this.castDebrisWall(pos, dir, dist),
      tuning: ctx.tuning.vfx,
    });
    this.debrisView = new DebrisRenderer(this.debris);
    this.root.add(this.debrisView.root);
    this.worldDebris = new WorldDebris(ctx.bus, this.debris, {
      tuning: ctx.tuning,
    });
    this.shatter = new EnemyShatter(ctx.bus, this.debris, {
      collapse: {
        tuning: ctx.tuning.enemies,
        ageOf: (id) => this.enemy(id)?.current.stateTimeS,
      },
      positionOf: (id) => this.enemy(id)?.current.position ?? null,
      bodyOf: (id) => {
        const e = this.enemy(id);
        return e ? enemyBody(e, 1) : null;
      },
      cameraPosition: () => ctx.camera?.position ?? null,
      tuning: ctx.tuning,
    });

    this.statusVfx = new StatusVfx(ctx.bus, {
      bodyOf: (id, a) => {
        const e = this.enemy(id);
        return e ? enemyBody(e, a) : null;
      },
      tuning: ctx.tuning,
    });
    this.statusView = new StatusVfxRenderer(this.statusVfx, {
      flames: ctx.tuning.vfx.maxStatusFlames,
      sparks: ctx.tuning.vfx.maxStatusSparks,
      stars: ctx.tuning.vfx.maxStatusStars,
    });
    this.root.add(this.statusView.root);
    this.hitSparks = new HitSparks(ctx.bus, {
      playerId,
      cameraPosition: () => ctx.camera?.position ?? null,
      tuning: ctx.tuning,
    });
    this.hitSparksView = new HitSparksRenderer(
      this.hitSparks,
      ctx.tuning.vfx.maxHitSparks,
    );
    this.root.add(this.hitSparksView.root);

    this.fppView = new FppViewModel(ctx.bus, playerId, {
      bladeDefinition: this.blade.definition,
      modelOf: weaponModelOf,
      tuning: ctx.tuning,
    });
    await Promise.all([
      this.fppView.load(this.loadModels),
      this.spellFx.load(this.powers.all),
    ]);
    if (this.powers.barrier) this.barrierView.prepare();
    this.lightningView.prepare(this.powers.all);
    if (this.loadModels && renderWarmUpActive())
      this.root.add(
        await enemyWarmUp(
          waves.waves.flatMap((w) => w.groups.map((g) => g.enemy)),
        ),
      );
    if (this.disposed) {
      this.fppView.dispose();
      return;
    }
    this.root.add(this.fppView.root);

    // F2-17: hybrydy z tagów ekwipunku. Statystyki dashu i ruchu żyją w PlayerController.stats.
    this.synergies = new SynergySystem(ctx.bus, {
      user: playerId,
      heal: (amount) => {
        this.health.heal(amount);
        this.emitHealth();
      },
      userPosition: () => this.player.getState().position,
      applyStatus: (target, app) => this.statuses.apply(target, app, playerId),
      addEnergy: (n) => this.energy.add(n),
      coolWeapon: (amount) => this.weapon.vent(amount),
      stats: [this.playerStats, this.player.stats],
      damage: this.damage,
      statuses: this.statuses,
      targets: () => this.enemyIds(),
      position: (id) => this.enemyPosition(id),
    });
    this.refreshTags();
    if (this.canChooseBuild && typeof document !== 'undefined') {
      const choose = replayChoice(
        ctx.replayChoices,
        'build',
        (id, bladeId, squad) => this.chooseLoadout(id, bladeId, squad),
      );
      this.buildSelect = new BuildSelect({
        onSelect: (id, bladeId, squad) =>
          choose(id, bladeId, [...(squad ?? [])]),
      });
    }
    this.buildSelect?.setCompleted(this.completedMissions);
    if (this.squadPicks.length > 0) this.buildSelect?.setSquad(this.squadPicks);
    if (this.infinite) this.initEndless();
    if (this.weekly) this.prepareEndlessWave(1);
    else this.applyMutator();

    this.director = new WaveDirector(
      this.infinite
        ? {
            ...waves,
            get firstBreakS() {
              return ctx.tuning.endless.firstBreakS;
            },
            get breakS() {
              return ctx.tuning.endless.breakS;
            },
          }
        : this.squadWaves(),
      {
        spawn: (enemy, position) => this.spawnEnemy(enemy, position),
        playerPosition: () => this.player.getState().position,
        selectSpawn: (points, minM, rng) => {
          const player = this.player.getState();
          const camera = this.ctx.camera;
          return pickHiddenSpawn(
            points.map(({ x, y, z }) => ({ x, y: y ?? 0, z })),
            player.position,
            minM,
            outOfView(
              {
                ...this.aim(),
                yaw: player.yaw,
                pitch: player.pitch,
                fovDeg: camera?.fov ?? ctx.tuning.camera.fov,
                aspect: camera?.aspect ?? 1,
              },
              ctx.tuning.arena.waveSpawnSightHeightM,
              (origin, dir, length) => this.castWall(origin, dir, length),
            ),
            rng,
          );
        },
        ...(this.infinite
          ? {
              endlessWave: (wave: number, countScale: number) => {
                this.prepareEndlessWave(wave);
                return planEndlessWave(
                  wave,
                  ctx.rng.fork(`endless:wave:${wave}`),
                  ctx.tuning.endless.spawnIntervalS,
                  countScale * this.squadScale(),
                  this.profile,
                );
              },
            }
          : {}),
      },
      ctx.bus,
      ctx.rng.fork('waves'),
    );
    this.off.push(
      ctx.bus.on('player_died', ({ id }) => {
        if (id === playerId) this.onPlayerDied();
      }),
      ctx.bus.on('enemy_killed', ({ killer }) => {
        if (killer === playerId) this.kills++;
      }),
      // Po fali wracają sojusznicy, którzy nie doczekali podniesienia.
      ctx.bus.on('wave_cleared', ({ wave }) => {
        this.perks.blade.waveCleared(wave);
        this.squad.restore();
        this.saveBestiary();
        if (!this.infinite && wave === this.director.totalWaves)
          this.finishArena('victory');
      }),
    );
    this.joinSquad();
    this.startArenaRound();
    this.bestiary = new BestiaryTracker(ctx.bus, {
      active: () => !this.roundPractice && !this.attempt?.practice,
    });
    this.registerCommands(playerId);
    this.emitHealth();
    this.heldItem.reset(this.loadout.startHeld);
    this.world.step();
    if (choosing) this.enterBuildSelect();
    else if (!this.peaceful) this.director.start();
    this.render(1, 0);
    for (const fx of [
      this.perks.fxRoot,
      this.lightningView.root,
      this.debrisView.root,
    ])
      new WarmShow().show(fx);
  }

  /** Tagi synergii: ekwipunek, implanty trybu bez końca i talenty z mety. */
  private refreshTags(): void {
    this.synergies.setTags([
      ...this.loadout.tags,
      ...(this.implants?.tags() ?? []),
      ...this.talentSystem.tags(),
    ]);
  }

  private initEndless(): void {
    this.endlessSave = this.endlessSaveOverride ?? this.metaStore.endless!;
    this.implants = new ImplantSystem({
      stats: [this.playerStats, this.player.stats],
      health: this.health,
      bus: this.ctx.bus,
      onChange: () => {
        this.refreshTags();
        this.synergies.setImplantTriggers(this.implants!.triggers());
        this.emitHealth();
      },
    });
    if (typeof document !== 'undefined')
      this.endlessScreens = new EndlessScreens(
        this.weekly
          ? copy.weekly
          : this.id === 'freeplay'
            ? freeplayText.title
            : undefined,
      );
    this.off.push(
      this.ctx.bus.on('run_started', ({ seed }) => {
        this.seed = seed;
      }),
    );
    this.newEndlessAttempt();
    const briefing = (record: string): void =>
      this.buildSelect?.setBriefing(`${this.briefing} ${record}`);
    briefing('');
    void this.endlessSave.loadBest(this.profileId).then(
      (best) => {
        if (this.disposed || this.attempt?.settlement) return;
        this.best = best;
        briefing(endlessRecordLabel(best));
      },
      () => briefing(endlessText.loadError),
    );
    this.off.push(
      this.ctx.bus.on('wave_cleared', ({ wave }) => {
        if (this.state !== 'playing' || !this.attempt) return;
        this.attempt.wave = wave;
        const weekly = this.weekly;
        const attempt = this.attempt;
        if (weekly && wave === weekly.goal && !attempt.practice)
          void updateMetaManager(this.metaStore, (meta) => {
            const claimed = meta.claimWeekly(weekly.week, wave);
            if (claimed) attempt.rewards = { xp: 0, ...weeklyRules.reward };
            return claimed;
          }).catch((error) => console.error('Zapis nagrody tygodnia:', error));
        this.prepareEndlessWave(wave + 1);
        this.offers = endlessImplantOffers(
          wave,
          this.implants!.ids(),
          this.ctx.rng,
          this.profile,
        );
      }),
    );
  }

  /** Mutator, mnożniki wrogów i amunicja nadchodzącej fali działają już w przerwie przed nią. */
  private prepareEndlessWave(wave: number): void {
    if (this.preparedWave === wave) return;
    this.preparedWave = wave;
    const [first, second] =
      this.weekly?.mutators ??
      endlessMutators(wave, this.ctx.rng, this.profile);
    this.mutator = first ?? null;
    this.secondMutator = second;
    this.applyMutator(endlessSpawnModifiers(wave, this.profile));
  }

  private newEndlessAttempt(): void {
    this.preparedWave = 0;
    this.attempt = {
      id: `endless:${this.ctx.rng.getState()}:${this.ctx.attemptStartedAt ?? Date.now()}:${++this.attemptNumber}`,
      wave: 0,
      elapsedS: 0,
      practice: false,
    };
  }

  // ----------------------------------------------------------------- budowa

  private async buildLayout(
    bodyOnly: ReadonlySet<(typeof layout.blocks)[number]> = new Set(),
  ): Promise<void> {
    const blocks = new Group();
    blocks.name = 'static-blocks';
    const models = new Group();
    models.name = 'static-models';
    this.root.add(blocks, models);
    const propCapacity: Partial<Record<PropKind, number>> = {};
    await Promise.all(
      layout.blocks.map(async (block) => {
        const { size, position, model, material: blockMaterial } = block;
        if (
          this.props?.claim({
            size,
            position,
            ...(model ? { model } : {}),
          })
        ) {
          const kind = model as PropKind;
          propCapacity[kind] = (propCapacity[kind] ?? 0) + 1;
          return;
        }
        this.world.createCollider(
          this.rapier.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
            .setTranslation(position.x, position.y, position.z)
            .setCollisionGroups(blockGroups(bodyOnly.has(block))),
        );
        const geometry = new BoxGeometry(size.x, size.y, size.z);
        this.geometries.add(geometry);
        const material =
          blockMaterial ??
          (model?.startsWith('crate') ? 'interactive' : 'world');
        const fallback = new Mesh(geometry, getMaterial(material));
        fallback.position.set(position.x, position.y, position.z);
        blocks.add(fallback);
        const file = isCityModelFile(model)
          ? model
          : model
            ? MODEL_FILES[model]
            : undefined;
        if (!file || !this.loadModels) return;
        try {
          // Ten sam montaż co w pokojach (cache szablonów + placeBlockModel).
          const scene = isCityModelFile(file)
            ? await cloneCityModel(file)
            : await cloneRoomModel(file);
          if (!scene || this.disposed) return;
          if (blockMaterial && !isCityModelFile(file))
            scene.traverse((node) => {
              if (node instanceof Mesh)
                node.material = getMaterial(blockMaterial);
            });
          placeBlockModel(scene, file, size, position);
          blocks.remove(fallback);
          models.add(scene);
        } catch {
          // Bryła zastępcza zostaje (ten sam collider).
        }
      }),
    );
    if (this.disposed) return;
    if (this.props && this.props.aliveCount > 0) {
      const templates: Partial<
        Record<PropKind, ReturnType<typeof propTemplatesFromModel>>
      > = {};
      if (this.loadModels)
        for (const kind of Object.keys(propCapacity) as PropKind[]) {
          try {
            const model = await cloneRoomModel(MODEL_FILES[kind]!);
            if (model) templates[kind] = propTemplatesFromModel(model);
          } catch {
            // Zostaje bryła zastępcza (ten sam collider).
          }
        }
      if (this.disposed) return;
      this.propView = new PropRenderer(this.props, propCapacity, templates);
      this.root.add(this.propView.root);
    }
    // Statyczne bryły i modele bloków: jedna siatka na materiał (jak w pokojach).
    batchStaticGeometry(blocks, this.geometries);
    batchStaticGeometry(models, this.geometries);
  }

  private spawnPosition(): Vec3 {
    const t = this.ctx.tuning.player;
    return {
      x: layout.playerSpawn.x,
      y: layout.playerSpawn.y + t.capsuleHeight / 2 + t.controllerOffset,
      z: layout.playerSpawn.z,
    };
  }

  private registerPlayer(): void {
    this.damage.register(this.player.id, this.health, {
      outgoing: () => this.playerStats.get('damage'),
      stats: this.playerStats,
      invulnMs: () => this.ctx.tuning.damage.playerInvulnMs,
      invulnerable: () =>
        this.player.isInvulnerable() ||
        (this.execute?.invulnerable() ?? false) ||
        (this.perks?.invulnerable ?? false),
    });
  }

  private createExecute(): void {
    this.execute?.dispose();
    this.executeTarget = null;
    const pool: ExecuteEnemy[] = [];
    const enemies: ExecuteEnemy[] = [];
    const collectEnemy = (enemy: Enemy): void => {
      if (enemy.removed) return;
      const index = enemies.length;
      const entry = (pool[index] ??= {
        id: enemy.id,
        kind: enemy.definition.kind,
        position: { x: 0, y: 0, z: 0 },
      });
      entry.id = enemy.id;
      entry.kind = enemy.definition.kind;
      entry.archetype = enemy.definition.id;
      entry.modelScale = enemy.definition.modelScale;
      entry.down = !!(enemy.current.knockdown || enemy.current.support?.deploy);
      entry.yaw = enemy.current.bodyYaw ?? enemy.current.yaw;
      const position = enemy.current.position;
      entry.position.x = position.x;
      entry.position.y = position.y + (enemy.definition.body?.centerY ?? 0);
      entry.position.z = position.z;
      enemies.push(entry);
    };
    this.execute = new ExecuteSystem({
      blade: () => this.blade.definition,
      reduceMotion: () => loadSettings().reduceMotion,
      play: (name, point) => this.ctx.audio?.play(name, { point }),
      bus: this.ctx.bus,
      damage: this.damage,
      tuning: this.ctx.tuning,
      owner: this.player.id,
      statuses: this.statuses,
      enemies: () => {
        enemies.length = 0;
        this.manager.forEach(collectEnemy);
        return enemies;
      },
      aim: () => this.aim(),
      perk: () => this.perks?.blade.execution() ?? null,
      castWall: (origin, dir, max) => this.castWall(origin, dir, max),
      addEnergy: (amount) => this.energy.add(amount),
      heal: (amount) => {
        this.health.heal(amount);
        this.emitHealth();
      },
    });
  }

  private spawnEnemy(kind: string, position: Vec3): EntityId | null {
    if (this.aliveEnemies() >= this.ctx.tuning.arena.maxEnemies) return null;
    if (this.world.bodies.len() >= this.ctx.tuning.physics.maxDynamicBodies)
      return null;
    return this.manager.spawn(kind, position).id;
  }

  private enemy(id: EntityId): Enemy | undefined {
    let found: Enemy | undefined;
    this.manager.forEach((e) => {
      if (e.id === id) found = e;
    });
    return found;
  }

  private enemyIds(): EntityId[] {
    const ids: EntityId[] = [];
    this.manager.forEach((e) => {
      if (!e.removed && e.current.state !== 'dead') ids.push(e.id);
    });
    return ids;
  }

  private enemyPosition(id: EntityId): Vec3 | null {
    let position: Vec3 | null = null;
    this.manager.forEach((e) => {
      if (e.id === id && !e.removed) position = e.current.position;
    });
    return position;
  }

  private aliveEnemies(): number {
    let n = 0;
    this.manager.forEach((e) => {
      if (e.current.state !== 'dead') n++;
    });
    return n;
  }

  // ----------------------------------------------------------------- walka

  private get weapon(): Weapon {
    return this.weapons[this.weaponSlot]!;
  }

  private createEquipment(): void {
    if (
      !this.grabBeam &&
      this.resolved.powers.some(({ kind }) => kind === 'grab')
    ) {
      this.grabBeam = new GrabRenderer(this.ctx.tuning);
      this.root.add(this.grabBeam.root);
    }
    this.powers?.reset();
    this.powers = PowerSlots.fromDefinitions(this.resolved.powers, {
      perks: this.perks.spells,
      owner: this.player.id,
      bus: this.ctx.bus,
      tuning: this.ctx.tuning,
      damage: this.damage,
      statuses: this.statuses,
      energy: this.energy,
      projectiles: this.projectiles,
      aim: () => this.aim(),
      targets: () => {
        const list: { id: EntityId; position: Vec3; physical: true }[] = [];
        this.manager.forEach((e) => {
          if (e.current.state !== 'dead')
            list.push({
              id: e.id,
              physical: true,
              position: {
                ...e.current.position,
                // Środek ciała z danych wroga (Dron bez `body` to już środek kuli).
                y: e.current.position.y + (e.definition.body?.centerY ?? 0),
              },
            });
        });
        return list;
      },
      castWall: (origin, dir, max) => this.castWall(origin, dir, max),
      world: this.powerWorld,
      kindOf: (id) => this.entities.kind(id),
      friends: () => this.squad?.standing() ?? [],
      grab: new GrabPhysics(this.world, this.entities, () =>
        this.manager.grabTargets(),
      ),
    });
    this.weaponSlot = startWeaponIndex(this.loadout);
    sceneCores(this.ctx).bind(this.blade, this.powers);
    // Siatka chodzenia dla przywołańców powstaje przed walką, nie przy pierwszym rzuceniu.
    if (this.resolved.powers.some(({ kind }) => SUMMON_KINDS.has(kind)))
      this.allyNavigation();
    this.weapons = this.resolved.weapons.map(
      (definition) =>
        new Weapon(
          this.player.id,
          this.ctx,
          this.playerStats,
          {
            projectiles: this.projectiles,
            perks: this.perks.weapon,
            ...(this.id === 'arena' ? {} : { ammo: this.ammo }),
            attackSpeed: () => this.playerStats.get('attackSpeed'),
            damage: this.damage,
            ownerPosition: () => this.player.getState().position,
            applyAimKick: (pitch, yaw) => this.player.applyAimKick(pitch, yaw),
            recoverAimKick: (deg) => this.player.recoverAimKick(deg),
            castBeam: (origin, dir, rangeM) =>
              this.castBeam(origin, dir, rangeM),
            gadget: {
              statuses: this.statuses,
              kindOf: (id) => this.entities.kind(id),
              tagsOf: (id) => this.entities.tags(id),
            },
            singularity: {
              launch: (def, aim) =>
                this.singularities.launch(
                  def,
                  this.player.id,
                  'player',
                  aim.origin,
                  aim.dir,
                ),
              rechargeOverTime: () => this.rechargesGadgetsOverTime(),
            },
          },
          definition,
        ),
    );
  }

  /** Grawiton: ładunek wraca z czasem tylko w misjach fabularnych (tu: nigdy). */
  protected rechargesGadgetsOverTime(): boolean {
    return false;
  }

  private selectWeapon(slot: number): void {
    if (!this.weapons[slot] || slot === this.weaponSlot) return;
    this.weapon.cool(0);
    this.weaponSlot = slot;
    this.emitWeapon();
  }

  private emitWeapon(): void {
    this.ctx.bus.emit('weapon_switched', {
      owner: this.player.id,
      weapon: this.weapon.definition.id,
      slot: this.weaponSlot,
    });
    this.ctx.bus.emit('heat_changed', {
      id: this.player.id,
      current: this.weapon.heat.current,
      max: this.weapon.heat.max,
      overheated: this.weapon.overheated,
    });
  }

  private castBeam(origin: Vec3, dir: Vec3, rangeM: number) {
    const ray = new this.rapier.Ray(origin, dir);
    const hit = this.world.castRayAndGetNormal(
      ray,
      rangeM,
      true,
      undefined,
      interactionGroups(
        CollisionGroup.PlayerProjectile,
        CollisionGroup.Enemy | shotObstacles,
      ),
      undefined,
      undefined,
      (collider) => {
        const box = this.hurtboxes.get(collider.handle);
        return box
          ? box.entity !== this.player.id
          : !collider.isSensor() &&
              ((collider.collisionGroups() >>> 16) & shotObstacles) !== 0;
      },
    );
    const distance = hit?.timeOfImpact ?? rangeM;
    const box = hit && struckHurtbox(this.world, this.hurtboxes, ray, hit);
    return {
      target: box?.entity ?? null,
      ...(box?.headshot ? { headshot: true } : {}),
      distance,
      point: {
        x: origin.x + dir.x * distance,
        y: origin.y + dir.y * distance,
        z: origin.z + dir.z * distance,
      },
    };
  }

  private aim(): { origin: Vec3; dir: Vec3 } {
    const s = this.player.getState();
    const t = this.ctx.tuning.player;
    const cosP = Math.cos(s.pitch);
    return {
      origin: {
        x: s.position.x,
        y: s.position.y + s.height / 2 - (t.capsuleHeight - t.eyeHeight),
        z: s.position.z,
      },
      dir: {
        x: -Math.sin(s.yaw) * cosP,
        y: Math.sin(s.pitch),
        z: -Math.cos(s.yaw) * cosP,
      },
    };
  }

  private queryArc(reach: number, width: number, shape: HitShape = 'arc') {
    const { origin, dir } = this.aim();
    if (shape === 'spin')
      return queryBladeSpin(this.world, this.hurtboxes, origin, reach);
    const s = this.player.getState();
    this.tmpEuler.set(s.pitch, s.yaw, 0, 'YXZ');
    this.tmpQuat.setFromEuler(this.tmpEuler);
    return queryBladeArc(
      this.world,
      this.hurtboxes,
      {
        x: origin.x + dir.x * reach * 0.5,
        y: origin.y + dir.y * reach * 0.5,
        z: origin.z + dir.z * reach * 0.5,
      },
      {
        x: this.tmpQuat.x,
        y: this.tmpQuat.y,
        z: this.tmpQuat.z,
        w: this.tmpQuat.w,
      },
      reach,
      width,
    );
  }

  private castDebrisWall(
    origin: Vec3,
    dir: Vec3,
    max: number,
  ): { distance: number; normal: Vec3 } | null {
    const hit = this.world.castRayAndGetNormal(
      new this.rapier.Ray(origin, dir),
      max,
      false,
      undefined,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return hit
      ? {
          distance: hit.timeOfImpact,
          normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
        }
      : null;
  }

  private castWall(
    origin: Vec3,
    dir: Vec3,
    max: number,
    ignoreCollider?: number,
  ): number | null {
    const hit = this.world.castRay(
      new this.rapier.Ray(origin, dir),
      max,
      true,
      undefined,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      undefined,
      undefined,
      ignoreCollider === undefined
        ? undefined
        : (collider) => collider.handle !== ignoreCollider,
    );
    return hit ? hit.timeOfImpact : null;
  }

  // ----------------------------------------------------------------- pętla

  step(dt: number, input: InputSnapshot): void {
    this.dressing?.step(dt);
    if (this.state === 'playing' && this.offers.length === 0)
      this.inventory?.step(input);
    this.previous = this.player.getState();
    if (this.state === 'select' || this.state === 'intermission') return;
    if (this.state === 'dead') {
      if (dt > 0) this.deadS += dt;
      this.manager.step(dt);
      return;
    }
    if (this.attempt) {
      if (this.offers.length > 0) {
        this.openEndlessIntermission();
        return;
      }
      this.attempt.elapsedS += dt;
    }
    // F2-06: gracz, ostrze, moce, broń i energia w czasie gracza (Skupienie), reszta w czasie świata.
    const pdt = this.ctx.feel?.playerDt(dt) ?? dt;
    this.hud?.step(pdt);
    if (input.pressed.has('inspect')) this.fppView.inspect();
    // Sloty: 1 — ostrze, 2 — broń główna, 3 — broń podręczna (albo druga główna).
    for (const action of WEAPON_KEY_ACTIONS) {
      if (!input.pressed.has(action)) continue;
      const target = weaponKeyTarget(
        action,
        this.weapons.map((weapon) => weapon.definition.id),
        weaponCategoryOf,
      );
      if (target === 'blade') this.heldItem.requestBlade();
      else if (target !== null) {
        this.selectWeapon(target);
        this.heldItem.requestGun();
      }
    }
    // Przedmiot w ręce przed graczem: PPM z bronią to celowanie, które zmienia ruch i czułość.
    const bladeState = this.blade.view().state;
    const { bladeInput, triggerHeld } = this.heldItem.step(pdt, input, {
      bladeBusy: bladeState !== 'idle' && bladeState !== 'throwing',
      canAim:
        this.state === 'playing' &&
        !this.weapon.overheated &&
        this.player.getState().dashS <= 0,
    });
    this.player.setAim(
      this.heldItem.aim,
      adsSensitivityScale(
        this.weapon.definition,
        this.ctx.tuning.player.aim.magnificationSensitivityExp,
      ),
    );
    this.player.step(pdt, input);
    this.execute.advancePresentation(pdt);
    if (
      this.heldItem.held !== 'blade' ||
      triggerHeld ||
      input.pressed.has('swap') ||
      (this.blade.executing && this.heldItem.view().swapping)
    )
      this.blade.interruptExecution();
    this.blade.step(pdt, bladeInput);
    // Powalony sojusznik w zasięgu: klawisz interakcji (Moc 2) podnosi go zamiast rzucać moc.
    const reviving = this.squad.reviveCandidate() !== null;
    this.powers.step(
      pdt,
      reviving ? withoutAction(input, 'power2') : input,
      dt,
    );
    if (this.squad.size > 0)
      this.squad.aimCommand(this.aim(), input.pressed.has('squadCommand'));
    if (!(dt > 0)) {
      this.manager.step(dt);
      return;
    }
    this.energy.step(pdt);
    this.synergies.step(pdt);
    this.perks.step(pdt);
    this.damage.step(dt);
    this.damageLog?.step(dt);
    this.statuses.step(dt);
    this.execute.step(dt);
    this.projectileView.capturePrevious();
    this.debris.step(dt);
    for (const weapon of this.weapons) {
      if (weapon === this.weapon && this.heldItem.held === 'gun')
        weapon.step(pdt, {
          ...this.aim(),
          triggerHeld: triggerHeld && !this.health.dead,
          ...this.player.weaponMovement,
          coolingPressed:
            input.pressed.has('coolWeapon') &&
            !this.health.dead &&
            !this.heldItem.view().swapping,
          aim: this.heldItem.aim,
        });
      else weapon.cool(pdt);
    }
    if (this.offers.length === 0) this.director.step(dt);
    this.squad.step(dt, reviving && input.held.has('power2'));
    this.drone.active?.step(dt);
    this.manager.step(dt);
    this.world.gravity.y = this.player.gravity;
    this.world.timestep = dt;
    this.world.step();
    this.manager.captureControlled();
    this.props?.step(dt);
    this.projectiles.step(dt);
    this.singularities.step(dt);
    this.shatter.step(dt);
    this.executeTarget = this.execute.targetId();
    if (this.attempt && this.offers.length > 0) this.openEndlessIntermission();
    this.syncMutatorNotice();
  }

  render(alpha: number, frameDt = 1 / 60, cameraOverride?: CameraPose): void {
    const executable = this.execute.readyIds();
    this.hud?.setCoolingHint(
      this.state === 'playing' &&
        this.heldItem.held === 'gun' &&
        !this.heldItem.view().swapping
        ? this.weapon.coolingPhase
        : undefined,
    );
    this.hud?.setExecuteHint(
      this.state === 'playing' &&
        this.heldItem.held === 'blade' &&
        this.blade.view().state !== 'throwing' &&
        this.executeTarget !== null,
    );
    const ids = this.seenEnemyIds;
    ids.clear();
    this.manager.forEach((enemy) => {
      ids.add(enemy.id);
      let view = this.views.get(enemy.id);
      if (!view) {
        view = createEnemyView(enemy, this.loadModels, this.ctx.bus, {
          health: () => this.damage.health(enemy.id),
          level: enemyLevel(
            enemy.definition,
            0,
            this.ctx.tuning.enemies.overheadBar.levelPerThreat,
          ),
          tuning: this.ctx.tuning.enemies.overheadBar,
        });
        this.views.set(enemy.id, view);
        this.root.add(view.root);
      }
      view.render(alpha, frameDt);
      view.setExecutable?.(
        executable.includes(enemy.id),
        frameDt,
        this.ctx.tuning.melee.executeMarkerPulseHz,
      );
    });
    // B-Z14: ładunki wrogów (granat, moździerz, rakieta, mina) rysowane z symulacji managera.
    if (!this.ordnanceView) {
      this.ordnanceView = new OrdnanceView(
        this.manager.ordnance,
        this.ctx.tuning.enemies.ordnance.maxActive,
      );
      this.root.add(this.ordnanceView.root);
    }
    this.ordnanceView.render(alpha);
    for (const [id, view] of this.views)
      if (!ids.has(id)) {
        view.dispose();
        this.views.delete(id);
      }
    const drone = this.drone.active;
    if (drone && this.loadModels) {
      this.droneView ??= new AllyDroneView(this.root);
      this.droneView.render(drone, alpha);
    } else if (this.droneView) this.droneView.root.visible = false;
    this.presenter?.setDrone(drone);
    this.presenter?.render(
      alpha,
      frameDt,
      this.ctx.camera?.position,
      this.state === 'playing',
    );
    this.projectileView.render(alpha);
    this.propView?.render(alpha);
    this.debrisView.render(alpha, this.ctx.camera?.position);
    this.explosionView.render(frameDt);
    this.statusView.render(alpha, frameDt);
    this.hitSparksView.render(frameDt);
    this.lights.sync(this.playerStats.get('arenaLightScale'));
    this.atmosphere?.sync(frameDt);
    this.flyingBlade.render(
      this.blade.view(),
      alpha,
      this.ctx.tuning,
      this.explosionView,
    );
    this.flyingBlade.root.visible &&= this.state === 'playing';
    this.barrierView.advance(frameDt);
    this.perks.render(frameDt, this.ctx, this.spellFx?.density);
    this.lightningView.advance(frameDt);
    const camera = this.ctx.camera;
    const powers = this.powers.all;
    const grab = this.grabBeam
      ? powers.find((power) => power instanceof GrabPower)
      : undefined;
    this.grabBeam?.advance(frameDt);
    if (!camera) {
      this.dressing?.render(frameDt, undefined);
      this.beamView.advance(frameDt);
      this.stunView.advance(frameDt);
      this.empView.advance(frameDt);
      this.legendaryView.advance(frameDt);
      this.beamView.render(this.weapon.beam);
      this.lightningView.render(powers);
      this.grabBeam?.render(grab?.beam ?? null, alpha);
      this.spellFx.render(powers, alpha, frameDt);
      return;
    }
    const playerState = this.player.getState();
    this.legs?.update(
      this.previous,
      playerState,
      alpha,
      frameDt,
      !cameraOverride && this.state === 'playing',
    );
    const pose = this.fpsCamera.update(
      frameDt,
      this.previous,
      playerState,
      alpha,
      this.heldItem.aim,
      adsFovScale(
        this.weapon.definition,
        this.ctx.tuning.camera.fov,
        this.ctx.tuning.player.aim.fovScale,
      ),
    );
    this.scopeVignette.update(
      this.heldItem.aim,
      this.weapon.definition.aimMagnification,
    );
    this.hud?.setAim(this.heldItem.aim);
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    let barrier = this.powers.barrier;
    for (const power of powers) {
      if (!(power instanceof BarrierPower)) continue;
      if (power.active) {
        barrier = power;
        break;
      }
      barrier ??= power;
    }
    if (this.squad.fieldBarrier?.active) barrier = this.squad.fieldBarrier;
    if (barrier && this.state === 'playing')
      this.barrierView.render(barrier, pose);
    else this.barrierView.root.visible = false;
    camera.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ');
    const execution = this.blade.executing ? this.blade.view().execution : null;
    if (execution?.style && !loadSettings().reduceMotion)
      executionCamera(camera, execution, this.ctx.tuning.melee);
    if (cameraOverride) {
      camera.position.copy(cameraOverride.position);
      camera.rotation.copy(cameraOverride.rotation);
    }
    this.hud?.setViewYaw(pose.yaw);
    if (this.minimap) {
      this.minimapAlpha = alpha;
      const from = this.previous.position,
        to = playerState.position;
      this.minimap.render(
        {
          x: from.x + (to.x - from.x) * alpha,
          y: to.y - playerState.height / 2,
          z: from.z + (to.z - from.z) * alpha,
          yaw: pose.yaw,
        },
        !cameraOverride && this.state === 'playing',
      );
    }
    if (Math.abs(camera.fov - pose.fov) > 1e-3) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    this.dressing?.render(frameDt, camera);
    const velocity = playerState.velocity;
    this.fppView.place(camera.matrixWorld, frameDt, {
      blade: this.blade.view(),
      held: this.heldView(),
      horizontalSpeed: Math.hypot(velocity.x, velocity.z),
      visible: !cameraOverride && this.state === 'playing',
      aim: this.heldItem.aim,
      holding: !!grab?.active,
    });
    this.beamView.advance(frameDt);
    this.stunView.advance(frameDt);
    this.empView.advance(frameDt);
    this.legendaryView.advance(frameDt);
    this.beamView.render(
      this.weapon.beam,
      this.fppView.beamOriginFor(camera),
      camera.position,
    );
    this.lightningView.render(powers, camera);
    this.grabBeam?.render(grab?.beam ?? null, alpha, camera);
    this.spellFx.render(powers, alpha, frameDt, camera);
  }

  // ----------------------------------------------------------------- śmierć i reset

  private onPlayerDied(): void {
    if (this.state === 'dead') return;
    this.state = 'dead';
    this.heldItem.cancelAim();
    this.player.setAim(0);
    // Aktywne moce (Skupienie, Bariera) kończą się ze śmiercią, nie dopiero przy „Jeszcze raz”.
    this.powers.reset();
    this.weapon.cool(0);
    this.deadS = 0;
    this.director.stop();
    if (this.attempt) void this.finishEndless(this.attempt);
    else this.finishArena('death');
    if (typeof document !== 'undefined') document.exitPointerLock?.();
  }

  private openEndlessIntermission(): void {
    this.state = 'intermission';
    this.heldItem.cancelAim();
    this.player.setAim(0);
    this.endlessScreens?.offer(
      this.offers,
      replayChoice(this.ctx.replayChoices, 'implant', (id) =>
        this.chooseEndlessImplant(id),
      ),
    );
    if (typeof document !== 'undefined') document.exitPointerLock?.();
  }

  private chooseEndlessImplant(id?: string): void {
    if (this.state !== 'intermission') return;
    if (id !== undefined) {
      if (!this.offers.some((offer) => offer.id === id)) return;
      this.implants!.add(id);
    }
    this.offers = [];
    this.state = 'playing';
    this.endlessScreens?.hide();
    this.ctx.resume?.();
  }

  private async finishEndless(attempt: EndlessAttempt): Promise<void> {
    if (attempt.settlement === 'saving' || attempt.settlement === 'saved')
      return;
    const score: EndlessEntry = {
      wave: attempt.wave,
      elapsedS: attempt.elapsedS,
      threatTier: threatTier(this.preparedWave, this.profile),
      date: new Date().toISOString(),
      seed: this.seed,
      build: {
        weapons: this.resolved.weapons.map((w) => w.id),
        powers: this.resolved.powers.map((p) => p.id),
        blade: this.blade.definition.id,
      },
      squad: [...this.squadPicks],
      mutators: this.activeMutators.map((m) => m.id),
    };
    const show = (): void => {
      if (this.disposed || this.attempt !== attempt) return;
      this.endlessScreens?.summary(
        score,
        attempt.settlement === 'saved'
          ? {
              status: 'saved',
              rewards: attempt.rewards,
              result: attempt.result,
            }
          : { status: attempt.settlement! },
        {
          retry: () => this.retry(),
          build:
            this.weekly && !this.canChooseBuild
              ? undefined
              : () =>
                  this.canChooseBuild ? this.openBuildSelect() : this.retry(),
          save: () => void this.finishEndless(attempt),
          leave: (hub) => {
            const params = new URLSearchParams(location.search);
            const target = new URLSearchParams(hub ? { scene: 'hub' } : {});
            if (params.get('debug') === '1') target.set('debug', '1');
            preserveLiteFx(params, target);
            location.assign(target.size ? `/?${target}` : '/');
          },
        },
      );
    };
    if (attempt.practice) {
      attempt.settlement = 'practice';
      show();
      return;
    }
    const roomsCleared = this.weekly
      ? 0
      : endlessRewardRooms(score.wave, this.profile);
    const loadoutId = this.loadout.id;
    const implants = this.implants!.ids();
    const allies = this.squad.snapshots();
    let updated: MetaState['allies'] | undefined;
    attempt.settlement = 'saving';
    show();
    try {
      const result = await this.endlessSave!.finish(
        score,
        !this.weekly && roomsCleared === 0 && !allies.length
          ? undefined
          : (saved) => {
              const meta = saved
                ? MetaManager.restore(saved.meta)
                : new MetaManager(createStarterMetaState());
              if (this.weekly) {
                if (!meta.claimWeekly(this.weekly.week, score.wave))
                  return null;
                attempt.rewards = { xp: 0, ...weeklyRules.reward };
              } else if (!roomsCleared) {
                if (!meta.applyAllyOutcome(allies, 'death', attempt.id))
                  return null;
              } else {
                const result = meta.applyRun(
                  {
                    outcome: 'death',
                    allies,
                    seed: attempt.id,
                    loadoutId,
                    elapsedS: score.elapsedS,
                    kills: 0,
                    roomsCleared,
                    bonusData: endlessWaveData(score.wave, this.profile),
                    elitesCleared: 0,
                    threatLevel: 0,
                    layerReached: score.wave,
                    implants,
                    damage: { melee: 0, power: 0, gun: 0, other: 0 },
                  },
                  attempt.id,
                );
                if (!result.applied) return null;
                attempt.rewards = result.rewards;
              }
              updated = meta.state.allies;
              const stamp = nextStamp(Date.now(), saved);
              return {
                saveVersion: SAVE_VERSION,
                createdAt: saved?.createdAt ?? stamp,
                updatedAt: stamp,
                meta: meta.serialize(),
              };
            },
        this.profileId,
      );
      attempt.result = result;
      if (updated) this.updateAllyProgress(updated);
      const best = result.board[0]!;
      this.best = { wave: best.wave, elapsedS: best.elapsedS };
      attempt.settlement = 'saved';
      this.saveBestiary();
      if (!this.disposed)
        this.buildSelect?.setBriefing(
          `${this.briefing} ${endlessRecordLabel(this.best)}`,
        );
    } catch {
      attempt.settlement = 'error';
    }
    show();
  }

  /** Pełny reset areny: wrogowie, pociski, gracz, energia, fale od 1. */
  /**
   * Nowy run od zera: wrogowie, pociski, odłamki, stan broni, ostrza i mocy, zdrowie i energia,
   * pozycja gracza. Fale i AI dostają świeże strumienie Rng — ten sam seed = ten sam przebieg.
   */
  reset(): void {
    this.startArenaRound();
    this.manager.despawnAll();
    this.squad.dismiss();
    this.drone.reset();
    if (this.attempt) {
      this.newEndlessAttempt();
      this.offers = [];
      this.endlessScreens?.hide();
      this.implants?.clear();
      this.hud?.clearImplants();
      this.mutator = null;
      this.secondMutator = undefined;
      this.god = false;
      this.playerStats.removeBySource('debug:god');
    }
    if (this.weekly) this.prepareEndlessWave(1);
    else this.applyMutator();
    this.createExecute();
    this.statuses.reset();
    this.singularities?.dispose();
    this.projectiles.dispose();
    this.projectileView.capturePrevious();
    this.debris.clear();
    this.statusVfx.clear();
    this.hitSparks.clear();
    this.applyBlade();
    this.createEquipment();
    this.spellFx.clear();
    void this.spellFx.load(this.powers.all);
    this.synergies.reset();
    this.refreshTags();
    this.buildSelect?.hide();
    this.hud?.setLoadout(this.loadout);
    this.explosionView.render(this.ctx.tuning.vfx.explosionDurationS);
    this.health.reset();
    this.damageLog?.reset();
    this.registerPlayer();
    this.perks.reset();
    this.energy.set(this.energy.max);
    this.player.stamina.set(this.player.stamina.max);
    this.player.teleport(this.spawnPosition());
    this.previous = this.player.getState();
    this.state = 'playing';
    this.kills = 0;
    this.director.start(1, this.ctx.rng.fork('waves'));
    this.announced = '';
    this.emitHealth();
    this.heldItem.reset(this.loadout.startHeld);
    this.joinSquad();
  }

  /** Drużyna wchodzi na arenę z graczem (start, „Jeszcze raz”, nowy build). */
  private joinSquad(): void {
    for (const id of this.squadPicks) this.squad.join(id);
  }

  private squadScale(): number {
    return squadCountScale(
      this.squadPicks.length,
      this.ctx.tuning.allies.enemyCountPerAlly,
    );
  }

  /** Plan fal z liczbą wrogów rosnącą z drużyną; odczyt przy starcie każdej fali. */
  private squadWaves(): WavesDefinition {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- getter planu fal czyta bieżący skład drużyny
    const self = this;
    return {
      ...waves,
      get waves() {
        const scale = self.squadScale();
        if (self.scaledWaves.scale !== scale)
          self.scaledWaves = {
            scale,
            def: scaleWavesForSquad(waves, scale),
          };
        return self.scaledWaves.def.waves;
      },
    };
  }

  private sanitizePicks(ids: readonly string[]): string[] {
    return sanitizeSquad(
      ids,
      this.completedMissions,
      this.ctx.tuning.allies.maxPicked,
      this.ctx.debug,
    );
  }

  private async loadSquadMeta(): Promise<void> {
    try {
      const save = await this.metaStore.loadMeta();
      this.droneSelection = save?.meta.unlocks.includes('drone:base')
        ? (save.meta.drone ?? { core: 'hunter' })
        : undefined;
      this.completedMissions = save?.meta.campaign.completed ?? [];
      this.allyProgress.replace(save?.meta.allies ?? {});
      // Tygodniowe wyzwanie z narzuconym ekwipunkiem jest równe dla wszystkich: bez talentów.
      if (!this.weekly || this.weekly.loadout === 'any')
        this.metaTalents = [...(save?.meta.talents ?? [])];
    } catch {
      // Scena debug bez IndexedDB działa na startowym poziomie drużyny.
    }
  }

  private updateAllyProgress(rows: MetaState['allies']): void {
    if (this.disposed) return;
    this.allyProgress.replace(rows);
    for (const id of this.squadPicks) this.squad.refreshProgress(id);
  }

  private startArenaRound(): void {
    if (this.infinite || this.peaceful) return;
    for (const retry of this.pendingRounds.values()) void retry();
    this.roundPractice = false;
    this.roundId = `arena:${this.ctx.rng.getState()}:${this.ctx.attemptStartedAt ?? Date.now()}:${++this.attemptNumber}`;
  }

  /** Dopisuje do meta spotkania i zabójstwa zebrane od ostatniego zapisu. */
  beforeLeave(): Promise<unknown> {
    this.saveBestiary();
    return this.bestiarySave;
  }

  private saveBestiary(): void {
    if (!this.bestiary || this.bestiary.empty) return;
    const tally = this.bestiary.drain();
    this.bestiarySave = updateMetaManager(this.metaStore, (meta) => {
      meta.addBestiary(tally);
      return true;
    }).catch((error: unknown) => {
      // Przyrosty wracają do licznika i pójdą z następnym zapisem.
      this.bestiary?.restore(addTally(tally, this.bestiary.tally));
      console.warn('Nie udało się zapisać bestiariusza.', error);
    });
  }

  private finishArena(outcome: 'victory' | 'death'): void {
    this.saveBestiary();
    if (!this.roundId || this.roundPractice || !this.squad.size) return;
    const id = this.roundId;
    const allies = this.squad
      .snapshots()
      .map(({ id, kills }) => ({ id, kills }));
    this.roundId = '';
    const save = async (): Promise<void> => {
      this.pendingRounds.delete(id);
      try {
        const manager = await updateMetaManager(this.metaStore, (meta) =>
          meta.applyAllyOutcome(allies, outcome, id),
        );
        this.updateAllyProgress(manager.state.allies);
      } catch (error) {
        this.pendingRounds.set(id, save);
        console.warn(
          'Nie udało się zapisać doświadczenia drużyny. Kolejna próba areny ponowi zapis.',
          error,
        );
      }
    };
    void save();
  }

  private allyNavigation(): AllyNavigation | null {
    this.allyNav ??= buildFloorNavigation(layout, this.ctx.tuning);
    return this.allyNav;
  }

  private get activeMutators(): ArenaMutator[] {
    return this.mutator
      ? [this.mutator, ...(this.secondMutator ? [this.secondMutator] : [])]
      : [];
  }

  private applyMutator(spawnModifiers: StatModifier[] = []): void {
    const mutator = this.mutator;
    if (!mutator && !this.infinite) return;
    const previousMax = this.health.max;
    const healthFraction = this.health.current / previousMax;
    for (const id of arenaMutators.keys()) {
      this.player.stats.removeBySource(`${MUTATOR_SOURCE}:${id}`);
      this.playerStats.removeBySource(`${MUTATOR_SOURCE}:${id}`);
    }
    const active = this.activeMutators;
    for (const definition of active)
      for (const effect of mutatorEffects(definition)) {
        const { stat, value } = effect;
        const modifier: StatModifier = {
          stat,
          value,
          type: stat === 'ammoCapacity' ? 'flat' : 'mult',
          source: `${MUTATOR_SOURCE}:${definition.id}`,
        };
        // Bez jawnego celu: moveSpeed dotyczy wrogów, grawitacja ruchu gracza.
        const target = 'target' in effect ? effect.target : undefined;
        if (target === 'enemies' || (!target && stat === 'moveSpeed'))
          spawnModifiers.push(modifier);
        else if (
          stat === 'gravityScale' ||
          stat === 'moveSpeed' ||
          stat === 'dashCooldown'
        )
          this.player.stats.add(modifier);
        else this.playerStats.add(modifier);
      }
    // Zmiana maksimum zachowuje procent zdrowia, więc nigdy nie zabija.
    if (this.health.max !== previousMax) {
      this.health.set(this.health.max * healthFraction);
      this.emitHealth();
    }
    this.synergies.setMutatorTriggers(
      active.flatMap(({ id, triggers }) =>
        (triggers ?? []).map((trigger) => ({ mutatorId: id, trigger })),
      ),
    );
    this.manager.setSpawnModifiers(spawnModifiers);
    this.world.gravity.y = this.player.gravity;
    this.ammoRemaining = active.some(
      ({ effect }) => effect.stat === 'ammoCapacity',
    )
      ? this.playerStats.get('ammoCapacity')
      : null;
    if (this.id === ARENA_MUTATORS_SCENE && mutator)
      this.buildSelect?.setBriefing(`${mutator.name}. ${mutator.description}`);
    this.updateMutatorHud();
  }

  /** Opis nowych warunków walki: tylko w przerwie przed falą, start walki go chowa. */
  private syncMutatorNotice(): void {
    if (this.state !== 'playing' || this.director.currentPhase !== 'break') {
      if (this.noticeShown) this.hud?.notice('');
      this.noticeShown = false;
      return;
    }
    const active = this.activeMutators;
    const key = active.map(({ id }) => id).join();
    if (key === this.announced) return;
    this.announced = key;
    this.noticeShown = key !== '';
    this.hud?.notice(
      active
        .map(({ name, description }) => `${name}: ${description}`)
        .join('\n'),
    );
  }

  private updateMutatorHud(): void {
    const labels = this.activeMutators.map((m) => m.name);

    this.hud?.setArenaMutator(labels.join(' · '), this.ammoRemaining);
  }

  /**
   * Wybór z ekranu buildu (gest użytkownika, F2-17): nowy run od fali 1 z tym ekwipunkiem
   * i przechwycenie myszy. Zwraca false dla nieznanego id (stan bez zmian).
   */
  chooseLoadout(
    id: string,
    bladeId?: string,
    squad?: readonly string[],
  ): boolean {
    const selected = loadoutDefinitions.get(id);
    if (
      !selected ||
      (this.weekly &&
        this.weekly.loadout !== 'any' &&
        (id !== this.weekly.loadout || bladeId !== undefined))
    )
      return false;
    if (bladeId !== undefined) this.bladeOverride = bladeId;
    if (squad !== undefined) this.squadPicks = this.sanitizePicks(squad);
    this.setLoadout(selected);
    this.reset();
    this.ctx.resume?.();
    return true;
  }

  private setLoadout(loadout: Loadout): void {
    this.loadout = loadout;
    this.resolved = resolveLoadout(loadout, []);
  }

  /** Ostrze runu: nadpisanie (ekran buildu, `?blade=`) albo ostrze ekwipunku; reset stanu ostrza. */
  private applyBlade(): void {
    const next = withBladeOverride(this.resolved.blade, this.bladeOverride);
    if (next !== this.blade.definition) {
      this.blade.setDefinition(next);
      void this.fppView.setBladeDefinition(next);
    } else this.blade.reset();
  }

  /** Powrót do ekranu wyboru (HUD po śmierci, komenda `build`): czysta arena, fale stoją. */
  private openBuildSelect(): void {
    this.reset();
    this.enterBuildSelect();
  }

  private enterBuildSelect(): void {
    this.director.stop();
    this.state = 'select';
    if (typeof document !== 'undefined') document.exitPointerLock?.();
    this.buildSelect?.show();
  }

  private lookAtDegrees(yaw: number, pitch: number): boolean {
    const state = this.player.getState();
    const settings = loadSettings();
    const scale =
      this.ctx.tuning.player.lookSensitivity * settings.mouseSensitivity;
    const yawRad =
      (((((yaw + 180) % 360) + 360) % 360) - 180) * (Math.PI / 180);
    const pitchLimit = this.ctx.tuning.player.maxPitchDeg;
    const pitchRad =
      (Math.max(-pitchLimit, Math.min(pitchLimit, pitch)) * Math.PI) / 180;
    const lookDelta = {
      x: (state.yaw - yawRad) / scale,
      y: (state.pitch - pitchRad) / (scale * (settings.invertY ? -1 : 1)),
    };
    if (
      ![yawRad, pitchRad, scale, lookDelta.x, lookDelta.y].every(
        Number.isFinite,
      )
    )
      return false;
    this.player.step(0, {
      held: new Set(),
      pressed: new Set(),
      released: new Set(),
      lookDelta,
    });
    this.previous = this.player.getState();
    return true;
  }

  private registerCommands(playerId: EntityId): void {
    const register = (
      name: string,
      help: string,
      run: (args: string[]) => string,
    ): void => {
      const off = this.ctx.commands?.register(name, help, (args) => {
        if (this.attempt && name !== 'endless' && name !== 'execute')
          this.attempt.practice = true;
        if (!this.infinite && name !== 'execute') this.roundPractice = true;
        return run(args);
      });
      if (off) this.off.push(off);
    };
    if (this.id === ARENA_MUTATORS_SCENE)
      register(
        'mutator',
        'mutator [id|seed] — sprawdź lub zmień mutator',
        (args) => {
          const [id] = args;
          if (id === undefined) return this.mutator!.name;
          const next =
            id === 'seed'
              ? rollArenaMutator(this.ctx.rng)
              : arenaMutators.get(id);
          if (!next || args.length !== 1)
            return `Użycie: mutator [${[...arenaMutators.keys(), 'seed'].join('|')}]`;
          this.mutator = next;
          if (this.state === 'select') this.openBuildSelect();
          else this.reset();
          return next.name;
        },
      );
    this.squad.registerCommands(register);
    this.drone.register(register);
    this.allyProgress.register(register, (id) =>
      this.squad.refreshProgress(id),
    );
    register('tp', 'tp <x> <z> [yawDeg] [pitchDeg]', (args) => {
      const [x, z, yaw = 0, pitch = 0] = args.map(Number);
      if (
        args.length < 2 ||
        args.length > 4 ||
        ![x, z, yaw, pitch].every(Number.isFinite) ||
        Math.abs(x!) > 1e4 ||
        Math.abs(z!) > 1e4 ||
        Math.abs(yaw) > 1e6 ||
        Math.abs(pitch) > 1e6 ||
        !this.lookAtDegrees(yaw, pitch)
      )
        return 'Uzycie: tp <x> <z> [yawDeg] [pitchDeg]';
      this.player.teleport({
        ...this.player.getState().position,
        x: x!,
        z: z!,
      });
      this.previous = this.player.getState();
      return `Gracz: ${x}, ${z}`;
    });
    register('look', 'look <yawDeg> [pitchDeg]', (args) => {
      const [yaw, pitch = 0] = args.map(Number);
      if (
        args.length < 1 ||
        args.length > 2 ||
        ![yaw, pitch].every(Number.isFinite) ||
        Math.abs(yaw!) > 1e6 ||
        Math.abs(pitch) > 1e6 ||
        !this.lookAtDegrees(yaw!, pitch)
      )
        return 'Uzycie: look <yawDeg> [pitchDeg]';
      return `Kamera: ${yaw}, ${pitch}`;
    });
    register(
      'death demo',
      'death demo <1..5> — podgląd raportu po śmierci dla każdej rady',
      (args) => {
        const report =
          args.length === 1 ? demoDeathReport(Number(args[0])) : null;
        if (!report || !this.hud) return 'Użycie: death demo <1..5>';
        this.hud.showDeath(report);
        return `Raport: ${report.advice.rule}`;
      },
    );
    register('execute', 'execute ready — gotowi do wykończenia', (args) =>
      args.length === 1 && args[0] === 'ready'
        ? JSON.stringify(this.execute.readyIds())
        : 'Użycie: execute ready',
    );
    register('weaken', 'weaken <procent> — HP żywych wrogów', (args) => {
      const percent = Number(args[0]);
      if (
        args.length !== 1 ||
        !Number.isFinite(percent) ||
        percent <= 0 ||
        percent > 100
      )
        return 'Użycie: weaken <procent>, 0 < procent <= 100';
      this.manager.forEach((enemy) => {
        const health = this.damage.health(enemy.id);
        if (!health || health.dead) return;
        health.set((health.max * percent) / 100);
        this.ctx.bus.emit('health_changed', {
          id: enemy.id,
          current: health.current,
          max: health.max,
        });
      });
      return `HP wrogów: ${percent}%`;
    });
    register(
      'hold',
      'hold blade|gun — przedmiot w ręku natychmiast',
      (args) => {
        const kind = args[0];
        if (args.length !== 1 || (kind !== 'blade' && kind !== 'gun'))
          return 'Użycie: hold blade|gun';
        this.heldItem.reset(kind);
        return `W ręku: ${kind}`;
      },
    );
    register('loadout', 'loadout <id> — reset areny z ekwipunkiem', (args) => {
      const selected = loadoutDefinitions.get(args[0] ?? '');
      if (args.length !== 1 || !selected)
        return `Dostępne ekwipunki: ${[...loadoutDefinitions.keys()].join(', ')}`;
      if (this.weekly && !this.canChooseBuild)
        return 'Narzucony ekwipunek tygodnia.';
      this.setLoadout(selected);
      this.reset();
      return `Ekwipunek: ${selected.name}`;
    });
    register(
      'status',
      `status <id> [s] — na wszystkich wrogów: ${[...statusDefinitions.keys()].join(', ')}`,
      (args) => {
        const status = args[0] ?? '';
        const seconds = args[1] === undefined ? 3 : Number(args[1]);
        if (!statusDefinitions.has(status) || !(seconds > 0))
          return 'Podaj znany status i dodatni czas w sekundach.';
        const ids = this.enemyIds();
        for (const target of ids)
          this.statuses.apply(
            target,
            { id: status, durationS: seconds },
            playerId,
          );
        return `Nałożono ${status} (${seconds} s) na wrogów: ${ids.length}`;
      },
    );
    if (this.canChooseBuild)
      register('build', 'build — ekran wyboru buildu (reset areny)', () => {
        this.openBuildSelect();
        return 'Wybierz build.';
      });
    register(
      'spawn',
      `spawn <id> [n] — ${availableEnemyIds().join(', ')}`,
      (args) => {
        const kind = enemyAlias(args[0] ?? '');
        const n = args[1] === undefined ? 1 : Number(args[1]);
        if (
          !enemyRegistry.has(kind) ||
          !Number.isSafeInteger(n) ||
          n < 1 ||
          n > 50
        )
          return 'Podaj znany archetyp i liczbę 1–50.';
        const { position, yaw } = this.player.getState();
        let made = 0;
        for (let i = 0; i < n; i++) {
          const offset = (i - (n - 1) / 2) * 1.5;
          const id = this.spawnEnemy(kind, {
            x: position.x - Math.sin(yaw) * 8 + Math.cos(yaw) * offset,
            y: 0,
            z: position.z - Math.cos(yaw) * 8 - Math.sin(yaw) * offset,
          });
          if (id !== null) made++;
        }
        return `Utworzono: ${made}`;
      },
    );
    const hitAll = (amount: number): string => {
      this.manager.forEach((e) =>
        this.damage.deal(e.id, { source: playerId, amount, tags: ['#debug'] }),
      );
      return 'Obrażenia zadane.';
    };
    register('hit', 'hit <dmg> — wszystkim wrogom', (args) => {
      const amount = Number(args[0]);
      return Number.isFinite(amount) && amount >= 0
        ? hitAll(amount)
        : 'Podaj obrażenia.';
    });
    register('kill all', 'kill all', () => hitAll(Number.MAX_VALUE));
    register('freeze', 'freeze — zatrzymuje / wznawia AI wrogów', () => {
      this.manager.frozen = !this.manager.frozen;
      return this.manager.frozen ? 'AI zatrzymane' : 'AI aktywne';
    });
    const jumpToWave = (args: string[]): string => {
      const n = Number(args[0]);
      if (!Number.isSafeInteger(n) || n < 1 || n > this.director.totalWaves)
        return this.attempt
          ? 'Podaj dodatni numer fali.'
          : `Podaj falę 1–${this.director.totalWaves}.`;
      if (this.attempt) {
        if (this.state !== 'playing')
          return 'Uruchom próbę przed skokiem do fali.';
        this.manager.despawnAll();
        this.offers = [];
      }
      this.director.goto(n);
      return `Fala ${n}.`;
    };
    register('wave', 'wave <n> — skok do fali', jumpToWave);
    if (this.attempt) {
      register('endless', 'endless — stan Nieskończonej strefy', () =>
        JSON.stringify(this.query('endless')),
      );
      register(
        'endless wave',
        'endless wave <n> — skok do fali strefy',
        jumpToWave,
      );
    }
    register('god', 'god — nieśmiertelność gracza', () => {
      this.god = !this.god;
      this.playerStats.removeBySource('debug:god');
      if (this.god)
        this.playerStats.add({
          stat: 'damageTaken',
          type: 'mult',
          value: 0,
          source: 'debug:god',
        });
      return `Nieśmiertelność: ${this.god ? 'włączona' : 'wyłączona'}`;
    });
  }

  /** Stan początkowy dla HUD (zdrowie i ciepło emitują zdarzenia dopiero przy zmianie). */
  private emitHealth(): void {
    this.ctx.bus.emit('health_changed', {
      id: this.player.id,
      current: this.health.current,
      max: this.health.max,
    });
    this.emitWeapon();
  }

  heldView(): HeldItemView {
    return this.heldItem.view();
  }

  photo(): PhotoHost | null {
    const camera = this.ctx?.camera;
    if (this.state !== 'playing' || !camera || !this.previous) return null;
    return createPhotoHost(this.world, camera, this.ctx.tuning);
  }

  query(name: string): unknown {
    if (name === 'replayChecksum') {
      let count = 0,
        enemyHp = 0;
      this.manager.forEach((enemy) => {
        if (enemy.current.state === 'dead') return;
        count++;
        enemyHp += this.damage.health(enemy.id)?.current ?? 0;
      });
      return hashSeed(
        JSON.stringify([
          this.player.getState().position,
          this.health.current,
          count,
          enemyHp,
          this.ctx.rng.getState(),
          this.director.wave,
        ]),
      );
    }
    if (name === 'weekly') return this.weekly;
    if (name === 'horizon') return this.atmosphere?.horizon();
    if (name === 'executable') return this.execute.readyIds();
    switch (name) {
      case 'endless':
        return (
          this.attempt && {
            wave: this.director.wave,
            score: {
              wave: this.attempt.wave,
              elapsedS: this.attempt.elapsedS,
            },
            best: this.best && { ...this.best },
            mutators: this.activeMutators.map((m) => m.id),
            implants: this.implants!.ids(),
            offers: this.offers.map(({ id }) => id),
            practice: this.attempt.practice,
            settlement: this.attempt.settlement,
          }
        );
      case 'mutator':
        return (
          this.mutator && {
            ...this.mutator,
            gravity: this.world.gravity.y,
            lightScale: this.playerStats.get('arenaLightScale'),
            ammo: this.ammoRemaining,
          }
        );
      case 'wave':
        return this.director.wave;
      case 'phase':
        return this.director.currentPhase;
      case 'enemies':
        return this.aliveEnemies();
      case 'enemyDirector':
        return this.manager.director?.snapshot() ?? null;
      case 'enemyMoves': {
        const moves: {
          id: number;
          kind: string;
          phase: string;
          t: number;
          x?: number;
          z?: number;
        }[] = [];
        this.manager.forEach((enemy) => {
          const move = enemy.current.move;
          if (move && enemy.current.state !== 'dead')
            moves.push({
              id: enemy.id,
              kind: move.kind,
              phase: move.phase,
              t: move.t,
              x: enemy.current.position.x,
              z: enemy.current.position.z,
            });
        });
        // B-Z14: celowanie strzelców z ładunkiem (zapowiedź rzutu/rakiety) jako `kind: 'aim'`.
        this.manager.forEach((enemy) => {
          const d = enemy.definition;
          if (
            enemy.current.state === 'aim' &&
            (d.grenade || d.mortar || d.rocket || d.mines)
          )
            moves.push({
              id: enemy.id,
              kind: 'aim',
              phase: d.id,
              t: enemy.current.stateTimeS,
            });
        });
        // B-Z14: ładunki wrogów (granat, moździerz, rakieta, mina) z fazą i czasem w fazie.
        for (const item of this.manager.ordnance.items)
          moves.push({
            id: item.id,
            kind: item.kind,
            phase: item.phase,
            t: item.ageS,
            x: item.position.x,
            z: item.position.z,
          });
        // B-Z15: wsparcie (tarcza, aura, przyzwanie, stawianie wieżyczki, dron-tarcza).
        moves.push(...supportMoves((cb) => this.manager.forEach(cb)));
        // B-Z17: ukrycie (Cień, kopie Iluzjonisty); teleport Mignięcia idzie jako zwykły `move`.
        moves.push(...cloakMoves((cb) => this.manager.forEach(cb)));
        // B-Z18: maszyny (wiązka wieżyczki, salwa i chłodnice Mecha, kule roju po EMP).
        moves.push(...machineMoves((cb) => this.manager.forEach(cb)));
        // B-Z19: stożek ognia Miotacza i sieć Łapacza; hak, unik, właz i fala idą jako zwykły `move`.
        moves.push(...reachMoves((cb) => this.manager.forEach(cb)));
        // B-Z20: bariera, laser, strefa bez mocy i zbiornik; rzut Kolosa i wybuch Pochłaniacza idą jako `move`.
        moves.push(...zoneMoves((cb) => this.manager.forEach(cb)));
        return moves;
      }
      case 'playerLook': {
        const { yaw, pitch } = this.player.getState();
        return {
          yawDeg: (yaw * 180) / Math.PI,
          pitchDeg: (pitch * 180) / Math.PI,
        };
      }
      case 'playerPos':
        return { ...this.player.getState().position };
      case 'playerHp':
        return this.health.current;
      case 'energy':
        return this.energy.current;
      case 'stamina':
        return this.player.stamina.current;
      case 'extraJumps':
        return this.player.stats.get('extraJumps');
      case 'heat':
        return this.weapon.heat.current;
      case 'loadout':
        return this.loadout.id;
      case 'blade':
        return this.blade.definition.id;
      case 'heldItem':
        return this.heldView();
      case 'weapon':
        return this.weapon.definition.id;
      case 'weaponHeat':
        return Object.fromEntries(
          this.weapons.map((weapon) => [
            weapon.definition.id,
            weapon.heat.current,
          ]),
        );
      case 'powerSlots':
        return this.loadout.powers.slice();
      case 'powerCooldowns':
        return this.loadout.powers.map(
          (_, slot) => this.powers.get(slot)!.cooldownRemaining,
        );
      case 'beam':
        return this.weapon.beam;
      case 'dead':
        return this.state === 'dead';
      case 'state':
        return this.state;
      case 'synergies':
        return this.synergies.active();
      case 'buildSelect':
        return this.buildSelect?.visible ?? false;
      case 'kills':
        return this.kills;
      case 'allies':
        return this.squad.snapshots();
      case 'allyBarrier':
        return this.squad.fieldBarrier?.active ?? false;
      case 'allyMarked':
        return this.enemyIds().filter((id) => this.statuses.has(id, 'marked'));
      case 'allyProgress':
        return this.allyProgress.query();
      case 'allyKills':
        return this.squad.kills;
      case 'squadOrder':
        return this.squad.order;
      case 'squadPicks':
        return this.squadPicks.slice();
      case 'spawnLog':
        return this.director.spawnLog.map((e) => ({ ...e }));
      case 'paused':
        return this.ctx.loop.paused;
      case 'debris':
        return this.debris.activeCount;
      case 'bodies':
        return this.world.bodies.len();
      case 'props':
        return {
          alive: this.props?.aliveCount ?? 0,
          bodies: this.props?.bodyCount ?? 0,
          awake: this.props?.awakeCount ?? 0,
        };
      default:
        return undefined;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.saveBestiary();
    this.bestiary?.dispose();
    for (const off of this.off.splice(0)) off();
    this.hud?.dispose();
    this.damageLog?.dispose();
    this.minimap?.dispose();
    this.inventory?.dispose();
    this.buildSelect?.dispose();
    this.endlessScreens?.dispose();
    this.synergies?.dispose();
    this.perks?.dispose();
    this.powers?.reset();
    this.beamView?.dispose();
    this.stunView?.dispose();
    this.empView?.dispose();
    this.legendaryView?.dispose();
    this.lightningView?.dispose();
    this.spellFx?.dispose();
    this.grabBeam?.dispose();
    this.explosionView?.dispose();
    this.shatter?.dispose();
    this.propView?.dispose();
    this.props?.dispose();
    this.worldDebris?.dispose();
    this.debrisView?.dispose();
    this.statusVfx?.dispose();
    this.statusView?.dispose();
    this.hitSparks?.dispose();
    this.hitSparksView?.dispose();
    this.ordnanceView?.dispose();
    for (const view of this.views.values()) view.dispose();
    this.views.clear();
    this.director?.dispose();
    this.presenter?.dispose();
    this.squad?.dispose();
    this.drone?.active?.dispose();
    this.droneView?.dispose();
    this.manager?.dispose();
    this.statuses?.dispose();
    this.blade?.dispose();
    this.execute?.dispose();
    this.heldItem?.dispose();
    this.energy?.dispose();
    this.fppView?.dispose();
    this.flyingBlade?.dispose();
    this.barrierView?.dispose();
    this.projectileView?.dispose();
    this.projectiles?.dispose();
    this.legs?.dispose();
    this.fpsCamera?.dispose();
    this.scopeVignette?.dispose();
    this.player?.dispose();
    this.world?.free();
    for (const g of this.geometries) g.dispose();
    this.geometries.clear();
    this.dressing?.dispose();
    this.root.removeFromParent();
    this.root.clear();
    this.atmosphere?.dispose();
  }
}
