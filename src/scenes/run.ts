import type { PhotoHost } from '../core/photo';
import { continuePrompt } from '../ui/endPrompt';
import { ZodError } from 'zod';
import { modeIdSchema, selectArena } from '../world/modeSchema';
import { modeDefinitions, modeSources } from '../world/modes';
import { synergyDefinitions } from '../progression/synergies';
import type { Scene as ThreeScene } from 'three';
import type { GameContext } from '../core/context';
import { replayChoice } from '../core/replayChoices';
import { hashSeed } from '../core/rng';
import type { EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import { Rng } from '../core/rng';
import type {
  MapNode,
  RoomPlanner,
  RunState,
  RunSummary,
} from '../core/runTypes';
import playerData from '../data/scenes/roomPlayer.json';
import { enemyDefinitions } from '../enemies/registry';
import type { ImplantDefinition } from '../progression/implantSchema';
import { implantDefinitions } from '../progression/implants';
import { RunEconomy } from '../progression/runEconomy';
import { resolveTalents } from '../progression/talents';
import { runIdOf } from '../progression/meta';
import { MetaManager, type ApplyRunResult } from '../progression/meta';
import {
  loadMetaManager,
  loadMetaManagerStrict,
  saveMetaManager,
  updateMetaManager,
} from '../progression/metaSave';
import missionStatus from '../data/ui/missionStatus.pl.json';
import { StartBlockedError } from '../core/startBlocked';
import { createIndexedDbSaveStore, SaveRefusedError } from '../core/save';
import type { RunEnded, SaveStore } from '../core/save';
import { localChallengeDate } from '../core/challengeDate';
import { pathToNode, pickRoomChain, rememberRoom } from '../world/roomChain';
import { loadoutDefinitions } from '../progression/loadout';
import { createRunSavePort } from '../ui/runSave';
import { choiceStatus } from '../progression/runEvents';
import { runEvents } from '../world/runEventSchema';
import { eventSector } from '../world/eventSector';
import { HtmlRunScreens } from '../ui/runScreens';
import { pickSplash, unlockedSplashAct, type SplashArt } from '../ui/splash';
import type { RunScreens } from '../ui/runScreens';
import { CommandRegistry } from '../ui/debugCommands';
import { preserveLiteFx } from '../render/fxMode';
import { registerMetaCommands } from '../ui/metaCommands';
import type { MetaCommandsHandle } from '../ui/metaCommands';
import { roomDefinitions } from '../world/rooms';
import type { RoomDefinition } from '../world/roomSchema';
import { RunManager } from '../world/run';
import { watchTraits } from '../enemies/traits/runTraits';
import { generateSectorMap, generateMissionMap } from '../world/sectorMap';
import { missionDefinitions } from '../world/missions';
import { MissionRadio } from '../ui/missionUi';
import { achievementDefinitions } from '../progression/achievementsSchema';
import { AchievementToast } from '../ui/achievementToast';
import { AchievementTracker } from '../progression/achievementTracker';
import type { SectorDefinition } from '../world/sectorSchema';
import {
  bulwarSector,
  kuroganeSector,
  pickEnemySector,
} from '../world/sectors';
import { roomPlanner } from '../world/threat';
import type { WavesDefinition } from '../world/waves';
import type { CameraPose, Scene } from './index';
import { getLiteFx } from '../render/fxMode';
import { warmUpRender } from '../render/renderWarmUp';
import { RoomScene } from './roomScene';
import {
  parseSquadParam,
  sanitizeSquad,
  scaleWavesForSquad,
  squadCountScale,
  squadOf,
} from '../allies/roster';
import type { SquadMemberState } from '../allies/roster';
import { RunInventoryMenu, buildRunInventoryView } from '../ui/runInventory';

const CUSTOM_LOADOUT_ID = 'custom';
const REWARD_SAVE_INTERVAL_MS = 2000;
const IDLE_INPUT: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};

export interface RunSavePort {
  loadRun(): Promise<RunState | null>;
  /** Zapis runu; `ended` oznacza zakończony, jeszcze nierozliczony run (ADR 0007 pkt 2). */
  saveRun(state: RunState, ended?: RunEnded): Promise<void>;
  clearRun(): Promise<void>;
  /** Zakończenie zapisanego runu (null = run w toku albo brak zapisu); brak metody = jak null. */
  loadEnded?(): Promise<RunEnded | null>;
  /** Run i jego zakończenie z jednego odczytu, żeby inna karta nie weszła pomiędzy. */
  loadSaved?(): Promise<{ run: RunState; ended?: RunEnded } | null>;
}

export interface RunRoom extends Scene {
  clear(): void;
  missionState?(): Pick<RunState, 'objectives' | 'objectiveProgress'>;
  /** Cisza po zwycięstwie: pokój tylko „dogrywa” oprawę, gracz nie może już zginąć. */
  enterVictoryHold?(): void;
  reserveContinue?(): void;
  readonly interactionBusy?: boolean;
  exportState(): Pick<
    RunState,
    'hp' | 'energy' | 'echoCharge' | 'perkCounters'
  > & {
    squad?: SquadMemberState[];
  };
}

export type RunRoomFactory = (
  room: RoomDefinition,
  run: RunState,
  waves: WavesDefinition,
) => RunRoom;

export interface RunSceneOptions {
  dailyChallenge?: boolean;
  params?: URLSearchParams;
  screens?: RunScreens;
  save?: RunSavePort;
  /** Zapis meta-progresu (domyślnie IndexedDB); `RunScene` czyta z niego nagrody i ekwipunek. */
  metaStore?: SaveStore;
  planner?: RoomPlanner;
  sector?: SectorDefinition;
  rooms?: ReadonlyMap<string, RoomDefinition>;
  createRoom?: RunRoomFactory;
  implantDefinitions?: ReadonlyMap<string, ImplantDefinition>;
  /** Przejście do innego adresu (domyślnie `location.assign`); w testach atrapa. */
  navigate?: (url: string) => void;
}

export type RunLogEntry =
  | { event: 'node_selected'; nodeId: string; type: MapNode['type'] }
  | { event: 'room_cleared'; nodeId: string }
  | { event: 'reward_offered'; nodeId: string; options: readonly string[] }
  | { event: 'implant_acquired'; id: string }
  | { event: 'run_ended'; outcome: 'victory' | 'death' };

/** Host pokoi i ekranów; stan rozgrywki prowadzi RunManager. */
export class RunScene implements Scene {
  readonly id = 'run';
  private ctx!: GameContext;
  private three!: ThreeScene;
  private manager!: RunManager;
  private economy!: RunEconomy;
  private screens!: RunScreens;
  private debugEvent?: string;
  private meta!: MetaManager;
  private metaCommands: MetaCommandsHandle | null = null;
  private tracker: AchievementTracker | null = null;
  private achievementToast: AchievementToast | null = null;
  private metaResult: ApplyRunResult | null = null;
  private defeatCause: string | undefined;
  /** Zakończony run czekający na trwały zapis nagrody (null = rozliczony albo w toku). */
  private ended: RunEnded | null = null;
  /** Błąd rozliczenia pokazywany w podsumowaniu: zapis meta albo samo naliczenie. */
  private rewardError: 'save' | 'apply' | null = null;
  private settling = false;
  /** Numer bieżącego rozliczenia: przeterminowana próba nie nadpisuje błędu nowszej. */
  private settleToken = 0;
  /** Nagroda tego runu była już na dysku, ale bez rekordu w `lastRuns` (neutralny tekst). */
  private rewardAlreadySaved = false;
  /** Gracz wychodzi z podsumowania: nawigacja czeka na kolejkę zapisów. */
  private leaving = false;
  private readonly navigate: (url: string) => void;
  private metaStore: SaveStore | null = null;
  private readonly save: RunSavePort;
  private challengeDay: string | null = null;
  private sector: SectorDefinition;
  private readonly rooms: ReadonlyMap<string, RoomDefinition>;
  private missionRadio?: MissionRadio;
  private inventory?: RunInventoryMenu;
  private room: RunRoom | null = null;
  private roomId: string | null = null;
  /** Debug: nieśmiertelność nakładana na każdy nowy pokój runu. */
  private godRun = false;
  private roomReady = false;
  private roomCommands: CommandRegistry | null = null;
  private forcedTrait?: string;
  private playerId: EntityId | null = null;
  private readonly friendlyIds = new Set<EntityId>();
  private readonly enemyKinds = new Map<EntityId, string>();
  private loading: Promise<void> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private pendingSaves = 0;
  private rewardSaveTimer: ReturnType<typeof setTimeout> | null = null;
  private immediateRewardSave = false;
  private pending: 'clear' | 'end' | null = null;
  private wait: {
    kind: 'clear' | 'victory' | 'death';
    remainingS: number;
    manual: boolean;
  } | null = null;
  private prompt?: HTMLElement;
  private playerDied = false;
  private disposed = false;
  private runError: string | null = null;
  private saveError: string | null = null;
  private readonly off: (() => void)[] = [];
  private readonly log: RunLogEntry[] = [];

  constructor(private readonly options: RunSceneOptions = {}) {
    this.save = options.save ?? createRunSavePort();
    this.sector = options.sector ?? kuroganeSector;
    this.rooms = options.rooms ?? roomDefinitions;
    this.navigate =
      options.navigate ??
      ((url) => {
        if (typeof location !== 'undefined') location.assign(url);
      });
  }

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    this.three = three;
    const params =
      this.options.params ??
      new URLSearchParams(
        typeof location === 'undefined' ? '' : location.search,
      );
    if (ctx.debug && params.get('debug') === '1' && params.has('trait'))
      this.forcedTrait = params.get('trait')!;
    this.meta = await loadMetaManager(this.getMetaStore(), ctx.bus);
    const continuing =
      !this.options.dailyChallenge && params.get('continue') === '1';
    const saved = continuing ? await this.loadSaved() : null;
    const checkpoint = saved?.state ?? null;
    if (this.disposed) return;
    if (!this.options.sector && !this.options.dailyChallenge) {
      if (checkpoint) {
        this.sector =
          checkpoint.sectorId === 'bulwar' ? bulwarSector : kuroganeSector;
      } else if (
        !continuing &&
        !params.has('mission') &&
        !params.has('mode') &&
        params.get('scene') === 'run'
      ) {
        // Podgląd jednego zestawu wrogów na wszystkich mapach runu.
        if (ctx.debug && params.get('sector') === 'bulwar')
          this.sector = bulwarSector;
      }
    }
    if (
      ctx.debug &&
      !params.has('mission') &&
      !params.has('mode') &&
      !this.options.dailyChallenge
    )
      this.debugEvent = runEvents.find((e) => e.id === params.get('event'))?.id;
    this.screens = this.options.screens ?? new HtmlRunScreens();
    if (typeof document !== 'undefined' && !ctx.replayChoices?.playback)
      this.inventory = new RunInventoryMenu(ctx, () =>
        buildRunInventoryView(this.manager.state),
      );
    // Przed RunManager: player_died może synchronicznie wyemitować run_ended.
    this.off.push(
      ctx.bus.on('player_died', ({ id, cause }) => {
        if (id !== this.playerId) return;
        this.playerDied = true;
        this.defeatCause = cause;
      }),
    );
    this.manager = new RunManager(ctx.bus, {
      now:
        ctx.attemptStartedAt === undefined
          ? undefined
          : () => ctx.attemptStartedAt!,
      generateMap: (seed) => {
        if (this.options.dailyChallenge)
          return generateSectorMap(this.sector, seed);
        const id = params.get('mission');
        const mission = id ? missionDefinitions.get(id) : undefined;
        if (id && !mission) throw new Error(`Nieznana misja: ${id}`);
        if (mission) return generateMissionMap(mission, this.sector, seed);
        const map = generateSectorMap(this.sector, seed);
        if (this.debugEvent) map.layers[0]![0]!.type = 'event';
        return map;
      },
      sector: this.sector,
      initialHp: playerData.maxHealth,
      initialEnergy: playerData.maxEnergy,
    });
    this.economy = new RunEconomy(
      this.manager,
      ctx.bus,
      this.sector,
      this.options.implantDefinitions ?? implantDefinitions,
    );
    const traits = watchTraits(
      ctx.bus,
      ctx.tuning.run.traitCredits,
      (n) => this.manager.addCredits(n),
      () => ({
        state: this.manager.state,
        sector: this.sector,
        forced: this.forcedTrait,
      }),
    );
    this.off.push(
      traits.dispose,
      ctx.bus.on('entity_spawned', ({ id, kind }) => {
        if (kind === 'player') {
          this.playerId = id;
          this.playerDied = false;
        } else if (kind === 'allyDrone' || kind.startsWith('ally:'))
          this.friendlyIds.add(id);
        else if (enemyDefinitions.has(kind)) this.enemyKinds.set(id, kind);
      }),
      ctx.bus.on('entity_despawned', ({ id }) => {
        if (id === this.playerId) this.playerId = null;
        this.friendlyIds.delete(id);
        this.enemyKinds.delete(id);
      }),
      ctx.bus.on('enemy_killed', ({ id, killer }) => {
        const kind = this.enemyKinds.get(id);
        const byTeam =
          killer === this.playerId ||
          (killer !== null && this.friendlyIds.has(killer));
        if (byTeam && kind && traits.credit(id))
          this.manager.creditKill(enemyDefinitions.get(kind)?.threatCost ?? 0);
      }),
      ctx.bus.on('node_selected', (payload) =>
        this.log.push({ event: 'node_selected', ...payload }),
      ),
      ctx.bus.on('room_cleared', ({ nodeId }) => {
        if (
          nodeId !== this.manager.state.currentNodeId ||
          this.manager.screen !== 'room'
        )
          return;
        if (this.wait || this.pending) return;
        this.log.push({ event: 'room_cleared', nodeId });
        const type = this.manager.currentNode?.type;
        if (type === 'combat' || type === 'elite') {
          const manual =
            !this.manager.state.missionId && !this.manager.state.modeId;
          this.wait = {
            kind: 'clear',
            manual,
            remainingS: this.ctx.tuning.run.rewardDelayS,
          };
          if (manual) this.room?.reserveContinue?.();
        } else this.schedule('clear');
      }),
      ctx.bus.on('reward_offered', ({ nodeId, options }) =>
        this.log.push({
          event: 'reward_offered',
          nodeId,
          options: [...options],
        }),
      ),
      ctx.bus.on('implant_acquired', ({ id }) => {
        this.log.push({ event: 'implant_acquired', id });
        this.scheduleRewardSave(true);
      }),
      ctx.bus.on('currency_changed', () => this.scheduleRewardSave(false)),
      ctx.bus.on('shop_purchase', () => this.scheduleRewardSave(true)),
      ctx.bus.on('run_ended', ({ outcome, summary, cause }) => {
        this.cancelRewardSave();
        this.defeatCause = outcome === 'death' ? cause : undefined;
        this.log.push({ event: 'run_ended', outcome });
        this.pending = null;
        this.wait = null;
        this.prompt?.remove();
        this.prompt = undefined;
        if (this.roomReady && outcome === 'death' && this.playerDied) {
          this.wait = {
            kind: 'death',
            manual: true,
            remainingS: this.ctx.tuning.run.deathLockS,
          };
        } else if (this.roomReady && outcome === 'victory') {
          const manual = !summary.modeId && !summary.missionId;
          const remainingS =
            !manual && getLiteFx() ? 0 : this.ctx.tuning.vfx.bossVictoryHoldS;
          if (manual || remainingS > 0) {
            this.wait = { kind: 'victory', manual, remainingS };
            this.room?.enterVictoryHold?.();
            if (manual) this.room?.reserveContinue?.();
          } else this.schedule('end');
        } else this.schedule('end');
        // Rozliczenie po ustawieniu ciszy/przejścia: jego odświeżenie nie pokaże podsumowania za wcześnie.
        // Przyrosty osiągnięć dochodzą do podsumowania przed zapisem `ended`, więc przeżywają odświeżenie.
        const squad = this.roomReady
          ? this.room?.exportState().squad
          : undefined;
        this.finishMeta({
          ...summary,
          ...(squad?.length && {
            allies: squad.map(({ id, kills }) => ({ id, kills: kills ?? 0 })),
          }),
          ...(this.tracker && { achievements: this.tracker.tracked }),
        });
      }),
    );
    if (this.options.dailyChallenge) {
      const day = localChallengeDate();
      const challenge = this.getMetaStore().challenge!;
      let started: boolean;
      try {
        started = await challenge.begin(day);
      } catch (error) {
        console.warn('Nie można rozpocząć wyzwania dnia.', error);
        if (!this.disposed) this.openChallengeHistory(params, true);
        return;
      }
      if (this.disposed) return;
      if (!started) {
        this.openChallengeHistory(params);
        return;
      }
      this.challengeDay = day;
      this.manager.newDailyRun(day);
      this.registerCommands();
      this.showMap();
      return;
    }
    this.tracker = new AchievementTracker(ctx.bus, {
      base: this.meta.state.achievements,
      clock: () => this.manager.state.elapsedS,
      active: () => this.manager.active,
    });
    if (typeof document !== 'undefined')
      this.achievementToast = new AchievementToast(ctx.bus);
    if (continuing) {
      const state = checkpoint;
      const ended = saved?.ended ?? null;
      if (!state) {
        // Np. odświeżenie podsumowania po rozliczeniu: nie ma czego wznawiać.
        console.warn('Brak zapisu runu do wznowienia; powrót do menu.');
        this.navigate('/');
        return;
      }
      if (ended) {
        // Zakończony, nierozliczony run: rozliczenie i podsumowanie zamiast wznowienia gry.
        this.manager.restoreEnded(state, ended.summary);
        this.ended = ended;
        this.registerCommands();
        this.settle();
        await this.saving;
        return;
      }
      if (state.loadoutId !== CUSTOM_LOADOUT_ID)
        this.validateLoadout(state.loadoutId);
      this.manager.restore(state);
      this.tracker?.restore(state.achievementProgress);
    } else {
      // Nowy run nadpisze zapis runu: zostawiony, nierozliczony run najpierw rozliczamy.
      // Gdy się nie uda, zostajemy na jego podsumowaniu (ponowienie albo porzucenie nagrody).
      const leftover = await this.loadLeftover();
      if (this.disposed) return;
      if (leftover) {
        this.manager.restoreEnded(leftover.state, leftover.ended.summary);
        this.ended = leftover.ended;
        this.settle();
        await this.saving;
        if (this.disposed) return;
        if (this.ended) {
          this.registerCommands();
          this.refresh();
          return;
        }
        this.metaResult = null;
        this.rewardAlreadySaved = false;
      }
      const modeId =
        params.get('scene') === 'conquest' ||
        params.get('scene') === 'weatherTest'
          ? 'conquest'
          : params.has('mode')
            ? modeIdSchema.parse(params.get('mode'))
            : undefined;
      if (modeId && params.has('mission'))
        throw new Error('Tryb i misja wykluczają się.');
      const missionId = params.get('mission');
      const mission = missionId ? missionDefinitions.get(missionId) : undefined;
      if (mission?.kind === 'side')
        throw new Error('Zlecenie mieszkańca wymaga sceny misji liniowej.');
      if (
        mission &&
        !mission.requires.every((id) =>
          this.meta.state.campaign.completed.includes(id),
        )
      )
        throw new StartBlockedError(missionStatus.missionLocked);
      const loadout = params.get('loadout') ?? 'classic';
      const seed = params.get('seed') ?? String(ctx.rng.getState());
      // Seed wpisany ręcznie ma dać każdemu te same mapy, więc pomija kolejkę ostatnio granych
      // i listę pokonanych bossów.
      const history =
        !mission && !modeId && (!params.has('seed') || params.has('randomSeed'))
          ? this.meta.state
          : undefined;
      const recentRooms = history?.recentRooms;
      const defeatedBosses = history?.defeatedBosses;
      const arenaId = modeId
        ? selectArena(
            modeSources[modeId],
            params.get('seed') ?? undefined,
            params.get('arena'),
            ctx.debug,
          )
        : undefined;
      // Drużyna z kryjówki: tylko odblokowani (tryb debug bierze każdego), najwyżej `maxPicked`.
      const squad = sanitizeSquad(
        mission ? [] : parseSquadParam(params.get('squad')),
        this.meta.state.campaign.completed,
        ctx.tuning.allies.maxPicked,
        ctx.debug,
      );
      if (loadout === 'meta') {
        const meta = this.meta.state;
        this.manager.newRun(seed, CUSTOM_LOADOUT_ID, {
          mission,
          modeId,
          arenaId,
          recentRooms,
          defeatedBosses,
          loadout: this.meta.loadout(),
          talents: meta.talents,
          gear: this.meta.runGear(),
          powerLevels: this.meta.runPowerLevels(),
          threatLevel: meta.threat.selected,
          baseMaxHealth: playerData.maxHealth,
          allyProgress: meta.allies,
          squad,
        });
      } else {
        this.validateLoadout(loadout);
        this.manager.newRun(seed, loadout, {
          gear: this.meta.runGear(),
          baseMaxHealth: playerData.maxHealth,
          mission,
          modeId,
          arenaId,
          recentRooms,
          defeatedBosses,
          allyProgress: this.meta.state.allies,
          squad,
        });
      }
    }
    const mission = missionDefinitions.get(this.manager.state.missionId ?? '');
    if (mission && typeof document !== 'undefined') {
      this.missionRadio = new MissionRadio(mission);
      if (!this.manager.state.visited.length)
        this.missionRadio.signal('runStart');
    }
    this.registerCommands();
    this.showMap();
    await this.saving;
    if (this.manager.state.modeId) {
      const node = this.manager.state.map.layers[0]![0]!;
      this.selectNode(node.id, false);
      await this.loading;
    }
  }

  private getMetaStore(): SaveStore {
    this.metaStore ??= this.options.metaStore ?? createIndexedDbSaveStore();
    return this.metaStore;
  }

  private openChallengeHistory(current: URLSearchParams, error = false): void {
    const params = new URLSearchParams({ daily: error ? 'error' : '1' });
    if (current.get('debug') === '1') params.set('debug', '1');
    preserveLiteFx(current, params);
    this.navigate(`/?${params}`);
  }

  /**
   * Kolejność (ADR 0007 pkt 2): applyRun, zapis meta, clearRun. Zapis runu znika dopiero po
   * udanym zapisie meta; inaczej zostaje z `ended`, a podsumowanie proponuje ponowienie.
   */
  private finishMeta(summary: RunSummary): void {
    this.ended = {
      runId: runIdOf(this.manager.state),
      summary: structuredClone(summary),
    };
    this.metaResult = null;
    this.rewardAlreadySaved = false;
    this.settle();
  }

  /**
   * Rozlicza `this.ended` w kolejce zapisów. Po `tuning.run.rewardSaveTimeoutS` wisząca próba
   * pokazuje błąd i pozwala ponowić; ponowienie czeka w kolejce za nią (bez równoległych zapisów).
   */
  private settle(): void {
    if (!this.ended || this.settling) return;
    const token = ++this.settleToken;
    this.settling = true;
    this.rewardError = null;
    const timer = setTimeout(() => {
      if (this.disposed || token !== this.settleToken || !this.settling) return;
      console.warn('Rozliczenie nagrody trwa zbyt długo; można ponowić.');
      this.settling = false;
      this.rewardError = 'save';
      this.refresh();
    }, this.ctx.tuning.run.rewardSaveTimeoutS * 1000);
    this.refresh();
    this.persist(async () => {
      try {
        await this.settleOnce(token);
      } finally {
        clearTimeout(timer);
        if (token === this.settleToken) this.settling = false;
        this.refresh();
      }
    });
  }

  /**
   * Jedna próba rozliczenia: ślad `ended` w zapisie runu, świeży odczyt meta z dysku (błąd
   * odczytu nie nadpisuje meta), `applyRun` (idempotentne po runId), zapis meta, `clearRun`.
   * Nagroda już obecna na dysku: bez zapisu meta, tylko `clearRun` i podsumowanie.
   */
  private async settleOnce(token: number): Promise<void> {
    const ended = this.ended;
    if (!ended) return;
    const fail = (
      kind: 'save' | 'apply',
      message: string,
      error: unknown,
    ): void => {
      console.warn(message, error);
      if (token === this.settleToken) this.rewardError = kind;
    };
    if (this.challengeDay) {
      try {
        const { outcome, elapsedS, kills, roomsCleared } = ended.summary;
        await this.getMetaStore().challenge!.finish(this.challengeDay, {
          outcome,
          elapsedS,
          kills,
          roomsCleared,
        });
        this.ended = null;
        this.rewardError = null;
      } catch (error) {
        fail('save', 'Nie można zapisać wyniku wyzwania.', error);
      }
      return;
    }
    try {
      await this.save.saveRun(this.manager.serialize(), ended);
    } catch (error) {
      // Dane odrzucone przez walidację nie zmienią się po ponowieniu: zostaje „Porzuć nagrodę”.
      fail(
        error instanceof ZodError ? 'apply' : 'save',
        'Nie można zapisać zakończenia runu.',
        error,
      );
      return;
    }
    const store = this.getMetaStore();
    let meta: MetaManager;
    try {
      meta = await loadMetaManagerStrict(store, this.ctx.bus);
    } catch (error) {
      fail(
        'save',
        'Nie można odczytać meta-progresu; zapis nietknięty.',
        error,
      );
      return;
    }
    let result: ApplyRunResult;
    try {
      result = meta.applyRun(ended.summary, ended.runId);
    } catch (error) {
      fail('apply', 'Nie można naliczyć nagród meta.', error);
      return;
    }
    if (result.applied) {
      const boss = this.defeatedBossRoom(ended.summary);
      if (boss) meta.addDefeatedBoss(boss);
      try {
        await saveMetaManager(store, meta);
      } catch (error) {
        fail(
          error instanceof ZodError ? 'apply' : 'save',
          'Nie można zapisać meta-progresu.',
          error,
        );
        return;
      }
    }
    this.adoptMeta(meta);
    this.metaResult = result.applied ? result : this.recordedResult(ended);
    this.rewardAlreadySaved = this.metaResult === null;
    this.ended = null;
    this.rewardError = null;
    try {
      await this.save.clearRun();
    } catch (error) {
      // Nagroda jest zapisana; zostawiony ślad `ended` przy Kontynuuj tylko się wyczyści.
      console.warn('Nie można usunąć zapisu runu.', error);
    }
    this.dropContinueParam();
  }

  /** Nagroda z rekordu `lastRuns`, gdy run był już rozliczony na dysku (bez awansu w widoku). */
  private recordedResult(ended: RunEnded): ApplyRunResult | null {
    const record = this.meta.state.lastRuns.find(
      (run) => run.runId === ended.runId,
    );
    if (!record) return null;
    const level = this.meta.level;
    return {
      applied: false,
      rewards: record.rewards,
      achievements: (record.achievements ?? []).map((id) => {
        const def = achievementDefinitions.get(id);
        return {
          id,
          reward: { data: def?.reward.data ?? 0 },
        };
      }),
      levelBefore: level,
      levelAfter: level,
      threatUnlocked: false,
    };
  }

  /** Świeżo wczytany i rozliczony stan meta staje się stanem sceny (także dla komend meta). */
  private adoptMeta(meta: MetaManager): void {
    this.meta = meta;
    this.tracker?.setBase(meta.state.achievements);
    if (!this.metaCommands || this.disposed) return;
    this.metaCommands.dispose();
    this.metaCommands = registerMetaCommands(
      this.ctx.commands,
      this.meta,
      this.getMetaStore(),
      { onRewardChoice: () => this.refresh() },
    );
  }

  /** Jawna decyzja gracza po błędzie naliczenia: usuwa zapis runu bez nagrody. */
  private abandonReward(): void {
    if (!this.ended || this.rewardError !== 'apply') return;
    this.persist(async () => {
      try {
        await this.save.clearRun();
        this.ended = null;
        this.rewardError = null;
        this.dropContinueParam();
      } catch (error) {
        console.warn('Nie można usunąć zapisu runu.', error);
      } finally {
        this.refresh();
      }
    });
  }

  private async loadSaved(): Promise<{
    state: RunState;
    ended: RunEnded | null;
  } | null> {
    if (this.save.loadSaved) {
      const saved = await this.save.loadSaved();
      return saved && { state: saved.run, ended: saved.ended ?? null };
    }
    const state = await this.save.loadRun();
    return state && { state, ended: (await this.save.loadEnded?.()) ?? null };
  }

  /** Zostawiony w zapisie zakończony run (błąd odczytu wstrzymuje nowy run). */
  private async loadLeftover(): Promise<{
    state: RunState;
    ended: RunEnded;
  } | null> {
    if (!this.save.loadSaved && !this.save.loadEnded) return null;
    try {
      const saved = await this.loadSaved();
      return saved?.ended ? { state: saved.state, ended: saved.ended } : null;
    } catch (error) {
      throw new Error(
        'Nie można odczytać zapisu runu; nowy run wstrzymany, żeby nie nadpisać nierozliczonej nagrody.',
        { cause: error },
      );
    }
  }

  /** Po rozliczeniu `continue=1` nie ma już czego wznawiać: odświeżenie nie rzuci błędem. */
  private dropContinueParam(): void {
    if (typeof location === 'undefined' || typeof history === 'undefined')
      return;
    const params = new URLSearchParams(location.search);
    if (params.get('continue') !== '1') return;
    params.delete('continue');
    history.replaceState(
      null,
      '',
      `${location.pathname}?${params}${location.hash}`,
    );
  }

  /** Odświeżenie ekranu; podsumowanie po ciszy zwycięstwa pokaże flushTransitions. */
  private refresh(): void {
    if (!this.wait && this.pending === null) this.show();
  }

  /** Wyjście z podsumowania czeka na kolejkę zapisów (przyciski w stanie zapisywania). */
  private leave(go: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    this.refresh();
    void this.saving.then(() => {
      if (!this.disposed) go();
    });
  }

  private validateLoadout(id: string): void {
    if (!loadoutDefinitions.has(id))
      throw new Error(`Nieznany ekwipunek: ${id}`);
  }

  private show(): void {
    if (this.disposed || this.ending) return;
    // Drugi argument to dawny moduł za elitę: zostaje w formacie powtórek, gra go pomija.
    const pickReward = replayChoice(
      this.ctx.replayChoices,
      'chooseReward',
      (id) => {
        if (this.economy.chooseReward(id)) this.showMap();
      },
    );
    this.screens.show(
      {
        screen: this.manager.screen,
        enemySector: (node) => this.enemySector(node),
        event: this.manager.event
          ? {
              definition: this.manager.event,
              maxHp: this.economy.maxHealth(),
              result: this.manager.eventResult,
            }
          : undefined,
        state: this.manager.serialize(),
        nodes: structuredClone(this.manager.availableNodes()),
        summary: this.manager.summary,
        dailyChallenge: this.options.dailyChallenge,
        cause: this.defeatCause,
        // Nagrody dopiero po potwierdzonym zapisie meta.
        meta:
          this.metaResult && !this.rewardError && !this.settling
            ? this.metaResult
            : undefined,
        rewardError: this.rewardError,
        rewardPending: this.settling,
        rewardAlreadySaved: this.rewardAlreadySaved,
        rewardChoice: this.pendingRewardChoiceView(),
        leaving: this.leaving,
        busy: this.manager.screen === 'room' && !this.roomReady,
        splash: this.loadingSplash(),
        error: this.runError,
        canReroll: this.economy.canReroll(),
        offers: (() => {
          const definitions =
            this.options.implantDefinitions ?? implantDefinitions;
          const buildTags = [
            ...this.manager.state.loadout.tags,
            ...resolveTalents(this.manager.state.talents).tags,
          ];
          const tagsWithout = (removed?: string) => [
            ...buildTags,
            ...this.manager.state.implants.flatMap((id) =>
              id === removed ? [] : (definitions.get(id)?.tags ?? []),
            ),
          ];
          const tags = tagsWithout();
          const active = (
            all: string[],
            def: (typeof synergyDefinitions)[number],
          ) =>
            def.requires.every((tag) => all.includes(tag)) &&
            Object.entries(def.requiresCount ?? {}).every(
              ([tag, count]) =>
                all.filter((entry) => entry === tag).length >= count,
            );
          const describe = (id: string, price?: number) => {
            const implant = definitions.get(id)!;
            const target =
              this.manager.screen === 'rest' && implant.upgradesTo
                ? definitions.get(implant.upgradesTo)
                : undefined;
            const nextTags = target
              ? [...tagsWithout(id), ...target.tags]
              : [...tags, ...implant.tags];
            return {
              id,
              label: implant.name,
              price,
              description: implant.description,
              rarity: implant.rarity,
              tags: (target ?? implant).tags,
              nextRarity: target?.rarity,
              evolution: target
                ? [target.name, target.description].join(' — ')
                : undefined,
              synergies: synergyDefinitions
                .filter((def) => !active(tags, def) && active(nextTags, def))
                .map((def) => def.name),
            };
          };
          if (this.manager.screen === 'reward')
            return this.economy.offerReward().map((id) => describe(id));
          if (this.manager.screen === 'shop')
            return this.economy
              .stockShop()
              .map(({ id, price }) => describe(id, price));
          if (this.manager.screen === 'rest')
            return this.economy.upgradeOptions().map((id) => describe(id));
          return [];
        })(),
        healPrice: this.sector.economy?.shopHealPrice,
        healAmount: this.economy.healAmount(),
        fallbackCredits: this.sector.economy?.emptyRewardCredits,
      },
      {
        selectNode: replayChoice(this.ctx.replayChoices, 'selectNode', (id) => {
          this.selectNode(id);
        }),
        chooseEvent: replayChoice(
          this.ctx.replayChoices,
          'chooseEvent',
          (id) => {
            if (this.manager.resolveEvent(id, this.economy)) this.saveAndShow();
          },
        ),
        chooseReward: (id) => pickReward(id, undefined),
        reroll: replayChoice(this.ctx.replayChoices, 'reroll', (id) => {
          if (!this.economy.reroll(id)) return;
          this.scheduleRewardSave(true);
          this.show();
        }),
        buy: replayChoice(this.ctx.replayChoices, 'buy', (id) => {
          this.economy.buy(id);
          this.show();
        }),
        rest: replayChoice(this.ctx.replayChoices, 'rest', (choice, id) => {
          if (this.economy.rest(choice, id)) {
            this.disposeRoom();
            this.showMap();
          }
        }),
        next: replayChoice(this.ctx.replayChoices, 'next', () => {
          if (
            this.manager.screen === 'reward' &&
            this.economy.offerReward().length
          )
            return;
          if (this.manager.screen === 'reward') this.economy.chooseReward();
          if (this.manager.screen === 'map' || this.manager.returnToMap()) {
            this.disposeRoom();
            this.showMap();
          }
        }),
        newRun: this.challengeDay
          ? undefined
          : () => {
              const seed = Array.from(
                crypto.getRandomValues(new Uint32Array(4)),
                (value) => value.toString(16),
              ).join('-');
              const params = new URLSearchParams({
                scene: 'run',
                seed,
                randomSeed: '1',
                loadout:
                  this.manager.state.loadoutId === CUSTOM_LOADOUT_ID
                    ? 'meta'
                    : this.manager.state.loadoutId,
              });
              if (this.manager.state.modeId)
                params.set('mode', this.manager.state.modeId);
              this.leave(() => this.navigate(`/?${params}`));
            },
        history: this.challengeDay
          ? () => {
              const current =
                this.options.params ??
                new URLSearchParams(
                  typeof location === 'undefined' ? '' : location.search,
                );
              this.leave(() => this.openChallengeHistory(current));
            }
          : undefined,
        hub: () => {
          const current = new URLSearchParams(
            typeof location === 'undefined' ? '' : location.search,
          );
          const params = new URLSearchParams({ scene: 'hub' });
          if (current.get('debug') === '1') params.set('debug', '1');
          preserveLiteFx(current, params);
          this.leave(() => this.navigate(`/?${params}`));
        },
        menu: () => {
          this.leave(() => this.navigate('/'));
        },
        exchange: () => ({
          manager: this.meta,
          save: (draft) => saveMetaManager(this.getMetaStore(), draft),
        }),
        claimRewardCard: (runId, cardId) => this.claimRewardCard(runId, cardId),
        ...(this.rewardError === 'save' && !this.settling
          ? { retrySave: () => this.settle() }
          : {}),
        ...(this.rewardError === 'apply' && this.ended
          ? { abandonReward: () => this.abandonReward() }
          : {}),
      },
    );
  }

  /** Wybór nagrody tego runu, dopiero po potwierdzonym zapisie meta (nie dla wyzwania dnia). */
  private pendingRewardChoiceView() {
    if (
      this.challengeDay ||
      this.manager.screen !== 'summary' ||
      !this.metaResult ||
      this.rewardError ||
      this.settling
    )
      return undefined;
    const pending = this.meta.pendingRewardChoice;
    return pending && pending.runId === runIdOf(this.manager.state)
      ? pending
      : undefined;
  }

  /**
   * Odbiór karty na kopii meta: stan sceny zmienia się dopiero po zapisie (błąd zapisu zostawia
   * nakładkę i pozwala wybrać ponownie). Odrzucenie przekazuje błąd do nakładki.
   */
  private async claimRewardCard(runId: string, cardId: string): Promise<void> {
    const store = this.getMetaStore();
    const draft = MetaManager.restore(this.meta.serialize(), this.ctx.bus);
    draft.claimRunRewardCard(runId, cardId);
    await saveMetaManager(store, draft);
    this.adoptMeta(draft);
    this.refresh();
  }

  private showMap(): void {
    this.saveAndShow();
  }

  private saveAndShow(): void {
    this.cancelRewardSave();
    if (this.challengeDay) {
      this.show();
      return;
    }
    if (this.tracker) this.manager.setAchievementProgress(this.tracker.tracked);
    const state = this.manager.serialize();
    this.persist(async () => {
      await this.save.saveRun(state);
      if (this.disposed || typeof location === 'undefined') return;
      const params = new URLSearchParams(location.search);
      if (params.get('scene') !== 'run') return;
      params.set('continue', '1');
      params.delete('seed');
      params.delete('randomSeed');
      params.delete('loadout');
      history.replaceState(
        null,
        '',
        `${location.pathname}?${params}${location.hash}`,
      );
    });
    this.show();
  }

  private persist(operation: () => Promise<void>): void {
    this.pendingSaves++;
    this.saving = this.saving
      .then(operation)
      .catch((error: unknown) => {
        this.saveError = error instanceof Error ? error.message : String(error);
        console.warn('Nie można zapisać runu.', error);
      })
      .finally(() => {
        this.pendingSaves--;
      });
  }

  private cancelRewardSave(): void {
    if (this.rewardSaveTimer !== null) clearTimeout(this.rewardSaveTimer);
    this.rewardSaveTimer = null;
    this.immediateRewardSave = false;
  }

  private scheduleRewardSave(immediate: boolean): void {
    if (this.challengeDay || this.disposed || !this.manager.active) return;
    if (immediate) {
      if (this.immediateRewardSave) return;
      this.cancelRewardSave();
      this.immediateRewardSave = true;
      // Koszt, implant i leczenie muszą znaleźć się w tej samej migawce.
      queueMicrotask(() => {
        if (!this.immediateRewardSave) return;
        this.immediateRewardSave = false;
        this.saveRewards();
      });
    } else if (this.rewardSaveTimer === null && !this.immediateRewardSave) {
      this.rewardSaveTimer = setTimeout(() => {
        this.rewardSaveTimer = null;
        this.saveRewards();
      }, REWARD_SAVE_INTERVAL_MS);
    }
  }

  private saveRewards(): void {
    if (this.disposed || !this.manager.active) return;
    const state = this.manager.checkpoint();
    this.persist(() => this.save.saveRun(state));
  }

  private selectNode(id: string, resume = true): boolean {
    if (this.disposed || this.loading) return false;
    const forced =
      this.debugEvent &&
      this.manager.state.map.layers[0]?.[0]?.id === id &&
      this.manager.state.map.layers[0][0].type === 'event';
    if (
      !(forced
        ? this.manager.forceEvent(id, this.debugEvent!)
        : this.manager.selectNode(id))
    )
      return false;
    const type = this.manager.currentNode!.type;
    if (type === 'shop' || type === 'rest') {
      this.manager.completeRoom();
      this.show();
      return true;
    }
    this.show();
    if (this.manager.screen === 'event') return true;
    if (resume) this.ctx.resume?.();
    this.loading = this.openRoom()
      .catch((error: unknown) => {
        this.runError = error instanceof Error ? error.message : String(error);
        this.show();
      })
      .finally(() => {
        this.loading = null;
      });
    return true;
  }

  private chooseRoom(node: MapNode, seed: string | number): RoomDefinition {
    const nodes = new Map(
      this.manager.state.map.layers.flat().map((entry) => [entry.id, entry]),
    );
    // Ekrany bez mapy nie powinny zużywać układów walki z puli zapasowej.
    const path = pathToNode(this.manager.state.visited, node.id).filter(
      (id) => {
        const type = nodes.get(id)?.type;
        return type !== 'shop' && type !== 'rest' && type !== 'event';
      },
    );
    const ids = pickRoomChain(
      seed,
      path,
      (id) => this.roomCandidates(nodes.get(id) ?? node).map((room) => room.id),
      {
        rooms: this.manager.state.recentRooms ?? [],
        window: this.manager.state.recentRooms
          ? this.ctx.tuning.run.mapRepeatWindow
          : 0,
      },
    );
    const id = ids[ids.length - 1]!;
    const room = this.rooms.get(id);
    if (!room) throw new Error(`Nieznany pokój: ${id}`);
    return room;
  }

  /** Zwykły run losuje zestaw wrogów dla każdej mapy; misje, tryby i wyzwanie dnia mają stały. */
  private mixesEnemies(): boolean {
    const { missionId, modeId } = this.manager.state;
    return (
      !this.options.sector &&
      !this.challengeDay &&
      !missionId &&
      !modeId &&
      this.sector === kuroganeSector
    );
  }

  /** Zestaw wrogów węzła; ten sam dla fal i dla zapowiedzi elity na mapie. */
  private enemySector(node: MapNode): SectorDefinition {
    return this.mixesEnemies()
      ? pickEnemySector(this.manager.state.seed, node.id)
      : this.sector;
  }

  /** Mapa bossa pokonanego w zwykłym runie; misje i tryby mają własne finały. */
  private defeatedBossRoom(summary: RunSummary): string | null {
    const { missionId, modeId, seed } = this.manager.state;
    const node = this.manager.currentNode;
    if (summary.outcome !== 'victory' || missionId || modeId) return null;
    if (node?.type !== 'boss' || node.fixed) return null;
    return this.chooseRoom(node, seed).id;
  }

  /** Dopisuje wylosowaną mapę walki do kolejki gracza; sklepy, misje, tryby i wyzwanie dnia pomija. */
  private noteRoom(node: MapNode, roomId: string): void {
    const { missionId, modeId } = this.manager.state;
    if (this.challengeDay || missionId || modeId || node.fixed) return;
    if (!['combat', 'elite', 'boss'].includes(node.type)) return;
    if (this.meta.state.recentRooms?.at(-1) === roomId) return;
    this.meta.setRecentRooms(
      rememberRoom(this.meta.state.recentRooms ?? [], roomId),
    );
    const store = this.getMetaStore();
    this.persist(async () => {
      try {
        // Gracz bez zapisu meta nie dostaje go przez samo wejście na mapę.
        if (!(await store.loadMeta())) return;
        await updateMetaManager(store, (meta) => {
          meta.setRecentRooms(
            rememberRoom(meta.state.recentRooms ?? [], roomId),
          );
          return true;
        });
      } catch (error) {
        console.warn('Nie można zapisać kolejki map.', error);
      }
    });
  }

  private roomCandidates(node: MapNode): RoomDefinition[] {
    const mission = missionDefinitions.get(this.manager.state.missionId ?? '');
    if (node.fixed) {
      const room = this.rooms.get(node.fixed.roomId);
      if (!room) throw new Error(`Nieznany pokój: ${node.fixed.roomId}`);
      return [room];
    }
    const pool =
      mission?.roomPools?.find(
        (entry) =>
          entry.type === node.type &&
          entry.fromLayer <= node.layer &&
          entry.toLayer >= node.layer,
      )?.rooms ?? this.sector.roomPools?.[node.type];
    const candidates = pool
      ? pool.map((id) => {
          const room = this.rooms.get(id);
          if (!room) throw new Error(`Nieznany pokój w puli sektora: ${id}`);
          return room;
        })
      : [...this.rooms.values()].filter((room) => room.type === node.type);
    // Zapas dla sektorów bez puli danego typu: układ zwykłej walki.
    const open = candidates.filter((room) => !room.arena?.exclusive);
    // Finał runu: najpierw bossowie, których gracz jeszcze nie pokonał; potem wszyscy.
    const beaten =
      node.type === 'boss' ? (this.manager.state.defeatedBosses ?? []) : [];
    const unbeaten = open.filter((room) => !beaten.includes(room.id));
    const eligible = unbeaten.length ? unbeaten : open;
    const available = eligible.length
      ? eligible
      : [...this.rooms.values()].filter(
          (room) => room.type === 'combat' && !room.arena?.exclusive,
        );
    return available.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }

  /**
   * Losowy splashart ekranu ładowania pokoju spośród odblokowanych aktów.
   * W `fx=lite` (testy) bez obrazu.
   */
  private loadingSplash(): SplashArt | undefined {
    if (
      getLiteFx() ||
      this.manager.screen !== 'room' ||
      this.roomReady ||
      !this.manager.currentNode
    )
      return undefined;
    const entry = pickSplash(
      unlockedSplashAct(
        this.meta.state.campaign.completed.length
          ? this.meta.state.campaign.completed
          : this.meta.state.stats.victories,
      ),
    );
    return entry ?? undefined;
  }

  private async openRoom(): Promise<void> {
    const node = this.manager.currentNode!;
    const state = this.manager.serialize();
    const rng = new Rng(state.seed);
    const layout = this.chooseRoom(node, state.seed);
    this.noteRoom(node, layout.id);
    // Pokój bossa (layout.bossEnemy) nie ma fal: walkę prowadzi boss, nie WaveDirector.
    const bossRoom = node.type === 'boss' && layout.bossEnemy !== undefined;
    const mission = missionDefinitions.get(state.missionId ?? '');
    const missionSector = structuredClone(this.enemySector(node));
    if (state.missionId || state.modeId) delete missionSector.eliteTraits;
    if (mission?.enemies && missionSector.threat) {
      missionSector.threat.unlockLayer = {};
      for (const type of ['combat', 'elite'] as const) {
        const pool = missionSector.threat.pools[type];
        if (pool)
          missionSector.threat.pools[type] = Object.fromEntries(
            Object.entries(pool).filter(([id]) =>
              mission.enemies!.includes(id),
            ),
          );
      }
    }
    const plannedWaves: WavesDefinition =
      state.modeId || bossRoom
        ? {
            id: `room:${node.id}`,
            firstBreakS: 0,
            breakS: 0,
            maxAlive: state.modeId
              ? state.modeId === 'conquest'
                ? modeDefinitions.conquest.maxAlive
                : (layout.arena?.maxAlive ??
                  modeDefinitions[state.modeId].maxAlive)
              : bossRoom
                ? (layout.maxAlive ?? 1)
                : 1,
            minSpawnDistance: 0,
            spawnPoints: [],
            waves: [],
          }
        : (this.options.planner ?? roomPlanner).planWaves(
            layout,
            eventSector(missionSector, node, state, layout),
            node.type === 'combat' || node.type === 'elite'
              ? node
              : { ...node, type: 'combat' },
            rng,
            state.threatLevel,
            this.forcedTrait,
          );
    // Drużyna gracza: więcej wrogów w falach (tryby bez fal dostają mocniejszych wrogów w pokoju).
    const waves = scaleWavesForSquad(
      plannedWaves,
      squadCountScale(
        squadOf(state).length,
        this.ctx.tuning.allies.enemyCountPerAlly,
      ),
    );
    const room =
      this.options.createRoom?.(layout, state, waves) ??
      new RoomScene(layout, state, waves, {
        hostedDeath: true,
        allyProgress: this.meta.state.allies,
        implantDefinitions: this.options.implantDefinitions,
        missionSignal: (trigger) => this.missionRadio?.signal(trigger),
      });
    this.room = room;
    this.roomId = layout.id;
    this.roomCommands = new CommandRegistry();
    try {
      await room.init(
        {
          ...this.ctx,
          commands: this.roomCommands,
          rng: rng.fork(`room:${node.id}`),
        },
        this.three,
      );
    } catch (error) {
      try {
        room.dispose();
      } catch {
        // Niedokończony init: sprzątanie motywu robi dispose() w finally.
      }
      this.room = null;
      this.roomId = null;
      this.roomCommands = null;
      throw error;
    }
    // Ekran ładowania pokoju jeszcze zasłania obraz: shadery i tekstury nowego pokoju kompilujemy teraz.
    await warmUpRender().catch((error: unknown) =>
      console.warn('Rozgrzewka renderu pokoju nie powiodła się.', error),
    );
    if (this.disposed) {
      room.dispose();
      this.room = null;
      return;
    }
    // Debug/testy: `god` wydane poza pokojem włącza nieśmiertelność na cały run — każdy pokój
    // dostaje ją przed pierwszym krokiem symulacji (fx=lite na wolnym CI liczy wiele kroków na
    // klatkę, więc strażnicy zdążali zabić gracza, zanim test włączył ją w pokoju).
    if (this.godRun) this.roomCommands.execute('god');
    this.roomReady = true;
    if (!this.manager.active) {
      this.schedule('end');
      return;
    }
    this.screens.hide();
  }

  private schedule(transition: NonNullable<RunScene['pending']>): void {
    if (this.pending !== 'end') this.pending = transition;
    queueMicrotask(() => this.flushTransitions());
  }

  private flushTransitions(): void {
    if (this.disposed || !this.pending || (this.room && !this.roomReady))
      return;
    const transition = this.pending;
    this.pending = null;
    if (transition === 'end') {
      this.disposeRoom();
      this.show();
      return;
    }
    this.syncMission();
    if (!this.room || !this.manager.completeRoom(this.room.exportState()))
      return;
    if (this.ending) return;
    this.disposeRoom();
    if (this.manager.screen === 'reward') {
      this.economy.offerReward();
      this.show();
    } else if (this.manager.screen === 'map') this.showMap();
    // Boss: completeRoom emituje run_ended, którego obsługa pokaże summary.
    this.flushTransitions();
  }

  private disposeRoom(): void {
    if (!this.room || !this.roomReady) return;
    this.prompt?.remove();
    this.prompt = undefined;
    this.wait = null;
    this.room.dispose();
    this.room = null;
    this.roomId = null;
    this.roomReady = false;
    this.roomCommands = null;
    this.playerId = null;
    this.friendlyIds.clear();
    this.enemyKinds.clear();
  }

  private syncMission(): void {
    const state = this.room?.missionState?.();
    if (state?.objectives)
      this.manager.updateObjectives(
        state.objectives,
        state.objectiveProgress ?? {},
      );
  }

  private get ending(): boolean {
    return this.wait?.kind === 'death' || this.wait?.kind === 'victory';
  }

  private get continueReady(): boolean {
    return (
      !!this.wait?.manual &&
      this.wait.remainingS === 0 &&
      (this.wait.kind === 'death' || !this.room?.interactionBusy)
    );
  }

  step(dt: number, input: InputSnapshot): void {
    if (this.disposed) return;
    this.manager.step(dt);
    this.missionRadio?.step(dt);
    if (this.roomReady && this.manager.screen === 'room' && !this.pending)
      this.inventory?.step(input);
    const wait = this.wait;
    // Nie przenoś naciśnięcia, które właśnie zakończyło interakcję albo walkę.
    const ready = this.continueReady;
    if (
      this.roomReady &&
      (this.manager.screen === 'room' || this.ending) &&
      !this.pending
    ) {
      this.room?.step(
        dt,
        wait?.kind === 'death' ||
          (wait?.kind === 'victory' && wait.remainingS > 0)
          ? IDLE_INPUT
          : input,
      );
    }
    if (wait && wait === this.wait && this.roomReady) {
      wait.remainingS = Math.max(0, wait.remainingS - dt);
      if (
        wait.remainingS === 0 &&
        (!wait.manual ||
          (ready && this.continueReady && input.pressed.has('power2')))
      ) {
        this.wait = null;
        this.schedule(wait.kind === 'clear' ? 'clear' : 'end');
      } else if (
        this.continueReady &&
        !this.prompt &&
        typeof document !== 'undefined'
      ) {
        this.prompt = continuePrompt(wait.kind === 'victory');
      } else if (!this.continueReady && this.prompt) {
        this.prompt.remove();
        this.prompt = undefined;
      }
    }
    if (
      this.manager.active &&
      (this.manager.state.modeId === 'assault' ||
        this.manager.state.modeId === 'heist') &&
      (
        this.room?.query?.(this.manager.state.modeId) as {
          outcome?: string;
        } | null
      )?.outcome === 'death'
    ) {
      // Porażka przez utratę rdzenia po wcześniejszym odrodzeniu nie jest śmiercią gracza.
      this.playerDied = this.room?.query?.('dead') === true;
      this.manager.setHp(0);
      this.manager.finish(
        'death',
        this.playerDied ? this.defeatCause : undefined,
      );
    }
    this.syncMission();
    this.flushTransitions();
  }

  render(alpha: number, frameDt?: number, cameraOverride?: CameraPose): void {
    if (this.roomReady && (this.manager.screen === 'room' || this.ending))
      this.room?.render(alpha, frameDt, cameraOverride);
  }

  photo(): PhotoHost | null {
    if (!this.roomReady || this.manager.screen !== 'room' || this.wait)
      return null;
    return this.room?.photo?.() ?? null;
  }

  /** Wyjście do kryjówki: kredyty czekające na opóźniony zapis trafiają do niego od razu. */
  async beforeLeave(): Promise<void> {
    await this.saving;
    if (
      this.rewardSaveTimer !== null ||
      this.immediateRewardSave ||
      this.saveError
    ) {
      this.cancelRewardSave();
      if (this.manager.active && !this.challengeDay) {
        const state = this.manager.checkpoint();
        // Po wyjściu nie będzie kolejnej okazji, więc chwilowy błąd bazy dostaje drugą próbę.
        this.persist(() =>
          this.save.saveRun(state).catch((error: unknown) => {
            if (error instanceof SaveRefusedError) throw error;
            return this.save.saveRun(state);
          }),
        );
      }
    }
    await this.saving;
  }

  async whenReady(): Promise<void> {
    await this.loading;
    this.flushTransitions();
    await this.saving;
    await this.metaCommands?.settled();
  }

  query(name: string): unknown {
    if (name === 'replayChecksum')
      return hashSeed(
        JSON.stringify([
          this.roomReady && this.room?.query?.('replayChecksum'),
          this.manager.screen,
          this.manager.state.objectives,
          this.manager.state.objectiveProgress,
          this.manager.state.implantDice,
          this.manager.state.implantOffer,
          this.manager.state.implants,
          this.manager.state.hp,
          this.manager.state.currentNodeId,
          this.manager.state.seed,
          this.ctx.rng.getState(),
        ]),
      );
    switch (name) {
      case 'event': {
        const event = this.manager.event;
        if (!event) return null;
        const max = this.economy.maxHealth();
        return structuredClone({
          id: event.id,
          choices: event.choices.map((c) => ({
            id: c.id,
            ...choiceStatus(
              c,
              this.manager.state,
              max,
              this.economy.definitions,
            ),
          })),
          result: this.manager.eventResult ?? null,
        });
      }
      case 'mission':
        return this.manager.state.missionId
          ? {
              id: this.manager.state.missionId,
              objectives:
                this.room?.missionState?.().objectives ??
                this.manager.state.objectives,
            }
          : null;
      case 'screen':
        // Wynik jest już zapisany, ale podsumowanie pojawi się dopiero po ciszy.
        return this.ending ? 'room' : this.manager.screen;
      case 'continueReady':
        return this.continueReady;
      case 'victoryHold':
        return this.wait?.kind === 'victory' ? this.wait.remainingS : null;
      case 'runState':
        return this.manager.serialize();
      case 'map':
        return this.manager.serialize().map;
      case 'room':
        return this.roomId;
      case 'meta':
        return this.meta.state;
      case 'achievements':
        return this.meta.state.achievements;
      case 'runAchievements':
        return this.tracker?.tracked ?? null;
      case 'level':
        return {
          ...this.meta.xpProgress,
          talentPoints: this.meta.talentPoints,
          freePoints: this.meta.freePoints,
        };
      case 'runLog':
        return structuredClone(this.log);
      case 'loading':
        return this.loading !== null;
      case 'runError':
        return this.runError;
      case 'savePending':
        return (
          this.pendingSaves > 0 ||
          this.rewardSaveTimer !== null ||
          this.immediateRewardSave
        );
      case 'saveError':
        return this.saveError;
      case 'rewardError':
        return this.rewardError;
      default:
        return this.roomReady ? this.room?.query?.(name) : undefined;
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
    if (!this.challengeDay) {
      this.metaCommands = registerMetaCommands(
        this.ctx.commands,
        this.meta,
        this.getMetaStore(),
        { onRewardChoice: () => this.refresh() },
      );
      this.off.push(() => this.metaCommands?.dispose());
    }
    if (this.ctx.debug)
      register('event', 'event <id> — otwórz zdarzenie na mapie', (args) => {
        const node = this.manager.availableNodes()[0];
        if (
          !node ||
          node.type === 'boss' ||
          args.length !== 1 ||
          !this.manager.forceEvent(node.id, args[0]!)
        )
          return 'Zdarzenie niedostępne.';
        this.show();
        return this.manager.event!.title;
      });
    register('run node', 'run node <id> — wybierz dostępny węzeł', (args) =>
      args.length === 1 && this.selectNode(args[0]!)
        ? 'Wczytywanie pokoju.'
        : 'Węzeł niedostępny.',
    );
    register(
      'mission start',
      'mission start <id> — rozpocznij misję',
      (args) => {
        const mission = missionDefinitions.get(args[0] ?? '');
        if (
          !mission ||
          (mission.kind === 'side' &&
            !this.meta.state.sideMissions?.accepted.includes(mission.id)) ||
          !mission.requires.every((id) =>
            this.meta.state.campaign.completed.includes(id),
          )
        )
          return 'Misja niedostępna.';
        const params = new URLSearchParams({
          scene: mission.level ? 'mission' : 'run',
          loadout: 'meta',
          mission: mission.id,
          debug: '1',
        });
        preserveLiteFx(new URLSearchParams(window.location.search), params);
        this.navigate(`?${params.toString()}`);
        return 'Start misji.';
      },
    );
    register(
      'campaign complete',
      'campaign complete <id> — ukończ misję bez nagród (debug)',
      (args) => {
        if (this.challengeDay) return 'Komenda niedostępna w wyzwaniu dnia.';
        const mission = missionDefinitions.get(args[0] ?? '');
        if (args.length !== 1 || !mission) return 'Podaj istniejące id misji.';
        if (mission.kind === 'side') return 'Podaj id misji głównej.';
        const state = this.meta.serialize();
        if (state.campaign.completed.includes(mission.id))
          return 'Misja już ukończona.';
        state.campaign.completed.push(mission.id);
        this.adoptMeta(MetaManager.restore(state, this.ctx.bus));
        this.persist(() => saveMetaManager(this.getMetaStore(), this.meta));
        return 'Zapis kampanii zlecony.';
      },
    );
    register(
      'mission radio',
      'mission radio <wyzwalacz> — odtwórz komunikaty radia misji',
      (args) => {
        if (!this.missionRadio || args.length !== 1)
          return 'Brak radia misji albo wyzwalacza.';
        this.missionRadio.signal(args[0]!);
        return `Radio: ${args[0]}.`;
      },
    );
    register('objective done', 'objective done <id> — ukończ cel', (args) => {
      if (!this.roomReady || this.manager.screen !== 'room')
        return 'Brak aktywnego pokoju.';
      const result = this.roomCommands!.execute(
        ['objective done', ...args].join(' '),
      );
      this.syncMission();
      return result;
    });
    register('run clear', 'run clear — wyczyść pokój', () => {
      if (!this.roomReady || this.manager.screen !== 'room')
        return 'Brak aktywnego pokoju.';
      this.room!.clear();
      return 'Pokój wyczyszczony.';
    });
    register('run state', 'run state — stan runu', () =>
      JSON.stringify(this.manager.serialize()),
    );
    register('run end', 'run end win|lose — zakończ run', (args) => {
      if (args.length !== 1 || (args[0] !== 'win' && args[0] !== 'lose'))
        return 'Użycie: run end win|lose';
      this.manager.finish(args[0] === 'win' ? 'victory' : 'death');
      return 'Run zakończony.';
    });
    register('hurt', 'hurt <n> — obrażenia gracza', (args) => {
      const amount = Number(args[0]);
      if (args.length !== 1 || !Number.isFinite(amount) || amount < 0)
        return 'Podaj obrażenia.';
      if (this.manager.screen === 'room')
        return this.roomReady
          ? this.roomCommands!.execute(`hurt ${amount}`)
          : 'Pokój nie jest gotowy.';
      if (!this.manager.active) return 'Run zakończony.';
      this.manager.setHp(this.manager.state.hp - amount);
      if (this.manager.active && this.manager.state.hp <= 0)
        this.manager.finish('death');
      this.show();
      return 'Obrażenia zadane.';
    });
    for (const name of [
      'conquest capture',
      'conquest tickets',
      'assault destroy',
      'assault lives',
      'heist grab',
      'heist drop',
      'heist extract',
      'heist lives',
      'weather',
      'tp',
      'hold',
      'status',
      'spawn',
      'hit',
      'kill all',
      'boss phase',
      'boss pattern',
      'wave',
      'ally spawn',
      'ally down',
      'ally revive',
      'ally hold',
      'ally follow',
      'ally status',
      'ally xp',
      'ally gear',
      'ally ability',
    ]) {
      register(name, `${name} — komenda aktywnego pokoju`, (args) =>
        this.roomReady && this.manager.screen === 'room'
          ? this.roomCommands!.execute([name, ...args].join(' '))
          : 'Brak aktywnego pokoju.',
      );
    }
    register('god', 'god — nieśmiertelność (poza pokojem: na cały run)', () => {
      if (this.roomReady && this.manager.screen === 'room')
        return this.roomCommands!.execute('god');
      this.godRun = !this.godRun;
      return `Nieśmiertelność w runie: ${this.godRun ? 'włączona' : 'wyłączona'}`;
    });
    register('credits', 'credits <n> — dodaj Kredyty', (args) => {
      if (args.length !== 1 || !this.manager.addCredits(Number(args[0])))
        return 'Podaj dodatnią liczbę Kredytów.';
      if (this.manager.screen !== 'room') this.show();
      return `Kredyty: ${this.manager.state.credits}`;
    });
    register('implant', 'implant <id> — dodaj implant na mapie', (args) => {
      if (this.manager.screen === 'room' && this.roomReady)
        return this.roomCommands!.execute(['implant', ...args].join(' '));
      const implant = (
        this.options.implantDefinitions ?? implantDefinitions
      ).get(args[0] ?? '');
      if (
        args.length !== 1 ||
        !implant ||
        this.manager.screen !== 'map' ||
        this.manager.state.implants.includes(implant.id)
      )
        return 'Podaj nowy implant na ekranie mapy.';
      this.economy.addDebugImplant(implant.id);
      this.show();
      return `Implant: ${implant.id}`;
    });
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelRewardSave();
    for (const off of this.off.splice(0)) off();
    this.disposeRoom();
    this.manager?.dispose();
    this.tracker?.dispose();
    this.achievementToast?.dispose();
    this.missionRadio?.dispose();
    this.inventory?.dispose();
    this.screens?.dispose();
  }
}
