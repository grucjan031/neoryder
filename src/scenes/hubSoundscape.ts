import { BoxGeometry, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';
import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import { loadAmbience } from '../audio/ambienceSchema';
import type { AmbienceSource } from '../audio/ambienceSchema';
import ambienceData from '../data/hub/ambience.json';
import { hubAmbienceSources } from '../world/hubAmbience';
import type { HubLayout } from '../world/hubSchema';
import { HubTrain } from '../world/hubTrain';
import { TrainDust } from '../vfx/trainDust';

/** Podpięcie audio i kosmetyki bez zależności od NPC i modułu renderującego. */
export class HubSoundscape {
  private readonly sources: AmbienceSource[];
  private readonly train: HubTrain;
  private readonly dust: TrainDust;
  private readonly mesh: InstancedMesh;
  private readonly transform = new Object3D();
  private readonly off?: () => void;
  private readonly extraOffset: number;
  private readonly portalIndex: number;
  private portalPass: { elapsedS: number; durationS: number } | null = null;

  constructor(
    private readonly ctx: GameContext,
    parent: Object3D,
    layout: HubLayout,
    private readonly extraSources: readonly AmbienceSource[] = [],
    /** Mnożniki głośności wg rodzaju źródła (pora stacji). */
    gains: Readonly<Record<string, number>> = {},
    /** Scena wieczornego koncertu; bez niej nie ma źródła `concert`. */
    stage: Vec3 | null = null,
  ) {
    this.train = new HubTrain(
      ctx.rng.fork('hub-train'),
      ctx.tuning.hub,
      ctx.bus,
    );
    this.dust = new TrainDust(
      ctx.rng.fork('hub-train-dust'),
      ctx.tuning.hub,
      layout,
    );
    this.mesh = new InstancedMesh(
      new BoxGeometry(1, 1, 1),
      new MeshBasicMaterial({
        color: ctx.tuning.hub.trainDustColor,
        transparent: true,
        opacity: ctx.tuning.hub.trainDustOpacity,
        depthWrite: false,
      }),
      this.dust.particles.length,
    );
    this.mesh.name = 'hub-train-dust';
    // Kontur jest grubszy niż okruch: bez tego pył wygląda jak czarne kwadraty.
    this.mesh.userData.noOutline = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    parent.add(this.mesh);
    this.sources = hubAmbienceSources(
      layout,
      loadAmbience(ambienceData),
      ctx.tuning.audio,
    ).map((source) => {
      const factor = gains[source.kind];
      return factor === undefined
        ? source
        : {
            ...source,
            gain:
              (source.gain ??
                ctx.tuning.audio.ambienceProfiles[source.kind].gain) * factor,
          };
    });
    this.portalIndex = this.sources.findIndex((x) => x.kind === 'rumble');
    if (stage)
      this.sources.push({
        kind: 'concert',
        position: stage,
        radiusM: ctx.tuning.audio.ambienceProfiles.concert.radiusM,
        gain: 0,
      });
    this.extraOffset = this.sources.length;
    ctx.audio?.setAmbience([...this.sources, ...extraSources]);
    const offTrain = ctx.commands?.register(
      'hub train',
      'hub train — wymuś przejazd pociągu',
      (args) => {
        if (args.length) return 'Użycie: hub train';
        this.train.force();
        return 'Pociąg przejeżdża za ścianą.';
      },
    );
    const offPortal = ctx.commands?.register(
      'hub portaltrain',
      'hub portaltrain — przejazd pociągu w portalu E (dźwięk)',
      (args) => {
        if (args.length) return 'Użycie: hub portaltrain';
        this.startPortalTrain();
        return 'Pociąg w portalu E.';
      },
    );
    const offLight = ctx.bus.on('hideout_train_light_started', (e) =>
      this.startPortalTrain(e.durationS),
    );
    this.off = () => {
      offTrain?.();
      offPortal?.();
      offLight();
    };
  }

  setJukeboxTrack(track: number): void {
    for (const source of this.sources)
      if (source.kind === 'jukebox') source.track = track;
    this.ctx.audio?.setAmbience([...this.sources, ...this.extraSources]);
  }

  /** Głośność koncertu na scenie baru; piosenka rusza od początku, gdy poziom przestaje być zerem. */
  setConcert(level: number): void {
    const index = this.sources.findIndex((x) => x.kind === 'concert');
    const source = this.sources[index];
    if (!source) return;
    source.gain = level * this.ctx.tuning.audio.ambienceProfiles.concert.gain;
    this.ctx.audio?.updateAmbienceSource(index, source.position, source.gain);
  }

  /**
   * Przejazd pociągu w portalu E (dudnienie źródła `rumble`, obwiednia sin²).
   * Wołane przez zdarzenie `hideout_train_light_started` oraz ręcznie (`hub portaltrain`).
   */
  startPortalTrain(durationS?: number): void {
    const d = durationS ?? this.ctx.tuning.audio.portalTrainDefaultS;
    if (this.portalIndex < 0 || !(d > 0)) return;
    this.portalPass = { elapsedS: 0, durationS: d };
  }

  get trainProgress(): number | null {
    return this.train.progress;
  }

  /** Zwraca true w szczycie przejazdu pociągu nad stacją. */
  step(dt: number, player: Vec3): boolean {
    const pass = this.portalPass;
    if (pass) {
      pass.elapsedS += dt;
      if (pass.elapsedS >= pass.durationS) this.portalPass = null;
    }
    const peak = this.train.step(dt);
    if (peak) this.dust.burst(player);
    this.dust.step(dt);
    return peak;
  }

  /** `suspended`: stacja otwarta - zegar przejazdu stoi, więc audio jak przy pauzie. */
  render(alpha: number, suspended = false): void {
    const hub = this.ctx.tuning.hub;
    let count = 0;
    for (const p of this.dust.particles) {
      if (p.age >= hub.trainDustLifeS) continue;
      this.transform.position.set(
        p.previousX + (p.x - p.previousX) * alpha,
        p.previousY + (p.y - p.previousY) * alpha,
        p.previousZ + (p.z - p.previousZ) * alpha,
      );
      this.transform.scale.setScalar(
        hub.trainDustSizeM * Math.max(0, 1 - p.age / hub.trainDustLifeS),
      );
      this.transform.updateMatrix();
      this.mesh.setMatrixAt(count++, this.transform.matrix);
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.portalIndex >= 0) {
      const pass = this.portalPass;
      const source = this.sources[this.portalIndex]!;
      this.ctx.audio?.updateAmbienceSource(
        this.portalIndex,
        source.position,
        pass
          ? this.ctx.tuning.audio.portalTrainGain *
              Math.sin(Math.PI * (pass.elapsedS / pass.durationS)) ** 2
          : 0,
      );
    }
    this.ctx.audio?.setTrainPass(this.train.progress, hub);
    for (let i = 0; i < this.extraSources.length; i++) {
      const source = this.extraSources[i]!;
      this.ctx.audio?.updateAmbienceSource(
        this.extraOffset + i,
        source.position,
        source.gain ?? this.ctx.tuning.audio.ambienceProfiles[source.kind].gain,
      );
    }
    this.ctx.audio?.updateAmbience(this.ctx.loop.paused || suspended);
  }

  query(): unknown {
    return this.ctx.audio?.activeAmbience ?? [];
  }

  dispose(): void {
    this.off?.();
    this.ctx.audio?.setAmbience(null);
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as MeshBasicMaterial).dispose();
    this.mesh.dispose();
  }
}
