import type { PhotoHost } from '../core/photo';
import { createPhotoHost } from '../physics/photoHost';
import { executionCamera } from '../render/fppBlade';
import { GearSystem } from '../progression/gear';
import { separateSeams } from '../world/blockSeams';
import { addBulletBlockers, bodyOnlyBlocks } from '../world/bulletBlockers';
import { MovingPieces, movingObstacles } from '../world/movingPieces';
import {
  addBlockVisual,
  blockCollider,
  blockQuaternion,
  ceilingGroup,
  MODEL_FILES,
  placeBlockModel,
} from './staticBlocks';
export { placeBlockModel } from './staticBlocks';
import { CivilianPopulation } from '../civilians/population';
import { BloodPoolView } from '../render/bloodPoolView';
import { CivilianView } from '../render/civilianView';
import { AquariumView } from '../render/aquariumView';
import { FaunaView } from '../render/faunaView';
import { InmateView } from '../render/inmateView';
import { BroadcastView } from '../render/broadcastView';
import { rayAabbDistance } from '../world/hubStations';
import { padAimTargets } from './padAimTargets';
import { buriedInWorld, StrandedWatch } from '../enemies/stranded';
import { Conquest } from '../world/conquest';
import { conquestMode, assaultMode, heistMode } from '../world/modes';
import { Heist, type HeistEnemy } from '../world/heist';
import { Assault } from '../world/assault';
import { AssaultView } from '../ui/assaultUi';
import { HeistView } from '../ui/heistUi';
import {
  assaultForArena,
  heistForArena,
  modeForArena,
} from '../world/modeSchema';
import { ArenaNavigation } from '../world/arenaNavigation';
import { AllySquad } from '../allies/squad';
import type { SquadHost } from '../allies/squad';
import { DroneCompanion } from '../allies/drone/allyDrone';
import { AllyDroneView } from '../render/allyDroneView';
import { SceneAllyProgress } from '../allies/sceneProgress';
import type { MetaState } from '../core/metaTypes';
import type { Ally, AllyNavigation, AllySnapshot } from '../allies/ally';
import {
  levelAllySchema,
  type LevelAlly,
  type LevelGateLook,
} from '../world/levelSchema';
import {
  buildFloorNavigation,
  SquadPresenter,
  withoutAction,
} from '../allies/squadPresenter';
import {
  squadHealthModifiers,
  squadOf,
  type SquadMemberState,
} from '../allies/roster';
import { allyDefinitions } from '../allies/allySchema';
import { ConquestView } from '../ui/conquestUi';
import { MissionObjectives } from '../world/missionObjectives';
import { missionDefinitions } from '../world/missions';
import { MissionView } from '../render/missionView';
import { MissionHud } from '../ui/missionUi';
import { loadWaves, scaledMaxAlive } from '../world/waves';
import type {
  MissionDefinition,
  MissionObjective,
} from '../world/missionSchema';
import {
  outOfView,
  pickHiddenSpawn,
  selectWaveSpawn,
  spawnOcclusion,
} from '../world/arenaSpawns';
import { worldEnvelope } from '../render/horizon';
import { weatherDefinitions } from '../render/weatherSchema';
import { SceneAtmosphere } from '../render/sceneAtmosphere';
import { HazardSystem } from '../world/hazards';
import { PropPhysicsSystem } from '../world/propPhysics';
import type { PropKind } from '../world/propPhysics';
import { PropRenderer, propTemplatesFromModel } from '../render/propRenderer';
import type { DecorDef } from '../world/dressingSchema';
import { ScatterProps, isScatterModel } from '../world/scatterProps';
import { ScatterRenderer } from '../render/scatterRenderer';
import { getLiteFx } from '../render/fxMode';
import type { HazardTarget } from '../world/hazards';
import { Footing } from '../world/footing';
import { ElevatorCabin, type ElevatorButton } from '../world/elevatorCabin';
import { ElevatorPassengers } from '../world/elevatorPassengers';
import { DoorView } from '../render/doorView';
import { emissionOf } from '../render/bloom';
import { LevelGateView } from '../render/levelGateView';
import { ElevatorView } from '../render/elevatorView';
import { MechanismView } from '../render/mechanismView';
import { MechanismSystem } from '../world/mechanisms';
import { mechanismObstacles } from '../world/mechanismSchema';
import type { MovingPlatform } from '../physics/platformMotion';
import { MetroSystem } from '../world/metro';
import { MetroView } from '../render/metroView';
import { isElevatorPortalDecor } from '../world/elevatorSchema';
import { HazardView } from '../render/hazardView';
import { GrabPuzzle } from '../world/grabPuzzle';
import { GrabPhysics } from '../physics/grabPhysics';
import { GrabPower } from '../combat/powers/grab';
import { GrabRenderer } from '../render/grabRenderer';
import { GrabPuzzleView } from '../render/grabPuzzleView';
import { PuzzleHud } from '../ui/puzzleHud';
import { puzzleText } from '../ui/puzzleText';
import { CityDressing } from '../render/city/dressing';
import { bindModelVoice } from '../render/city/modelVoice';
import { cloneCityModel, loadDecor } from '../render/cityModels';
import {
  batchInstancedTemplate,
  batchStaticGeometry,
  freezeStatic,
  mergeModelPanes,
  partitionByTriangles,
} from '../render/staticBatch';
import { poolStaticMeshes } from '../render/staticPool';
import { wallTrim } from '../world/wallTrim';
import { FppViewModel } from '../render/fppViewModel';
import {
  queryBladeArc,
  queryBladeSegment,
  queryBladeSpin,
} from '../combat/melee/bladeQueries';
import { FlyingBlade } from '../render/flyingBlade';
import {
  BoxGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  Material,
} from 'three';
import type { BufferGeometry, Object3D, Scene as ThreeScene } from 'three';
import type { Collider, World } from '@dimforge/rapier3d-compat';
import { z } from 'zod';
import { sceneCores } from '../progression/coreEquipment';
import type { GameContext } from '../core/context';
import { hashSeed, type Rng } from '../core/rng';
import { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import type { Vec3 } from '../core/math';
import { loadSettings } from '../core/save';
import { Stats, type StatModifier } from '../core/stats';
import { applyBoons } from '../world/runEventSchema';
import {
  DamageSystem,
  Health,
  Hurtboxes,
  struckHurtbox,
} from '../combat/damage';
import type { HitShape } from '../combat/melee/bladeSchema';
import { PlasmaBlade } from '../combat/melee/plasmaBlade';
import { ExecuteSystem, type ExecuteEnemy } from '../combat/melee/execute';
import { HeldItem } from '../combat/heldItem';
import type { HeldItemView } from '../combat/heldItem';
import { traits } from '../enemies/traits/traitSchema';
import { PlayerEnergy } from '../combat/powers/energy';
import { PowerSlots } from '../combat/powers/slots';
import { Weapon } from '../combat/weapons/weapon';
import {
  weaponCategoryOf,
  type WeaponDefinition,
  weaponDefinitions,
  weaponModelOf,
} from '../combat/weapons/weaponSchema';
import {
  WEAPON_KEY_ACTIONS,
  weaponKeyTarget,
} from '../combat/weapons/weaponSlots';
import { ProjectileSystem } from '../combat/weapons/projectiles';
import playerData from '../data/scenes/roomPlayer.json';
import type { RunState, MapNode } from '../core/runTypes';
import type { GrabPuzzleDefinition, RoomDefinition } from '../world/roomSchema';
import type { WavesDefinition, WaveDirectorDeps } from '../world/waves';
import {
  implantDefinitions,
  ImplantSystem,
  type ImplantDefinition,
} from '../progression/implants';
import { cloneRoomModel } from './roomModels';
import { statusDefinitions, StatusSystem } from '../combat/status';
import { Boss } from '../enemies/boss';
import { EnemyManager, type SpawnOptions } from '../enemies/manager';
import { buildCoverMap } from '../enemies/cover/coverMap';
import type { StealthSpawn } from '../enemies/perception';
import { prepareEnemyViews, referencedEnemies } from '../enemies/prepareViews';
import { createEnemyView } from '../enemies/views';
import { enemyWarmUp } from '../enemies/enemyWarmUp';
import { renderWarmUpActive } from '../render/renderWarmUp';
import { WarmShow } from '../render/warmShow';
import { releaseTextureMemory } from '../render/surfaceTextures';
import { enemyLevel } from '../enemies/enemyLevel';
import type { EnemyViewLike } from '../enemies/views';
import {
  availableEnemyIds,
  enemyDefinitions,
  enemyRegistry,
} from '../enemies/registry';
import type { Enemy, EnemyDependencies } from '../enemies/types';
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
import type { PlayerState, PlayerWind } from '../player/playerController';
import { BeamRenderer } from '../render/beamRenderer';
import { EmpWaveRenderer } from '../render/empWaveRenderer';
import { LegendaryFxRenderer } from '../render/legendaryFxRenderer';
import { SingularitySystem } from '../combat/weapons/singularity';
import { StunArcRenderer } from '../render/stunArcRenderer';
import { BossArenaFx } from '../render/bossArenaFx';
import { SimulationVoid } from '../render/simulationVoid';
import { RiserField } from '../world/risers';
import { BarrierRenderer } from '../render/barrierRenderer';
import { LightningRenderer } from '../render/lightningRenderer';
import { TraitView } from '../enemies/traits/traitView';
import { OrdnanceView } from '../vfx/ordnanceView';
import { BarrierPower } from '../combat/powers/barrier';
import { SUMMON_KINDS } from '../combat/powers/registry';
import { SpellFx } from '../render/spells/spellFx';
import { createPowerWorld } from '../physics/powerWorld';
import type { PowerWorld } from '../combat/powers/powerWorld';
import { ExplosionRenderer } from '../render/explosionRenderer';
import { startWeaponIndex, type Loadout } from '../progression/loadout';
import { resolveLoadout } from '../progression/patches';
import { modulePatches } from '../progression/moduleSchema';
import type { ResolvedLoadout } from '../progression/patches';
import type { DefinitionPatch } from '../core/metaTypes';
import { SynergySystem } from '../progression/synergies';
import { talentIndex } from '../progression/talentSchema';
import { TalentSystem } from '../progression/talents';
import { ScenePerks } from './scenePerks';
import { createStyleLights } from '../render/lights';
import { getMaterial } from '../render/materials';
import { ProjectileRenderer } from '../render/projectileRenderer';
import { Hud } from '../ui/hud';
import { DamageLog } from '../combat/damage/damageLog';
import type { HudLoadout } from '../ui/hud';
import { Minimap, type AddMark } from '../ui/minimap';
import { addSummonMarks, addUnitMarks, openGoals } from '../ui/minimapMarks';
import { DebrisSystem } from '../vfx/debris';
import { DebrisRenderer } from '../vfx/debrisRenderer';
import { EnemyShatter } from '../vfx/enemyShatter';
import { WorldDebris } from '../vfx/worldDebris';
import { enemyBody } from '../vfx/enemyBody';
import { HitSparks } from '../vfx/hitSparks';
import { HitSparksRenderer, StatusVfxRenderer } from '../vfx/fxRenderer';
import { StatusVfx } from '../vfx/statusVfx';
import { WaveDirector } from '../world/waves';
import { threatDirector, threatModifiers } from '../world/threat';
import type { Scene } from './index';

const playerDefaults = z
  .object({
    ...staminaStatsSchema.shape,
    damage: z.number().default(1),
    attackSpeed: z.number().default(1),
    maxHealth: z.number().positive(),
    maxEnergy: z.number().positive(),
    energyRegen: z.number().nonnegative(),
    heatCapacity: z.number().positive(),
    coolingRate: z.number().nonnegative(),
  })
  .parse(playerData);

export type RoomCombatState = Pick<
  RunState,
  | 'hp'
  | 'energy'
  | 'loadout'
  | 'echoCharge'
  | 'perkCounters'
  | 'talents'
  | 'gear'
  | 'powerLevels'
  | 'threatLevel'
  | 'credits'
  | 'implants'
  | 'boons'
  | 'modeId'
  | 'missionId'
  | 'objectives'
  | 'objectiveProgress'
>;

export interface RoomSceneOptions {
  allyProgress?: MetaState['allies'];
  savedAllies?: readonly SquadMemberState[];
  /** Definicje wrogów zastępujące dane z plików (rewanże). */
  enemyDefinitions?: EnemyDependencies['definitions'];
  /** Host Chóru tworzy nieruchomy tłum z układu i steruje atakami zsynchronizowanych jednostek. */
  chorus?: Pick<EnemyDependencies, 'attackGate' | 'onAttackStart'>;
  node?: MapNode;
  staticCellSize?: number;
  /** Budżet trójkątów grupy statyki (jak `tuning.arena.batchTriangleBudget`); bez niego stała siatka `staticCellSize`. */
  staticTriangleBudget?: number;
  linearMission?: {
    definition: MissionDefinition;
    order: readonly string[];
    bonusState?: (id: string) => string | undefined;
    objectives: Record<string, 'pending' | 'active' | 'done'>;
  };
  reinforce?: (wave: string, key: string) => void;
  missionSignal?: (trigger: string) => void;
  /** Host sam rozpoczyna kolejne ćwiczenia; standardowy pokój nadal startuje fale. */
  manualEncounter?: boolean;
  hideCredits?: boolean;
  loadModels?: boolean;
  /** Wrogowie spoza fal pokoju (spotkania misji), których modele ma objąć rozgrzewka. */
  expectedEnemies?: readonly string[];
  /** Ekran śmierci ma przycisk „Jeszcze raz” (sceny testowe zagadki; w runie śmierć kończy bieg). */
  retry?: boolean;
  implantDefinitions?: ReadonlyMap<string, ImplantDefinition>;
  /** Łatki definicji ekwipunku (ADR 0007 pkt 5), np. z talentów; domyślnie brak. */
  patches?: readonly DefinitionPatch[];
  /**
   * Sojusznicy sceny (docs/systems/allies.md). Bez tego pola RoomScene bierze `allies`
   * z układu (poziom liniowy przekazany jako layout).
   */
  allies?: readonly LevelAlly[];
}

/** Tag obrażeń, którymi cisza po zwycięstwie rozpada pozostałych wrogów pokoju. */
const VICTORY_HOLD_TAG = '#victory_hold';

/** Wzorce wymuszane komendą `boss pattern`. */
const BOSS_PATTERNS = [
  'summon',
  'shield',
  'swarm',
  'malfunction',
  'fan',
  'slam',
  'swipe',
  'charge',
  'leap',
  'wave',
  'sweep',
  'push',
  'combo',
  'dash',
  'blink',
  'rain',
  'spin',
  'throw',
  'split',
  'swap',
] as const;

/** Jeden pokój runu: osobny świat i skład walki zgodny z Areną. */
export class RoomScene implements Scene {
  readonly id: string = 'room';
  protected ctx!: GameContext;
  protected rapier!: Awaited<ReturnType<typeof initPhysics>>;
  protected world!: World;
  protected entities!: EntityRegistry;
  protected damage!: DamageSystem;
  private statuses!: StatusSystem;
  protected readonly hurtboxes = new Hurtboxes();
  private projectiles!: ProjectileSystem;
  private projectileView!: ProjectileRenderer;
  protected manager!: EnemyManager;
  private director!: WaveDirector;
  /** Tryb bossa (layout.bossEnemy): bez fal, pokój kończy śmierć bossa. */
  private boss: Boss | null = null;
  /** Oprawa walki z bossem (kosmetyka); tylko w pokoju bossa. */
  private bossFx?: BossArenaFx;
  protected player!: PlayerController;
  private footing!: Footing;
  private legs?: FppLegs;
  private previous!: PlayerState;
  private fpsCamera!: FpsCamera;
  private scopeVignette!: ScopeVignette;
  private energy!: PlayerEnergy;
  private perks!: ScenePerks;
  private blade!: PlasmaBlade;
  private execute!: ExecuteSystem;
  private executeTarget: EntityId | null = null;
  private heldItem!: HeldItem;
  private readonly flyingBlade = new FlyingBlade();
  protected powers!: PowerSlots;
  private loadout: Loadout;
  private resolved: ResolvedLoadout;
  private readonly initialTalentIds: string[];
  private talentSystem!: TalentSystem;
  private gearSystem!: GearSystem;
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
  private waitingForBlast = false;
  private traitView?: TraitView;
  private ordnanceView?: OrdnanceView;
  private explosionView!: ExplosionRenderer;
  private readonly playerStats = new Stats(playerDefaults);
  private readonly health = new Health(() => this.playerStats.get('maxHealth'));
  private fppView!: FppViewModel;
  private readonly views = new Map<EntityId, EnemyViewLike>();
  private readonly seenEnemyIds = new Set<EntityId>();
  protected readonly root = new Group();
  private readonly lights = createStyleLights();
  private atmosphere?: SceneAtmosphere;
  private dressing?: CityDressing;
  private moving?: MovingPieces;
  private movingTargets: () => readonly HazardTarget[] = () => [];
  private simulationVoid?: SimulationVoid;
  private risers?: RiserField;
  private simulationBossHp = NaN;
  private readonly geometries = new Set<BufferGeometry>();
  private readonly off: (() => void)[] = [];
  private readonly tmpEuler = new Euler(0, 0, 0, 'YXZ');
  private readonly tmpQuat = new Quaternion();
  private state: 'playing' | 'dead' = 'playing';
  private elapsedS = 0;
  private cleared = false;
  protected disposed = false;
  private initDone = false;
  private readonly node: MapNode;
  private readonly implantDefs: ReadonlyMap<string, ImplantDefinition>;
  private readonly initialImplantIds: string[];
  private implantSystem!: ImplantSystem;
  private readonly loadModels: boolean;
  private readonly levelGates = new Map<
    string,
    { mesh: Mesh; collider: Collider; size: Vec3; open: boolean }
  >();
  private readonly levelGateViews = new Map<string, LevelGateView>();
  private readonly doors = new Map<
    string,
    { role: 'entry' | 'exit'; view: DoorView; collider: Collider }
  >();
  private god = false;
  /** Cisza po zwycięstwie nad bossem (RunScene): gracz nietykalny, bez pocisków i statusów. */
  private victoryHold = false;
  private passiveEncounter = false;
  private readonly manualEncounter: boolean;
  private kills = 0;
  /** Sparowane ciosy wręcz gracza (zapytanie debug `meleeParries`, e2e). */
  private meleeParries = 0;
  private hud?: Hud;
  private damageLog?: DamageLog;
  private minimap?: Minimap;
  private minimapAlpha = 1;
  private debris!: DebrisSystem;
  private debrisView!: DebrisRenderer;
  private shatter!: EnemyShatter;
  private worldDebris!: WorldDebris;
  private statusVfx!: StatusVfx;
  private statusView!: StatusVfxRenderer;
  private hitSparks!: HitSparks;
  private hitSparksView!: HitSparksRenderer;
  private synergies!: SynergySystem;
  private readonly missionSignal: ((trigger: string) => void) | undefined;
  private mission?: MissionObjectives;
  private conquest?: Conquest;
  private assault?: Assault;
  private heist?: Heist;
  private heistView?: HeistView;
  private assaultView?: AssaultView;
  protected navigation?: ArenaNavigation;
  protected readonly cabins = new Map<string, ElevatorCabin>();
  private readonly elevatorViews: ElevatorView[] = [];
  private metro?: MetroSystem;
  private metroView?: MetroView;
  private platformFloors?: MovingPlatform[];
  private renderAlpha = 1;
  private mechanisms?: MechanismSystem;
  private mechanismView?: MechanismView;
  private focusedMechanism: { id: string; prompt: string } | null = null;
  private mechanismKeyDown = false;
  private passengers?: ElevatorPassengers;
  private focusedButton?: ElevatorButton;
  private staticWorld?: Group;
  private readonly staticInstances: InstancedMesh[] = [];
  private conquestView?: ConquestView;
  private missionView?: MissionView;
  private missionHud?: MissionHud;
  private readonly reinforcements: WaveDirector[] = [];
  private hazards!: HazardSystem;
  private props?: PropPhysicsSystem;
  private propView?: PropRenderer;
  private scatter?: ScatterProps;
  private pendingScatter: DecorDef[] = [];
  private scatterView?: ScatterRenderer;
  private hazardView!: HazardView;
  private puzzle?: GrabPuzzle;
  private puzzleGrab?: GrabPhysics;
  private puzzleView?: GrabPuzzleView;
  private grabBeam?: GrabRenderer;
  private puzzleHud?: PuzzleHud;
  protected squad!: AllySquad;
  private readonly allyProgress: SceneAllyProgress;
  private civilians?: CivilianPopulation;
  private readonly civilianViews = new Map<EntityId, CivilianView>();
  private bloodView?: BloodPoolView;
  private aquariumView?: AquariumView;
  private broadcastView?: BroadcastView;
  private broadcastHacked = false;
  private terminalFocused = false;
  private terminalKeyDown = false;
  private aquariumTimeS = 0;
  private faunaView?: FaunaView;
  private faunaTimeS = 0;
  private faunaReviewTimeS?: number;
  private aquariumReviewTimeS?: number;
  private inmateView?: InmateView;
  private inmateTimeS = 0;
  private inmateReviewTimeS?: number;
  private presenter?: SquadPresenter;
  private drone!: DroneCompanion;
  private droneView?: AllyDroneView;
  /** Siatka dla sojuszników w pokojach bez nawigacji trybu; null, gdy nie da się jej zbudować. */
  private allyNav: AllyNavigation | null | undefined;
  /** Sojusznicy czekający na `joinAfter`. */
  private pendingAllies: LevelAlly[] = [];

  constructor(
    private readonly layout: RoomDefinition,
    private readonly run: RoomCombatState | RunState,
    private readonly waves: WavesDefinition,
    private readonly options: RoomSceneOptions = {},
  ) {
    this.allyProgress = new SceneAllyProgress(options.allyProgress);
    this.missionSignal = options.missionSignal;
    this.manualEncounter = options.manualEncounter ?? false;
    const node =
      options.node ??
      ('map' in run
        ? run.map.layers.flat().find((node) => node.id === run.currentNodeId)
        : undefined);
    if (!node)
      throw new Error('RoomScene wymaga bieżącego węzła w mapie runu.');
    this.node = { ...node, next: [...node.next] };
    // Łatki: moduły (po slotach), opcje sceny.
    this.initialTalentIds = [...new Set(run.talents)];
    this.resolved = resolveLoadout(
      run.loadout,
      [...modulePatches(run.loadout), ...(options.patches ?? [])],
      run.powerLevels,
    );
    this.loadout = run.loadout;
    this.loadModels = options.loadModels ?? true;
    this.implantDefs = options.implantDefinitions ?? implantDefinitions;
    this.initialImplantIds = [...new Set(run.implants)];
    for (const id of this.initialImplantIds) {
      if (!this.implantDefs.has(id))
        throw new Error(`Nieznany implant pokoju: ${id}`);
    }
  }

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    sceneCores(ctx).load(this.resolved.loadout.cores, this.run.echoCharge ?? 0);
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
    const envelope = worldEnvelope(this.layout.blocks, this.layout.playerSpawn);
    this.atmosphere = new SceneAtmosphere(
      three,
      this.layout.theme,
      weatherDefinitions.get(this.layout.weather ?? '')?.lighting
        ?.panoramaKind === 'forest'
        ? `${'seed' in this.run ? this.run.seed : 'level'}:${this.layout.id}`
        : this.layout.id,
      this.layout.playerSpawn.y,
      envelope.bounds,
      envelope,
      ctx.camera,
      this.layout.arena?.water,
      weatherDefinitions.get(this.layout.weather ?? '')?.lighting
        ?.panoramaEnabled === false,
      this.layout.panoramaDropM,
    );
    // Pętla runu rysuje także za ekranem ładowania: niescalone części modeli nie mają trafiać na kartę.
    this.root.visible = false;
    three.add(this.root);
    this.root.add(this.lights);
    if (this.layout.broadcast) {
      this.broadcastView = new BroadcastView(this.layout.broadcast);
      this.root.add(this.broadcastView.root);
    }
    if (this.loadModels && this.layout.aquariums?.length)
      this.aquariumView = new AquariumView(this.root, this.layout.aquariums);
    if (this.loadModels && this.layout.fauna?.length)
      this.faunaView = new FaunaView(this.root, this.layout.fauna);
    if (this.loadModels && this.layout.inmates?.length) {
      this.inmateView = new InmateView(
        this.root,
        this.layout.inmates,
        `${'seed' in this.run ? this.run.seed : 'level'}:${this.layout.id}`,
      );
      await this.inmateView.load();
      const t = ctx.tuning.civilians;
      const heard = (point: Vec3 | undefined, rangeM: number) => {
        if (point) this.inmateView?.alarm(point, rangeM, t.proneCalmS);
      };
      const shot = (owner: EntityId) =>
        heard(
          this.enemy(owner)?.current.position ??
            this.player?.getState().position,
          t.hearShotM * t.hearMuffle,
        );
      this.off.push(
        ctx.bus.on('weapon_fired', ({ owner }) => shot(owner)),
        ctx.bus.on('projectile_spawned', ({ owner, team }) => {
          if (team !== 'player') shot(owner);
        }),
        ctx.bus.on('explosion', ({ point }) =>
          heard(point, t.hearExplosionM * t.hearMuffle),
        ),
      );
    }
    if (this.layout.arena?.exclusive || this.layout.arena?.spawnRing) {
      this.staticWorld = new Group();
      this.staticWorld.name = 'static-world';
      this.root.add(this.staticWorld);
    }
    this.props = new PropPhysicsSystem({
      world: this.world,
      bus: ctx.bus,
      damage: this.damage,
      entities: this.entities,
      hurtboxes: this.hurtboxes,
      tuning: ctx.tuning,
      doors: this.layout.doors.map((door) => door.position),
      deferActivation: true,
    });
    const bodyOnly = bodyOnlyBlocks(
      this.layout.blocks,
      this.layout.decor?.filter(
        (def) => !isElevatorPortalDecor(def, this.layout.elevators),
      ),
    );
    await this.buildLayout(bodyOnly);
    if (this.disposed) return;
    const decor = new Group();
    decor.name = 'static-decor';
    (this.staticWorld ?? this.root).add(decor);
    const scatterDecor = this.pickScatterDecor();
    await loadDecor(
      decor,
      (this.layout.decor ?? []).filter(
        (def) =>
          !scatterDecor.includes(def) &&
          !isElevatorPortalDecor(def, this.layout.elevators),
      ),
      this.loadModels,
    );
    addBulletBlockers(
      this.world,
      this.layout.decor?.filter(
        (def) =>
          !scatterDecor.includes(def) &&
          !isElevatorPortalDecor(def, this.layout.elevators),
      ),
      ctx.tuning.physics.bulletBlockerMinThicknessM,
      this.layout.setPieces,
      this.layout.signs,
      bodyOnly,
    );
    const { beatRangeM } = ctx.tuning.movingPieces;
    this.moving = new MovingPieces(
      this.world,
      this.layout.setPieces,
      ctx.tuning.movingPieces,
      (cue, point) => {
        const p = this.player.getState().position;
        if (
          Math.hypot(p.x - point.x, p.y - point.y, p.z - point.z) < beatRangeM
        )
          ctx.bus.emit('mechanism_cue', { id: 'line', cue, point });
      },
    );
    this.pendingScatter = scatterDecor;
    if (this.disposed) return;
    if (this.staticWorld) {
      batchStaticGeometry(this.staticWorld, this.geometries, {
        cellSize: this.layout.arena!.batchCellM,
        triangleBudget: ctx.tuning.arena.batchTriangleBudget,
      });
      freezeStatic(this.staticWorld);
      poolStaticMeshes([this.staticWorld], this.geometries);
    } else {
      mergeModelPanes(decor, this.geometries);
      batchStaticGeometry(decor, this.geometries, {
        cellSize: this.options.staticCellSize,
        triangleBudget: this.options.staticTriangleBudget,
      });
      // Długa ulica: ciemne rekwizyty w rozmytym odbiciu tylko zasłaniałyby neony, a to robią już ściany.
      if (this.options.linearMission)
        decor.traverse((object) => {
          if (
            object instanceof Mesh &&
            object.material instanceof Material &&
            !emissionOf(object.material)
          )
            object.userData.noMirror = true;
        });
    }
    this.dressing = new CityDressing(
      this.root,
      this.layout,
      this.atmosphere.theme,
      this.layout.playerSpawn.y,
      this.layout.weather
        ? `${'seed' in this.run ? this.run.seed : 'level'}:${this.layout.id}`
        : this.layout.id,
      ctx.audio,
    );
    this.dressing.lineTime = (line) =>
      this.moving!.time(line, this.renderAlpha);

    if (this.layout.simulation) {
      const entry = this.layout.doors.find((door) => door.role === 'entry');
      this.simulationVoid = new SimulationVoid({
        ...this.layout.simulation,
        ...(this.layout.simulation.columns
          ? { columns: this.layout.simulation.columns }
          : {}),
        ...(this.layout.simulation.risers
          ? { riserCount: this.layout.simulation.risers.count }
          : {}),
        floorY: this.layout.playerSpawn.y,
        ...(entry ? { portal: entry.position } : {}),
      });
      this.root.add(this.simulationVoid.root);
    }

    this.atmosphere.sync(0);
    if (this.layout.elevators?.length) {
      this.navigation = new ArenaNavigation(
        this.navigationLayout(),
        ctx.tuning,
      );
      for (const def of this.layout.elevators) {
        const cabin = new ElevatorCabin(
          def,
          ctx.tuning.elevator,
          this.world,
          ctx.bus,
        );
        this.cabins.set(def.id, cabin);
        this.elevatorViews.push(
          new ElevatorView(cabin, this.root, this.layout.decor),
        );
      }
      this.platformFloors = [...this.cabins.values()];
      this.passengers = new ElevatorPassengers(this.cabins, this.navigation);
      this.off.push(
        ctx.bus.on('entity_despawned', ({ id }) => this.passengers?.remove(id)),
      );
      if (this.loadModels)
        await Promise.all(this.elevatorViews.map((view) => view.loadModel()));
      if (this.disposed) return;
    }
    const playerId = this.entities.create('player', 'player');
    let mechanismTargets: () => readonly HazardTarget[] = () => [];
    if (this.layout.mechanisms?.length) {
      this.mechanisms = new MechanismSystem({
        world: this.world,
        bus: ctx.bus,
        damage: this.damage,
        entities: this.entities,
        hurtboxes: this.hurtboxes,
        playerId,
        mechanisms: this.layout.mechanisms,
        tuning: ctx.tuning.mechanisms,
        gravity: ctx.tuning.physics.gravity,
        targets: () => mechanismTargets(),
        push: (id, feet) => this.pushFromMechanism(id, feet),
        detonate: (id) => this.hazards.detonate(id),
        supply: ({ heal, energy }) => {
          if (heal) {
            this.health.heal(ctx.tuning.mechanisms.supplyHeal);
            this.emitHealth();
          }
          if (energy) this.energy.add(ctx.tuning.mechanisms.supplyEnergy);
        },
      });
      const platforms = this.mechanisms.platforms();
      if (platforms.length)
        this.platformFloors = [...(this.platformFloors ?? []), ...platforms];
      this.mechanismView = new MechanismView(
        this.mechanisms,
        this.layout.mechanisms,
        this.layout.lights,
      );
      this.root.add(this.mechanismView.root);
      await this.mechanismView.load(this.loadModels);
      if (this.disposed) return;
    }
    this.player = new PlayerController(
      playerId,
      this.world,
      ctx,
      this.spawnPosition(),
      loadSettings(),
      playerDefaults,
      this.platformFloors,
    );
    this.footing = new Footing(this.layout, ctx.tuning);
    ctx.audio?.setFloors(this.layout.blocks);
    ctx.bus.emit('room_music', {
      music: this.layout.music ?? null,
      next: this.layout.type === 'boss' ? 'boss' : 'combat',
    });
    this.applyImplants();
    this.gearSystem = new GearSystem({
      stats: [this.playerStats, this.player.stats],
    });
    this.gearSystem.set(this.run.gear ?? []);
    this.applyTalents();
    this.health.set(this.run.hp);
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
    await this.buildScatter(this.pendingScatter);
    if (this.disposed) return;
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
      floorY: this.layout.playerSpawn.y,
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

    const cover = buildCoverMap(
      this.layout.blocks,
      ctx.tuning.enemies.cover.map,
    );
    this.manager = new EnemyManager(
      ctx,
      {
        projectiles: this.projectiles,
        world: this.world,
        entities: this.entities,
        damage: this.damage,
        hurtboxes: this.hurtboxes,
        statuses: this.statuses,
        platformFloors: this.platformFloors,
        transitWaypoint: this.passengers
          ? (id) => this.passengers?.waypoints.get(id)
          : undefined,
        stepClimbing:
          !!this.passengers ||
          !!(
            this.layout.arena &&
            (this.layout.arena.exclusive ||
              this.layout.arena.spawnRing ||
              this.layout.blocks.some((b) => b.walkable))
          ),
        los: (from, to) => {
          const x = to.x - from.x,
            y = to.y - from.y,
            z = to.z - from.z;
          const length = Math.hypot(x, y, z);
          return (
            !length ||
            this.castWall(
              from,
              { x: x / length, y: y / length, z: z / length },
              length,
            ) === null
          );
        },
        getTarget: () =>
          this.passiveEncounter
            ? null
            : this.health.dead
              ? null
              : { id: playerId, ...this.player.getState() },
        ...this.options.chorus,
        definitions: this.options.enemyDefinitions,
        // Każdy wróg wybiera cel z drużyny gracza; bez sojuszników to nadal gracz.
        getTargetFor: (enemy) => {
          if (this.passiveEncounter) return null;
          const player = this.health.dead
            ? null
            : { id: playerId, ...this.player.getState() };
          return this.enemyTarget(enemy, player);
        },
      },
      {
        ...(this.layout.director
          ? {
              director: threatDirector(
                this.layout.director,
                this.run.threatLevel,
              ),
            }
          : {}),
        run: this.run,
        hunt: true,
        drainEnergy: (n) =>
          this.energy.set(Math.max(0, this.energy.current - n)),
        reinforce: (enemy, point) => this.spawnEnemy(enemy, point),
        spawnPoints: this.layout.spawnPoints.map((p) => ({
          x: p.x,
          y: p.y ?? 0,
          z: p.z,
        })),
        ...(cover.points.length ? { cover } : {}),
      },
    );
    this.player.setAimTargets(() => padAimTargets(this.manager));
    this.applySpawnModifiers();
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
      aim: () => this.aim(),
      energy: () => this.energy,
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
      hostiles: (includeUnalerted) => {
        const list: {
          id: EntityId;
          position: Vec3;
          centerM: number;
          elite: boolean;
        }[] = [];
        if (this.passiveEncounter || this.victoryHold) return list;
        this.manager.forEach((enemy) => {
          if (
            !enemy.removed &&
            enemy.current.state !== 'dead' &&
            (includeUnalerted ||
              !enemy.perception ||
              enemy.perception.state === 'alerted')
          )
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
    this.drone = new DroneCompanion(squadHost, this.loadout.drone);
    if (!this.options.chorus && this.layout.civilians?.length)
      this.civilians = new CivilianPopulation(
        {
          ctx,
          rapier: this.rapier,
          world: this.world,
          entities: this.entities,
          damage: this.damage,
          hurtboxes: this.hurtboxes,
          playerId,
          navigation: () => this.allyNavigation(),
          positionOf: (id) => this.enemy(id)?.current.position ?? null,
        },
        this.layout,
      );
    this.presenter = new SquadPresenter(
      this.squad,
      this.root,
      ctx.tuning,
      ctx.bus,
      this.loadModels,
    );

    const hazardTargets: HazardTarget[] = [];
    const hazardTargetPool: HazardTarget[] = [];
    const addHazardTarget = (
      id: EntityId,
      position: Vec3,
      radius: number,
      halfHeight: number,
      centerY = 0,
    ): void => {
      const index = hazardTargets.length;
      const target = (hazardTargetPool[index] ??= {
        id,
        position: { x: 0, y: 0, z: 0 },
        radius,
        halfHeight,
      });
      target.id = id;
      target.position.x = position.x;
      target.position.y = position.y + centerY;
      target.position.z = position.z;
      target.radius = radius;
      target.halfHeight = halfHeight;
      hazardTargets.push(target);
    };
    const collectHazardEnemy = (enemy: Enemy): void => {
      if (enemy.removed || enemy.current.state === 'dead') return;
      const body = enemy.definition.body;
      addHazardTarget(
        enemy.id,
        enemy.current.position,
        body?.radius ??
          enemy.definition.drone?.radiusM ??
          ctx.tuning.player.capsuleRadius,
        body ? Math.max(0, body.height / 2 - body.radius) : 0,
        body?.centerY ?? 0,
      );
    };
    if (this.layout.puzzle) this.initPuzzle(this.layout.puzzle);
    const collectHazardTargets = (): readonly HazardTarget[] => {
      const state = this.player.getState();
      const radius = ctx.tuning.player.capsuleRadius;
      hazardTargets.length = 0;
      // Cisza po zwycięstwie: hazardy nie mają kogo ranić (ani gracza, ani wrogów).
      if (this.victoryHold) return hazardTargets;
      if (!this.health.dead)
        addHazardTarget(
          playerId,
          state.position,
          radius,
          Math.max(0, state.height / 2 - radius),
        );
      this.manager.forEach(collectHazardEnemy);
      for (const target of this.props?.targets() ?? [])
        hazardTargets.push(target);
      return hazardTargets;
    };
    mechanismTargets = collectHazardTargets;
    this.movingTargets = collectHazardTargets;
    if (this.layout.metro) {
      this.metro = new MetroSystem(this.layout.metro, {
        world: this.world,
        bus: ctx.bus,
        damage: this.damage,
        tuning: ctx.tuning.metro,
        playerId,
        targets: collectHazardTargets,
        movePlayer: (feet) => {
          if (!this.health.dead)
            this.player.teleport({
              ...feet,
              y:
                feet.y +
                ctx.tuning.player.capsuleHeight / 2 +
                ctx.tuning.player.controllerOffset,
            });
        },
      });
      this.metroView = new MetroView(this.root, this.metro);
      if (this.loadModels) await this.metroView.load();
      if (this.disposed) return;
      const shake = ({ point }: { point: Vec3 }) => {
        const p = this.player.getState().position;
        const t = ctx.tuning.metro;
        if (Math.hypot(p.y - point.y, p.z - point.z) < t.shakeRangeM)
          ctx.bus.emit('camera_shake', {
            intensity: t.shakeIntensity,
            durationS: t.shakeS,
            dir: null,
          });
      };
      this.off.push(
        ctx.bus.on('metroApproaching', shake),
        ctx.bus.on('metroDeparted', shake),
      );
    }
    if (this.layout.simulation?.risers)
      this.risers = new RiserField(
        this.world,
        this.layout.simulation.risers,
        ctx.rng.fork('risers'),
        this.layout.playerSpawn.y,
        this.layout.simulation.hexRadiusM,
      );
    this.hazards = new HazardSystem({
      bus: ctx.bus,
      damage: this.damage,
      entities: this.entities,
      hurtboxes: this.hurtboxes,
      world: this.world,
      playerId,
      hazards: this.layout.hazards ?? [],
      tuning: ctx.tuning.hazards,
      laserBlocked: (id) => this.puzzle?.blocksLaser(id) ?? false,
      disabled: (id) => this.mechanisms?.hazardDisabled(id) ?? false,
      targets: collectHazardTargets,
    });
    this.hazardView = new HazardView(this.layout.hazards ?? []);
    this.root.add(this.hazardView.root);

    if (typeof document !== 'undefined')
      this.hud = new Hud(ctx.bus, {
        sectorId: 'sectorId' in this.run ? this.run.sectorId : undefined,
        playerId,
        damageLog: this.damageLog,
        threats: () => {
          const sources: Enemy[] = [];
          this.manager.forEach((enemy) => sources.push(enemy));
          return sources;
        },
        threatOrigin: () => this.player.getState().position,
        loadout: this.hudLoadout(),
        affords: (cost) => this.perks?.spells.affords(cost) ?? true,
        totalWaves: this.waves.waves.length,
        ...(this.options.linearMission
          ? { deathScreen: false, showWaves: false, respawnReport: true }
          : {
              ...(this.puzzle ? { showWaves: false } : {}),
              ...(this.puzzle && this.options.retry
                ? { onRetry: () => this.retryPuzzle() }
                : {}),
              run: {
                credits: this.run.credits,
                implants: this.run.implants,
                hideCredits: this.options.hideCredits,
              },
            }),
      });
    if (typeof document !== 'undefined')
      this.minimap = new Minimap(
        {
          layout: this.layout,
          marks: (add) => this.minimapMarks(add),
          gates: () => this.closedLevelGates(),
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
    this.energy.set(this.run.energy);
    this.root.add(this.flyingBlade.root);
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
      this.resolved.blade,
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
      keepsBody: (id) =>
        this.enemy(id)?.definition.boss?.deathStyle === 'collapse',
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
      skinOf: (id) => this.run.loadout.skins?.[id],
      modulesOf: (id) => this.run.loadout.modules?.[id] ?? [],
      bladeDefinition: this.blade.definition,
      modelOf: (id) =>
        this.resolved.weapons.find((weapon) => weapon.id === id)?.model ??
        weaponModelOf(id),
      tuning: ctx.tuning,
    });
    if (this.loadModels && renderWarmUpActive())
      this.root.add(
        await enemyWarmUp([
          ...this.waves.waves.flatMap((w) => w.groups.map((g) => g.enemy)),
          ...(this.layout.bossEnemy ? [this.layout.bossEnemy] : []),
          ...(this.options.expectedEnemies ?? []),
        ]),
      );
    await Promise.all([
      this.fppView.load(this.loadModels),
      this.spellFx.load(this.powers.all),
    ]);
    if (this.powers.barrier) this.barrierView.prepare();
    this.lightningView.prepare(this.powers.all);
    if (this.loadModels) {
      await prepareEnemyViews(
        referencedEnemies(
          this.waves.waves,
          this.layout,
          this.node,
          this.options.linearMission?.definition ??
            missionDefinitions.get(this.run.missionId ?? ''),
        ),
        () => this.disposed,
      );
    }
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
    this.refreshSynergyInputs();

    if (this.layout.arena && !this.navigation)
      this.navigation = new ArenaNavigation(this.navigationLayout());
    this.director = new WaveDirector(
      this.waves,
      {
        spawn: (enemy, position, traits) =>
          this.spawnEnemy(enemy, position, undefined, { traits }),
        playerPosition: () => this.player.getState().position,
        selectSpawn: this.selectWavePoint,
      },
      ctx.bus,
      ctx.rng.fork('waves'),
    );
    if (this.dressing?.voiced)
      this.off.push(
        ...bindModelVoice(ctx.bus, playerId, (topic) =>
          this.dressing?.say(topic),
        ),
      );
    this.off.push(
      ctx.bus.on('trait_reinforcement', ({ id }) =>
        this.director.trackReinforcement(id),
      ),
      ctx.bus.on('wave_cleared', ({ wave }) => {
        // Po fali wracają sojusznicy, którzy nie doczekali podniesienia.
        this.squad.restore();
        if (wave === this.director.totalWaves) {
          this.waitingForBlast = this.manager.traits.hasBlast();
          if (!this.waitingForBlast) this.completeRoom();
        }
      }),
      ctx.bus.on('player_died', ({ id }) => {
        if (id === playerId) this.onPlayerDied();
      }),
      ctx.bus.on('melee_parried', ({ defender }) => {
        if (defender === playerId) this.meleeParries++;
      }),
      ctx.bus.on('enemy_killed', ({ id, killer }) => {
        if (killer === playerId) this.kills++;
        if (this.enemy(id)) this.conquest?.killed();
        const carrier = this.enemy(id);
        if (carrier) this.heist?.killed(id, carrier.current.position);
        if (this.boss && id === this.boss.id) {
          if (this.mission) {
            this.missionSignal?.('boss:defeated');
            for (const objective of this.mission.mission.objectives)
              if (objective.kind === 'killBoss')
                this.mission.done(objective.id);
            this.dissolveRemainingEnemies();
          }
          this.completeRoom();
        }
      }),
      ctx.bus.on('boss_phase', ({ id, phase }) => {
        if (this.boss?.id === id && (phase === 2 || phase === 3))
          this.missionSignal?.(`boss:phase:${phase}`);
        if (this.boss?.id === id) {
          const p = this.boss.current.position;
          this.simulationVoid?.setPhase(phase - 1, p.x, p.z);
        }
      }),
      ctx.bus.on('boss_spawned', ({ id }) => {
        const p = this.enemy(id)?.current.position;
        if (p) this.simulationVoid?.setPhase(0, p.x, p.z);
      }),
      ctx.bus.on('enemy_telegraph', ({ id, kind, durationS }) => {
        if (!this.simulationVoid || this.boss?.id !== id) return;
        const p = this.boss.current.position;
        this.simulationVoid.setCharge(1);
        this.simulationVoid.ripple(p.x, p.z, 0.5);
        if (kind === 'slam') this.simulationVoid.ripple(p.x, p.z, 2, durationS);
      }),
      ctx.bus.on('health_changed', ({ id, current }) => {
        if (!this.simulationVoid || this.boss?.id !== id) return;
        if (current < this.simulationBossHp)
          this.simulationVoid.addGlitch(0.12);
        this.simulationBossHp = current;
      }),
      ctx.bus.on('enemy_killed', ({ id }) => {
        if (!this.simulationVoid || this.boss?.id !== id) return;
        const p = this.boss.current.position;
        this.simulationVoid.derez(p.x, p.z);
      }),
    );
    if (this.run.modeId === 'conquest') {
      this.conquest = new Conquest(
        modeForArena(conquestMode, this.layout),
        ctx.bus,
      );
      if (typeof document !== 'undefined') {
        this.conquestView = new ConquestView(this.conquest, ctx.bus);
        this.root.add(this.conquestView.root);
      }
    }
    if (this.run.modeId === 'assault') {
      this.assault = new Assault(assaultForArena(assaultMode, this.layout), {
        fuseArmed: (point) =>
          ctx.bus.emit('mission_cue', { kind: 'fuse', point }),
        signal: () => {},
        explode: (objective) => this.explodeMission(objective, playerId),
      });
      if (typeof document !== 'undefined') {
        this.assaultView = new AssaultView(this.assault);
        this.root.add(this.assaultView.root);
      }
    }
    if (this.run.modeId === 'heist') {
      this.heist = new Heist(heistForArena(heistMode, this.layout));
      if (typeof document !== 'undefined') {
        this.heistView = new HeistView(this.heist);
        this.root.add(this.heistView.root);
      }
    }
    const mission =
      this.options.linearMission?.definition ??
      missionDefinitions.get(this.run.missionId ?? '');
    if (mission) {
      this.mission = new MissionObjectives(
        mission,
        this.options.linearMission?.order ?? this.node.fixed?.objectives ?? [],
        this.options.linearMission
          ? { objectives: this.options.linearMission.objectives }
          : this.run,
        {
          fuseArmed: (point) =>
            ctx.bus.emit('mission_cue', { kind: 'fuse', point }),
          signal: (trigger) => {
            this.missionSignal?.(trigger);
            const done = /^objective:(.+):done$/.exec(trigger);
            if (done) {
              this.squad.bark('objective');
              this.allyDependencyDone('objective', done[1]!);
            }
          },
          explode: (objective) => this.explodeMission(objective, playerId),
          reinforce: (wave, key) => this.reinforceMission(wave, key),
        },
        ctx.tuning.mission.zoneRadiusM,
        ctx.tuning.mission.pickupRadiusM,
        this.options.linearMission?.order,
      );
      this.missionView = new MissionView(
        this.mission,
        ctx.tuning.mission.zoneRadiusM,
      );
      this.root.add(this.missionView.root);
      if (typeof document !== 'undefined')
        this.missionHud = new MissionHud(
          this.mission,
          Boolean(this.options.linearMission),
          this.options.linearMission?.definition.bonuses,
          this.options.linearMission?.bonusState,
        );
      this.missionSignal?.(`enterNode:${this.node.layer}`);
      const guards = this.options.linearMission
        ? []
        : (mission.fixedNodes.find((node) => node.layer === this.node.layer)
            ?.guards ?? []);
      for (const guard of guards) {
        const objective = mission.objectives.find(
          (o) => o.id === guard.nearObjective,
        );
        const origin =
          guard.position ??
          (objective ? this.mission.position(objective) : null);
        if (!origin) continue;
        for (let i = 0; i < guard.count; i++) {
          const angle = Math.PI / 2 + (i * Math.PI * 2) / guard.count;
          this.spawnEnemy(
            guard.enemy,
            {
              x: origin.x + Math.cos(angle) * guard.radiusM,
              y: origin.y,
              z: origin.z + Math.sin(angle) * guard.radiusM,
            },
            undefined,
            guard.mounted ? { mounted: true } : undefined,
          );
        }
      }
    }
    this.registerCommands(playerId);
    const allies =
      this.options.allies ??
      z
        .array(levelAllySchema)
        .optional()
        .parse((this.layout as { allies?: unknown }).allies) ??
      [];
    for (const ally of allies) {
      const after = ally.joinAfter;
      if (
        !after ||
        (after.kind === 'objective' &&
          this.options.linearMission?.objectives[after.id] === 'done')
      )
        this.addAlly(ally.id, ally.spawn);
      else this.pendingAllies.push(ally);
    }
    // Siatka chodzenia sojuszników powstaje za ekranem ładowania, nie przy ich pierwszym kroku.
    if (allies.length || squadOf(this.run).length || this.drone.active)
      this.allyNavigation();
    this.emitHealth();
    this.perks.restoreCounters(this.run.perkCounters);
    this.heldItem.reset(this.loadout.startHeld);
    this.world.step();
    // Drużyna z kryjówki wchodzi z graczem do każdego pokoju, ze zdrowiem z zapisu runu.
    for (const member of squadOf(this.run))
      if (allyDefinitions.has(member.id))
        this.squad.join(member.id, member.hp, member);
    ctx.bus.emit('room_entered', {
      nodeId: this.node.id,
      roomId: this.layout.id,
      type: this.node.type,
      layer: this.node.layer,
    });
    if (this.layout.bossEnemy) {
      this.bossFx = new BossArenaFx(ctx.bus, {
        enemy: (id) => this.enemy(id),
        floorY: this.layout.playerSpawn.y,
        tuning: ctx.tuning,
        burstSparks: (point, count, color) =>
          this.hitSparks.burst(point, null, color, count),
      });
      this.root.add(this.bossFx.root);
      this.spawnBoss(this.layout.bossEnemy);
    } else if (!this.conquest && !this.assault && !this.heist && !this.puzzle)
      this.director.start();
    if (this.manualEncounter) this.director.stop();
    if (this.health.dead) this.onPlayerDied();
    this.render(1, 0);
    for (const fx of [
      this.hazardView?.root,
      this.bossFx?.root,
      this.perks.fxRoot,
      this.lightningView.root,
      this.debrisView.root,
      this.bloodView?.mesh,
    ])
      if (fx) new WarmShow().show(fx);
    this.root.visible = true;
    this.initDone = true;
  }

  // ----------------------------------------------------------------- budowa

  private initPuzzle(definition: GrabPuzzleDefinition): void {
    this.puzzleGrab = new GrabPhysics(this.world, this.entities, () => []);
    this.puzzle = new GrabPuzzle(definition, {
      world: this.world,
      entities: this.entities,
      grab: this.puzzleGrab,
      hazards: this.layout.hazards ?? [],
      tuning: this.ctx.tuning.puzzle,
    });
    this.player.enableDynamicPush(this.ctx.tuning.puzzle.pushMassKg);
    this.puzzleView = new GrabPuzzleView(definition);
    this.root.add(this.puzzleView.root);
    const withGrab = this.resolved.powers.some(
      (power) => power.kind === 'grab',
    );
    if (typeof document !== 'undefined')
      this.puzzleHud = new PuzzleHud(
        definition.kind,
        withGrab,
        this.puzzleSkippable(),
      );
  }

  /** Pominięcie zagadki jest wyłączone w węzłach z celami misji (nie zablokuje pokoju). */
  private puzzleSkippable(): boolean {
    return !this.node.fixed?.objectives.length && !this.run.modeId;
  }

  /** Ponowna próba zagadki (śmierć, komenda reset). */
  private retryPuzzle(): void {
    if (!this.puzzle) return;
    this.prepareEncounter({
      invulnerable: this.god,
      passive: false,
      position: this.spawnPosition(),
    });
  }

  reset(): void {
    this.retryPuzzle();
  }

  /** Listwy, gzymsy i słupki ścian (`wallTrim`): tylko obraz, scalane z blokami pokoju. */
  private addWallTrim(blocks: Group): void {
    const pieces = wallTrim(this.layout);
    if (!pieces.length) return;
    const geometry = new BoxGeometry(1, 1, 1);
    this.geometries.add(geometry);
    for (const { material, position, size } of pieces) {
      const mesh = new Mesh(geometry, getMaterial(material));
      mesh.name = 'wall-trim';
      mesh.position.copy(position);
      mesh.scale.set(size.x, size.y, size.z);
      blocks.add(mesh);
    }
  }

  private async buildLayout(
    bodyOnly: ReadonlySet<RoomDefinition['blocks'][number]> = new Set(),
  ): Promise<void> {
    const blocks = new Group();
    blocks.name = 'static-blocks';
    const models = new Group();
    models.name = 'static-models';
    (this.staticWorld ?? this.root).add(blocks, models);
    const ceilings = ceilingGroup(this.root, this.layout.blocks);
    const propCapacity: Partial<Record<PropKind, number>> = {};
    const instances = new Map<
      string,
      {
        size: Vec3;
        material: Parameters<typeof getMaterial>[0];
        model?: string;
        matrices: Matrix4[];
      }
    >();
    const seams = separateSeams(this.layout.blocks);
    await Promise.all(
      this.layout.blocks.map(async (block, index) => {
        const {
          size: solidSize,
          position: solidPosition,
          model,
          material: blockMaterial,
          rotation,
          instance,
          visible,
          destructible,
          walkable,
          ceiling,
        } = block;
        if (
          this.props?.claim({
            size: solidSize,
            position: solidPosition,
            ...(rotation ? { rotation } : {}),
            ...(model ? { model } : {}),
            ...(destructible !== undefined ? { destructible } : {}),
            ...(walkable !== undefined ? { walkable } : {}),
            ...(instance !== undefined ? { instance } : {}),
            ...(visible !== undefined ? { visible } : {}),
          })
        ) {
          const kind = model as PropKind;
          propCapacity[kind] = (propCapacity[kind] ?? 0) + 1;
          return;
        }
        const quaternion = blockQuaternion(rotation);
        this.world.createCollider(
          blockCollider(
            this.rapier.ColliderDesc,
            solidSize,
            solidPosition,
            quaternion,
            false,
            bodyOnly.has(block),
          ),
        );
        if (visible === false) return;
        const { size, position } = seams.get(index) ?? block;
        if (
          instance &&
          this.staticWorld &&
          !ceiling &&
          model !== 'wall_segment'
        ) {
          const cell = this.layout.arena!.batchCellM;
          const material = blockMaterial ?? 'world';
          const budget = this.ctx.tuning.arena.batchTriangleBudget;
          const cellKey = budget
            ? ''
            : `${Math.floor(position.x / cell)},${Math.floor(position.z / cell)}:`;
          const key = `${cellKey}${model ?? ''}:${material}:${size.x},${size.y},${size.z}`;
          const group = instances.get(key) ?? {
            size,
            material,
            model,
            matrices: [],
          };
          group.matrices.push(
            new Matrix4().compose(
              new Vector3(position.x, position.y, position.z),
              quaternion,
              new Vector3(1, 1, 1),
            ),
          );
          instances.set(key, group);
          return;
        }
        await addBlockVisual(
          {
            size,
            position,
            model,
            rotation: quaternion,
            surface:
              blockMaterial ??
              (model?.startsWith('crate') ? 'interactive' : 'world'),
            modelMaterial: blockMaterial,
          },
          ceiling ? ceilings : blocks,
          ceiling ? ceilings : models,
          this.geometries,
          this.loadModels,
          () => this.disposed,
        );
      }),
    );
    this.addWallTrim(blocks);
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
    const modelInstances = new Map<
      string,
      { source: Mesh; matrices: Matrix4[]; name: string }
    >();
    const budget = this.staticWorld
      ? this.ctx.tuning.arena.batchTriangleBudget
      : 0;
    const cellM = this.layout.arena?.batchCellM ?? 0;
    // Dla budżetu trójkątów klucze nie zawierają komórki: dzieli dopiero partitionInstances.
    const partitionInstances = (
      matrices: Matrix4[],
      triangles: number,
    ): Matrix4[][] =>
      budget && cellM
        ? partitionByTriangles(
            matrices.map((matrix) => ({
              matrix,
              x: matrix.elements[12]!,
              z: matrix.elements[14]!,
              triangles,
            })),
            budget,
            cellM,
          ).map((leaf) => leaf.map((item) => item.matrix))
        : [matrices];
    const triangleCount = (geometry: BufferGeometry): number =>
      (geometry.index?.count ?? geometry.attributes.position!.count) / 3;
    const instancingTemplates = new Map<
      string,
      Awaited<ReturnType<typeof cloneCityModel>>
    >();
    for (const { size, material, model, matrices } of instances.values()) {
      const templateKey = JSON.stringify([model, size]);
      if (!instancingTemplates.has(templateKey)) {
        const prepared =
          model && this.loadModels ? await cloneCityModel(model) : null;
        if (this.disposed) return;
        if (prepared && this.layout.arena?.spawnRing)
          batchInstancedTemplate(prepared, this.geometries);
        instancingTemplates.set(templateKey, prepared);
      }
      const template = instancingTemplates.get(templateKey);
      if (this.disposed) return;
      if (template) {
        placeBlockModel(template, model!, size, { x: 0, y: 0, z: 0 });
        template.updateMatrixWorld(true);
        template.traverse((node) => {
          if (!(node instanceof Mesh)) return;
          // Warianty farby mają identyczną geometrię okuć i nadruków kontenera.
          const shape = model!.replace(
            /^(port_container_(?:20|40))_(?:navy|olive|ochre|graphite)$/,
            '$1',
          );
          const materials = Array.isArray(node.material)
            ? node.material
            : [node.material];
          const cellKey = budget
            ? ''
            : `${Math.floor(matrices[0]!.elements[12]! / cellM)},${Math.floor(matrices[0]!.elements[14]! / cellM)}:`;
          const key = `${cellKey}${shape}:${node.name}:${materials.map((m) => m.uuid).join(',')}`;
          const group: { source: Mesh; matrices: Matrix4[]; name: string } =
            modelInstances.get(key) ?? {
              source: node,
              matrices: [],
              name: `instances:${shape}:${node.name}`,
            };
          for (const matrix of matrices)
            group.matrices.push(
              new Matrix4().multiplyMatrices(matrix, node.matrixWorld),
            );
          modelInstances.set(key, group);
        });
        continue;
      }
      const geometry = new BoxGeometry(size.x, size.y, size.z);
      this.geometries.add(geometry);
      for (const part of partitionInstances(matrices, 12)) {
        const mesh = new InstancedMesh(
          geometry,
          getMaterial(material),
          part.length,
        );
        this.staticInstances.push(mesh);
        part.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        blocks.add(mesh);
      }
    }
    // Rzadkie, tanie modele: osobne siatki scalają się ze statyką (jedno wywołanie na materiał zamiast
    // na model × materiał); instancje zostają tam, gdzie kopii jest dużo (kontenery).
    const mergeLimit = budget
      ? this.ctx.tuning.arena.instanceMergeTriangles
      : 0;
    for (const { source, matrices: all, name } of modelInstances.values()) {
      const triangles = triangleCount(source.geometry);
      const parts =
        all.length * triangles <= mergeLimit
          ? all.map((matrix) => [matrix])
          : partitionInstances(all, triangles);
      for (const matrices of parts) {
        // Pojedyncza sztuka nie zyskuje na instancingu; może scalić się z inną statyką.
        if (matrices.length === 1) {
          const mesh = new Mesh(source.geometry, source.material);
          mesh.name = name;
          mesh.userData = { ...source.userData };
          mesh.matrixAutoUpdate = false;
          mesh.matrix.copy(matrices[0]!);
          models.add(mesh);
          continue;
        }
        const mesh = new InstancedMesh(
          source.geometry,
          source.material,
          matrices.length,
        );
        mesh.name = name;
        mesh.userData = { ...source.userData };
        this.staticInstances.push(mesh);
        matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
        models.add(mesh);
      }
    }
    if (ceilings.children.length)
      batchStaticGeometry(ceilings, this.geometries, {
        cellSize: this.layout.arena?.batchCellM ?? this.options.staticCellSize,
      });
    if (!this.staticWorld) {
      batchStaticGeometry(blocks, this.geometries, {
        cellSize: this.options.staticCellSize,
        triangleBudget: this.options.staticTriangleBudget,
      });
      batchStaticGeometry(models, this.geometries, {
        cellSize: this.options.staticCellSize,
        triangleBudget: this.options.staticTriangleBudget,
      });
    }
    if (this.disposed) return;
    for (const door of this.layout.doors) {
      const { size, position } = door;
      // W pustce symulacji drzwi zastępuje portal (SimulationVoid); collider zostaje.
      const view = new DoorView(
        door.id,
        position,
        size,
        this.layout.simulation ? 'none' : (this.layout.doorLook ?? 'blast'),
        position.z < this.layout.playerSpawn.z ? -1 : 1,
      );
      this.root.add(view.root);
      const collider = this.world.createCollider(
        this.rapier.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
          .setTranslation(position.x, position.y, position.z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
      this.doors.set(door.id, { role: door.role, view, collider });
    }
  }

  /** Wywracalne dekoracje (pachołki, worki): najbliższe startu gracza, bez trybu low i fx=lite. */
  private pickScatterDecor(): DecorDef[] {
    if (!this.loadModels || getLiteFx() || loadSettings().quality === 'low')
      return [];
    const spawn = this.layout.playerSpawn;
    return (this.layout.decor ?? [])
      .filter((def) => isScatterModel(def.model))
      .sort(
        (a, b) =>
          Math.hypot(a.position.x - spawn.x, a.position.z - spawn.z) -
          Math.hypot(b.position.x - spawn.x, b.position.z - spawn.z),
      )
      .slice(0, this.ctx.tuning.props.scatterMaxItems);
  }

  private async buildScatter(defs: readonly DecorDef[]): Promise<void> {
    if (defs.length === 0) return;
    const system = new ScatterProps({
      world: this.world,
      bus: this.ctx.bus,
      tuning: this.ctx.tuning,
      playerId: this.player.id,
    });
    this.scatter = system;
    const objects: Object3D[] = [];
    for (const def of defs) {
      if (!isScatterModel(def.model)) continue;
      system.add({
        model: def.model,
        position: def.position,
        yaw: def.yaw ?? 0,
        scale: def.scale,
        blocksBullets: def.blocksBullets,
      });
      const model = (await cloneCityModel(def.model)) ?? new Group();
      if (this.disposed) return;
      model.position.copy(def.position);
      model.rotation.y = def.yaw ?? 0;
      model.scale.setScalar(def.scale ?? 1);
      objects.push(model);
    }
    this.scatterView = new ScatterRenderer(system, objects);
    this.root.add(this.scatterView.root);
  }

  private applyImplants(): void {
    this.implantSystem = new ImplantSystem(
      [this.playerStats, this.player.stats],
      {
        health: this.health,
        bus: this.ctx.bus,
        definitions: this.implantDefs,
        onChange: () => {
          if (!this.synergies) return;
          this.refreshSynergyInputs();
          this.ctx.bus.emit('health_changed', {
            id: this.player.id,
            current: this.health.current,
            max: this.health.max,
          });
        },
      },
    );
    this.implantSystem.set(this.initialImplantIds, { adjustHealth: false });
    for (const stats of [this.playerStats, this.player.stats])
      applyBoons(stats, this.run.boons);
  }

  /** Talenty (ADR 0007 pkt 4): modyfikatory na obu instancjach `Stats` i tagi w synergiach; resztę liczy `perks`. */
  private applyTalents(): void {
    this.talentSystem = new TalentSystem({
      stats: [this.playerStats, this.player.stats],
      health: this.health,
      onChange: () => {
        if (!this.synergies) return;
        this.refreshSynergyInputs();
        this.ctx.bus.emit('health_changed', {
          id: this.player.id,
          current: this.health.current,
          max: this.health.max,
        });
      },
    });
    this.talentSystem.set(this.initialTalentIds, { adjustHealth: false });
  }

  /** Tagi ekwipunku, implantów i talentów oraz wyzwalacze implantów do `SynergySystem`. */
  private refreshSynergyInputs(): void {
    this.synergies.setTags([
      ...this.loadout.tags,
      ...this.implantSystem.tags(),
      ...this.talentSystem.tags(),
    ]);
    this.synergies.setImplantTriggers([
      ...this.implantSystem.triggers(),
      ...this.gearSystem
        .triggers()
        .map(({ sourceId, trigger }) => ({ implantId: sourceId, trigger })),
    ]);
  }

  private spawnPosition(): Vec3 {
    const t = this.ctx.tuning.player;
    // Tryby na dużej arenie mają własny start (układ w `arena.assault` / `arena.heist`).
    const start =
      (this.run.modeId === 'assault'
        ? assaultForArena(assaultMode, this.layout).sectors[0]?.playerSpawn
        : this.run.modeId === 'heist'
          ? this.layout.arena?.heist?.playerSpawn
          : undefined) ?? this.layout.playerSpawn;
    return {
      x: start.x,
      y: start.y + t.capsuleHeight / 2 + t.controllerOffset,
      z: start.z,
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

  /** Czy wróg postawiony w punkcie nie wyrośnie na oczach gracza (poza kadrem albo za przeszkodą). */
  /** Test punktu spawnu dla bieżącego kadru: true, gdy gracz go nie widzi. */
  spawnHidden(): (point: Vec3) => boolean {
    const player = this.player.getState();
    const { origin, dir } = this.aim();
    const { camera, tuning } = this.ctx;
    return outOfView(
      {
        origin,
        dir,
        yaw: player.yaw,
        pitch: player.pitch,
        fovDeg: camera?.fov ?? tuning.camera.fov,
        aspect: camera?.aspect ?? 1,
      },
      tuning.arena.waveSpawnSightHeightM,
      (o, d, length) => this.castWall(o, d, length),
    );
  }

  /** Punkt spawnu bez nawigacji (misje): z dala od gracza i, jeśli się da, poza jego wzrokiem. */
  selectHiddenSpawn(
    points: readonly Vec3[],
    minM: number,
    rng: Rng,
  ): Vec3 | null {
    return pickHiddenSpawn(
      points,
      this.player.getState().position,
      minM,
      this.spawnHidden(),
      rng,
    );
  }

  private strandedWatch?: StrandedWatch;
  private get stranded(): StrandedWatch {
    return (this.strandedWatch ??= new StrandedWatch(
      this.ctx.tuning.enemies.stranded,
      {
        hidden: (point) => this.spawnHidden()(point),
        buried: (enemy) => buriedInWorld(this.world, enemy),
        bottomY:
          this.layout.blocks.reduce(
            (low, b) => Math.min(low, b.position.y - b.size.y / 2),
            0,
          ) - this.ctx.tuning.enemies.stranded.fallenM,
        place: () =>
          this.selectWavePoint(
            this.waves.spawnPoints,
            this.waves.minSpawnDistance,
            this.strandedRng,
          ) ?? null,
      },
    ));
  }
  private strandedRngSource?: Rng;
  private get strandedRng(): Rng {
    return (this.strandedRngSource ??= this.ctx.rng.fork('stranded'));
  }

  private readonly selectWavePoint: NonNullable<
    WaveDirectorDeps['selectSpawn']
  > = (points, minM, rng) => {
    const spawns = points.map((p) => ({
      ...p,
      y: p.y ?? this.layout.playerSpawn.y,
    }));
    if (!this.navigation) return this.selectHiddenSpawn(spawns, minM, rng);
    const player = this.player.getState();
    return selectWaveSpawn(
      spawns,
      { ...player.position, y: player.position.y - player.height / 2 },
      minM,
      this.ctx.tuning.arena.waveSpawnMaxDistanceM,
      this.navigation,
      this.spawnHidden(),
      rng,
    );
  };

  protected enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ): ReturnType<EnemyDependencies['getTarget']> {
    const drone = this.drone?.active;
    return this.squad?.size || drone
      ? this.squad.targetFor(
          enemy,
          player,
          drone?.health.dead ? undefined : drone,
        )
      : player;
  }

  protected spawnEnemy(
    kind: string,
    position: Vec3,
    stealth?: StealthSpawn,
    options?: SpawnOptions,
  ): EntityId | null {
    if (
      this.aliveEnemies() >=
      scaledMaxAlive(
        Math.min(
          this.waves.maxAlive,
          this.layout.maxAlive ?? this.waves.maxAlive,
        ),
        this.manager.difficulty,
      )
    )
      return null;
    if (this.world.bodies.len() >= this.ctx.tuning.physics.maxDynamicBodies) {
      this.civilians?.reserveBody();
      if (this.world.bodies.len() >= this.ctx.tuning.physics.maxDynamicBodies)
        return null;
    }
    return this.manager.spawn(kind, position, stealth, options).id;
  }

  private spawnBoss(enemyId: string): void {
    const marker = this.layout.props?.find((p) => p.kind === 'bossSpawn');
    const enemy = this.manager.spawn(enemyId, {
      x: marker?.position.x ?? 0,
      y: marker?.position.y ?? 0,
      z: marker?.position.z ?? 0,
    });
    if (!(enemy instanceof Boss))
      throw new Error(`Wróg ${enemyId} nie jest bossem.`);
    this.boss = enemy;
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

  protected aliveEnemies(): number {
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

  /** Ekwipunek dla HUD z zamrożonymi poziomami spelli. */
  private hudLoadout(): HudLoadout {
    return { ...this.loadout, powerLevels: this.run.powerLevels };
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
        list.push(...(this.civilians?.targets() ?? []));
        return list;
      },
      castWall: (origin, dir, max) => this.castWall(origin, dir, max),
      world: this.powerWorld,
      kindOf: (id) => this.entities.kind(id),
      friends: () => this.squad?.standing() ?? [],
      grab:
        this.puzzleGrab ??
        new GrabPhysics(this.world, this.entities, () =>
          this.manager.grabTargets(),
        ),
    });
    this.weaponSlot = startWeaponIndex(this.loadout);
    sceneCores(this.ctx).bind(this.blade, this.powers);
    // Siatka chodzenia dla przywołańców powstaje przed walką, nie przy pierwszym rzuceniu.
    if (this.resolved.powers.some(({ kind }) => SUMMON_KINDS.has(kind)))
      this.allyNavigation();
    this.weapons = this.resolved.weapons.map((definition) =>
      this.createWeapon(definition),
    );
  }

  private createWeapon(definition: WeaponDefinition): Weapon {
    return new Weapon(
      this.player.id,
      this.ctx,
      this.playerStats,
      {
        projectiles: this.projectiles,
        perks: this.perks.weapon,
        attackSpeed: () => this.playerStats.get('attackSpeed'),
        damage: this.damage,
        ownerPosition: () => this.player.getState().position,
        applyAimKick: (pitch, yaw) => this.player.applyAimKick(pitch, yaw),
        recoverAimKick: (deg) => this.player.recoverAimKick(deg),
        castBeam: (origin, dir, rangeM) => this.castBeam(origin, dir, rangeM),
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
    );
  }

  /** Sala prób: pełna energia bez czekania. */
  protected refillEnergy(): void {
    if (this.energy.current < this.energy.max) this.energy.set(this.energy.max);
  }

  protected setEnergy(value: number): void {
    this.energy.set(Math.min(this.energy.max, value));
  }

  /** Sala prób: poniżej progu zdrowie wraca do pełna. */
  protected keepAlive(minimum: number): void {
    if (this.health.current >= minimum) return;
    this.health.reset();
    this.damageLog?.reset();
    this.emitHealth();
  }

  /** Sala prób: wymienia spelle w slotach bez przeładowania pokoju. */
  protected async equipSpells(
    ids: readonly string[],
    levels: NonNullable<RunState['powerLevels']>,
  ): Promise<void> {
    this.run.powerLevels = { ...levels };
    this.loadout = { ...this.loadout, powers: [...ids] };
    const { powers } = resolveLoadout(this.loadout, [], levels);
    this.resolved = { ...this.resolved, powers };
    const slot = this.weaponSlot;
    this.createEquipment();
    this.weaponSlot = slot;
    this.spellFx.clear();
    this.hud?.setLoadout(this.hudLoadout());
    await this.spellFx.load(this.powers.all);
  }

  protected equipRangeWeapon(id: string): string {
    const definition = weaponDefinitions.get(id);
    if (!definition) return [...weaponDefinitions.keys()].join(', ');
    this.weapons[this.weaponSlot] = this.createWeapon(definition);
    this.heldItem.requestGun();
    this.emitWeapon();
    return definition.name;
  }

  /** Grawiton: ładunek wraca z czasem (90 s) tylko w misjach fabularnych; w runach — na nowej mapie. */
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

  step(dt: number, input: InputSnapshot, wind?: PlayerWind): void {
    this.dressing?.step(dt);
    this.moving?.step(
      dt,
      (line) => this.mechanisms?.lineStopped(line) ?? false,
      this.movingTargets,
    );
    this.previous = this.player.getState();
    if (this.state === 'dead') {
      this.civilians?.step(dt, null);
      const arena = this.assault ?? this.heist;
      if (arena) {
        if (arena.stepRespawn(dt)) this.respawnAssault();
        return;
      }
      this.manager.step(dt);
      return;
    }
    if (this.puzzle || (this.props?.bodyCount ?? 0) > 0)
      this.player.enableDynamicPush(this.ctx.tuning.puzzle.pushMassKg);
    if (
      input.pressed.has('map') &&
      this.puzzleSkippable() &&
      this.puzzle?.finish('skipped')
    ) {
      this.cleared = true;
      this.openExit();
      this.ctx.bus.emit('puzzle_skipped', { nodeId: this.node.id });
      return;
    }
    if (dt > 0 && !this.cleared) this.elapsedS += dt;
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
      aimInScale: this.weapon.definition.aimInScale,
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
    this.syncHeistCarry();
    if (this.cabins.size && dt > 0) {
      const p = this.previous,
        feet = { ...p.position, y: p.position.y - p.height / 2 };
      for (const cabin of this.cabins.values()) {
        let occupied = cabin.inDoorway(
          feet,
          this.ctx.tuning.player.capsuleRadius,
        );
        if (!occupied && cabin.state.door > 0)
          this.manager.forEach((e) => {
            if (
              e.definition.body &&
              e.current.state !== 'dead' &&
              cabin.inDoorway(e.current.position, e.definition.body.radius)
            )
              occupied = true;
          });
        cabin.step(
          dt,
          occupied ||
            this.passengers?.boardingAt(cabin.def.id, cabin.state.stop),
          this.state === 'playing' && cabin.holds(feet),
        );
      }
    } else if (this.cabins.size)
      for (const cabin of this.cabins.values()) cabin.hold();
    this.mechanisms?.step(dt);
    this.metro?.step(dt);
    this.player.step(pdt, input, wind);
    this.recoverFall(pdt);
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
    if (this.passengers) this.focusElevator(input.pressed.has('power2'));
    if (this.layout.broadcast) {
      this.terminalFocused = !this.broadcastHacked && this.focusTerminal();
      if (this.terminalFocused && input.pressed.has('power2')) {
        this.hackBroadcast();
        this.terminalKeyDown = true;
      }
    }
    if (this.mechanisms) this.focusMechanism(input.pressed.has('power2'));
    if (!input.held.has('power2')) this.mechanismKeyDown = false;
    const usingTerminal =
      this.terminalFocused ||
      this.terminalKeyDown ||
      this.focusedMechanism !== null ||
      this.mechanismKeyDown;
    if (!input.held.has('power2')) this.terminalKeyDown = false;
    const reviving =
      !usingTerminal &&
      !this.focusedButton &&
      this.squad.reviveCandidate() !== null;
    this.powers.step(
      pdt,
      usingTerminal || reviving || this.focusedButton
        ? withoutAction(input, 'power2')
        : input,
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
    this.hazards.step(dt);
    if (this.risers) {
      const occupants = [this.player.getState().position];
      this.manager.forEach((e) => {
        if (!e.removed) occupants.push(e.current.position);
      });
      this.risers.step(dt, occupants);
    }
    if (!this.health.dead && !this.cleared) {
      const arena = this.conquest ?? this.assault ?? this.heist;
      if (arena) {
        const player = this.player.getState().position;
        const positions: Vec3[] = [];
        const heistEnemies: HeistEnemy[] = [];
        this.manager.forEach((enemy) => {
          if (!enemy.removed && enemy.current.state !== 'dead') {
            positions.push(enemy.current.position);
            heistEnemies.push({
              id: enemy.id,
              position: enemy.current.position,
            });
            if (!this.heist) {
              enemy.moveGoal = (this.conquest ?? this.assault)!.moveGoal(
                enemy.current.position,
                player,
              );
              enemy.moveGoalFinal = true;
            }
          }
        });
        this.conquest?.step(dt, player, positions);
        this.assault?.step(dt, player);
        this.heist?.step(dt, player, heistEnemies);
        if (this.heist) {
          this.manager.forEach((enemy) => {
            enemy.moveGoal = this.heist!.moveGoal(enemy.id, player);
            enemy.moveGoalFinal = true;
            enemy.setCarry?.(
              this.heist!.carrierId === enemy.id
                ? {
                    speedMultiplier: this.heist!.definition.enemyCarrySpeed,
                    defendRangeM: this.heist!.definition.enemyDefendRangeM,
                  }
                : null,
            );
          });
          this.syncHeistCarry();
        }
        const spawn = arena.spawnPosition(
          this.layout,
          player,
          positions,
          this.ctx.rng,
          this.layout.arena?.spawnRing
            ? spawnOcclusion(
                this.aim().origin,
                this.ctx.tuning.modes[
                  this.conquest
                    ? 'conquest'
                    : this.assault
                      ? 'assault'
                      : 'heist'
                ].spawnSightHeightM,
                (origin, direction, length) =>
                  this.castWall(origin, direction, length),
              )
            : undefined,
        );
        if (
          spawn &&
          this.spawnEnemy(
            this.ctx.rng.pick(arena.definition.enemies),
            spawn,
          ) !== null
        )
          arena.spawned();
        if (arena.outcome === 'victory') this.completeRoom();
      } else if (
        this.navigation &&
        !this.manualEncounter &&
        !this.passiveEncounter
      ) {
        const player = this.player.getState();
        const feet = {
          ...player.position,
          y: player.position.y - player.height / 2,
        };
        this.manager.forEach((enemy) => {
          const target =
            this.squad.size &&
            this.squad.targetFor(
              { id: enemy.id, position: enemy.current.position },
              { id: this.playerId, position: player.position, yaw: player.yaw },
            );
          enemy.routeToPlayer = true;
          enemy.moveGoal =
            target && target.id !== this.playerId ? target.position : feet;
          enemy.moveGoalFinal = true;
        });
        this.stranded.step(dt, this.manager);
      }
      this.mission?.step(dt, this.player.getState().position);
      this.openMissionDock();

      if (this.node.fixed?.objectives.length && this.mission?.complete)
        this.completeRoom();
    }
    if (!this.health.dead && !this.victoryHold)
      for (const director of this.reinforcements) director.step(dt);
    this.missionHud?.step();
    this.statuses.step(dt);
    this.execute.step(dt);
    this.projectileView.capturePrevious();
    this.debris.step(dt);
    this.shatter.step(dt);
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
    this.director.step(dt);
    this.squad.step(dt, reviving && input.held.has('power2'));
    this.drone.active?.step(dt);
    if (this.passengers && !this.passiveEncounter) {
      const player = this.player.getState();
      const feet = {
        ...player.position,
        y: player.position.y - player.height / 2,
      };
      this.manager.forEach((e) => {
        if (!e.definition.body || e.current.state === 'dead') {
          this.passengers!.remove(e.id);
          return;
        }
        if (e.perception && e.perception.state !== 'alerted' && !e.moveGoal)
          return;
        this.passengers!.update(
          e.id,
          e.current.position,
          e.moveGoal ?? feet,
          dt,
        );
      });
    }
    const modeHasRoutes = this.conquest
      ? this.layout.arena?.exclusive || this.layout.arena?.spawnRing
      : this.assault
        ? this.layout.arena?.assault
        : this.heist
          ? this.layout.arena?.heist
          : true;
    this.manager.step(
      dt,
      !this.health.dead && !this.cleared && modeHasRoutes
        ? this.navigation
        : undefined,
    );
    if (this.waitingForBlast && !this.manager.traits.hasBlast()) {
      this.waitingForBlast = false;
      this.completeRoom();
    }
    if (this.civilians) {
      const state = this.player.getState();
      this.civilians.step(
        dt,
        this.health.dead
          ? null
          : {
              ...state.position,
              y: state.position.y - state.height / 2,
            },
      );
    }
    this.world.gravity.y = this.ctx.tuning.physics.gravity;
    this.world.timestep = dt;
    this.world.step();
    this.manager.captureControlled();
    this.civilians?.captureRagdolls(dt);
    this.props?.step(dt);
    if (this.scatter) {
      const p = this.player.getState();
      this.scatter.step(dt, {
        position: p.position,
        velocity: p.velocity,
        sliding: p.sliding,
        sprinting: p.sprinting,
        dashS: p.dashS,
      });
    }
    if (this.puzzle?.step(dt)) this.completeRoom();
    this.projectiles.step(dt);
    this.singularities.step(dt);
    this.executeTarget = this.execute.targetId();
  }

  private focusElevator(pressed: boolean): void {
    const { origin, dir } = this.aim();
    let max = this.ctx.tuning.elevator.elevatorPanelReachM;
    max = this.castWall(origin, dir, max) ?? max;
    let selected: ElevatorCabin | undefined;
    this.focusedButton = undefined;
    for (const cabin of this.cabins.values()) {
      const hit = cabin.hitButton(origin, dir, max);
      if (hit) {
        selected = cabin;
        this.focusedButton = hit.button;
        max = hit.distance;
      }
    }
    if (pressed && this.focusedButton && selected)
      selected.request(selected.buttonTarget(this.focusedButton)!);
  }

  private focusTerminal(): boolean {
    const { origin, dir } = this.aim();
    const { interactRangeM, focusPaddingM } = this.ctx.tuning.hub;
    const distance = rayAabbDistance(
      origin,
      dir,
      this.layout.broadcast!.terminal,
      focusPaddingM,
    );
    return (
      distance !== null &&
      distance <= interactRangeM &&
      distance <= (this.castWall(origin, dir, interactRangeM) ?? interactRangeM)
    );
  }

  private focusMechanism(pressed: boolean): void {
    this.focusedMechanism = null;
    if (this.state !== 'playing' || this.terminalFocused || this.focusedButton)
      return;
    const { origin, dir } = this.aim();
    const { reachM } = this.ctx.tuning.mechanisms;
    const reach = this.castWall(origin, dir, reachM) ?? reachM;
    this.focusedMechanism = this.mechanisms!.focus(origin, dir, reach);
    if (pressed && this.focusedMechanism) {
      this.mechanisms!.use(this.focusedMechanism.id);
      this.mechanismKeyDown = true;
    }
  }

  /** Postać przygnieciona ładunkiem wychodzi obok niego (`feet`: stopy). */
  private pushFromMechanism(id: EntityId, feet: Vec3): void {
    if (id === this.playerId) {
      const { capsuleHeight, controllerOffset } = this.ctx.tuning.player;
      if (!this.health.dead)
        this.player.teleport({
          ...feet,
          y: feet.y + capsuleHeight / 2 + controllerOffset,
        });
      return;
    }
    this.manager.forEach((enemy) => {
      if (enemy.id === id) enemy.moveTo?.(feet);
    });
  }

  /** Nawigacja omija obie pozycje ruchomych części mechanizmów. */
  private navigationLayout(): RoomDefinition {
    const moving = [
      ...mechanismObstacles(this.layout.mechanisms),
      ...movingObstacles(this.layout.setPieces),
    ];
    return moving.length
      ? { ...this.layout, blocks: [...this.layout.blocks, ...moving] }
      : this.layout;
  }

  private hackBroadcast(): boolean {
    if (this.broadcastHacked || !this.layout.broadcast) return false;
    this.broadcastHacked = true;
    this.terminalFocused = false;
    return true;
  }

  render(
    alpha: number,
    frameDt = 1 / 60,
    cameraOverride?: { position: Vector3; rotation: Euler },
  ): void {
    this.renderAlpha = alpha;
    for (const door of this.doors.values()) door.view.update(frameDt);
    for (const gate of this.levelGateViews.values()) gate.update(frameDt);
    this.aquariumTimeS += frameDt;
    if (this.broadcastHacked && this.broadcastView && this.layout.broadcast)
      this.broadcastView.show(this.layout.broadcast.hackedTexture);
    this.aquariumView?.render(this.aquariumReviewTimeS ?? this.aquariumTimeS);
    this.faunaTimeS += frameDt;
    this.faunaView?.render(this.faunaReviewTimeS ?? this.faunaTimeS);
    this.inmateTimeS += frameDt;
    this.inmateView?.render(this.inmateReviewTimeS ?? this.inmateTimeS);
    this.civilians?.forEachPose((civilian) => {
      let view = this.civilianViews.get(civilian.current.id);
      if (!view) {
        view = new CivilianView(
          civilian.definition,
          civilian.current.variant,
          this.ctx.tuning,
        );
        this.civilianViews.set(civilian.current.id, view);
        this.root.add(view.root);
        if (this.loadModels) void view.load();
      }
      view.render(civilian, alpha);
    });
    if (this.civilians) {
      if (!this.bloodView) {
        this.bloodView = new BloodPoolView(this.ctx.tuning.civilians.blood);
        this.root.add(this.bloodView.mesh);
      }
      this.bloodView.render(this.civilians.bloodPools());
    }
    for (const view of this.elevatorViews)
      view.render(alpha, this.focusedButton);
    this.metroView?.render(alpha);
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
      this.state === 'playing'
        ? this.terminalFocused
          ? 'hack'
          : this.focusedMechanism
            ? { mechanism: this.focusedMechanism.prompt }
            : this.focusedButton?.action
        : undefined,
    );
    if (this.mechanismView)
      this.mechanismView.update(
        frameDt,
        alpha,
        this.ctx.camera,
        this.focusedMechanism?.id,
      );
    this.hazardView.advance(frameDt);
    this.hazardView.update(this.hazards.state(), alpha);
    this.propView?.render(alpha);
    this.scatterView?.render(alpha);
    if (this.puzzle) {
      const state = this.puzzle.view();
      this.puzzleView?.render(state, alpha);
      this.puzzleHud?.update(state.outcome);
    }
    this.missionView?.update();
    this.conquestView?.update();
    this.assaultView?.update();
    this.heistView?.update(
      this.player.getState().position,
      this.player.getState().yaw,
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
            this.run.threatLevel,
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
    if (!this.traitView && this.manager.traits.active.length) {
      this.traitView = new TraitView();
      this.root.add(this.traitView.root);
    }
    this.traitView?.render(this.manager.traits, this.views);
    for (const [id, view] of this.views)
      if (!ids.has(id)) {
        view.dispose();
        this.views.delete(id);
      }
    this.renderAllies(alpha, frameDt);
    this.projectileView.render(alpha);
    this.debrisView.render(alpha, this.ctx.camera?.position);
    this.explosionView.render(frameDt);
    this.statusView.render(alpha, frameDt);
    this.hitSparksView.render(frameDt);
    this.bossFx?.render(alpha, frameDt);
    if (this.simulationVoid) {
      const boss =
        this.boss && !this.boss.removed ? this.boss.current.position : null;
      this.simulationVoid.setBoss(boss);
      if (this.risers) this.simulationVoid.setRisers(this.risers.states);
      this.simulationVoid.update(frameDt, this.ctx.camera);
    }
    this.lights.sync();
    this.bossFx?.applyLights(this.lights);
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
      this.spellFx.render(powers, alpha, frameDt);
      this.grabBeam?.render(grab?.beam ?? null, alpha);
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
    this.renderMinimap(playerState, pose.yaw, alpha, !cameraOverride);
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
    this.spellFx.render(powers, alpha, frameDt, camera);
    this.grabBeam?.render(grab?.beam ?? null, alpha, camera);
  }

  private renderMinimap(
    state: PlayerState,
    yaw: number,
    alpha: number,
    ownView: boolean,
  ): void {
    if (!this.minimap) return;
    this.minimapAlpha = alpha;
    const eye = this.previous.position;
    this.minimap.render(
      {
        x: eye.x + (state.position.x - eye.x) * alpha,
        y: state.position.y - state.height / 2,
        z: eye.z + (state.position.z - eye.z) * alpha,
        yaw,
      },
      ownView && this.state === 'playing',
    );
  }

  private minimapMarks(add: AddMark): void {
    addUnitMarks(add, this.manager, this.squad, this.minimapAlpha);
    addSummonMarks(add, this.powers.all, this.minimapAlpha);
    for (const position of this.minimapGoals()) add('goal', position);
    if (this.cleared)
      for (const door of this.layout.doors)
        if (door.role === 'exit')
          add('exit', {
            ...door.position,
            y: door.position.y - door.size.y / 2,
          });
  }

  /** Cele na minimapie; misja liniowa podstawia pozycje z poziomu. */
  minimapGoalSource?: () => Iterable<Vec3>;
  private minimapGoals(): Iterable<Vec3> {
    if (this.minimapGoalSource) return this.minimapGoalSource();
    if (this.conquest)
      return this.conquest.points
        .filter((point) => point.owner !== 'player')
        .map((point) => point.position);
    if (this.heist)
      return [
        this.heist.state === 'player'
          ? this.heist.definition.extraction
          : this.heist.position,
      ];
    const model = this.assault?.stations ?? this.mission;
    return model ? openGoals(model) : [];
  }

  private *closedLevelGates(): Iterable<{ position: Vec3; size: Vec3 }> {
    for (const gate of this.levelGates.values())
      if (!gate.open) yield { position: gate.mesh.position, size: gate.size };
  }

  // ----------------------------------------------------------------- śmierć i reset

  enterVictoryHold(): void {
    if (this.victoryHold || this.disposed) return;
    this.victoryHold = true;
    this.director.stop();
    for (const director of this.reinforcements) director.stop();
    this.powers.reset();
    this.singularities?.dispose();
    this.projectiles.dispose();
    this.statuses.reset();
    // Gracz jest nietykalny, zanim cokolwiek zacznie się rozpadać.
    this.playerStats.add({
      stat: 'damageTaken',
      type: 'mult',
      value: 0,
      source: 'victory-hold',
    });
    this.dissolveRemainingEnemies();
  }

  private dissolveRemainingEnemies(): void {
    // Świat (source null) uruchamia normalny rozpad bez zabójstw i kredytów gracza.
    // W misji ten sam efekt działa przed ewakuacją, bez kończenia runu.
    const remaining: EntityId[] = [];
    this.manager.forEach((enemy) => {
      if (!enemy.removed && enemy.current.state !== 'dead')
        remaining.push(enemy.id);
    });
    for (const id of remaining)
      this.damage.deal(id, {
        source: null,
        amount: Number.MAX_VALUE,
        tags: [VICTORY_HOLD_TAG],
      });
  }

  private onPlayerDied(): void {
    if (this.state === 'dead') return;
    this.assault?.died();
    this.heist?.died(this.player.getState().position);
    this.syncHeistCarry();
    this.state = 'dead';
    this.heldItem.cancelAim();
    this.player.setAim(0);
    // Aktywne moce (Skupienie, Bariera) kończą się ze śmiercią, nie dopiero przy „Jeszcze raz”.
    this.powers.reset();
    this.weapon.cool(0);
    this.director.stop();
    if (this.assault || this.heist) this.hud?.setLoadout(this.hudLoadout());
    if (
      !this.assault &&
      !this.heist &&
      !this.options.linearMission &&
      typeof document !== 'undefined'
    )
      document.exitPointerLock?.();
  }

  private respawnAssault(): void {
    const arena = this.assault ?? this.heist;
    if (!arena || arena.outcome) return;
    this.statuses.reset();
    this.singularities?.dispose();
    this.projectiles.dispose();
    this.powers.reset();
    this.blade.reset();
    for (const weapon of this.weapons) weapon.reset();
    this.selectWeapon(startWeaponIndex(this.loadout));
    this.health.reset();
    this.damageLog?.reset();
    this.registerPlayer();
    this.hud?.setLoadout(this.hudLoadout());
    this.energy.set(this.energy.max);
    this.player.stamina.set(this.player.stamina.max);
    const spawn = this.heist
      ? (this.heist.definition.playerSpawn ?? this.heist.definition.extraction)
      : this.assault!.sector.playerSpawn;
    this.player.teleport({
      ...spawn,
      y:
        spawn.y +
        this.ctx.tuning.player.capsuleHeight / 2 +
        this.ctx.tuning.player.controllerOffset,
    });
    this.lookAtDegrees(0, 0);
    this.previous = this.player.getState();
    this.heldItem.reset(this.loadout.startHeld);
    this.state = 'playing';
    this.emitHealth();
  }

  missionState(): Pick<RunState, 'objectives' | 'objectiveProgress'> {
    return this.mission
      ? {
          objectives: { ...this.mission.objectives },
          objectiveProgress: { ...this.mission.progress },
        }
      : {};
  }

  /** Transfer otwiera dok; zwycięstwo nadal wymaga osobnego celu exit. */
  private openMissionDock(): void {
    const model = this.mission;
    if (!model) return;
    const dockReady = model.mission.objectives.some(
      (objective) =>
        objective.kind === 'exit' &&
        model.ids.includes(objective.id) &&
        model.unlocked(objective) &&
        objective.unlockAfter.some((id) =>
          model.mission.objectives.some(
            (dependency) =>
              dependency.id === id && dependency.kind === 'defend',
          ),
        ),
    );
    if (!dockReady) return;
    for (const door of this.doors.values()) {
      if (door.role !== 'exit') continue;
      door.collider.setEnabled(false);
      door.view.setOpen(true);
    }
  }

  private explodeMission(
    objective: Extract<MissionObjective, { kind: 'sabotage' }>,
    playerId: EntityId,
  ): void {
    const point = { ...objective.position, y: objective.position.y + 0.5 };
    const tags = ['#hazard', '#explosion', '#friendly_fire'];
    const targets = [
      { id: playerId, position: this.player.getState().position },
    ];
    this.manager.forEach((enemy) => {
      if (!enemy.removed && enemy.current.state !== 'dead')
        targets.push({ id: enemy.id, position: { ...enemy.current.position } });
    });
    this.ctx.bus.emit('explosion', {
      point,
      radiusM: objective.blastRadiusM,
      owner: playerId,
      tags,
    });
    for (const target of targets) {
      if (
        Math.hypot(
          target.position.x - point.x,
          target.position.y - point.y,
          target.position.z - point.z,
        ) <= objective.blastRadiusM
      )
        this.damage.deal(target.id, {
          source: null,
          amount: objective.blastDamage,
          point: target.position,
          tags,
        });
    }
    if (objective.reinforcements) {
      this.reinforceMission(objective.reinforcements, objective.id);
    }
  }

  private reinforceMission(wave: string, key: string): void {
    if (this.options.reinforce) {
      this.options.reinforce(wave, key);
      return;
    }
    const modules = import.meta.glob('../data/waves/*.json', {
      eager: true,
      import: 'default',
    });
    const data = modules[`../data/waves/${wave}.json`];
    if (!data) throw new Error(`Nieznana fala: ${wave}`);
    const definition = loadWaves(data);
    definition.spawnPoints = this.layout.spawnPoints;
    const director = new WaveDirector(
      definition,
      {
        spawn: (enemy, position) => this.spawnEnemy(enemy, position),
        playerPosition: () => this.player.getState().position,
      },
      this.ctx.bus,
      this.ctx.rng.fork(`reinforcement:${key}`),
    );
    this.ctx.bus.emit('mission_cue', { kind: 'reinforcement' });
    this.reinforcements.push(director);
    director.start();
  }

  objectiveModel(): MissionObjectives | undefined {
    return this.mission;
  }

  /** Modele bram przed końcem ekranu ładowania; bez modelu zostaje bryła z `block`. */
  async loadLevelGates(
    gates: readonly { id: string; look?: LevelGateLook }[],
  ): Promise<void> {
    if (!this.loadModels) return;
    await Promise.all(
      gates.map(async ({ id, look }) => {
        if (!look) return;
        const view = new LevelGateView(
          look,
          this.ctx.tuning.missions.gateOpenS,
        );
        if (!(await view.load()) || this.disposed) return;
        this.levelGateViews.set(id, view);
        this.root.add(view.root);
      }),
    );
  }

  setLevelGate(
    id: string,
    block: RoomDefinition['blocks'][number],
    open: boolean,
  ): void {
    let gate = this.levelGates.get(id);
    if (!gate) {
      const { size, position } = block;
      const geometry = new BoxGeometry(size.x, size.y, size.z);
      this.geometries.add(geometry);
      const mesh = new Mesh(geometry, getMaterial(block.material ?? 'metal'));
      mesh.position.copy(position);
      mesh.name = `gate:${id}`;
      this.root.add(mesh);
      const collider = this.world.createCollider(
        this.rapier.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
          .setTranslation(position.x, position.y, position.z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
      gate = { mesh, collider, size, open };
      this.levelGates.set(id, gate);
    }
    gate.open = open;
    const view = this.levelGateViews.get(id);
    if (view?.set(open))
      this.ctx.bus.emit('mechanism_cue', {
        id,
        cue: 'move',
        point: { ...block.position },
      });
    gate.mesh.visible = !open && !view;
    gate.collider.setEnabled(!open);
  }

  /** Dziura w mapie nie kończy gry: gracz wraca na ostatnią podłogę, na której stał. */
  protected recoverFall(dt: number): void {
    const p = this.player.getState();
    const back = this.footing.step(
      dt,
      { ...p.position, y: p.position.y - p.height / 2 },
      p.grounded,
    );
    if (back) this.teleportPlayer(back, (p.yaw * 180) / Math.PI);
  }

  teleportPlayer(position: Vec3, yawDeg: number): void {
    this.player.teleport({
      ...position,
      y:
        position.y +
        this.ctx.tuning.player.capsuleHeight / 2 +
        this.ctx.tuning.player.controllerOffset,
    });
    this.lookAtDegrees(yawDeg, 0);
    this.previous = this.player.getState();
  }

  resetLevelCombat(position: Vec3, yawDeg: number, echoCharge = 0): void {
    const god = this.god;
    this.prepareEncounter({ invulnerable: god, passive: false });
    this.powers.restoreEchoCharge(echoCharge);
    this.teleportPlayer(position, yawDeg);
    this.squad.restore(position);
    if (this.mission) {
      for (const id of this.mission.ids) {
        if (this.mission.objectives[id] !== 'done')
          this.mission.progress[id] = 0;
        delete this.mission.fuses[id];
      }
    }
  }

  forceEncounterAlarm(group: string): void {
    this.manager.forceAlarm(group);
  }

  encounterObservers() {
    const guards: {
      id: EntityId;
      state: string;
      group: string;
      position: Vec3;
    }[] = [];
    this.manager.forEach((e) => {
      if (e.perception && !e.removed && e.current.state !== 'dead')
        guards.push({
          id: e.id,
          state: e.perception.state,
          group: e.perception.spawn.groupId,
          position: { ...e.current.position },
        });
    });
    return guards;
  }

  removeEncounterEnemies(ids: readonly EntityId[]): void {
    // Usunięcie debug przechodzi przez wspólne obrażenia bez kredytu gracza.
    for (const id of ids) {
      const health = this.damage.health(id);
      if (health && !health.dead)
        this.damage.deal(id, {
          source: null,
          amount: health.current,
          tags: ['#hazard'],
        });
    }
  }

  // ----------------------------------------------------------------- sojusznicy

  /** Dodaje sojusznika z `src/data/allies` (stopy w `spawn`); null, gdy już jest albo brak miejsca. */
  addAlly(id: string, spawn: Vec3): Ally | null {
    const saved = this.options.savedAllies?.find((member) => member.id === id);
    const ally = this.squad.add(id, spawn, saved?.hp);
    if (saved) ally?.restoreAttempt(saved);
    return ally;
  }

  /** Host (misja) zgłasza ukończony cel albo spotkanie: dołączają sojusznicy z `joinAfter`. */
  allyDependencyDone(kind: 'objective' | 'encounter', id: string): void {
    this.pendingAllies = this.pendingAllies.filter((ally) => {
      if (ally.joinAfter?.kind !== kind || ally.joinAfter.id !== id)
        return true;
      this.addAlly(ally.id, ally.spawn);
      return false;
    });
  }

  /**
   * Checkpoint: bez `position` wracają (przy graczu) sojusznicy, którzy nie doczekali podniesienia;
   * z `position` cała drużyna staje przy tym punkcie z pełnym zdrowiem.
   */
  restoreAllies(position?: Vec3): void {
    this.squad.restore(position);
  }

  allySnapshots(): AllySnapshot[] {
    return this.squad.snapshots();
  }

  /** Nawigacja sojuszników: siatka trybu albo zbudowana z bloków pokoju na poziomie startu. */
  private allyNavigation(): AllyNavigation | null {
    if (this.navigation) return this.navigation;
    if (this.allyNav !== undefined) return this.allyNav;
    try {
      this.allyNav = this.layout.arena
        ? new ArenaNavigation(this.navigationLayout())
        : buildFloorNavigation(this.navigationLayout(), this.ctx.tuning);
    } catch {
      this.allyNav = null;
    }
    return this.allyNav;
  }

  private renderAllies(alpha: number, frameDt: number): void {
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
  }

  /** Liczniki perków z punktu kontrolnego; wołać po `resetLevelCombat`. */
  restorePerkCounters(counters: RunState['perkCounters']): void {
    this.perks.restoreCounters(counters);
  }

  exportState(): Pick<
    RunState,
    'hp' | 'energy' | 'echoCharge' | 'perkCounters'
  > & {
    squad?: SquadMemberState[];
  } {
    return {
      hp: this.health.current,
      energy: this.energy.current,
      ...(this.powers?.storedEchoCharge
        ? { echoCharge: this.powers.storedEchoCharge }
        : {}),
      ...(this.perks?.counters ? { perkCounters: this.perks.counters } : {}),
      ...(this.squad.size > 0 ? { squad: this.squad.exportState() } : {}),
    };
  }

  /** Wrogowie trybów bez fal dostają więcej zdrowia za każdego sojusznika; fale rosną w planie. */
  private baseSpawnModifiers(boss = false): StatModifier[] {
    return [
      ...threatModifiers(this.run.threatLevel, boss),
      ...(this.run.modeId
        ? squadHealthModifiers(
            squadOf(this.run).length,
            this.ctx.tuning.allies.enemyHealthPerAlly,
          )
        : []),
    ];
  }

  private applySpawnModifiers(extra: readonly StatModifier[] = []): void {
    this.manager.setSpawnModifiers(
      [...this.baseSpawnModifiers(), ...extra],
      [...this.baseSpawnModifiers(true), ...extra],
    );
  }

  get playerId(): EntityId {
    return this.player.id;
  }

  /** Stan gracza bez kopii, tylko do odczytu w obrębie kroku lub klatki. */
  get playerView(): Readonly<PlayerState> {
    return this.player.view;
  }

  /** Pełne zdrowie z ekwipunkiem, talentami i implantami (leczenie między walkami u hosta). */
  get maxHealth(): number {
    return this.health.max;
  }

  playerSnapshot(): PlayerState {
    return structuredClone(this.player.getState());
  }

  /** Punkt rozszerzenia hosta ćwiczeń; wywoływać poza obsługą zdarzeń symulacji. */
  prepareEncounter(options: {
    invulnerable: boolean;
    passive: boolean;
    position?: Vec3;
    held?: 'blade' | 'gun';
  }): void {
    this.director.stop();
    this.perks.reset();
    this.powers.reset();
    this.spellFx.clear();
    this.manager.despawnAll();
    this.statuses.reset();
    this.singularities?.dispose();
    this.projectiles.dispose();
    this.blade.reset();
    for (const weapon of this.weapons) weapon.reset();
    this.cleared = false;
    this.puzzle?.reset();
    this.puzzleHud?.update(null);
    for (const door of this.doors.values()) {
      door.collider.setEnabled(true);
      door.view.setOpen(false, true);
    }
    this.state = 'playing';
    this.passiveEncounter = options.passive;
    this.god = options.invulnerable;
    this.playerStats.removeBySource('debug:god');
    if (this.god)
      this.playerStats.add({
        stat: 'damageTaken',
        type: 'mult',
        value: 0,
        source: 'debug:god',
      });
    this.health.reset();
    this.damageLog?.reset();
    this.hud?.setLoadout(this.hudLoadout());
    this.energy.set(this.energy.max);
    this.player.stamina.set(this.player.stamina.max);
    if (options.position) {
      this.player.teleport(options.position);
      this.lookAtDegrees(0, 0);
    }
    this.previous = this.player.getState();
    this.heldItem.reset(options.held ?? this.heldItem.held);
    this.emitHealth();
  }

  spawnEncounterEnemy(
    kind: string,
    position: Vec3,
    modifiers: readonly import('../core/stats').StatModifier[] = [],
    healthFraction = 1,
    stealth?: StealthSpawn,
    options?: SpawnOptions,
  ): EntityId | null {
    this.applySpawnModifiers(modifiers);
    try {
      const id = this.spawnEnemy(kind, position, stealth, options);
      // Gniazdo roju nie ma własnego zdrowia — mają je dopiero jego kule.
      const health = id === null ? undefined : this.damage.health(id);
      if (id !== null && health) {
        health.set(health.max * healthFraction);
        this.ctx.bus.emit('health_changed', {
          id,
          current: health.current,
          max: health.max,
        });
      }
      return id;
    } finally {
      this.applySpawnModifiers();
    }
  }

  fireEncounterProjectile(
    projectile: Parameters<ProjectileSystem['spawn']>[0],
  ): void {
    this.projectiles.spawn(projectile);
  }

  startEncounterWave(): void {
    this.director.start();
  }

  /** API hosta runu i komendy room-test; bez restartowania ani leczenia gracza. */
  clear(): void {
    if (this.cleared || this.state === 'dead' || this.disposed) return;
    // Nie usuwamy żywego bossa bez zdarzenia śmierci potrzebnego celom misji.
    if (
      this.mission?.mission.objectives.some(
        (objective) =>
          objective.kind === 'killBoss' &&
          this.mission!.ids.includes(objective.id) &&
          this.mission!.objectives[objective.id] !== 'done',
      )
    )
      return;
    this.director.stop();
    this.manager.despawnAll();
    this.statuses.reset();
    this.singularities?.dispose();
    this.projectiles.dispose();
    this.puzzle?.finish('solved');
    this.completeRoom();
  }

  private completeRoom(): void {
    if (this.options.linearMission) return;
    if (this.conquest && this.conquest.outcome !== 'victory') return;
    if (this.assault && this.assault.outcome !== 'victory') return;
    if (this.heist && this.heist.outcome !== 'victory') return;
    if (this.node.fixed?.objectives.length && !this.mission?.complete) return;
    if (this.puzzle && this.puzzle.view().outcome !== 'solved') return;
    if (this.cleared || this.state === 'dead' || this.disposed) return;
    this.cleared = true;
    this.openExit();
    this.ctx.bus.emit('room_cleared', {
      nodeId: this.node.id,
      type: this.node.type,
      timeS: this.elapsedS,
    });
  }

  private openExit(): void {
    for (const door of this.doors.values())
      if (door.role === 'exit') {
        door.collider.setEnabled(false);
        door.view.setOpen(true);
      }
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

  private syncHeistCarry(): void {
    if (this.heist)
      this.player.setCarry(
        this.heist.state === 'player' ? this.heist.definition.carrySpeed : null,
      );
  }

  private registerCommands(playerId: EntityId): void {
    const register = (
      name: string,
      help: string,
      run: (args: string[]) => string,
    ): void => {
      const off = this.ctx.commands?.register(name, help, run);
      if (off) this.off.push(off);
    };
    if (this.layout.broadcast)
      register(
        'broadcast hack',
        'broadcast hack — przejmij sygnał studia',
        () =>
          this.hackBroadcast() ? 'Przejęto sygnał.' : 'Sygnał już przejęty.',
      );
    if (this.layout.inmates?.length)
      register(
        'inmates alarm',
        'inmates alarm — hałas w miejscu gracza',
        () => {
          const t = this.ctx.tuning.civilians;
          const { position } = this.player.getState();
          this.inmateView?.alarm(position, t.hearShotM, t.proneCalmS);
          return 'Więźniowie usłyszeli strzał.';
        },
      );
    register('inmates time', 'inmates time <sekundy|live>', (args) => {
      if (args.length === 1 && args[0] === 'live') {
        this.inmateReviewTimeS = undefined;
        return 'Animacja więźniów: czas sceny.';
      }
      const time = Number(args[0]);
      if (args.length !== 1 || !Number.isFinite(time) || time < 0)
        return 'inmates time <sekundy|live>';
      this.inmateReviewTimeS = time;
      return `Czas więźniów: ${time} s`;
    });
    if (this.layout.aquariums?.length)
      register('aquarium time', 'aquarium time <sekundy|live>', (args) => {
        if (args[0] === 'live') {
          this.aquariumReviewTimeS = undefined;
          return 'Animacja zbiorników: czas sceny.';
        }
        const time = Number(args[0]);
        if (args.length !== 1 || !Number.isFinite(time) || time < 0)
          return 'aquarium time <sekundy|live>';
        this.aquariumReviewTimeS = time;
        return `Czas zbiorników: ${time} s`;
      });
    if (this.layout.fauna?.length)
      register('fauna time', 'fauna time <sekundy|live>', (args) => {
        if (args[0] === 'live') {
          this.faunaReviewTimeS = undefined;
          return 'Animacja fauny: czas sceny.';
        }
        const time = Number(args[0]);
        if (args.length !== 1 || !Number.isFinite(time) || time < 0)
          return 'fauna time <sekundy|live>';
        this.faunaReviewTimeS = time;
        return `Czas fauny: ${time} s`;
      });
    if (this.puzzle)
      register('puzzle status', puzzleText.debugStatus, () =>
        JSON.stringify(this.query('puzzle')),
      );
    if (this.mechanisms)
      register(
        'mechanism',
        'mechanism list | mechanism use <id> — elementy interaktywne pokoju',
        (args) =>
          args[0] === 'use'
            ? this.mechanisms!.use(args[1] ?? '')
              ? `Użyto: ${args[1]}.`
              : 'Mechanizm nieznany albo niegotowy.'
            : JSON.stringify(this.mechanisms!.state()),
      );
    if (this.cabins.size)
      register('elevator call', 'elevator call <id> <piętro od 0>', (args) => {
        const cabin = this.cabins.get(args[0] ?? ''),
          stop = Number(args[1]);
        if (
          args.length !== 2 ||
          !Number.isInteger(stop) ||
          !cabin?.def.stops[stop]
        )
          return 'Podaj id windy i indeks przystanku od 0.';
        cabin.request(stop);
        return `Wezwanie na piętro ${stop}.`;
      });
    if (this.metro)
      register('metro time', 'metro time <s> — przewiń rozkład', (args) => {
        const time = Number(args[0]);
        if (args.length !== 1 || !Number.isFinite(time) || time < 0)
          return 'Użycie: metro time <s>';
        this.metro!.setTime(time);
        return JSON.stringify(this.metro!.snapshot());
      });
    if (this.civilians)
      register('civilian spawn', 'civilian spawn scientist', (args) => {
        if (args.length !== 1 || args[0] !== 'scientist')
          return 'civilian spawn scientist';
        const state = this.player.getState();
        const distance = this.ctx.tuning.civilians.debugSpawnDistanceM;
        this.civilians!.add(
          args[0],
          {
            x: state.position.x - Math.sin(state.yaw) * distance,
            y: state.position.y - state.height / 2,
            z: state.position.z - Math.cos(state.yaw) * distance,
          },
          state.yaw,
        );
        return 'Dodano cywila.';
      });
    if (this.civilians) {
      register(
        'civilian alarm',
        'civilian alarm [close] — hałas w miejscu gracza dla wszystkich cywilów',
        (args) => {
          const { position, height } = this.player.getState();
          const point = { ...position, y: position.y - height / 2 };
          this.civilians!.forEachPose((c) =>
            c.alarm(point, args[0] === 'close'),
          );
          return 'Cywile usłyszeli strzał.';
        },
      );
      register('civilian status', 'civilian status', () =>
        this.civilians!.snapshots()
          .map(
            (s) =>
              `${s.id}: ${s.state} (${s.position.x.toFixed(1)}, ${s.position.y.toFixed(1)}, ${s.position.z.toFixed(1)})`,
          )
          .concat(
            `plamy krwi: ${this.civilians!.bloodPools().filter((p) => p.ageS >= 0).length}`,
          )
          .join('\n'),
      );
      register(
        'civilian kill',
        'civilian kill [dx dy dz impuls] — najbliższy żywy cywil',
        (args) => {
          const [x, y, z, impulse] = args.map(Number);
          if (
            args.length &&
            (args.length !== 4 ||
              ![x, y, z, impulse].every(Number.isFinite) ||
              !Math.hypot(x!, y!, z!) ||
              impulse! < 0)
          )
            return 'civilian kill [dx dy dz impuls]';
          const p = this.player.getState().position;
          let best: { id: EntityId; d: number } | undefined;
          for (const s of this.civilians!.snapshots()) {
            if (s.state === 'dead') continue;
            const d = Math.hypot(s.position.x - p.x, s.position.z - p.z);
            if (!best || d < best.d) best = { id: s.id, d };
          }
          if (!best) return 'Brak żywych cywili.';
          this.damage.deal(best.id, {
            source: playerId,
            amount: Number.MAX_VALUE,
            tags: ['#debug'],
            dir: args.length ? { x: x!, y: y!, z: z! } : this.aim().dir,
            knockback:
              impulse ?? this.ctx.tuning.civilians.ragdoll.debugImpulseNs,
          });
          return `Trafiono cywila ${best.id}.`;
        },
      );
    }
    this.squad.registerCommands(register);
    this.drone.register(register);
    this.allyProgress.register(register, (id) =>
      this.squad.refreshProgress(id),
    );
    register('heist grab', 'heist grab', (args) => {
      const ok = args.length === 0 && this.heist?.grab();
      this.syncHeistCarry();
      return ok ? 'Rdzeń podniesiony.' : 'Rdzeń niedostępny.';
    });
    register('heist drop', 'heist drop', (args) => {
      const ok =
        args.length === 0 && this.heist?.drop(this.player.getState().position);
      this.syncHeistCarry();
      return ok ? 'Rdzeń upuszczony.' : 'Nie niesiesz rdzenia.';
    });
    register('heist extract', 'heist extract', (args) => {
      if (args.length || !this.heist?.extract()) return 'Nie niesiesz rdzenia.';
      this.completeRoom();
      return 'Rdzeń ewakuowany.';
    });
    register('heist lives', 'heist lives <n>', (args) =>
      args.length === 1 && this.heist?.setLives(Number(args[0]))
        ? 'Pula ustawiona.'
        : 'Nieprawidłowa pula.',
    );
    register(
      'weather',
      'weather <rain|storm|smog|drizzleWind|clearNight>',
      (args) =>
        args.length === 1 && this.dressing?.setWeather(args[0]!)
          ? `Pogoda: ${args[0]}`
          : 'Nieznany profil pogody.',
    );
    register('conquest capture', 'conquest capture <A|B|C|D|E>', (args) =>
      args.length === 1 && this.conquest?.capture(args[0]!)
        ? 'Punkt przejęty.'
        : 'Nieprawidłowy punkt.',
    );
    register('assault destroy', 'assault destroy <A|B>', (args) =>
      args.length === 1 && this.assault?.destroy(args[0]!)
        ? 'Stacja zniszczona.'
        : 'Stacja niedostępna.',
    );
    register('assault lives', 'assault lives <n>', (args) =>
      args.length === 1 && this.assault?.setLives(Number(args[0]))
        ? 'Pula ustawiona.'
        : 'Nieprawidłowa pula.',
    );
    register('conquest tickets', 'conquest tickets <n>', (args) =>
      args.length === 1 && this.conquest?.setTickets(Number(args[0]))
        ? 'Pula ustawiona.'
        : 'Nieprawidłowa pula.',
    );
    if (!this.options.linearMission)
      register('objective done', 'objective done <id> — ukończ cel', (args) => {
        if (!this.mission || args.length !== 1 || !this.mission.done(args[0]!))
          return 'Cel niedostępny.';
        if (this.mission.complete) this.completeRoom();
        return 'Cel ukończony.';
      });
    register('tp', 'tp <x> <z> [yawDeg] [pitchDeg] [floorY]', (args) => {
      const [x, z, yaw = 0, pitch = 0, floorY] = args.map(Number);
      if (
        args.length < 2 ||
        args.length > 5 ||
        ![x, z, yaw, pitch, floorY ?? 0].every(Number.isFinite) ||
        Math.abs(x!) > 1e4 ||
        Math.abs(z!) > 1e4 ||
        Math.abs(floorY ?? 0) > 1e4 ||
        Math.abs(yaw) > 1e6 ||
        Math.abs(pitch) > 1e6 ||
        !this.lookAtDegrees(yaw, pitch)
      )
        return 'Uzycie: tp <x> <z> [yawDeg] [pitchDeg] [floorY]';
      // Opcjonalna podłoga docelowa: piętra i wykopy dużych aren.
      const body = this.ctx.tuning.player;
      this.player.teleport({
        ...this.player.getState().position,
        x: x!,
        z: z!,
        ...(floorY === undefined
          ? {}
          : { y: floorY + body.capsuleHeight / 2 + body.controllerOffset }),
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
    register('hazard list', 'hazard list — stan zagrożeń pokoju', () =>
      JSON.stringify(this.hazards.state()),
    );
    register(
      'hazard detonate',
      'hazard detonate <id> — wysadź beczkę',
      (args) =>
        args.length === 1 && this.hazards.detonate(args[0]!)
          ? 'Beczka zdetonowana.'
          : 'Podaj id żywej beczki: hazard list.',
    );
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
    register(
      'spawn',
      `spawn <id> [n] [--trait id,id] — ${availableEnemyIds().join(', ')}`,
      (args) => {
        const kind = args[0] ?? '';
        const flag = args.indexOf('--trait');
        const ids = flag < 0 ? undefined : (args[flag + 1] ?? '').split(',');
        if (
          ids &&
          (ids.length > 2 ||
            new Set(ids).size !== ids.length ||
            ids.some((id) => !traits.has(id)))
        )
          return [...traits.keys()].join(', ');
        const n = flag === 1 || args[1] === undefined ? 1 : Number(args[1]);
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
          const id = this.spawnEnemy(
            kind,
            {
              x: position.x - Math.sin(yaw) * 8 + Math.cos(yaw) * offset,
              y: 0,
              z: position.z - Math.cos(yaw) * 8 - Math.sin(yaw) * offset,
            },
            undefined,
            { traits: ids },
          );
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
    register('hurt', 'hurt <n> — obrażenia gracza', (args) => {
      const amount = Number(args[0]);
      if (args.length !== 1 || !Number.isFinite(amount) || amount < 0)
        return 'Podaj obrażenia.';
      this.damage.deal(playerId, { source: null, amount, tags: ['#debug'] });
      return 'Obrażenia zadane.';
    });
    register('hit', 'hit <dmg> — wszystkim wrogom', (args) => {
      const amount = Number(args[0]);
      return Number.isFinite(amount) && amount >= 0
        ? hitAll(amount)
        : 'Podaj obrażenia.';
    });
    register('kill all', 'kill all', () => hitAll(Number.MAX_VALUE));
    register(
      'boss respawn',
      'boss respawn [id] — usuń bossa i jego sługi, przywołaj od nowa (domyślnie boss pokoju)',
      (args) => {
        const id = args[0] ?? this.layout.bossEnemy;
        if (!id || !enemyDefinitions.get(id)?.boss)
          return 'Podaj id bossa (np. scrapMech) albo wejdź do pokoju bossa.';
        if (this.boss && !this.boss.removed) this.boss.dispose();
        this.manager.forEach((e) => {
          if (!e.removed && e.current.state !== 'dead') e.dispose();
        });
        this.spawnBoss(id);
        return `Boss: ${id}`;
      },
    );
    register('boss phase', 'boss phase <n> — faza bossa od 1', (args) => {
      const phase = Number(args[0]);
      return args.length === 1 && this.boss?.setPhase(phase)
        ? `Faza bossa: ${phase}`
        : 'Podaj istniejącą fazę żywego bossa.';
    });
    register(
      'boss pattern',
      `boss pattern ${BOSS_PATTERNS.join('|')} — wymuś wzorzec bossa`,
      (args) => {
        const kind = BOSS_PATTERNS.find((name) => name === args[0]);
        return args.length === 1 && kind && this.boss?.forcePattern(kind)
          ? `Wzorzec bossa: ${kind}`
          : `Podaj ${BOSS_PATTERNS.join(', ')} i żywego bossa gotowego do wzorca.`;
      },
    );
    register('wave', 'wave <n> — skok do fali', (args) => {
      const n = Number(args[0]);
      if (!Number.isSafeInteger(n) || n < 1 || n > this.director.totalWaves)
        return `Podaj falę 1–${this.director.totalWaves}.`;
      this.director.goto(n);
      return `Fala ${n}.`;
    });
    register(
      'viewmodel',
      'viewmodel <on|off> — ręce i broń w kadrze',
      (args) => {
        this.fppView.root.visible = args[0] !== 'off';
        return `Ręce i broń: ${this.fppView.root.visible ? 'widoczne' : 'ukryte'}`;
      },
    );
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
    register(
      'implant',
      `implant <id> — nałóż implant: ${[...this.implantDefs.keys()].join(', ')}`,
      (args) => {
        const id = args[0] ?? '';
        const definition = this.implantDefs.get(id);
        if (args.length !== 1 || !definition)
          return `Podaj znany implant: ${[...this.implantDefs.keys()].join(', ')}`;
        if (!this.implantSystem.add(id, 'reward'))
          return `Implant już posiadany: ${id}`;
        return `Dodano implant: ${definition.name} (${definition.id})`;
      },
    );
    const talentIds = [...talentIndex.keys()];
    register(
      'talent',
      `talent <id>|all|reset — włącz lub wyłącz perk na żywo: ${talentIds.join(', ')}`,
      (args) => {
        const id = args[0] ?? '';
        if (args.length === 1 && id === 'reset') {
          this.setTalents([]);
          return 'Talenty pokoju wyczyszczone.';
        }
        if (args.length === 1 && id === 'all') {
          this.setTalents(talentIds);
          return `Włączono wszystkie perki (${talentIds.length}).`;
        }
        const node = talentIndex.get(id)?.node;
        if (args.length !== 1 || !node)
          return 'Podaj znany talent: talent <id> | talent all | talent reset.';
        const owned = this.talentSystem.has(id);
        this.setTalents(
          owned
            ? this.talentSystem.ids().filter((other) => other !== id)
            : [...this.talentSystem.ids(), id],
        );
        return `${owned ? 'Wyłączono' : 'Włączono'} perk: ${node.name} (${id})`;
      },
    );
  }

  /** Podmienia perki na żywo (debug, sala prób): nowe modyfikatory i czysty stan perków. */
  protected setTalents(ids: readonly string[]): void {
    this.perks.reset();
    this.talentSystem.set(ids);
    this.perks.attach();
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
    if (this.disposed || this.state !== 'playing' || !camera || !this.previous)
      return null;
    return createPhotoHost(this.world, camera, this.ctx.tuning);
  }

  query(name: string): unknown {
    if (name === 'traits') return this.manager.traits.query();
    if (name === 'spread') return this.weapon.halfAngleDeg;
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
          this.query('missionObjectives'),
        ]),
      );
    }
    if (name === 'civilians') return this.civilians?.snapshots() ?? [];
    if (name === 'broadcast') {
      const def = this.layout.broadcast;
      return def
        ? {
            hacked: this.broadcastHacked,
            screens: def.screens.map(({ id }) => ({
              id,
              texture: this.broadcastHacked
                ? def.hackedTexture
                : def.liveTexture,
            })),
          }
        : null;
    }
    if (name === 'horizon') return this.atmosphere?.horizon();
    if (name === 'weather') return this.dressing?.weatherId ?? null;
    if (name === 'executable') return this.execute.readyIds();
    switch (name) {
      case 'conquest':
        return this.conquest?.snapshot() ?? null;
      case 'assault':
        return this.assault?.snapshot() ?? null;
      case 'heist':
        return this.heist
          ? {
              ...this.heist.snapshot(),
              moveSpeed: this.player.stats.get('moveSpeed'),
              dashS: this.player.getState().dashS,
              sprinting: this.player.getState().sprinting,
            }
          : null;
      case 'missionObjectives':
        return this.mission
          ? {
              objectives: this.mission.objectives,
              progress: this.mission.progress,
              fuses: this.mission.fuses,
              paused: this.mission.paused,
              reinforcements: this.reinforcements.map(
                (director) => director.spawnLog,
              ),
            }
          : null;
      case 'elevators':
        return [...this.cabins.values()].map((c) => ({
          id: c.def.id,
          ...structuredClone(c.state),
        }));
      case 'lines':
        return this.moving?.states() ?? {};
      case 'mechanisms':
        return this.mechanisms?.state() ?? [];
      case 'metro':
        return this.metro
          ? { timeS: this.metro.timeS, trains: this.metro.snapshot() }
          : null;
      case 'hazards':
        return this.hazards.state();
      case 'props':
        return {
          alive: this.props?.aliveCount ?? 0,
          bodies: this.props?.bodyCount ?? 0,
          awake: this.props?.awakeCount ?? 0,
        };
      case 'puzzle':
        return this.puzzle?.view();
      case 'wave':
        return this.director.wave;
      case 'phase':
        return this.director.currentPhase;
      case 'enemies':
        return this.aliveEnemies();
      case 'boss': {
        if (!this.boss || this.boss.removed) return null;
        const snapshot = this.enemy(this.boss.id)?.current;
        return {
          id: this.boss.id,
          phase: this.boss.phase,
          hp: this.damage.health(this.boss.id)?.current ?? 0,
          shield: this.boss.shield,
          minions: this.boss.minionCount,
          // Stan i pozycja tylko do podglądu (zrzuty telegrafów); bez wpływu na symulację.
          state: snapshot?.state,
          attack: snapshot?.attack?.kind,
          stateTimeS: snapshot?.stateTimeS,
          x: snapshot?.position.x,
          z: snapshot?.position.z,
        };
      }
      case 'botTerrain': {
        const { origin } = this.aim();
        return (dx: number, dz: number) => {
          const probe = this.ctx.tuning.bot.floorProbeM;
          const floor = this.castWall(
            { x: origin.x + dx * probe, y: origin.y, z: origin.z + dz * probe },
            { x: 0, y: -1, z: 0 },
            this.ctx.tuning.player.eyeHeight + this.ctx.tuning.bot.floorDropM,
          );
          if (floor === null) return -1;
          return this.castWall(origin, { x: dx, y: 0, z: dz }, probe) ?? probe;
        };
      }
      case 'botCooling':
        return this.weapon.coolingPhase === 'window';
      case 'botTargets': {
        const { origin } = this.aim();
        const targets: Vec3[] = [];
        const positions = new Map<number, Vec3>();
        this.manager.forEach((enemy) => {
          if (enemy.removed || enemy.current.state === 'dead') return;
          const p = { ...enemy.current.position };
          p.y += enemy.definition.body?.headY ?? 0;
          const dx = p.x - origin.x,
            dy = p.y - origin.y,
            dz = p.z - origin.z;
          const d = Math.hypot(dx, dy, dz);
          const visible =
            d > 0 &&
            this.castWall(origin, { x: dx / d, y: dy / d, z: dz / d }, d) ===
              null;
          positions.set(enemy.id, p);
          if (visible)
            targets.push(
              Object.assign(p, { shieldUp: enemy.current.shieldUp }),
            );
        });
        return { targets, positions };
      }
      case 'enemyDirector':
        return this.manager.director?.snapshot() ?? null;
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
      case 'playerMaxHp':
        return this.health.max;
      case 'implants':
        return this.implantSystem.ids();
      case 'talents':
        return this.talentSystem.ids();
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
      case 'resolvedLoadout':
        return structuredClone(this.resolved);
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
      case 'roomCleared':
        return this.cleared;
      case 'doors':
        return Object.fromEntries(
          [...this.doors].map(([id, door]) => [
            id,
            { role: door.role, open: !door.collider.isEnabled() },
          ]),
        );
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
      case 'meleeParries':
        return this.meleeParries;
      case 'spawnLog':
        return this.director.spawnLog.map((e) => ({ ...e }));
      case 'paused':
        return this.ctx.loop.paused;
      case 'debris':
        return this.debris.activeCount;
      case 'bodies':
        return this.world.bodies.len();
      default:
        return undefined;
    }
  }

  dispose(): void {
    this.broadcastView?.dispose();
    this.aquariumView?.dispose();
    this.faunaView?.dispose();
    this.simulationVoid?.dispose();
    this.risers?.dispose();
    this.inmateView?.dispose();
    if (this.disposed) return;
    this.disposed = true;
    releaseTextureMemory();
    try {
      this.disposeParts();
    } catch (error) {
      if (this.initDone) throw error;
    } finally {
      this.dressing?.dispose();
      for (const mesh of this.staticInstances.splice(0)) mesh.dispose();
      this.root.removeFromParent();
      this.root.clear();
      this.atmosphere?.dispose();
    }
  }

  /** Sprząta również zasoby utworzone przed przerwaniem asynchronicznego init(). */
  private disposeParts(): void {
    for (const view of this.elevatorViews) view.dispose();
    this.metroView?.dispose();
    this.mechanismView?.dispose();
    this.mechanisms?.dispose();
    this.metro?.dispose();
    this.navigation?.dispose();
    this.hazardView?.dispose();
    this.conquestView?.dispose();
    this.assaultView?.dispose();
    this.heistView?.dispose();
    this.missionView?.dispose();
    this.missionHud?.dispose();
    for (const director of this.reinforcements) director.dispose();
    this.hazards?.dispose();
    this.propView?.dispose();
    this.scatterView?.dispose();
    this.scatter?.dispose();
    this.props?.dispose();
    for (const off of this.off.splice(0)) off();
    this.hud?.dispose();
    this.damageLog?.dispose();
    this.minimap?.dispose();
    this.synergies?.dispose();
    this.perks?.dispose();
    this.powers?.reset();
    this.puzzle?.dispose();
    this.puzzleView?.dispose();
    this.grabBeam?.dispose();
    this.puzzleHud?.dispose();
    this.beamView?.dispose();
    this.stunView?.dispose();
    this.empView?.dispose();
    this.legendaryView?.dispose();
    this.lightningView?.dispose();
    this.spellFx?.dispose();
    this.explosionView?.dispose();
    this.bossFx?.dispose();
    this.shatter?.dispose();
    this.worldDebris?.dispose();
    this.debrisView?.dispose();
    this.statusVfx?.dispose();
    this.statusView?.dispose();
    this.hitSparks?.dispose();
    this.hitSparksView?.dispose();
    this.traitView?.dispose();
    this.ordnanceView?.dispose();
    for (const view of this.views.values()) view.dispose();
    this.views.clear();
    for (const view of this.civilianViews.values()) view.dispose();
    this.civilianViews.clear();
    this.bloodView?.dispose();
    this.civilians?.dispose();
    this.presenter?.dispose();
    this.squad?.dispose();
    this.drone?.active?.dispose();
    this.droneView?.dispose();
    this.director?.dispose();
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
    for (const door of this.doors.values()) door.view.dispose();
    this.doors.clear();
    for (const gate of this.levelGateViews.values()) gate.dispose();
    this.levelGateViews.clear();
    for (const g of this.geometries) g.dispose();
    this.geometries.clear();
  }
}
