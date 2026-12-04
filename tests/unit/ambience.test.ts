import { describe, expect, it, vi } from 'vitest';
import { Group } from 'three';
import { AudioSystem } from '../../src/audio/audioSystem';
import { AmbienceSynth } from '../../src/audio/ambienceSynth';
import { ambienceAttenuation, selectAmbience } from '../../src/audio/ambience';
import {
  ambienceKindSchema,
  loadAmbience,
} from '../../src/audio/ambienceSchema';
import type { AmbienceSource } from '../../src/audio/ambienceSchema';
import type { AudioBackend } from '../../src/audio/synth';
import { loadSfx } from '../../src/audio/sfxSchema';
import { EventBus } from '../../src/core/events';
import type { GameContext } from '../../src/core/context';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { HubSoundscape } from '../../src/scenes/hubSoundscape';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { hubAmbienceSources } from '../../src/world/hubAmbience';
import { loadHubLayout } from '../../src/world/hubSchema';
import { HubTrain } from '../../src/world/hubTrain';
import { TrainDust } from '../../src/vfx/trainDust';
import hideout from '../../src/data/hub/hideout.json';
import extra from '../../src/data/hub/ambience.json';
import sfx from '../../src/data/audio/sfx.json';

function fakeBackend() {
  const log = {
    started: 0,
    stopped: 0,
    nodes: 0,
    disconnected: 0,
    gains: [] as { value: number }[],
    pans: [] as { value: number }[],
    buffers: [] as Float32Array[],
    oscillators: [] as { frequency: { value: number } }[],
    filters: [] as { frequency: { value: number }; type: string }[],
  };
  const param = (value = 0) => {
    const p = {
      value,
      setValueAtTime(v: number) {
        p.value = v;
        return p;
      },
      linearRampToValueAtTime() {
        return p;
      },
      exponentialRampToValueAtTime() {
        return p;
      },
      cancelScheduledValues() {
        return p;
      },
    };
    return p;
  };
  const node = () => {
    log.nodes++;
    return {
      connect() {},
      disconnect() {
        log.disconnected++;
      },
    };
  };
  const source = () => ({
    ...node(),
    start() {
      log.started++;
    },
    stop() {
      log.stopped++;
    },
  });
  const ctx = {
    currentTime: 0,
    state: 'running',
    sampleRate: 8000,
    destination: {},
    createGain() {
      const gain = param(1);
      log.gains.push(gain);
      return { ...node(), gain };
    },
    createStereoPanner() {
      const pan = param();
      log.pans.push(pan);
      return { ...node(), pan };
    },
    createOscillator: () => {
      const osc = { ...source(), frequency: param(440), type: 'sine' };
      log.oscillators.push(osc);
      return osc;
    },
    createBiquadFilter: () => {
      const filter = {
        ...node(),
        frequency: param(),
        Q: param(),
        type: 'lowpass',
      };
      log.filters.push(filter);
      return filter;
    },
    createBufferSource: () => ({
      ...source(),
      buffer: null,
      loop: false,
      playbackRate: param(1),
    }),
    createBuffer(_channels: number, length: number) {
      const data = new Float32Array(length);
      log.buffers.push(data);
      return { getChannelData: () => data };
    },
    async resume() {
      ctx.state = 'running';
    },
    async close() {},
  };
  return { ctx: ctx as unknown as AudioBackend & { state: string }, log };
}

function setup(deferAmbienceUntilPrepared = false) {
  const fake = fakeBackend();
  const bus = new EventBus();
  const t = structuredClone(tuning);
  const listener = { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
  let master = 1,
    sfxVolume = 1;
  const audio = new AudioSystem(bus, loadSfx(sfx), {
    createContext: () => fake.ctx,
    tuning: t,
    listener: () => listener,
    masterVolume: () => master,
    sfxVolume: () => sfxVolume,
    seed: 'ambience-test',
    deferAmbienceUntilPrepared,
  });
  return {
    fake,
    audio,
    t,
    listener,
    setVolume(m: number, s: number) {
      master = m;
      sfxVolume = s;
    },
  };
}
const source = (x = 0): AmbienceSource => ({
  kind: 'generator',
  position: { x, y: 0, z: 0 },
  radiusM: 10,
  gain: 1,
});

it.each(['hum', 'beep', 'resonance'] as const)(
  'uruchamia i zwalnia źródło %s',
  (kind) => {
    const { audio, fake } = setup();
    audio.setAmbience([{ ...source(), kind }]);
    audio.updateAmbience(false);
    expect(audio.activeAmbience[0]?.kind).toBe(kind);
    expect(fake.log.started).toBeGreaterThan(0);
    if (kind === 'beep')
      expect(fake.log.buffers.at(-1)?.some((v) => v !== 0)).toBe(true);
    audio.dispose();
    expect(fake.log.stopped).toBe(fake.log.started);
  },
);

it.each(['beep', 'radio', 'fire', 'drip', 'jukebox'] as const)(
  'przygotowanie %s daje identyczne bajty PCM i używa bufora ponownie',
  async (kind) => {
    const cold = setup();
    const warm = setup(true);
    for (const { audio } of [cold, warm])
      audio.setAmbience([{ ...source(), kind, track: 2 }]);
    cold.audio.updateAmbience();
    warm.audio.updateAmbience();
    expect(warm.fake.log.buffers).toHaveLength(0);
    warm.fake.ctx.state = 'suspended';
    await warm.audio.prepareAmbience();
    expect(warm.fake.log.started).toBe(0);
    const count = warm.fake.log.buffers.length;
    expect(count).toBe(cold.fake.log.buffers.length);
    warm.fake.ctx.state = 'running';
    warm.audio.updateAmbience();
    expect(warm.fake.log.buffers).toHaveLength(count);
    expect(
      Buffer.compare(
        Buffer.from(cold.fake.log.buffers.at(-1)!.buffer as ArrayBuffer),
        Buffer.from(warm.fake.log.buffers.at(-1)!.buffer as ArrayBuffer),
      ),
    ).toBe(0);
    cold.audio.dispose();
    warm.audio.dispose();
  },
);

it('trzy frazy jukebox mają różne tempa, bufory i akordy, a źródło przekazuje track', () => {
  const { ctx, log } = fakeBackend();
  const synth = new AmbienceSynth(
    ctx,
    ctx.createBuffer(1, 1, ctx.sampleRate),
    tuning.audio,
    new Rng('tracks'),
  );
  const out = ctx.createGain();
  const graphs = [0, 1, 2].map((track) =>
    synth.create('jukebox', out, undefined, track),
  );
  const buffers = log.buffers.slice(1);
  expect(new Set(buffers.map((b) => b.length)).size).toBe(3);
  expect(tuning.audio.ambienceJukeboxPhrases.rain.chordSemitones).not.toEqual(
    tuning.audio.ambienceJukeboxChordSemitones,
  );
  expect(tuning.audio.ambienceJukeboxPhrases.dawn.chordSemitones).not.toEqual(
    tuning.audio.ambienceJukeboxChordSemitones,
  );
  const count = log.buffers.length;
  graphs.push(synth.create('jukebox', out, undefined, 1));
  expect(log.buffers).toHaveLength(count);
  for (const graph of graphs) graph.dispose();
  const a = setup();
  a.audio.setAmbience([{ ...source(), kind: 'jukebox', track: 2 }]);
  a.audio.updateAmbience(false);
  expect(a.fake.log.buffers.at(-1)!.length).toBe(buffers[2]!.length);
  a.audio.dispose();
});

it('soundscape przekazuje utwór 0→1→2→0 do źródła jukebox', () => {
  const c = setup();
  const setAmbience = vi.spyOn(c.audio, 'setAmbience');
  const soundscape = new HubSoundscape(
    {
      audio: c.audio,
      bus: new EventBus(),
      rng: new Rng('source'),
      tuning,
    } as GameContext,
    new Group(),
    loadHubLayout(hideout),
  );
  for (const track of [1, 2, 0]) {
    soundscape.setJukeboxTrack(track);
    const sources = setAmbience.mock.calls.at(-1)![0]!;
    expect(sources.find((s) => s.kind === 'jukebox')?.track).toBe(track);
  }
  soundscape.dispose();
  c.audio.dispose();
});

describe('źródła kryjówki', () => {
  it('wyciąga ogień, generatory, kapanie, parę i skupiska ekranów bez mutacji', () => {
    const layout = loadHubLayout(hideout);
    layout.fires = [{ position: { x: 1, y: 1, z: 0 } }];
    layout.blocks = [
      {
        position: { x: 2, y: 1, z: 0 },
        size: { x: 1, y: 1, z: 1 },
        model: 'city_generator',
      },
    ];
    layout.ambientFx = [
      { kind: 'drip', position: { x: 3, y: 3, z: 0 } },
      { kind: 'steam', position: { x: 4, y: 0, z: 0 } },
      { kind: 'sparks', position: { x: 0, y: 0, z: 0 } },
    ];
    layout.panels = [0, 3, 9].map((x) => ({
      kind: 'screen',
      texture: 'screen_status',
      position: { x, y: 2, z: 0 },
      size: { w: 1, h: 1 },
      yaw: 0,
    }));
    const before = JSON.stringify(layout);
    const result = hubAmbienceSources(layout, loadAmbience(extra));
    expect(result.map((s) => s.kind)).toEqual([
      'fire',
      'generator',
      'drip',
      'steam',
      'screens',
      'screens',
      ...loadAmbience(extra).sources.map((s) => s.kind),
    ]);
    expect(
      result.filter((s) => s.kind === 'screens').map((s) => s.position.x),
    ).toEqual([1.5, 9]);
    expect(JSON.stringify(layout)).toBe(before);
    result[0]!.position.x = 99;
    expect(layout.fires[0]!.position.x).toBe(1);
  });

  it('ambience.json przechodzi walidację; nieznane pola, rodzaje, ujemne wartości i nieskończoności są błędem', () => {
    expect(loadAmbience(extra).sources.length).toBeGreaterThanOrEqual(3);
    for (const patch of [
      { kind: 'unknown' },
      { radiusM: 0 },
      { gain: -1 },
      { position: { x: Infinity, y: 0, z: 0 } },
      { typo: 1 },
    ])
      expect(() =>
        loadAmbience({ sources: [{ ...source(), ...patch }] }),
      ).toThrow();
  });
});

describe('pejzaż dźwiękowy Węzła Kamienna', () => {
  const sources = loadAmbience(extra).sources;
  const zone = (id: string) => {
    const z = loadHubLayout(hideout).zones?.find((q) => q.id === id);
    if (!z) throw new Error(id);
    return z.rect;
  };
  const inside = (id: string, kind: string) => {
    const r = zone(id);
    return sources.some(
      (s) =>
        s.kind === kind &&
        s.position.x >= r.x0 &&
        s.position.x <= r.x1 &&
        s.position.z >= r.z0 &&
        s.position.z <= r.z1,
    );
  };

  it('każde źródło leży w obrysie stacji, ma profil i sensowny zasięg', () => {
    for (const s of sources) {
      expect(s.position.x).toBeGreaterThanOrEqual(-46);
      expect(s.position.x).toBeLessThanOrEqual(46);
      expect(s.position.z).toBeGreaterThanOrEqual(-32);
      expect(s.position.z).toBeLessThanOrEqual(34);
      expect(tuning.audio.ambienceProfiles[s.kind]).toBeDefined();
    }
  });

  it('strefy mają swoje źródła: portale, tor T2, szyb, targ, bar, serwerownia, radio, jadłodajnia', () => {
    expect(inside('portal_w', 'wind')).toBe(true);
    expect(inside('portal_e', 'wind')).toBe(true);
    expect(inside('portal_e', 'rumble')).toBe(true);
    expect(inside('tracks', 'water')).toBe(true);
    expect(inside('escalators', 'generator')).toBe(true);
    expect(inside('escalators', 'rain')).toBe(true);
    expect(inside('market', 'crowd')).toBe(true);
    expect(inside('bar', 'jukebox')).toBe(true);
    expect(inside('bar', 'crowd')).toBe(true);
    expect(inside('server', 'generator')).toBe(true);
    expect(inside('radio', 'radio')).toBe(true);
    expect(inside('power', 'generator')).toBe(true);
    expect(inside('canteen', 'cooking')).toBe(true);
    expect(inside('hall', 'wind')).toBe(true);
  });

  it('woda zalanego toru leży nad taflą, a ognisko i bar są w swoich strefach', () => {
    const layout = loadHubLayout(hideout);
    const water = layout.setPieces?.find((p) => p.kind === 'waterSurface');
    const s = sources.find((q) => q.kind === 'water')!;
    expect(Math.abs(s.position.x - water!.position.x)).toBeLessThan(6);
    expect(Math.abs(s.position.z - water!.position.z)).toBeLessThan(2);
    const fires = hubAmbienceSources(layout, { sources: [] }).filter(
      (q) => q.kind === 'fire',
    );
    expect(fires).toHaveLength(layout.fires?.length ?? 0);
  });

  it('przejazd w portalu E: źródło rumble ma gain 0 do startu, potem obwiednia i powrót do 0', () => {
    const c = setup();
    const ctx = {
      bus: new EventBus(),
      commands: new CommandRegistry(),
      tuning: c.t,
      rng: new Rng('portal'),
      loop: { paused: false },
      audio: c.audio,
    } as unknown as GameContext;
    const sc = new HubSoundscape(ctx, new Group(), loadHubLayout(hideout));
    const gains = (): number[] =>
      c.audio.activeAmbience
        .filter((a) => a.kind === 'rumble')
        .map((a) => a.gain);
    const near = { x: 41, y: 1.5, z: 0 };
    c.listener.position = { ...near };
    sc.render(0.5);
    expect(gains()).toEqual([]);
    ctx.bus.emit('hideout_train_light_started', {
      point: { x: 43, y: 1, z: -3.5 },
      durationS: 2,
    });
    for (let i = 0; i < 60; i++) sc.step(1 / 60, near);
    sc.render(0.5);
    expect(gains()[0]).toBeGreaterThan(c.t.audio.portalTrainGain * 0.9);
    for (let i = 0; i < 70; i++) sc.step(1 / 60, near);
    sc.render(0.5);
    expect(gains()).toEqual([]);
    expect(ctx.commands!.execute('hub portaltrain')).toContain('portalu E');
    sc.dispose();
  });
});

describe('przestrzenne otoczenie', () => {
  it('szum i losowe impulsy powtarzają się dla tego samego ziarna', () => {
    const a = setup(),
      b = setup();
    for (const c of [a, b]) {
      c.audio.setAmbience([{ ...source(), kind: 'drip' }]);
      c.audio.updateAmbience();
    }
    expect(a.fake.log.buffers).toEqual(b.fake.log.buffers);
    a.audio.dispose();
    b.audio.dispose();
  });
  it('tłumienie jest gładkie, uwzględnia wysokość, ma dokładne zero na granicy', () => {
    const origin = { x: 0, y: 0, z: 0 };
    expect(ambienceAttenuation(origin, origin, 10)).toBe(1);
    expect(ambienceAttenuation({ x: 5, y: 0, z: 0 }, origin, 10)).toBeCloseTo(
      0.5,
    );
    expect(ambienceAttenuation({ x: 0, y: 10, z: 0 }, origin, 10)).toBe(0);
    expect(ambienceAttenuation({ x: 11, y: 0, z: 0 }, origin, 10)).toBe(0);
    expect(
      selectAmbience([source(7), source(3), source(1), source(11)], origin, 2),
    ).toEqual([2, 1]);
  });

  it('grają najbliższe źródła, panorama śledzi obrót; poza zasięgiem grafy są zatrzymane i odłączone', () => {
    const c = setup();
    c.t.audio.ambienceMaxActive = 2;
    c.audio.setAmbience([source(7), source(3), source(1), source(11)]);
    c.audio.updateAmbience();
    expect(c.audio.activeAmbience.map((s) => s.gain)).toEqual([
      expect.closeTo(0.972),
      expect.closeTo(0.784),
    ]);
    expect(c.fake.log.pans.map((p) => p.value)).toEqual([
      c.t.audio.maxPan,
      c.t.audio.maxPan,
    ]);
    c.listener.yaw = Math.PI;
    c.audio.updateAmbience();
    expect(c.fake.log.pans[0]!.value).toBeCloseTo(-c.t.audio.maxPan);
    c.listener.position.x = 100;
    c.audio.updateAmbience();
    expect(c.audio.activeAmbience).toEqual([]);
    expect(c.fake.log.stopped).toBe(c.fake.log.started);
    const started = c.fake.log.started;
    for (let i = 0; i < 10; i++) c.audio.updateAmbience();
    expect(c.fake.log.started).toBe(started);
    c.audio.dispose();
  });

  it('szyna mnoży gain przez master i efekty; pauza i zawieszony kontekst zatrzymują wszystkie pętle', () => {
    const c = setup();
    c.setVolume(0.5, 0.25);
    c.audio.setAmbience([source()]);
    c.audio.updateAmbience();
    expect(c.fake.log.gains[0]!.value).toBeCloseTo(
      c.t.audio.masterGain * 0.5 * 0.25,
    );
    expect(c.fake.log.gains[1]!.value).toBe(c.t.audio.ambienceGain);
    c.audio.updateAmbience(true);
    expect(c.audio.activeAmbience).toEqual([]);
    expect(c.fake.log.stopped).toBe(c.fake.log.started);
    c.audio.updateAmbience(false);
    expect(c.audio.activeAmbience).toHaveLength(1);
    c.fake.ctx.state = 'suspended';
    c.audio.updateAmbience();
    expect(c.audio.activeAmbience).toEqual([]);
    c.audio.dispose();
  });

  it.each(ambienceKindSchema.options)(
    '%s ma graf, który setAmbience(null) i dispose całkowicie sprzątają',
    (kind) => {
      const c = setup();
      c.audio.setAmbience([{ ...source(), kind }]);
      c.audio.updateAmbience();
      expect(c.audio.activeAmbience).toHaveLength(1);
      expect(c.fake.log.started).toBeGreaterThan(0);
      c.audio.setTrainPass(0.5, c.t.hub);
      c.audio.updateAmbience();
      c.audio.setAmbience(null);
      expect(c.audio.activeAmbience).toEqual([]);
      expect(c.fake.log.stopped).toBe(c.fake.log.started);
      // Pozostaje wyłącznie wspólny master AudioSystem.
      expect(c.fake.log.disconnected).toBe(c.fake.log.nodes - 1);
      c.audio.setAmbience([{ ...source(), kind }]);
      c.audio.updateAmbience();
      c.audio.dispose();
      expect(c.fake.log.stopped).toBe(c.fake.log.started);
      expect(c.audio.activeAmbience).toEqual([]);
      const started = c.fake.log.started;
      c.audio.updateAmbience();
      expect(c.fake.log.started).toBe(started);
      for (const buffer of c.fake.log.buffers)
        expect(buffer.every(Number.isFinite)).toBe(true);
    },
  );

  it('spadek napięcia ścisza generator, ekrany, jukebox i radio proporcjonalnie, ogień i tłum zostają', () => {
    const c = setup();
    const kinds = [
      'generator',
      'screens',
      'jukebox',
      'radio',
      'fire',
      'crowd',
    ] as const;
    c.audio.setAmbience(kinds.map((kind) => ({ ...source(), kind })));
    const gains = () =>
      Object.fromEntries(
        c.audio.activeAmbience.map(({ kind, gain }) => [kind, gain]),
      );
    c.audio.updateAmbience();
    const full = gains();
    c.audio.setPowerLevel(0.25);
    c.audio.updateAmbience();
    const dimmed = gains();
    for (const kind of ['generator', 'screens', 'jukebox', 'radio'] as const)
      expect(dimmed[kind]).toBeCloseTo(full[kind]! * 0.25);
    for (const kind of ['fire', 'crowd'] as const)
      expect(dimmed[kind]).toBeCloseTo(full[kind]!);
    c.audio.setPowerLevel(1);
    c.audio.updateAmbience();
    expect(gains().radio).toBeCloseTo(full.radio!);
    c.audio.dispose();
  });

  it('dudnienie narasta i cichnie, przechodzi z zachodu na wschód i sprząta graf po przejeździe', () => {
    const c = setup();
    c.audio.setAmbience([]);
    c.audio.setTrainPass(0, c.t.hub);
    c.audio.updateAmbience();
    expect(c.fake.log.pans[0]!.value).toBe(-c.t.audio.maxPan);
    const trainGain = c.fake.log.gains[2]!;
    expect(trainGain.value).toBe(0);
    c.audio.setTrainPass(0.5, c.t.hub);
    c.audio.updateAmbience();
    expect(trainGain.value).toBe(c.t.hub.trainGain);
    c.audio.setTrainPass(1, c.t.hub);
    c.audio.updateAmbience();
    expect(trainGain.value).toBeCloseTo(0);
    expect(c.fake.log.pans[0]!.value).toBe(c.t.audio.maxPan);
    c.audio.setTrainPass(null, c.t.hub);
    c.audio.updateAmbience();
    expect(c.fake.log.stopped).toBe(c.fake.log.started);
    c.audio.dispose();
  });

  it('brak Web Audio jest obsłużony bez wyjątku', () => {
    const audio = new AudioSystem(new EventBus(), loadSfx(sfx), {
      createContext: () => null,
      tuning,
      masterVolume: () => 1,
    });
    audio.setAmbience([source()]);
    audio.updateAmbience();
    audio.setAmbience(null);
    audio.dispose();
    expect(audio.activeAmbience).toEqual([]);
  });
});

describe('pociąg w kryjówce', () => {
  it('harmonogram jest deterministyczny dla seeda, mieści się w zakresach i daje jeden szczyt', () => {
    function schedule(seed: string) {
      const bus = new EventBus(),
        passes: number[] = [],
        peaks: number[] = [];
      let time = 0;
      bus.on('hub_train_passed', ({ durationS }) => {
        expect(durationS).toBe(tuning.hub.trainDurationS);
        passes.push(time);
      });
      const train = new HubTrain(new Rng(seed), tuning.hub, bus);
      train.step(0);
      train.step(-1);
      for (let i = 0; i < 60 * 450; i++) {
        time = (i + 1) / 60;
        if (train.step(1 / 60)) peaks.push(time);
      }
      return { passes, peaks };
    }
    const a = schedule('metro');
    expect(a).toEqual(schedule('metro'));
    expect(a.passes).not.toEqual(schedule('other').passes);
    expect(a.passes[0]).toBeGreaterThanOrEqual(tuning.hub.trainFirstS.min);
    expect(a.passes[0]).toBeLessThanOrEqual(
      tuning.hub.trainFirstS.max + 1 / 60,
    );
    for (let i = 1; i < a.passes.length; i++) {
      const interval = a.passes[i]! - a.passes[i - 1]!;
      expect(interval).toBeGreaterThanOrEqual(tuning.hub.trainIntervalS.min);
      expect(interval).toBeLessThanOrEqual(
        tuning.hub.trainIntervalS.max + 1 / 60,
      );
    }
    expect(a.peaks.length).toBe(a.passes.length);
    expect(a.peaks[0]! - a.passes[0]!).toBeCloseTo(
      tuning.hub.trainDurationS / 2,
      1,
    );
  });

  it('hub train emituje zdarzenie, szczyt wywołuje słaby wstrząs i pulę pyłu; dispose wyrejestrowuje komendę', () => {
    const bus = new EventBus(),
      commands = new CommandRegistry(),
      parent = new Group();
    let passes = 0,
      shakes = 0;
    bus.on('hub_train_passed', () => passes++);
    bus.on('camera_shake', ({ intensity }) => {
      expect(intensity).toBeLessThan(tuning.vfx.explosionShakeIntensity);
      shakes++;
    });
    const ctx = {
      bus,
      commands,
      tuning,
      rng: new Rng('cmd'),
      loop: { paused: false },
    } as unknown as GameContext;
    const soundscape = new HubSoundscape(ctx, parent, loadHubLayout(hideout));
    expect(commands.execute('hub train extra')).toContain('Użycie');
    expect(passes).toBe(0);
    expect(commands.execute('hub train')).toContain('Pociąg');
    expect(passes).toBe(1);
    for (let i = 0; i < 220; i++) soundscape.step(1 / 60, { x: 0, y: 1, z: 0 });
    soundscape.render(0.5);
    expect(shakes).toBe(1);
    expect(parent.getObjectByName('hub-train-dust')).toHaveProperty(
      'count',
      tuning.hub.trainDustCount,
    );
    soundscape.dispose();
    expect(parent.children).toHaveLength(0);
    expect(commands.execute('hub train')).toContain('Nieznana');
  });

  it('otwarta stacja przełącza audio w tryb pauzy, zamknięcie wznawia', () => {
    const c = setup();
    const ctx = {
      bus: new EventBus(),
      commands: new CommandRegistry(),
      tuning: c.t,
      rng: new Rng('suspend'),
      loop: { paused: false },
      audio: c.audio,
    } as unknown as GameContext;
    const soundscape = new HubSoundscape(
      ctx,
      new Group(),
      loadHubLayout(hideout),
    );
    ctx.commands!.execute('hub train');
    for (let i = 0; i < 210; i++) soundscape.step(1 / 60, { x: 0, y: 1, z: 0 });
    soundscape.render(0.5);
    expect(c.audio.activeAmbience.length).toBeGreaterThan(0);
    soundscape.render(0.5, true);
    expect(c.audio.activeAmbience).toEqual([]);
    expect(c.fake.log.stopped).toBe(c.fake.log.started);
    soundscape.render(0.5, false);
    expect(c.audio.activeAmbience.length).toBeGreaterThan(0);
    soundscape.dispose();
    c.audio.dispose();
  });

  it('pył używa stałej puli, jest deterministyczny i znika po czasie życia', () => {
    const layout = loadHubLayout(hideout);
    const a = new TrainDust(new Rng('dust'), tuning.hub, layout),
      b = new TrainDust(new Rng('dust'), tuning.hub, layout);
    const particles = [...a.particles];
    a.burst({ x: 0, y: 1, z: 0 });
    b.burst({ x: 0, y: 1, z: 0 });
    a.step(1 / 60);
    b.step(1 / 60);
    expect(a.particles).toEqual(b.particles);
    a.burst({ x: 0, y: 1, z: 0 });
    expect(a.particles.every((p, i) => p === particles[i])).toBe(true);
    a.step(tuning.hub.trainDustLifeS + 1);
    expect(a.particles.every((p) => p.age >= tuning.hub.trainDustLifeS)).toBe(
      true,
    );
  });
});

it('purr: 25 Hz szumu lowpass, ruch ?r?d?a bez restartu, cisza poza zasi?giem i przy pauzie', () => {
  const { audio, fake, listener, t } = setup();
  const profile = t.audio.ambienceProfiles.purr;
  audio.setAmbience([
    {
      kind: 'purr',
      position: { x: 0, y: 0, z: 0 },
      radiusM: profile.radiusM,
      gain: profile.gain,
    },
  ]);
  audio.updateAmbience();
  expect(audio.activeAmbience).toEqual([{ kind: 'purr', gain: profile.gain }]);
  expect(fake.log.oscillators.at(-1)!.frequency.value).toBe(25);
  expect(fake.log.filters.at(-1)!.type).toBe('lowpass');
  expect(fake.log.filters.at(-1)!.frequency.value).toBe(profile.filterHz);
  const started = fake.log.started;
  audio.updateAmbienceSource(0, { x: 1, y: 0, z: 0 }, profile.gain);
  audio.updateAmbience();
  expect(fake.log.started).toBe(started);
  expect(audio.activeAmbience[0]!.gain).toBeLessThan(profile.gain);
  expect(fake.log.pans.at(-1)!.value).toBeGreaterThan(0);
  listener.position.x = 4;
  audio.updateAmbience();
  expect(audio.activeAmbience).toEqual([]);
  listener.position.x = 1;
  audio.updateAmbienceSource(0, { x: 1, y: 0, z: 0 }, 0);
  audio.updateAmbience();
  expect(audio.activeAmbience).toEqual([]);
  audio.updateAmbienceSource(0, { x: 1, y: 0, z: 0 }, profile.gain);
  audio.updateAmbience();
  expect(audio.activeAmbience).toHaveLength(1);
  audio.updateAmbience(true);
  expect(audio.activeAmbience).toEqual([]);
  audio.dispose();
  expect(fake.log.stopped).toBe(fake.log.started);
});
