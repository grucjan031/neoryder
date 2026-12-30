import type { PerspectiveCamera, Scene as ThreeScene } from 'three';
import type { GhostRun, GhostSavePort } from '../core/ghostSave';
import type { Vec3 } from '../core/math';
import { loadSettings } from '../core/save';
import type { Tuning } from '../core/tuning';
import type { PlayerState } from '../player/playerController';
import { GhostView } from '../render/ghostView';
import type { CommandRegistry } from '../ui/debugCommands';
import type { SpeedrunClock } from '../ui/hudSpeedrun';
import type { RaceSplit } from '../ui/speedrunSummary';
import { ArenaNavigation } from '../world/arenaNavigation';
import {
  fakeGhost,
  ghostMapHash,
  GhostRecorder,
  ghostTrack,
  type GhostTrack,
} from '../world/ghost';
import type { LevelDefinition } from '../world/levelSchema';

export interface MissionGhostHost {
  missionId: string;
  level: LevelDefinition;
  objectives: readonly { id: string; label: string }[];
  /** Stany celów bieżącej próby. */
  states(): Readonly<Record<string, string>>;
  player(): Readonly<PlayerState>;
  tuning: Tuning;
  store?: GhostSavePort;
  three: ThreeScene;
  camera?: PerspectiveCamera;
  loadModels: boolean;
  commands?: CommandRegistry;
  debug: boolean;
  clock?: SpeedrunClock;
}

/** Duch trybu „Na czas”: nagranie bieżącej próby, odtwarzanie najlepszej i międzyczasy. */
export class MissionGhost {
  private readonly recorder: GhostRecorder;
  private readonly map: number;
  private best: GhostRun | null = null;
  /** Czas zapisanego ducha; `null` = brak, `undefined` = odczyt się nie udał. */
  private savedMs?: number | null;
  private track?: GhostTrack;
  private view?: GhostView;
  /** Przesunięcie osi ducha względem czasu misji; niezerowe tylko dla `ghost fake`. */
  private offsetS = 0;
  private previousS = 0;
  private timeS = 0;
  private off?: () => void;
  private disposed = false;

  constructor(private readonly host: MissionGhostHost) {
    this.recorder = new GhostRecorder(host.tuning.ghost);
    this.map = ghostMapHash(host.level);
  }

  async load(): Promise<void> {
    let best: GhostRun | null = null;
    try {
      best = (await this.host.store?.load(this.host.missionId)) ?? null;
      this.savedMs = best?.ms ?? null;
    } catch (error) {
      console.warn('Nie można wczytać ducha najlepszej próby.', error);
    }
    if (this.disposed) return;
    this.record(0);
    if (best) this.use(best);
    if (this.host.debug)
      this.off = this.host.commands?.register(
        'ghost fake',
        'ghost fake [przewaga s] — duch z trasy misji',
        ([lead]) => {
          const seconds = Number(lead ?? this.host.tuning.ghost.fakeLeadS);
          if (!Number.isFinite(seconds)) return 'ghost fake [przewaga s]';
          this.offsetS = this.timeS - seconds;
          this.use(this.fake());
          return 'Duch z trasy misji.';
        },
      );
  }

  /** Po zmianie mapy sylwetka znika, a międzyczasy nadal służą do porównania. */
  private use(run: GhostRun): void {
    this.best = run;
    this.track = run.map === this.map ? ghostTrack(run) : undefined;
    if (!this.track) return this.view?.hide();
    if (this.view || !this.host.loadModels) return;
    this.view = new GhostView(this.host.tuning.ghost);
    this.host.three.add(this.view.root);
    void this.view.load();
  }

  private record(timeS: number): void {
    this.recorder.step(
      timeS,
      this.host.player(),
      this.host.tuning.player.controllerOffset,
    );
  }

  step(timeS: number): void {
    this.previousS = this.timeS;
    this.timeS = timeS;
    this.record(timeS);
    this.splits();
  }

  private splits(): void {
    const states = this.host.states();
    for (const id of this.host.level.objectiveOrder) {
      if (states[id] !== 'done' || this.recorder.has(id)) continue;
      this.recorder.split(id, this.timeS);
      const delta = this.delta(id, this.timeS);
      if (delta !== null) this.host.clock?.split(delta, this.timeS);
    }
  }

  private delta(id: string, timeS: number): number | null {
    const split = this.best?.splits.find((s) => s.id === id);
    return split ? timeS - (split.ms / 1000 + this.offsetS) : null;
  }

  render(alpha: number, frameDt: number): void {
    if (!this.view || !this.track) return;
    if (!loadSettings().speedrunGhost) return this.view.hide();
    const timeS = this.previousS + (this.timeS - this.previousS) * alpha;
    this.view.update(
      this.track,
      timeS - this.offsetS,
      frameDt,
      this.host.camera?.position,
    );
  }

  /** Międzyczasy tej próby z różnicą do najlepszej sprzed startu. */
  summary(): RaceSplit[] {
    return this.recorder.times.map(({ id, ms }) => ({
      label: this.host.objectives.find((o) => o.id === id)?.label ?? id,
      s: ms / 1000,
      deltaS: this.delta(id, ms / 1000),
    }));
  }

  /**
   * Koniec ukończonej próby: duch zapisuje się z nowym rekordem czasu, a bez niego wtedy, gdy
   * misja nie ma jeszcze ducha albo zapisany był wolniejszy (rekord sprzed nagrywania).
   */
  async finish(result: { s: number; previousS: number | null }): Promise<void> {
    this.timeS = result.s;
    this.splits();
    const record = result.previousS === null || result.s < result.previousS;
    const { savedMs } = this;
    const faster =
      savedMs !== undefined &&
      (savedMs === null || Math.round(result.s * 1000) < savedMs);
    if (!record && !faster) return;
    try {
      await this.host.store?.save(
        this.recorder.run(this.host.missionId, this.map, result.s),
      );
    } catch (error) {
      console.warn('Nie można zapisać ducha najlepszej próby.', error);
    }
  }

  private fake(): GhostRun {
    const { level, tuning } = this.host;
    const navigation = new ArenaNavigation(
      {
        ...level,
        doors: [],
        ...(!level.arena && {
          blocks: level.blocks.map((b) =>
            !b.walkable &&
            !b.rotation &&
            Math.abs(b.position.y + b.size.y / 2 - level.playerSpawn.y) <
              tuning.player.capsuleRadius
              ? { ...b, walkable: true }
              : b,
          ),
          arena: {
            points: [],
            batchCellM: tuning.level.staticCellSizeM,
            navigationCellM: tuning.elevator.navCellM,
            navigationMaxRiseM: tuning.enemies.stepHeight,
            navigationHeadroomM: tuning.player.capsuleHeight,
            navigationClearanceM: tuning.player.capsuleRadius,
          },
        }),
      },
      tuning,
    );
    const feet = this.host.player();
    const start: Vec3 = {
      x: feet.position.x,
      y: feet.position.y - feet.height / 2 - tuning.player.controllerOffset,
      z: feet.position.z,
    };
    let from = start;
    const legs = level.objectiveOrder.map((id) => {
      const to = level.objectivePositions[id]!;
      const points = navigation.path(from, to);
      from = to;
      return points.length ? { id, points } : { id, points: [to], jump: true };
    });
    navigation.dispose();
    return fakeGhost({
      missionId: this.host.missionId,
      map: this.map,
      speedMps: tuning.ghost.fakeSpeedMps,
      legs,
      start,
      limits: tuning.ghost,
    });
  }

  /** Stan do testów w przeglądarce. */
  status() {
    return {
      samples: this.recorder.samples,
      best: this.best && { ms: this.best.ms, splits: this.best.splits.length },
      track: !!this.track,
      visible: !!this.view?.root.visible,
      at: this.view?.root.visible ? this.view.at : null,
    };
  }

  dispose(): void {
    this.disposed = true;
    this.off?.();
    this.view?.dispose();
  }
}
