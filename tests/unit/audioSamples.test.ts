import { describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { AudioSystem } from '../../src/audio/audioSystem';
import { loadSfx } from '../../src/audio/sfxSchema';
import type { AudioBackend } from '../../src/audio/synth';
import sfxData from '../../src/data/audio/sfx.json';

const def = loadSfx(sfxData);

/** Atrapa Web Audio z dekodowaniem próbek; liczy oscylatory i źródła buforów. */
function fakeContext(decode = true) {
  const log = {
    oscillators: 0,
    bufferSources: [] as { buffer: unknown }[],
    gains: [] as { value: number }[],
  };
  const param = () => {
    const p = {
      value: 0,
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
  const node = () => ({
    connect: () => undefined,
    disconnect: () => undefined,
  });
  const source = () => ({
    ...node(),
    start: () => undefined,
    stop: () => undefined,
  });
  const ctx = {
    currentTime: 0,
    state: 'running',
    sampleRate: 8000,
    destination: node(),
    createGain: () => {
      const gain = param();
      log.gains.push(gain);
      return { ...node(), gain };
    },
    createOscillator: () => {
      log.oscillators++;
      return { ...source(), type: 'sine', frequency: param() };
    },
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createBufferSource: () => {
      const s = {
        ...source(),
        buffer: null,
        loop: false,
        playbackRate: param(),
      };
      log.bufferSources.push(s);
      return s;
    },
    createBuffer: (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createStereoPanner: () => ({ ...node(), pan: param() }),
    resume: async () => undefined,
    ...(decode
      ? {
          decodeAudioData: async (data: ArrayBuffer) => ({
            duration: 0.5,
            tag: new TextDecoder().decode(data),
          }),
        }
      : {}),
  };
  return { ctx: ctx as unknown as AudioBackend, log };
}

function setup(decode = true) {
  const bus = new EventBus();
  const fake = fakeContext(decode);
  const loadSample = vi.fn(
    async (file: string) => new TextEncoder().encode(file).buffer,
  );
  const audio = new AudioSystem(bus, def, {
    createContext: () => fake.ctx,
    tuning: structuredClone(tuning),
    masterVolume: () => 1,
    seed: 'samples',
    loadSample,
  });
  bus.emit('entity_spawned', { id: 1, kind: 'player' });
  return { bus, audio, fake, loadSample };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

describe('nagrane próbki dźwięków', () => {
  it('każdy plik próbki z sfx.json istnieje w public/assets/sfx', () => {
    const files = Object.values(def.sounds).flatMap((s) => s.samples ?? []);
    expect(files.length).toBeGreaterThan(50);
    for (const file of files)
      expect(existsSync(`public/assets/sfx/${file}`), file).toBe(true);
  });

  it('wyrównanie głośności wskazuje tylko istniejące próbki i działa', async () => {
    for (const [name, s] of Object.entries(def.sounds))
      for (const file of Object.keys(s.sampleGains ?? {}))
        expect(s.samples, name).toContain(file);
    const { audio, fake } = setup();
    audio.play('shot_smg');
    await flush();
    audio.play('shot_smg');
    const { tag } = fake.log.bufferSources.at(-1)?.buffer as { tag: string };
    const smg = def.sounds.shot_smg!;
    expect(fake.log.gains.at(-1)?.value).toBeCloseTo(
      smg.volume * tuning.audio.sampleGain * smg.sampleGains![tag]!,
    );
  });

  it('przed wczytaniem gra syntezą, po wczytaniu próbką', async () => {
    const { audio, fake, loadSample } = setup();
    expect(audio.play('kill')).toBe(true);
    expect(fake.log.oscillators).toBeGreaterThan(0);
    await flush();
    expect(loadSample).toHaveBeenCalledWith('kill_1.mp3');
    expect(audio.loadedSamples).toBe(loadSample.mock.calls.length);
    const before = fake.log.oscillators;
    expect(audio.play('kill')).toBe(true);
    expect(fake.log.oscillators).toBe(before);
    const last = fake.log.bufferSources.at(-1)?.buffer as { tag: string };
    expect(def.sounds.kill!.samples).toContain(last.tag);
  });

  it('bez dekodera zostaje synteza', async () => {
    const { audio, loadSample } = setup(false);
    audio.play('kill');
    await flush();
    expect(loadSample).not.toHaveBeenCalled();
    expect(audio.loadedSamples).toBe(0);
  });

  it('nieudane pobranie nie psuje odtwarzania', async () => {
    const bus = new EventBus();
    const fake = fakeContext();
    const audio = new AudioSystem(bus, def, {
      createContext: () => fake.ctx,
      tuning: structuredClone(tuning),
      masterVolume: () => 1,
      loadSample: () => Promise.reject(new Error('404')),
    });
    await flush();
    expect(audio.play('kill')).toBe(true);
    expect(audio.loadedSamples).toBe(0);
  });

  it('łuk sygnalizuje pełny naciąg i zwolnienie różnymi dźwiękami', () => {
    const { bus, audio } = setup();
    const play = vi.spyOn(audio, 'play').mockReturnValue(true);
    const shot = { weapon: 'pulseBow', owner: 1 };
    for (const progress of [0.5, 1, 0])
      bus.emit('weapon_draw', { ...shot, progress, perfect: progress === 1 });
    bus.emit('weapon_fired', shot);
    expect(play.mock.calls.map(([id]) => id)).toEqual([
      'bow_ready',
      'shot_pulseBow',
    ]);
    audio.dispose();
  });

  it('strzał i moc gracza wybierają dźwięk po id broni i mocy', () => {
    const { bus, audio } = setup();
    const play = vi.spyOn(audio, 'play').mockReturnValue(true);
    for (const weapon of [
      'pistol',
      'ar19',
      'ak94',
      'augA9',
      'scarX',
      'famasF3',
      'acrX',
      'm260',
      'qbz195',
      'svd30',
      'halny',
      'sg8',
      'pm45',
      'r90',
      'clusterLauncher',
      'blaster',
      'nowa',
    ])
      bus.emit('weapon_fired', { weapon, owner: 1 });
    for (const power of ['grab', 'push', 'nowa'])
      bus.emit('power_used', { power, user: 1 });
    bus.emit('execute_performed', {
      attacker: 1,
      target: 2,
      point: { x: 0, y: 0, z: 0 },
    });
    expect(play.mock.calls.map((c) => c[0])).toEqual([
      'shot_pistol',
      'shot_ar19',
      'shot_ak94',
      'shot_augA9',
      'shot_scarX',
      'shot_famasF3',
      'shot_acrX',
      'shot_m260',
      'shot_qbz195',
      'shot_svd30',
      'shot_halny',
      'shot_sg8',
      'shot_pm45',
      'shot_r90',
      'shot_grenade',
      'blasterShot',
      'blasterShot',
      'power_grab',
      'push',
      'push',
      'execute',
    ]);
  });
});
