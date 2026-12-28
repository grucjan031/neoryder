import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { AudioSystem } from '../../src/audio/audioSystem';
import { MusicSystem } from '../../src/audio/music';
import type { MusicTimer } from '../../src/audio/music';
import { loadMusic } from '../../src/audio/musicSchema';
import { loadSfx } from '../../src/audio/sfxSchema';
import type { AudioBackend } from '../../src/audio/synth';
import musicData from '../../src/data/audio/music.json';
import sfxData from '../../src/data/audio/sfx.json';

interface FakeNode {
  connected: boolean;
  onended?: () => void;
  [key: string]: unknown;
}

/** Atrapa Web Audio śledząca odpięcie węzłów i zakończenie źródeł. */
function fakeContext(state = 'running') {
  const nodes: FakeNode[] = [];
  const sources: FakeNode[] = [];
  let starts = 0;
  const param = (value = 0) => {
    const p = {
      value,
      setValueAtTime: (v: number) => {
        p.value = v;
        return p;
      },
      linearRampToValueAtTime: () => p,
      exponentialRampToValueAtTime: () => p,
      cancelScheduledValues: () => p,
    };
    return p;
  };
  const node = (extra: object = {}): FakeNode => {
    const n: FakeNode = {
      connected: true,
      connect: () => undefined,
      disconnect: () => {
        n.connected = false;
      },
      ...extra,
    };
    nodes.push(n);
    return n;
  };
  const source = (extra: object = {}) => {
    const n = node({
      start: () => {
        starts++;
      },
      stop: () => undefined,
      ...extra,
    });
    sources.push(n);
    return n;
  };
  const ctx = {
    currentTime: 0,
    state,
    sampleRate: 8000,
    destination: {},
    createGain: () => node({ gain: param(1) }),
    createStereoPanner: () => node({ pan: param() }),
    createOscillator: () =>
      source({ type: 'sine', frequency: param(440), detune: param() }),
    createBiquadFilter: () =>
      node({ type: 'lowpass', frequency: param(), Q: param() }),
    createBufferSource: () =>
      source({ buffer: null, loop: false, playbackRate: param(1) }),
    createBuffer: (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    resume: async () => undefined,
    decodeAudioData: async () => ({ duration: 90 }),
    close: async () => undefined,
  };
  return {
    ctx: ctx as unknown as AudioBackend & { currentTime: number },
    nodes,
    sources,
    starts: () => starts,
  };
}

function setupAudio(fake = fakeContext()) {
  let created = 0;
  const audio = new AudioSystem(new EventBus(), loadSfx(sfxData), {
    createContext: () => {
      created++;
      return fake.ctx;
    },
    tuning: structuredClone(tuning),
    masterVolume: () => 1,
    listener: () => ({ position: { x: 0, y: 1.6, z: 0 }, yaw: 0 }),
    seed: 'fixes',
  });
  return { audio, fake, created: () => created };
}

describe('AudioSystem: sprzątanie głosów', () => {
  it('po zakończeniu głosu odpina jego węzły od mastera', () => {
    const { audio, fake } = setupAudio();
    audio.play('kill', { point: { x: 3, y: 1, z: -3 } });
    const count = fake.nodes.length;
    expect(count).toBeGreaterThan(2);
    fake.ctx.currentTime = 30;
    expect(audio.activeVoices).toBe(0);
    for (const s of fake.sources) s.onended?.();
    // Jedynym połączonym węzłem zostaje wspólny master (pierwszy utworzony).
    expect(fake.nodes.filter((n) => n.connected)).toEqual([fake.nodes[0]]);
  });

  it('kradzież głosu odpina węzły ukradzionego głosu', () => {
    const { audio, fake } = setupAudio();
    const max = tuning.audio.maxVoices;
    for (let i = 0; i < max; i++) audio.play('kill');
    const before = fake.nodes.filter((n) => !n.connected).length;
    audio.play('kill');
    expect(fake.nodes.filter((n) => !n.connected).length).toBeGreaterThan(
      before,
    );
  });

  it('play po dispose nie tworzy nowego kontekstu', () => {
    const { audio, created } = setupAudio();
    audio.play('kill');
    expect(created()).toBe(1);
    audio.dispose();
    expect(audio.play('kill')).toBe(false);
    expect(created()).toBe(1);
  });
});

describe('AudioSystem: dudnienie pociągu bez źródeł ambientu', () => {
  it('zakończenie przejazdu zatrzymuje dźwięk', () => {
    const { audio, fake } = setupAudio();
    audio.setTrainPass(0.5, tuning.hub);
    audio.updateAmbience();
    const started = fake.starts();
    expect(started).toBeGreaterThan(0);
    const playing = fake.sources.filter((s) => s.connected).length;
    audio.setTrainPass(null, tuning.hub);
    audio.updateAmbience();
    expect(fake.sources.filter((s) => s.connected).length).toBeLessThan(
      playing,
    );
  });
});

describe('MusicSystem', () => {
  function manualTimer(): MusicTimer {
    return { set: () => 1, clear: () => undefined };
  }
  async function setupMusic(state: 'calm' | 'combat', fake = fakeContext()) {
    const music = new MusicSystem(loadMusic(musicData), {
      getContext: () => fake.ctx,
      tuning,
      masterVolume: () => 1,
      musicVolume: () => 1,
      timer: manualTimer(),
      loadTrack: async () => new ArrayBuffer(1),
    });
    music.preload(state);
    music.setState(state);
    await new Promise((r) => setTimeout(r, 0));
    music.update();
    return { music, fake };
  }

  it('po skoku czasu pomija zaległe przebiegi zamiast je nadrabiać', async () => {
    const { music, fake } = await setupMusic('calm');
    expect(fake.starts()).toBe(1);
    fake.ctx.currentTime = 100_000;
    music.update();
    // Bieżący przebieg i najwyżej jeden następny, a nie tysiąc zaległych.
    expect(fake.starts()).toBeLessThanOrEqual(4);
  });

  it('nie planuje nagrań przy zawieszonym kontekście', async () => {
    const { fake } = await setupMusic('calm', fakeContext('suspended'));
    expect(fake.starts()).toBe(0);
  });

  it('dispose odpina szyny pętli', async () => {
    const { music, fake } = await setupMusic('calm');
    music.dispose();
    expect(
      fake.nodes.filter((n) => n.connected && !fake.sources.includes(n)).length,
    ).toBeLessThanOrEqual(1);
    expect(fake.nodes[0]!.connected).toBe(false);
  });

  it('zakończony przebieg odpina swoje węzły', async () => {
    const { fake } = await setupMusic('combat');
    const before = fake.nodes.filter((n) => n.connected).length;
    for (const s of fake.sources) s.onended?.();
    expect(fake.nodes.filter((n) => n.connected).length).toBe(before - 2);
  });
});
