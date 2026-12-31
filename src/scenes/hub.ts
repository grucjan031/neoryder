import type { PhotoHost } from '../core/photo';
import { createPhotoHost } from '../physics/photoHost';
import { separateSeams } from '../world/blockSeams';
import { addBulletBlockers } from '../world/bulletBlockers';
import {
  CylinderGeometry,
  Group,
  Mesh,
  Vector3,
  Quaternion,
  Matrix4,
} from 'three';
import {
  HubCutaway,
  catState,
  noodlesState,
  shotCamera,
  subjectOcclusions,
  type CutawayKind,
} from './hubCutaway';
import { ThirdPersonBody } from '../render/thirdPersonBody';
import { hubInteractions } from '../world/hubInteractions';
import type { BufferGeometry, Object3D, Scene as ThreeScene } from 'three';
import type {
  Collider,
  Ray,
  RigidBody,
  World,
} from '@dimforge/rapier3d-compat';
import type { GameContext } from '../core/context';
import { EntityRegistry } from '../core/entities';
import type { EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import { SIM_DT } from '../core/loop';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { HUB_STATION_IDS } from '../core/metaTypes';
import type { HubStationId } from '../core/metaTypes';
import {
  createIndexedDbSaveStore,
  dismissSaveWarning,
  loadSettings,
  SaveRefusedError,
  showSaveWarning,
} from '../core/save';
import type { SaveStore } from '../core/save';
import { settled } from '../core/settled';
import type { BladeView } from '../combat/melee/plasmaBlade';
import hideoutData from '../data/hub/hideout.json';
import npcTextData from '../data/hub/npcs.pl.json';
import eventData from '../data/hub/events.pl.json';
import propTextData from '../data/hub/props.pl.json';
import { trainLampLevel } from '../world/hubTrain';
import { HubNightTrain } from '../world/hubNightTrain';
import { HubNightTrainView } from './hubNightTrainView';
import { FERRY_STACK, HubFerry } from '../world/hubFerry';
import { HubFerryView } from './hubFerryView';
import { HubMentorView } from './hubMentorView';
import { HubRoomView } from './hubRoomView';
import { HubLooks, hubLooks } from '../world/hubLooks';
import { HubProps, hubPropTextsSchema } from '../world/hubProps';
import { HubFavorsView } from './hubFavorsView';
import { HubToys, isHubToy } from './hubToys';
import type { HubToyAim } from './hubToys';
import type { HubMusician } from './hubMusician';
import { HubConcert } from '../world/hubConcert';
import { concertSong } from '../audio/concertSong';
import { HubPropView } from './hubPropView';
import { HubWarmth } from '../ui/hubWarmth';
import { CollisionGroup, initPhysics, interactionGroups } from '../physics';
import { FpsCamera } from '../player/fpsCamera';
import { FppLegs } from '../render/fppLegs';
import { PlayerController } from '../player/playerController';
import type { PlayerState } from '../player/playerController';
import type { MetaManager } from '../progression/meta';
import { powerShop } from '../progression/powerShop';
import {
  claimRewardAndSave,
  isMetaUnreadable,
  loadMetaManager,
  saveMetaManager,
} from '../progression/metaSave';
import saveWarnings from '../data/ui/saveWarnings.pl.json';
import { CityDressing } from '../render/city/dressing';
import {
  HideoutAmbience,
  hideoutAmbience,
} from '../render/city/hideoutAmbience';
import {
  addBlockVisual,
  blockCollider,
  blockQuaternion,
  ceilingGroup,
} from './staticBlocks';
import { loadDecor } from '../render/cityModels';
import { FppViewModel } from '../render/fppViewModel';
import { HubStationMarkers } from '../render/hubStationMarkers';
import { createStyleLights } from '../render/lights';
import { getMaterial } from '../render/materials';
import { worldEnvelope } from '../render/horizon';
import { SceneAtmosphere } from '../render/sceneAtmosphere';
import { batchStaticGeometry, freezeStatic } from '../render/staticBatch';
import { poolStaticMeshes } from '../render/staticPool';
import { createMetaBar } from '../ui/hub/metaBar';
import { HubGuide } from '../ui/hubGuide';
import { hubGuideTarget, type HubGuideTarget } from '../world/hubGuide';
import { createHubGreetings } from '../ui/hub/greetings';
import { HubFavorsUi } from '../ui/hubFavors';
import {
  HubFavors,
  doneFavorTokens,
  favorToken,
  hubFavorTexts,
} from '../world/hubFavors';
import type { HubFavorLine, HubFavorProgress } from '../world/hubFavors';
import { createHubNaps } from '../ui/hub/naps';
import type { HubNaps } from '../ui/hub/naps';
import { HubShiftUi } from '../ui/hubShift';
import {
  HUB_SHIFTS,
  applyHubShift,
  applyShiftTexts,
  hubShiftFor,
  hubShifts,
  hubShiftTexts,
  isHubShift,
} from '../world/hubShift';
import type { HubShift } from '../world/hubShift';
import type { MetaBar } from '../ui/hub/metaBar';
import { createMissionsPanel } from '../ui/hub/missionsPanel';
import { freeplayUnlocked } from '../core/endlessSave';
import { missionDefinitions } from '../world/missions';
import { showDebrief } from '../ui/missionUi';
import { showRunRewardChoice } from '../ui/runRewardChoice';
import { openKlaser } from '../ui/klaser/klaser';
import type { KlaserHandle } from '../ui/klaser/klaser';
import { openChronicle } from '../ui/chronicle/chronicle';
import {
  chroniclePages,
  chronicleSize,
  hubChronicle,
} from '../world/hubChronicle';
import type { ChronicleEntry } from '../world/hubChronicle';
import { hubPuppets } from '../world/hubPuppets';
import { hubRide } from '../world/hubRide';
import { HubTurnstiles } from '../world/hubTurnstiles';
import { HubTurnstilesView } from './hubTurnstilesView';
import { HubStarsView } from './hubStarsView';
import type { RewardChoiceHandle } from '../ui/runRewardChoice';
import { createTalentsPanel } from '../ui/hub/talentsPanel';
import { createWorkshopPanel } from '../ui/hub/workshopPanel';
import { createTrophiesPanel } from '../ui/hub/trophiesPanel';
import { trophyDebug } from '../world/hubTrophies';
import { HtmlHubScreens } from '../ui/hubScreens';
import { HubChatterUi } from '../ui/hubChatter';
import { HubChatter } from '../world/hubChatter';
import {
  HubPowerDip,
  loadHubEvents,
  pickDipComment,
} from '../world/hubPowerDip';
import type { HubEventKind, HubEvents } from '../world/hubPowerDip';
import { setPowerLevel } from '../render/powerLevel';
import { HubArrival, hubArrivalContext } from '../world/hubArrival';
import {
  applyCampaignTexts,
  applyHubCampaign,
  assertCampaignMissions,
} from '../world/hubCampaign';
import type { HubArrivalContext, HubGreetings } from '../world/hubArrival';
import { HubDialog } from '../ui/hubDialog';
import { HubMap } from '../ui/hubMap';
import type { HubMapView } from '../ui/hubMap';
import { HubPrompt } from '../ui/hubPrompt';
import type { HubPanelRegistry, HubScreens } from '../ui/hubScreens';
import { registerMetaCommands } from '../ui/metaCommands';
import { queryAllyProgress } from '../allies/sceneProgress';
import type { CommandHost } from '../ui/metaCommands';
import { loadHubLayout } from '../world/hubSchema';
import type { HubFavorPlaces, HubLayout, HubPropDef } from '../world/hubSchema';
import {
  NpcRuntime,
  npcRadius,
  NpcDialogue,
  loadNpcTexts,
  npcFocusBox,
  npcHeight,
} from '../world/hubNpcs';
import type { NpcLine, NpcTexts } from '../world/hubNpcs';
import { npcActivity } from '../world/hubNpcActivities';
import { hubCrowd } from '../world/hubCrowd';
import {
  HubStations,
  lookDirection,
  selectHubTarget,
} from '../world/hubStations';
import type { HubTarget } from '../world/hubStations';
import {
  HUB_BATCH_CELL_M,
  HubDecor,
  LONG_ROOM_BATCH,
  LONG_ROOM_M,
} from './hubDecor';
import { CROWD_TARGET, HubCrowdLife } from './hubCrowdLife';
import { createFreeFloor } from './hubFreeFloor';
import { HubNpcs } from './hubNpcs';
import { HubSoundscape } from './hubSoundscape';
import { format } from '../core/i18n';
import { createUpgradesPanel } from '../ui/hub/upgradesPanel';
import { createGearPanel } from '../ui/hub/gearPanel';
import { createMentorPanel } from '../ui/hub/mentorPanel';
import { showHideoutReport, showHideoutToast } from '../ui/hub/hideoutReport';
import { returnIdleTime, takeIdleTime } from '../ui/idleClockHost';
import {
  hideoutIncome,
  hideoutLevel,
  hideoutTier,
  hideoutUpgrades,
} from '../progression/hideout';
import hideoutText from '../data/ui/hideout.pl.json';
import type { HideoutPayout, HideoutState } from '../progression/hideout';
import {
  applyExpansionTexts,
  applyHubExpansion,
  expansionNpcIds,
  hubExpansion,
} from '../world/hubExpansion';
import type {
  ExpandedHubLayout,
  HubFlyerDef,
  HubScreenDef,
} from '../world/hubExpansion';
import { hubRoomAt } from '../world/hubRooms';
import {
  MENTOR_RECORD,
  applyMentorTexts,
  memoryHeard,
  mentorTexts,
} from '../world/hubMentor';
import {
  RESPECT_RECORD,
  applyRespectTexts,
  hubRespect,
  respectGreets,
  respectLine,
  respectRecord,
  respectTier,
} from '../world/hubRespect';
import { HubExpansionView } from './hubExpansionView';
import { HubFauna } from './hubFauna';
import { KIDS_CAT_CONVERSATION, KidsCatEncounter } from '../world/hubKidsCat';
import type { CameraPose, Scene } from './index';
import { preserveLiteFx } from '../render/fxMode';

export interface HubSceneOptions {
  layout?: HubLayout;
  screens?: HubScreens;
  /** Plan stacji (M); domyślnie nakładka HTML, w testach atrapa. */
  hubMap?: HubMapView;
  params?: URLSearchParams;
  navigate?: (url: string) => void;
  loadModels?: boolean;
  /** Teksty rozmów NPC (domyślnie `src/data/hub/npcs.pl.json`). */
  npcTexts?: NpcTexts;
  /** Pamięć ostatniego powitania (domyślnie adapter UI na localStorage). */
  greetings?: HubGreetings;
  /** Licznik drzemek (domyślnie localStorage). */
  naps?: HubNaps;
  /** Zapis meta (domyślnie IndexedDB); w testach pamięć. */
  metaStore?: SaveStore;
  /** Fabryki paneli stacji (domyślnie tablica misji, talenty i warsztat). */
  panels?: HubPanelRegistry;
  /** Pasek meta u góry ekranu; domyślnie włączony, gdy scena sama tworzy nakładki (DOM). */
  metaBar?: boolean;
  /** Czy nakładka odprawy misji jest otwarta (domyślnie sprawdza DOM); otwarta działa jak otwarta stacja. */
  debriefOpen?: () => boolean;
}

const DEFAULT_PANELS: HubPanelRegistry = {
  missions: createMissionsPanel,
  talents: createTalentsPanel,
  workshop: createWorkshopPanel,
  trophies: createTrophiesPanel,
  upgrades: createUpgradesPanel,
  mentor: createMentorPanel,
  equipment: createGearPanel,
};

const META_EVENTS = [
  'meta_rewards',
  'level_up',
  'talents_changed',
  'unlock_purchased',
  'power_upgraded',
  'loadout_changed',
  'threat_selected',
  'hideout_upgraded',
  'hideout_income',
] as const;

/** Ręce pokazują ostrze w spoczynku: widok bez walki (brak ciosów, bloku i rzutu). */
const IDLE_BLADE: BladeView = {
  flight: null,
  state: 'idle',
  stage: 0,
  phase: null,
  phaseT: 0,
  charge: 0,
  blockAgeS: 0,
  guardBrokenS: 0,
};

const stationList = HUB_STATION_IDS.join('|');
const lookList = `${stationList}|<npc>|<propId>|cat`;
// E jest przypisane do power2; w kryjówce nie ma walki ani mocy.
const HUB_INTERACT_ACTION = 'power2';
/** Sprawy z dodatkowym skutkiem: płyta w szafie, opaska na worku i dzwonek przy bramie. */
/** Kto gra na wieczornym koncercie w barze. */
const CONCERT_NPC = 'jarek';
/** Tłum oddaje podpowiedź E każdemu, kto ma imię, i każdej stacji. */
const PASSERS_BY: ReadonlySet<string> = new Set([CROWD_TARGET]);
const JUKEBOX_FAVOR_SPOT = 'szafa';
const BAG_FAVOR = 'kolano';
const BELL_FAVOR = 'pukanie';

interface FavorTarget {
  id: string;
  focus: HubFavorPlaces['spots'][number]['focus'];
  label: string;
  spot?: string;
  trace?: string;
}
const SEAT_MOVE_ACTIONS = [
  'moveForward',
  'moveBack',
  'moveLeft',
  'moveRight',
] as const;
const EMPTY_ACTIONS: ReadonlySet<never> = new Set();

/** Kryjówka ruchu oporu (F4-07): peron nieczynnej stacji metra, FPP bez wrogów, stacje jako strefy z nakładkami UI. */
export class HubScene implements Scene {
  readonly id: string = 'hub';
  private layout: ExpandedHubLayout;
  /** Żywe ekrany i drony, osobno dla każdego pomieszczenia. */
  private screenViews: { room: string | null; view: HubExpansionView }[] = [];
  /** Stan sal z `?upgrades=` (debug): ekrany liczą dochód z tego, co widać, a nie z zapisu. */
  private previewHideout: HideoutState | undefined;
  /** Rozliczenie z wejścia do kryjówki, pokazywane po odprawach. */
  private arrivalPayout: HideoutPayout | null = null;
  private hideoutNotice: { dispose(): void } | null = null;
  private incomeAgeS = 0;
  /** Ostatnio kupiona placówka: po zamknięciu makiety scena wczytuje się z nową salą. */
  private built: string | null = null;
  /** Placówka pokazywana po wczytaniu z `?built=<id>` i miejsce gracza przed nią. */
  private reveal: { id: string; x: number; z: number } | null = null;
  /** Poziom kryjówki, z którym wczytano układ (w debugu także z `?upgrades=`). */
  private level = 1;
  /** Odliczanie do komentarza po zakupie (s); `null` = nic nowego. */
  private builtRemarkS: number | null = null;
  /** Strażnicy, którzy już się odezwali w czasie tej wizyty, i przerwa do następnego (s). */
  private readonly greeted = new Set<string>();
  private greetPauseS = 0;
  /** Słowa rzucane w przejściu w bieżącym progu poważania i ile ich jeszcze padnie w tej wizycie. */
  private greetLines: { npc: string; text: string }[] = [];
  private greetsLeft = 0;
  private lastSave: Promise<void> = Promise.resolve();
  /** Zapisy meta-progresu, które jeszcze trwają (zapytanie `savePending`). */
  private pendingSaves = 0;
  /** Ostatni zapis się nie udał: zmiany są tylko w pamięci, do następnego udanego zapisu. */
  private unsaved = false;
  /** Wyjście z kryjówki czeka na zapis. */
  private leaving = false;
  private readonly params: URLSearchParams;
  private readonly navigate: (url: string) => void;
  private readonly loadModels: boolean;
  private readonly screensOption: HubScreens | undefined;
  private readonly options: HubSceneOptions;
  private metaStore: SaveStore | null = null;
  private meta!: MetaManager;
  private metaBar: MetaBar | null = null;
  private rewardChoice: RewardChoiceHandle | null = null;
  private guide: HubGuide | null = null;
  private guideTarget: HubGuideTarget | null | undefined;
  private guideBusy = false;
  private screens!: HubScreens;
  private prompt: HubPrompt | null = null;
  private dialogUi: HubDialog | null = null;
  private hubMap: HubMapView | null = null;
  private npcTexts!: NpcTexts;
  private dialogue!: NpcDialogue;
  private npcs?: HubNpcs;
  private readonly npcStates: NpcRuntime[] = [];
  private readonly npcById = new Map<string, NpcRuntime>();
  private npcTargets: { id: string; focus: ReturnType<typeof npcFocusBox> }[] =
    [];
  private readonly npcBodies: {
    state: NpcRuntime;
    body: RigidBody;
    height: number;
    translation: Vec3;
  }[] = [];
  private props!: HubProps;
  private looks!: HubLooks;
  private propView?: HubPropView;
  private toys?: HubToys;
  private toyRng!: Rng;
  private favors: HubFavors | null = null;
  private favorsView: HubFavorsView | null = null;
  private favorsUi: HubFavorsUi | null = null;
  private favorTargets: FavorTarget[] = [];
  private favorTargetIds: ReadonlySet<string> = new Set();
  private favorsSaved = true;
  private mapWasOpen = false;
  private readonly traceTurns = new Map<string, number>();
  private readonly favorNotes = () => ({
    open: this.favors?.notes() ?? [],
    finished: this.favors?.finished.map(({ title }) => title) ?? [],
  });
  private readonly isWaiting = (id: string): boolean =>
    this.isArrivalPending(id) || (this.favors?.waitsFor(id) ?? false);
  private warmth?: HubWarmth;
  private chatter!: HubChatter;
  private powerDip!: HubPowerDip;
  private roomView: HubRoomView | null = null;
  private dialogs?: HTMLCollectionOf<HTMLDialogElement>;
  /** Tłum Kamiennej Dolnej i stan osobowy ruchu, od którego zależy jego liczebność. */
  private crowd: HubCrowdLife | null = null;
  private headcount = 0;
  private nightTrain: HubNightTrain | null = null;
  private nightTrainView: HubNightTrainView | null = null;
  private ferry: HubFerry | null = null;
  private ferryView: HubFerryView | null = null;
  private ferryStack: Collider | null = null;
  private concert: HubConcert | null = null;
  private musician: HubMusician | null = null;
  private hubEvents!: HubEvents;
  private dipRng!: Rng;
  private greetings!: HubGreetings;
  private arrival: HubArrival | null = null;
  private arrivalElapsedS = 0;
  private arrivalPending = false;
  private chatterUi: HubChatterUi | null = null;
  private shift: HubShift = 'evening';
  private shiftUi: HubShiftUi | null = null;
  private chronicle: readonly ChronicleEntry[] = [];
  private shiftAgeS = 0;
  /** Czas od położenia się spać (s); null = gracz nie śpi. */
  private napS: number | null = null;
  private napDone = false;
  private napBed: string | null = null;
  private naps!: HubNaps;
  private talk: {
    line: NpcLine;
    remainingS: number;
    anywhere: boolean;
  } | null = null;
  private ctx!: GameContext;
  private rapier!: Awaited<ReturnType<typeof initPhysics>>;
  private world!: World;
  /** Wysokość górnej krawędzi bloku nad podłogą (m) wg uchwytu kolidera; przesłaniają tylko wysokie bloki. */
  private readonly blockTops = new Map<number, number>();
  private entities!: EntityRegistry;
  private playerId!: EntityId;
  private player!: PlayerController;
  private legs?: FppLegs;
  private previous!: PlayerState;
  /** Debug (`hub blade off`): kadry bez ostrza do przeglądu mapy. */
  private bladeHidden = false;
  private cutaway!: HubCutaway;
  private body?: ThirdPersonBody;
  private shotCameraPose?: ReturnType<typeof shotCamera>;
  private renderedCutawayTime = 0;
  private fpsCamera!: FpsCamera;
  private fppView!: FppViewModel;
  private stations!: HubStations;
  private markers?: HubStationMarkers;
  private atmosphere?: SceneAtmosphere;
  private dressing?: CityDressing;
  private ambience?: HideoutAmbience;
  private decor?: HubDecor;
  private soundscape?: HubSoundscape;
  private fauna?: HubFauna;
  private kidsCat?: KidsCatEncounter;
  private readonly root = new Group();
  private readonly lights = createStyleLights();
  private readonly geometries = new Set<BufferGeometry>();
  private readonly off: (() => void)[] = [];
  private pendingLook: { yaw: number; pitch: number } | null = null;
  private discardInteractAfterClose = false;
  private lookScale = 1;
  private turnstiles: HubTurnstiles | null = null;
  private turnstilesView: HubTurnstilesView | null = null;
  private starsView: HubStarsView | null = null;
  private mentorView: HubMentorView | null = null;
  private starsS = 0;
  /** Ostatnie wychylenie gałki pada przy automacie (−1, 0, 1). */
  private arcadeTilt = 0;
  /** Siedzisko, na którym gracz siedzi; `seatPose` zostaje do końca powrotu kamery. */
  private seat: HubPropDef | null = null;
  /** Księga Klasera otwarta ze stołu w kryjówce (ten sam dialog co zakładka w warsztacie). */
  /** Otwarta księga: Klaser legend albo kronika stacji. */
  private book: Pick<KlaserHandle, 'root' | 'close'> | null = null;
  private seatPose: HubPropDef | null = null;
  private seatBlend = 0;
  private previousSeatBlend = 0;
  private readonly isArrivalPending = (id: string): boolean =>
    this.arrival?.isPending(id) === true;
  private disposed = false;

  constructor(options: HubSceneOptions = {}) {
    this.layout = options.layout ?? loadHubLayout(hideoutData);
    this.params =
      options.params ??
      new URLSearchParams(
        typeof location === 'undefined' ? '' : location.search,
      );
    this.navigate = options.navigate ?? ((url) => location.assign(url));
    this.loadModels = options.loadModels ?? true;
    this.screensOption = options.screens;
    this.options = options;
  }

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    this.cutaway = new HubCutaway(ctx.tuning.hub.cutaway);
    if (typeof window !== 'undefined') {
      const skip = (event: KeyboardEvent) => {
        if (
          event.code === 'Escape' &&
          this.talk &&
          !document.querySelector('dialog[open]')
        ) {
          event.preventDefault();
          event.stopImmediatePropagation();
          this.endTalk();
          return;
        }
        if (
          event.code === 'Escape' &&
          this.cutaway.active &&
          !document.querySelector(
            '.debug-console:not([hidden]), .pause-menu[open]',
          )
        ) {
          event.preventDefault();
          event.stopImmediatePropagation();
          this.cutaway.skip();
        }
      };
      window.addEventListener('keydown', skip, true);
      this.off.push(() => window.removeEventListener('keydown', skip, true));
    }
    this.metaStore = this.options.metaStore ?? createIndexedDbSaveStore();
    const store = this.metaStore;
    this.meta = await loadMetaManager(store, ctx.bus);
    const missionSave = await store.loadMission?.().catch((error: unknown) => {
      console.warn('Nie można odczytać misji.', error);
      return null;
    });
    if (this.disposed) return;
    this.arrivalPayout = this.collectIncome();
    this.expandLayout();
    this.screens =
      this.screensOption ??
      new HtmlHubScreens(undefined, {
        panels: this.options.panels ?? DEFAULT_PANELS,
        host: {
          manager: this.meta,
          missionSave,
          debug: ctx.debug,
          weeklyBest: (key) =>
            store.endless?.loadBest(key) ?? Promise.resolve(null),
          freeplayBest: () =>
            store.endless?.loadBest('freeplay') ?? Promise.resolve(null),
          save: (draft) => this.saveMeta(draft),
          navigate: (url) =>
            this.go(new URLSearchParams(url.replace(/^\?/, ''))),
        },
      });
    if (this.options.metaBar ?? this.screensOption === undefined)
      this.metaBar = createMetaBar(this.meta, ctx.bus);
    if (this.screensOption === undefined) {
      this.prompt = new HubPrompt();
      this.guide = new HubGuide();
      this.dialogUi = new HubDialog();
    }
    this.hubMap =
      this.options.hubMap ??
      (this.screensOption === undefined
        ? new HubMap(this.layout, undefined, (station) =>
            this.stations.open(station),
          )
        : null);
    const loadedTexts = loadNpcTexts(
      this.options.npcTexts ?? npcTextData,
      this.layout.npcs ?? [],
    );
    assertCampaignMissions(
      this.layout,
      loadedTexts,
      new Set([
        ...missionDefinitions.keys(),
        ...hubFavorTexts.favors.map(({ id }) => favorToken(id)),
      ]),
    );
    const favorProgress = this.favorProgress();
    const completed = new Set([
      ...this.campaignCompleted(),
      ...(this.meta.state.sideMissions?.completed ?? []),
      ...doneFavorTokens(favorProgress),
    ]);
    this.layout = applyHubCampaign(this.layout, completed);
    this.naps = this.options.naps ?? createHubNaps();
    this.shift = this.currentShift();
    this.layout = applyHubShift(this.layout, this.shift);
    this.npcTexts = applyShiftTexts(
      applyExpansionTexts(
        applyCampaignTexts(loadedTexts, completed),
        this.layout,
        this.level,
      ),
      this.layout,
      this.shift,
    );
    // Układy testowe mają własnych mieszkańców i nie znają poziomu gracza.
    if (this.layout.id === 'hideout') {
      const { level } = this.meta;
      const records = this.meta.state.hubRecords ?? {};
      this.npcTexts = applyMentorTexts(
        applyRespectTexts(
          this.npcTexts,
          this.layout.npcs ?? [],
          level,
          records,
        ),
        level,
        records[MENTOR_RECORD] ?? 0,
      );
      this.greetLines = respectGreets(respectTier(level));
      this.greetsLeft = ctx.tuning.hub.respectGreetsPerVisit;
    }
    if (this.layout.id === 'hideout' && this.screensOption === undefined)
      this.shiftUi = new HubShiftUi(
        this.revealCaption() ??
          this.respectCaption() ??
          hubShiftTexts.get(this.shift)!,
      );
    if (this.screensOption === undefined)
      this.chatterUi = new HubChatterUi(this.layout.npcs ?? [], this.npcTexts);
    // Walidacja względem danych gry; sceny testowe z własnymi NPC po prostu pomijają wpisy bez NPC.
    this.hubEvents = loadHubEvents(
      eventData,
      new Set([...npcTextData.npcs.map(({ id }) => id), ...expansionNpcIds]),
    );
    const talkRng = ctx.rng.fork('hub-talk-start');
    this.dialogue = new NpcDialogue(this.npcTexts.npcs, (_id, count) =>
      talkRng.int(0, count - 1),
    );
    this.greetings = this.options.greetings ?? createHubGreetings();
    this.setArrival(hubArrivalContext(this.meta.state, this.greetings.last()));
    this.rapier = await initPhysics();
    if (this.disposed) return;
    this.world = new this.rapier.World({
      x: 0,
      y: ctx.tuning.physics.gravity,
      z: 0,
    });
    this.entities = new EntityRegistry(ctx.bus);
    this.pendingLook = this.spawnLook();
    const floorY = this.layout.playerSpawn.y;
    this.atmosphere = new SceneAtmosphere(
      three,
      this.layout.theme,
      this.layout.id,
      floorY,
      undefined,
      worldEnvelope(this.layout.blocks, this.layout.playerSpawn),
      ctx.camera,
    );
    // Motyw przywraca `SceneAtmosphere.dispose`, więc pora może go tu przyciemnić.
    if (this.layout.id === 'hideout') {
      const { hemi, render } = hubShifts.get(this.shift)!;
      ctx.tuning.render.hemiIntensity *= hemi;
      Object.assign(ctx.tuning.render, render);
    }
    three.add(this.root);
    this.root.add(this.lights);
    // Bryły, modele i dekoracje scalane razem: ten sam materiał z różnych korzeni to jedna siatka na komórkę.
    const staticWorld = new Group();
    staticWorld.name = 'static-world';
    this.root.add(staticWorld);
    await this.buildBlocks(staticWorld);
    if (this.disposed) return;
    const staticDecor = new Group();
    staticDecor.name = 'static-decor';
    staticWorld.add(staticDecor);
    addBulletBlockers(
      this.world,
      this.layout.decor,
      ctx.tuning.physics.bulletBlockerMinThicknessM,
      this.layout.setPieces,
      this.layout.signs,
    );
    await loadDecor(staticDecor, this.layout.decor, this.loadModels);
    if (this.disposed) return;
    const batch = {
      cellSize: HUB_BATCH_CELL_M,
      triangleBudget: ctx.tuning.arena.batchTriangleBudget,
    };
    if (this.layout.rooms?.length) {
      this.roomView = new HubRoomView(this.layout.rooms);
      this.root.add(this.roomView.root);
      this.roomView.collect(staticWorld.children);
      // Pomieszczenie znika w całości, więc wystarczy jedna siatka na materiał. Długa Kuźnia
      // ze śluzą dzieli się na części, żeby nie rysować jej za plecami gracza.
      this.roomView.groups.forEach((group, i) => {
        const { x0, x1, z0, z1 } = this.layout.rooms![i]!.rect;
        batchStaticGeometry(
          group,
          this.geometries,
          Math.max(x1 - x0, z1 - z0) > LONG_ROOM_M ? LONG_ROOM_BATCH : {},
        );
      });
      for (const group of this.roomView.borders)
        batchStaticGeometry(group, this.geometries, batch);
    }
    batchStaticGeometry(staticWorld, this.geometries, batch);
    this.roomView?.track([
      staticWorld,
      ...this.roomView.groups,
      ...this.roomView.borders,
    ]);
    freezeStatic(staticWorld);
    if (this.roomView) freezeStatic(this.roomView.root);
    poolStaticMeshes(
      [
        staticWorld,
        ...(this.roomView?.groups ?? []),
        ...(this.roomView?.borders ?? []),
      ],
      this.geometries,
    );
    if (this.layout.id === hideoutAmbience.layoutId)
      this.ambience = new HideoutAmbience(this.root, ctx);
    const dressed = this.root.children.length;
    this.dressing = new CityDressing(
      this.root,
      this.ambience?.dressingLayout(this.layout) ?? this.layout,
      this.atmosphere.theme,
      floorY,
      this.layout.id,
    );
    this.decor = new HubDecor(
      this.layout.panels ?? [],
      this.layout.stations,
      this.layout.fires ?? [],
      ctx.tuning.hub,
      this.layout.neonTexts ?? [],
      `${this.layout.id}:labels`,
    );
    this.root.add(this.decor.root);
    this.roomView?.trackLoose(this.root.children.slice(dressed));
    this.addScreenViews();
    if (this.loadModels)
      await Promise.all(this.screenViews.map(({ view }) => view.load()));
    if (this.disposed) return;
    this.root.add(
      (this.markers = new HubStationMarkers(this.layout.stations, floorY)).root,
    );
    this.props = new HubProps(
      this.layout.props ?? [],
      ctx.tuning.hub,
      ctx.bus,
      ctx.rng.fork('hub-props'),
      hubPropTextsSchema.parse(propTextData),
    );
    this.looks = new HubLooks(
      hubLooks,
      this.shift,
      completed,
      this.meta.state.stats,
    );
    this.chronicle = chroniclePages(hubChronicle.entries, completed);
    this.toyRng = ctx.rng.fork('hub-toys');
    this.toys = new HubToys(
      this.layout,
      this.root,
      ctx.tuning.hub,
      this.toyRng,
      ctx.bus,
      this.props.texts.knives,
      completed,
      this.meta.state.hubRecords?.knives,
      this.meta.state.hubRecords?.arcade,
    );
    this.buildTurnstiles(completed);
    if (this.layout.id === hideoutAmbience.layoutId) {
      this.starsView = new HubStarsView(
        completed,
        ctx.rng.fork('hub-stars'),
        ctx.tuning.hub,
      );
      this.root.add(this.starsView.root);
      this.mentorView = HubMentorView.create(
        this.layout,
        powerShop.size,
        ctx.rng.fork('hub-mentor'),
        ctx.tuning.hub,
      );
      if (this.mentorView) this.root.add(this.mentorView.root);
      this.tuneForks();
    }
    if (this.loadModels)
      await Promise.all([
        this.turnstilesView?.load(),
        this.mentorView?.load(),
        this.toys.knivesView?.load(),
        this.toys.puppetsView?.load(),
        this.toys.rideView?.load(this.root),
      ]);
    if (this.disposed) return;
    this.propView = new HubPropView(this.props, ctx.tuning.hub);
    this.root.add(this.propView.root);
    if (this.screensOption === undefined) this.warmth = new HubWarmth();

    this.buildNpcs();
    if (this.layout.favors) await this.buildFavors(completed, favorProgress);
    if (this.disposed) return;
    const speakerPositions = new Map(
      this.npcStates.map((state) => [state.def.id, state.position]),
    );
    for (const [voice, host] of Object.entries(
      this.npcTexts.radioVoices ?? {},
    )) {
      const position = speakerPositions.get(host);
      if (position) speakerPositions.set(voice, position);
    }
    this.chatter = new HubChatter(
      this.npcTexts.conversations ?? [],
      speakerPositions,
      ctx.tuning.hub,
      ctx.bus,
    );
    this.powerDip = new HubPowerDip(
      ctx.rng.fork('hub-power-dip'),
      ctx.tuning.hub,
      ctx.bus,
    );
    this.dipRng = ctx.rng.fork('hub-power-dip-comment');
    if (this.loadModels)
      await Promise.all([this.npcs?.load(), this.crowd?.load()]);
    if (this.disposed) return;

    this.playerId = this.entities.create('player', 'player');
    const settings = loadSettings();
    this.lookScale =
      ctx.tuning.player.lookSensitivity * settings.mouseSensitivity;
    this.player = new PlayerController(
      this.playerId,
      this.world,
      ctx,
      this.spawnPosition(),
      settings,
    );
    this.entities.bindCollider(this.playerId, this.player.colliderHandle);
    this.wakeInBed();
    this.startAtStation();
    this.previous = this.player.getState();
    this.fpsCamera = new FpsCamera(ctx.tuning, this.playerId, ctx.bus);
    ctx.audio?.setFloors(this.layout.blocks);
    if (ctx.camera && this.loadModels) {
      this.legs = new FppLegs(three, ctx.tuning);
      this.body = new ThirdPersonBody(three, ctx.tuning.hub);
      await this.body.load();
      if (this.disposed) return;
    }
    this.fppView = new FppViewModel(ctx.bus, this.playerId, {
      tuning: ctx.tuning,
    });
    await this.fppView.load(this.loadModels);
    if (this.disposed) {
      this.fppView.dispose();
      return;
    }
    this.root.add(this.fppView.root);

    this.stations = new HubStations(
      this.layout.stations.map(({ id, position, radius }) => ({
        id,
        position,
        radius,
      })),
      ctx.bus,
    );
    this.off.push(
      ctx.bus.on('hub_prop_used', ({ prop, kind }) =>
        this.onPropUsed(prop, kind),
      ),
      ctx.bus.on('hideout_upgraded', ({ facility }) => {
        this.built = facility;
      }),
      ctx.bus.on('hub_station_opened', ({ station }) =>
        this.showStation(station),
      ),
      ...META_EVENTS.map((name) =>
        ctx.bus.on(name, () => this.screens.refresh?.()),
      ),
    );
    this.off.push(
      ...(['unlock_purchased', 'power_upgraded'] as const).map((name) =>
        ctx.bus.on(name, () => {
          this.mentorView?.pulse();
          this.tuneForks();
        }),
      ),
    );
    this.registerCommands();
    this.fauna = new HubFauna(ctx, this.root, this.layout, () =>
      this.player.getState(),
    );
    if (this.loadModels) await this.fauna.load();
    if (this.disposed) return;
    if (this.fauna.runtime.cat)
      this.kidsCat = new KidsCatEncounter(
        this.npcStates,
        this.fauna.runtime.cat,
        this.fauna.runtime.ground,
        ctx.tuning.hub,
      );
    if (this.layout.id === 'hideout' && this.shift === 'night') {
      this.nightTrain = new HubNightTrain(
        ctx.rng.fork('hub-night-train'),
        ctx.tuning.hub,
        ctx.bus,
      );
      this.nightTrainView = new HubNightTrainView(
        this.nightTrain,
        ctx.tuning.hub,
      );
      this.root.add(this.nightTrainView.root);
      if (this.loadModels) await this.nightTrainView.load();
      if (this.disposed) return;
    }
    if (this.layout.id === 'hideout') {
      const water = this.layout.setPieces?.find(
        ({ kind }) => kind === 'waterSurface',
      );
      if (this.shift === 'dawn' && water)
        this.ferry = new HubFerry(
          water.position.y,
          ctx.tuning.hub,
          ctx.rng.fork('hub-ferry'),
          ctx.bus,
        );
      this.ferryView = new HubFerryView(this.ferry, ctx.tuning.hub);
      this.root.add(this.ferryView.root);
      if (this.loadModels) await this.ferryView.load();
      if (this.disposed) return;
    }
    await this.buildConcert();
    if (this.disposed) return;
    this.soundscape = new HubSoundscape(
      ctx,
      this.root,
      this.layout,
      this.fauna.sources,
      this.layout.id === 'hideout'
        ? { ...hubShifts.get(this.shift)!.sounds, ...this.crowdLoudness() }
        : {},
      this.concert?.stage ?? null,
    );
    await ctx.audio?.prepareAmbience();
    if (this.disposed) return;
    this.gateRooms();
    this.world.step();
    this.render(1);
    const openDebrief = (): void => {
      const debriefId = this.meta.state.campaign.pendingDebrief;
      const mission = debriefId ? missionDefinitions.get(debriefId) : undefined;
      if (
        mission &&
        !this.disposed &&
        typeof document !== 'undefined' &&
        this.screensOption === undefined
      ) {
        this.off.push(
          showDebrief(mission, async () => {
            this.meta.clearDebrief();
            await this.saveMeta().catch((error: unknown) => {
              this.reportSaveError('debrief', error);
              throw error;
            });
            this.reportIncome();
          }),
        );
      } else this.reportIncome();
    };
    // Nieodebrana nagroda po runie czeka przed wszystkim innym (odprawa po niej).
    if (this.openRewardChoice(openDebrief)) return;
    openDebrief();
  }

  /** Wszystko, co stoi w jednym pomieszczeniu, rysuje się tylko razem z nim. */
  private gateRooms(): void {
    const own = new Set<Object3D | undefined>([
      this.roomView?.root,
      this.npcs?.root,
      this.crowd?.root,
      this.fppView.root,
      this.lights,
    ]);
    // Statyczne siatki mają własne pudełka, zwierzęta chodzą między salami, a ekrany i drony sal
    // chowa `screenViews` według pokoju: dron jeszcze bez modelu i pozycji trafiał do hali i znikał na stałe.
    const skip = new Set([
      'static-world',
      'hub-fauna',
      'hub-train-dust',
      'hub-expansion',
    ]);
    const movers = [
      this.root.getObjectByName('hub-boats'),
      this.ferryView?.root,
      this.nightTrainView?.root,
    ].filter((object) => object !== undefined);
    this.roomView?.gate(
      this.root.children.filter(
        (child) => !own.has(child) && !skip.has(child.name),
      ),
      movers,
    );
  }

  /** Dopisuje dochód za czas od ostatniego rozliczenia i zapisuje go; `null`, gdy nic nie przybyło. */
  private collectIncome(time?: {
    playMs: number;
    awayMs: number;
  }): HideoutPayout | null {
    if (!this.metaStore || (!time && typeof localStorage === 'undefined'))
      return null;
    // Po błędzie odczytu nie znamy placówek gracza: zegar czeka na odświeżenie strony.
    if (isMetaUnreadable(this.metaStore)) return null;
    if (hideoutIncome(this.meta.state.hideout).play <= 0) {
      // Bez placówek przepada tylko zmierzony czas, żeby pierwszy zakup nie płacił wstecz.
      // Zapisu nie ruszamy: nieczytelny stan meta musi zostać nietknięty.
      if (!time) takeIdleTime();
      return null;
    }
    const spent = time ?? takeIdleTime();
    const payout = this.meta.collectHideout(spent);
    if (!payout) return null;
    this.saveMeta().catch((error: unknown) => {
      // Odrzucony stan już się nie zapisze, więc czas wraca dla karty z aktualnym postępem.
      // Po zwykłym błędzie dochód zostaje w stanie i pójdzie z ponowieniem.
      if (!time && error instanceof SaveRefusedError) returnIdleTime(spent);
      this.reportSaveError('income', error);
    });
    return payout.total > 0 ? payout : null;
  }

  /** Napis po zakupie: nazwa sali, jej stopień i poziom kryjówki. */
  private revealCaption(): { clock: string; caption: string } | null {
    if (!this.reveal) return null;
    const facility = hideoutUpgrades.facilities.find(
      ({ id }) => id === this.reveal!.id,
    );
    const copy =
      hideoutText.facilities[
        this.reveal.id as keyof typeof hideoutText.facilities
      ];
    const { hideout } = this.meta.state;
    if (!facility || !copy) return null;
    const level = hideoutLevel(hideout);
    return {
      clock: copy.name,
      caption: [
        copy.tiers[hideoutTier(hideout, facility) - 1]?.name,
        format(hideoutText.panel.level, { level }),
        hideoutText.levels[level - 1],
      ]
        .filter(Boolean)
        .join(' · '),
    };
  }

  /** Napis przy pierwszym wejściu z nowym progiem poważania; obcego nikt nie zapowiada. */
  /** Kamertony na warsztacie Seweryna pokazują, które spelle gracz zna i jak dobrze. */
  private tuneForks(): void {
    this.mentorView?.setLevels(
      [...powerShop.keys()].map((id) => this.meta.powerLevel(id)),
    );
  }

  private respectCaption(): { clock: string; caption: string } | null {
    const tier = respectTier(this.meta.level);
    if (tier <= (this.meta.state.hubRecords?.[RESPECT_RECORD] ?? 0))
      return null;
    this.meta.setHubRecord(RESPECT_RECORD, tier);
    this.storeMeta('respect');
    const { title, caption } = hubRespect.tiers[tier]!;
    return { clock: title, caption };
  }

  /**
   * Jedyna droga zapisu meta w kryjówce: zapisy idą po kolei, a każdy obejmuje cały bieżący stan,
   * więc następny udany zabiera ze sobą zmiany po nieudanym.
   */
  private saveMeta(
    draft: MetaManager = this.meta,
    write = () => saveMetaManager(this.metaStore!, draft),
  ): Promise<void> {
    this.pendingSaves++;
    this.lastSave = write()
      .then(
        () => {
          if (this.unsaved) dismissSaveWarning();
          this.unsaved = false;
        },
        (error: unknown) => {
          this.unsaved = true;
          throw error;
        },
      )
      .finally(() => {
        this.pendingSaves--;
      });
    return this.lastSave;
  }

  /** Zapis w tle, bez ekranu, który pokazałby błąd: o niepowodzeniu mówi komunikat o zapisie. */
  private storeMeta(what: string): void {
    if (!this.metaStore) return;
    this.saveMeta().catch((error: unknown) =>
      this.reportSaveError(what, error),
    );
  }

  private reportSaveError(what: string, error: unknown): void {
    console.error('Zapis kryjówki', what, error);
    if (!(error instanceof SaveRefusedError))
      showSaveWarning(saveWarnings.failed);
  }

  /** Czeka na trwające zapisy i raz ponawia nieudany. */
  private async flushSaves(): Promise<void> {
    while (this.pendingSaves > 0) await this.lastSave.catch(() => undefined);
    if (this.unsaved)
      await this.saveMeta().catch((error: unknown) =>
        this.reportSaveError('leave', error),
      );
  }

  beforeLeave(): Promise<void> {
    return this.flushSaves();
  }

  /** Zmiana sceny przeładowuje stronę i przerywa trwające zapisy, więc najpierw na nie czeka. */
  private leave(url: string): void {
    if (this.pendingSaves === 0 && !this.unsaved) {
      this.navigate(url);
      return;
    }
    if (this.leaving) return;
    this.leaving = true;
    void settled(
      this.flushSaves(),
      this.ctx.tuning.run.rewardSaveTimeoutS,
    ).then(() => {
      this.leaving = false;
      if (!this.disposed) this.navigate(url);
    });
  }

  /** Zapamiętuje usłyszane wspomnienie mentora i kwestię o graczu, żeby nie wracały jako nowe. */
  private rememberLine({ id, line }: NpcLine): void {
    const { level } = this.meta;
    const records = this.meta.state.hubRecords ?? {};
    const own = respectLine(id, respectTier(level));
    const [key, value] =
      id === mentorTexts.npc
        ? [MENTOR_RECORD, memoryHeard(level, line)]
        : [respectRecord(id), own?.text === line ? own.tier + 1 : null];
    if (value === null || value <= (records[key] ?? 0)) return;
    this.meta.setHubRecord(key, value);
    this.storeMeta('talk');
  }

  /** Raport po dłuższej nieobecności, krótki komunikat po samej wyprawie. */
  private reportIncome(): void {
    const payout = this.arrivalPayout;
    this.arrivalPayout = null;
    if (
      !payout ||
      this.disposed ||
      typeof document === 'undefined' ||
      this.screensOption !== undefined
    )
      return;
    this.hideoutNotice?.dispose();
    const minAwayMs = this.ctx.tuning.hub.hideoutReportMinAwayMin * 60_000;
    if (payout.awayMs < minAwayMs || payout.away <= 0) {
      this.hideoutNotice = showHideoutToast(payout.total);
      return;
    }
    const rng = this.ctx.rng.fork(`hideout-report:${payout.total}`);
    this.hideoutNotice = showHideoutReport({
      payout,
      level: hideoutLevel(this.meta.state.hideout),
      line: (count) => rng.int(0, count - 1),
      onClose: () => {
        this.hideoutNotice = null;
        this.discardInteractAfterClose = true;
        this.ctx.resume?.();
      },
    });
  }

  /** Sale z meta albo w debugu `?upgrades=all|id:stopień,…` (bez zapisu); `?built=<id>` ustawia gracza przed salą. */
  private expandLayout(): void {
    const { facilities } = hideoutUpgrades;
    const override = this.ctx.commands ? this.params.get('upgrades') : null;
    let state = this.meta.state.hideout;
    if (override !== null) {
      const wanted = new Map(
        override.split(',').map((entry) => {
          const [id, tier] = entry.split(':');
          return [id, Number(tier ?? 3)] as const;
        }),
      );
      const all = override === 'all' ? Infinity : 0;
      state = {
        tiers: Object.fromEntries(
          facilities.map(({ id, tiers }) => [
            id,
            Math.max(0, Math.min(tiers.length, wanted.get(id) ?? all) || 0),
          ]),
        ),
        carry: 0,
        earned: this.meta.state.hideout?.earned ?? 0,
      };
      this.previewHideout = state;
    }
    this.level = hideoutLevel(state);
    const strength = this.ctx.commands ? this.params.get('strength') : null;
    this.headcount =
      strength === null
        ? HubCrowdLife.headcountFor({
            playerLevel: this.meta.level,
            hideoutLevel: this.level,
            missions: this.campaignCompleted().size,
          })
        : Math.max(0, Number(strength) || 0);
    this.layout = applyHubExpansion(this.layout, state, this.headcount);
    const built = this.params.get('built');
    const view = built === null ? undefined : hubExpansion.reveal[built];
    if (
      view &&
      this.layout.id === hubExpansion.layoutId &&
      (state?.tiers[built!] ?? 0) > 0
    ) {
      this.layout.playerSpawn = {
        x: view.x,
        y: this.layout.playerSpawn.y,
        z: view.z,
      };
      this.layout.playerSpawnYawDeg = view.yawDeg;
      this.reveal = { id: built!, x: view.x, z: view.z };
      this.builtRemarkS = this.ctx.tuning.hub.builtRemarkDelayS;
    }
  }

  /** Jeden widok ekranów na pomieszczenie: niewidoczna sala ich nie odświeża. */
  private addScreenViews(): void {
    const groups = new Map<
      string | null,
      { screens: HubScreenDef[]; flyers: HubFlyerDef[] }
    >();
    const group = ({ x, z }: { x: number; z: number }) => {
      const id = hubRoomAt(this.layout.rooms ?? [], x, z)?.id ?? null;
      const found = groups.get(id) ?? { screens: [], flyers: [] };
      groups.set(id, found);
      return found;
    };
    for (const def of this.layout.screens ?? [])
      group(def.position).screens.push(def);
    for (const def of this.layout.flyers ?? [])
      group(def.center).flyers.push(def);
    for (const [room, { screens, flyers }] of groups) {
      const view = new HubExpansionView(
        screens,
        flyers,
        this.ctx.tuning.hub,
        () => {
          const hideout = this.previewHideout ?? this.meta.state.hideout;
          return {
            earned: hideout?.earned ?? 0,
            perHour: hideoutIncome(hideout).play,
            level: this.level,
          };
        },
        this.reveal,
      );
      this.screenViews.push({ room, view });
      this.root.add(view.root);
    }
  }

  /** Nakładka wyboru nagrody po runie, gdy w meta czeka niewybrany wybór. */
  private openRewardChoice(after?: () => void): boolean {
    this.rewardChoice?.dispose();
    this.rewardChoice = null;
    const pending = this.meta.pendingRewardChoice;
    if (
      !pending ||
      this.disposed ||
      typeof document === 'undefined' ||
      this.screensOption !== undefined
    )
      return false;
    this.rewardChoice = showRunRewardChoice({
      exchange: () => ({
        manager: this.meta,
        save: (draft) => saveMetaManager(this.metaStore!, draft),
      }),
      ...pending,
      claim: async (card) => {
        await this.saveMeta(this.meta, () =>
          claimRewardAndSave(
            this.metaStore!,
            this.meta,
            pending.runId,
            card.id,
          ),
        );
        // Zapis w tle zlecony w trakcie odbioru nie znał jeszcze karty.
        this.storeMeta('reward');
        this.metaBar?.refresh();
        this.screens.refresh?.();
        this.rewardChoice = null;
        // Trudny run: od razu drugi wybór, dopiero potem reszta wejścia do kryjówki.
        if (!this.openRewardChoice(after)) after?.();
      },
    });
    return true;
  }

  // ----------------------------------------------------------------- budowa

  /** Bryły, beczki i modele `city_*` są statyczne: scala je `init` po materiale (jak w pokojach). */
  private async buildBlocks(staticWorld: Group): Promise<void> {
    const blocks = new Group();
    blocks.name = 'static-blocks';
    const models = new Group();
    models.name = 'static-models';
    staticWorld.add(blocks, models);
    const ceilings = ceilingGroup(this.root, this.layout.blocks);
    const solids = this.layout.blocks.concat(
      this.layout.campaignFurniture ?? [],
    );
    const seams = separateSeams(solids);
    await Promise.all(
      solids.map(
        async (
          {
            size,
            position,
            model,
            material,
            interactive,
            yaw,
            shape,
            rotation,
            ceiling,
            visible,
          },
          index,
        ) => {
          const quaternion = blockQuaternion(rotation);
          const collider = this.world.createCollider(
            blockCollider(
              this.rapier.ColliderDesc,
              size,
              position,
              quaternion,
              shape === 'barrel',
            ),
          );
          const matrix = new Matrix4().makeRotationFromQuaternion(
            quaternion,
          ).elements;
          const halfHeight =
            (Math.abs(matrix[1]!) * size.x +
              Math.abs(matrix[5]!) * size.y +
              Math.abs(matrix[9]!) * size.z) /
            2;
          this.blockTops.set(
            collider.handle,
            position.y + halfHeight - this.layout.playerSpawn.y,
          );
          if (visible === false) return;
          if (shape === 'barrel') {
            const barrel = new Group();
            barrel.name = 'hub:barrel';
            barrel.position.copy(position);
            const add = (
              geometry: CylinderGeometry,
              surface: 'rust' | 'metal' | 'rubber',
              y = 0,
            ): void => {
              this.geometries.add(geometry);
              const mesh = new Mesh(geometry, getMaterial(surface));
              mesh.position.y = y;
              barrel.add(mesh);
            };
            const radius = size.x / 2;
            add(
              new CylinderGeometry(radius, radius, size.y, 20, 1, true),
              'rust',
            );
            for (const y of [-0.44, -0.22, 0.22, 0.48])
              add(
                new CylinderGeometry(
                  radius * 1.03,
                  radius * 1.03,
                  size.y * 0.04,
                  20,
                  1,
                  true,
                ),
                'metal',
                size.y * y,
              );
            add(
              new CylinderGeometry(
                radius * 0.98,
                radius * 0.98,
                size.y * 0.02,
                20,
              ),
              'rubber',
              size.y * 0.36,
            );
            barrel.quaternion.copy(quaternion);
            (ceiling ? ceilings : blocks).add(barrel);
            return;
          }
          await addBlockVisual(
            {
              ...(seams.get(index) ?? { size, position }),
              model,
              rotation: quaternion,
              modelYaw: yaw,
              surface: interactive ? 'interactive' : (material ?? 'world'),
              modelMaterial: interactive ? 'interactive' : material,
            },
            ceiling ? ceilings : blocks,
            ceiling ? ceilings : models,
            this.geometries,
            this.loadModels,
            () => this.disposed,
          );
        },
      ),
    );
    if (ceilings.children.length)
      batchStaticGeometry(ceilings, this.geometries, {
        cellSize: HUB_BATCH_CELL_M,
      });
  }

  /** NPC: widok (`HubNpcs`) i collider walca, przez który gracz nie przechodzi. */
  private buildNpcs(): void {
    const defs = this.layout.npcs ?? [];
    const owners = new Map<number, string>();
    const freeFloor = createFreeFloor<string>(
      this.rapier,
      this.world,
      owners,
      (id) => id,
    );
    for (const npc of defs) {
      const state = new NpcRuntime(
        npc,
        this.ctx.tuning.hub,
        this.ctx.rng.fork(`hub-npc-idle:${npc.id}`),
        npcActivity(npc),
      );
      this.npcStates.push(state);
      this.npcById.set(npc.id, state);
      const height = npcHeight(npc);
      const collider = this.rapier.ColliderDesc.cylinder(
        height / 2,
        npcRadius(npc),
      ).setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff));
      if (npc.route) {
        const translation = {
          x: state.position.x,
          y: state.position.y + height / 2,
          z: state.position.z,
        };
        const body = this.world.createRigidBody(
          this.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
            translation.x,
            translation.y,
            translation.z,
          ),
        );
        const { handle } = this.world.createCollider(collider, body);
        owners.set(handle, npc.id);
        state.freeFloor = freeFloor;
        this.npcBodies.push({ state, body, height, translation });
      } else {
        collider.setTranslation(
          state.position.x,
          state.position.y + height / 2,
          state.position.z,
        );
        this.world.createCollider(collider);
      }
    }
    this.npcTargets = this.npcStates.map((state) => ({
      id: state.def.id,
      focus: state.focus,
    }));
    this.npcs = new HubNpcs(this.npcStates, this.ctx.tuning);
    this.root.add(this.npcs.root);
    if (this.layout.id !== hubCrowd.layoutId) return;
    this.crowd = new HubCrowdLife(
      this.rapier,
      this.world,
      this.headcount,
      this.ctx.rng.fork('hub-crowd'),
      this.ctx.tuning.hub,
      (line) => this.chatter.say(line),
      (kind, point) => this.ctx.bus.emit('hub_drill', { kind, point }),
    );
    this.root.add(this.crowd.root);
  }

  /** Postęp drobnych spraw: zapis meta albo w debugu `?favors=all|id:krok,…` (bez zapisu). */
  private favorProgress(): HubFavorProgress {
    const override = this.ctx.commands ? this.params.get('favors') : null;
    this.favorsSaved = override === null;
    if (override === null) return this.meta.state.hubFavors ?? {};
    if (override === 'all')
      return Object.fromEntries(
        hubFavorTexts.favors.map(({ id, steps }) => [id, steps.length]),
      );
    return Object.fromEntries(
      override
        .split(',')
        .filter(Boolean)
        .map((entry) => {
          const [id, step] = entry.split(':');
          return [id!, Number(step ?? 99)];
        }),
    );
  }

  private async buildFavors(
    completed: ReadonlySet<string>,
    progress: HubFavorProgress,
  ): Promise<void> {
    const t = this.ctx.tuning.hub;
    this.favors = new HubFavors(
      hubFavorTexts.favors,
      completed,
      new Map(
        this.npcStates.map(({ def }) => [def.id, def.asleep === true] as const),
      ),
      progress,
      t.favorMaxOpen,
    );
    const bag = this.layout.props?.find((p) => p.kind === 'bag');
    const pivot = bag && this.propView?.pivot(bag.id);
    const places = this.layout.favors!;
    this.favorsView = new HubFavorsView(
      places,
      this.favors,
      t,
      this.layout.setPieces?.find((p) => p.kind === 'waterSurface')?.position
        .y ?? null,
      bag && pivot
        ? { pivot, centerY: bag.focus.position.y - t.bagCeilingM }
        : null,
      this.loadModels,
    );
    this.root.add(this.favorsView.root);
    if (this.screensOption === undefined)
      this.favorsUi = new HubFavorsUi(hubFavorTexts.ui);
    this.props.bonusTrack = this.favors.isDone('walc');
    this.refreshFavorTargets();
    await this.favorsView.refresh();
  }

  private fillMapFavors(): void {
    const { favors } = this;
    if (!favors) return;
    const { ui } = hubFavorTexts;
    this.hubMap?.setFavors?.({
      title: ui.list,
      empty: ui.empty,
      summary: `${ui.done} ${favors.finished.length}/${hubFavorTexts.favors.length}`,
      items: favors.notes().map(({ title, note, target, waits }) => ({
        title,
        note: waits ? `${note} ${ui[waits]}` : note,
        at:
          ('npc' in target
            ? this.npcTargets.find(({ id }) => id === target.npc)
            : this.layout.favors?.spots.find(({ id }) => id === target.spot)
          )?.focus.position ?? null,
      })),
    });
  }

  /** Cele wskazania: punkty bieżących kroków (przed rekwizytami) i ślady z tekstem. */
  private refreshFavorTargets(): void {
    const { favors } = this;
    const places = this.layout.favors;
    if (!favors || !places) return;
    const labels = this.props.texts.labels;
    this.favorTargets = [
      ...favors.spots().flatMap(({ id, label }) => {
        const spot = places.spots.find((s) => s.id === id);
        return spot
          ? [{ id: `favor:${id}`, focus: spot.focus, label, spot: id }]
          : [];
      }),
      ...places.traces.flatMap(({ favor, step, focus }) =>
        focus &&
        (step === undefined
          ? favors.isDone(favor)
          : favors.stepOf(favor) >= step)
          ? [{ id: `trace:${favor}`, focus, label: labels.look, trace: favor }]
          : [],
      ),
    ];
    this.favorTargetIds = new Set(this.favorTargets.map(({ id }) => id));
  }

  private useFavorTarget(target: FavorTarget): boolean {
    if (!this.favors) return false;
    this.endTalk();
    this.arrivalPending = false;
    if (target.trace) {
      this.sayTrace(target.trace);
      return true;
    }
    const line = this.favors.useSpot(target.spot!);
    if (!line) return false;
    // Najpierw szafa: jej tytuł utworu ustępuje kwestii sprawy.
    if (line.phase && target.spot === JUKEBOX_FAVOR_SPOT) {
      this.props.bonusTrack = true;
      const jukebox = this.layout.props?.find((p) => p.kind === 'jukebox');
      if (jukebox)
        this.props.playTrack(
          jukebox.id,
          this.props.texts.jukebox.tracks.length,
        );
    }
    this.chatter.say({
      conversation: target.id,
      npc: line.name!,
      text: line.text,
    });
    this.advanceFavor(line);
    return true;
  }

  private sayTrace(favor: string): void {
    const trace = hubFavorTexts.favors.find((f) => f.id === favor)?.trace;
    if (!trace) return;
    const turn = this.traceTurns.get(favor) ?? 0;
    this.traceTurns.set(favor, turn + 1);
    this.chatter.say({
      conversation: `trace:${favor}`,
      npc: trace.name,
      text: trace.lines[turn % trace.lines.length]!,
    });
    if (favor === BELL_FAVOR) {
      const focus = this.favorTargets.find((t) => t.trace === favor)?.focus;
      if (focus)
        this.ctx.bus.emit('hub_toy', { kind: 'bell', point: focus.position });
    }
  }

  /** Zamknięty krok: karta z notatką, model, cele wskazania i zapis. */
  private advanceFavor(line: HubFavorLine): void {
    if (!line.phase || !this.favors) return;
    const note = this.favors.notes().find(({ id }) => id === line.favor);
    const def = hubFavorTexts.favors.find(({ id }) => id === line.favor)!;
    this.ctx.bus.emit('hub_favor', {
      id: line.favor,
      step: this.favors.stepOf(line.favor),
      phase: line.phase,
    });
    this.favorsUi?.announce(
      def.title,
      note?.note ?? null,
      this.ctx.tuning.hub.favorCardS,
    );
    this.refreshFavorTargets();
    void this.favorsView?.refresh();
    if (!this.favorsSaved || !this.metaStore) return;
    this.meta.setHubFavor(line.favor, this.favors.stepOf(line.favor));
    this.storeMeta('favor');
  }

  /** Po drzemce (`?wake=<id łóżka>`) gracz wstaje przy swojej pryczy, nie na środku Kuźni. */
  private wakeInBed(): void {
    const id = this.params.get('wake');
    const wake = this.layout.props?.find((prop) => prop.id === id)?.wake;
    if (!wake) return;
    const { x, y, z } = wake.position;
    this.player.teleport({ x, y: this.spawnPosition().y + y, z });
    this.pendingLook = { yaw: (wake.yawDeg * Math.PI) / 180, pitch: 0 };
  }

  /** Powrót z próby spella (`?at=<id stacji>`): gracz staje przy stacji, twarzą do niej. */
  private startAtStation(): void {
    const id = this.params.get('at');
    const station = this.layout.stations.find((entry) => entry.id === id);
    if (!station) return;
    const { x, z } = station.position;
    const { position: focus } = station.focus;
    this.player.teleport({ ...this.spawnPosition(), x, z });
    this.pendingLook = {
      yaw: Math.atan2(x - focus.x, z - focus.z),
      pitch: 0,
    };
  }

  private spawnLook(): { yaw: number; pitch: number } | null {
    const deg = this.layout.playerSpawnYawDeg;
    return deg === undefined ? null : { yaw: (deg * Math.PI) / 180, pitch: 0 };
  }

  private spawnPosition(): Vec3 {
    const t = this.ctx.tuning.player;
    const spawn = this.layout.playerSpawn;
    return {
      x: spawn.x,
      y: spawn.y + t.capsuleHeight / 2 + t.controllerOffset,
      z: spawn.z,
    };
  }

  // ----------------------------------------------------------------- stacje

  private showStation(station: HubStationId): void {
    if (this.disposed) return;
    this.prompt?.update(null);
    this.hubMap?.close();
    this.endTalk();
    this.chatter.interrupt();
    this.screens.show(station, {
      close: () => this.closeStation(),
      ...(station === 'arena'
        ? {
            openArena: () => this.go({ scene: 'arena' }),
            openRange: () => this.go({ scene: 'range' }),
            openArenaMutators: () => this.go({ scene: 'arena-mutators' }),
            openDailyChallenge: () => this.go({ daily: '1' }),
            openEndless: () => this.go({ scene: 'endless' }),
            openFreeplay: freeplayUnlocked(this.meta.state.campaign.completed)
              ? () => this.go({ scene: 'freeplay' })
              : undefined,
          }
        : {}),
    });
  }

  private closeStation(): void {
    if (!this.stations.close()) return;
    // Podczas pauzy Input nie tworzy snapshotów: pierwszy po zamknięciu może zawierać E z nakładki.
    this.discardInteractAfterClose = true;
    this.screens.hide();
    const { built } = this;
    if (built !== null) {
      this.built = null;
      // Geometria sceny jest statyczna, więc nową salę pokazuje świeże wczytanie kryjówki.
      this.go({ scene: 'hub', built });
      return;
    }
    this.ctx.resume?.();
  }

  private eyePosition(): Vec3 {
    const state = this.player.getState();
    const t = this.ctx.tuning.player;
    return {
      ...state.position,
      y: state.position.y + state.height / 2 - (t.capsuleHeight - t.eyeHeight),
    };
  }

  private focusedTarget(): HubTarget | { kind: 'cat'; id: 'cat' } | null {
    const state = this.player.getState();
    const t = this.ctx.tuning.hub;
    const eye = this.eyePosition();
    const cat = this.fauna?.petFocus(eye);
    const props = this.layout.props ?? [];
    const direction = lookDirection(state.yaw, state.pitch);
    let ray: Ray | undefined;
    // Przesłania wyłącznie wysoka geometria (ściany, filary), nie lady, stoły i ławki.
    const occluder = (collider: { handle: number }): boolean =>
      (this.blockTops.get(collider.handle) ?? -Infinity) > t.losOccluderMinTopM;
    const passerBy = this.crowd?.target(
      eye,
      state.yaw,
      state.pitch,
      state.position.y - state.height / 2,
    );
    const target = selectHubTarget(
      this.layout.stations,
      passerBy ? [...this.npcTargets, passerBy] : this.npcTargets,
      eye,
      state.yaw,
      state.pitch,
      t.interactRangeM,
      t.focusPaddingM,
      [
        ...this.favorTargets,
        ...props,
        ...(cat ? [{ id: 'cat', focus: cat }] : []),
      ],
      ({ distanceM }) =>
        this.world.castRay(
          (ray ??= new this.rapier.Ray(eye, direction)),
          distanceM,
          true,
          undefined,
          undefined,
          undefined,
          undefined,
          occluder,
        ) !== null,
      this.favorTargetIds,
      PASSERS_BY,
    );
    return target?.kind === 'prop' && target.id === 'cat' && cat
      ? { kind: 'cat', id: 'cat' }
      : target;
  }

  private startCutaway(kind: CutawayKind) {
    if (this.cutaway.active || this.stations.opened || this.seat) return false;
    const state = this.player.getState();
    const bowl = this.layout.props?.find((p) => p.kind === 'noodles');
    const target =
      kind === 'cat'
        ? this.fauna?.runtime.cat?.position
        : bowl &&
          new Vector3()
            .copy(bowl.focus.position)
            .add(hubInteractions.soup.bowlOffset);
    if (!target) return false;
    const shot = {
      playerPos: {
        ...state.position,
        y:
          state.position.y -
          state.height / 2 -
          this.ctx.tuning.player.controllerOffset,
      },
      playerYaw: state.yaw,
      targetPos: target,
    };
    this.cutaway.start(kind, shot);
    this.shotCameraPose = undefined;
    if (kind === 'cat') this.fauna?.pet();
    this.pendingLook = null;
    return true;
  }

  private cutawaySubjects(kind: CutawayKind) {
    const head = this.body?.bone('DEF-head')?.getWorldPosition(new Vector3());
    const chest = this.body
      ?.bone('DEF-spine003')
      ?.getWorldPosition(new Vector3());
    const focus =
      kind === 'cat'
        ? this.fauna?.head?.getWorldPosition(new Vector3())
        : this.propView?.bowlCenter;
    if (!head || !chest || !focus) return;
    const obstacles = this.npcs?.shotObstacles(focus) ?? [];
    obstacles.push(
      {
        owner: 'player',
        center: head.clone().add(new Vector3(0, 0.08, 0)),
        radius: 0.1,
      },
      { owner: 'player', center: chest, radius: 0.19 },
    );
    return {
      obstacles,
      subjects: {
        head,
        chest,
        focus,
        hela:
          kind === 'noodles'
            ? this.npcs?.helaHead?.getWorldPosition(new Vector3())
            : undefined,
      },
    };
  }

  private frameCutaway(
    kind: CutawayKind,
    shot: NonNullable<HubCutaway['shot']>,
  ) {
    const frame = this.cutawaySubjects(kind);
    if (!frame) return;
    this.shotCameraPose = shotCamera(
      shot,
      kind,
      frame.subjects,
      frame.obstacles,
      (origin, dir, max) =>
        this.world.castRay(
          new this.rapier.Ray(origin, dir),
          max,
          true,
          undefined,
          interactionGroups(0xffff, CollisionGroup.World),
          undefined,
          undefined,
          (c) => this.blockTops.has(c.handle),
        )?.timeOfImpact ?? max,
      this.ctx.tuning.hub.cutaway,
    );
  }

  private propKind(id: string): HubPropDef['kind'] | null {
    return this.layout.props?.find((p) => p.id === id)?.kind ?? null;
  }

  private propLabel(id: string): string | null {
    const def = this.layout.props?.find((p) => p.id === id);
    if (def?.kind === 'chronicle' && this.chronicleUnread())
      return hubChronicle.ui.labelNew;
    return def?.label ?? null;
  }

  private useProp(id: string): boolean {
    if (this.stations.opened || this.cutaway.active) return false;
    const favor = this.favorTargets.find((t) => t.id === id);
    if (favor) return this.useFavorTarget(favor);
    const def = this.layout.props?.find((p) => p.id === id);
    if (def?.kind === 'seat' || def?.kind === 'arcade')
      return this.toggleSeat(id);
    if (def?.kind === 'klaser') return this.openKlaserBook();
    if (def?.kind === 'chronicle') return this.openChronicleBook();
    if (def?.kind === 'bed') return this.sleep(id);
    if (def?.kind === 'look') return this.look(id);
    if (def && isHubToy(def.kind)) return this.play(def);
    return this.props.use(
      id,
      this.player.getState().yaw,
      this.chatter.activeId === 'lena_radio_broadcast',
    );
  }

  private canOpenBook(): boolean {
    if (
      this.book ||
      this.seat ||
      this.talk !== null ||
      this.hubMap?.isOpen === true ||
      typeof document === 'undefined'
    )
      return false;
    this.endTalk();
    this.chatter.interrupt();
    return true;
  }

  /** Nieprzeczytane kartki albo dopiski w kronice. */
  private chronicleUnread(): boolean {
    return (
      chronicleSize(this.chronicle) >
      (this.meta.state.hubRecords?.chronicle ?? 0)
    );
  }

  private openChronicleBook(): boolean {
    if (!this.canOpenBook()) return false;
    const handle = openChronicle({
      pages: this.chronicle,
      onClose: () => {
        if (this.book === handle) this.book = null;
        this.discardInteractAfterClose = true;
      },
    });
    this.book = handle;
    if (this.chronicleUnread()) {
      this.meta.setHubRecord('chronicle', chronicleSize(this.chronicle));
      this.storeMeta('record');
    }
    return true;
  }

  private openKlaserBook(): boolean {
    if (!this.canOpenBook()) return false;
    const handle = openKlaser({
      state: () => ({ fragments: this.meta.state.legendFragments ?? {} }),
      exchange: {
        manager: this.meta,
        save: (draft) => saveMetaManager(this.metaStore!, draft),
      },
      onClose: () => {
        if (this.book === handle) this.book = null;
        // Zamknięcie Esc nie może od razu wywołać kolejnego E z tej samej klatki.
        this.discardInteractAfterClose = true;
      },
    });
    this.book = handle;
    return true;
  }

  /** Rekwizyt do obejrzenia: kolejna kwestia w dymku, podpisana nazwą przedmiotu. */
  private look(id: string): boolean {
    const seen = this.looks.next(id);
    if (!seen || this.talk !== null) return false;
    this.arrivalPending = false;
    this.chatter.say({ conversation: id, npc: seen.name, text: seen.text });
    return true;
  }

  private stepToys(dt: number): void {
    const event = this.toys?.step(dt, this.player.getState().position);
    const t = this.ctx.tuning.hub;
    this.speakPuppet();
    this.speakRide();
    // Widownia ma pierwszeństwo przed rozmową, która akurat chciałaby się zacząć.
    if (event === 'puppetsEnd' || event === 'rideEnd') this.chatter.interrupt();
    if (event) this.saveKnives();
    if (
      event &&
      (event === 'billiardClear' ||
        event === 'knifeRecord' ||
        event === 'puppetsEnd' ||
        event === 'rideEnd' ||
        this.toyRng.next() < t.toyCommentChance)
    )
      this.commentEvent(
        event,
        t.toyCommentRadiusM,
        this.player.getState().position,
      );
  }

  /** Kwestia z teatrzyku trafia do dymka, chyba że gracz akurat z kimś rozmawia. */
  private speakPuppet(): void {
    const line = this.toys?.takeLine();
    if (!line || this.talk !== null || line.move === 'hush') return;
    this.chatter.say({
      conversation: 'puppets',
      npc: hubPuppets.names[line.who],
      text: line.text,
    });
  }

  /** Zapowiedź przystanku z głośnika w wagonie Tea. */
  private speakRide(): void {
    const text = this.toys?.takeAnnouncement();
    if (!text || this.talk !== null) return;
    this.chatter.say({ conversation: 'ride', npc: hubRide.speaker, text });
  }

  /** Rekord noży zapisuje się od razu po serii. */
  private saveKnives(): void {
    const best = this.toys?.knives?.best ?? 0;
    if (best <= (this.meta.state.hubRecords?.knives ?? 0)) return;
    this.meta.setHubRecord('knives', best);
    this.storeMeta('knives');
  }

  private toyAim(kind: HubPropDef['kind']): HubToyAim {
    const { yaw, pitch } = this.player.getState();
    return { kind, eye: this.eyePosition(), yaw, pitch };
  }

  private play(def: HubPropDef): boolean {
    const aim = this.toyAim(def.kind);
    if (!this.toys?.use(def, aim)) {
      if (def.kind !== 'knives' || this.toys?.knives?.behindLine(aim.eye))
        return false;
      const { speaker, tooClose } = this.props.texts.knives;
      if (this.talk === null)
        this.chatter.say({
          conversation: def.id,
          npc: speaker,
          text: tooClose,
        });
      return true;
    }
    this.arrivalPending = false;
    const t = this.ctx.tuning.hub;
    if (def.kind === 'puppets') this.speakPuppet();
    if (def.kind === 'ride') this.speakRide();
    if (
      def.kind === 'billiard' ||
      def.kind === 'knives' ||
      def.kind === 'puppets' ||
      def.kind === 'ride'
    )
      return true;
    const kind = def.kind === 'boats' ? 'boat' : 'guitar';
    const answered =
      this.toyRng.next() < t.toyCommentChance &&
      this.commentEvent(
        kind,
        t.toyCommentRadiusM,
        this.player.getState().position,
      );
    if (kind === 'boat' && !answered && this.talk === null)
      this.chatter.say({
        conversation: def.id,
        npc: this.props.texts.boats.speaker,
        text: this.toyRng.pick(this.props.texts.boats.lines),
      });
    return true;
  }

  /** Drzemka: ekran gaśnie, a stacja wczytuje się o następnej porze. */
  private sleep(bed: string): boolean {
    if (
      this.napS !== null ||
      this.seat ||
      this.talk !== null ||
      this.hubMap?.isOpen === true ||
      this.pendingSaves > 0
    )
      return false;
    this.endTalk();
    this.chatter.interrupt();
    this.napS = 0;
    this.napBed = bed;
    this.shiftUi?.setNapText(this.props.texts.bed.line);
    return true;
  }

  private stepNap(dt: number): void {
    this.napS! += dt;
    if (this.napS! < this.ctx.tuning.hub.napFadeS || this.napDone) return;
    this.napDone = true;
    this.naps.add();
    const query = new URLSearchParams(this.params);
    query.set('scene', 'hub');
    query.delete('built');
    if (this.napBed !== null) query.set('wake', this.napBed);
    const override = query.get('shift');
    if (override !== null && isHubShift(override))
      query.set(
        'shift',
        HUB_SHIFTS[(HUB_SHIFTS.indexOf(override) + 1) % HUB_SHIFTS.length]!,
      );
    this.leave(`?${query}`);
  }

  /** Pora stacji: `?shift=` w debugu, poza tym liczba powrotów i drzemek. */
  private currentShift(): HubShift {
    const override = this.ctx.commands ? this.params.get('shift') : null;
    if (override !== null && isHubShift(override)) return override;
    return hubShiftFor(this.meta.state, this.naps.count());
  }

  private toggleSeat(id: string): boolean {
    if (this.seat) return this.stand();
    return this.sit(id);
  }

  private sit(id: string): boolean {
    const def = this.layout.props?.find((p) => p.id === id);
    if (
      !def?.sit ||
      this.seat ||
      this.stations.opened ||
      this.hubMap?.isOpen === true ||
      this.talk !== null
    )
      return false;
    this.seat = def;
    this.seatPose = def;
    this.chatter.interrupt();
    return true;
  }

  private stand(instant = false): boolean {
    if (!this.seat) return false;
    this.seat = null;
    if (instant) {
      this.seatPose = null;
      this.seatBlend = this.previousSeatBlend = 0;
    }
    return true;
  }

  /** Ktoś w pobliżu odzywa się, gdy gracz przeszedł przez bramkę albo dłużej leży pod niebem. */
  private stepRemarks(dt: number): void {
    const t = this.ctx.tuning.hub;
    const player = this.player.getState().position;
    const passes = this.turnstiles?.passes ?? 0;
    this.turnstiles?.step(dt, player);
    if (
      (this.turnstiles?.passes ?? 0) > passes &&
      this.toyRng.next() < t.gateCommentChance
    )
      this.commentEvent('gate', t.toyCommentRadiusM, player);
    const before = this.starsS;
    this.starsS = this.seat?.id === 'seat_stars' ? before + dt : 0;
    if (before < t.starsCommentS && this.starsS >= t.starsCommentS)
      this.commentEvent('stars', t.starsCommentRadiusM, player);
    this.stepWelcome(dt, player);
  }

  /** Nowa sala: ktoś ją komentuje. Straż pierwszy raz mijana w czasie wizyty rzuca słowo. */
  private stepWelcome(dt: number, player: Vec3): void {
    const t = this.ctx.tuning.hub;
    if (this.builtRemarkS !== null) {
      this.builtRemarkS -= dt;
      if (this.builtRemarkS > 0) return;
      const said = this.commentEvent('built', t.builtRemarkRadiusM, player);
      if (said || this.builtRemarkS < -t.builtRemarkPatienceS)
        this.builtRemarkS = null;
      return;
    }
    this.greetPauseS -= dt;
    if (this.greetPauseS > 0) return;
    if (this.greetLines.length && this.greetsLeft > 0) {
      const npc = this.sayNearby(
        'respect',
        this.greetLines.filter(
          ({ npc }) =>
            !this.greeted.has(npc) &&
            Math.abs(
              (this.npcById.get(npc)?.position.y ?? Infinity) - player.y,
            ) < 2,
        ),
        t.guardGreetM,
        player,
      );
      if (npc) {
        this.greeted.add(npc);
        this.greetsLeft--;
        this.greetPauseS = t.guardGreetPauseS;
        return;
      }
    }
    const guard = this.npcStates.find(
      ({ def, position }) =>
        def.rifle !== undefined &&
        !this.greeted.has(def.id) &&
        Math.abs(position.y - player.y) < 2 &&
        Math.hypot(position.x - player.x, position.z - player.z) <
          t.guardGreetM,
    );
    if (!guard) return;
    if (this.commentEvent('guard', t.guardGreetM, player))
      this.greeted.add(guard.def.id);
    this.greetPauseS = t.guardGreetPauseS;
  }

  /** Bramki stoją tam, gdzie ich słupki w układzie; bez bramy w układzie nie ma licznika. */
  private buildTurnstiles(completed: ReadonlySet<string>): void {
    const decor = this.layout.decor ?? [];
    const gantry = decor.find(({ model }) => model === 'kz_entry_gantry');
    if (!gantry) return;
    const { tuning, bus } = this.ctx;
    const { runs } = this.meta.state.stats;
    const { start, returned } = this.props.texts.turnstiles;
    this.turnstiles = new HubTurnstiles(
      decor
        .filter(({ model }) => model === 'kz_entry_pedestal')
        .map(({ position }) => position),
      tuning.hub,
      bus,
    );
    this.turnstilesView = new HubTurnstilesView(
      this.turnstiles,
      gantry.position,
      {
        out: start.out + runs,
        back:
          start.back +
          runs +
          returned
            .filter(({ after }) => completed.has(after))
            .reduce((sum, { count }) => sum + count, 0),
      },
      this.props.texts.turnstiles,
      tuning.hub,
    );
    this.root.add(this.turnstilesView.root);
  }

  private get atArcade(): boolean {
    return this.seat?.kind === 'arcade';
  }

  /** Automat Bajta: ruch przód/tył zmienia tor, skok zaczyna bieg. */
  private stepArcade(dt: number, input: InputSnapshot, mapOpen: boolean): void {
    const { tuning } = this.ctx;
    const y = input.gamepad?.move.y ?? 0;
    const tilt = Math.abs(y) > 0.5 ? Math.sign(y) : 0;
    const flick = tilt !== this.arcadeTilt ? tilt : 0;
    this.arcadeTilt = tilt;
    const outcome = this.toys?.stepArcade(
      dt,
      this.atArcade && !mapOpen
        ? {
            up: input.pressed.has('moveForward') || flick < 0,
            down: input.pressed.has('moveBack') || flick > 0,
            start: input.pressed.has('jump'),
          }
        : null,
    );
    if (!outcome) return;
    if (outcome === 'arcadeRecord') {
      this.meta.setHubRecord('arcade', this.toys!.arcade!.best);
      this.storeMeta('record');
    }
    if (
      outcome === 'arcadeRecord' ||
      this.toyRng.next() < tuning.hub.toyCommentChance
    )
      this.commentEvent(
        outcome,
        tuning.hub.toyCommentRadiusM,
        this.player.getState().position,
      );
  }

  /** Siedząc, gracz nie rusza się, a obrót głowy jest ograniczony do zakresu wokół kierunku siedziska. */
  private seatedInput(input: InputSnapshot, dt: number): InputSnapshot {
    const sit = this.seat!.sit!;
    const t = this.ctx.tuning.hub;
    const state = this.player.getState();
    const pad = input.gamepad;
    let yaw =
      state.yaw -
      (pad ? pad.look.x * SIM_DT : input.lookDelta.x * this.lookScale);
    const center = (sit.yawDeg * Math.PI) / 180;
    const nearest =
      center + Math.round((state.yaw - center) / (2 * Math.PI)) * 2 * Math.PI;
    const locked = this.atArcade;
    // Przy automacie wzrok trzyma się ekranu: na wysokości oczu, na wprost.
    // Leżak podnosi wzrok przy siadaniu, potem głowa jest wolna.
    const raised =
      sit.pitchDeg !== undefined && this.seatBlend < 1
        ? (sit.pitchDeg * Math.PI) / 180
        : null;
    const aim = locked ? 0 : raised;
    const pitch =
      aim === null
        ? null
        : aim +
          (state.pitch - aim) *
            Math.exp(-dt / Math.max(1e-3, t.sitBlendS / (locked ? 3 : 6)));
    if (this.seatBlend >= 1 && !locked) {
      const limit = (t.sitYawLimitDeg * Math.PI) / 180;
      yaw = Math.max(nearest - limit, Math.min(nearest + limit, yaw));
    } else
      yaw +=
        (nearest - yaw) * (1 - Math.exp(-dt / Math.max(1e-3, t.sitBlendS / 3)));
    return {
      held: EMPTY_ACTIONS,
      pressed: EMPTY_ACTIONS,
      released: EMPTY_ACTIONS,
      lookDelta: {
        x: !pad && this.lookScale > 0 ? (state.yaw - yaw) / this.lookScale : 0,
        y:
          pitch === null
            ? input.lookDelta.y
            : !pad && this.lookScale > 0
              ? (state.pitch - pitch) / this.lookScale
              : 0,
      },
      ...(pad
        ? {
            gamepad: {
              ...pad,
              move: { x: 0, y: 0 },
              look: {
                x: (state.yaw - yaw) / SIM_DT,
                y: pitch === null ? pad.look.y : (state.pitch - pitch) / SIM_DT,
              },
            },
          }
        : {}),
    };
  }

  private onPropUsed(
    id: string,
    kind: 'jukebox' | 'noodles' | 'radio' | 'bag',
  ): void {
    if (kind === 'bag') {
      // Pierwsze uderzenie w worek z opaską: kartka od Zofii.
      if (
        this.favors?.isDone(BAG_FAVOR) &&
        !this.traceTurns.has(BAG_FAVOR) &&
        !this.talk &&
        !this.chatter.line
      )
        this.sayTrace(BAG_FAVOR);
      return;
    }
    this.endTalk();
    // First-use arrival must not replace a prop's explicit message.
    this.arrivalPending = false;
    if (kind === 'jukebox') {
      this.chatter.say({
        conversation: id,
        npc: this.props.texts.jukebox.speaker,
        text: this.props.trackName(id),
      });
    } else if (kind === 'noodles') {
      this.startCutaway('noodles');
      this.chatter.say({
        conversation: id,
        npc: 'hela',
        text: this.props.noodleLine(),
      });
    } else if (this.chatter.activeId === 'lena_radio_broadcast')
      this.chatter.interrupt(true);
    else this.chatter.force('lena_radio_broadcast');
  }

  private focusedStation(): HubStationId | null {
    const target = this.focusedTarget();
    return target?.kind === 'station' ? target.id : null;
  }

  private focusedNpc(): string | null {
    const target = this.focusedTarget();
    return target?.kind === 'npc' ? target.id : null;
  }

  /** Pokazuje kolejną kwestię NPC (E przy spojrzeniu albo `hub talk`, które nie wymaga bliskości); `null`, gdy brak tekstów NPC. */
  private talkTo(id: string, anywhere = false): NpcLine | null {
    const offer = this.meta.acceptContract(id, this.campaignCompleted());
    const reaction = this.arrival?.react(id);
    // Kolejność: powitanie po misji, zlecenie, drobna sprawa, zwykła kwestia.
    const favor = reaction || offer ? null : (this.favors?.talk(id) ?? null);
    const line = reaction ?? this.dialogue.talk(id);
    if (!line) return null;
    if (favor) {
      line.line = favor.text;
      this.advanceFavor(favor);
    }
    if (offer) {
      line.line = offer;
      this.storeMeta('contract');
    }
    this.chatter.interrupt();
    const state = this.npcById.get(id);
    if (state?.def.route) state.route.moving = false;
    this.talk = {
      line,
      remainingS: Math.max(
        this.ctx.tuning.hub.npcLineS,
        // Dłuższa kwestia zostaje na ekranie tyle, ile trzeba na jej przeczytanie.
        this.ctx.tuning.hub.chatterLineBaseS +
          this.ctx.tuning.hub.chatterLineCharS * line.line.length,
      ),
      anywhere,
    };
    // Zlecenie i wieść o misji budzą śpiącego; zwykłe zagadnięcie go nie rusza.
    if ((offer || reaction) && state) state.awake = true;
    this.ctx.bus.emit('hub_npc_talk', { npc: id, text: line.line });
    this.dialogUi?.show(line);
    if (this.layout.id === 'hideout') this.rememberLine(line);
    return line;
  }

  private endTalk(): void {
    if (this.talk) this.ctx.bus.emit('hub_chatter_stopped', {});
    this.talk = null;
    this.dialogUi?.hide();
  }

  /** Ukończone misje: w debugu `?campaign=` (lista po przecinku, `none` = brak) zastępuje zapis meta. */
  private campaignCompleted(): ReadonlySet<string> {
    const override = this.ctx.commands ? this.params.get('campaign') : null;
    if (override === null) return new Set(this.meta.state.campaign.completed);
    return new Set(
      override
        .split(',')
        .filter(
          (id) => id !== '' && id !== 'none' && missionDefinitions.has(id),
        ),
    );
  }

  private setArrival(context: HubArrivalContext | null): void {
    this.arrival = context
      ? new HubArrival(
          context,
          this.npcTexts.npcs,
          this.layout.npcs ?? [],
          this.layout.playerSpawn,
          this.ctx.tuning.hub.chatterFloorM,
        )
      : null;
    this.arrivalElapsedS = 0;
    this.arrivalPending = context !== null;
  }

  /** Odprawa misji albo nakładka wyboru nagrody: ruch, powitanie i ujęcia czekają jak przy stacji. */
  private isDebriefOpen(): boolean {
    if (this.rewardChoice !== null || this.book !== null) return true;
    if (this.options.debriefOpen) return this.options.debriefOpen();
    // Co krok symulacji: żywa kolekcja okien zamiast przeszukiwania całego drzewa strony.
    if (typeof document === 'undefined') return false;
    this.dialogs ??= document.getElementsByTagName('dialog');
    for (const { open, dataset } of this.dialogs)
      if (open && ('missionDebrief' in dataset || 'hideoutReport' in dataset))
        return true;
    return false;
  }

  private tickArrival(dt: number): void {
    if (!this.arrivalPending || !this.arrival) return;
    if (this.isDebriefOpen()) return;
    this.arrivalElapsedS += dt;
    if (
      this.arrivalElapsedS < this.ctx.tuning.hub.arrivalDelayS ||
      this.stations.opened ||
      this.talk
    )
      return;
    this.arrivalPending = false;
    const line = this.arrival.greet();
    if (!line) return;
    this.chatter.say({
      conversation: 'arrival',
      npc: line.id,
      text: line.line,
    });
    this.greetings.mark(this.arrival.state.key);
  }

  /** Po zdarzeniu na stacji najbliższy mieszkaniec z komentarzem mówi kwestię (o ile nic innego nie trwa). */
  /** Rozładowane skrzynki zatrzymują gracza; kolizja czeka, aż zejdzie z ich miejsca. */
  private stepFerryStack(player: Vec3): void {
    const standing = this.ferry?.delivered ?? false;
    if (standing === (this.ferryStack !== null)) return;
    if (!standing) {
      this.world.removeCollider(this.ferryStack!, false);
      this.ferryStack = null;
      return;
    }
    const { position, size } = FERRY_STACK;
    const clear = this.ctx.tuning.player.capsuleRadius * 1.5;
    if (
      Math.abs(player.x - position.x) < size.x / 2 + clear &&
      Math.abs(player.z - position.z) < size.z / 2 + clear
    )
      return;
    this.ferryStack = this.world.createCollider(
      blockCollider(
        this.rapier.ColliderDesc,
        size,
        position,
        blockQuaternion(),
      ),
    );
  }

  /** Wieczorem Jarek siedzi z gitarą na scenie baru; o innych porach koncertu nie ma. */
  /** Im więcej ludzi, tym głośniejszy gwar i musztra w Kamiennej Dolnej. */
  private crowdLoudness(): Record<string, number> {
    const { quietShare, fullAtPeople } = this.ctx.tuning.audio.ambienceStation;
    const level =
      quietShare +
      (1 - quietShare) * Math.min(1, this.headcount / fullAtPeople);
    return { murmur: level, drill: level };
  }

  private async buildConcert(): Promise<void> {
    const { ctx } = this;
    const player = this.npcStates.find(({ def }) => def.id === CONCERT_NPC);
    if (this.shift !== 'evening' || this.layout.id !== 'hideout' || !player)
      return;
    const { x, y, z } = player.position;
    this.concert = new HubConcert(
      { x, y: y + 1, z },
      concertSong.durationS,
      ctx.tuning.hub,
      ctx.rng.fork('hub-concert'),
      ctx.bus,
    );
    if (this.loadModels)
      this.musician =
        (await this.npcs?.giveGuitar(CONCERT_NPC, concertSong)) ?? null;
  }

  private commentEvent(
    kind: HubEventKind,
    radiusM: number,
    player: Vec3,
  ): boolean {
    return this.sayNearby(kind, this.hubEvents[kind], radiusM, player) !== null;
  }

  /** Zwraca mieszkańca, który się odezwał, albo `null`, gdy nikogo nie ma lub trwa rozmowa. */
  private sayNearby(
    conversation: string,
    comments: readonly { npc: string; text: string }[],
    radiusM: number,
    player: Vec3,
  ): string | null {
    const blocked =
      this.talk !== null ||
      this.chatter.line !== null ||
      this.chatter.activeId !== null ||
      this.stations.opened !== null ||
      this.hubMap?.isOpen === true;
    const comment = pickDipComment(
      comments,
      this.npcStates
        .filter(({ def }) => !def.asleep)
        .map(({ def, position }) => ({ id: def.id, position })),
      player,
      radiusM,
      this.dipRng,
      blocked,
    );
    if (!comment) return null;
    this.chatter.say({
      conversation,
      npc: comment.npc,
      text: comment.text,
    });
    return comment.npc;
  }

  /** Dymek znika po `npcLineS` s albo gdy gracz odejdzie od NPC. */
  private tickTalk(dt: number): void {
    const talk = this.talk;
    if (!talk) return;
    talk.remainingS -= dt;
    const npc = this.npcById.get(talk.line.id);
    const player = this.player.getState().position;
    const away =
      !talk.anywhere &&
      npc !== undefined &&
      Math.hypot(player.x - npc.position.x, player.z - npc.position.z) >
        this.ctx.tuning.hub.interactRangeM + 1;
    if (talk.remainingS <= 0 || away) this.endTalk();
  }

  private go(params: URLSearchParams | Record<string, string>): void {
    const query = new URLSearchParams(params);
    if (this.params.get('debug') === '1') query.set('debug', '1');
    preserveLiteFx(this.params, query);
    this.leave(`?${query}`);
  }

  // ----------------------------------------------------------------- pętla

  step(dt: number, input: InputSnapshot): void {
    const discardInteract = this.discardInteractAfterClose;
    this.discardInteractAfterClose = false;
    this.dressing?.step(dt);
    this.previous = this.player.getState();
    // Nakładka otwarta: ruch gracza zatrzymany (jak ekran sklepu w RunScene).
    if (this.stations.opened || this.isDebriefOpen() || !(dt > 0)) return;
    if (this.napS !== null) {
      this.stepNap(dt);
      return;
    }
    this.shiftAgeS += dt;
    const playing = this.cutaway.active;
    if (playing && input.pressed.has(HUB_INTERACT_ACTION)) this.cutaway.skip();
    this.cutaway.step(dt);
    if (!playing && input.pressed.has('map') && this.talk === null)
      this.hubMap?.toggle();
    const mapOpen = this.hubMap?.isOpen === true;
    if (
      !playing &&
      !mapOpen &&
      this.talk === null &&
      input.pressed.has('inspect')
    )
      this.fppView.inspect();
    this.props.step(dt);
    this.stepToys(dt);
    const seated = this.seat !== null;
    const stick = input.gamepad?.move;
    if (
      seated &&
      !this.atArcade &&
      (stick?.x ||
        stick?.y ||
        SEAT_MOVE_ACTIONS.some((a) => input.pressed.has(a)))
    )
      this.stand();
    this.stepArcade(dt, input, mapOpen);
    this.stepRemarks(dt);
    this.previousSeatBlend = this.seatBlend;
    const blendStep = dt / Math.max(1e-3, this.ctx.tuning.hub.sitBlendS);
    this.seatBlend = Math.max(
      0,
      Math.min(1, this.seatBlend + (this.seat ? blendStep : -blendStep)),
    );
    if (!this.seat && this.seatBlend === 0) this.seatPose = null;
    this.fauna?.step(dt, this.previous, this.cutaway.kind === 'cat');
    const player = this.player.getState().position;
    this.npcs?.faceCounter(this.cutaway.kind === 'noodles');
    for (const state of this.npcStates)
      state.step(
        dt,
        player,
        this.talk?.line.id === state.def.id || this.chatter.holds(state.def.id),
        this.ctx.tuning.player.capsuleRadius,
        this.chatter.line?.npc === state.def.id,
        this.talk?.line.id === state.def.id
          ? null
          : this.chatter.lookTargetFor(state.def.id),
        player.y + this.previous.height / 2 > state.position.y &&
          player.y - this.previous.height / 2 <
            state.position.y + npcHeight(state.def),
      );
    this.stepKidsCat(dt, player);
    this.crowd?.step(
      dt,
      player,
      this.previous.height / 2,
      this.npcStates.map(({ position }) => position),
      this.stations.opened === null &&
        this.talk === null &&
        this.chatter.line === null &&
        this.chatter.activeId === null,
    );
    for (const entry of this.npcBodies) {
      entry.translation.x = entry.state.position.x;
      entry.translation.y = entry.state.position.y + entry.height / 2;
      entry.translation.z = entry.state.position.z;
      // Bez prędkości: kontroler postaci zabierałby gracza ze sobą przy każdym otarciu.
      entry.body.setTranslation(entry.translation, true);
    }
    if (
      this.soundscape?.step(dt, player) &&
      this.dipRng.chance(this.ctx.tuning.hub.trainCommentChance)
    )
      this.commentEvent(
        'trainPass',
        this.ctx.tuning.hub.trainCommentRadiusM,
        player,
      );
    this.ambience?.step(dt);
    const { powerDipCommentRadiusM, nightTrainCommentRadiusM } =
      this.ctx.tuning.hub;
    if (this.powerDip.step(dt))
      this.commentEvent('powerDip', powerDipCommentRadiusM, player);
    if (this.nightTrain?.step(dt))
      this.commentEvent('nightTrain', nightTrainCommentRadiusM, player);
    if (this.ferry?.step(dt))
      this.commentEvent(
        'ferry',
        this.ctx.tuning.hub.ferryCommentRadiusM,
        player,
      );
    this.stepFerryStack(player);
    const concert = this.concert?.step(dt, player);
    if (concert)
      this.commentEvent(
        concert === 'start' ? 'concertStart' : 'concertEnd',
        this.ctx.tuning.hub.concertCommentRadiusM,
        player,
      );
    if (!playing)
      this.player.step(
        dt,
        this.seat ? this.seatedInput(input, dt) : this.withPendingLook(input),
      );
    this.world.gravity.y = this.ctx.tuning.physics.gravity;
    this.world.timestep = dt;
    this.world.step();
    if (
      seated &&
      this.seat &&
      !mapOpen &&
      !discardInteract &&
      input.pressed.has(HUB_INTERACT_ACTION)
    )
      this.stand();
    const target = playing || seated ? null : this.focusedTarget();
    if (
      !mapOpen &&
      !discardInteract &&
      target &&
      input.pressed.has(HUB_INTERACT_ACTION)
    ) {
      if (target.kind === 'station') this.stations.open(target.id);
      else if (target.kind === 'prop') this.useProp(target.id);
      else if (target.kind === 'cat') this.startCutaway('cat');
      else if (target.id === CROWD_TARGET) this.crowd?.talk(true);
      else this.talkTo(target.id);
    }
    if (
      !mapOpen &&
      target?.kind === 'prop' &&
      input.pressed.has('attack') &&
      this.layout.props?.find((p) => p.id === target.id)?.kind === 'bag'
    )
      this.useProp(target.id);
    this.tickTalk(dt);
    this.chatter.step(
      dt,
      this.player.getState().position,
      // Rozmowy z sali nie zasłaniają ekranu; po biegu ktoś może skomentować wynik.
      this.stations.opened !== null ||
        this.talk !== null ||
        (this.atArcade && this.toys?.arcade?.phase !== 'over'),
    );
    this.tickArrival(dt);
  }

  /** Dzieci przy kocie; rozmowa raz na spotkanie, gdy nic innego nie trwa i gracz jest w zasięgu. */
  private stepKidsCat(dt: number, player: Vec3): void {
    const encounter = this.kidsCat;
    if (!encounter) return;
    encounter.step(dt, this.talk?.line.id ?? null);
    if (
      !encounter.chatPending ||
      this.talk !== null ||
      this.chatter.line !== null ||
      this.chatter.activeId !== null ||
      this.stations.opened !== null ||
      this.hubMap?.isOpen === true
    )
      return;
    const ids = encounter.activeIds();
    let x = 0,
      z = 0;
    for (const id of ids) {
      const p = this.npcById.get(id)!.position;
      x += p.x;
      z += p.z;
    }
    if (
      Math.hypot(player.x - x / ids.length, player.z - z / ids.length) >
      this.ctx.tuning.hub.chatterRadiusM
    )
      return;
    encounter.markChatted();
    this.chatter.force(KIDS_CAT_CONVERSATION);
  }

  /** Komenda debug `hub tp`: ustawia kierunek patrzenia jako jednorazowy ruch myszy w następnym kroku. */
  private withPendingLook(input: InputSnapshot): InputSnapshot {
    const target = this.pendingLook;
    if (!target) return input;
    this.pendingLook = null;
    const state = this.player.getState();
    return {
      ...input,
      lookDelta: {
        x: input.lookDelta.x - (target.yaw - state.yaw) / this.lookScale,
        y: input.lookDelta.y - (target.pitch - state.pitch) / this.lookScale,
      },
    };
  }

  render(alpha: number, frameDt = 1 / 60, cameraOverride?: CameraPose): void {
    const guideBusy =
      this.cutaway.active ||
      this.stations.opened !== null ||
      this.hubMap?.isOpen === true ||
      this.talk !== null ||
      this.seat !== null;
    // Cel przewodnika zmienia się tylko po runie (nowa scena) albo po wydaniu
    // punktów w stacji, więc liczymy go przy zmianie zajętości, nie co klatkę.
    if (this.guideTarget === undefined || guideBusy !== this.guideBusy) {
      this.guideBusy = guideBusy;
      this.guideTarget = hubGuideTarget(this.meta.state, this.meta.freePoints);
    }
    const guideTarget = this.guideTarget;
    this.guide?.update(
      guideTarget,
      this.layout.stations.find(({ id }) => id === guideTarget)?.position ??
        null,
      this.player.getState(),
      guideBusy,
    );
    const { kind, shot } = this.cutaway;
    const time = this.cutaway.t(alpha),
      blend = this.cutaway.cameraBlend(alpha);
    this.renderedCutawayTime = time;
    const settings = this.ctx.tuning.hub.cutaway;
    const meal =
      kind === 'noodles'
        ? noodlesState(time, settings.noodlesPhases)
        : undefined;
    this.fauna?.render(
      alpha,
      kind === 'cat' ? catState(time, settings.catPhases) : undefined,
    );
    const mapOpen = this.hubMap?.isOpen === true;
    if (mapOpen !== this.mapWasOpen) {
      this.mapWasOpen = mapOpen;
      if (mapOpen) this.fillMapFavors();
    }
    if (mapOpen) {
      const state = this.player.getState();
      this.hubMap?.update(state.position, state.yaw);
    }
    const target = this.seat || kind ? null : this.focusedTarget();
    if (this.seat) {
      this.prompt?.update(
        this.atArcade
          ? this.props.texts.labels.leaveArcade
          : this.props.texts.labels.stand,
        this.stations.opened !== null ||
          mapOpen ||
          this.book !== null ||
          this.toys?.arcade?.phase === 'play',
        undefined,
        this.atArcade,
      );
    } else if (target?.kind === 'npc') {
      const name =
        target.id === CROWD_TARGET
          ? this.crowd?.targetName
          : (this.npcTexts.npcs.find(({ id }) => id === target.id)?.name ??
            target.id);
      // Podczas rozmowy dymek zajmuje miejsce podpowiedzi (E dalej daje następną kwestię).
      this.prompt?.update(
        this.npcTexts.talkPrompt,
        this.stations.opened !== null ||
          this.talk !== null ||
          mapOpen ||
          this.book !== null,
        name,
      );
    } else if (target?.kind === 'prop' || target?.kind === 'cat') {
      this.prompt?.update(
        target.kind === 'cat'
          ? this.props.texts.labels.petCat
          : (this.favorTargets.find((t) => t.id === target.id)?.label ??
              this.propLabel(target.id)),
        this.stations.opened !== null ||
          mapOpen ||
          this.book !== null ||
          // W czasie sztuki nic nie zasłania sceny.
          (this.toys?.puppets?.playing === true &&
            this.propKind(target.id) === 'puppets') ||
          (this.toys?.ride?.active === true &&
            (this.propKind(target.id) === 'ride' ||
              target.id === 'look_panorama')),
      );
    } else
      this.prompt?.update(
        this.layout.stations.find(
          ({ id }) => target?.kind === 'station' && id === target.id,
        )?.label ?? null,
        this.stations.opened !== null || mapOpen || this.book !== null,
      );
    this.warmth?.update(
      this.props.warmthLeft,
      this.ctx.tuning.hub.noodlesWarmthS,
    );
    const power = this.powerDip.level(loadSettings().flashes);
    setPowerLevel(
      power *
        trainLampLevel(
          this.soundscape?.trainProgress ?? null,
          this.ctx.tuning.hub,
          loadSettings().flashes,
        ),
    );
    this.ctx.audio?.setPowerLevel(power);
    this.decor?.update(frameDt);
    for (const { room, view } of this.screenViews)
      view.update(
        frameDt,
        this.ctx.camera?.position ?? this.player.getState().position,
        room === null || (this.roomView?.shows(room) ?? true),
      );
    // Otwarty panel się nie odświeża pod ręką: rozliczenie czeka do zamknięcia.
    this.incomeAgeS += frameDt;
    if (
      this.stations.opened === null &&
      this.incomeAgeS >= this.ctx.tuning.hub.hideoutIncomeTickS
    ) {
      this.incomeAgeS = 0;
      // Po błędzie najpierw zaległy zapis; czas do rozliczenia czeka w zegarze.
      if (this.unsaved) this.storeMeta('retry');
      else this.collectIncome();
    }
    this.nightTrainView?.update(alpha);
    this.ferryView?.update(alpha, frameDt);
    this.turnstilesView?.update(alpha);
    this.starsView?.update(frameDt ?? 0);
    if (this.mentorView) {
      const shown = this.roomView?.shows('mentor') ?? true;
      this.mentorView.root.visible = shown;
      if (shown)
        this.mentorView.update(
          frameDt ?? 0,
          this.player.getState().position,
          loadSettings().reduceMotion,
        );
    }
    this.propView?.update(frameDt);
    const aimed =
      target?.kind === 'prop'
        ? this.layout.props?.find((p) => p.id === target.id)?.kind
        : undefined;
    this.toys?.update(
      alpha,
      frameDt,
      this.player.getState().position,
      aimed ? this.toyAim(aimed) : null,
      this.ctx.camera?.quaternion ?? null,
    );
    this.favorsView?.update(frameDt);
    this.favorsUi?.update(frameDt, mapOpen);
    this.chatterUi?.update(this.chatter.line);
    this.shiftUi?.update(
      this.shiftAgeS > this.ctx.tuning.hub.shiftCaptionDelayS &&
        this.shiftAgeS <
          this.ctx.tuning.hub.shiftCaptionDelayS +
            this.ctx.tuning.hub.shiftCaptionS,
      this.napS === null ? 0 : this.napS / this.ctx.tuning.hub.napFadeS,
    );
    const songS = this.concert?.ageS ?? null;
    this.soundscape?.setConcert(songS);
    if (this.musician) this.musician.songS = songS;
    this.crowd?.render(alpha, frameDt);
    this.npcs?.render(
      alpha,
      frameDt,
      this.ctx.camera?.position ?? this.player.getState().position,
      this.talk?.line.id ?? this.chatter.line?.npc ?? null,
      this.isWaiting,
      meal?.phase === 'serve' || meal?.phase === 'take' ? meal.progress : null,
    );
    if (this.body) {
      this.body.root.visible = blend > 0;
      if (kind && shot && blend > 0) {
        if (!this.shotCameraPose) {
          // Wybór na pozie kontaktu utrzymuje tę samą stronę przez całe ujęcie.
          this.body.pose(kind, shot, 0.5, 1, this.fauna?.head);
          if (kind === 'noodles')
            this.propView?.render(
              alpha,
              noodlesState(0.5, settings.noodlesPhases),
              this.body.bone('DEF-handR'),
            );
          this.frameCutaway(kind, shot);
        }
        this.body.pose(kind, shot, time, blend, this.fauna?.head);
      }
    }
    let push: Vector3 | undefined;
    if (meal && shot) {
      const hela = this.npcById.get(hubInteractions.soup.npc);
      if (hela) {
        push = new Vector3().copy(hela.position).sub(shot.targetPos);
        push.y = 0;
        push.normalize().multiplyScalar(settings.pushM);
      }
    }
    this.propView?.render(
      alpha,
      meal,
      this.body?.bone('DEF-handR'),
      push,
      this.npcs?.servingHand,
    );
    this.propView?.cull(
      this.ctx.camera?.position ?? this.player.getState().position,
      this.ctx.tuning.hub.propCullM,
    );
    this.lights.sync();
    this.atmosphere?.sync(frameDt);
    this.markers?.update(
      frameDt ?? 1 / 60,
      this.ctx.camera?.position ?? this.player.getState().position,
      this.guideTarget ?? null,
    );
    const camera = this.ctx.camera;
    this.ambience?.render(alpha);
    if (!camera) {
      this.dressing?.render(frameDt, undefined);
      this.soundscape?.render(alpha, this.stations.opened !== null);
      return;
    }
    const playerState = this.player.getState();
    this.legs?.update(
      this.previous,
      playerState,
      alpha,
      frameDt,
      !cameraOverride && !this.seatPose && blend === 0,
    );
    const pose = this.fpsCamera.update(
      frameDt,
      this.previous,
      playerState,
      alpha,
    );
    const sit = this.seatPose?.sit;
    if (sit) {
      const linear =
        this.previousSeatBlend +
        (this.seatBlend - this.previousSeatBlend) * alpha;
      const e = linear * linear * (3 - 2 * linear);
      pose.position.x += (sit.position.x - pose.position.x) * e;
      pose.position.y += (sit.position.y - pose.position.y) * e;
      pose.position.z += (sit.position.z - pose.position.z) * e;
    }
    camera.position.set(pose.position.x, pose.position.y, pose.position.z);
    camera.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ');
    if (cameraOverride) {
      camera.position.copy(cameraOverride.position);
      camera.rotation.copy(cameraOverride.rotation);
    } else if (blend > 0 && this.shotCameraPose) {
      const { position, look } = this.shotCameraPose;
      const dest = new Vector3().copy(position);
      const rotation = new Matrix4().lookAt(
        dest,
        new Vector3().copy(look),
        camera.up,
      );
      camera.position.lerp(dest, blend);
      camera.quaternion.slerp(
        new Quaternion().setFromRotationMatrix(rotation),
        blend,
      );
    }
    if (Math.abs(camera.fov - pose.fov) > 1e-3) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    this.roomView?.cull(camera);
    this.npcs?.cull(camera, (point) => this.roomView?.hides(point) ?? false);
    this.crowd?.cull(camera, (point) => this.roomView?.hides(point) ?? false);
    this.soundscape?.render(alpha, this.stations.opened !== null);
    this.dressing?.render(frameDt, camera);
    const velocity = playerState.velocity;
    this.fppView.place(camera.matrixWorld, frameDt, {
      held: 'blade',
      blade: IDLE_BLADE,
      horizontalSpeed: Math.hypot(velocity.x, velocity.z),
      visible: !this.bladeHidden && !cameraOverride && blend === 0,
    });
  }

  reset(): void {
    if (this.stations.opened) this.closeStation();
    this.stand(true);
    this.player.teleport(this.spawnPosition());
    this.pendingLook = this.spawnLook();
    this.previous = this.player.getState();
  }

  photo(): PhotoHost | null {
    const camera = this.ctx?.camera;
    if (this.disposed || this.cutaway?.active || !camera || !this.previous)
      return null;
    return createPhotoHost(this.world, camera, this.ctx.tuning);
  }

  query(name: string): unknown {
    if (name === 'hubCutaway')
      return {
        active: this.cutaway.active,
        kind: this.cutaway.kind,
        t: this.cutaway.t(1),
      };
    if (name === 'hubNpcHeads') return this.npcs?.heads() ?? [];
    if (name === 'horizon') return this.atmosphere?.horizon();
    if (name === 'hideout') {
      const { hideout } = this.meta.state;
      return {
        level: hideoutLevel(hideout),
        tiers: hideout?.tiers ?? {},
        earned: hideout?.earned ?? 0,
        ...hideoutIncome(hideout),
      };
    }
    if (name === 'hubFavors')
      return this.favors
        ? { ...this.favorNotes(), spots: this.favors.spots() }
        : null;
    if (name === 'hubFauna') return this.fauna?.runtime.query();
    if (name === 'hubKidsCat') return this.kidsCat?.query() ?? null;
    if (name === 'cutawayDebug') {
      const r = (v?: { x: number; y: number; z: number }) =>
        v && [v.x, v.y, v.z];
      const hand = this.body
        ?.bone('DEF-handR')
        ?.getWorldPosition(new Vector3());
      const head = this.body?.bone('DEF-head')?.getWorldPosition(new Vector3());
      const chin = this.body?.chin;
      const bowl = this.propView?.bowlCenter;
      const cat = this.fauna?.head?.getWorldPosition(new Vector3());
      const helaHead = this.npcs?.helaHead?.getWorldPosition(new Vector3());
      const frame =
        this.cutaway.kind && this.cutawaySubjects(this.cutaway.kind);
      const ndc = (point?: Vector3) =>
        point && this.ctx.camera && r(point.clone().project(this.ctx.camera));
      return {
        t: this.renderedCutawayTime,
        bowlBase: r(this.propView?.bowl?.getWorldPosition(new Vector3())),
        full: this.propView?.bowlFull,
        hand: r(hand),
        head: r(head),
        chin: r(chin),
        helaHead: r(helaHead),
        cat: r(cat),
        bowl: r(bowl),
        rest: r(this.propView?.bowlRest),
        ndc: {
          head: ndc(head),
          bowl: ndc(bowl),
          cat: ndc(cat),
          hela: ndc(helaHead),
        },
        cam: r(this.ctx.camera?.position),
        shot: this.shotCameraPose && {
          degrees: this.shotCameraPose.degrees,
          occlusions:
            frame && this.ctx.camera
              ? this.shotCameraPose.wall +
                subjectOcclusions(
                  this.ctx.camera.position,
                  frame.subjects,
                  frame.obstacles,
                )
              : undefined,
          position: r(this.shotCameraPose.position),
          look: r(this.shotCameraPose.look),
        },
        body: r(this.body?.root.position),
        bodyVisible: this.body?.root.visible,
        hela: r(this.npcById.get('hela')?.position),
      };
    }
    switch (name) {
      case 'hubCrowd':
        return {
          headcount: this.headcount,
          people: this.crowd?.sim.people.length ?? 0,
          visible: this.crowd?.visibleCount ?? 0,
        };
      case 'hubNpcVisible':
        return this.npcs?.visibleCount ?? 0;
      case 'hubEvent':
        // Wydarzenie bieżącej pory: koncert, drezyna albo łódź.
        return this.concert?.playing
          ? 'concert'
          : this.nightTrain?.active
            ? 'nightTrain'
            : this.ferry?.active
              ? 'ferry'
              : null;
      case 'hubPuppets':
        return {
          play: this.toys?.puppets?.play.id ?? null,
          line: this.toys?.puppets?.line ?? null,
        };
      case 'hubRide':
        return {
          active: this.toys?.ride?.active ?? false,
          speed: this.toys?.ride?.speed ?? 0,
        };
      case 'hubTurnstiles':
        return this.turnstiles?.passes ?? null;
      case 'hubArcade': {
        const game = this.toys?.arcade;
        return (
          game && { phase: game.phase, score: game.score, lane: game.lane }
        );
      }
      case 'hubBilliard':
        return this.toys?.billiard?.balls.map(({ x, z }) => [x, z]) ?? null;
      case 'hubKnives':
        return (this.toys?.knives?.landed ?? []).length;
      case 'hubShift':
        return this.shift;
      case 'hubProps':
        return this.props.snapshot;
      case 'hubPower':
        return {
          level: this.powerDip.level(loadSettings().flashes),
          active: this.powerDip.active,
          nextInS: this.powerDip.nextInS,
        };
      case 'hubAmbience':
        return this.soundscape?.query() ?? [];
      case 'meta':
        return this.meta.state;
      case 'savePending':
        return this.pendingSaves > 0;
      case 'allyProgress':
        return queryAllyProgress(this.meta.state.allies);
      case 'achievements':
        return this.meta.state.achievements;
      case 'level':
        return {
          ...this.meta.xpProgress,
          talentPoints: this.meta.talentPoints,
          freePoints: this.meta.freePoints,
        };
      case 'hubStation':
        return this.stations.opened;
      case 'hubMap':
        return { open: this.hubMap?.isOpen === true };
      case 'hubFocus':
        return this.focusedStation();
      case 'hubTarget':
        return this.focusedTarget();
      case 'hubNpc':
        return this.focusedNpc();
      case 'hubTalk':
        return this.talk ? { ...this.talk.line } : null;
      case 'hubChatter':
        return this.chatter.line ? { ...this.chatter.line } : null;
      case 'playerLook': {
        const { yaw, pitch } = this.player.getState();
        return { yaw, pitch };
      }
      case 'hubSeat':
        return this.seat?.id ?? null;
      case 'hubArrival':
        return this.arrival?.state ?? null;
      case 'npcs':
        return this.npcStates.map((state) => ({
          id: state.def.id,
          x: state.position.x,
          y: state.position.y,
          z: state.position.z,
          bodyYaw: state.look.bodyYaw,
          clip: state.animation(
            this.talk?.line.id === state.def.id ||
              this.chatter.line?.npc === state.def.id,
          ),
        }));
      case 'playerPos':
        return { ...this.player.getState().position };
      case 'stations':
        return this.layout.stations.map(({ id, position, radius }) => ({
          id,
          x: position.x,
          z: position.z,
          radius,
        }));
      default:
        return undefined;
    }
  }

  private registerCommands(): void {
    const register = (
      name: string,
      help: string,
      run: (args: string[]) => string,
    ): void => {
      const off = this.ctx.commands?.register(name, help, run);
      if (off) this.off.push(off);
    };
    const host: CommandHost | undefined = this.ctx.commands && {
      register: (name, help, run) =>
        this.ctx.commands!.register(name, help, (args) => {
          const result = run(args);
          this.metaBar?.refresh();
          this.screens.refresh?.();
          return result;
        }),
    };
    const metaCommands = registerMetaCommands(
      host,
      this.meta,
      this.metaStore!,
      {
        allies: true,
        onRewardChoice: () => {
          this.openRewardChoice();
          this.metaBar?.refresh();
        },
      },
    );
    this.off.push(() => metaCommands.dispose());
    register('cutaway', 'cutaway noodles|cat|skip', ([kind]) => {
      if (kind === 'skip') {
        this.cutaway.skip();
        return 'Powrót kamery.';
      }
      if (this.cutaway.active) return 'Ujęcie trwa.';
      if (
        this.stations.opened ||
        this.seat ||
        this.hubMap?.isOpen ||
        this.isDebriefOpen()
      )
        return 'Zamknij ekran lub wstań przed ujęciem.';
      if (kind === 'cat') {
        const s = this.player.getState();
        if (
          ![0, Math.PI / 2, -Math.PI / 2, Math.PI].some((turn) =>
            this.fauna?.runtime.placeCat(s.position, s.yaw + turn),
          )
        )
          return 'Brak wolnego miejsca dla kota przy postaci.';
        return String(this.startCutaway(kind));
      }
      if (kind === 'noodles') {
        const bowl = this.layout.props?.find((p) => p.kind === 'noodles');
        if (!bowl) return 'Brak miski.';
        const pos = bowl.focus.position;
        this.player.teleport({
          ...this.spawnPosition(),
          x: pos.x,
          z: pos.z + this.ctx.tuning.hub.cutaway.minDistanceM,
        });
        this.previous = this.player.getState();
        this.onPropUsed(bowl.id, 'noodles');
        return String(this.cutaway.active);
      }
      return 'cutaway noodles|cat|skip';
    });
    register(
      'hub favor',
      'hub favor <id> <krok> — ustaw postęp drobnej sprawy (bez zapisu do końca wizyty)',
      ([id, step]) => {
        if (!id || !this.favors?.set(id, Number(step ?? 0)))
          return `Sprawy: ${hubFavorTexts.favors.map((f) => f.id).join(', ')}`;
        this.props.bonusTrack = this.favors.isDone('walc');
        this.refreshFavorTargets();
        void this.favorsView?.refresh();
        return `${id}: ${this.favors.stepOf(id)}`;
      },
    );
    register(
      'hub upgrade',
      'hub upgrade all|reset|<id> <0-3> — ustaw rozbudowę i wczytaj kryjówkę od nowa (zapisuje)',
      ([id, tier]) => {
        const { facilities } = hideoutUpgrades;
        const facility = facilities.find((f) => f.id === id);
        if (!facility && id !== 'all' && id !== 'reset')
          return `Placówki: ${facilities.map((f) => f.id).join(', ')}`;
        const tiers = { ...this.meta.state.hideout?.tiers };
        for (const f of facility ? [facility] : facilities)
          tiers[f.id] =
            id === 'reset'
              ? 0
              : Math.max(
                  0,
                  Math.min(
                    f.tiers.length,
                    Math.floor(Number(tier ?? f.tiers.length)) || 0,
                  ),
                );
        this.meta.setHideoutTiers(tiers);
        this.storeMeta('upgrade');
        this.go({ scene: 'hub', ...(facility && { built: facility.id }) });
        return `Poziom kryjówki: ${hideoutLevel(this.meta.state.hideout)}`;
      },
    );
    register(
      'hub income',
      'hub income <godziny poza grą> [godziny gry] — wypłać dochód i pokaż raport',
      ([away, play]) => {
        const hours = (value: string | undefined): number =>
          Math.max(0, Number(value ?? 0) || 0) * 3_600_000;
        const { awayCapH } = hideoutUpgrades.income;
        this.arrivalPayout = this.collectIncome({
          awayMs: Math.min(hours(away), awayCapH * 3_600_000),
          playMs: hours(play),
        });
        const total = this.arrivalPayout?.total ?? 0;
        this.reportIncome();
        return total > 0
          ? `+${total} NOX`
          : 'Kryjówka jeszcze nic nie zarobiła.';
      },
    );
    register('hub use', 'hub use <propId>', (args) => {
      if (args.length !== 1 || !args[0]) return 'hub use <propId>';
      return String(this.useProp(args[0]));
    });
    register('hub sit', 'hub sit <seatId> — usiądź na siedzisku', (args) => {
      if (args.length !== 1 || !args[0]) return 'hub sit <seatId>';
      return this.sit(args[0]) ? `Siedzisz: ${args[0]}` : 'Nie można usiąść.';
    });
    register('hub stand', 'hub stand — wstań', () =>
      this.stand() ? 'Wstałeś.' : 'Nie siedzisz.',
    );
    register(
      'hub campaign',
      'hub campaign <missionId...|clear> — ustaw ukończone misje (tylko ta wizyta, bez zapisu) i przeładuj kryjówkę',
      (args) => {
        if (args.length === 0)
          return `Użycie: hub campaign <${[...missionDefinitions.keys()].join('|')}...|clear>`;
        const clear = args.length === 1 && args[0] === 'clear';
        const unknown = clear
          ? undefined
          : args.find((id) => !missionDefinitions.has(id));
        if (unknown) return `Nieznana misja: ${unknown}`;
        this.go({ scene: 'hub', campaign: clear ? 'none' : args.join(',') });
        return clear
          ? 'Kampania wyczyszczona (przeładowanie).'
          : `Ukończone misje: ${args.join(', ')} (przeładowanie).`;
      },
    );
    register(
      'hub arrive',
      'hub arrive <firstVisit|victory|death|mission <missionId>> — odtwórz przybycie do kryjówki',
      (args) => {
        if (args[0] === 'mission') {
          const id = args[1];
          if (args.length !== 2 || !id || !missionDefinitions.has(id))
            return 'Użycie: hub arrive mission <missionId>';
          this.endTalk();
          this.chatter.interrupt();
          this.setArrival({
            kind: 'victory',
            key: `debug:mission:${id}`,
            missionId: id,
          });
          return `Przybycie: victory po ${id}`;
        }
        const kind = args[0];
        if (
          args.length !== 1 ||
          (kind !== 'firstVisit' && kind !== 'victory' && kind !== 'death')
        )
          return 'Użycie: hub arrive <firstVisit|victory|death>';
        this.endTalk();
        this.chatter.interrupt();
        this.setArrival({ kind, key: `debug:${kind}` });
        return `Przybycie: ${kind}`;
      },
    );
    register(
      'hub trophies',
      'hub trophies <all|off> — pokaż wszystkie pamiątki na ścianie trofeów (tylko widok, bez zmiany zapisu)',
      (args) => {
        if (args.length !== 1 || (args[0] !== 'all' && args[0] !== 'off'))
          return 'Użycie: hub trophies <all|off>';
        trophyDebug.unlockAll = args[0] === 'all';
        this.screens.refresh?.();
        return trophyDebug.unlockAll
          ? 'Ściana trofeów: wszystkie pamiątki odblokowane (widok)'
          : 'Ściana trofeów: stan z zapisu';
      },
    );
    register(
      'hub open',
      `hub open <${stationList}> — otwórz nakładkę stacji`,
      (args) => {
        const id = HUB_STATION_IDS.find((station) => station === args[0]);
        if (args.length !== 1 || !id)
          return `Użycie: hub open <${stationList}>`;
        if (this.stations.opened)
          return `Stacja już otwarta: ${this.stations.opened}`;
        return this.stations.open(id)
          ? `Stacja: ${id}`
          : `Brak stacji w układzie: ${id}`;
      },
    );
    register(
      'hub look',
      `hub look <${lookList}> — spójrz na cel interakcji`,
      (args) => {
        const station = this.layout.stations.find(({ id }) => id === args[0]);
        const npc = this.layout.npcs?.find(({ id }) => id === args[0]);
        const eye = this.eyePosition();
        const focus =
          station?.focus ??
          (npc ? this.npcById.get(npc.id)?.focus : undefined) ??
          this.layout.props?.find((p) => p.id === args[0])?.focus ??
          (args[0] === 'cat' ? this.fauna?.petFocus(eye) : null);
        if (args.length !== 1 || !focus)
          return `Użycie: hub look <${lookList}>`;
        const dx = focus.position.x - eye.x;
        const dz = focus.position.z - eye.z;
        const dy = focus.position.y + (npc ? 0.35 : 0) - eye.y;
        this.pendingLook = {
          yaw: Math.atan2(-dx, -dz),
          pitch: Math.atan2(dy, Math.hypot(dx, dz)),
        };
        return `Patrzysz na: ${args[0]}`;
      },
    );
    register(
      'hub tp',
      'hub tp <x> <z> [yawDeg] [pitchDeg] [y] — teleport gracza (yaw 0 = patrzy w −Z, y = poziom podłogi)',
      (args) => {
        const [x, z, yaw = 0, pitch = 0, y = 0] = args.map(Number);
        if (
          args.length < 2 ||
          args.length > 5 ||
          [x, z, yaw, pitch, y].some((value) => !Number.isFinite(value))
        )
          return 'Użycie: hub tp <x> <z> [yawDeg] [pitchDeg] [y]';
        this.stand(true);
        const spawn = this.spawnPosition();
        this.player.teleport({ x: x!, y: spawn.y + y, z: z! });
        this.previous = this.player.getState();
        this.pendingLook = {
          yaw: (yaw! * Math.PI) / 180,
          pitch: (pitch! * Math.PI) / 180,
        };
        return `Gracz: ${x}, ${z}`;
      },
    );
    register(
      'hub talk',
      'hub talk <npc> — pokaż kolejną kwestię NPC (bez patrzenia na niego)',
      (args) => {
        const id = args[0];
        if (args.length !== 1 || !id || !this.dialogue.has(id))
          return `Użycie: hub talk <${this.npcTexts.npcs.map((npc) => npc.id).join('|')}>`;
        if (this.stations.opened)
          return `Stacja otwarta: ${this.stations.opened}`;
        const line = this.talkTo(id, true);
        return line ? `${line.name}: ${line.line}` : `Brak NPC: ${id}`;
      },
    );
    register(
      'hub kidscat',
      'hub kidscat — kot odpoczywa przy trasie dzieci, wymuś spotkanie',
      (args) => {
        const kidsCat = this.kidsCat,
          runtime = this.fauna?.runtime,
          ola = this.npcById.get('ola');
        if (args.length || !kidsCat || !runtime || !ola)
          return 'Użycie: hub kidscat (wymaga kota i dzieci na trasie)';
        const t = this.ctx.tuning.hub;
        const route = ola.def.route!.points;
        const to =
          route[
            (ola.route.segment + ola.route.direction + route.length) %
              route.length
          ]!;
        const dx = to.x - ola.position.x,
          dz = to.z - ola.position.z,
          d = Math.hypot(dx, dz) || 1;
        for (const side of [1, -1]) {
          const x = ola.position.x - (dz / d) * t.kidsCatDebugM * side,
            z = ola.position.z + (dx / d) * t.kidsCatDebugM * side;
          if (runtime.placeCatAt(x, z, t.kidsCatPetS + 12)) {
            kidsCat.force();
            return 'Węgielek odpoczywa przy trasie dzieci.';
          }
        }
        return 'Brak bezpiecznego miejsca dla kota przy trasie Oli.';
      },
    );
    register(
      'hub chatter',
      'hub chatter <id> — wymuś podsłuchiwaną rozmowę',
      (args) => {
        if (this.stations.opened)
          return `Stacja otwarta: ${this.stations.opened}`;
        if (
          args.length !== 1 ||
          !args[0] ||
          !this.npcTexts.conversations?.some((c) => c.id === args[0])
        )
          return 'Użycie: hub chatter <id rozmowy>';
        this.endTalk();
        this.chatter.force(args[0]);
        return `Rozmowa: ${args[0]}`;
      },
    );
    register(
      'hub blade',
      'hub blade on|off — pokaż lub ukryj ostrze',
      ([v]) => {
        this.bladeHidden = v === 'off';
        return this.bladeHidden ? 'Ostrze ukryte.' : 'Ostrze widoczne.';
      },
    );
    register(
      'hub cull',
      'hub cull on|off — wycinanie niewidocznych wnętrz (off: rysuj wszystko)',
      ([v]) => {
        if (!this.roomView) return 'Ta scena nie ma pomieszczeń.';
        this.roomView.culling = v !== 'off';
        return this.roomView.culling ? 'Wycinanie włączone.' : 'Rysuję całość.';
      },
    );
    register('hub dip', 'hub dip — wymuś spadek napięcia', (args) => {
      if (args.length) return 'Użycie: hub dip';
      this.powerDip.force();
      return 'Prąd przygasa.';
    });
    register(
      'hub nighttrain',
      'hub nighttrain — wymuś przejazd nocnej drezyny (tylko nocą)',
      () => {
        if (!this.nightTrain) return 'Drezyna jeździ tylko nocą.';
        this.nightTrain.force();
        return 'Drezyna wytacza się z tunelu.';
      },
    );
    register(
      'hub concert',
      'hub concert — Jarek zaczyna grać (tylko wieczorem)',
      () => {
        if (!this.concert) return 'Koncerty są tylko wieczorem.';
        this.concert.force();
        return 'Jarek stroi E od hamulca.';
      },
    );
    register(
      'hub ferry',
      'hub ferry — wymuś przypłynięcie łodzi z zaopatrzeniem (tylko o świcie)',
      () => {
        if (!this.ferry) return 'Łódź przypływa tylko o świcie.';
        this.ferry.force();
        return 'Łódź wypływa z tunelu.';
      },
    );
    register(
      'hub shift',
      'hub shift [evening|night|dawn] — pora stacji (przeładowuje scenę)',
      ([id]) => {
        if (id === undefined) return `Pora: ${this.shift}`;
        if (!isHubShift(id)) return `Pory: ${HUB_SHIFTS.join(', ')}`;
        const query = new URLSearchParams(this.params);
        query.set('scene', 'hub');
        query.set('shift', id);
        this.leave(`?${query}`);
        return `Pora: ${id}`;
      },
    );
    register('hub chronicle', 'hub chronicle — otwórz kronikę stacji', () =>
      this.openChronicleBook()
        ? `Kronika: ${this.chronicle.length} kartek`
        : 'Kronika niedostępna przy otwartym oknie, rozmowie lub na siedzeniu.',
    );
    register('hub map', 'hub map — przełącz plan stacji', () => {
      if (!this.hubMap) return 'Plan stacji niedostępny.';
      if (this.stations.opened || this.talk !== null)
        return 'Plan stacji niedostępny przy otwartej stacji lub rozmowie.';
      this.hubMap.toggle();
      return this.hubMap.isOpen
        ? 'Plan stacji: otwarty'
        : 'Plan stacji: zamknięty';
    });
    register('hub close', 'hub close — zamknij nakładkę stacji', () => {
      const closed = this.stations.opened;
      this.closeStation();
      return closed ? `Zamknięto: ${closed}` : 'Żadna stacja nie jest otwarta.';
    });
  }

  dispose(): void {
    trophyDebug.unlockAll = false;
    if (this.disposed) return;
    this.disposed = true;
    this.rewardChoice?.dispose();
    this.rewardChoice = null;
    this.book?.close();
    this.book = null;
    try {
      for (const off of this.off.splice(0)) off();
      this.stations?.dispose();
      this.markers?.dispose();
      this.screens?.dispose();
      this.prompt?.dispose();
      this.propView?.dispose();
      this.toys?.dispose();
      this.favorsView?.dispose();
      this.favorsUi?.dispose();
      this.warmth?.dispose();
      this.dialogUi?.dispose();
      this.hubMap?.dispose();
      this.chatterUi?.dispose();
      this.shiftUi?.dispose();
      this.npcs?.dispose();
      this.crowd?.dispose();
      this.metaBar?.dispose();
      this.guide?.dispose();
      this.fppView?.dispose();
      this.legs?.dispose();
      this.body?.dispose();
      this.fpsCamera?.dispose();
      this.player?.dispose();
      if (this.entities && this.playerId !== undefined)
        this.entities.destroy(this.playerId);
      this.world?.free();
    } finally {
      setPowerLevel(1);
      this.ctx?.audio?.setPowerLevel(1);
      this.decor?.dispose();
      this.soundscape?.dispose();
      this.nightTrainView?.dispose();
      this.ferryView?.dispose();
      this.turnstilesView?.dispose();
      this.starsView?.dispose();
      this.mentorView?.dispose();
      for (const { view } of this.screenViews) view.dispose();
      this.hideoutNotice?.dispose();
      this.ambience?.dispose();
      this.fauna?.dispose();
      this.dressing?.dispose();
      this.root.removeFromParent();
      this.root.clear();
      this.atmosphere?.dispose();
      for (const geometry of this.geometries) geometry.dispose();
      this.geometries.clear();
    }
  }
}
