import type { PhotoHost } from '../core/photo';
import { Stats } from '../core/stats';
import { resolveGear } from '../progression/gear';
import { resolveTalents } from '../progression/talents';
import copy from '../data/ui/missionStatus.pl.json';
import { StartBlockedError } from '../core/startBlocked';
import { format } from '../core/i18n';
import { actPalettesSchema } from '../audio/musicSchema';
import acts from '../data/audio/acts.json';
import type { Scene as ThreeScene } from 'three';
import {
  BoxGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Group,
  DoubleSide,
  type BufferGeometry,
} from 'three';
import type { PlayerWind } from '../player/playerController';
import { HubNpcs } from './hubNpcs';
import { NpcRuntime } from '../world/hubNpcs';
import { createUrbanMaterial } from '../render/urbanMaterials';
import { prepareMissionSurfaces } from '../render/missionSurfaces';
import { IdaGlowView } from '../render/idaGlowView';
import { BlackoutView } from '../render/blackoutView';
import { Assaulter } from '../enemies/assaulter';
import { getMaterial } from '../render/materials';
import { ChorusCoreView } from '../render/chorusCoreView';
import { Chorus } from '../world/chorus';
import { ChorusView } from '../render/chorusView';
import { Boss } from '../enemies/boss';
import { MountPosts } from '../enemies/mountPosts';
import { BossArenaFx } from '../render/bossArenaFx';
import { HitSparks, HIT_SPARK_RED } from '../vfx/hitSparks';
import { HitSparksRenderer } from '../vfx/fxRenderer';
import { withoutAction } from '../allies/squadPresenter';
import type { ShutdownHostile } from '../world/missionObjectives';
import type { Collider } from '@dimforge/rapier3d-compat';
import { directionInCone, type Vec3 } from '../core/math';
import { pickPost } from '../world/arenaSpawns';
import type { ResolvedLoadout } from '../progression/patches';
import { Health } from '../combat/damage';
import type { Enemy, EnemyDependencies } from '../enemies/types';
import { CollisionGroup, interactionGroups } from '../physics';
import { RailPayload, saboteurFocus } from '../world/railPayload';
import { Uplink, type UplinkObjective } from '../world/uplink';
import { UplinkView, terminalMessage } from './uplinkView';
import { isOptional } from '../world/missionSchema';
import { PayloadView, EscortNpcView } from './prototypeViews';
import { lerpPose } from './prototypeScene';
import { MissionEscort } from '../world/missionEscort';
import { ArenaNavigation } from '../world/arenaNavigation';
import {
  createDisplayPanels,
  MastRigView,
  MissionStealthView,
  LiftDeckView,
  MastRainView,
} from '../render/missionView';
import type { LevelDependency } from '../world/levelSchema';
import type { EscortSnapshot } from '../world/escortNpc';
import { setText } from '../ui/domText';
import { PrototypeHud } from '../ui/prototypeHud';
import prototypeText from '../data/ui/prototypes.pl.json';
import type { GameContext } from '../core/context';
import { hashSeed } from '../core/rng';
import { EventBus, type EntityId } from '../core/events';
import type { InputSnapshot } from '../core/input';
import { POWER_ACTIONS } from '../combat/powers/slots';
import type { RunSummary } from '../core/runTypes';
import { MetaManager } from '../progression/meta';
import { Rng } from '../core/rng';
import { SIM_DT } from '../core/loop';
import { openGoals } from '../ui/minimapMarks';
import { MissionHints } from '../world/missionHints';
import type { HintEvent } from '../world/missionSchema';
import { MissionHintPanel } from '../ui/missionHints';
import warnings from '../data/ui/saveWarnings.pl.json';
import {
  createIndexedDbSaveStore,
  loadSettings,
  saveSettings,
  SAVE_VERSION,
  SaveRefusedError,
  showSaveWarning,
  type MissionSave,
  type SaveStore,
} from '../core/save';
import { settled } from '../core/settled';
import { levelForMission, levelWaves } from '../world/levels';
import { insideLevelZone, LevelRuntime } from '../world/levelRuntime';
import type { LevelDefinition } from '../world/levelSchema';
import { speedrun } from '../world/speedrun';
import { showRaceSummary } from '../ui/speedrunSummary';
import { SpeedrunClock } from '../ui/hudSpeedrun';
import { MissionGhost } from './missionGhost';
import speedrunText from '../data/ui/speedrun.pl.json';
import { missionDefinitions } from '../world/missions';
import type {
  MissionDefinition,
  MissionObjective,
} from '../world/missionSchema';
import {
  batchStaticGeometry,
  isPane,
  stackStaticMaterials,
} from '../render/staticBatch';
import { poolStaticMeshes } from '../render/staticPool';
import { WaterSurface } from '../render/city/waterSurface';
import { HazardSystem, missionHazards } from '../world/hazards';
import {
  MissionCountdown,
  type MissionObjectives,
} from '../world/missionObjectives';
import { combatDifficulty } from '../world/difficulty';
import { scaledCounts, WaveDirector } from '../world/waves';
import { preserveLiteFx } from '../render/fxMode';
import {
  loadMetaManagerStrict,
  updateMetaManager,
  saveMetaManager,
} from '../progression/metaSave';
import { addTally, BestiaryTracker } from '../progression/bestiary';
import {
  MissionCoreHud,
  MissionRadio,
  MissionDirection,
  showLinearSummary,
} from '../ui/missionUi';
import { RoomScene, type RoomCombatState } from './roomScene';
import playerData from '../data/scenes/roomPlayer.json';
import type { CameraPose, Scene } from './index';

const TERMINAL_LOST = copy.terminalLost;
const ESCORT_LOST = copy.escortLost;

/** Szyby scalają się tylko w tak małej komórce (m), żeby nadal sortowały się z hologramami i dymem. */
const PANE_CELL_M = 8;

class MissionRuntime extends LevelRuntime {
  override openGates(objectives: Readonly<Record<string, string>>) {
    const open = super.openGates(objectives);
    return open.filter((id) => {
      const other = this.level.gates.find((g) => g.id === id)?.closedDuringAlso;
      return !other || !this.active.has(other);
    });
  }

  override satisfied(
    after: LevelDependency | undefined,
    objectives: Readonly<Record<string, string>>,
  ): boolean {
    return (
      super.satisfied(after, objectives) ||
      !!after?.anyOf?.some((id) =>
        super.satisfied({ kind: after.kind, id }, objectives),
      )
    );
  }
}

type LevelEncounter = LevelDefinition['encounters'][number];
/** Stanowisko należy do miejsca: dwa spotkania mogą korzystać z tego samego. */
const postKey = (enemy: string, { x, y, z }: Vec3): string =>
  `${enemy}@${x},${y},${z}`;
/** Stała wieżyczka patrzy w środek strefy, której pilnuje. */
const postYaw = ({ zone }: LevelEncounter, at: Vec3): number =>
  Math.atan2(zone.position.x - at.x, zone.position.z - at.z);

class MissionRoom extends RoomScene {
  private readonly merged = new Set<BufferGeometry>();
  protected override rechargesGadgetsOverTime(): boolean {
    return true;
  }
  private blackout?: BlackoutView;
  private posts?: MountPosts;
  mountPosts(loadModels: boolean): MountPosts {
    if (!this.posts) {
      this.posts = new MountPosts(this.rapier, this.world, loadModels);
      this.root.add(this.posts.root);
    }
    return this.posts;
  }
  configureBlackout(level: LevelDefinition, restored: boolean) {
    this.blackout = new BlackoutView(level, this.root, restored);
  }
  async loadGridModels(level: LevelDefinition) {
    await this.blackout?.loadGridModels(level.decor ?? [], this.root);
    const grid = this.root.getObjectByName('grid-models');
    if (level.chorusRelay && grid) {
      batchStaticGeometry(grid, this.merged, {
        cellSize: this.ctx.tuning.level.staticCellSizeM,
      });
      // Bez wspólnych kolorów: lampy sieci gasną przez zmianę koloru własnego materiału.
      stackStaticMaterials(grid, this.merged);
    }
  }
  updateBlackout(active: boolean, dt: number) {
    this.blackout?.update(active, dt, loadSettings().flashes);
  }
  override render(
    alpha: number,
    frameDt?: number,
    cameraOverride?: CameraPose,
  ) {
    this.posts?.render();
    super.render(alpha, frameDt, cameraOverride);
    this.blackout?.syncAmbient();
  }
  clearFallenEnemies() {
    this.manager.forEach((enemy) => {
      if (
        !enemy.removed &&
        enemy.current.state !== 'dead' &&
        enemy.current.position.y < this.ctx.tuning.level.killPlaneY
      )
        this.damage.deal(enemy.id, {
          source: null,
          amount: Number.MAX_SAFE_INTEGER,
          tags: ['#hazard'],
        });
    });
  }
  batchStatic(ctx: GameContext) {
    if (!this.root.parent) return;
    // W misji sufity są zawsze widoczne. Zachowujemy osobny podgląd sufitów w mapAudit.
    const station = new Group();
    station.name = 'mission-static';
    this.root.add(station);
    for (const name of [
      'static-models',
      'static-blocks',
      'room-ceilings',
      'static-decor',
    ]) {
      const group = this.root.getObjectByName(name);
      if (group) station.add(group);
    }
    batchStaticGeometry(station, this.merged, {
      triangleBudget: ctx.tuning.arena.batchTriangleBudget,
      cellSize: ctx.tuning.level.staticCellSizeM,
      shareMaterials: true,
    });
    // Szyby z jednego okna, gabloty czy regału obok siebie: kolejność między nimi nie zmienia obrazu.
    batchStaticGeometry(station, this.merged, {
      cellSize: PANE_CELL_M,
      batchTransparent: isPane,
    });
    stackStaticMaterials(station, this.merged);
    poolStaticMeshes([station], this.merged);
    // Naklejki są współpłaszczyznowe, również po scaleniu. Rysowanie tyłu osobno nic nie wnosi.
    this.root.traverse((mesh) => {
      if (!(mesh instanceof Mesh)) return;
      const m = mesh.material;
      if (
        (m instanceof MeshBasicMaterial || m instanceof MeshLambertMaterial) &&
        m.transparent &&
        m.side === DoubleSide &&
        m.polygonOffset &&
        mesh.userData.noOutline
      ) {
        m.forceSinglePass = true;
      }
    });
  }
  override dispose() {
    this.posts?.clear();
    this.blackout?.dispose();
    for (const geo of this.merged) geo.dispose();
    super.dispose();
  }
}

class PionRoom extends MissionRoom {
  private glow?: IdaGlowView;
  private rig?: MastRigView;
  private readonly consoleViews = new Map<string, Group>();
  private readonly decks = new Map<string, LiftDeckView>();
  private readonly rain = new MastRainView();
  private level!: LevelDefinition;
  private safe!: Vec3;
  private elapsed = 0;
  private readonly consoles = new Map<
    string,
    { id: EntityId; health: Health; view: Group }
  >();
  private readonly hackers = new Map<EntityId, string>();
  private readonly pushed = new Map<EntityId, number>();
  private floors: LevelDefinition['blocks'] = [];
  private readonly lastFloor = new Map<EntityId, number>();
  private readonly fired = new Set<string>();
  private stopDamage?: () => void;
  private status?: {
    root: HTMLDivElement;
    label: HTMLSpanElement;
    hp: HTMLProgressElement;
  };
  notify: (signal: string) => void = () => {};
  get lifts() {
    return [...this.cabins.values()].filter((c) => c.lift);
  }
  configure(level: LevelDefinition) {
    this.level = level;
    const t = this.ctx.tuning.missions.pion;
    this.safe = level.playerSpawn;
    this.floors = level.blocks.filter((b) => b.walkable);
    this.rig = new MastRigView(level);
    this.root.add(this.rain.root, this.rig.root);
    this.configureBlackout(level, false);
    for (const cabin of this.lifts) {
      const deck = new LiftDeckView(cabin.def.width, cabin.def.depth);
      deck.root.position.set(cabin.def.x, cabin.state.y, cabin.def.z);
      this.decks.set(cabin.def.id, deck);
      this.root.add(deck.root);
      const view = new Group();
      const part = (
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
        color: number,
      ) => {
        const mesh = new Mesh(
          new BoxGeometry(w, h, d),
          new MeshBasicMaterial({ color }),
        );
        mesh.position.set(x, y, z);
        view.add(mesh);
      };
      part(0, 0.6, 0, 1.3, 1.2, 0.8, 0x303842);
      part(-0.32, 1.29, 0, 0.55, 0.18, 0.65, 0xffad35);
      part(0.32, 1.29, 0, 0.55, 0.18, 0.65, 0x81c85e);
      view.position.set(
        cabin.def.x + t.consoleX,
        cabin.state.y,
        cabin.def.z + t.consoleZ,
      );
      this.root.add(view);
      this.consoleViews.set(cabin.def.id, view);
      if (cabin.def.brakeSnap) {
        this.glow = new IdaGlowView(
          cabin.def.x,
          cabin.def.z,
          cabin.lift!.bottom - this.ctx.tuning.missions.pion.shaftDepthM,
        );
        this.root.add(this.glow.root);
        continue;
      }
      const id = this.entities.create('terminal', 'neutral');
      const health = new Health(() => this.ctx.tuning.missions.pion.consoleHp);
      this.damage.register(id, health, {
        guard: ({ source }) =>
          source !== null &&
          this.hackers.get(source) === cabin.def.id &&
          cabin.lift!.phase === 'rising'
            ? 1
            : 0,
      });
      const collider = this.world.createCollider(
        this.rapier.ColliderDesc.cuboid(0.65, 0.8, 0.4)
          .setTranslation(t.consoleX, 0.8, t.consoleZ)
          .setSensor(true)
          .setCollisionGroups(
            interactionGroups(CollisionGroup.Player, CollisionGroup.Enemy),
          ),
        cabin.body,
      );
      this.hurtboxes.add(id, collider);
      this.entities.bindCollider(id, collider.handle);
      this.consoles.set(cabin.def.id, { id, health, view });
    }
    this.stopDamage = this.ctx.bus.on(
      'damage_dealt',
      ({ source, target, knockback, amount }) => {
        if (source === this.playerId && knockback > 0)
          this.pushed.set(target, this.elapsed);
        for (const c of this.lifts)
          if (this.consoles.get(c.def.id)?.id === target)
            c.lift!.damage(amount);
      },
    );
    if (typeof document !== 'undefined') {
      const root = document.createElement('div'),
        label = document.createElement('span'),
        hp = document.createElement('progress');
      hp.max = this.ctx.tuning.missions.pion.consoleHp;
      hp.setAttribute('aria-label', copy.driveIntegrity);
      root.hidden = true;
      root.dataset.current = 'true';
      root.append(label, hp);
      this.status = { root, label, hp };
      document.querySelector('.mission-goals')?.append(root);
    }
  }
  permits(id: string) {
    const c = this.lifts.find(
      ({ def }) => def.objectives?.code === id || def.objectives?.ride === id,
    );
    if (!c) return true;
    if (c.def.objectives?.ride === id) return c.lift!.phase === 'arrived';
    if (c.def.objectives?.code === id) {
      const p = this.player.getState();
      return c.holds({ ...p.position, y: p.position.y - p.height / 2 });
    }
    return true;
  }
  restore(point: Vec3, objectives: Readonly<Record<string, string>>) {
    this.safe = { ...point };
    const model = this.objectiveModel()!;
    for (const id of this.level.objectiveOrder)
      if (objectives[id] !== 'done') delete model.progress[id];
    this.fired.clear();
    this.hackers.clear();
    this.pushed.clear();
    this.lastFloor.clear();
    for (const c of this.lifts) {
      const done =
        !!c.def.objectives && objectives[c.def.objectives.ride] === 'done';
      if (done)
        for (const e of this.level.encounters)
          if (e.liftSpawn?.id === c.def.id) this.fired.add(e.id);
      c.lift!.reset(done);
      c.state.y = c.lift!.y;
      c.hold();
      c.body.setTranslation({ x: c.def.x, y: c.state.y, z: c.def.z }, true);
      this.consoles.get(c.def.id)?.health.reset();
    }
    this.glow?.update(0, false, 0);
  }
  rememberLanding(id: EntityId, liftId: string) {
    this.lastFloor.set(id, this.cabins.get(liftId)!.state.y);
  }
  holdPerch(id: EntityId, y: number) {
    this.lastFloor.set(id, y);
    this.damage
      .stats(id)
      ?.add({ stat: 'moveSpeed', type: 'mult', value: 0, source: 'wieza' });
  }
  setHacker(id: EntityId, lift: string) {
    this.hackers.set(id, lift);
  }
  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    const c = this.cabins.get(this.hackers.get(enemy.id!) ?? '');
    const terminal = c && this.consoles.get(c.def.id);
    if (c?.lift?.phase === 'rising' && terminal)
      return {
        id: terminal.id,
        position: {
          x: terminal.view.position.x,
          y: c.state.y + 1,
          z: terminal.view.position.z,
        },
      };
    return super.enemyTarget(enemy, player);
  }
  spawnAt(
    spawn: NonNullable<LevelDefinition['encounters'][number]['liftSpawn']>,
    enemy: string,
    index: number,
  ): Vec3 {
    const c = this.cabins.get(spawn.id)!;
    return {
      x:
        c.def.x +
        (enemy === 'drone'
          ? this.ctx.tuning.missions.pion.droneOffsetM
          : -this.ctx.tuning.missions.pion.edgeOffsetM) +
        index * this.ctx.tuning.missions.pion.spawnSpacingM,
      y: c.state.y + this.ctx.tuning.missions.pion.descentSpawnM,
      z: c.def.z + spawn.side * this.ctx.tuning.missions.pion.edgeOffsetM,
    };
  }
  /** Szyb ma własną regułę upadku: powrót z obrażeniami. */
  protected override recoverFall(): void {}
  override step(dt: number, input: InputSnapshot) {
    const p = this.player.getState(),
      t = this.ctx.tuning.missions.pion;
    this.elapsed += dt;
    let wind: PlayerWind | undefined;
    for (const zone of this.level.windZones ?? [])
      if (insideLevelZone(p.position, zone.zone)) {
        const gain =
          (1 +
            Math.sin(
              (this.elapsed * Math.PI * 2) /
                (zone.gustPeriodS ?? t.wind.gustPeriodS),
            )) /
          2;
        const speed = (zone.strength ?? t.wind.strength) * gain;
        wind = {
          x: zone.dir.x * speed,
          z: zone.dir.z * speed,
          groundFraction: t.wind.groundFraction,
        };
      }
    const lifts = this.lifts;
    const active = lifts.find(
      (c) => !['waiting', 'arrived'].includes(c.lift!.phase),
    );
    const feet = { ...p.position, y: p.position.y - p.height / 2 };
    if (active) {
      const margin = this.ctx.tuning.player.capsuleRadius;
      if (p.grounded && active.holds(feet)) this.safe = { ...feet };
      this.safe.x = Math.max(
        active.def.x - active.def.width / 2 + margin,
        Math.min(active.def.x + active.def.width / 2 - margin, this.safe.x),
      );
      this.safe.z = Math.max(
        active.def.z - active.def.depth / 2 + margin,
        Math.min(active.def.z + active.def.depth / 2 - margin, this.safe.z),
      );
      this.safe.y = active.state.y;
    } else if (p.grounded && feet.y >= this.safe.y - t.fallRecoverM)
      this.safe = feet;
    if (feet.y < this.safe.y - t.fallRecoverM) {
      this.teleportPlayer(this.safe, (p.yaw * 180) / Math.PI);
      this.damage.deal(this.playerId, {
        source: null,
        amount: t.fallDamage,
        tags: ['#hazard', '#status', '#fall'],
      });
      if (typeof document !== 'undefined')
        document
          .querySelector('canvas')
          ?.animate?.([{ opacity: 0.2 }, { opacity: 1 }], 240);
    }
    this.manager.forEach((e) => {
      const feet = e.current.position;
      const cabin = lifts.find((c) => c.holds(feet));
      const floor = this.floors.find(
        (b) =>
          Math.abs(feet.x - b.position.x) <= b.size.x / 2 &&
          Math.abs(feet.z - b.position.z) <= b.size.z / 2 &&
          Math.abs(feet.y - b.position.y - b.size.y / 2) <= t.floorToleranceM,
      );
      const groundY =
        cabin?.state.y ?? (floor && floor.position.y + floor.size.y / 2);
      if (groundY !== undefined) this.lastFloor.set(e.id, groundY);
      const cutoff = (this.lastFloor.get(e.id) ?? -Infinity) - t.fallRecoverM;
      if (e.current.state !== 'dead' && e.current.position.y < cutoff) {
        const pushedAt = this.pushed.get(e.id) ?? -Infinity;
        this.damage.deal(e.id, {
          source:
            this.elapsed - pushedAt <= t.pushCreditS ? this.playerId : null,
          amount: Number.MAX_SAFE_INTEGER,
          tags: ['#hazard'],
        });
      }
    });
    let restartAvailable = false;
    if (this.status)
      this.status.root.hidden = !active || !this.consoles.has(active.def.id);
    for (const c of this.lifts) {
      const lift = c.lift!,
        terminal = this.consoles.get(c.def.id);
      if (terminal && lift.phase === 'stalled') {
        const nearby =
          Math.hypot(
            p.position.x - terminal.view.position.x,
            p.position.z - terminal.view.position.z,
          ) < t.restartRadiusM &&
          Math.abs(feet.y - c.state.y) < t.restartHeightM;
        restartAvailable ||= nearby;
        lift.restart(dt, nearby && input.held.has('power2'));
        terminal.health.set(lift.hp);
      }
      if (this.status && terminal && c === active) {
        const label =
          lift.phase === 'stalled'
            ? copy.driveStalled
            : format(copy.drive, {
                n: Math.round((lift.hp / t.consoleHp) * 100),
              });
        setText(this.status.label, label);
        this.status.hp.value = lift.hp;
      }
    }
    super.step(
      dt,
      restartAvailable ? withoutAction(input, 'power2') : input,
      wind,
    );
    for (const c of this.lifts) {
      const lift = c.lift!,
        terminal = this.consoles.get(c.def.id);
      if (terminal) terminal.view.position.y = c.state.y;
      for (const e of this.level.encounters) {
        const s = e.liftSpawn;
        if (
          s?.id !== c.def.id ||
          lift.peakProgress + 1e-8 < s.percent / 100 ||
          this.fired.has(e.id)
        )
          continue;
        this.fired.add(e.id);
        this.ctx.bus.emit('lift:progress', {
          id: c.def.id,
          percent: s.percent,
        });
        this.notify('lift:' + c.def.id + ':progress:' + s.percent);
      }
      if (lift.snapped && !this.fired.has('snap')) {
        this.fired.add('snap');
        this.ctx.bus.emit('lift:snap', { id: c.def.id });
        this.ctx.bus.emit('camera_shake', {
          intensity: t.shake,
          durationS: t.dropS,
          dir: null,
        });
        this.notify('lift:' + c.def.id + ':snap');
      }
    }
  }
  override render(
    alpha: number,
    frameDt?: number,
    cameraOverride?: CameraPose,
  ) {
    for (const c of this.lifts) {
      const y = c.previousY + (c.state.y - c.previousY) * alpha;
      const deck = this.decks.get(c.def.id);
      if (deck) deck.root.position.y = y;
      if (c.def.brakeSnap)
        this.glow?.update(
          y,
          c.lift!.snapped && c.lift!.phase !== 'arrived',
          frameDt ?? 0,
        );
      const consoleView = this.consoleViews.get(c.def.id);
      if (consoleView) consoleView.position.y = y;
    }
    const p = this.player.getState().position;
    this.updateBlackout(false, frameDt ?? 0);
    this.rain.update(
      p,
      this.elapsed,
      !!this.level?.windZones?.some((w) => insideLevelZone(p, w.zone)),
      loadSettings().flashes,
    );
    super.render(alpha, frameDt, cameraOverride);
  }
  override dispose() {
    for (const deck of this.decks.values()) deck.dispose();
    this.rain.dispose();
    this.stopDamage?.();
    this.glow?.dispose();
    this.rig?.dispose();
    this.status?.root.remove();
    for (const { id } of this.consoles.values()) this.damage.unregister(id);
    for (const view of this.consoleViews.values()) {
      view.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      view.removeFromParent();
    }
    super.dispose();
  }
}

class FloodMissionRoom extends MissionRoom {
  private basin?: NonNullable<LevelDefinition['floodFinale']>;
  private water?: WaterSurface;
  private hazard?: HazardSystem;
  private elapsed = 0;
  private previousElapsed = 0;
  private waterTime = 0;
  private terminalId?: EntityId;
  private terminalPosition?: Vec3;
  private terminalObjective?: string;
  private readonly hackers = new Set<EntityId>();
  terminalHealth?: Health;
  private terminalPanel?: HTMLDivElement;
  private warned = false;

  configureTerminal(objective: string, position: Vec3) {
    const t = this.ctx.tuning.missions.kamienna;
    const id = this.entities.create('terminal', 'neutral');
    this.terminalId = id;
    this.terminalPosition = { ...position, y: position.y + 1.4 };
    this.terminalHealth = new Health(() => t.terminalHp);
    this.damage.register(id, this.terminalHealth, {
      guard: ({ source }) =>
        source !== null &&
        this.hackers.has(source) &&
        this.objectiveModel()?.objectives[objective] !== 'done'
          ? t.terminalDamageScale
          : 0,
    });
    const p = this.terminalPosition;
    const collider = this.world.createCollider(
      this.rapier.ColliderDesc.cuboid(0.55, 0.65, 0.35)
        .setTranslation(p.x, p.y, p.z)
        .setSensor(true)
        .setCollisionGroups(
          interactionGroups(CollisionGroup.Player, CollisionGroup.Enemy),
        ),
    );
    this.hurtboxes.add(id, collider);
    this.entities.bindCollider(id, collider.handle);
    if (typeof document !== 'undefined') {
      this.terminalPanel = document.createElement('div');
      this.terminalPanel.hidden = true;
      document
        .querySelector('.mission-goals > strong')
        ?.after(this.terminalPanel);
    }
    this.terminalObjective = objective;
  }
  assignHacker(id: EntityId) {
    this.hackers.add(id);
    // Sabotażyści utrzymują stanowiska z linią strzału między szafami serwerów.
    this.damage
      .stats(id)
      ?.add({ stat: 'moveSpeed', type: 'mult', value: 0, source: 'terminal' });
  }
  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    if (
      enemy.id !== null &&
      this.hackers.has(enemy.id) &&
      this.terminalId !== undefined &&
      this.terminalPosition &&
      this.terminalObjective &&
      this.objectiveModel()?.objectives[this.terminalObjective] !== 'done'
    )
      return { id: this.terminalId, position: this.terminalPosition };
    return super.enemyTarget(enemy, player);
  }
  releaseHackers() {
    for (const id of this.hackers)
      this.damage.stats(id)?.removeBySource('terminal');
    this.hackers.clear();
  }
  terminalHalfReached() {
    const hp = this.terminalHealth;
    if (!hp || this.warned || hp.current > hp.max / 2) return false;
    this.warned = true;
    return true;
  }
  withdraw(ids: ReadonlySet<EntityId>) {
    this.manager.forEach((enemy) => {
      if (ids.has(enemy.id) && !enemy.removed) enemy.dispose();
    });
  }
  get floodElapsed() {
    return this.elapsed;
  }
  restoreFlood(elapsed: number) {
    this.previousElapsed = this.elapsed = elapsed;
  }
  get floodComplete() {
    return this.elapsed >= this.ctx.tuning.missions.flood.riseS;
  }
  configureFlood(basin: NonNullable<LevelDefinition['floodFinale']>) {
    this.basin = basin;
    this.water = new WaterSurface({
      kind: 'waterSurface',
      position: basin.position,
      size: basin.size,
    });
    this.water.root.visible = false;
    this.root.add(this.water.root);
  }
  stepFlood(dt: number) {
    const basin = this.basin!;
    const t = this.ctx.tuning;
    this.previousElapsed = this.elapsed;
    this.elapsed = Math.min(t.missions.flood.riseS, this.elapsed + dt);
    this.waterTime += dt;
    if (!this.hazard) {
      this.hazard = new HazardSystem({
        bus: this.ctx.bus,
        damage: this.damage,
        entities: this.entities,
        hurtboxes: this.hurtboxes,
        world: this.world,
        playerId: this.playerId,
        tuning: t.hazards,
        hazards: [
          {
            id: 'zastawka',
            kind: 'flood',
            position: basin.position,
            size: {
              ...basin.size,
              y: basin.surfaceY - basin.position.y,
            },
            cycle: { offS: 0, onS: Number.MAX_SAFE_INTEGER },
          },
        ],
        targets: () => {
          const p = this.player.getState();
          if (p.position.y - p.height / 2 >= this.surfaceY(this.elapsed))
            return [];
          const radius = t.player.capsuleRadius;
          return [
            {
              id: this.playerId,
              position: p.position,
              radius,
              halfHeight: p.height / 2 - radius,
            },
          ];
        },
      });
    }
    this.hazard.step(dt);
    this.manager.forEach((e) => {
      const p = e.current.position;
      if (
        !e.removed &&
        e.current.state !== 'dead' &&
        Math.abs(p.x - basin.position.x) <= basin.size.x / 2 &&
        Math.abs(p.z - basin.position.z) <= basin.size.z / 2 &&
        p.y + (e.definition.body?.centerY ?? 0) < this.surfaceY(this.elapsed)
      ) {
        this.damage.deal(e.id, {
          source: null,
          amount: Number.MAX_SAFE_INTEGER,
          tags: ['#hazard'],
        });
      }
    });
  }
  private surfaceY(elapsed: number) {
    const bottom = this.basin!.position.y;
    const { riseS } = this.ctx.tuning.missions.flood;
    const { surfaceY } = this.basin!;
    return bottom + (surfaceY - bottom) * Math.min(1, elapsed / riseS);
  }
  override render(
    alpha: number,
    frameDt?: number,
    cameraOverride?: CameraPose,
  ) {
    if (this.terminalPanel) {
      const model = this.objectiveModel()!;
      const goal = model.mission.objectives.find(
        (o) =>
          !isOptional(o) &&
          model.objectives[o.id] !== 'done' &&
          model.unlocked(o),
      );
      this.terminalPanel.hidden = goal?.kind !== 'defend';
      if (goal?.kind === 'defend')
        setText(
          this.terminalPanel,
          this.terminalHealth?.dead
            ? TERMINAL_LOST
            : goal.id === this.terminalObjective
              ? format(copy.integrity, {
                  label: goal.label,
                  n: Math.ceil(
                    (100 * this.terminalHealth!.current) /
                      this.terminalHealth!.max,
                  ),
                })
              : goal.label,
        );
      else if (this.terminalHealth?.dead)
        setText(this.terminalPanel, TERMINAL_LOST);
    }
    if (this.water && this.elapsed > 0) {
      this.water.root.visible = true;
      this.water.root.position.y = this.surfaceY(
        this.previousElapsed + (this.elapsed - this.previousElapsed) * alpha,
      );
      this.water.update(this.waterTime);
    }
    super.render(alpha, frameDt, cameraOverride);
  }
  override resetLevelCombat(position: Vec3, yaw: number, echoCharge = 0) {
    this.waterTime = this.previousElapsed = this.elapsed = 0;
    this.hackers.clear();
    this.warned = false;
    this.terminalHealth?.reset();
    const model = this.objectiveModel();
    if (
      model &&
      this.terminalObjective &&
      model.objectives[this.terminalObjective] !== 'done'
    ) {
      delete model.progress[this.terminalObjective];
      delete model.progress[this.terminalObjective + ':connection'];
    }
    this.hazard?.dispose();
    this.hazard = undefined;
    if (this.water) this.water.root.visible = false;
    super.resetLevelCombat(position, yaw, echoCharge);
  }
  override dispose() {
    this.hazard?.dispose();

    this.terminalPanel?.remove();
    if (this.terminalId !== undefined) {
      this.hurtboxes.removeEntity(this.terminalId);
      this.damage.unregister(this.terminalId);
      this.entities.destroy(this.terminalId);
    }
    this.water?.dispose();
    super.dispose();
  }
}

export interface MissionSceneOptions {
  params?: URLSearchParams;
  store?: SaveStore;
  navigate?: (url: string) => void;
  loadModels?: boolean;
  /** Testy map: encountery nigdy się nie uruchamiają (brak wrogów). */
  peaceful?: boolean;
}
type ActiveEncounter = {
  director: WaveDirector;
  enemies: Set<EntityId>;
  dispose(): void;
};

/** Host jednej ciągłej mapy; nie tworzy RunState ani RunManager. */
export class MissionScene implements Scene {
  readonly id = 'mission';
  private static readonly palettes = actPalettesSchema.parse(acts);
  private ctx!: GameContext;
  private definition!: MissionDefinition;
  private level!: LevelDefinition;
  private runtime!: LevelRuntime;
  private snapshot!: MissionSave & { kills: number };
  /** Próba tej karty była już w zapisie; wcześniej nowa misja zastępuje poprzednią. */
  private ownsCheckpoint = false;
  private room?: RoomScene;
  private bestiary?: BestiaryTracker;
  private payloadRoom?: PayloadMissionRoom;
  private uplinkRoom?: UplinkMissionRoom;
  private terminal?: ReturnType<typeof terminalMessage>;
  private countdown?: MissionCountdown;
  private clockPanel?: HTMLOutputElement;
  private failureMessage?: string;
  private debugNoFail = false;
  private failureDialog?: HTMLDialogElement;
  private timed = false;
  private raceRecord?: ReturnType<MetaManager['serialize']>['speedrun'][string];
  private raceClock?: SpeedrunClock;
  private ghost?: MissionGhost;
  private firstDown = false;
  private radio?: MissionRadio;
  private lastStealth?: boolean;

  private syncMissionAudio(): void {
    const stealth =
      this.runtime.raisedAlarms.size === 0 &&
      (this.definition.bonuses?.some(
        (b) =>
          b.kind === 'noAlarm' &&
          !this.runtime.bonusStates[b.id] &&
          this.objectives()[b.until] !== 'done',
      ) ||
        this.level.encounters.some(
          (e) => e.stealth && this.runtime.active.has(e.id),
        ));
    if (stealth === this.lastStealth) return;
    this.lastStealth = stealth;
    this.ctx.bus.emit('mission_audio', {
      palette: {
        ...MissionScene.palettes[this.definition.act],
        ...this.definition.music,
      },
      stealth,
    });
  }
  private hints?: MissionHints;
  private hintPanel?: MissionHintPanel;
  private displayedHint: MissionHints['current'] = null;
  private direction?: MissionDirection;
  private readonly active = new Map<string, ActiveEncounter>();
  private readonly sections = new Set<string>();
  private readonly off: (() => void)[] = [];
  private readonly store: SaveStore;
  private readonly navigate: (url: string) => void;
  private saving = Promise.resolve();
  private pendingWrites = 0;
  private saveError: string | null = null;
  private state:
    | 'loading'
    | 'playing'
    | 'respawning'
    | 'settling'
    | 'summary'
    | 'error'
    | 'failed' = 'loading';
  private scriptedAlarm?: string;
  private deathTimer = 0;
  private disposed = false;
  private ready = false;
  private finishPending = false;
  private finishRadioWaitS = 0;
  private readonly pendingReinforcements = new Set<string>();
  private disposeSummary?: () => void;
  private directed?: MissionObjectives;
  private chaseClock?: HTMLOutputElement;
  private readonly objectiveNpcs: (EscortNpcView | HubNpcs)[] = [];
  private escortRoom?: EscortMissionRoom;
  private chorusRoom?: ChorusMissionRoom;

  constructor(private readonly options: MissionSceneOptions = {}) {
    this.store = options.store ?? createIndexedDbSaveStore();
    this.navigate =
      options.navigate ??
      ((url) => {
        const current = new URLSearchParams(location.search);
        const target = new URLSearchParams(url.replace(/^\?/, ''));
        if (current.get('debug') === '1') target.set('debug', '1');
        preserveLiteFx(current, target);
        location.assign(`?${target}`);
      });
  }

  async init(ctx: GameContext, three: ThreeScene): Promise<void> {
    this.ctx = ctx;
    const params =
      this.options.params ??
      new URLSearchParams(
        typeof location === 'undefined' ? '' : location.search,
      );
    const missionId = params.get('mission') ?? 'm01-maszty';
    const definition = missionDefinitions.get(missionId);
    if (!definition?.level)
      throw new Error(`Misja nie ma poziomu: ${missionId}`);
    this.definition = definition;
    this.level = levelForMission(definition);
    if (this.level.blackoutOn || this.level.blackoutAtStart)
      this.level = {
        ...this.level,
        lights: structuredClone(this.level.lights),
      };
    if (
      !this.store.loadMission ||
      !this.store.saveMission ||
      !this.store.clearMission
    )
      throw new Error('SaveStore nie obsługuje misji liniowych.');
    const meta = await loadMetaManagerStrict(this.store, ctx.bus);
    if (this.disposed) return;
    if (
      (definition.kind === 'side' &&
        !meta.state.sideMissions?.accepted.includes(missionId)) ||
      !definition.requires.every((id) =>
        meta.state.campaign.completed.includes(id),
      )
    )
      throw new StartBlockedError(copy.missionLocked);
    this.timed = params.get('speedrun') === '1';
    if (this.timed && !Object.hasOwn(speedrun.missions, missionId))
      throw new Error('Tryb Na czas jest niedostępny dla tej misji.');
    if (this.timed) this.raceRecord = meta.state.speedrun[missionId];
    if (
      this.timed &&
      !ctx.debug &&
      !meta.state.campaign.completed.includes(missionId)
    )
      throw new StartBlockedError(copy.finishFirst);
    if (!this.timed && params.get('continue') === '1') {
      const saved = await this.store.loadMission();
      if (
        !saved ||
        saved.missionId !== missionId ||
        saved.levelId !== this.level.id
      )
        throw new StartBlockedError(copy.noCheckpoint);
      this.snapshot = { ...saved, kills: saved.kills ?? 0 };
      this.ownsCheckpoint = true;
    } else {
      const existing = this.timed ? null : await this.store.loadMission();
      if (this.disposed) return;
      // Najpierw rozliczamy ukończoną próbę, której zapis meta mógł zostać przerwany.
      if (existing?.completed || existing?.failed) {
        this.navigate(
          `?scene=mission&mission=${encodeURIComponent(existing.missionId)}&continue=1&debug=${ctx.debug ? '1' : '0'}`,
        );
        return;
      }
      const seed = params.get('seed') ?? String(ctx.rng.getState());
      this.snapshot = {
        saveVersion: SAVE_VERSION,
        attemptId: `mission:${seed}:${ctx.attemptStartedAt ?? Date.now()}`,
        missionId,
        levelId: this.level.id,
        seed,
        checkpointId: this.level.checkpoints[0]!.id,
        objectives: Object.fromEntries(
          this.level.objectiveOrder.map((id) => [id, 'pending' as const]),
        ),
        completedEncounters: [],
        elapsedS: 0,
        kills: 0,
        completed: false,
        ...meta.missionEquipment(this.timed),
      };
    }
    if (this.disposed) return;
    if (this.level.blackoutAtStart) this.snapshot.blackout = true;
    this.validateRadio();
    this.validateSnapshot();
    for (const objective of definition.objectives)
      if (
        objective.kind === 'subdue' &&
        this.snapshot.objectives[objective.neutralizeWith] !== 'done'
      )
        this.snapshot.objectives[objective.id] = 'pending';
    this.runtime = new MissionRuntime(
      this.level,
      this.snapshot.completedEncounters,
      this.snapshot.raisedAlarms,
      this.snapshot.bonusStates,
    );
    if (this.snapshot.failed) {
      this.registerCommands();
      this.ready = true;
      this.failPayload();
      await this.saving;
      return;
    }
    if (this.snapshot.completed) {
      this.registerCommands();
      if (typeof document !== 'undefined')
        this.direction = new MissionDirection(() => void this.finish());
      this.ready = true;
      await this.finish();
      return;
    }
    prepareMissionSurfaces(this.level.blocks);
    const startingStats = new Stats({ maxHealth: playerData.maxHealth });
    if (this.snapshot.gear?.length) {
      for (const mod of [
        ...resolveTalents(this.snapshot.talents).modifiers,
        ...resolveGear(this.snapshot.gear).modifiers,
      ])
        startingStats.add(mod);
    }
    const combat: RoomCombatState = {
      gear: this.snapshot.gear,
      hp: startingStats.get('maxHealth'),
      energy: playerData.maxEnergy,
      credits: 0,
      loadout: this.snapshot.loadout,
      talents: this.snapshot.talents,
      powerLevels: this.snapshot.powerLevels,
      implants: this.snapshot.implants,
      threatLevel: this.snapshot.threatLevel,
    };
    this.restoreCountdown();
    // Przed pokojem: jego pierwsi wrogowie mają już być spotkani.
    this.bestiary = new BestiaryTracker(ctx.bus);
    this.bestiary.restore(this.snapshot.bestiary);
    const switches = definition.objectives.filter(
      (o) => o.kind === 'interact' && o.disablesHazards?.length,
    );
    const hazards =
      this.level.hazards &&
      missionHazards(this.level.hazards, {
        continuousLasers: this.level.continuousLasers,
        floodActive: (p) =>
          this.level.sections.some(
            (s) => this.sections.has(s.id) && insideLevelZone(p, s.zone),
          ),
        countdownRunning: () => !!this.countdown?.running,
        disabled: (id) =>
          (!!this.level.chorusCore?.arcs.includes(id) &&
            this.objectives()[this.level.chorusCore.destroy] === 'done') ||
          switches.some(
            (o) =>
              o.kind === 'interact' &&
              o.disablesHazards?.includes(id) &&
              this.objectives()[o.id] === 'done',
          ),
        contact: (id) => {
          for (const b of definition.bonuses ?? [])
            if (
              b.kind === 'noHazardContact' &&
              b.hazards.includes(id) &&
              !this.runtime.bonusStates[b.id]
            )
              this.runtime.bonusStates[b.id] = 'failed';
        },
        warn: (id) => {
          const trigger = 'hazard:' + id + ':warn';
          if (this.countdown?.running && !this.sections.has(trigger)) {
            this.sections.add(trigger);
            this.signal(trigger);
          }
        },
      });
    const Room = this.level.chorusCore
      ? CiszaRoom
      : this.level.elevators?.some((c) => c.open)
        ? PionRoom
        : this.level.chorusRelay
          ? ChorusMissionRoom
          : this.level.escort
            ? EscortMissionRoom
            : this.level.floodFinale
              ? FloodMissionRoom
              : this.level.payload
                ? PayloadMissionRoom
                : definition.objectives.some((o) => o.kind === 'subdue')
                  ? SubdueMissionRoom
                  : definition.objectives.some((o) => o.kind === 'uplink')
                    ? UplinkMissionRoom
                    : definition.objectives.some((o) => o.kind === 'shutdown')
                      ? ShutdownMissionRoom
                      : definition.objectives.some(
                            (o) => o.kind === 'pickup' && o.dropAtKill,
                          )
                        ? TabletMissionRoom
                        : MissionRoom;
    this.room = new Room(
      {
        ...this.level,
        ...((this.level.blackoutOn || this.level.blackoutAtStart) && {
          decor: this.level.decor?.filter((d) => !d.grid),
        }),
        hazards,
        doors: [],
      },
      combat,
      {
        id: this.level.id,
        firstBreakS: 0,
        breakS: 0,
        maxAlive: ctx.tuning.level.maxAlive,
        minSpawnDistance: 0,
        spawnPoints: this.level.spawnPoints,
        waves: [],
      },
      {
        node: {
          id: this.level.id,
          layer: 1,
          index: 0,
          type: 'combat',
          next: [],
        },
        ...((this.level.chorusRelay || this.level.chorusCore) && {
          chorus: {
            attackGate: (id: EntityId, leadS: number) =>
              this.room instanceof CiszaRoom
                ? this.room.canAttack(id, leadS)
                : (this.chorusRoom?.canAttack(id, leadS) ?? true),
            onAttackStart: (id: EntityId) => this.chorusRoom?.recordAttack(id),
          },
        }),
        allyProgress: meta.state.allies,
        savedAllies: this.snapshot.squad,
        manualEncounter: true,
        hostedDeath: true,
        loadModels: this.options.loadModels ?? true,
        ...(!this.options.peaceful && {
          expectedEnemies: this.level.encounters.flatMap((encounter) =>
            levelWaves
              .get(encounter.wave)!
              .waves.flatMap((wave) => wave.groups.map(({ enemy }) => enemy)),
          ),
        }),
        staticCellSize: ctx.tuning.level.staticCellSizeM,
        staticTriangleBudget: ctx.tuning.arena.batchTriangleBudget,
        linearMission: {
          definition: this.positionedMission(),
          order: this.level.objectiveOrder,
          bonusState: (id) => this.runtime.bonusStates[id],
          objectives: this.snapshot.objectives,
        },
        reinforce: (_wave, key) => this.pendingReinforcements.add(key),
        missionSignal: (trigger) => {
          if (
            this.definition.objectives.some(
              (o) =>
                o.kind === 'subdue' && trigger === `objective:${o.id}:done`,
            )
          )
            this.signal('boss:defeated');
          this.objectiveSignal(trigger);
          this.signal(trigger);
          if (trigger.endsWith(':done')) {
            this.persist();
            if (
              definition.objectives.some(
                (o) =>
                  (o.kind === 'exit' ||
                    ((this.level.chorusCore || definition.kind === 'side') &&
                      o.id === this.level.objectiveOrder.at(-1))) &&
                  trigger === `objective:${o.id}:done`,
              )
            )
              this.finishPending = true;
          }
        },
      },
    );
    if (
      !this.timed &&
      definition.hints?.length &&
      typeof document !== 'undefined'
    )
      this.initHints();
    if (typeof document !== 'undefined')
      this.radio = new MissionRadio(definition, (line) =>
        ctx.bus.emit('radio_line', line),
      );
    await this.room.init({ ...ctx, rng: new Rng(this.snapshot.seed) }, three);
    if (this.disposed) {
      this.room.dispose();
      return;
    }
    await this.room.loadLevelGates(this.level.gates);
    if (this.disposed) return;
    this.syncMissionAudio();
    if (this.level.ambience) ctx.audio?.setAmbience(this.level.ambience);
    if (this.level.staticBatching && this.room instanceof MissionRoom)
      this.room.batchStatic(ctx);
    if (
      (this.level.blackoutOn || this.level.blackoutAtStart) &&
      this.room instanceof MissionRoom
    ) {
      this.room.configureBlackout(this.level, !!this.snapshot.blackout);
      if (this.options.loadModels ?? true)
        await this.room.loadGridModels(this.level);
      if (this.disposed) return;
    }
    const checkpoint = this.currentCheckpoint();
    const objectives = this.room.objectiveModel()!;
    if (this.room instanceof CiszaRoom)
      this.room.configure(this.level, () => {
        for (const b of definition.bonuses ?? [])
          if (
            b.kind === 'portIntact' &&
            b.objective === this.level.chorusCore!.transfer
          ) {
            this.runtime.bonusStates[b.id] = 'failed';
          }
      });
    if (this.room instanceof PionRoom) {
      this.room.configure(this.level);
      this.room.restore(checkpoint.position, objectives.objectives);
      this.room.notify = (trigger) => {
        this.signal(trigger);
        const encounter = this.level.encounters.find(
          (e) =>
            e.liftSpawn &&
            trigger ===
              'lift:' + e.liftSpawn.id + ':progress:' + e.liftSpawn.percent,
        );
        if (encounter) {
          this.runtime.active.add(encounter.id);
          this.startEncounter(encounter.id);
        }
      };
    }
    if (this.room instanceof EscortMissionRoom && this.level.escort) {
      this.escortRoom = this.room;
      this.room.configure(this.level, this.options.loadModels ?? true);
      this.room.restoreEscort(this.snapshot.escort);
      this.snapshot.escort ??= this.room.escort.checkpoint();
    }
    if (this.room instanceof ChorusMissionRoom) {
      this.chorusRoom = this.room;
      this.room.configureChorus(this.level, (signal) => this.signal(signal));
      this.room.restoreChorus(this.snapshot.chorus);
      this.off.push(
        ctx.bus.on('projectile_spawned', ({ id, owner }) =>
          this.chorusRoom!.recordProjectile(id, owner),
        ),
        ctx.bus.on('parry_success', ({ defender, attacker, projectile }) => {
          if (
            defender !== this.room?.playerId ||
            !this.chorusRoom!.countParry(attacker, projectile)
          )
            return;
          const count = this.chorusRoom!.parries;
          if (count === 3) this.signal('chorus:parries:3');
          for (const b of definition.bonuses ?? [])
            if (b.kind === 'parriesOnPulse' && count === b.count) {
              this.runtime.bonusStates[b.id] = 'done';
              this.signal(`bonus:${b.id}:done`);
            }
        }),
      );
    }
    objectives.wipe = structuredClone(this.snapshot.wipe);
    if (this.room instanceof FloodMissionRoom && this.level.floodFinale) {
      this.room.configureFlood(this.level.floodFinale);
      const target = this.level.encounters.find(
        (e) => e.hackerTarget,
      )?.hackerTarget;
      if (target)
        this.room.configureTerminal(
          target,
          this.level.objectivePositions[target]!,
        );
    }
    if (this.room instanceof ShutdownMissionRoom) {
      this.room.configure(this.level);
      Object.assign(
        objectives.interruptions,
        this.snapshot.shutdownInterruptions,
      );
    }
    objectives.parallelOptional =
      this.room instanceof FloodMissionRoom || !!this.escortRoom;
    objectives.optionalAvailable = (o) => {
      if (
        definition.bonuses?.some(
          (b) =>
            b.kind === 'allObjectives' &&
            b.objectives.includes(o.id) &&
            this.runtime.bonusStates[b.id] === 'failed',
        )
      )
        return false;
      if (
        (this.room instanceof ShutdownMissionRoom ||
          this.room instanceof TabletMissionRoom ||
          this.room instanceof FloodMissionRoom ||
          !!this.escortRoom) &&
        definition.bonuses?.some(
          (b) =>
            b.kind === 'objectiveDone' &&
            b.objective === o.id &&
            objectives.objectives[b.until] === 'done',
        )
      )
        return false;
      const section = this.level.sections.find((s) =>
        insideLevelZone(this.level.objectivePositions[o.id]!, s.zone),
      );
      return (
        !section ||
        insideLevelZone(this.room!.playerSnapshot().position, section.zone)
      );
    };
    objectives.blockedByEncounter = (objective) => {
      const dependency = this.level.objectiveAfter?.[objective.id];
      return (
        dependency?.kind === 'encounter' &&
        !this.runtime.satisfied(dependency, objectives.objectives)
      );
    };
    objectives.canComplete = (objective) =>
      (!(this.room instanceof PionRoom) || this.room.permits(objective.id)) &&
      (!this.chorusRoom || this.chorusRoom.permitsObjective(objective.id)) &&
      (!('withEscort' in objective && objective.withEscort) ||
        !!this.escortRoom?.canEscort(objective)) &&
      (!(this.room instanceof FloodMissionRoom) ||
        objective.kind !== 'exit' ||
        this.room.floodComplete) &&
      (objective.kind !== 'uplink' ||
        this.uplinkRoom?.uplink.state === 'done') &&
      (!(this.room instanceof SubdueMissionRoom) ||
        this.room.canCompleteCapture(objective)) &&
      this.runtime.satisfied(
        this.level.objectiveAfter?.[objective.id],
        objectives.objectives,
      );
    if (
      typeof document !== 'undefined' &&
      definition.objectives.some(
        (o) => o.kind === 'reach' || o.kind === 'subdue',
      )
    ) {
      this.chaseClock = document.createElement('output');
      this.chaseClock.dataset.chaseClock = '';
      // Zegar pościgu w panelu celów, pod bieżącym celem — nie jako luźny element w rogu.
      (
        document.querySelector('.mission-goals') ??
        document.querySelector('.mission-hud')
      )?.append(this.chaseClock);
    }
    if (
      (this.countdown ||
        definition.objectives.some((o) => o.kind === 'pickup' && o.wipeS)) &&
      typeof document !== 'undefined'
    ) {
      this.clockPanel = document.createElement('output');
      this.clockPanel.dataset.countdown = '';
      this.clockPanel.hidden = true;
      this.clockPanel.style.cssText =
        'font-size:1.7rem;font-variant-numeric:tabular-nums;color:#ffc177';
      document.querySelector('.mission-goals')?.append(this.clockPanel);
    }
    this.room.resetLevelCombat(
      checkpoint.position,
      checkpoint.yawDeg,
      this.snapshot.echoCharge,
    );
    this.room.restorePerkCounters(this.snapshot.perkCounters);
    if (this.room instanceof FloodMissionRoom)
      this.room.restoreFlood(this.snapshot.floodElapsedS ?? 0);
    if (this.room instanceof UplinkMissionRoom) {
      this.uplinkRoom = this.room;
      const o = objectives.mission.objectives.find(
        (o): o is UplinkObjective => o.kind === 'uplink',
      )!;
      this.room.initUplink(
        o,
        () => this.sections.has('maszt'),
        (trigger) => {
          if (trigger === `objective:${o.id}:done`) {
            objectives.done(o.id);
            return;
          }
          if (trigger.endsWith(':down')) {
            for (const b of definition.bonuses ?? [])
              if (
                b.kind === 'uplinkStable' &&
                b.objective === o.id &&
                this.uplinkRoom!.uplink.maxDownAtOnce > b.maxDown
              )
                this.runtime.bonusStates[b.id] = 'failed';
            if (!this.firstDown) {
              this.firstDown = true;
              this.signal('uplink:*:down');
            }
          }
          this.signal(trigger);
        },
        (key) => this.pendingReinforcements.add(key),
      );
      this.restoreUplink();
    }
    if (
      !this.level.chorusCore &&
      this.level.terminalMessage &&
      typeof document !== 'undefined'
    ) {
      this.terminal = terminalMessage(
        this.level.terminalMessage.position,
        this.level.terminalMessage.text,
      );
      if (this.terminal) {
        const { yawDeg, color } = this.level.terminalMessage;
        if (yawDeg !== undefined)
          this.terminal.mesh.rotation.y = (yawDeg * Math.PI) / 180;
        if (color) this.terminal.mesh.material.color.set(color);
        three.add(this.terminal.mesh);
      }
    }
    for (const npc of this.level.objectiveNpcs ?? []) {
      if (npc.seated || npc.look) {
        const id = npc.seated?.id ?? npc.objective;
        const actor = new NpcRuntime(
          {
            id,
            position: npc.spawn,
            rotationDeg: npc.yawDeg,
            look: { shade: npc.seated?.shade, torso: 'jacket' },
            accent: 'white',
            animation: npc.seated ? 'Sitting_Idle_Loop' : 'Idle_Loop',
            seat: npc.seated,
          },
          ctx.tuning.hub,
        );
        const view = new HubNpcs([actor], ctx.tuning, () => npc.look);
        this.objectiveNpcs.push(view);
        three.add(view.root);
        if (this.options.loadModels ?? true) await view.load();
        if (this.disposed) return;
        continue;
      }
      const t = ctx.tuning.player;
      const view = new EscortNpcView(
        ctx.tuning,
        t.capsuleHeight,
        t.capsuleRadius,
      );
      three.add(view.root);
      this.objectiveNpcs.push(view);
      view.update(
        { position: npc.spawn, yaw: (npc.yawDeg * Math.PI) / 180 },
        'waiting',
        'idle',
        0,
      );
      if (this.options.loadModels ?? true) void view.load();
    }
    if (this.room instanceof PayloadMissionRoom) {
      this.payloadRoom = this.room;
      this.payloadRoom.initPayload(
        this.level,
        checkpoint.payloadDistanceM!,
        this.options.loadModels ?? true,
        () => this.signal('payload:attacked'),
      );
    }
    for (const id of this.snapshot.completedEncounters)
      this.room.allyDependencyDone('encounter', id);
    this.room.minimapGoalSource = () => {
      const model = this.room?.objectiveModel();
      return model ? openGoals(this.directionModel(model)) : [];
    };
    if (typeof document !== 'undefined')
      this.direction = new MissionDirection(() => {
        if (this.state === 'failed') this.failPayload();
        else if (this.state === 'error') void this.finish();
        else this.persist();
      });
    this.off.push(
      ctx.bus.on('alarm_raised', ({ groupId }) => {
        if (this.runtime.raisedAlarms.has(groupId)) return;
        this.runtime.raisedAlarms.add(groupId);
        if (
          this.runtime.raisedAlarms.size === 1 &&
          definition.radio.some((r) => r.trigger === 'alarm:first')
        )
          this.signal('alarm:first');
        for (const b of definition.bonuses ?? [])
          if (
            b.kind === 'noAlarm' &&
            (Array.isArray(b.alarmGroup)
              ? b.alarmGroup.includes(groupId)
              : b.alarmGroup === groupId) &&
            !this.runtime.bonusStates[b.id]
          )
            this.runtime.bonusStates[b.id] = 'failed';
        this.signal(`alarm:${groupId}`, this.scriptedAlarm === groupId);
        const failure = this.definition.contract?.failOnAlarm;
        if (
          !this.debugNoFail &&
          failure?.group === groupId &&
          this.state === 'playing'
        )
          this.failPayload(failure.message);
      }),
      ctx.bus.on('enemy_killed', ({ id, killer }) => {
        if (this.room instanceof TabletMissionRoom) this.room.dropFrom(id);
        if (
          (this.state === 'playing' || this.state === 'respawning') &&
          killer === this.room?.playerId
        )
          this.snapshot.kills++;
      }),
      ctx.bus.on('player_died', ({ id }) => {
        if (id !== this.room?.playerId || this.state !== 'playing') return;
        if (this.timed) {
          this.failureMessage = copy.trialFailed;
          this.state = 'respawning';
          return;
        }
        if (this.countdown?.running && this.snapshot.countdown?.running) {
          this.snapshot.countdown.remainingS = Math.min(
            this.snapshot.countdown.remainingS,
            this.countdown.remainingS,
          );
          this.persist();
        }
        this.state = 'respawning';
        this.deathTimer = ctx.tuning.level.respawnDelayS;
      }),
      // Boss spotkania nie jest bossem pokoju, więc RoomScene nie zgłasza jego faz.
      ctx.bus.on('boss_phase', ({ phase }) => {
        if (phase === 2 || phase === 3) this.signal(`boss:phase:${phase}`);
      }),
    );
    const thresholds = speedrun.missions[missionId];
    if (this.timed && thresholds && typeof document !== 'undefined') {
      this.raceClock = new SpeedrunClock(thresholds.gold);
      document.querySelector('.mission-goals')?.prepend(this.raceClock.root);
    }
    // Odtworzenie zapisu próby pokazuje ją bez ducha.
    if (this.timed && !params.has('replay')) {
      this.ghost = new MissionGhost({
        missionId,
        level: this.level,
        objectives: definition.objectives,
        states: () => this.objectives(),
        player: () => this.room!.playerView,
        tuning: ctx.tuning,
        store: this.store.ghost,
        three,
        camera: ctx.camera,
        loadModels: this.options.loadModels !== false,
        commands: ctx.commands,
        debug: ctx.debug,
        clock: this.raceClock,
      });
      await this.ghost.load();
      if (this.disposed) return;
    }
    this.registerCommands();
    this.state = 'playing';
    this.ready = true;
    this.updateGates();
    this.resetMountPosts();
    this.persist();
    this.signal('runStart');
    if (this.radio) {
      const position = this.room.playerSnapshot().position;
      const sections = this.level.sections.filter((section) =>
        insideLevelZone(position, section.zone),
      );
      this.radio.prepareOpening(
        sections.map((section) => `enterSection:${section.id}`),
      );
    }
    await this.saving;
  }

  private forceAlarm(group: string): void {
    if (this.runtime.raisedAlarms.has(group)) return;
    this.room?.forceEncounterAlarm(group);
    if (!this.runtime.raisedAlarms.has(group))
      this.ctx.bus.emit('alarm_raised', { groupId: group });
  }

  private objectiveSignal(trigger: string): void {
    const [, id, action, percent] = trigger.split(':');
    if (action === 'done' && this.room instanceof CiszaRoom)
      this.room.syncSuppression();
    if (action === 'done' && id === this.level.chorusCore?.destroy) {
      for (const [key, entry] of this.active) {
        entry.director.stop();
        entry.dispose();
        this.runtime.clear(key);
      }
      this.active.clear();
    }
    if (action === 'done' && this.room instanceof PionRoom && id) {
      const lifts = this.room.lifts;
      lifts.find((c) => c.def.objectives?.code === id)?.lift?.start();
      const arrived = lifts.find((c) => c.def.objectives?.ride === id);
      for (const b of this.definition.bonuses ?? []) {
        if (
          b.kind === 'liftIntegrity' &&
          arrived?.lift &&
          b.lifts.includes(arrived.def.id)
        ) {
          const t = this.ctx.tuning.missions.pion;
          if (arrived.lift.hp < t.consoleHp * t.bonusFraction)
            this.runtime.bonusStates[b.id] = 'failed';
          else if (
            !this.runtime.bonusStates[b.id] &&
            b.lifts.every(
              (id) =>
                lifts.find((c) => c.def.id === id)?.lift?.phase === 'arrived',
            )
          )
            this.runtime.bonusStates[b.id] = 'done';
        }
        if (b.kind === 'towerSnipers' && b.until === id)
          this.runtime.bonusStates[b.id] = this.runtime.completed.has(
            b.encounter,
          )
            ? 'done'
            : 'failed';
      }
    }
    if (action === 'interrupted' && id) {
      for (const b of this.definition.bonuses ?? [])
        if (b.kind === 'noInterrupt' && b.objectives.includes(id)) {
          this.runtime.bonusStates[b.id] = 'failed';
          (this.snapshot.bonusStates ??= {})[b.id] = 'failed';
        }
      this.snapshot.shutdownInterruptions = {
        ...this.room!.objectiveModel()!.interruptions,
      };
      this.persist();
    }
    if (action === 'done') {
      if (
        this.escortRoom &&
        this.definition.objectives.some(
          (o) => o.id === id && o.kind === 'exit' && o.withEscort,
        )
      ) {
        this.escortRoom.evacuateEscort();
      }
      for (const b of this.definition.bonuses ?? []) {
        if (b.kind === 'encounterBefore') {
          if (id === b.until)
            this.runtime.bonusStates[b.id] = this.runtime.completed.has(
              b.encounter,
            )
              ? 'done'
              : 'failed';
          continue;
        }
        if (b.kind === 'portIntact') {
          if (id === b.objective) this.runtime.bonusStates[b.id] ??= 'done';
          continue;
        }
        if (b.kind === 'allObjectives') {
          if (
            !this.runtime.bonusStates[b.id] &&
            b.objectives.every((o) => this.objectives()[o] === 'done')
          ) {
            this.runtime.bonusStates[b.id] = 'done';
            this.signal(`bonus:${b.id}:done`);
          }
          continue;
        }
        if (
          b.kind === 'liftIntegrity' ||
          b.kind === 'towerSnipers' ||
          b.kind === 'countdownRemaining' ||
          b.kind === 'parriesOnPulse'
        )
          continue;
        if (b.kind === 'pickupWithin') {
          if (b.objective === id && !this.runtime.bonusStates[b.id]) {
            const earned = this.room
              ?.objectiveModel()
              ?.pickedWithin(id, b.withinS);
            this.runtime.bonusStates[b.id] = earned ? 'done' : 'failed';
            if (earned) this.signal(`bonus:${b.id}:done`);
          }
          continue;
        }
        if (
          (b.kind === 'noInterrupt'
            ? !b.objectives.includes(id!) ||
              this.room?.objectiveModel()?.shutdownBonus(b.objectives) !==
                'done'
            : (b.kind === 'uplinkStable' ? b.objective : b.until) !== id) ||
          this.runtime.bonusStates[b.id]
        )
          continue;
        if (
          b.kind === 'objectiveDone' &&
          this.objectives()[b.objective] !== 'done'
        ) {
          this.runtime.bonusStates[b.id] = 'failed';
          continue;
        }
        this.runtime.bonusStates[b.id] = 'done';
        if (
          b.kind === 'objectiveDone' &&
          b.addsCountdownS &&
          this.countdown?.running &&
          b.countdown === this.countdown.config.id
        ) {
          this.countdown.remainingS += b.addsCountdownS;
          this.snapshot.countdown = this.countdown.snapshot();
          this.snapshot.objectives[b.objective] = 'done';
          (this.snapshot.bonusStates ??= {})[b.id] = 'done';
        }
        this.signal(`bonus:${b.id}:done`);
      }
    }
    if (action !== 'progress') return;
    const o = this.definition.objectives.find((o) => o.id === id);
    if (
      o?.kind !== 'defend' ||
      !o.raiseAlarm ||
      Number(percent) !== Math.round(o.raiseAlarm.atProgress * 100)
    )
      return;
    this.scriptedAlarm = o.raiseAlarm.group;
    try {
      this.forceAlarm(this.scriptedAlarm);
    } finally {
      this.scriptedAlarm = undefined;
    }
  }

  private restoreCountdown(): void {
    if (this.definition.countdown)
      this.countdown = new MissionCountdown(
        this.definition.countdown,
        (trigger) => this.signal(trigger),
        this.snapshot.countdown,
      );
  }

  private signal(trigger: string, skipRadio = false): void {
    if (trigger === 'chorus:off') {
      for (const encounter of this.level.encounters) {
        if (
          encounter.bossFor !== this.level.chorusRelay?.capture ||
          !encounter.bossFor
        )
          continue;
        const entry = this.active.get(encounter.id);
        if (!entry) continue;
        entry.director.stop();
        entry.dispose();
        this.active.delete(encounter.id);
        this.runtime.clear(encounter.id);
        this.room?.allyDependencyDone('encounter', encounter.id);
        this.signal(`encounter:${encounter.id}:done`);
        if (!this.runtime.inCombat)
          this.ctx.bus.emit('wave_cleared', { wave: entry.director.wave });
      }
    }
    for (const b of this.definition.bonuses ?? [])
      if (
        b.kind === 'allObjectives' &&
        trigger === 'enterSection:' + b.beforeSection &&
        !this.runtime.bonusStates[b.id]
      )
        this.runtime.bonusStates[b.id] = 'failed';
    const finalClock = this.countdown?.config.completeOnExpiry;
    if (/^countdown:[^:]+:started$/.test(trigger))
      this.ctx.bus.emit('mission_cue', { kind: 'countdown' });
    if (!finalClock) this.countdown?.signal(trigger);
    for (const b of this.definition.bonuses ?? []) {
      if (b.kind !== 'objectiveDone' || this.runtime.bonusStates[b.id])
        continue;
      const window = this.definition.objectives.find(
        (o) => o.id === b.objective,
      )?.availableWhileGroup;
      if (window && trigger === `group:${window.group}:${window.count + 1}`)
        this.runtime.bonusStates[b.id] = 'failed';
    }
    if (trigger === this.level.blackoutOn) this.snapshot.blackout = true;
    if (
      this.countdown &&
      trigger === 'countdown:' + this.countdown.config.id + ':stopped'
    )
      for (const b of this.definition.bonuses ?? [])
        if (
          b.kind === 'countdownRemaining' &&
          b.countdown === this.countdown.config.id
        )
          this.runtime.bonusStates[b.id] =
            this.countdown.remainingS >= b.minS ? 'done' : 'failed';
    const checkpoint = this.level.checkpoints.find(
      (p) => p.onSignal === trigger,
    );
    if (checkpoint) this.checkpoint(checkpoint.id);
    if (!skipRadio && !this.snapshot.heardRadio?.includes(trigger)) {
      this.radio?.signal(
        trigger,
        this.objectives(),
        this.runtime.raisedAlarms.size > 0,
        this.countdown?.running,
      );
      if (
        this.escortRoom &&
        (trigger.startsWith('enterZone:') ||
          trigger === 'alarm:first' ||
          trigger === 'chorus:civilian') &&
        this.definition.radio.some((r) => r.trigger === trigger)
      ) {
        (this.snapshot.heardRadio ??= []).push(trigger);
        this.persist();
      }
    }
    if (finalClock) this.countdown?.signal(trigger);
    if (this.hints && loadSettings().missionHints) this.hints.trigger(trigger);
  }

  private initHints(): void {
    const { id, hints } = this.definition;
    const seen = loadSettings().seenMissionHints[id];
    this.hints = new MissionHints(hints!, seen);
    this.hintPanel = new MissionHintPanel(
      hints?.find(
        (hint) => hint.trigger === 'runStart' && !seen?.includes(hint.id),
      ),
    );
    this.off.push(
      this.ctx.bus.once('scene_loaded', () =>
        this.hintPanel?.finishPreparation(),
      ),
    );
    const event = (name: HintEvent, actor?: EntityId) => {
      if (
        this.state === 'playing' &&
        (actor === undefined || actor === this.room?.playerId)
      )
        this.hints!.event(name);
    };
    const bus = this.ctx.bus;
    let overheated = false;
    this.off.push(
      bus.on('player_jumped', (e) => event('player_jumped', e.id)),
      bus.on('dash_used', (e) => event('dash_used', e.user)),
      bus.on('melee_swing', (e) => event('melee_swing', e.attacker)),
      bus.on('parry_success', (e) => event('parry_success', e.defender)),
      bus.on('weapon_fired', (e) => event('weapon_fired', e.owner)),
      bus.on('power_used', (e) => event('power_used', e.user)),
      bus.on('execute_performed', (e) =>
        event('execute_performed', e.attacker),
      ),
      bus.on('heat_changed', (e) => {
        if (e.id !== this.room?.playerId) return;
        if (e.overheated && !overheated) event('overheated', e.id);
        overheated = e.overheated;
      }),
      bus.on('enemy_executable', (e) => {
        if (e.ready) event('enemy_executable');
      }),
    );
  }

  private updateHints(dt: number): void {
    if (!this.hints) return;
    const settings = loadSettings();
    if (settings.missionHints && this.state === 'playing') this.hints.step(dt);
    else this.hints.clear();
    const hint = this.hints.current;
    if (hint === this.displayedHint) return;
    this.displayedHint = hint;
    this.hintPanel?.show(hint);
    if (hint) {
      settings.seenMissionHints[this.definition.id] = [...this.hints.seen];
      saveSettings(settings);
    }
  }

  /** Wyzwalacze poziomu muszą wskazywać istniejące sekcje, spotkania i punkty. */
  private validateRadio(): void {
    const known: Record<string, readonly { id: string }[]> = {
      lift: this.level.elevators ?? [],
      enterZone: this.level.radioZones ?? [],
      hazard: this.level.hazards ?? [],
      countdown: this.definition.countdown ? [this.definition.countdown] : [],
      enterSection: this.level.sections,
      encounter: this.level.encounters,
      checkpoint: this.level.checkpoints,
      objective: this.definition.objectives,
      uplink: [
        { id: '*' },
        ...this.definition.objectives.flatMap((o) =>
          o.kind === 'uplink' ? o.nodes : [],
        ),
      ],
      bonus: this.definition.bonuses ?? [],
      alarm: [
        { id: 'first' },
        ...this.level.encounters.flatMap((e) =>
          e.stealth ? [{ id: e.stealth.alarmGroup ?? e.id }] : [],
        ),
      ],
    };
    for (const { trigger } of [
      ...this.definition.radio,
      ...(this.definition.hints ?? []),
      ...(this.definition.countdown
        ? [{ trigger: this.definition.countdown.startOn }]
        : []),
    ]) {
      const [kind, id] = trigger.split(':');
      if (known[kind!] && !known[kind!]!.some((entry) => entry.id === id))
        throw new Error(`Nieznany wyzwalacz radia: ${trigger}`);
    }
  }

  private validateSnapshot(): void {
    if (
      !this.level.checkpoints.some(
        (point) => point.id === this.snapshot.checkpointId,
      )
    )
      throw new Error('Nieznany punkt kontrolny.');
    const ids = Object.keys(this.snapshot.objectives);
    if (
      ids.length !== this.level.objectiveOrder.length ||
      ids.some((id) => !this.level.objectiveOrder.includes(id))
    )
      throw new Error('Niezgodne cele zapisu.');
    if (
      this.snapshot.completed &&
      this.requiredIds().some((id) => this.snapshot.objectives[id] !== 'done')
    )
      throw new Error('Ukończony zapis ma niewykonane cele.');
    let pending = false;
    for (const id of this.requiredIds()) {
      if (this.snapshot.objectives[id] !== 'done') pending = true;
      else if (
        pending &&
        !this.definition.objectives.find((o) => o.id === id)?.parallel
      )
        throw new Error('Nieprawidłowa kolejność zapisanych celów.');
    }
  }

  private positionedMission(): MissionDefinition {
    const mission = structuredClone(this.definition);
    mission.objectives.sort(
      (a, b) =>
        this.level.objectiveOrder.indexOf(a.id) -
        this.level.objectiveOrder.indexOf(b.id),
    );
    for (const objective of mission.objectives) {
      if (isOptional(objective))
        objective.label = format(copy.optional, { label: objective.label });
      const position = this.level.objectivePositions[objective.id]!;
      if ('position' in objective) objective.position = position;
      if (objective.kind === 'pickup') {
        const parent = this.level.objectivePositions[objective.spawnAfter]!;
        objective.offset = {
          x: position.x - parent.x,
          y: position.y - parent.y,
          z: position.z - parent.z,
        };
      }
    }
    return mission;
  }

  private currentCheckpoint() {
    return this.level.checkpoints.find(
      (point) => point.id === this.snapshot.checkpointId,
    )!;
  }
  private objectives() {
    return this.room?.objectiveModel()?.objectives ?? this.snapshot.objectives;
  }
  private requiredIds() {
    return this.level.objectiveOrder.filter(
      (id) => !isOptional(this.definition.objectives.find((o) => o.id === id)),
    );
  }
  private restoreUplink() {
    const room = this.uplinkRoom;
    if (!room) return;
    const o = room.uplink.objective;
    const progress =
      this.objectives()[o.id] === 'done'
        ? 1
        : (this.currentCheckpoint().uplinkCheckpoint?.progress ?? 0);
    const failed = (this.definition.bonuses ?? []).filter(
      (b) =>
        b.kind === 'uplinkStable' &&
        b.objective === o.id &&
        this.runtime.bonusStates[b.id] === 'failed',
    );
    room.restore(
      progress,
      Math.max(
        0,
        ...failed.map((b) => (b.kind === 'uplinkStable' ? b.maxDown + 1 : 0)),
      ),
    );
  }

  private persist(): void {
    if (this.timed || !this.snapshot || this.disposed) return;
    if (!this.definition.bonuses?.length && !this.countdown)
      this.snapshot.objectives = { ...this.objectives() };
    if (this.ready && this.room)
      this.snapshot.squad = this.room.exportState().squad;
    this.snapshotBestiary();
    const save = structuredClone(this.snapshot);
    this.enqueue(async () => {
      if ((await this.writeMission(save)) || save.completed) return;
      showSaveWarning(warnings.conflict);
    });
  }

  /**
   * Zapis (albo skasowanie przy null) punktu kontrolnego. Zwraca false i nic nie rusza, gdy inna
   * karta zaczęła w międzyczasie swoją próbę; nagrody rozlicza wtedy samo meta po `attemptId`.
   */
  private async writeMission(save: MissionSave | null): Promise<boolean> {
    let foreign = false;
    const check = (saved: MissionSave | null): void => {
      foreign =
        this.ownsCheckpoint &&
        !!saved &&
        saved.attemptId !== this.snapshot.attemptId;
      if (foreign) throw new SaveRefusedError(warnings.conflict);
    };
    try {
      if (save) await this.store.saveMission!(save, check);
      else await this.store.clearMission!(check);
      this.ownsCheckpoint = true;
      return true;
    } catch (error) {
      if (foreign) return false;
      throw error;
    }
  }

  private snapshotBestiary(): void {
    if (this.bestiary && !this.bestiary.empty)
      this.snapshot.bestiary = this.bestiary.tally;
  }

  private enqueue(write: () => Promise<void>): void {
    this.pendingWrites++;
    this.saving = this.saving
      .then(write)
      .then(() => {
        this.saveError = null;
      })
      .catch((error: unknown) => {
        this.saveError = error instanceof Error ? error.message : String(error);
        console.error('Zapis misji:', error);
      })
      .finally(() => {
        this.pendingWrites--;
      });
  }

  private checkpoint(id: string): void {
    if (this.chorusRoom)
      this.snapshot.chorus = this.chorusRoom.checkpointChorus();
    if (this.escortRoom)
      this.snapshot.escort = this.escortRoom.escort.checkpoint();
    this.snapshot.objectives = { ...this.objectives() };
    this.snapshot.checkpointId = id;
    const exported = this.room?.exportState();
    this.snapshot.echoCharge = exported?.echoCharge;
    this.snapshot.perkCounters = exported?.perkCounters;
    this.snapshot.wipe = structuredClone(this.room?.objectiveModel()?.wipe);
    this.signal(`checkpoint:${id}`);
    if (this.countdown) this.snapshot.countdown = this.countdown.snapshot();
    this.snapshot.raisedAlarms = [...this.runtime.raisedAlarms];
    this.snapshot.bonusStates = { ...this.runtime.bonusStates };
    this.snapshot.completedEncounters = [...this.runtime.completed];
    if (!this.timed) this.room?.restoreAllies();
    this.persist();
  }

  /** Uśpione wieżyczki spotkań, które jeszcze nie ruszyły; po wczytaniu punktu kontrolnego od nowa. */
  private resetMountPosts(): void {
    if (this.options.peaceful || !(this.room instanceof MissionRoom)) return;
    const posts = this.room.mountPosts(this.options.loadModels ?? true);
    posts.clear();
    const difficulty = combatDifficulty(this.ctx.bus);
    for (const encounter of this.level.encounters) {
      if (this.runtime.completed.has(encounter.id)) continue;
      const waves = levelWaves.get(encounter.wave)!.waves;
      const fixed = encounter.id === this.level.chorusCore?.turrets;
      for (const enemy of encounter.mounted ?? []) {
        const positions = encounter.deployment![enemy]!;
        let count = 0;
        for (const { groups } of waves) {
          const scaled = scaledCounts(groups, difficulty);
          groups.forEach((group, g) => {
            if (group.enemy === enemy)
              count += fixed ? group.count : scaled[g]!;
          });
        }
        positions
          .slice(0, count)
          .forEach((position) =>
            posts.place(
              postKey(enemy, position),
              enemy,
              position,
              postYaw(encounter, position),
            ),
          );
      }
    }
  }

  private startEncounter(id: string): void {
    if (this.options.peaceful) return;
    if (this.active.has(id) || this.runtime.completed.has(id)) return;
    const encounter = this.level.encounters.find((item) => item.id === id)!;
    if (
      this.level.chorusCore &&
      this.objectives()[this.level.chorusCore.destroy] === 'done'
    ) {
      this.runtime.clear(id);
      return;
    }
    const until = encounter.untilObjective ?? encounter.repeatUntil;
    if (until && this.objectives()[until] === 'done') {
      this.runtime.clear(id);
      return;
    }
    if (
      this.level.floodFinale &&
      this.objectives()[this.level.floodFinale.objective] === 'done'
    ) {
      this.runtime.clear(id);
      return;
    }
    if (
      this.level.chorusRelay &&
      encounter.bossFor === this.level.chorusRelay.capture &&
      this.objectives()[this.level.chorusRelay.objective] === 'done'
    ) {
      this.runtime.clear(id);
      return;
    }
    if (encounter.chorus && this.chorusRoom) {
      const bonus = this.definition.bonuses?.find(
        (b) => b.kind === 'allObjectives',
      );
      this.chorusRoom.setBeat(
        encounter.chorus,
        !!bonus && this.runtime.bonusStates[bonus.id] === 'done',
      );
    }
    if (encounter.reinforcementFor || encounter.after?.kind === 'alarm')
      this.ctx.bus.emit('mission_cue', { kind: 'reinforcement' });
    const definition = structuredClone(levelWaves.get(encounter.wave)!);
    const assaultPoints = definition.spawnPoints;
    definition.spawnPoints = encounter.spawnPoints;
    definition.maxAlive = Math.min(
      definition.maxAlive,
      this.ctx.tuning.level.maxAlive,
    );
    const enemies = new Set<EntityId>();
    let marked = 0;
    let infantryIndex = 0,
      droneIndex = 0;
    let patrolIndex = 0;
    const deployments = new Map<string, number>();
    const taken = new Map<string, Set<Vec3>>();
    const postsOf = (enemy: string) => {
      let posts = taken.get(enemy);
      if (!posts) taken.set(enemy, (posts = new Set()));
      return posts;
    };
    let turn = 0;
    // Muzyka i efekty walki słuchają globalnego wave_started. Patrol ma lokalny cykl fali.
    const waveBus = encounter.stealth ? new EventBus() : this.ctx.bus;
    const off = encounter.stealth
      ? this.ctx.bus.on('enemy_killed', (e) => waveBus.emit('enemy_killed', e))
      : undefined;
    const director = new WaveDirector(
      definition,
      {
        spawn: (enemy, position) => {
          if (encounter.repeatUntil && enemies.size >= definition.maxAlive)
            return null;
          if (turn !== director.wave) {
            turn = director.wave;
            marked = 0;
          }
          const assault =
            marked < (encounter.saboteurs ?? 0) &&
            (this.payloadRoom ??
              this.uplinkRoom ??
              (this.room instanceof ShutdownMissionRoom
                ? this.room
                : undefined));
          const hidden = this.room!.spawnHidden();
          const groupId = encounter.stealth?.alarmGroup ?? encounter.id;
          const stations = encounter.stealth?.patrols?.filter(
            (p) => p.enemy === enemy,
          );
          const positions = encounter.deployment?.[enemy];
          const index = deployments.get(enemy) ?? 0;
          const station = encounter.stealth?.visibleCone
            ? stations?.[index % (stations.length || 1)]
            : stations?.[0];
          const mounted = encounter.mounted?.includes(enemy) ?? false;
          // Zamontowane wieżyczki stoją tam od początku misji; pozostali wybierają stanowisko poza kadrem.
          const deployment =
            positions &&
            (mounted
              ? positions[index % positions.length]
              : pickPost(positions, index, postsOf(enemy), hidden));
          const assaultPoint = assaultPoints[marked % assaultPoints.length]!;
          const spawn =
            deployment ??
            (station
              ? station.points[0]!
              : assault
                ? hidden({
                    x: assaultPoint.x,
                    y: assaultPoint.y ?? position.y,
                    z: assaultPoint.z,
                  })
                  ? assaultPoint
                  : position
                : position);
          const id = this.room!.spawnEncounterEnemy(
            enemy,
            encounter.liftSpawn && this.room instanceof PionRoom
              ? this.room.spawnAt(
                  encounter.liftSpawn,
                  enemy,
                  enemy === 'drone' ? droneIndex : infantryIndex,
                )
              : {
                  ...spawn,
                  y:
                    deployment?.y ??
                    station?.points[0]?.y ??
                    encounter.spawnHeightM ??
                    position.y,
                },
            undefined,
            undefined,
            encounter.stealth
              ? {
                  groupId,
                  ...(encounter.stealth.visibleCone && { visibleCone: true }),
                  reportedAt: this.runtime.raisedAlarms.has(groupId)
                    ? { ...this.room!.playerSnapshot().position }
                    : undefined,
                  visionAngleDeg: encounter.stealth.visionAngleDeg,
                  visionRangeM: encounter.stealth.visionRangeM,
                  sentry: enemy === 'drone' && !encounter.stealth.visibleCone,
                  patrol:
                    station ??
                    encounter.stealth.patrols?.[
                      patrolIndex % (encounter.stealth.patrols.length || 1)
                    ],
                }
              : undefined,
            mounted && deployment
              ? { mounted: true, yaw: postYaw(encounter, deployment) }
              : undefined,
          );
          if (
            id !== null &&
            mounted &&
            deployment &&
            this.room instanceof MissionRoom
          )
            this.room
              .mountPosts(this.options.loadModels ?? true)
              .remove(postKey(enemy, deployment));
          if (id !== null && this.room instanceof CiszaRoom)
            this.room.join(id, enemy, encounter);
          if (id !== null && encounter.chorus) {
            this.chorusRoom?.join(
              id,
              ['assaulter', 'shielder', 'gunner', 'executor'].includes(enemy),
            );
            if (encounter.bossFor) this.chorusRoom?.bindTymon(id);
          }
          if (id !== null && encounter.stealth) patrolIndex++;
          if (id !== null && (deployment || encounter.stealth?.visibleCone))
            deployments.set(enemy, index + 1);
          if (id !== null) {
            enemies.add(id);
            if (encounter.liftSpawn && this.room instanceof PionRoom)
              this.room.rememberLanding(id, encounter.liftSpawn.id);
            if (encounter.liftSpawn) {
              if (enemy === 'drone') droneIndex++;
              else infantryIndex++;
            }
            if (enemy === 'sniper' && this.room instanceof PionRoom)
              this.room.holdPerch(id, spawn.y ?? position.y);
            if (
              enemy === 'hacker' &&
              encounter.liftSpawn &&
              this.room instanceof PionRoom
            )
              this.room.setHacker(id, encounter.liftSpawn.id);
            if (
              enemy === 'hacker' &&
              this.room instanceof FloodMissionRoom &&
              encounter.hackerTarget
            )
              this.room.assignHacker(id);
          }
          if (
            id !== null &&
            encounter.bossFor &&
            this.room instanceof TabletMissionRoom
          )
            this.room.trackBoss(id, encounter.bossFor);
          if (
            id !== null &&
            encounter.bossFor &&
            this.room instanceof ShutdownMissionRoom
          )
            this.room.attachApparatus(id);
          if (id !== null && assault) {
            if (assault instanceof ShutdownMissionRoom)
              assault.markSaboteur(
                id,
                encounter.reinforcementFor!.split(':')[0]!,
              );
            else assault.markSaboteur(id);
            marked++;
          }
          if (
            id !== null &&
            encounter.bossFor &&
            this.room instanceof SubdueMissionRoom
          )
            this.room.bindCapture(id, encounter.bossFor);
          return id;
        },
        ...(encounter.repeatUntil
          ? {
              endlessWave: (wave: number) =>
                definition.waves[Math.min(wave, definition.waves.length) - 1]!,
            }
          : {}),
        playerPosition: () => this.room!.playerSnapshot().position,
        selectSpawn: (points, minM, rng) =>
          this.room!.selectHiddenSpawn(
            points.map(({ x, y, z }) => ({
              x,
              y: encounter.spawnHeightM ?? y ?? 0,
              z,
            })),
            Math.max(minM, this.ctx.tuning.missions.spawnMinM),
            rng,
          ),
        // Boss oraz obsadzone stanowiska patrolu mają stałą liczebność.
        ...(encounter.id === this.level.chorusCore?.turrets ||
        encounter.bossFor ||
        encounter.stealth?.patrols?.some((p) => p.enemy)
          ? { difficulty: 'normal' as const }
          : {}),
      },
      waveBus,
      new Rng(this.snapshot.seed).fork(`encounter:${id}`),
    );
    const untrack = encounter.repeatUntil
      ? this.ctx.bus.on('enemy_killed', ({ id }) => {
          enemies.delete(id);
        })
      : undefined;
    this.runtime.active.add(id);
    this.active.set(id, {
      director,
      enemies,
      dispose: () => {
        off?.();
        untrack?.();
        director.dispose();
      },
    });
    director.start();
    this.signal(`encounter:${id}:started`);
  }

  private updateGates(): void {
    const open = new Set(this.runtime.openGates(this.objectives()));
    for (const gate of this.level.gates)
      this.room?.setLevelGate(gate.id, gate.block, open.has(gate.id));
  }

  private resetGridStage(count: number): void {
    const rails = this.definition.objectives
      .filter((o) => o.group === this.level.blackoutOn?.split(':')[1])
      .slice(0, count);
    this.snapshot.objectives = Object.fromEntries(
      this.level.objectiveOrder.map((id) => [
        id,
        rails.some((o) => o.id === id) ? 'done' : 'pending',
      ]),
    );
    this.snapshot.completedEncounters = rails.map(
      (o) => this.level.objectiveAfter![o.id]!.id,
    );
    this.snapshot.bonusStates = Object.fromEntries(
      (this.definition.bonuses ?? [])
        .filter(
          (b) =>
            b.kind === 'countdownRemaining' &&
            count === 3 &&
            this.definition.countdown!.limitS >= b.minS,
        )
        .map((b) => [b.id, 'done' as const]),
    );
    this.snapshot.blackout = count === 3;
    const clock = this.definition.countdown!;
    this.snapshot.countdown = count
      ? { id: clock.id, remainingS: clock.limitS, running: count < 3 }
      : undefined;
    this.snapshot.checkpointId = this.level.checkpoints[count]!.id;
    this.sections.clear();
    this.respawn();
  }

  private respawn(): void {
    for (const entry of this.active.values()) entry.dispose();
    this.active.clear();
    this.pendingReinforcements.clear();
    this.runtime = new MissionRuntime(
      this.level,
      this.snapshot.completedEncounters,
      this.snapshot.raisedAlarms,
      this.snapshot.bonusStates,
    );
    this.restoreCountdown();
    if (this.countdown && !this.snapshot.countdown) {
      const trigger = this.countdown.config.startOn;
      if (trigger.startsWith('enterSection:'))
        this.sections.delete(trigger.slice('enterSection:'.length));
      else this.sections.delete(trigger);
    }
    const point = this.currentCheckpoint();
    if (this.definition.bonuses?.length || this.countdown)
      Object.assign(
        this.room!.objectiveModel()!.objectives,
        this.snapshot.objectives,
      );
    if (this.countdown) {
      const model = this.room!.objectiveModel()!;
      for (const o of this.definition.objectives)
        if (
          (o.kind === 'interact' || o.kind === 'exit') &&
          model.objectives[o.id] !== 'done'
        )
          delete model.progress[o.id];
    }
    this.room!.resetLevelCombat(
      point.position,
      point.yawDeg,
      this.snapshot.echoCharge,
    );
    this.room!.restorePerkCounters(this.snapshot.perkCounters);
    if (this.room instanceof CiszaRoom) this.room.restore();
    if (this.room instanceof PionRoom)
      this.room.restore(point.position, this.objectives());
    this.escortRoom?.restoreEscort(this.snapshot.escort);
    this.chorusRoom?.restoreChorus(this.snapshot.chorus);
    if (this.chorusRoom)
      for (const bonus of this.definition.bonuses ?? [])
        if (
          bonus.kind === 'allObjectives' &&
          !this.runtime.bonusStates[bonus.id]
        )
          this.sections.delete(bonus.beforeSection);
    if (this.escortRoom) {
      const model = this.escortRoom.objectiveModel()!;
      for (const o of model.mission.objectives)
        if (
          o.kind === 'defend' &&
          o.withEscort &&
          model.objectives[o.id] !== 'done'
        ) {
          delete model.progress[o.id + ':connection'];
          delete model.paused[o.id];
        }
    }
    if (this.room instanceof FloodMissionRoom)
      this.room.restoreFlood(this.snapshot.floodElapsedS ?? 0);
    this.room!.objectiveModel()?.resetTimers();
    this.room!.objectiveModel()!.wipe = structuredClone(this.snapshot.wipe);
    this.payloadRoom?.restorePayload(point.payloadDistanceM!);
    this.restoreUplink();
    this.failureMessage = undefined;
    this.state = 'playing';
    this.updateGates();
    this.resetMountPosts();
    this.persist();
  }

  step(dt: number, input: InputSnapshot): void {
    if (!this.ready || this.disposed) return;
    this.radio?.setCombat(
      this.runtime.inCombat &&
        !(this.room instanceof CiszaRoom && this.room.phase === 4),
    );
    this.syncMissionAudio();
    this.radio?.step(dt);
    this.updateHints(dt);
    if (this.state === 'respawning') {
      this.room?.stepDeath(dt);
      if (this.timed && this.room?.falling) return;
      if (this.timed)
        return this.failPayload(this.failureMessage ?? copy.objectiveFailed);
      this.deathTimer -= dt;
      if (this.deathTimer <= 0) this.respawn();
      return;
    }
    if (this.state !== 'playing') return;
    this.snapshot.elapsedS += dt;
    if (this.countdown?.step(dt)) {
      const objective = this.countdown.config.completeOnExpiry;
      if (objective) this.room!.objectiveModel()!.done(objective);
      else if (this.countdown.config.onExpiry) {
        this.snapshot.checkpointId = this.countdown.config.onExpiry.resetTo;
        delete this.snapshot.echoCharge;
        delete this.snapshot.perkCounters;
        for (const id of this.level.objectiveOrder)
          this.snapshot.objectives[id] = 'pending';
        this.snapshot.countdown = undefined;
        this.snapshot.completedEncounters = [];
        this.snapshot.bonusStates = {};
        this.snapshot.raisedAlarms = [];
        this.snapshot.heardRadio = [];
        this.snapshot.blackout = false;
        this.sections.clear();
        this.persist();
        this.failureMessage = this.countdown.config.retryFromStart;
        this.state = 'respawning';
        this.deathTimer = this.ctx.tuning.level.respawnDelayS;
        return;
      } else {
        this.failPayload(copy.bulkheads);
        return;
      }
    }
    if (
      this.room instanceof FloodMissionRoom &&
      this.level.floodFinale &&
      this.objectives()[this.level.floodFinale.objective] === 'done'
    ) {
      for (const [id, entry] of this.active) {
        entry.dispose();
        this.active.delete(id);
        this.runtime.clear(id);
      }
      const complete = this.room.floodComplete;
      this.room.stepFlood(dt);
      if (
        !complete &&
        (this.snapshot.floodElapsedS === undefined || this.room.floodComplete)
      ) {
        this.snapshot.floodElapsedS = this.room.floodElapsed;
        this.checkpoint(this.snapshot.checkpointId);
      }
    }
    if (this.escortRoom && this.level.escort) {
      const model = this.room!.objectiveModel()!;
      const download = this.definition.objectives.find(
        (o) => o.kind === 'defend' && o.withEscort,
      );
      const alarm =
        !this.options.peaceful &&
        this.level.encounters.some(
          (e) =>
            !e.reinforcementFor &&
            e.after?.kind === 'alarm' &&
            this.runtime.raisedAlarms.has(e.after.id) &&
            this.runtime.active.has(e.id),
        );
      this.escortRoom.stepEscort(
        dt,
        alarm,
        !!download &&
          model.unlocked(download) &&
          model.objectives[download.id] !== 'done',
        this.runtime.satisfied(this.level.escort.startAfter, model.objectives),
      );
    }
    if (this.room instanceof MissionRoom && !(this.room instanceof PionRoom))
      this.room.clearFallenEnemies();
    this.room!.step(dt, input);
    this.ghost?.step(this.snapshot.elapsedS);
    if (this.timed && this.state !== 'playing') return;
    if (!this.debugNoFail && this.escortRoom?.escortHealth.dead) {
      this.failureMessage = ESCORT_LOST;
      this.state = 'respawning';
      this.finishPending = false;
      this.deathTimer = this.ctx.tuning.level.respawnDelayS;
      return;
    }
    if (this.room instanceof FloodMissionRoom) {
      if (this.room.terminalHalfReached()) this.signal('terminal:half');
      if (this.room.terminalHealth?.dead) {
        this.failureMessage = TERMINAL_LOST;
        this.state = 'respawning';
        this.deathTimer = this.ctx.tuning.level.respawnDelayS;
        return;
      }
    }
    if (this.room!.objectiveModel()?.failed) {
      if (
        this.definition.objectives.some(
          (o) =>
            o.kind === 'pickup' &&
            o.wipeS &&
            o.id === this.room!.objectiveModel()?.failed,
        )
      ) {
        this.failPayload(copy.tabletWiped);
        return;
      }
      if (
        this.definition.objectives.some(
          (o) =>
            (o.kind === 'subdue' || o.kind === 'uplink') &&
            o.id === this.room!.objectiveModel()!.failed,
        )
      ) {
        this.failPayload();
        return;
      }
      this.state = 'respawning';
      this.deathTimer = this.ctx.tuning.level.respawnDelayS;
      return;
    }
    if (this.payloadRoom?.payload.status === 'destroyed') {
      this.failPayload();
      return;
    }
    if (this.state !== 'playing') return;
    const position = this.room!.playerSnapshot().position;
    for (const id of this.runtime.step(position, this.objectives())) {
      if (this.level.encounters.find((e) => e.id === id)?.liftSpawn)
        this.runtime.active.delete(id);
      else this.startEncounter(id);
    }
    for (const key of this.pendingReinforcements) {
      const encounter = this.level.encounters.find(
        (item) => item.reinforcementFor === key,
      );
      if (
        encounter &&
        this.runtime.satisfied(encounter.after, this.objectives())
      )
        this.startEncounter(encounter.id);
      else if (
        encounter?.after?.kind === 'alarm' &&
        this.objectives()[key.split(':')[0]!] !== 'done'
      )
        continue;
      this.pendingReinforcements.delete(key);
    }
    for (const [id, entry] of this.active) {
      const encounter = this.level.encounters.find((e) => e.id === id)!;
      const until = encounter.untilObjective ?? encounter.repeatUntil;
      if (until && this.objectives()[until] === 'done') {
        if (encounter.hackerTarget && this.room instanceof FloodMissionRoom)
          this.room.releaseHackers();
        if (
          encounter.bossFor === until &&
          this.room instanceof FloodMissionRoom
        )
          this.room.withdraw(entry.enemies);
        entry.dispose();
        this.active.delete(id);
        this.runtime.clear(id);
        continue;
      }
      // Dalsza piechota może wejść, nawet gdy wieżyczka pierwszej fali nadal żyje.
      if (
        encounter.repeatUntil &&
        entry.director.currentPhase === 'fighting' &&
        entry.enemies.size <
          Math.min(
            levelWaves.get(encounter.wave)!.maxAlive,
            this.ctx.tuning.level.maxAlive,
          )
      )
        entry.director.goto(entry.director.wave + 1);
      entry.director.step(dt);
      const capture = this.definition.objectives.find(
        (o) => o.kind === 'subdue' && encounter.bossFor === o.id,
      );
      if (capture?.kind === 'subdue') {
        if (this.objectives()[capture.neutralizeWith] !== 'done') continue;
        entry.director.stop();
        entry.dispose();
        this.active.delete(id);
        this.runtime.clear(id);
        this.room!.allyDependencyDone('encounter', id);
        this.signal(`encounter:${id}:done`);
        continue;
      }
      const section =
        encounter.stealth &&
        this.level.sections.find((s) =>
          insideLevelZone(encounter.zone.position, s.zone),
        );
      if (
        entry.director.currentPhase === 'done' ||
        (section &&
          this.runtime.quiet(id) &&
          !insideLevelZone(position, section.zone))
      ) {
        entry.dispose();
        this.active.delete(id);
        this.runtime.clear(id);
        const bossFor = encounter.bossFor;
        if (bossFor) {
          // Kolejność jak w pokoju bossa: ostatnie słowa, potem ukończenie celu.
          this.signal('boss:defeated');
          this.room!.objectiveModel()?.done(bossFor);
        }
        this.room!.allyDependencyDone('encounter', id);
        this.signal(`encounter:${id}:done`);
      }
    }
    for (const section of this.level.sections) {
      if (
        !this.sections.has(section.id) &&
        insideLevelZone(position, section.zone)
      ) {
        this.sections.add(section.id);
        if (
          section.radio &&
          (section.radio !== 'firstStation' ||
            (!this.countdown?.running &&
              !this.snapshot.blackout &&
              !this.snapshot.heardRadio?.includes(section.radio)))
        ) {
          this.signal(section.radio);
          if (section.radio === 'firstStation') {
            (this.snapshot.heardRadio ??= []).push(section.radio);
            this.persist();
          }
        }
        const trigger = `enterSection:${section.id}`;
        const conditional = this.definition.radio.find(
          (r) => r.trigger === trigger && r.whileCountdown,
        );
        if (
          !conditional ||
          (this.countdown?.running &&
            (!conditional.beforeObjective ||
              this.objectives()[conditional.beforeObjective] !== 'done'))
        )
          this.signal(trigger);
        else if (
          conditional &&
          !this.countdown?.running &&
          !this.snapshot.blackout
        )
          this.sections.delete(section.id);
      }
    }
    for (const zone of this.level.radioZones ?? []) {
      const trigger = 'enterZone:' + zone.id;
      if (!this.sections.has(trigger) && insideLevelZone(position, zone.zone)) {
        this.sections.add(trigger);
        this.signal(trigger);
      }
    }
    const currentIndex = this.level.checkpoints.findIndex(
      (point) => point.id === this.snapshot.checkpointId,
    );
    for (const point of this.level.checkpoints.slice(currentIndex + 1)) {
      if (
        !point.onSignal &&
        this.runtime.satisfied(point.after, this.objectives()) &&
        (!this.payloadRoom ||
          this.payloadRoom.payload.distanceM >= point.payloadDistanceM!) &&
        (point.uplinkCheckpoint
          ? (this.uplinkRoom?.uplink.progress ?? 0) >=
            point.uplinkCheckpoint.progress
          : insideLevelZone(position, point.zone))
      )
        this.checkpoint(point.id);
    }
    this.updateGates();
    if (this.finishPending) {
      const radio = this.level.waitForExitRadio
        ? this.radio?.snapshot()
        : undefined;
      // Kwestie zamykające misję grają przed podsumowaniem, ale zaległa kolejka
      // radia nie może w nieskończoność odsuwać końca misji.
      this.finishRadioWaitS += dt;
      if (
        !this.timed &&
        radio &&
        (radio.active || radio.pending.tactical || radio.pending.story) &&
        this.finishRadioWaitS <
          (this.level.exitRadioTiming
            ? this.ctx.tuning.missions[this.level.exitRadioTiming]
                .exitRadioMaxWaitS
            : this.ctx.tuning.missions.exitRadioMaxWaitS)
      )
        return;
      this.finishPending = false;
      this.finishRadioWaitS = 0;
      void this.finish();
    }
  }

  render(alpha: number, frameDt?: number, cameraOverride?: CameraPose): void {
    if (!this.ready || this.disposed) return;
    if (
      (this.level.blackoutOn || this.level.blackoutAtStart) &&
      this.room instanceof MissionRoom
    )
      this.room.updateBlackout(!!this.snapshot.blackout, frameDt ?? SIM_DT);
    this.room?.render(alpha, frameDt, cameraOverride);
    if (this.level.ambience)
      this.ctx.audio?.updateAmbience(
        this.ctx.loop.paused || this.state !== 'playing',
      );
    this.objectiveNpcs.forEach((view, index) => {
      const npc = this.level.objectiveNpcs![index]!;
      // Cywile celu reach znikają dopiero po wejściu grupy do bezpiecznego szybu.
      const evacuated =
        !this.level.chorusCore &&
        this.objectives()[npc.objective] === 'done' &&
        this.definition.objectives.some(
          (o) => o.id === npc.objective && o.kind === 'reach',
        );
      if (view instanceof HubNpcs) {
        view.root.visible = !evacuated;
        view.render(
          alpha,
          frameDt ?? SIM_DT,
          this.room!.playerSnapshot().position,
          this.radio?.snapshot().active?.speaker ?? null,
        );
        return;
      }
      const player = this.room?.playerSnapshot().position ?? npc.spawn;
      // Grupy z dalszych odcinków stoją za grodziami: bez animacji i rysowania, póki gracz daleko.
      const far =
        Math.hypot(player.x - npc.spawn.x, player.z - npc.spawn.z) >
        this.ctx.tuning.prototypes.escort.drawDistanceM;
      view.update(
        { position: npc.spawn, yaw: (npc.yawDeg * Math.PI) / 180 },
        evacuated || far
          ? 'evacuated'
          : this.escortRoom
            ? 'holding'
            : 'waiting',
        'idle',
        far ? 0 : (frameDt ?? 0),
      );
    });
    this.raceClock?.update(this.snapshot.elapsedS);
    this.ghost?.render(alpha, frameDt ?? SIM_DT);
    this.direction?.setStatus(
      this.state,
      this.saveError,
      this.definition.countdown?.retryFromStart && this.failureMessage,
    );

    const model = this.room?.objectiveModel();
    if (this.clockPanel && !this.countdown && model) {
      const wipe = model.wipe;
      const pickup = this.definition.objectives.find((o) => o.id === wipe?.id);
      this.clockPanel.hidden = !wipe || this.state !== 'playing';
      if (wipe && pickup?.kind === 'pickup' && pickup.wipeS)
        setText(
          this.clockPanel,
          format(copy.wiping, {
            seconds: Math.max(0, Math.ceil(pickup.wipeS - wipe.elapsedS)),
          }),
        );
    }
    if (this.clockPanel && this.countdown) {
      const seconds = Math.ceil(this.countdown.remainingS);
      this.clockPanel.hidden =
        !this.countdown.running || this.state !== 'playing';
      setText(
        this.clockPanel,
        this.countdown.config.label +
          ' · ' +
          String(Math.floor(seconds / 60)).padStart(2, '0') +
          ':' +
          String(seconds % 60).padStart(2, '0'),
      );
      this.clockPanel.style.opacity =
        seconds <= this.ctx.tuning.missions.countdown.blinkS &&
        this.countdown.remainingS % 1 < 0.5
          ? '.45'
          : '1';
    }
    if (model && this.chaseClock) {
      const current = Object.entries(model.remainingS)[0];
      const goalId =
        current && this.level.chorusRelay?.capture === current[0]
          ? this.level.chorusRelay.objective
          : current?.[0];
      this.chaseClock.hidden = !current;
      setText(
        this.chaseClock,
        current
          ? `${model.mission.objectives.find((o) => o.id === goalId)!.label} · ${Math.ceil(current[1])} s`
          : '',
      );
    }
    if (model)
      this.direction?.update(
        this.directionModel(model),
        this.room!.playerSnapshot(),
      );
  }

  /**
   * Cel `killBoss` nie ma pozycji w danych misji: kierunek prowadzi na arenę z poziomu,
   * a w trakcie walki znika, żeby nie zasłaniać paska bossa.
   */
  private directionModel(model: MissionObjectives): MissionObjectives {
    this.directed ??= Object.create(model, {
      position: {
        value: (objective: MissionObjective) =>
          (objective.kind === 'escortPayload' && this.payloadRoom
            ? this.payloadRoom.payload.position
            : model.position(objective)) ??
          (this.level.encounters.some(
            (item) =>
              item.bossFor === objective.id && this.runtime.active.has(item.id),
          )
            ? null
            : (this.level.objectivePositions[objective.id] ?? null)),
      },
    }) as MissionObjectives;
    return this.directed;
  }

  private failPayload(message = this.failureMessage): void {
    if (this.timed) {
      if (this.state === 'failed') return;
      this.state = 'failed';
      this.saveTimedBestiary();
      this.showTimedSummary({
        s: this.snapshot.elapsedS,
        medal: null,
        previousS: this.raceRecord?.bestS ?? null,
        history: this.raceRecord?.history ?? [],
        reward: null,
        rank: null,
        failure: message ?? speedrunText.failure,
      });
      return;
    }
    this.failureMessage = message;
    this.state = 'failed';
    this.finishPending = false;
    if (this.room) this.snapshot.squad = this.room.exportState().squad;
    this.snapshot.failed = true;
    this.snapshotBestiary();
    const save = structuredClone(this.snapshot);
    const allies = save.squad?.map(({ id, kills }) => ({
      id,
      kills: kills ?? 0,
    }));
    this.enqueue(async () => {
      if (allies?.length || save.bestiary) {
        await this.writeMission(save);
        await updateMetaManager(this.store, (meta) => {
          const paid =
            !!allies?.length &&
            meta.applyAllyOutcome(allies, 'death', save.attemptId);
          // Osobny znacznik: porażka nie zużywa `attemptId`, którym rozlicza się ukończenie.
          const counted =
            !!save.bestiary &&
            meta.applyAllyOutcome([], 'death', `${save.attemptId}:bestiary`);
          if (counted) meta.addBestiary(save.bestiary);
          return paid || counted;
        });
      }
      await this.writeMission(null);
    });
    void this.saving.then(() => {
      if (this.disposed || this.saveError) return;
      if (message && typeof document !== 'undefined') {
        const dialog = (this.failureDialog = document.createElement('dialog'));
        const back = document.createElement('button');
        back.textContent = copy.back;
        dialog.className = 'mission-debrief';
        dialog.append(message, back);
        document.body.append(dialog);
        dialog.addEventListener('close', () => this.navigate('?scene=hub'), {
          once: true,
        });
        back.onclick = () => dialog.close();
        document.exitPointerLock?.();
        dialog.showModal();
      } else this.navigate('?scene=hub');
    });
  }

  /** Nieudana próba „Na czas” nie ma innego zapisu, który zabrałby ze sobą pokonanych. */
  private saveTimedBestiary(): void {
    if (!this.bestiary || this.bestiary.empty) return;
    const tally = this.bestiary.drain();
    this.enqueue(async () => {
      try {
        await updateMetaManager(this.store, (meta) => {
          meta.addBestiary(tally);
          return true;
        });
      } catch (error) {
        this.bestiary?.restore(addTally(tally, this.bestiary.tally));
        throw error;
      }
    });
  }

  async beforeLeave(): Promise<void> {
    await this.saving;
    if (this.timed && this.state === 'failed') this.saveTimedBestiary();
    await this.saving;
  }

  private leaveTimed(url: string): void {
    void settled(
      this.beforeLeave(),
      this.ctx.tuning.run.rewardSaveTimeoutS,
    ).then(() => this.navigate(url));
  }

  private showTimedSummary(
    result: Parameters<typeof showRaceSummary>[1],
  ): void {
    if (this.disposed || typeof document === 'undefined') return;
    const splits = this.ghost?.summary();
    this.disposeSummary = showRaceSummary(
      this.definition,
      { ...result, splits },
      {
        retry: () =>
          this.leaveTimed(
            `?${new URLSearchParams({
              scene: 'mission',
              mission: this.definition.id,
              speedrun: '1',
              seed: this.snapshot.seed,
            })}`,
          ),
        back: () => this.leaveTimed('?scene=hub'),
      },
    );
  }

  private async finish(): Promise<void> {
    if (this.state === 'failed') return;
    if (this.state === 'settling' || this.state === 'summary' || this.disposed)
      return;
    this.state = 'settling';
    if (this.timed) {
      let result!: ReturnType<MetaManager['recordSpeedrun']>;
      const date = new Date().toISOString();
      try {
        await updateMetaManager(this.store, (meta) => {
          result = meta.recordSpeedrun(
            this.definition.id,
            this.snapshot.elapsedS,
            date,
          );
          meta.addBestiary(this.bestiary?.tally);
          return true;
        });
      } catch (error) {
        this.state = 'error';
        this.saveError = String(error);
        return;
      }
      await this.ghost?.finish(result);
      if (this.disposed) return;
      this.state = 'summary';
      this.saveError = null;
      this.showTimedSummary(result);
      return;
    }
    this.snapshot.bonusStates = { ...this.runtime.bonusStates };
    this.snapshot.raisedAlarms = [...this.runtime.raisedAlarms];
    this.snapshot.completed = true;
    if (this.escortRoom)
      this.snapshot.escort = this.escortRoom.escort.checkpoint();
    this.snapshot.objectives = { ...this.objectives() };
    // Osobny zapis ukończenia musi poprzedzać zapis nagród.
    this.persist();
    await this.saving;
    if (this.saveError || this.disposed) {
      this.state = 'error';
      return;
    }
    try {
      const meta = await loadMetaManagerStrict(this.store, this.ctx.bus);
      const summary: RunSummary = {
        missionId: this.definition.id,
        missionCompleted: true,
        allies: this.snapshot.squad?.map(({ id, kills }) => ({
          id,
          kills: kills ?? 0,
        })),
        outcome: 'victory',
        seed: this.snapshot.seed,
        loadoutId: this.snapshot.loadout.id,
        elapsedS: this.snapshot.elapsedS,
        kills: this.snapshot.kills,
        roomsCleared: 0,
        elitesCleared: 0,
        layerReached: 0,
        threatLevel: this.snapshot.threatLevel,
        implants: this.snapshot.implants,
        damage: { melee: 0, power: 0, gun: 0, other: 0 },
        ...(this.snapshot.bestiary && {
          achievements: {
            counters: {},
            flags: [],
            bestiary: this.snapshot.bestiary,
          },
        }),
      };
      const result = meta.applyRun(summary, this.snapshot.attemptId);
      const claimed = result.applied
        ? meta.claimMissionBonuses(
            this.definition.id,
            (this.definition.bonuses ?? [])
              .filter((b) => this.runtime.bonusStates[b.id] === 'done')
              .map((b) => ({ id: b.id, data: b.reward.data })),
          )
        : new Map<string, number>();
      const bonuses = (this.definition.bonuses ?? []).map((b) => ({
        label: b.label,
        done: this.runtime.bonusStates[b.id] === 'done',
        data: claimed.get(b.id) ?? 0,
      }));
      await saveMetaManager(this.store, meta);
      await this.writeMission(null);
      if (this.disposed) return;
      this.state = 'summary';
      if (typeof document !== 'undefined')
        this.disposeSummary = showLinearSummary(
          this.definition,
          () => this.navigate('?scene=hub'),
          bonuses,
        );
    } catch (error) {
      this.saveError = error instanceof Error ? error.message : String(error);
      this.state = 'error';
    }
  }

  private registerCommands(): void {
    const register = (
      name: string,
      help: string,
      run: (args: string[]) => string,
    ) => {
      const off = this.ctx.commands?.register(name, help, run);
      if (off) this.off.push(off);
    };
    if (this.timed && this.ctx.debug)
      register('speedrun finish', 'speedrun finish — zakończ próbę', () => {
        if (this.state !== 'playing') return 'Próba nieaktywna.';
        void this.finish();
        return 'Koniec próby.';
      });
    register('alarm', 'alarm <grupa> | alarm state', ([group]) => {
      const groups = [
        ...new Set(
          this.level.encounters.flatMap((e) =>
            e.stealth ? [e.stealth.alarmGroup ?? e.id] : [],
          ),
        ),
      ];
      if (group === 'state')
        return JSON.stringify({
          groups,
          raised: [...this.runtime.raisedAlarms],
          bonuses: Object.fromEntries(
            (this.definition.bonuses ?? []).map((b) => [
              b.id,
              this.runtime.bonusStates[b.id] ?? 'pending',
            ]),
          ),
          guards: this.room?.encounterObservers(),
        });
      if (!group || !groups.includes(group) || this.state !== 'playing')
        return 'Nieznana lub niedostępna grupa.';
      this.forceAlarm(group);
      return 'Alarm ogłoszony.';
    });
    register('hints', 'hints reset|off|on|list', ([action]) => {
      const settings = loadSettings();
      const { id, hints = [] } = this.definition;
      if (action === 'list')
        return (
          hints
            .map(
              (h) =>
                `${h.id}: ${this.hints?.seen.has(h.id) ? 'pokazana' : 'nowa'}`,
            )
            .join('\n') || 'Brak podpowiedzi.'
        );
      if (action === 'reset') {
        delete settings.seenMissionHints[id];
        if (this.hints) {
          this.hints = new MissionHints(hints);
          if (settings.missionHints) this.hints.trigger('runStart');
        }
      } else if (action === 'off' || action === 'on')
        settings.missionHints = action === 'on';
      else return 'hints reset|off|on|list';
      saveSettings(settings);
      this.updateHints(0);
      return 'OK';
    });
    if (this.ctx.debug && this.definition.kind === 'side')
      register(
        'mission nofail',
        'mission nofail on|off — alarm kontraktu i utrata eskorty',
        ([mode]) => {
          if (mode !== 'on' && mode !== 'off') return 'mission nofail on|off';
          this.debugNoFail = mode === 'on';
          return 'OK';
        },
      );
    register('mission start', 'mission start <id>', (args) => {
      const mission = missionDefinitions.get(args[0] ?? '');
      if (args.length !== 1 || !mission?.level)
        return 'Nieznana misja liniowa.';
      this.navigate(
        `?scene=mission&mission=${encodeURIComponent(mission.id)}&debug=1`,
      );
      return 'Start misji.';
    });
    if (this.chorusRoom) {
      const room = this.chorusRoom;
      register('chorus state', 'chorus state', () =>
        JSON.stringify(room.query('chorus')),
      );
      register('relay open', 'relay open', () => {
        room.debugOpen();
        return 'OK';
      });
    }
    if (this.escortRoom) {
      const room = this.escortRoom;
      register('escort state', 'escort state — stan Bajta', () =>
        JSON.stringify(room.escort.snapshot()),
      );
      register(
        'escort tp',
        'escort tp — przenieś eskortowaną osobę do Kuriera',
        () => {
          if (this.state !== 'playing') return 'Misja nieaktywna.';
          room.teleportEscort(room.feet());
          return 'OK';
        },
      );
      register('mission stage', 'mission stage <1-5>', (args) => {
        if (this.state !== 'playing' && this.state !== 'respawning')
          return 'Misja nieaktywna.';
        const stage = Number(args[0]);
        if (
          args.length !== 1 ||
          !Number.isInteger(stage) ||
          stage < 1 ||
          stage > 5
        )
          return 'Podaj etap 1–5.';
        const checkpoint =
          this.level.checkpoints[
            Math.min(stage - 1, this.level.checkpoints.length - 1)
          ]!;
        const order = this.requiredIds();
        const target =
          this.chorusRoom && stage >= 2 && stage <= 4
            ? this.level.objectivePositions[order[stage - 1]!]!
            : stage === 5 && !this.chorusRoom
              ? room.escort.definition.station
              : checkpoint.position;
        const model = room.objectiveModel()!;
        for (const id of this.level.objectiveOrder)
          model.objectives[id] =
            order.includes(id) && order.indexOf(id) < stage - 1
              ? 'done'
              : 'pending';
        for (const key of Object.keys(model.progress))
          delete model.progress[key];
        this.snapshot.objectives = { ...model.objectives };
        this.snapshot.checkpointId = checkpoint.id;
        this.snapshot.escort = undefined;
        if (this.chorusRoom) this.snapshot.chorus = undefined;
        this.snapshot.completedEncounters = [];
        this.snapshot.raisedAlarms = [];
        this.snapshot.bonusStates = {};
        this.snapshot.heardRadio = [];
        this.sections.clear();
        this.respawn();
        room.teleportPlayer(target, checkpoint.yawDeg);
        if (!this.chorusRoom || stage === 5) room.teleportEscort(target);
        if (this.chorusRoom && stage === 4) {
          const boss = this.level.encounters.find(
            (e) => e.bossFor === this.level.chorusRelay!.capture,
          )!;
          this.runtime.active.add(boss.id);
          this.startEncounter(boss.id);
          this.chorusRoom.debugOpen();
        }
        this.checkpoint(checkpoint.id);
        return 'OK';
      });
    }
    if (this.room instanceof CiszaRoom) {
      const stage = (n: number) => {
        const point = this.level.checkpoints[n - 1];
        if (!point) return 'Podaj etap 1–5.';
        const last = this.level.objectiveOrder.indexOf(point.after?.id ?? '');
        this.snapshot.objectives = Object.fromEntries(
          this.level.objectiveOrder.map((id, i) => [
            id,
            i <= last ? 'done' : 'pending',
          ]),
        );
        const defense =
          this.level.objectiveAfter?.[this.level.objectiveOrder[0]!]?.id;
        this.snapshot.completedEncounters = this.level.encounters
          .filter(
            (e) =>
              (n >= 3 && e.id === defense) ||
              (n >= 4 && e.id === this.level.chorusCore!.turrets),
          )
          .map((e) => e.id);
        this.snapshot.bonusStates = {};
        this.snapshot.checkpointId = point.id;
        this.sections.clear();
        this.respawn();
        return 'OK';
      };
      register('mission stage', 'mission stage <1-5>', ([n]) =>
        stage(Number(n)),
      );
      register('cisza phase', 'cisza phase <1-3>', ([n]) =>
        Number(n) >= 1 && Number(n) <= 3
          ? stage(Number(n) + 1)
          : 'Podaj fazę 1–3.',
      );
      register('transfer done', 'transfer done', () =>
        this.room!.objectiveModel()!.done(this.level.chorusCore!.transfer)
          ? 'OK'
          : 'Brak transferu.',
      );
    }
    if (this.room instanceof PionRoom) {
      const room = this.room;
      register('lift state', 'lift state', () =>
        JSON.stringify(room.lifts.map((c) => ({ id: c.def.id, ...c.lift }))),
      );
      register('lift speed', 'lift speed <x>', ([x]) => {
        const scale = Number(x);
        if (!Number.isFinite(scale) || scale <= 0)
          return 'Podaj dodatni mnożnik.';
        for (const c of room.lifts) c.lift!.speedScale = scale;
        return 'OK';
      });
      register('lift snap', 'lift snap', () => {
        const lift = room.lifts.find((c) => c.def.brakeSnap)?.lift;
        lift?.start();
        return lift?.snap() ? 'OK' : 'Trzeci szyb nie jedzie.';
      });
      register('mission stage', 'mission stage <1-4>', ([s]) => {
        const index = Number(s) - 1;
        if (!Number.isInteger(index) || index < 0 || index > 3)
          return 'Podaj etap 1–4.';
        const point = this.level.checkpoints[index]!;
        const last =
          point.after?.kind === 'objective'
            ? this.level.objectiveOrder.indexOf(point.after.id)
            : -1;
        this.snapshot.objectives = Object.fromEntries(
          this.level.objectiveOrder.map((id, i) => [
            id,
            i <= last ? 'done' : 'pending',
          ]),
        );
        this.snapshot.completedEncounters = [];
        this.snapshot.bonusStates = {};
        this.snapshot.checkpointId = point.id;
        this.respawn();
        return 'OK';
      });
    }
    if (this.level.floodFinale) {
      register('mission stage', 'mission stage <1-4>', (args) => {
        if (this.state !== 'playing' && this.state !== 'respawning')
          return 'Misja nieaktywna.';
        const index = Number(args[0]) - 1;
        const point = this.level.checkpoints[index];
        if (args.length !== 1 || !point) return 'Podaj etap 1–4.';
        const model = this.room!.objectiveModel()!;
        for (const key of Object.keys(model.progress))
          delete model.progress[key];
        const order = this.requiredIds();
        for (const id of this.level.objectiveOrder)
          model.objectives[id] =
            order.includes(id) && order.indexOf(id) < index
              ? 'done'
              : 'pending';
        this.snapshot.objectives = { ...model.objectives };
        this.snapshot.completedEncounters = this.level.encounters
          .slice(0, index)
          .map((e) => e.id);
        this.snapshot.bonusStates = {};
        this.snapshot.checkpointId = point.id;
        this.snapshot.countdown = undefined;
        this.snapshot.floodElapsedS = undefined;
        this.respawn();
        if (index === 3) this.signal('objective:magazyn:done');
        this.checkpoint(point.id);
        return 'OK';
      });
      register('flood now', 'flood now', () => {
        if (this.state !== 'playing' && this.state !== 'respawning')
          return 'Misja nieaktywna.';
        if (!this.countdown?.running) return 'Zastawka jest nieaktywna.';
        this.countdown.remainingS = 0;
        return 'OK';
      });
    }
    if (this.level.blackoutOn) {
      const stage = (n: number) => {
        if (this.state !== 'playing' && this.state !== 'respawning')
          return 'Misja nieaktywna.';
        if (!Number.isInteger(n) || n < 1 || n > 4) return 'Podaj etap 1–4.';
        this.resetGridStage(n - 1);
        if (n === 4) this.signal(this.level.blackoutOn!);
        return 'OK';
      };
      register('mission stage', 'mission stage <1-4>', (args) =>
        stage(Number(args[0])),
      );
      register('blackout now', 'blackout now', () => {
        if (this.state !== 'playing' && this.state !== 'respawning')
          return 'Misja nieaktywna.';
        if (this.state === 'respawning') this.respawn();
        const model = this.room!.objectiveModel()!;
        for (const o of this.definition.objectives.filter(
          (o) => o.group === this.level.blackoutOn?.split(':')[1],
        )) {
          const encounter = this.level.objectiveAfter![o.id]!.id;
          this.runtime.completed.add(encounter);
          model.done(o.id);
        }
        return 'OK';
      });
    }
    if (this.countdown) {
      register('countdown status', 'countdown status', () =>
        JSON.stringify({
          remainingS: this.countdown!.remainingS,
          running: this.countdown!.running,
        }),
      );
      register('countdown set', 'countdown set <s>', (args) => {
        const seconds = Number(args[0]);
        if (
          args.length !== 1 ||
          !Number.isFinite(seconds) ||
          seconds < 0 ||
          !this.countdown!.running
        )
          return 'Nieprawidłowy czas lub zegar zatrzymany.';
        this.countdown!.remainingS = seconds;
        return 'OK';
      });
    }
    const tablet = this.definition.objectives.find(
      (o) => o.kind === 'pickup' && o.dropAtKill,
    );
    if (tablet?.kind === 'pickup') {
      const model = this.room?.objectiveModel();
      register('tablet status', 'tablet status', () =>
        JSON.stringify(model?.wipe ?? null),
      );
      register('tablet drop', 'tablet drop', () => {
        if (!model || !this.room || this.state !== 'playing')
          return 'Misja nieaktywna.';
        if (model.objectives[tablet.id] === 'done')
          return 'Tablet już przejęty.';
        for (const id of this.level.objectiveOrder) {
          if (id === tablet.id) break;
          if (!isOptional(this.definition.objectives.find((o) => o.id === id)))
            model.done(id);
        }
        model.dropPickup(tablet.id, this.room.playerSnapshot().position);
        return 'Upuszczono tablet.';
      });
      register('tablet wipe', 'tablet wipe <s>', (args) => {
        const s = Number(args[0]);
        if (
          args.length !== 1 ||
          !model?.wipe ||
          !tablet.wipeS ||
          !Number.isFinite(s) ||
          s < 0 ||
          s > tablet.wipeS
        )
          return 'Brak aktywnego zegara lub błędny czas.';
        model.wipe.elapsedS = tablet.wipeS - s;
        return String(s);
      });
    }
    register('checkpoint', 'checkpoint <id> — teleport i zapis', (args) => {
      const point = this.level.checkpoints.find((item) => item.id === args[0]);
      if (args.length !== 1 || !point || this.state !== 'playing')
        return 'Niedostępny punkt kontrolny.';
      this.room!.teleportPlayer(point.position, point.yawDeg);
      this.checkpoint(point.id);
      return 'Punkt kontrolny zapisany.';
    });
    register('objective done', 'objective done <id>', (args) => {
      if (
        this.state !== 'playing' ||
        args.length !== 1 ||
        !this.room?.objectiveModel()?.done(args[0]!)
      )
        return 'Cel niedostępny.';
      this.updateGates();
      // Komendy działają także przy pauzie; finał nie musi czekać na klatkę symulacji.
      if (this.finishPending) {
        this.finishPending = false;
        queueMicrotask(() => void this.finish());
      }
      return 'Cel ukończony.';
    });
    register(
      'encounter clear',
      'encounter clear — ukończ aktywne spotkania',
      () => {
        if (this.state !== 'playing') return 'Misja nieaktywna.';
        for (const [id, entry] of this.active) {
          if (
            this.definition.objectives.some(
              (o) =>
                o.kind === 'subdue' &&
                this.level.encounters.find((e) => e.id === id)?.bossFor ===
                  o.id,
            )
          )
            continue;
          entry.director.stop();
          entry.dispose();
          this.room!.removeEncounterEnemies([...entry.enemies]);
          this.runtime.clear(id);
          this.room!.allyDependencyDone('encounter', id);
          this.signal(`encounter:${id}:done`);
          this.active.delete(id);
        }
        this.updateGates();
        return 'Spotkania ukończone.';
      },
    );
    if (this.room instanceof ShutdownMissionRoom) {
      const model = this.room.objectiveModel()!;
      register(
        'mission hala',
        'mission hala — wygasza skrzydła i przenosi do wejścia hali',
        () => {
          if (this.state !== 'playing') return 'Misja nieaktywna.';
          for (const o of model.mission.objectives)
            if (o.kind === 'shutdown' && model.objectives[o.id] !== 'done')
              model.done(o.id);
          const entry = this.level.checkpoints.find(
            (p) => p.id === 'przed-hala',
          );
          if (!entry) return 'Brak wejścia do hali.';
          this.room!.teleportPlayer(entry.position, entry.yawDeg);
          this.checkpoint(entry.id);
          this.updateGates();
          return 'Hala Kalibracji.';
        },
      );
      register(
        'shutdown',
        'shutdown status|done <id>|interrupt <id>',
        ([operation, id]) => {
          if (operation === 'status')
            return JSON.stringify({
              active: model.activeShutdown?.id,
              progress: model.progress,
              interruptions: model.interruptions,
            });
          if (
            !id ||
            !model.mission.objectives.some(
              (o) => o.id === id && o.kind === 'shutdown',
            )
          )
            return 'Nieznany terminal.';
          if (this.state !== 'playing') return 'Misja nieaktywna.';
          if (operation === 'done') return String(model.done(id));
          if (operation === 'interrupt')
            return String(model.interruptShutdown(id));
          return 'Nieznana komenda.';
        },
      );
    }
    if (this.uplinkRoom) {
      const u = this.uplinkRoom.uplink;
      register('uplink status', 'uplink status — stan transmisji', () =>
        JSON.stringify({
          state: u.state,
          progress: u.progress,
          nodes: u.nodes,
          maxDownAtOnce: u.maxDownAtOnce,
          graceRemainingS: u.graceRemainingS,
        }),
      );
      register('uplink down', 'uplink down <id>', (args) => {
        if (
          this.state !== 'playing' ||
          u.state !== 'running' ||
          !u.nodes.some((n) => n.id === args[0])
        )
          return 'Węzeł niedostępny.';
        u.damage(args[0]!, u.tuning.nodeHp);
        return 'Węzeł wyłączony.';
      });
      register('uplink skip', 'uplink skip <0-1>', (args) => {
        const value = Number(args[0]);
        if (
          this.state !== 'playing' ||
          u.state !== 'running' ||
          !Number.isFinite(value) ||
          value < u.progress ||
          value > 1
        )
          return 'Nieprawidłowy postęp.';
        u.graceRemainingS = 0;
        u.advance(value);
        return 'Zmieniono postęp.';
      });
    }
    if (this.payloadRoom) {
      register(
        'payload saboteurs',
        'payload saboteurs — żywi sabotażyści i ich cele',
        () => JSON.stringify(this.payloadRoom!.saboteurTargets()),
      );
      register(
        'payload ambush',
        'payload ambush — ustaw podgląd zasadzki na rogatce',
        () => {
          const room = this.payloadRoom!;
          const stop = this.level.payload!.stops.find((s) => s.id === 'laser');
          const gate = this.level.encounters.find((e) => e.id === 'rogatka');
          if (!stop || !gate || this.state !== 'playing')
            return 'Zasadzka niedostępna.';
          room.payload.restore(stop.atM);
          room.objectiveModel()?.done('barricade');
          this.updateGates();
          const at = room.payload.position;
          room.teleportPlayer({ x: at.x - 10, y: at.y, z: at.z + 9 }, -58);
          this.startEncounter(gate.id);
          return 'Rogatka — zasadzka.';
        },
      );
      register('payload status', 'payload status — stan wagonu', () =>
        JSON.stringify(this.payloadRoom!.payload.snapshot()),
      );
      register('payload skip', 'payload skip — następny postój (debug)', () => {
        this.payloadRoom!.payload.skip();
        return 'Wagon przesunięty.';
      });
      register('payload hp', 'payload hp <n> — wytrzymałość wagonu', (args) => {
        const hp = Number(args[0]);
        if (args.length !== 1 || !Number.isFinite(hp) || hp < 0)
          return 'Użycie: payload hp <n>';
        this.payloadRoom!.setPayloadHp(hp);
        return 'Wytrzymałość wagonu ustawiona.';
      });
    }
    register(
      'radio clear',
      'radio clear — czyści zaległą kolejkę radia',
      () => {
        this.radio?.clear();
        return 'Radio wyczyszczone.';
      },
    );
    register('mission radio', 'mission radio <trigger>', (args) => {
      this.signal(args.join(' '));
      return 'Radio.';
    });
    register(
      'mission retry',
      'mission retry — ponów zapis lub rozliczenie',
      () => {
        if (this.state === 'failed') this.failPayload();
        else if (this.state === 'error') void this.finish();
        else this.persist();
        return 'Ponowiono zapis.';
      },
    );
  }

  photo(): PhotoHost | null {
    if (!this.ready || this.disposed || this.state !== 'playing') return null;
    return this.room?.photo() ?? null;
  }

  query(name: string): unknown {
    if (name === 'replayChecksum')
      return hashSeed(
        JSON.stringify([
          this.room?.query('replayChecksum'),
          this.objectives(),
          this.state,
          this.ctx.rng.getState(),
        ]),
      );
    if (name === 'botView' && this.room) {
      const look = this.room.query('playerLook') as {
        yawDeg: number;
        pitchDeg: number;
      };
      const { targets, positions } = this.room.query('botTargets') as {
        targets: Vec3[];
        positions: Map<number, Vec3>;
      };
      const encounterTargets = Object.fromEntries(
        [...this.active].map(([id, e]) => [
          id,
          [...e.enemies].flatMap((i) => positions.get(i) ?? []),
        ]),
      );
      return {
        position: this.room.query('playerPos'),
        yaw: (look.yawDeg * Math.PI) / 180,
        pitch: (look.pitchDeg * Math.PI) / 180,
        hp: this.room.query('playerHp'),
        maxHp: this.room.query('playerMaxHp'),
        wind: this.level.windZones?.find((w) =>
          insideLevelZone(this.room!.playerSnapshot().position, w.zone),
        )?.dir,
        grounded: this.room.playerSnapshot().grounded,
        enemies: targets,
        encounterTargets,
        cleared: [...this.runtime.completed],
        openGates: this.runtime.openGates(this.objectives()),
        captive: this.room.query('subdue'),
        encounters: [...this.runtime.active],
        failureObjective: this.room.objectiveModel()?.failed,
        objectives: { ...this.objectives() },
        progress: { ...this.room.objectiveModel()?.progress },
        repair: this.uplinkRoom?.uplink.nodes.find((n) => n.state === 'down')
          ?.position,
        terrain: this.room.query('botTerrain'),
        kills: this.snapshot.kills,
        cooling: this.room.query('botCooling'),
        escort: this.escortRoom?.escort.snapshot(),
        payload: this.payloadRoom?.payload.snapshot(),
        pickup: this.room.objectiveModel()?.wipe,
        state: this.state,
        failure: this.failureMessage,
      };
    }
    if (name === 'cisza' && this.room instanceof CiszaRoom)
      return this.room.status();
    if (name === 'payload') return this.payloadRoom?.payload.snapshot();
    if (name === 'chorus') return this.chorusRoom?.query(name);
    if (name === 'escort') return this.escortRoom?.escort.snapshot();
    if (name === 'loading') return !this.ready && this.state !== 'summary';
    if (name === 'screen') return this.state;
    if (name === 'speedrun')
      return this.timed
        ? {
            missionId: this.definition.id,
            elapsedS: this.snapshot.elapsedS,
            state: this.state,
          }
        : null;
    if (name === 'ghost') return this.ghost?.status() ?? null;
    if (name === 'saveError') return this.saveError;
    if (name === 'savePending')
      return this.pendingWrites > 0 || this.state === 'settling';
    if (name === 'missionRadio') return this.radio?.snapshot() ?? null;
    if (name === 'mission')
      return this.snapshot
        ? structuredClone({
            id: this.definition.id,
            level: this.level.id,
            state: this.state,
            checkpointId: this.snapshot.checkpointId,
            ...((this.level.blackoutOn || this.level.blackoutAtStart) && {
              blackout: !!this.snapshot.blackout,
            }),
            objectives: this.objectives(),
            completedEncounters: [...this.runtime.completed],
            raisedAlarms: [...this.runtime.raisedAlarms],
            bonusStates: { ...this.runtime.bonusStates },
            inCombat: this.runtime.inCombat,
            activeEncounters: [...this.runtime.active],
            ...(this.escortRoom && {
              escort: this.escortRoom.escort.snapshot(),
              failureMessage: this.failureMessage,
            }),
            ...(this.room instanceof FloodMissionRoom && {
              floodElapsedS: this.room.floodElapsed,
              terminalHp: this.room.terminalHealth?.current,
            }),
            openGates: this.runtime.openGates(this.objectives()),
            elapsedS: this.snapshot.elapsedS,
            ...(this.room instanceof TabletMissionRoom
              ? {
                  wipe: this.room.objectiveModel()?.wipe,
                  failureMessage: this.failureMessage,
                }
              : {}),
            ...(this.countdown
              ? {
                  countdown: this.countdown.snapshot(),
                  failureMessage: this.failureMessage,
                }
              : {}),
            chaseRemainingS: this.room?.objectiveModel()?.remainingS ?? {},
            failedObjective: this.room?.objectiveModel()?.failed ?? null,
            saveError: this.saveError,
          })
        : null;
    return this.room?.query(name);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const off of this.off.splice(0)) off();
    for (const entry of this.active.values()) entry.dispose();
    this.active.clear();
    if (this.level?.ambience) this.ctx.audio?.setAmbience(null);
    this.bestiary?.dispose();
    this.room?.dispose();
    this.radio?.dispose();
    this.hintPanel?.dispose();
    this.direction?.dispose();
    this.chaseClock?.remove();
    this.clockPanel?.remove();
    this.raceClock?.root.remove();
    this.ghost?.dispose();
    this.failureDialog?.remove();
    for (const view of this.objectiveNpcs) view.dispose();
    this.terminal?.dispose();
    this.disposeSummary?.();
  }
}

/** Nawigacja wielopiętrowa AI z aktualnym stanem grodzi. Graf odtwarzamy tylko po zmianie przejścia. */
class EscortMissionRoom extends MissionRoom {
  escort!: MissionEscort;
  private rescuedCaptive = false;
  escortHealth!: Health;
  private escortId?: EntityId;
  private escortCollider!: Collider;
  private escortView!: EscortNpcView;
  private escortPanel?: HTMLOutputElement;
  private escortLabel?: HTMLSpanElement;
  private escortBar?: HTMLProgressElement;
  private cones?: MissionStealthView;
  private panels?: ReturnType<typeof createDisplayPanels>;
  private stationDisplay?: Mesh<BoxGeometry, MeshBasicMaterial>;
  private gatePair: LevelDefinition['gates'] = [];
  private previousEscort!: EscortSnapshot;
  private currentEscort!: EscortSnapshot;
  private ensureNavigation!: () => ArenaNavigation;
  private readonly closedGates = new Map<
    string,
    LevelDefinition['blocks'][number]
  >();

  configure(level: LevelDefinition, models: boolean) {
    this.rescuedCaptive = !!level.chorusRelay;
    const settings = this.ctx.tuning;
    this.ensureNavigation = () =>
      (this.navigation ??= new ArenaNavigation(
        {
          ...level,
          doors: [],
          // Tylko projekcja dla nawigacji; pokój misji zachowuje własne zasady spotkań.
          arena: {
            points: [],
            batchCellM: settings.level.staticCellSizeM,
            navigationCellM: settings.elevator.navCellM,
            navigationMaxRiseM: settings.enemies.stepHeight,
            navigationHeadroomM: settings.player.capsuleHeight,
            navigationClearanceM: settings.player.capsuleRadius,
          },
          blocks: [...level.blocks, ...this.closedGates.values()],
        },
        this.ctx.tuning,
      ));
    this.escort = new MissionEscort(
      level.escort!,
      {
        next: (from, to) => this.ensureNavigation().next(from, to),
        path: (from, to) => this.ensureNavigation().path(from, to),
      },
      this.ctx.tuning,
    );
    const t = this.ctx.tuning.prototypes.escort;
    this.escortId = this.entities.create(level.escort!.id, 'neutral');
    this.escortHealth = new Health(() => t.maxHealth);
    this.damage.register(this.escortId, this.escortHealth, {
      guard: ({ source }) =>
        !this.rescuedCaptive &&
        this.currentEscort?.state !== 'evacuated' &&
        source !== null &&
        this.entities.team(source) === 'enemy'
          ? 1
          : 0,
    });
    this.escortCollider = this.world.createCollider(
      this.rapier.ColliderDesc.capsule(
        (t.colliderHeightM - 2 * t.colliderRadiusM) / 2,
        t.colliderRadiusM,
      ).setCollisionGroups(
        interactionGroups(
          CollisionGroup.Player,
          CollisionGroup.EnemyProjectile,
        ),
      ),
    );
    this.hurtboxes.add(this.escortId, this.escortCollider);
    this.entities.bindCollider(this.escortId, this.escortCollider.handle);
    this.escortView = new EscortNpcView(
      this.ctx.tuning,
      t.colliderHeightM,
      t.colliderRadiusM,
      level.escort!.id === 'bajt' ? 'bajt' : undefined,
    );
    this.root.add(this.escortView.root);
    if (models) void this.escortView.load();
    if (level.displayPanels && !level.blackoutAtStart) {
      this.panels = createDisplayPanels(level.displayPanels);
      this.root.add(this.panels.root);
    }
    const screen = level.escort?.stationScreen;
    if (screen) {
      this.stationDisplay = new Mesh(
        new BoxGeometry(0.006, 0.45, 0.87),
        new MeshBasicMaterial({ color: 0x91adfa }),
      );
      this.stationDisplay.position.copy(screen.position);
      this.stationDisplay.rotation.y = screen.yaw;
      this.stationDisplay.visible = false;
      this.root.add(this.stationDisplay);
    }
    this.gatePair = level.gates
      .filter((g) => g.closedDuring)
      .sort((a, b) => a.block.position.x - b.block.position.x);
    this.cones = new MissionStealthView(
      level.encounters,
      settings.render.stealthCone,
    );
    this.root.add(this.cones.root);
    if (typeof document !== 'undefined') {
      this.escortPanel = document.createElement('output');
      this.escortPanel.dataset.escortHealth = '';
      this.escortLabel = document.createElement('span');
      this.escortBar = document.createElement('progress');
      this.escortBar.max = t.maxHealth;
      this.escortBar.setAttribute(
        'aria-label',
        format(copy.escortHealth, { label: this.escort.definition.label }),
      );
      this.escortPanel.append(this.escortLabel, this.escortBar);
      document
        .querySelector('.mission-goals > strong')
        ?.after(this.escortPanel);
    }
  }
  override setLevelGate(
    id: string,
    block: LevelDefinition['blocks'][number],
    open: boolean,
  ) {
    super.setLevelGate(id, block, open);
    if (open === !this.closedGates.has(id)) return;
    if (open) this.closedGates.delete(id);
    else {
      this.closedGates.set(id, block);
      const [west, east] = this.gatePair;
      const exits = this.escort?.definition.gateExits;
      if (west && east && exits && this.gatePair.some((g) => g.id === id)) {
        const p = this.escort.snapshot().position;
        const side = west.block;
        if (
          p.x >= side.position.x - side.size.x / 2 &&
          p.x <= east.block.position.x + east.block.size.x / 2 &&
          Math.abs(p.z - side.position.z) <= side.size.z / 2 &&
          Math.abs(p.y - side.position.y) <= side.size.y / 2 + 0.01
        ) {
          this.teleportEscort(
            exits[
              this.feet().x < (side.position.x + east.block.position.x) / 2
                ? 0
                : 1
            ],
          );
        }
      }
    }
    this.navigation?.dispose();
    this.navigation = undefined;
  }
  feet(): Vec3 {
    const s = this.player.getState();
    return { ...s.position, y: s.position.y - s.height / 2 };
  }
  restoreEscort(saved: MissionSave['escort']) {
    this.escort.restore(saved);
    this.escortHealth.set(this.escort.snapshot().hp);
    this.syncEscort(true);
  }
  teleportEscort(p: Vec3) {
    this.escort.teleport(p);
    this.syncEscort(true);
  }
  evacuateEscort() {
    this.escort.evacuate();
    this.syncEscort(true);
  }
  stepEscort(dt: number, alarm: boolean, download: boolean, started: boolean) {
    this.escort.setHp(this.escortHealth.current);

    this.escort.step(
      dt,
      this.feet(),
      alarm,
      download,
      started,
      this.player.getState().yaw,
    );
    this.syncEscort();
  }
  canEscort(o: MissionObjective) {
    return (
      !this.escortHealth.dead &&
      (o.kind === 'defend'
        ? this.escort.atStation()
        : this.escort.nearPlayer(this.feet()))
    );
  }
  private syncEscort(reset = false) {
    const s = this.escort.snapshot();
    this.previousEscort = reset ? s : this.currentEscort;
    this.currentEscort = s;
    this.escortCollider.setTranslation({
      ...s.position,
      y: s.position.y + this.ctx.tuning.prototypes.escort.colliderHeightM / 2,
    });
    this.escortCollider.setEnabled(
      (!this.rescuedCaptive || s.state !== 'waiting') &&
        s.state !== 'dead' &&
        s.state !== 'evacuated',
    );
  }
  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    if (
      player &&
      !this.rescuedCaptive &&
      this.escortId !== undefined &&
      !this.escortHealth.dead &&
      this.currentEscort &&
      this.currentEscort.state !== 'evacuated'
    ) {
      const target = this.escortCollider.translation();
      const distance = (p: Vec3) =>
        Math.hypot(
          p.x - enemy.position.x,
          p.y - enemy.position.y,
          p.z - enemy.position.z,
        );
      if (distance(target) < distance(player.position))
        return { id: this.escortId, position: target };
    }
    return super.enemyTarget(enemy, player);
  }
  override step(dt: number, input: InputSnapshot) {
    this.ensureNavigation();
    super.step(dt, input);
    if (this.stationDisplay) {
      const model = this.objectiveModel();
      this.stationDisplay.visible =
        !!model &&
        ((model.progress.pobieranie ?? 0) > 0 ||
          model.objectives.pobieranie === 'done');
    }
    this.escort.setHp(this.escortHealth.current);
    // Perception wyznacza trasę patrolu; zwykły latający drone porusza się sam dopiero w walce.
    this.manager.forEach((e) => {
      const p = e.perception;
      const goal = e.moveGoal;
      if (
        !goal ||
        !p ||
        !('visibleCone' in p.spawn && p.spawn.visibleCone) ||
        p.state === 'alerted' ||
        e.definition.id !== 'drone' ||
        e.removed ||
        e.current.state !== 'idle' ||
        e.current.controlled
      )
        return;
      const body = e.grabTarget?.().body;
      if (!body) return;
      const pos = e.current.position;
      const dx = goal.x - pos.x,
        dz = goal.z - pos.z;
      const length = Math.hypot(dx, dz);
      const speed = this.damage.stats(e.id)?.get('moveSpeed') ?? 0;
      if (!length || !speed) return;
      const ratio = Math.min(1, (dt * speed) / length);
      const delta = { x: dx * ratio, y: 0, z: dz * ratio };
      const hit = this.world.castShape(
        pos,
        { x: 0, y: 0, z: 0, w: 1 },
        delta,
        body.collider(0).shape,
        0,
        1,
        false,
        this.rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
        undefined,
        body,
      );
      if (hit) return;
      const point = { x: pos.x + delta.x, y: pos.y, z: pos.z + delta.z };
      body.setTranslation(point, true);
      body.setNextKinematicTranslation(point);
      e.current.position = point;
      e.current.yaw = Math.atan2(dx, dz);
    });
  }
  override render(
    alpha: number,
    frameDt = SIM_DT,
    cameraOverride?: CameraPose,
  ) {
    if (this.currentEscort) {
      const s = this.escort.snapshot();
      this.escortView.update(
        lerpPose(this.previousEscort, this.currentEscort, alpha),
        s.state,
        s.motion,
        frameDt,
      );
      if (this.rescuedCaptive && s.state === 'waiting')
        this.escortView.root.visible = false;
      if (this.escortPanel && this.rescuedCaptive)
        this.escortPanel.hidden = s.state === 'waiting';
      if (this.escortLabel && this.escortBar) {
        setText(
          this.escortLabel,
          s.state === 'dead'
            ? ESCORT_LOST
            : `${this.escort.definition.label}: ${Math.ceil((100 * s.hp) / s.maxHp)}%`,
        );
        this.escortBar.value = s.hp;
      }
      this.cones?.beginFrame();
      this.manager.forEach((e) => this.cones?.show(e, alpha));
    }
    super.render(alpha, frameDt, cameraOverride);
  }
  override dispose() {
    this.panels?.dispose();
    this.stationDisplay?.geometry.dispose();
    this.stationDisplay?.material.dispose();
    this.cones?.dispose();
    this.escortView?.dispose();
    this.escortPanel?.remove();
    if (this.escortId !== undefined) {
      this.hurtboxes.removeEntity(this.escortId);
      this.damage.unregister(this.escortId);
      this.entities.destroy(this.escortId);
    }
    super.dispose();
  }
}

class CiszaRoom extends MissionRoom {
  private readonly officeMaterials: ReturnType<typeof createUrbanMaterial>[] =
    [];
  override batchStatic(ctx: GameContext) {
    const finishes = new Map([
      [
        getMaterial('off_carpet_tile'),
        createUrbanMaterial('off_carpet_tile', '#40383c'),
      ],
      [
        getMaterial('mall_acoustic_ceiling'),
        createUrbanMaterial('mall_acoustic_ceiling', '#47413f'),
      ],
    ]);
    this.officeMaterials.push(...finishes.values());
    for (const group of ['static-blocks', 'room-ceilings'])
      this.root.getObjectByName(group)?.traverse((mesh) => {
        if (mesh instanceof Mesh)
          mesh.material = finishes.get(mesh.material) ?? mesh.material;
      });
    const white = getMaterial('neon_white');
    this.root.getObjectByName('static-decor')?.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const panel = (m: import('three').Material) =>
        m.name === 'mat_neon_amber' ? white : m;
      o.material = Array.isArray(o.material)
        ? o.material.map(panel)
        : panel(o.material);
    });
    super.batchStatic(ctx);
  }
  private config!: NonNullable<LevelDefinition['chorusCore']>;
  private clock = new Chorus();
  private readonly synced = new Set<EntityId>();
  private readonly hackers = new Set<EntityId>();
  private readonly turrets: EntityId[] = [];
  private readonly targets: EntityId[] = [];
  private readonly rain = new MastRainView();
  private stopPower?: () => void;
  private stopPort?: () => void;
  private core!: Health;
  private port!: Health;
  private body!: Collider;
  private consolePosition!: Vec3;
  private view?: ChorusCoreView;
  private seconds = 0;
  private shutdownS = 0;
  private holding = false;
  private restoredPort = false;
  private served = false;
  private showScreens = false;
  private suppressed = false;
  private flashes = true;
  private office = false;
  private blocked = false;
  private restartS = 0;
  private panel?: MissionCoreHud;
  status() {
    return {
      phase: this.phase,
      shield: this.phase < 3,
      coreId: this.targets[0],
      hp: this.core.current,
      portId: this.targets[1],
      portHp: this.port.current,
      turrets: [...this.turrets],
      hackers: [...this.hackers],
      beat: this.clock.active,
    };
  }
  get phase() {
    const states = this.objectiveModel()!.objectives;
    if (states[this.config.destroy] === 'done') return 4;
    if (states[this.config.transfer] === 'done') return 3;
    const connect = this.objectiveModel()!.mission.objectives.find(
      (o) => o.id === this.config.connect,
    )!;
    return this.objectiveModel()!.unlocked(connect) ? 2 : 1;
  }
  configure(level: LevelDefinition, onReset: () => void) {
    this.config = level.chorusCore!;
    this.flashes = loadSettings().flashes;
    const t = this.ctx.tuning.missions.cisza;
    this.consolePosition = {
      ...level.objectivePositions[this.config.connect]!,
      y: t.consoleHeightM,
    };
    this.core = new Health(() => t.coreHp);
    this.port = new Health(() => t.portHp);
    for (const core of [true, false]) {
      const id = this.entities.create(
        core ? 'chorusCore' : 'terminal',
        'neutral',
      );
      this.targets.push(id);
      this.damage.register(id, core ? this.core : this.port, {
        guard: ({ source }) =>
          core
            ? Number(source === this.playerId && this.phase === 3)
            : Number(
                source !== null && this.hackers.has(source) && this.phase === 2,
              ),
      });
      const p = core ? this.config.position : this.consolePosition;
      const collider = this.world.createCollider(
        this.rapier.ColliderDesc.ball(core ? t.coreRadiusM : t.portRadiusM)
          .setSensor(true)
          .setTranslation(p.x, p.y, p.z)
          .setCollisionGroups(
            core
              ? interactionGroups(
                  CollisionGroup.Enemy,
                  CollisionGroup.Player |
                    CollisionGroup.PlayerProjectile |
                    CollisionGroup.World,
                )
              : interactionGroups(CollisionGroup.Player, CollisionGroup.Enemy),
          ),
      );
      this.entities.bindCollider(id, collider.handle);
      this.hurtboxes.add(id, collider);
      if (core) this.body = collider;
    }
    this.root.add(this.rain.root);
    this.stopPort = this.ctx.bus.on('damage_dealt', (event) => {
      if (event.target === this.targets[1] && event.killed) onReset();
    });
    const powers = (this.query('resolvedLoadout') as ResolvedLoadout).powers;
    this.stopPower = this.ctx.bus.on('power_used', ({ power, user }) => {
      if (user !== this.playerId || this.phase !== 3) return;
      const def = powers.find((p) => p.id === power);
      if (def?.kind !== 'cone' && def?.kind !== 'chain') return;
      const p = this.player.getState(),
        t = this.ctx.tuning.player;
      const origin = {
        ...p.position,
        y: p.position.y + p.height / 2 - t.capsuleHeight + t.eyeHeight,
      };
      const cos = Math.cos(p.pitch),
        forward = {
          x: -Math.sin(p.yaw) * cos,
          y: Math.sin(p.pitch),
          z: -Math.cos(p.yaw) * cos,
        };
      const range = def.kind === 'cone' ? def.range : def.rangeM;
      const angle = def.kind === 'cone' ? def.coneAngleDeg : def.coneDeg;
      const point = this.body.translation();
      const dir = directionInCone(
        point,
        origin,
        forward,
        range,
        Math.cos((angle * Math.PI) / 360),
      );
      if (dir) {
        const distance = Math.hypot(
          point.x - origin.x,
          point.y - origin.y,
          point.z - origin.z,
        );
        const obstruction = this.world.castRay(
          new this.rapier.Ray(origin, dir),
          distance,
          true,
          undefined,
          interactionGroups(CollisionGroup.Player, CollisionGroup.World),
        );
        if (!obstruction)
          this.damage.deal(this.targets[0]!, {
            source: user,
            amount: def.damage,
            tags: def.tags,
            point,
            dir,
          });
      }
    });
    this.view = new ChorusCoreView(
      this.root,
      this.config.position,
      level.terminalMessage,
      this.config.monitor,
    );
    const model = this.objectiveModel()!;
    model.defendInterrupted = (id) =>
      id === this.config.transfer && (this.blocked || this.port.dead);
    model.interactHeld = (id) => id !== this.config.connect || this.holding;
    if (typeof document !== 'undefined') {
      this.panel = new MissionCoreHud(t.coreHp);
      (
        document.querySelector('.mission-goals') ??
        document.querySelector('#app')
      )?.append(this.panel.root);
    }
    this.restore();
  }
  restore() {
    this.clock = new Chorus();
    if (this.phase >= 3) this.clock.off();
    this.synced.clear();
    this.hackers.clear();
    this.turrets.length = 0;
    this.suppressed = false;
    this.restoredPort = this.phase === 2;
    this.restartS = 0;
    this.shutdownS = 0;
    this.blocked = false;
    this.core.reset();
    this.port.reset();
    const model = this.objectiveModel()!;
    for (const id of [this.config.connect, this.config.transfer])
      if (model.objectives[id] !== 'done') {
        delete model.progress[id];
        delete model.progress[id + ':connection'];
        delete model.paused[id];
      }
  }
  syncSuppression(enteringOffice = false) {
    const model = this.objectiveModel()!;
    const suppress = model.mission.objectives.some(
      (o) =>
        o.suppressPowers &&
        model.objectives[o.id] !== 'done' &&
        model.unlocked(o) &&
        (o.id !== this.config.connect || !this.restoredPort),
    );
    if ((suppress && !this.suppressed) || enteringOffice)
      this['powers'].interrupt();
    this.suppressed = suppress;
  }
  join(id: EntityId, enemy: string, e: LevelDefinition['encounters'][number]) {
    if (e.id === this.config.turrets) this.turrets.push(id);
    if (e.hackerTarget === this.config.transfer && enemy === 'hacker')
      this.hackers.add(id);
    if (e.chorus?.members?.includes(enemy)) this.synced.add(id);
  }
  canAttack(id: EntityId, lead: number) {
    return (
      !this.clock.active || !this.synced.has(id) || this.clock.inWindow(lead)
    );
  }
  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    if (
      this.config &&
      enemy.id !== null &&
      this.hackers.has(enemy.id) &&
      this.phase === 2 &&
      !this.port.dead
    )
      return { id: this.targets[1]!, position: this.consolePosition };
    return super.enemyTarget(enemy, player);
  }
  override step(dt: number, input: InputSnapshot) {
    const model = this.objectiveModel()!,
      t = this.ctx.tuning.missions.cisza,
      phase = this.phase;
    const pos = this.playerSnapshot().position;
    this.holding = input.held.has('power2');
    this.seconds += dt;
    const office = insideLevelZone(pos, this.config.office);
    const wasInOffice = this.office;
    this.office = office;
    if (office !== wasInOffice)
      this.ctx.commands?.execute(office ? 'music off' : 'music auto');
    const close =
      Math.hypot(
        pos.x - this.consolePosition.x,
        pos.z - this.consolePosition.z,
      ) <= t.portRangeM &&
      Math.abs(pos.y - this.consolePosition.y) < t.portRangeM;
    if (close) this.restoredPort = false;
    const station = this.config.service;
    const atStation =
      !this.served &&
      Math.hypot(pos.x - station.x, pos.z - station.z) < t.portRangeM;
    if (atStation && this.holding) {
      const hp = this.damage.health(this.playerId)!;
      if (hp.current < hp.max) {
        this.served = true;
        hp.heal(t.serviceHeal);
        this.ctx.bus.emit('health_changed', {
          id: this.playerId,
          current: hp.current,
          max: hp.max,
        });
      }
    }
    this.blocked = false;
    this.manager.forEach((e) => {
      if (
        !e.removed &&
        e.current.state !== 'dead' &&
        this.hackers.has(e.id) &&
        Math.hypot(
          e.current.position.x - this.consolePosition.x,
          e.current.position.z - this.consolePosition.z,
        ) < t.hackerRadiusM
      )
        this.blocked = true;
    });
    if (this.port.dead) {
      this.restartS = this.holding && close ? this.restartS + dt : 0;
      const connect = model.mission.objectives.find(
        (o) => o.id === this.config.connect,
      )!;
      if (connect.kind === 'interact' && this.restartS >= connect.holdS) {
        this.port.reset();
        this.restartS = 0;
      }
    }
    if (phase >= 3 && this.clock.active) {
      this.clock.off();
      this.ctx.bus.emit('chorus:off', {});
    }
    const beat = this.clock.step(dt);
    if (beat.pulse)
      this.ctx.bus.emit('chorus:pulse', { ids: [...this.synced] });
    if (beat.warning)
      this.ctx.bus.emit('chorus:warning', { ids: [...this.synced] });
    if (phase >= 3 && this.turrets.length) {
      for (let i = this.turrets.length - 1; i >= 0; i--) {
        const hp = this.damage.health(this.turrets[i]!);
        if (!hp || hp.dead) this.turrets.splice(i, 1);
      }
      this.shutdownS += dt;
      if (this.turrets.length && this.shutdownS + 1e-9 >= t.turretIntervalS) {
        this.shutdownS -= t.turretIntervalS;
        const id = this.turrets.shift()!;
        this.manager.forEach((e) => {
          if (e.id === id && !e.removed) e.dispose();
        });
      }
    }
    const height = phase === 3 ? t.openHeightM : this.config.position.y;
    if (this.body.isEnabled() !== (phase !== 4))
      this.body.setEnabled(phase !== 4);
    this.body.setTranslation({ ...this.config.position, y: height });
    this.syncSuppression(office && !wasInOffice);
    let filtered = atStation ? withoutAction(input, 'power2') : input;
    if (this.suppressed || office)
      filtered = POWER_ACTIONS.reduce<InputSnapshot>(withoutAction, filtered);
    if (office)
      filtered = withoutAction(
        withoutAction(withoutAction(filtered, 'attack'), 'bladeThrow'),
        'block',
      );
    super.step(dt, filtered);
    if (this.core.dead && phase === 3 && model.done(this.config.destroy)) {
      this.manager.forEach((e) => {
        if (!e.removed) e.dispose();
      });
      this.ctx.bus.emit('wave_cleared', { wave: 1 });
    }
    this.showScreens ||= pos.x >= this.config.screensFromX;
  }
  override render(
    alpha: number,
    frameDt = SIM_DT,
    cameraOverride?: CameraPose,
  ) {
    if (!this.config) {
      super.render(alpha, frameDt, cameraOverride);
      return;
    }
    const pos = this.playerSnapshot().position,
      phase = this.phase,
      height = this.body.translation().y;
    this.rain.root.visible = pos.x < this.config.rainUntilX;
    if (this.rain.root.visible)
      this.rain.update(pos, this.seconds, true, false);
    this.view?.update(
      this.phase,
      this.seconds,
      this.clock.phase,
      height,
      this.showScreens,
      this.flashes,
    );
    if (this.panel) {
      this.panel.update(
        phase,
        this.core.current,
        this.port.dead,
        this.suppressed,
        Math.abs(pos.x - this.config.position.x) <= this.config.panelRangeM,
      );
      document
        .querySelector('.hud__power-list')
        ?.toggleAttribute('data-suppressed', this.suppressed);
      const crosshair = document.querySelector<HTMLElement>('.hud__crosshair');
      if (crosshair) crosshair.style.visibility = this.office ? 'hidden' : '';
    }
    super.render(alpha, frameDt, cameraOverride);
  }
  override dispose() {
    if (this.office) this.ctx.commands?.execute('music auto');
    for (const material of this.officeMaterials) material.dispose();
    this.stopPort?.();
    this.stopPower?.();
    this.rain.dispose();
    this.panel?.root.remove();
    this.view?.dispose();
    for (const id of this.targets) {
      this.hurtboxes.removeEntity(id);
      this.damage.unregister(id);
      this.entities.destroy(id);
    }
    super.dispose();
  }
}

class ChorusMissionRoom extends EscortMissionRoom {
  private config!: NonNullable<LevelDefinition['chorusRelay']>;
  private clock = new Chorus();
  // Wartość rozróżnia zsynchronizowanych żołnierzy od wsparcia tej samej fali.
  private readonly members = new Map<EntityId, boolean>();
  private readonly attackers = new Set<EntityId>();
  private readonly volley = new Set<EntityId>();
  private beatZones: LevelDefinition['encounters'][number]['zone'][] = [];
  private readonly civilianIds: EntityId[] = [];
  private relayId!: EntityId;
  private core!: Health;
  private tymon?: Enemy;
  private threshold = 0;
  private forced = false;
  private warned = false;
  parries = 0;
  private signal!: (trigger: string) => void;
  private chorusView?: ChorusView;

  configureChorus(level: LevelDefinition, signal: (trigger: string) => void) {
    this.config = level.chorusRelay!;
    this.beatZones = level.encounters
      .filter((e) => e.chorus)
      .map((e) => e.zone);
    this.signal = signal;
    const { position, capture } = this.config;
    const model = this.objectiveModel()!;
    const goal = model.mission.objectives.find((o) => o.id === capture);
    if (goal?.kind !== 'subdue') throw Error('Brak celu pojmania przekaźnika.');
    this.threshold = goal.hpFraction;
    model.retryCapture = (id) => {
      if (id !== capture) return false;
      const hp = this.tymon && this.damage.health(this.tymon.id);
      hp?.set(hp.max * this.ctx.tuning.missions.chorus.reviveHpFraction);
      if (this.tymon instanceof Assaulter) this.tymon.resetCombat();
      this.forced = false;
      return true;
    };
    this.relayId = this.entities.create('chorusRelay', 'neutral');
    this.core = new Health(() => this.ctx.tuning.missions.chorus.relayHp);
    this.damage.register(this.relayId, this.core, {
      guard: ({ source }) =>
        source === this.playerId && this.openS > 0 ? 1 : 0,
    });
    const groups = interactionGroups(
      CollisionGroup.Enemy,
      CollisionGroup.Player |
        CollisionGroup.PlayerProjectile |
        CollisionGroup.World,
    );
    const relay = this.world.createCollider(
      this.rapier.ColliderDesc.cuboid(0.6, 0.45, 0.45)
        .setSensor(true)
        .setTranslation(position.x, position.y, position.z)
        .setCollisionGroups(groups),
    );
    this.hurtboxes.add(this.relayId, relay);
    this.entities.bindCollider(this.relayId, relay.handle);
    const { bodyHeightM, radiusM } = this.ctx.tuning.civilians;
    for (const { position: p } of level.civilians ?? []) {
      const id = this.entities.create('civilian:accord', 'neutral');
      this.civilianIds.push(id);
      const collider = this.world.createCollider(
        this.rapier.ColliderDesc.capsule(bodyHeightM / 2 - radiusM, radiusM)
          .setTranslation(p.x, p.y + bodyHeightM / 2, p.z)
          .setCollisionGroups(groups),
      );
      this.entities.bindCollider(id, collider.handle);
      this.hurtboxes.add(id, collider);
      this.damage.register(id, new Health(() => 1), {
        guard: ({ source }) => {
          if (source === this.playerId && !this.warned) {
            this.warned = true;
            signal('chorus:civilian');
          }
          return 0;
        },
      });
    }
    this.chorusView = new ChorusView(level, this.root);
  }

  restoreChorus(saved: MissionSave['chorus']) {
    this.clock = new Chorus({}, saved?.clock);
    this.parries = saved?.parries ?? 0;
    this.warned = saved?.warned ?? false;
    this.core.reset();
    const model = this.objectiveModel()!;
    if (model.objectives[this.config.objective] === 'done') {
      this.clock.off();
      this.core.set(0);
    } else {
      model.objectives[this.config.capture] = 'pending';
      delete model.remainingS[this.config.capture];
    }
    this.tymon = undefined;
    this.forced = false;
    this.members.clear();
    this.attackers.clear();
    this.volley.clear();
  }
  checkpointChorus() {
    return {
      clock: this.clock.snapshot(),
      parries: this.parries,
      warned: this.warned,
    };
  }
  setBeat(
    config: NonNullable<LevelDefinition['encounters'][number]['chorus']>,
    bonus: boolean,
  ) {
    const defaults = this.ctx.tuning.missions.chorus;
    const period =
      (bonus ? config.periodSIfBonus : undefined) ??
      config.periodS ??
      defaults.periodS;
    this.clock = new Chorus(
      {},
      {
        active: this.clock.active,
        elapsedS: this.clock.phase * period,
        periodS: period,
        windowS: config.windowS ?? defaults.windowS,
      },
    );
  }
  join(id: EntityId, synchronized = true) {
    this.members.set(id, synchronized);
  }
  canAttack(id: EntityId, leadS = 0) {
    return (
      !this.clock.active || !this.members.get(id) || this.clock.inWindow(leadS)
    );
  }
  recordAttack(id: EntityId) {
    if (this.members.get(id) && this.clock.inWindow()) this.attackers.add(id);
  }
  recordProjectile(id: EntityId, owner: EntityId) {
    if (this.clock.active && this.attackers.has(owner)) this.volley.add(id);
  }
  countParry(id: EntityId | null, projectile: EntityId | null = null) {
    if (projectile !== null && !this.volley.delete(projectile)) return false;
    if (id === null || !this.clock.active || !this.attackers.has(id))
      return false;
    this.parries++;
    return true;
  }
  bindTymon(id: EntityId) {
    this.manager.forEach((enemy) => {
      if (enemy.id !== id) return;
      this.tymon = enemy;
      if (enemy instanceof Assaulter)
        enemy.definition = { ...enemy.definition, attackTags: ['#melee'] };
      const hp = this.damage.health(id)!;
      protectCaptive(enemy, hp, this.threshold);
      if (this.forced) hp.set(hp.max * this.threshold);
    });
  }
  get openS() {
    const model = this.objectiveModel()!;
    return this.clock.active && model.objectives[this.config.capture] === 'done'
      ? (model.remainingS[this.config.capture] ??
          this.ctx.tuning.missions.chorus.relayWindowS)
      : 0;
  }
  permitsObjective(id: string) {
    if (id === this.config.objective) return this.core.dead;
    if (id !== this.config.capture || this.forced) return true;
    const hp = this.tymon && this.damage.health(this.tymon.id);
    return !!hp && hp.current <= hp.max * this.threshold + 1e-9;
  }
  debugOpen() {
    if (!this.clock.active) return;
    this.forced = true;
    if (this.openS > 0)
      this.objectiveModel()!.remainingS[this.config.capture] =
        this.ctx.tuning.missions.chorus.relayWindowS;
    if (this.tymon) {
      const hp = this.damage.health(this.tymon.id)!;
      hp.set(hp.max * this.threshold);
    }
    this.capture();
  }
  private capture() {
    const model = this.objectiveModel()!;
    if (model.done(this.config.capture)) {
      if (this.tymon instanceof Assaulter) this.tymon.resetCombat();
      model.remainingS[this.config.capture] =
        this.ctx.tuning.missions.chorus.relayWindowS;
      this.signal('chorus:stun');
    }
  }
  override step(dt: number, input: InputSnapshot) {
    const { pulse, warning } = this.clock.step(dt);
    if (pulse || warning) {
      const ids: EntityId[] = [];
      let livingMember = false;
      this.manager.forEach((enemy) => {
        if (
          !this.members.has(enemy.id) ||
          enemy.removed ||
          enemy.current.state === 'dead'
        )
          return;
        livingMember = true;
        if (this.members.get(enemy.id)) ids.push(enemy.id);
      });
      if (pulse) {
        this.attackers.clear();
        this.volley.clear();
      }
      const audible =
        livingMember ||
        this.beatZones.some((zone) =>
          insideLevelZone(this.playerSnapshot().position, zone),
        );
      if (warning && audible) this.ctx.bus.emit('chorus:warning', { ids });
      if (pulse && audible) {
        this.ctx.bus.emit('chorus:pulse', { ids });
        this.ctx.audio?.play('telegraph');
      }
    }
    super.step(dt, input);
    if (!this.clock.active) return;
    const model = this.objectiveModel()!;
    if (this.permitsObjective(this.config.capture)) this.capture();
    if (!this.core.dead) return;
    if (
      model.objectives[this.config.objective] !== 'done' &&
      !model.done(this.config.objective)
    )
      return;
    this.clock.off();
    if (this.tymon) {
      const p = this.tymon.current.position;
      this.teleportEscort(
        p.y < this.ctx.tuning.level.killPlaneY
          ? this.escort.definition.start
          : {
              ...p,
              y: p.y - (this.tymon.definition.body?.controllerOffset ?? 0),
            },
      );
      this.tymon.dispose();
    }
    this.signal('chorus:off');
    this.ctx.bus.emit('chorus:off', {});
  }
  override render(
    alpha: number,
    frameDt = SIM_DT,
    cameraOverride?: CameraPose,
  ) {
    if (this.chorusView) {
      const enemies: Vec3[] = [];
      this.manager.forEach((e) => {
        if (this.members.get(e.id) && !e.removed && e.current.state !== 'dead')
          enemies.push(e.current.position);
      });
      const goals = this.objectiveModel()!.objectives;
      this.chorusView.update(
        this.clock.phase,
        this.clock.active,
        enemies,
        loadSettings().flashes,
        this.config.amplifiers.map((id) => goals[id] === 'done'),
        this.openS > 0,
        frameDt,
        this.ctx.camera,
      );
    }
    super.render(alpha, frameDt, cameraOverride);
    this.chorusView?.cullCovered(
      cameraOverride?.position ??
        this.ctx.camera?.position ??
        this.playerSnapshot().position,
    );
  }
  override query(name: string): unknown {
    if (name === 'chorus')
      return {
        ...this.checkpointChorus(),
        ...this.clock.snapshot(),
        phase: this.clock.phase,
        openS: this.openS,
        position: this.config.position,
        relayHp: this.core.current,
        relayId: this.relayId,
        civilianIds: [...this.civilianIds],
        tymonId: this.tymon?.id,
      };
    return super.query(name);
  }
  override dispose() {
    this.chorusView?.dispose();
    for (const id of this.relayId === undefined
      ? this.civilianIds
      : [...this.civilianIds, this.relayId]) {
      this.hurtboxes.removeEntity(id);
      this.damage.unregister(id);
      this.entities.destroy(id);
    }
    super.dispose();
  }
}

class TabletMissionRoom extends MissionRoom {
  private carrier?: { enemy: Enemy; objective: string };
  trackBoss(id: EntityId, objective: string) {
    this.manager.forEach((enemy) => {
      if (enemy.id === id && enemy.definition.kind === 'boss')
        this.carrier = { enemy, objective };
    });
  }
  dropFrom(id: EntityId) {
    const carrier = this.carrier;
    if (!carrier || carrier.enemy.id !== id) return;
    const model = this.objectiveModel()!;
    const pickup = model.mission.objectives.find(
      (o) =>
        o.kind === 'pickup' &&
        o.dropAtKill &&
        o.spawnAfter === carrier.objective,
    );
    if (pickup && model.done(carrier.objective))
      model.dropPickup(pickup.id, carrier.enemy.current.position);
    this.carrier = undefined;
  }
}

function protectCaptive(enemy: Enemy, health: Health, hpFraction: number) {
  const apply = health.apply.bind(health);
  const step = enemy.step.bind(enemy);
  const subdued = () => health.current <= health.max * hpFraction;
  // Limit po modyfikatorach; oryginalny BossHealth nadal pilnuje progów faz.
  health.apply = (info) =>
    apply({
      amount: Math.min(
        info.amount,
        Math.max(0, health.current - health.max * hpFraction),
      ),
    });
  enemy.step = (dt) => {
    if (!subdued() || health.dead) {
      step(dt);
      return;
    }
    Object.assign(enemy.previous, structuredClone(enemy.current));
    enemy.current.state = 'stunned';
    enemy.current.knockdown = {
      x: Math.sin(enemy.current.yaw),
      z: Math.cos(enemy.current.yaw),
    };
    enemy.current.attack = undefined;
    enemy.current.field = undefined;
    enemy.current.speed = 0;
    enemy.current.stateTimeS += dt;
  };
}

/** Adapter pojmania: zmiany dotyczą wyłącznie instancji celu w tej misji. */
class SubdueMissionRoom extends MissionRoom {
  private captive?: {
    enemy: Enemy;
    health: Health;
    objective: Extract<MissionObjective, { kind: 'subdue' }>;
  };
  private captureOff?: () => void;

  canCompleteCapture(objective: MissionObjective): boolean {
    if (objective.kind !== 'subdue') return true;
    return (
      this.captive?.objective.id === objective.id &&
      !this.captive.health.dead &&
      this.captive.health.current <=
        this.captive.health.max * objective.hpFraction
    );
  }

  bindCapture(id: EntityId, objectiveId: string): void {
    const model = this.objectiveModel()!;
    const objective = model.mission.objectives.find(
      (o) => o.id === objectiveId,
    );
    if (objective?.kind !== 'subdue') return;
    let target: Enemy | undefined;
    this.manager.forEach((enemy) => {
      if (enemy.id === id) target = enemy;
    });
    if (!target || target.definition.kind !== 'boss')
      throw new Error('Subdue wymaga bossa.');
    const enemy = target;
    const health = this.damage.health(id)!;
    this.captive = { enemy, health, objective };
    protectCaptive(enemy, health, objective.hpFraction);
    this.captureOff?.();
    this.captureOff = this.ctx.bus.on('enemy_killed', (event) => {
      if (event.id === id) model.failed = objective.id;
    });
    this.ctx.bus.emit('boss_spawned', {
      id,
      name: objective.targetName,
      maxHealth: health.max,
      phaseThresholds: enemy.definition
        .boss!.phases.slice(1)
        .map((p) => p.hpThreshold),
    });
  }

  override step(dt: number, input: InputSnapshot): void {
    const captive = this.captive;
    const model = this.objectiveModel()!;
    if (captive && !captive.enemy.removed) {
      const { enemy, health, objective } = captive;
      if (health.dead) model.failed = objective.id;
      else if (
        this.canCompleteCapture(objective) &&
        model.objectives[objective.id] !== 'done'
      ) {
        const interaction = model.mission.objectives.find(
          (o) => o.id === objective.neutralizeWith,
        )!;
        if (interaction.kind === 'interact')
          interaction.position = {
            ...enemy.current.position,
            y:
              enemy.current.position.y -
              enemy.definition.body!.controllerOffset,
          };
        model.done(objective.id);
      }
    }
    super.step(dt, input);
  }

  override resetLevelCombat(
    position: Vec3,
    yawDeg: number,
    echoCharge = 0,
  ): void {
    this.captureOff?.();
    this.captive = undefined;
    const model = this.objectiveModel();
    for (const objective of model?.mission.objectives ?? [])
      if (
        objective.kind === 'subdue' &&
        model!.objectives[objective.neutralizeWith] !== 'done'
      ) {
        model!.objectives[objective.id] = 'pending';
        model!.progress[objective.id] = 0;
        model!.progress[objective.neutralizeWith] = 0;
      }
    super.resetLevelCombat(position, yawDeg, echoCharge);
  }

  override query(name: string): unknown {
    if (name === 'subdue') {
      const c = this.captive;
      return c
        ? {
            id: c.enemy.id,
            hp: c.health.current,
            maxHp: c.health.max,
            subdued: this.canCompleteCapture(c.objective),
            position: { ...c.enemy.current.position },
            captured:
              this.objectiveModel()!.objectives[c.objective.neutralizeWith] ===
              'done',
          }
        : null;
    }
    return super.query(name);
  }

  override dispose(): void {
    this.captureOff?.();
    super.dispose();
  }
}

class ShutdownMissionRoom extends MissionRoom {
  private readonly roles = new Map<
    EntityId,
    { until: number; objective: string }
  >();
  private clock = 0;
  private receiver!: EntityId;
  private readonly consoleRows = new Map<
    string,
    { bar: HTMLProgressElement; label: Element; row: HTMLElement }
  >();
  private lind?: Boss;
  private fx?: BossArenaFx;
  private sparks?: HitSparks;
  private sparkView?: HitSparksRenderer;
  private anchors: Vec3[] = [];
  private offAggro?: () => void;

  configure(level: LevelDefinition) {
    this.anchors = level.debrisAnchors ?? [];
    this.receiver = this.entities.create('shutdownConsole', 'neutral');
    const model = this.objectiveModel()!;
    if (typeof document !== 'undefined')
      for (const bar of document.querySelectorAll<HTMLProgressElement>(
        '.mission-goals progress',
      )) {
        const objective = model.mission.objectives.find(
          (o) =>
            o.kind === 'shutdown' && o.label === bar.getAttribute('aria-label'),
        );
        const label = bar.previousElementSibling,
          row = bar.parentElement;
        if (!objective || !label || !row) continue;
        bar.hidden = true;
        this.consoleRows.set(objective.id, { bar, label, row });
      }
    model.shutdownEnemies = () => {
      const targets: ShutdownHostile[] = [];
      this.manager.forEach((e) => {
        if (!e.removed && e.current.state !== 'dead')
          targets.push({
            id: e.id,
            position: e.current.position,
            stats: this.damage.stats(e.id),
          });
      });
      return targets;
    };
    this.sparks = new HitSparks(new EventBus(), {
      playerId: this.playerId,
      tuning: this.ctx.tuning,
    });
    this.sparkView = new HitSparksRenderer(
      this.sparks,
      this.ctx.tuning.vfx.maxHitSparks,
    );
    this.root.add(this.sparkView.root);
    model.shutdownTuning = this.ctx.tuning.missions.shutdown;
    model.shutdownSpark = ({ position }) =>
      this.sparks!.burst(
        { ...position, y: position.y + 1 },
        null,
        HIT_SPARK_RED,
      );
    this.fx = new BossArenaFx(this.ctx.bus, {
      enemy: (id) => (this.lind?.id === id ? this.lind : undefined),
      floorY: 0,
      tuning: this.ctx.tuning,
      burstSparks: (p, n, c) => this.sparks!.burst(p, null, c, n),
    });
    this.root.add(this.fx.root);
    this.offAggro = this.ctx.bus.on('damage_dealt', ({ source, target }) => {
      const role = this.roles.get(target);
      if (role && source === this.playerId)
        role.until = this.clock + this.ctx.tuning.missions.saboteurAggroS;
    });
  }
  override resetLevelCombat(position: Vec3, yawDeg: number, echoCharge = 0) {
    this.roles.clear();
    this.lind = undefined;
    super.resetLevelCombat(position, yawDeg, echoCharge);
  }
  attachApparatus(id: EntityId) {
    this.manager.forEach((enemy) => {
      if (enemy.id === id && enemy instanceof Boss && enemy.lindArena) {
        this.lind = enemy;
        enemy.lindArena.debrisAnchors = this.anchors;
      }
    });
  }
  markSaboteur(id: EntityId, objective: string) {
    this.roles.set(id, { until: 0, objective });
  }
  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    const role = enemy.id === null ? undefined : this.roles.get(enemy.id);
    const o = this.objectiveModel()?.activeShutdown;
    if (role && o && role.objective === o.id) {
      const focus = saboteurFocus(
        role,
        this.clock,
        enemy.position,
        player?.position,
        { position: o.position, finished: false } as RailPayload,
        this.ctx.tuning.missions,
      );
      if (focus === 'wagon') return { id: this.receiver, position: o.position };
      if (focus === 'gracz') return player;
    }
    return super.enemyTarget(enemy, player);
  }
  override step(dt: number, input: InputSnapshot) {
    const model = this.objectiveModel()!;
    const p = this.player.getState().position;
    const near =
      !model.activeShutdown &&
      model.mission.objectives.some(
        (o) =>
          o.kind === 'shutdown' &&
          model.objectives[o.id] !== 'done' &&
          model.unlocked(o) &&
          Math.hypot(o.position.x - p.x, o.position.z - p.z) <=
            this.ctx.tuning.mission.zoneRadiusM &&
          Math.abs(o.position.y - p.y) <= this.ctx.tuning.mission.zoneRadiusM,
      );
    model.shutdownHeld = near && input.held.has('power2');
    this.clock += dt;
    super.step(
      dt,
      this.lind?.holdingTarget !== undefined
        ? { ...input, held: new Set(), pressed: new Set() }
        : near
          ? withoutAction(input, 'power2')
          : input,
    );
    const active = model.activeShutdown;
    for (const [id, { bar, label, row }] of this.consoleRows) {
      bar.hidden = active?.id !== id;
      if (active?.id === id) {
        row.dataset.shutdown = '';
        setText(
          label,
          format(copy.stabilizing, {
            label: active.label,
            percent: Math.floor(100 * bar.value),
          }),
        );
      } else delete row.dataset.shutdown;
    }
  }
  override render(
    alpha: number,
    frameDt = SIM_DT,
    cameraOverride?: CameraPose,
  ) {
    super.render(alpha, frameDt, cameraOverride);
    this.fx?.render(alpha, frameDt);
    this.sparkView?.render(frameDt);
  }
  override dispose() {
    this.offAggro?.();
    if (this.receiver !== undefined) this.entities.destroy(this.receiver);
    this.consoleRows.clear();
    this.fx?.dispose();
    this.sparkView?.dispose();
    this.sparks?.dispose();
    super.dispose();
  }
}

class UplinkMissionRoom extends MissionRoom {
  uplink!: Uplink;
  private receivers = new Map<
    string,
    { id: EntityId; health: Health; collider: Collider; view: UplinkView }
  >();
  private saboteurs = new Map<EntityId, { until: number }>();
  private clockS = 0;
  private offHit?: () => void;
  private uplinkHud?: PrototypeHud;
  private enteredArena?: () => boolean;

  initUplink(
    o: UplinkObjective,
    enteredArena: () => boolean,
    signal: (trigger: string) => void,
    reinforce: (key: string) => void,
  ) {
    const t = this.ctx.tuning.missions.uplink;
    this.enteredArena = enteredArena;
    this.uplink = new Uplink(o, t, {
      signal,
      reinforce: (_wave, key) => reinforce(key),
    });
    for (const node of o.nodes) {
      const id = this.entities.create('uplinkNode', 'neutral');
      const health = new Health(() => t.nodeHp);
      this.damage.register(id, health, {
        guard: (info) =>
          this.uplink.state === 'running' &&
          info.source !== null &&
          this.entities.team(info.source) === 'enemy'
            ? info.tags.includes('#hack')
              ? 1
              : t.enemyDamageScale
            : 0,
      });
      const p = node.position;
      const collider = this.world.createCollider(
        this.rapier.ColliderDesc.cuboid(0.68, 0.9, 0.45)
          .setTranslation(p.x, p.y + 0.9, p.z)
          .setCollisionGroups(
            interactionGroups(
              CollisionGroup.Player,
              CollisionGroup.EnemyProjectile | CollisionGroup.Enemy,
            ),
          ),
      );
      this.hurtboxes.add(id, collider);
      this.entities.bindCollider(id, collider.handle);
      const view = new UplinkView(p, node.label.charAt(0), o.position);
      this.root.add(view.root);
      this.receivers.set(node.id, { id, health, collider, view });
    }
    this.offHit = this.ctx.bus.on(
      'damage_dealt',
      ({ source, target, amount }) => {
        if (source === this.playerId && amount > 0) {
          const role = this.saboteurs.get(target);
          if (role)
            role.until = this.clockS + this.ctx.tuning.missions.saboteurAggroS;
        }
        for (const [key, r] of this.receivers)
          if (r.id === target) this.uplink.damage(key, amount);
      },
    );
  }
  restore(progress: number, maxDown: number) {
    this.saboteurs.clear();
    this.uplink.restore(progress, maxDown);
    this.syncNodes();
  }
  markSaboteur(id: EntityId) {
    this.saboteurs.set(id, { until: 0 });
  }
  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    const role = enemy.id === null ? undefined : this.saboteurs.get(enemy.id);
    if (role && this.uplink?.state === 'running') {
      const distance = (p: Vec3) =>
        Math.hypot(enemy.position.x - p.x, enemy.position.z - p.z);
      const node = this.uplink.nodes
        .filter((n) => n.state === 'up')
        .sort((a, b) => distance(a.position) - distance(b.position))[0];
      if (node) {
        // saboteurFocus odczytuje tylko pozycję i znacznik końca celu.
        const target = {
          position: node.position,
          finished: false,
        } satisfies Pick<RailPayload, 'position' | 'finished'>;
        const tuning = this.ctx.tuning.missions;
        const focus = saboteurFocus(
          role,
          this.clockS,
          enemy.position,
          player?.position,
          target as RailPayload,
          { ...tuning, saboteurRangeM: tuning.uplink.saboteurRangeM },
        );
        if (focus === 'wagon') {
          const r = this.receivers.get(node.id)!;
          return { id: r.id, position: r.collider.translation() };
        }
        if (focus === 'gracz') return player;
      }
    }
    return super.enemyTarget(enemy, player);
  }
  private syncNodes() {
    for (const node of this.uplink.nodes) {
      const r = this.receivers.get(node.id)!;
      r.health.set(node.hp);
      r.view.update(node.hp / this.uplink.tuning.nodeHp);
      r.collider.setEnabled(node.state === 'up');
    }
  }
  override step(dt: number, input: InputSnapshot) {
    const u = this.uplink;
    if (!u) {
      super.step(dt, input);
      return;
    }
    const o = u.objective,
      model = this.objectiveModel()!;
    const p = this.player.getState().position;
    const radius = this.ctx.tuning.mission.zoneRadiusM;
    const nearConsole =
      Math.hypot(p.x - o.position.x, p.y - o.position.y, p.z - o.position.z) <=
      radius;
    const interaction =
      (nearConsole && (u.state === 'idle' || u.state === 'starting')) ||
      !!u.nearRepair(p);
    const withoutPower = (actions: InputSnapshot['held']) =>
      new Set([...actions].filter((a) => a !== 'power2'));
    super.step(
      dt,
      interaction
        ? {
            ...input,
            held: withoutPower(input.held),
            pressed: withoutPower(input.pressed),
            released: withoutPower(input.released),
          }
        : input,
    );
    if (dt <= 0) return;
    this.clockS += dt;
    if (model.unlocked(o) && model.objectives[o.id] !== 'done') {
      u.step(
        dt,
        this.player.getState().position,
        input.held.has('power2'),
        !!o.bufferObjective && model.objectives[o.bufferObjective] === 'done',
        radius,
      );
      model.progress[o.id] = u.progress;
      if (u.state === 'failed') model.failed = o.id;
    }
    this.syncNodes();
    if (
      u.state === 'done' ||
      (!this.enteredArena?.() && u.state !== 'running')
    ) {
      this.uplinkHud?.dispose();
      this.uplinkHud = undefined;
      return;
    }
    if (typeof document !== 'undefined')
      this.uplinkHud ??= new PrototypeHud(
        document.querySelector<HTMLElement>('.mission-hud') ?? document.body,
      );
    const active = u.nodes.filter((n) => n.state === 'up').length;
    this.uplinkHud?.update({
      title: copy.transmitter,
      detail: u.nodes
        .map((n) => n.label[0] + (n.state === 'up' ? ' ✓' : ' ✗'))
        .join('   '),
      status: u.nearRepair(p)
        ? copy.repair
        : nearConsole && (u.state === 'idle' || u.state === 'starting')
          ? copy.transmit
          : '',
      hp: { label: copy.nodes, current: active, max: u.nodes.length },
      bar: {
        label: format(copy.transfer, { n: Math.floor(u.progress * 100) }),
        value: u.progress,
      },
      outcome: null,
    });
  }
  override dispose() {
    this.offHit?.();
    this.uplinkHud?.dispose();
    for (const r of this.receivers.values()) {
      r.view.dispose();
      this.hurtboxes.removeEntity(r.id);
      this.damage.unregister(r.id);
      this.entities.destroy(r.id);
    }
    super.dispose();
  }
}

class PayloadMissionRoom extends MissionRoom {
  private readonly saboteurs = new Map<
    EntityId,
    { until: number; target: string }
  >();
  private clockS = 0;
  private hitFlashUntil = 0;
  private flash?: Mesh<BoxGeometry, MeshBasicMaterial>;
  private offDamage?: () => void;
  private attacked = false;

  markSaboteur(id: EntityId): void {
    this.saboteurs.set(id, { until: 0, target: 'drużyna' });
  }

  saboteurTargets() {
    const list: {
      id: EntityId;
      target: string;
      kind: string;
      state: string;
      position: Vec3;
    }[] = [];
    this.manager.forEach((e) => {
      const role = this.saboteurs.get(e.id);
      if (role && !e.removed && e.current.state !== 'dead')
        list.push({
          id: e.id,
          target: role.target,
          kind: e.definition.kind,
          state: e.current.state,
          position: e.current.position,
        });
    });
    return list;
  }

  protected override enemyTarget(
    enemy: { id: EntityId | null; position: Vec3 },
    player: ReturnType<EnemyDependencies['getTarget']>,
  ) {
    const role = enemy.id === null ? undefined : this.saboteurs.get(enemy.id);
    if (!role) return super.enemyTarget(enemy, player);
    const focus = saboteurFocus(
      role,
      this.clockS,
      enemy.position,
      player?.position,
      this.payload,
      this.ctx.tuning.missions,
    );
    if (focus === 'gracz' && player) {
      role.target = 'gracz';
      return player;
    }
    if (focus === 'wagon' && !this.payloadHealth.dead) {
      role.target = 'wagon';
      const center = this.payloadCollider.translation();
      const position =
        this.payloadCollider.projectPoint(
          { ...enemy.position, y: center.y },
          true,
        )?.point ?? center;
      return { id: this.payloadId, position };
    }
    const fallback = super.enemyTarget(enemy, player);
    role.target = !fallback
      ? 'brak'
      : fallback.id === player?.id
        ? 'gracz'
        : 'sojusznik';
    return fallback;
  }
  payload!: RailPayload;
  private payloadDefinition!: NonNullable<LevelDefinition['payload']>;
  private payloadHealth!: Health;
  private payloadCollider!: Collider;
  private payloadId!: EntityId;
  private payloadView?: PayloadView;
  private payloadHud?: PrototypeHud;
  private previousPayload!: ReturnType<RailPayload['snapshot']>;

  initPayload(
    level: LevelDefinition,
    distance: number,
    loadModels: boolean,
    onAttacked: () => void,
  ): void {
    this.payloadDefinition = level.payload!;
    const t = this.ctx.tuning.prototypes.payload;
    this.payload = new RailPayload(
      this.payloadDefinition.route,
      this.payloadDefinition.stops.map((stop) => ({
        ...stop,
        holdS: 0,
        wave: '',
        clearRequired: false,
      })),
      t,
      {
        reinforce: () => {},
        canDepart: (id) =>
          this.objectiveModel()!.objectives[
            this.payloadDefinition.stops.find((stop) => stop.id === id)!
              .unlockAfter
          ] === 'done',
      },
    );
    this.payloadHealth = new Health(() => t.maxHealth);
    this.payloadId = this.entities.create('payloadWagon', 'neutral');
    this.damage.register(this.payloadId, this.payloadHealth, {
      guard: (info) =>
        info.source === null || this.entities.team(info.source) === 'enemy'
          ? this.ctx.tuning.missions.payloadEnemyDamageScale
          : 0,
    });
    this.payloadCollider = this.world.createCollider(
      this.rapier.ColliderDesc.cuboid(
        t.bodyHalfLengthM,
        t.bodyHalfHeightM,
        t.bodyHalfWidthM,
      ).setCollisionGroups(
        interactionGroups(
          CollisionGroup.Player,
          CollisionGroup.EnemyProjectile | CollisionGroup.Enemy,
        ),
      ),
    );
    this.hurtboxes.add(this.payloadId, this.payloadCollider);
    this.entities.bindCollider(this.payloadId, this.payloadCollider.handle);
    this.payloadView = new PayloadView(t);
    this.flash = new Mesh(
      new BoxGeometry(
        2 * t.bodyHalfLengthM,
        2 * t.bodyHalfHeightM,
        2 * t.bodyHalfWidthM,
      ),
      new MeshBasicMaterial({
        color: 0xff601c,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    );
    this.flash.visible = false;
    this.flash.position.y = t.bodyHalfHeightM;
    this.payloadView.root.add(this.flash);
    this.offDamage = this.ctx.bus.on(
      'damage_dealt',
      ({ source, target, amount }) => {
        if (amount <= 0) return;
        const role = this.saboteurs.get(target);
        if (role && source === this.playerId)
          role.until = this.clockS + this.ctx.tuning.missions.saboteurAggroS;
        if (target !== this.payloadId) return;
        this.hitFlashUntil =
          this.clockS + this.ctx.tuning.missions.payloadHitFlashS;
        if (!this.attacked && source !== null && this.saboteurs.has(source)) {
          this.attacked = true;
          onAttacked();
        }
      },
    );
    this.root.add(this.payloadView.root);
    if (loadModels) void this.payloadView.load();
    if (typeof document !== 'undefined')
      this.payloadHud = new PrototypeHud(
        document.querySelector<HTMLElement>('.mission-hud') ?? document.body,
      );
    this.restorePayload(distance);
  }

  restorePayload(distance: number): void {
    this.saboteurs.clear();
    this.hitFlashUntil = 0;
    if (
      this.objectiveModel()!.objectives[this.payloadDefinition.objective] ===
      'done'
    )
      distance = this.payload.lengthM;
    this.payload.restore(distance);
    this.payloadHealth.reset();
    this.previousPayload = this.payload.snapshot();
    this.syncPayload();
  }

  setPayloadHp(hp: number): void {
    this.payloadHealth.set(hp);
    this.payload.setHp(this.payloadHealth.current);
  }

  override step(dt: number, input: InputSnapshot): void {
    super.step(dt, input);
    if (!this.payload || !(dt > 0)) return;
    this.clockS += dt;
    this.previousPayload = this.payload.snapshot();
    this.payload.setHp(this.payloadHealth.current);
    const hostiles: Vec3[] = [];
    this.manager.forEach((enemy) => {
      if (!enemy.removed && enemy.current.state !== 'dead')
        hostiles.push(enemy.current.position);
    });
    this.payload.step(dt, {
      player: this.player.getState().position,
      hostiles,
    });
    this.syncPayload();
    if (this.payload.status === 'arrived')
      this.objectiveModel()!.done(this.payloadDefinition.objective);
  }

  private syncPayload(): void {
    const pose = this.payload.snapshot();
    const yaw = pose.yaw - Math.PI / 2;
    this.payloadCollider.setTranslation({
      ...pose.position,
      y: pose.position.y + this.ctx.tuning.prototypes.payload.bodyHalfHeightM,
    });
    this.payloadCollider.setRotation({
      x: 0,
      y: Math.sin(yaw / 2),
      z: 0,
      w: Math.cos(yaw / 2),
    });
    this.payloadCollider.setEnabled(!this.payload.finished);
    const text = prototypeText.payload;
    this.payloadHud?.update({
      title: text.title,
      status: text[pose.status],
      hp: { label: text.hp, current: pose.hp, max: pose.maxHp },
      bar: { label: text.progress, value: pose.progress },
      detail: pose.stopName ?? '',
      outcome: pose.status === 'destroyed' ? 'failure' : null,
    });
  }

  override render(
    alpha: number,
    frameDt?: number,
    cameraOverride?: CameraPose,
  ): void {
    super.render(alpha, frameDt, cameraOverride);
    if (this.payload)
      this.payloadView?.update(
        lerpPose(this.previousPayload, this.payload.snapshot(), alpha),
        this.payload.status === 'waitingPlayer',
      );
    if (this.flash)
      this.flash.visible =
        this.clockS < this.hitFlashUntil && loadSettings().flashes;
  }

  override dispose(): void {
    this.payloadView?.dispose();
    this.offDamage?.();
    this.flash?.geometry.dispose();
    this.flash?.material.dispose();
    this.payloadHud?.dispose();
    if (this.payloadId !== undefined) {
      this.hurtboxes.removeEntity(this.payloadId);
      this.damage.unregister(this.payloadId);
      this.entities.destroy(this.payloadId);
    }
    super.dispose();
  }
}
