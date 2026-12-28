import { describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { AudioSystem } from '../../src/audio/audioSystem';
import { AmbienceSynth } from '../../src/audio/ambienceSynth';
import { loadLoops } from '../../src/audio/loops';
import { loadSfx } from '../../src/audio/sfxSchema';
import { materialSurface, surfaceAt } from '../../src/audio/surfaces';
import type { AudioBackend } from '../../src/audio/synth';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { PlayerFootsteps } from '../../src/player/footsteps';
import type { PlayerState } from '../../src/player/playerController';
import sfxData from '../../src/data/audio/sfx.json';
import uiSamples from '../../src/data/audio/uiSamples.json';
import recordings from '../../tools/audio/elevenlabs.json';

const def = loadSfx(sfxData);
const loops = loadLoops();
const flush = () => new Promise((r) => setTimeout(r, 0));

function fakeContext() {
  const gains: { value: number }[] = [];
  const sources: {
    buffer: { file: string } | null;
    loop: boolean;
    loopStart: number;
    loopEnd: number;
    offset: number;
    stopped: boolean;
    playbackRate: { value: number };
  }[] = [];
  const param = (value = 0) => {
    const p = {
      value,
      setValueAtTime: (v: number) => ((p.value = v), p),
      setTargetAtTime: (v: number) => ((p.value = v), p),
      linearRampToValueAtTime: () => p,
      exponentialRampToValueAtTime: () => p,
      cancelScheduledValues: () => p,
    };
    return p;
  };
  const node = () => ({ connect: () => {}, disconnect: () => {} });
  const ctx = {
    currentTime: 0,
    state: 'running',
    sampleRate: 8000,
    destination: node(),
    createGain: () => {
      const gain = param(1);
      gains.push(gain);
      return { ...node(), gain };
    },
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createOscillator: () => ({
      ...node(),
      type: 'sine',
      frequency: param(),
      start: () => {},
      stop: () => {},
    }),
    createBufferSource: () => {
      const s = {
        ...node(),
        buffer: null as { file: string } | null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        offset: 0,
        stopped: false,
        playbackRate: param(1),
        start: (_at?: number, offset = 0) => {
          s.offset = offset;
        },
        stop: () => {
          s.stopped = true;
        },
      };
      sources.push(s);
      return s;
    },
    createBuffer: (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { duration: 1, length, getChannelData: () => data };
    },
    decodeAudioData: async (bytes: ArrayBuffer) => ({
      duration: 20,
      file: new TextDecoder().decode(bytes),
    }),
    resume: async () => {},
  };
  return { ctx, gains, sources };
}

type Load = (file: string) => Promise<ArrayBuffer>;
const encoded: Load = async (file) => new TextEncoder().encode(file).buffer;

function setup(load: Load = encoded, scope?: 'hub' | 'mission') {
  const bus = new EventBus();
  const fake = fakeContext();
  const loadSample = vi.fn(load);
  const places = new Map([[7, { x: 3, y: 0, z: 0 }]]);
  const audio = new AudioSystem(bus, def, {
    createContext: () => fake.ctx as unknown as AudioBackend,
    tuning,
    masterVolume: () => 1,
    listener: () => ({ position: { x: 0, y: 0, z: 0 }, yaw: 0 }),
    locate: (id) => places.get(id) ?? null,
    loadSample,
    ...(scope ? { scope } : {}),
  });
  bus.emit('entity_spawned', { id: 1, kind: 'player' });
  return { bus, audio, fake, loadSample };
}
const at = { x: 1, y: 0, z: 0 };
const fire = { kind: 'fire', position: at, radiusM: 10 } as const;

describe('pliki nagrań', () => {
  it('pętle i dźwięki interfejsu istnieją w public/assets/sfx', () => {
    const files = [
      ...Object.values(loops.ambience).map((l) => l!.file),
      ...Object.values(loops.voices).map((l) => l.file),
      ...Object.values(uiSamples)
        .flat()
        .map((s) => s.file),
    ];
    for (const file of files)
      expect(existsSync(`public/assets/sfx/${file}`), file).toBe(true);
  });

  it('zapowiedzi zaczynają się od razu i nie są przesterowane (pomiar z budowania)', () => {
    const measured: Record<
      string,
      (typeof recordings.measured)[keyof typeof recordings.measured]
    > = recordings.measured;
    const warnings = Object.entries(def.sounds).filter(
      ([name, s]) =>
        (name.startsWith('telegraph') || name === 'blinkArrive') && s.samples,
    );
    expect(warnings.length).toBeGreaterThan(40);
    for (const [, sound] of warnings)
      for (const file of sound.samples!) {
        const m = measured[file]!;
        expect(m.on, file).toBeLessThanOrEqual(10);
        // Najgłośniejsze 20 ms z pierwszych 50 ms: najwyżej 9 dB pod szczytem całego nagrania.
        expect(m.first50, file).toBeGreaterThanOrEqual(-9);
        expect(m.clip, file).toBeLessThanOrEqual(2);
      }
  });
});

describe('wczytywanie próbek', () => {
  it('scena wczytuje z góry tylko swój zestaw, a resztę przy pierwszym użyciu', async () => {
    const { audio, loadSample, fake } = setup(encoded, 'hub');
    audio.play('kill');
    await flush();
    const files = () => loadSample.mock.calls.map(([f]) => f);
    expect(files()).toContain('hub_bell_1.mp3');
    expect(files()).not.toContain('telegraph_4.mp3');
    const before = fake.sources.length;
    audio.play('telegraph');
    expect(fake.sources.slice(before).every((s) => !s.buffer?.file)).toBe(true);
    await flush();
    expect(files()).toContain('telegraph_4.mp3');
    fake.ctx.currentTime = 1;
    audio.play('telegraph');
    expect(fake.sources.at(-1)!.buffer?.file).toMatch(/^telegraph_/);
  });

  it('pobiera naraz najwyżej sampleParallel plików', async () => {
    let open = 0;
    let most = 0;
    const { audio } = setup(async (file) => {
      open++;
      most = Math.max(most, open);
      await Promise.resolve();
      open--;
      return encoded(file);
    });
    audio.play('kill');
    await flush();
    expect(most).toBe(tuning.audio.sampleParallel);
    expect(audio.loadedSamples).toBeGreaterThan(400);
  });
});

describe('nagrane pętle otoczenia', () => {
  it('wczytuje tylko rodzaje sceny i zapętla między marginesami', async () => {
    const synth = vi.spyOn(AmbienceSynth.prototype, 'create');
    const { audio, fake, loadSample } = setup();
    audio.setAmbience([fire]);
    await audio.prepareAmbience();
    const loaded = loadSample.mock.calls
      .map(([f]) => f)
      .filter((f) => f.startsWith('loop_'));
    expect(loaded).toEqual(['loop_fire.mp3']);
    audio.updateAmbience();
    const source = fake.sources.find(
      (s) => s.buffer?.file === 'loop_fire.mp3',
    )!;
    const margin = tuning.audio.loopMarginS;
    expect(source.loop).toBe(true);
    expect(source.loopStart).toBe(margin);
    expect(source.loopEnd).toBeCloseTo(margin + loops.ambience.fire!.lengthS);
    expect(source.offset).toBeGreaterThanOrEqual(margin);
    expect(source.offset).toBeLessThanOrEqual(source.loopEnd);
    expect(synth).not.toHaveBeenCalled();
    audio.dispose();
    expect(source.stopped).toBe(true);
    synth.mockRestore();
  });

  it('bez pliku gra synteza', async () => {
    const synth = vi.spyOn(AmbienceSynth.prototype, 'create');
    const { audio } = setup(() => Promise.reject(new Error('404')));
    audio.setAmbience([fire]);
    await audio.prepareAmbience();
    audio.updateAmbience();
    expect(synth).toHaveBeenCalledOnce();
    expect(audio.activeAmbience).toHaveLength(1);
    synth.mockRestore();
  });

  it('spóźnione nagranie zastępuje syntezę z przenikaniem', async () => {
    let release = (): void => {};
    const gate = new Promise<void>((r) => (release = r));
    const { audio, fake } = setup(async (file) => {
      if (file === 'loop_fire.mp3') await gate;
      return encoded(file);
    });
    audio.setAmbience([fire]);
    audio.updateAmbience();
    const isFire = (s: (typeof fake.sources)[number]) =>
      s.buffer?.file === 'loop_fire.mp3';
    expect(fake.sources.some(isFire)).toBe(false);
    const synth = fake.sources.filter((s) => s.loop);
    expect(synth.length).toBeGreaterThan(0);
    release();
    await flush();
    audio.updateAmbience();
    expect(fake.sources.some(isFire)).toBe(true);
    expect(synth.every((s) => !s.stopped)).toBe(true);
    fake.ctx.currentTime = tuning.audio.loopFadeS + 0.1;
    audio.updateAmbience();
    expect(synth.every((s) => s.stopped)).toBe(true);
    audio.dispose();
  });
});

describe('pętle ostrza i drona', () => {
  it('ostrze buczy w ręku, milknie po rzucie i schowaniu', async () => {
    const { audio, bus, fake } = setup();
    audio.play('kill');
    audio.setBladeHeld(true);
    audio.updateVoices();
    await flush();
    audio.updateVoices();
    expect(audio.activeVoiceLoops).toEqual(['blade']);
    const source = fake.sources.find(
      (s) => s.buffer?.file === 'loop_blade.mp3',
    )!;
    bus.emit('melee_swing', { attacker: 1, stage: 1 });
    audio.updateVoices();
    fake.ctx.currentTime = tuning.audio.bladeHum.swingS / 2;
    audio.updateVoices();
    expect(source.playbackRate.value).toBeCloseTo(
      tuning.audio.bladeHum.swingRate,
    );
    bus.emit('held_item_changed', { owner: 1, held: 'gun', weapon: 'pistol' });
    audio.updateVoices();
    expect(audio.activeVoiceLoops).toEqual([]);
    expect(source.stopped).toBe(true);
  });

  it('silnik gra tylko z drona w zasięgu i kończy się z jego zniknięciem', async () => {
    const { audio, bus } = setup();
    audio.play('kill');
    bus.emit('entity_spawned', { id: 7, kind: 'drone' });
    bus.emit('entity_spawned', { id: 8, kind: 'drone' });
    audio.updateVoices();
    await flush();
    audio.updateVoices();
    expect(audio.activeVoiceLoops).toEqual(['drone']);
    bus.emit('entity_despawned', { id: 7 });
    audio.updateVoices();
    expect(audio.activeVoiceLoops).toEqual([]);
  });
});

describe('nowe zdarzenia', () => {
  it('krok bierze brzmienie z podłoża pod stopami', () => {
    const { audio, bus } = setup();
    audio.setFloors([
      {
        position: { x: 0, y: -0.5, z: 0 },
        size: { x: 4, y: 1, z: 4 },
        material: 'steel_grating',
      },
      {
        position: { x: 10, y: -0.5, z: 0 },
        size: { x: 4, y: 1, z: 4 },
        material: 'boardwalk_planks',
      },
    ]);
    for (const [i, x] of [0, 10, 30].entries()) {
      vi.spyOn(audio, 'play');
      bus.emit('player_footstep', {
        id: 1,
        point: { x, y: 0, z: 0 },
        speed: 7,
      });
      expect(vi.mocked(audio.play).mock.calls.at(-1)![0]).toBe(
        ['step_metal', 'step_wood', 'step_concrete'][i],
      );
    }
    expect(materialSurface('canal_water').surface).toBe('water');
    expect(materialSurface('run28_carpet').level).toBeLessThan(1);
    expect(surfaceAt([], at).surface).toBe('concrete');
  });

  it('kroki idą co odstęp zależny od prędkości, a w powietrzu i ślizgu milkną', () => {
    const bus = new EventBus();
    const step = vi.fn();
    bus.on('player_footstep', step);
    const feet = new PlayerFootsteps(tuning, 1, bus);
    const state = {
      position: { x: 0, y: 0.9, z: 0 },
      velocity: { x: 7, y: 0, z: 0 },
      height: 1.8,
      grounded: true,
      sliding: false,
      dashS: 0,
    } as PlayerState;
    const run = (patch: Partial<PlayerState>, seconds: number) => {
      step.mockClear();
      for (let i = 0; i < seconds * 60; i++)
        feet.update(1 / 60, { ...state, ...patch });
      return step.mock.calls.length;
    };
    const walk = run({}, 10);
    expect(walk).toBeGreaterThanOrEqual(28);
    expect(walk).toBeLessThanOrEqual(32);
    expect(run({ velocity: { x: 11, y: 0, z: 0 } }, 10)).toBeLessThan(40);
    expect(run({ grounded: false }, 2)).toBe(0);
    expect(run({ sliding: true }, 2)).toBe(0);
    expect(step).not.toHaveBeenCalled();
  });

  it('tarcza, zauważenie, implant i boss mają własne dźwięki', () => {
    const { audio, bus } = setup();
    const play = vi.spyOn(audio, 'play').mockReturnValue(true);
    bus.emit('enemy_shield_hit', { id: 7, point: at });
    bus.emit('enemy_alerted', { id: 7, point: at });
    bus.emit('implant_acquired', {
      id: 'x',
      rarity: 'common',
      source: 'reward',
    });
    bus.emit('boss_blink', { id: 7, phase: 'out', point: at });
    bus.emit('boss_blink', { id: 7, phase: 'in', point: at });
    expect(play.mock.calls.map(([name]) => name)).toEqual([
      'shieldHit',
      'enemyAlert',
      'implant',
      'bossBlinkOut',
      'bossBlinkIn',
    ]);
  });

  it('zmiana broni gra dopiero, gdy przedmiot w ręku naprawdę się zmieni', () => {
    const { audio, bus } = setup();
    const play = vi.spyOn(audio, 'play').mockReturnValue(true);
    const hold = (weapon: string) =>
      bus.emit('weapon_switched', { owner: 1, weapon, slot: 0 });
    hold('pistol');
    hold('pistol');
    expect(play).not.toHaveBeenCalled();
    hold('rifle');
    expect(play).toHaveBeenCalledWith('weaponSwitch', { point: null });
    expect(play).toHaveBeenCalledOnce();
  });
});
