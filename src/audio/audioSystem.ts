import type { EntityId, EventBus, GameEvents, Team } from '../core/events';
import type { Vec3 } from '../core/math';
import { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';
import { SFX_EVENTS } from './sfxSchema';
import type { SfxDefinition, SfxEvent, SfxWhen } from './sfxSchema';
import { createNoiseBuffer, playLayers, playSample } from './synth';
import type { AudioBackend } from './synth';
import { Ambience } from './ambience';
import type { AmbienceSource } from './ambienceSchema';
import { FusionReactorHum } from './fusionReactorHum';
import { LoopLibrary, loadLoops } from './loops';
import { surfaceAt } from './surfaces';
import type { FloorBlock, Surface } from './surfaces';
import { VoiceLoops } from './voiceLoops';

export interface Listener {
  position: Vec3;
  /** Obrót kamery wokół osi Y (rad); przód = (−sin yaw, 0, −cos yaw). */
  yaw: number;
}

export interface AudioSystemOptions {
  /** Tworzy kontekst audio (null = brak Web Audio, np. testy bez atrapy). */
  createContext: () => AudioBackend | null;
  tuning: Pick<Tuning, 'audio'>;
  /** Głośność główna z ustawień gracza (Settings.masterVolume, 0..1). */
  masterVolume: () => number;
  sfxVolume?: () => number;
  deferAmbienceUntilPrepared?: boolean;
  onCue?: (sound: string, point?: Vec3 | null, actor?: EntityId | null) => void;
  listener?: () => Listener | null;
  locate?: (id: EntityId) => Vec3 | null;
  /** Kosmetyczny generator (warianty, pitch, szum) — nie wpływa na symulację. */
  seed?: string;
  /** Pobiera plik próbki (domyślnie fetch z /assets/sfx/); null = bez próbek. */
  loadSample?: ((file: string) => Promise<ArrayBuffer>) | null;
  /** Które nagrania wczytać z góry (SfxSound.scope); bez niego wszystkie. */
  scope?: 'hub' | 'mission';
}

const SAMPLE_DIR = '/assets/sfx/';

function fetchSample(file: string): Promise<ArrayBuffer> {
  return fetch(SAMPLE_DIR + file).then((r) => {
    if (!r.ok) throw new Error(`${file}: HTTP ${r.status}`);
    return r.arrayBuffer();
  });
}

interface Voice {
  sound: string;
  endTime: number;
  gain: GainNode;
  panner?: StereoPannerNode;
  sources: AudioScheduledSourceNode[];
}

/** Pola zdarzenia użyte w warunkach reguł. */
interface EventFacts {
  kind?:
    | GameEvents['hub_prop_used']['kind']
    | GameEvents['hub_night_train']['kind']
    | GameEvents['hub_ferry']['kind']
    | GameEvents['hub_drill']['kind']
    | GameEvents['hub_toy']['kind']
    | GameEvents['enemy_drive']['cue'];
  channel?: GameEvents['radio_line']['channel'];
  phase?:
    | GameEvents['radio_line']['phase']
    | GameEvents['hub_favor']['phase']
    | GameEvents['hub_concert']['phase']
    | GameEvents['boss_blink']['phase'];
  surface?: Surface;
  switched?: boolean;
  /** Mnożnik głośności (krok zależny od prędkości i podłoża). */
  level?: number;
  faunaKind?: 'meow' | 'rat';
  cue?: GameEvents['mechanism_cue']['cue'];
  tags?: readonly string[];
  killed?: boolean;
  target?: EntityId | null;
  source?: EntityId | null;
  actor?: EntityId | null;
  team?: Team;
  speed?: number;
  overheatRising?: boolean;
  heatWarningRising?: boolean;
  lowHealthRising?: boolean;
  telegraphKind?: string;
  weapon?: string;
  power?: string;
  effect?: string;
  positiveDelta?: boolean;
  point?: Vec3 | null;
}

/**
 * Dźwięki gry (F1 #14): nagrane próbki (public/assets/sfx/), a do ich wczytania
 * synteza w locie z przepisów w src/data/audio/sfx.json.
 * Słucha zdarzeń EventBus i wybiera dźwięk pierwszą pasującą regułą. Jedyne miejsce
 * obsługi odblokowania audio (attachUnlock). Gracza rozpoznaje po entity_spawned kind='player'.
 */
export class AudioSystem {
  private ctx: AudioBackend | null = null;
  private master: GainNode | null = null;
  private deathFilter?: BiquadFilterNode;
  private muffled = false;
  private noise: AudioBuffer | null = null;
  private readonly rng: Rng;
  private readonly voices: Voice[] = [];
  private readonly lastPlayed = new Map<string, number>();
  private readonly overheated = new Map<EntityId, boolean>();
  private heatWarning = false;
  private lowHealth = false;
  private playerId: EntityId | null = null;
  private readonly off: (() => void)[] = [];
  private unlockCleanup: (() => void) | null = null;
  private ambience: Ambience | null = null;
  private reactorPositions: readonly Vec3[] = [];
  private readonly reactorHums: FusionReactorHum[] = [];
  private ambienceSources: readonly AmbienceSource[] | null = null;
  private trainProgress: number | null = null;
  private powerLevel = 1;
  private trainTuning: Tuning['hub'] | undefined;
  private disposed = false;
  private awaitingAmbience: boolean;
  /** Zdekodowane próbki wg nazwy pliku. */
  private readonly samples = new Map<string, AudioBuffer>();
  private readonly requested = new Set<string>();
  private readonly queue: string[] = [];
  private loading = 0;
  private loops: LoopLibrary | null = null;
  private readonly voiceLoops: VoiceLoops;
  private floors: readonly FloorBlock[] | null = null;
  private inHand: string | null = null;
  /** Ostatnio odtworzony dźwięk (debug, testy). */
  lastSound: string | null = null;
  /** Ostatnie odtworzone dźwięki, najnowszy na końcu (debug, testy). */
  readonly recentSounds: string[] = [];

  constructor(
    bus: EventBus,
    private readonly def: SfxDefinition,
    private readonly opts: AudioSystemOptions,
  ) {
    this.awaitingAmbience = !!opts.deferAmbienceUntilPrepared;
    this.rng = new Rng(opts.seed ?? 'audio');
    this.voiceLoops = new VoiceLoops(bus, opts);
    this.off.push(
      bus.on('entity_spawned', ({ id, kind }) => {
        if (kind === 'player') {
          this.resetAlerts();
          this.playerId = id;
          this.inHand = null;
        }
      }),
      bus.on('entity_despawned', ({ id }) => {
        this.overheated.delete(id);
        if (id === this.playerId) {
          this.playerId = null;
          this.resetAlerts();
        }
      }),
      bus.on('scene_loaded', () => {
        this.resetAlerts();
      }),
      bus.on('run_started', () => this.resetAlerts()),
      bus.on('weapon_switched', ({ owner }) => {
        if (owner === this.playerId) {
          this.heatWarning = false;
          this.overheated.delete(owner);
        }
      }),
    );
    for (const event of SFX_EVENTS)
      this.off.push(
        bus.on(event, (payload) =>
          this.onEvent(event, payload as GameEvents[typeof event]),
        ),
      );
  }

  /** Wspólny kontekst dla MusicSystem (tworzony leniwie; null = brak Web Audio). */
  getContext(): AudioBackend | null {
    return this.disposed ? null : this.ensureContext();
  }

  /** Stan kontekstu: 'none' (brak), 'suspended', 'running', 'closed'. */
  get state(): string {
    return this.ctx?.state ?? 'none';
  }

  get activeVoices(): number {
    this.prune();
    return this.voices.length;
  }

  /** Liczba wczytanych próbek (debug, testy). */
  get loadedSamples(): number {
    return this.samples.size;
  }

  get soundNames(): string[] {
    return Object.keys(this.def.sounds);
  }

  setAmbience(sources: readonly AmbienceSource[] | null): void {
    this.ambienceSources =
      sources?.map((s) => ({ ...s, position: { ...s.position } })) ?? null;
    this.ambience?.dispose();
    this.ambience = null;
    this.trainProgress = null;
  }

  /** Bloki pokoju, z których odczytuje się podłoże pod krokami gracza. */
  setFloors(blocks: readonly FloorBlock[] | null): void {
    this.floors = blocks;
  }

  /** Stan początkowy ręki; potem pilnują go zdarzenia. */
  setBladeHeld(held: boolean): void {
    this.voiceLoops.setBlade(held);
  }

  /** Grające pętle ostrza i dronów (debug, testy). */
  get activeVoiceLoops(): string[] {
    return this.voiceLoops.active;
  }

  setFusionReactors(positions: readonly Vec3[] | null): void {
    for (const hum of this.reactorHums) hum.dispose();
    this.reactorHums.length = 0;
    this.reactorPositions =
      positions?.map((position) => ({ ...position })) ?? [];
  }

  updateAmbienceSource(
    index: number,
    position: Vec3,
    gain: number,
    atS?: number,
  ): void {
    const source = this.ambienceSources?.[index];
    if (!source) return;
    Object.assign(source.position, position);
    source.gain = Math.max(0, gain);
    if (atS !== undefined) source.atS = atS;
  }

  /** Poziom zasilania (0-1): mnoży głośność źródeł zasilanych z sieci. */
  setPowerLevel(level: number): void {
    this.powerLevel = Math.max(0, Math.min(1, level));
  }

  get activeAmbience(): { kind: string; gain: number }[] {
    return this.ambience?.snapshot ?? [];
  }

  setTrainPass(progress: number | null, hubTuning: Tuning['hub']): void {
    this.trainProgress =
      progress === null ? null : Math.max(0, Math.min(1, progress));
    this.trainTuning = hubTuning;
  }

  async prepareAmbience(): Promise<void> {
    const ctx = this.getContext();
    if (ctx && this.ambienceSources) await this.ensureAmbience(ctx)?.prepare();
    this.awaitingAmbience = false;
  }

  private ensureAmbience(ctx: AudioBackend): Ambience | null {
    if (!this.master || !this.noise) return null;
    if (!this.ambience) {
      this.ambience = new Ambience(
        ctx,
        this.master,
        this.noise,
        this.opts.tuning.audio,
        `${this.opts.seed ?? 'audio'}:ambience`,
        this.loops ?? undefined,
      );
      this.ambience.setSources(this.ambienceSources);
    }
    return this.ambience;
  }

  /** Co klatkę: buczenie ostrza i silniki dronów (działa też w scenach bez tła). */
  updateVoices(paused = false): void {
    if (this.disposed || !this.voiceLoops.wanted) return;
    // Bez kontekstu nie ma czego odtwarzać; tworzy go pierwszy dźwięk albo wczytywanie sceny.
    const { ctx, master, loops } = this;
    if (ctx && master && loops)
      this.voiceLoops.update(
        ctx,
        master,
        loops,
        paused || ctx.state !== 'running',
      );
  }

  updateAmbience(paused = false): void {
    if (this.disposed || this.awaitingAmbience) return;
    if (
      !this.ambienceSources &&
      this.trainProgress === null &&
      !this.ambience &&
      !this.reactorPositions.length
    )
      return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noise) return;
    this.updateVolume();
    if (ctx.state === 'running' && !this.reactorHums.length)
      for (const position of this.reactorPositions)
        this.reactorHums.push(
          new FusionReactorHum(ctx, this.master, this.noise, position),
        );
    for (const hum of this.reactorHums)
      hum.update(
        this.opts.listener?.() ?? null,
        paused || ctx.state !== 'running',
      );
    if (!this.ambienceSources && this.trainProgress === null && !this.ambience)
      return;
    this.ensureAmbience(ctx)?.update(
      this.opts.listener?.() ?? null,
      paused,
      this.trainProgress,
      this.trainTuning,
      this.powerLevel,
    );
  }

  /** Odblokowanie po pierwszej interakcji (polityka autoodtwarzania przeglądarek). */
  attachUnlock(
    target: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  ): void {
    this.unlockCleanup?.();
    const unlock = (): void => {
      void this.ensureContext()
        ?.resume()
        .catch(() => undefined);
    };
    const events = ['pointerdown', 'keydown', 'touchend'] as const;
    for (const e of events) target.addEventListener(e, unlock);
    this.unlockCleanup = () => {
      for (const e of events) target.removeEventListener(e, unlock);
    };
  }

  /** Filtr na wspólnej szynie obejmuje także efekty uruchomione przed śmiercią. */
  setMuffled(active: boolean): void {
    this.muffled = active;
    const { ctx, master } = this;
    if (!ctx || !master || !!this.deathFilter === active) return;
    master.disconnect();
    if (active) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(ctx.sampleRate / 2, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(
        this.opts.tuning.audio.deathCutoffHz,
        ctx.currentTime + this.opts.tuning.audio.deathFilterS,
      );
      master.connect(filter);
      filter.connect(ctx.destination);
      this.deathFilter = filter;
    } else {
      this.deathFilter?.disconnect();
      this.deathFilter = undefined;
      master.connect(ctx.destination);
    }
  }

  updateVolume(): void {
    if (!this.master || !this.ctx) return;
    this.master.gain.setValueAtTime(
      Math.max(
        0,
        this.opts.tuning.audio.masterGain *
          this.opts.masterVolume() *
          (this.opts.sfxVolume?.() ?? 1),
      ),
      this.ctx.currentTime,
    );
  }

  play(
    name: string,
    opts: { point?: Vec3 | null; level?: number } = {},
  ): boolean {
    const sound = this.def.sounds[name];
    if (this.disposed) return false;
    const ctx = this.ensureContext();
    if (!sound || !ctx || !this.master || !this.noise) return false;
    const now = ctx.currentTime;
    const last = this.lastPlayed.get(name);
    if (
      sound.cooldownS !== undefined &&
      last !== undefined &&
      now - last < sound.cooldownS
    )
      return false;

    const a = this.opts.tuning.audio;
    this.updateVolume();
    this.prune();
    while (this.voices.length >= Math.max(1, Math.floor(a.maxVoices)))
      this.steal();

    const voiceGain = ctx.createGain();
    let level = sound.volume * (opts.level ?? 1);
    let out: AudioNode = voiceGain;
    let panner: StereoPannerNode | undefined;
    const listener = this.opts.listener?.() ?? null;
    if (sound.spatial && opts.point && listener) {
      const { pan, attenuation } = spatialize(
        opts.point,
        listener,
        a.refDistance,
        a.maxPan,
      );
      level *= Math.max(attenuation, sound.minAttenuation ?? 0);
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(pan, now);
      voiceGain.connect(panner);
      out = panner;
    }
    // Pitch z zakresu danych: [min, max) z kosmetycznego generatora (min == max — bez zmian).
    const [low, high] = sound.pitch;
    const pitch = high > low ? this.rng.float(low, high) : low;
    const loaded = sound.samples?.filter((f) => this.samples.has(f));
    if (!loaded?.length) for (const f of sound.samples ?? []) this.request(f);
    let played;
    if (loaded?.length) {
      const file = this.rng.pick(loaded);
      level *= a.sampleGain * (sound.sampleGains?.[file] ?? 1);
      played = playSample(ctx, voiceGain, this.samples.get(file)!, pitch, now);
    } else {
      const variant = this.rng.pick(sound.variants);
      played = playLayers(ctx, voiceGain, variant, pitch, this.noise, now);
    }
    voiceGain.gain.setValueAtTime(level, now);
    out.connect(this.master);
    this.voices.push({
      sound: name,
      endTime: played.endTime,
      gain: voiceGain,
      panner,
      sources: played.sources,
    });
    this.lastPlayed.set(name, now);
    this.lastSound = name;
    this.recentSounds.push(name);
    if (this.recentSounds.length > 16) this.recentSounds.shift();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.setFusionReactors(null);
    this.setAmbience(null);
    this.voiceLoops.dispose();
    for (const off of this.off.splice(0)) off();
    this.unlockCleanup?.();
    this.unlockCleanup = null;
    for (const voice of this.voices.splice(0)) stopVoice(voice);
    void this.ctx?.close?.().catch(() => undefined);
    this.ctx = null;
  }

  // ------------------------------------------------------------------ reguły

  private resetAlerts(): void {
    this.overheated.clear();
    this.heatWarning = false;
    this.lowHealth = false;
    this.lastPlayed.clear();
  }

  private onEvent(event: SfxEvent, payload: GameEvents[SfxEvent]): void {
    // Naciąg emituje perfect=true tylko na wejściu w okno premii.
    if (
      event === 'weapon_draw' &&
      !(payload as GameEvents['weapon_draw']).perfect
    )
      return;
    const facts = this.facts(event, payload);
    for (const rule of this.def.rules) {
      if (rule.event !== event) continue;
      if (rule.when && !this.matches(rule.when, facts)) continue;
      const point = 'point' in payload ? payload.point : facts.point;
      this.opts.onCue?.(rule.sound, point, facts.actor);
      this.play(rule.sound, {
        point: facts.point ?? null,
        ...(facts.level !== undefined ? { level: facts.level } : {}),
      });
      return;
    }
  }

  private facts(event: SfxEvent, p: GameEvents[SfxEvent]): EventFacts {
    switch (event) {
      case 'enemy_telegraph': {
        const e = p as GameEvents['enemy_telegraph'];
        const point = e.point ?? this.opts.locate?.(e.id);
        return {
          telegraphKind: e.style ?? e.kind,
          actor: e.id,
          ...(point ? { point } : {}),
        };
      }
      case 'player_footstep': {
        const e = p as GameEvents['player_footstep'];
        const t = this.opts.tuning.audio.footstep;
        const floor = surfaceAt(this.floors ?? [], e.point);
        return {
          actor: e.id,
          surface: floor.surface,
          level:
            floor.level *
            Math.min(t.maxLevel, Math.max(t.minLevel, e.speed / t.refSpeed)),
        };
      }
      case 'player_jumped':
      case 'player_died':
        return { actor: (p as GameEvents['player_died']).id };
      case 'slide_started':
        return { actor: (p as GameEvents['slide_started']).user };
      case 'blade_thrown':
      case 'blade_returned':
        return { actor: (p as GameEvents['blade_thrown']).owner };
      case 'held_item_changed':
      case 'weapon_switched': {
        const e = p as GameEvents['held_item_changed'];
        if (e.owner !== this.playerId) return {};
        // Pierwsze zdarzenie po wejściu na scenę tylko opisuje stan początkowy.
        const item = e.held === 'blade' ? 'blade' : (e.weapon ?? '');
        const switched = this.inHand !== null && this.inHand !== item;
        this.inHand = item;
        return { actor: e.owner, switched };
      }
      case 'enemy_alerted':
      case 'boss_split':
      case 'boss_merge':
      case 'enemy_shield_down':
      case 'boss_spawned':
      case 'boss_phase': {
        const e = p as { id: EntityId; point?: Vec3 };
        return {
          actor: e.id,
          point: e.point ?? this.opts.locate?.(e.id) ?? null,
        };
      }
      case 'boss_blink':
        return p as GameEvents['boss_blink'];
      case 'enemy_shield_hit':
      case 'boss_deflect':
      case 'boss_landed':
      case 'boss_wall_impact':
      case 'prop_destroyed':
      case 'world_hit':
        return { point: (p as { point: Vec3 | null }).point };
      case 'enemy_footstep': {
        const e = p as GameEvents['enemy_footstep'];
        return { actor: e.id, point: e.point };
      }
      case 'enemy_drive': {
        const e = p as GameEvents['enemy_drive'];
        return { kind: e.cue, actor: e.id, point: e.point };
      }
      case 'currency_changed':
        return {
          positiveDelta: (p as GameEvents['currency_changed']).delta > 0,
        };
      case 'health_changed': {
        const e = p as GameEvents['health_changed'];
        const alerts = this.def.alerts;
        if (e.id !== this.playerId || !alerts || e.max <= 0) return {};
        const ratio = e.current / e.max;
        const was = this.lowHealth;
        if (ratio >= alerts.healthReset) this.lowHealth = false;
        else if (ratio < alerts.healthThreshold) this.lowHealth = true;
        return {
          actor: e.id,
          lowHealthRising: e.current > 0 && !was && this.lowHealth,
        };
      }
      case 'metroApproaching':
      case 'metroArrived':
      case 'metroDoorsClosing':
      case 'metroDeparted':
        return { point: (p as GameEvents['metroArrived']).point };
      case 'mechanism_cue': {
        const e = p as GameEvents['mechanism_cue'];
        return { cue: e.cue, point: e.point };
      }
      case 'radio_line':
        return p as GameEvents['radio_line'];
      case 'hub_prop_used':
        return { kind: (p as GameEvents['hub_prop_used']).kind };
      case 'hub_night_train':
        return p as GameEvents['hub_night_train'];
      case 'hub_ferry':
        return p as GameEvents['hub_ferry'];
      case 'hub_drill':
        return p as GameEvents['hub_drill'];
      case 'hub_concert':
        return p as GameEvents['hub_concert'];
      case 'hub_favor':
        return { phase: (p as GameEvents['hub_favor']).phase };
      case 'hub_toy':
        return p as GameEvents['hub_toy'];
      case 'hub_fauna_sound': {
        const e = p as GameEvents['hub_fauna_sound'];
        return { faunaKind: e.kind, point: e.point };
      }
      case 'damage_dealt': {
        const e = p as GameEvents['damage_dealt'];
        return {
          tags: e.tags,
          killed: e.killed,
          target: e.target,
          source: e.source,
          point: e.point,
        };
      }
      case 'melee_swing':
        return { actor: (p as GameEvents['melee_swing']).attacker };
      case 'weapon_link':
      case 'weapon_echo':
      case 'weapon_draw':
      case 'weapon_fired': {
        const e = p as GameEvents['weapon_fired'];
        return { actor: e.owner, weapon: e.weapon };
      }
      case 'projectile_spawned': {
        const e = p as GameEvents['projectile_spawned'];
        return { actor: e.owner, team: e.team };
      }
      case 'power_used': {
        const e = p as GameEvents['power_used'];
        return { actor: e.user, power: e.power };
      }
      case 'power_effect': {
        const e = p as GameEvents['power_effect'];
        return {
          actor: e.user,
          power: e.power,
          effect: e.effect,
          point: e.point,
        };
      }
      case 'power_denied':
        return { actor: (p as GameEvents['power_denied']).user };
      case 'dash_used':
        return { actor: (p as GameEvents['dash_used']).user };
      case 'perk_triggered': {
        const e = p as GameEvents['perk_triggered'];
        // Dodatnie: efekt się zaczął; brak: jednorazowe odpalenie; 0: koniec, bez dźwięku.
        return {
          actor: e.activeS === 0 ? undefined : e.user,
          positiveDelta: (e.activeS ?? 0) > 0,
        };
      }
      case 'player_landed': {
        const e = p as GameEvents['player_landed'];
        return { actor: e.id, speed: e.speed };
      }
      case 'heat_changed': {
        const e = p as GameEvents['heat_changed'];
        if (e.id !== this.playerId || e.max <= 0) return {};
        const was = this.overheated.get(e.id) ?? false;
        this.overheated.set(e.id, e.overheated);
        const alerts = this.def.alerts;
        const warned = this.heatWarning;
        if (alerts) {
          if (e.current / e.max <= alerts.heatReset) this.heatWarning = false;
          else if (e.current / e.max >= alerts.heatThreshold)
            this.heatWarning = true;
        }
        return {
          actor: e.id,
          overheatRising: e.overheated && !was,
          heatWarningRising: !e.overheated && !warned && this.heatWarning,
        };
      }
      default:
        return {};
    }
  }

  private matches(when: SfxWhen, f: EventFacts): boolean {
    const player = this.playerId;
    for (const key of [
      'heatWarningRising',
      'lowHealthRising',
      'positiveDelta',
    ] as const)
      if (when[key] !== undefined && (f[key] ?? false) !== when[key])
        return false;
    if (
      when.telegraphKind !== undefined &&
      f.telegraphKind !== when.telegraphKind
    )
      return false;
    if (when.weapon !== undefined && f.weapon !== when.weapon) return false;
    if (when.power !== undefined && f.power !== when.power) return false;
    if (when.effect !== undefined && f.effect !== when.effect) return false;
    if (when.channel !== undefined && f.channel !== when.channel) return false;
    if (when.phase !== undefined && f.phase !== when.phase) return false;
    if (when.surface !== undefined && f.surface !== when.surface) return false;
    if (when.switched !== undefined && (f.switched ?? false) !== when.switched)
      return false;
    if (when.kind !== undefined && f.kind !== when.kind) return false;
    if (when.cue !== undefined && f.cue !== when.cue) return false;
    if (when.faunaKind !== undefined && when.faunaKind !== f.faunaKind)
      return false;
    if (when.tagsAny && !when.tagsAny.some((t) => f.tags?.includes(t)))
      return false;
    if (when.tagsNone && when.tagsNone.some((t) => f.tags?.includes(t)))
      return false;
    if (when.killed !== undefined && (f.killed ?? false) !== when.killed)
      return false;
    if (
      when.targetIsPlayer !== undefined &&
      (player !== null && f.target === player) !== when.targetIsPlayer
    )
      return false;
    if (
      when.sourceIsPlayer !== undefined &&
      (player !== null && f.source === player) !== when.sourceIsPlayer
    )
      return false;
    if (
      when.actorIsPlayer !== undefined &&
      (player !== null && f.actor === player) !== when.actorIsPlayer
    )
      return false;
    if (when.team !== undefined && f.team !== when.team) return false;
    if (when.minSpeed !== undefined && !((f.speed ?? 0) >= when.minSpeed))
      return false;
    if (
      when.overheatRising !== undefined &&
      (f.overheatRising ?? false) !== when.overheatRising
    )
      return false;
    return true;
  }

  // ------------------------------------------------------------------ głosy

  private ensureContext(): AudioBackend | null {
    if (this.ctx) return this.ctx;
    const ctx = this.opts.createContext();
    if (!ctx) return null;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    if (this.muffled) this.setMuffled(true);
    this.noise = createNoiseBuffer(ctx, () => this.rng.next());
    this.loops = new LoopLibrary(
      ctx,
      loadLoops(),
      this.opts.tuning.audio,
      this.loader,
    );
    this.loadSamples();
    return ctx;
  }

  private get loader(): ((file: string) => Promise<ArrayBuffer>) | null {
    if (this.opts.loadSample !== undefined) return this.opts.loadSample;
    return typeof fetch === 'undefined' ? null : fetchSample;
  }

  /**
   * Wczytuje próbki w tle; do czasu wczytania dźwięk gra syntezą. Najpierw dźwięki wspólne,
   * potem zestaw tej sceny; reszta dopiero przy pierwszym użyciu.
   */
  private loadSamples(): void {
    const { scope } = this.opts;
    const sounds = Object.values(this.def.sounds);
    for (const s of sounds) if (!s.scope) s.samples?.forEach(this.request);
    for (const s of sounds)
      if (s.scope && (!scope || s.scope === scope))
        s.samples?.forEach(this.request);
  }

  private readonly request = (file: string): void => {
    if (this.requested.has(file)) return;
    this.requested.add(file);
    this.queue.push(file);
    this.pump();
  };

  private pump(): void {
    const { ctx, loader } = this;
    if (!ctx?.decodeAudioData || !loader) return;
    while (
      this.queue.length &&
      this.loading < this.opts.tuning.audio.sampleParallel
    ) {
      const file = this.queue.shift()!;
      this.loading++;
      void loader(file)
        .then((data) => ctx.decodeAudioData!(data))
        .then((buffer) => {
          if (!this.disposed && this.ctx === ctx)
            this.samples.set(file, buffer);
        })
        .catch(() => undefined)
        .finally(() => {
          this.loading--;
          this.pump();
        });
    }
  }

  private prune(): void {
    const now = this.ctx?.currentTime ?? 0;
    for (let i = this.voices.length - 1; i >= 0; i--)
      if ((this.voices[i] as Voice).endTime + 0.05 <= now) {
        disconnectVoice(this.voices[i] as Voice);
        this.voices.splice(i, 1);
      }
  }

  /** Zwalnia najstarszy głos (limit maxVoices). */
  private steal(): void {
    const oldest = this.voices.shift();
    if (oldest) stopVoice(oldest, this.ctx?.currentTime ?? 0);
  }
}

/** Odpina głos od szyny master, żeby zakończone węzły nie zostawały w grafie. */
function disconnectVoice(voice: Voice): void {
  try {
    voice.panner?.disconnect();
    voice.gain.disconnect();
  } catch {
    // Kontekst mógł zostać już zamknięty.
  }
}

function stopVoice(voice: Voice, now = 0): void {
  try {
    voice.gain.gain.cancelScheduledValues(now);
    voice.gain.gain.setValueAtTime(0, now);
    for (const s of voice.sources) s.stop(now);
  } catch {
    // Źródło mogło się już zakończyć.
  }
  disconnectVoice(voice);
}

/** Panorama z kąta względem prawej osi słuchacza i tłumienie 1/odległość (≤ 1 w promieniu ref). */
export function spatialize(
  point: Vec3,
  listener: Listener,
  refDistance: number,
  maxPan: number,
): { pan: number; attenuation: number } {
  const dx = point.x - listener.position.x;
  const dz = point.z - listener.position.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) return { pan: 0, attenuation: 1 };
  const rightX = Math.cos(listener.yaw);
  const rightZ = -Math.sin(listener.yaw);
  const side = (dx * rightX + dz * rightZ) / dist;
  return {
    pan: Math.max(-1, Math.min(1, side)) * maxPan,
    attenuation: Math.min(1, refDistance / dist),
  };
}
