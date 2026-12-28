import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { loadSettings } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { MusicSystem } from '../../src/audio/music';
import type { MusicTimer } from '../../src/audio/music';
import { MusicDirector } from '../../src/audio/musicDirector';
import { ALL_MUSIC_LOOPS, loadMusic } from '../../src/audio/musicSchema';
import type { MusicLoopId, MusicState } from '../../src/audio/musicSchema';
import type { AudioBackend } from '../../src/audio/synth';
import acts from '../../src/data/audio/acts.json';
import { actPalettesSchema } from '../../src/audio/musicSchema';
import musicData from '../../src/data/audio/music.json';

it('paleta misji, skradanie, alarm i powrót do szafy', () => {
  const palettes = actPalettesSchema.parse(acts);
  const bus = new EventBus();
  let time = 0;
  const director = new MusicDirector(bus, {
    now: () => time,
    onState: () => {},
  });
  bus.emit('mission_audio', { palette: palettes[2], stealth: true });
  bus.emit('scene_loaded', { sceneId: 'mission' });
  expect(director.state).toBe('stealth');
  bus.emit('alarm_raised', { groupId: 'patrol' });
  expect(director.state).toBe('act2Combat');
  time = 10;
  director.poll();
  expect(director.state).toBe('act2Calm');
  bus.emit('scene_loaded', { sceneId: 'hub' });
  expect(director.state).toBe('calm');
  bus.emit('hub_prop_used', { prop: 'jukebox', kind: 'jukebox' });
  expect(director.state).toBe('calmRain');
  director.dispose();
});

it('kwestia ścisza osobną szynę muzyki i przywraca ją po zamknięciu', async () => {
  const { music, fake, load } = setupMusic();
  await load('calm');
  music.setState('calm');
  music.setRadioActive(true);
  expect(fake.log.gains[1]!.ramps.at(-1)).toEqual({ v: 0.55, t: 0.25 });
  fake.ctx.currentTime = 1;
  music.setRadioActive(false);
  expect(fake.log.gains[1]!.ramps.at(-1)).toEqual({ v: 1, t: 1.6 });
  music.dispose();
});

const clone = (): typeof musicData => structuredClone(musicData);

describe('schemat muzyki', () => {
  it('każdy stan ma nagrania, a wszystkie poza klubem przynajmniej dwa warianty lub własną płytę', () => {
    const { loops } = loadMusic(musicData);
    expect(ALL_MUSIC_LOOPS).toHaveLength(Object.keys(loops).length);
    const single = ALL_MUSIC_LOOPS.filter(
      (id) => loops[id].recordings.length === 1,
    );
    expect(single).toEqual(['calmWaltz', 'club', 'clubCombat']);
    const files = Object.values(musicData.loops).flatMap((l) =>
      l.recordings.map((r) => r.file),
    );
    expect(new Set(files).size).toBe(files.length);
  });

  it('odrzuca błędne dane', () => {
    const bad: ((d: ReturnType<typeof clone>) => void)[] = [
      (d) => {
        d.loops.calm.recordings = [];
      },
      (d) => {
        d.loops.calm.recordings[0]!.file = '../calm.mp3';
      },
      (d) => {
        d.loops.boss.recordings[0]!.gain = 0;
      },
      (d) => {
        d.loops.boss.recordings[0]!.loopEndS = 1;
      },
      (d) => {
        delete (d.loops as Partial<typeof d.loops>).boss;
      },
      (d) => {
        (d.loops.calm as Record<string, unknown>).tracks = [];
      },
      (d) => {
        (d as Record<string, unknown>).nieznane = 1;
      },
      (d) => {
        d.fadeS = 0;
      },
    ];
    for (const mutate of bad) {
      const d = clone();
      mutate(d);
      expect(() => loadMusic(d)).toThrow();
    }
  });
});

describe('MusicDirector', () => {
  function setup(hold = 4) {
    const bus = new EventBus();
    let now = 0;
    const states: MusicState[] = [];
    const director = new MusicDirector(bus, {
      now: () => now,
      onState: (s) => states.push(s),
      combatHoldS: hold,
    });
    bus.emit('entity_spawned', { id: 1, kind: 'player' });
    return {
      bus,
      director,
      states,
      advance: (s: number) => {
        now += s;
        director.poll();
      },
    };
  }
  const hit = (source: number | null, target: number) => ({
    source,
    target,
    amount: 5,
    tags: [],
    point: null,
    dir: null,
    knockback: 0,
    killed: false,
  });

  it('startuje w calm', () => {
    const { states, director } = setup();
    expect(director.state).toBe('calm');
    expect(states).toEqual(['calm']);
  });

  it('fala = walka, a po wave_cleared walka trwa jeszcze czas histerezy', () => {
    const { bus, director, advance } = setup();
    bus.emit('wave_started', { wave: 1, count: 3 });
    expect(director.state).toBe('combat');
    advance(60);
    expect(director.state).toBe('combat');
    bus.emit('wave_cleared', { wave: 1 });
    expect(director.state).toBe('combat');
    advance(3.9);
    expect(director.state).toBe('combat');
    advance(0.2);
    expect(director.state).toBe('calm');
  });

  it('obrażenia z udziałem gracza wydłużają walkę, obce nie', () => {
    const { bus, director, advance } = setup();
    bus.emit('damage_dealt', hit(5, 6));
    expect(director.state).toBe('calm');
    bus.emit('damage_dealt', hit(1, 6));
    expect(director.state).toBe('combat');
    advance(3);
    bus.emit('damage_dealt', hit(7, 1));
    advance(3);
    expect(director.state).toBe('combat');
    advance(1.5);
    expect(director.state).toBe('calm');
  });

  it('boss ma priorytet nad walką i po jego śmierci wraca przez walkę do calm', () => {
    const { bus, director, advance } = setup();
    bus.emit('wave_started', { wave: 1, count: 1 });
    bus.emit('boss_spawned', {
      id: 9,
      name: 'B',
      maxHealth: 100,
      phaseThresholds: [],
    });
    expect(director.state).toBe('boss');
    bus.emit('wave_cleared', { wave: 1 });
    advance(30);
    expect(director.state).toBe('boss');
    bus.emit('enemy_killed', { id: 9, killer: 1, tags: [] });
    expect(director.state).toBe('combat');
    advance(4.1);
    expect(director.state).toBe('calm');
  });

  it('śmierć gracza i koniec runu wyciszają do calm, aż do nowej sceny', () => {
    const { bus, director } = setup();
    bus.emit('boss_spawned', {
      id: 9,
      name: 'B',
      maxHealth: 100,
      phaseThresholds: [],
    });
    bus.emit('player_died', { id: 1 });
    expect(director.state).toBe('calm');
    bus.emit('wave_started', { wave: 2, count: 1 });
    bus.emit('damage_dealt', hit(1, 6));
    expect(director.state).toBe('calm');
    bus.emit('scene_loaded', { sceneId: 'arena' });
    bus.emit('wave_started', { wave: 1, count: 1 });
    expect(director.state).toBe('combat');
  });

  it('override wymusza stan (także off), null wraca do automatu', () => {
    const { bus, director, states } = setup();
    director.setOverride('boss');
    expect(director.state).toBe('boss');
    director.setOverride('off');
    expect(states.at(-1)).toBe('off');
    bus.emit('wave_started', { wave: 1, count: 1 });
    director.setOverride(null);
    expect(director.state).toBe('combat');
  });

  it('szafa grająca włącza utwór ze zdarzenia, także czwartą płytę', () => {
    const { bus, director, states } = setup();
    const use = (track: number) =>
      bus.emit('hub_prop_used', { prop: 'jukebox', kind: 'jukebox', track });
    use(1);
    expect(director.state).toBe('calmRain');
    use(2);
    expect(director.state).toBe('calmDawn');
    use(3);
    expect(director.state).toBe('calmWaltz');
    use(0);
    expect(director.state).toBe('calm');
    use(1);
    expect(states.slice(-2)).toEqual(['calm', 'calmRain']);
  });

  it('inne rekwizyty nie ruszają muzyki, a walka ma pierwszeństwo przed utworem szafy', () => {
    const { bus, director } = setup();
    bus.emit('hub_prop_used', { prop: 'radio', kind: 'radio' });
    expect(director.state).toBe('calm');
    bus.emit('hub_prop_used', { prop: 'jukebox', kind: 'jukebox' });
    bus.emit('wave_started', { wave: 1, count: 1 });
    expect(director.state).toBe('combat');
    bus.emit('wave_cleared', { wave: 1 });
    bus.emit('scene_loaded', { sceneId: 'hub' });
    expect(director.state).toBe('calm');
    expect(director.jukeboxTrack).toBe(0);
  });

  it('dispose odpina słuchaczy', () => {
    const { bus, director } = setup();
    director.dispose();
    bus.emit('wave_started', { wave: 1, count: 1 });
    expect(director.state).toBe('calm');
  });
});

/** Atrapa Web Audio z zapisem planowania nagrań i rampy głośności. */
function fakeContext() {
  const log = {
    starts: [] as number[],
    gains: [] as ReturnType<typeof param>[],
    disconnected: 0,
    destinationConnections: 0,
  };
  function param(initial = 0) {
    const p = {
      value: initial,
      ramps: [] as { v: number; t: number }[],
      setValueAtTime: (v: number) => {
        p.value = v;
        return p;
      },
      linearRampToValueAtTime: (v: number, t: number) => {
        p.ramps.push({ v, t });
        return p;
      },
      exponentialRampToValueAtTime: () => p,
      cancelScheduledValues: () => p,
    };
    return p;
  }
  const destination = {
    connect: () => undefined,
    disconnect: () => undefined,
  };
  const node = () => ({
    connect: (target: unknown) => {
      if (target === destination) log.destinationConnections++;
    },
    disconnect: () => {
      log.disconnected++;
    },
  });
  const source = () => ({
    ...node(),
    start: (t: number) => {
      log.starts.push(t);
    },
    stop: () => undefined,
  });
  const ctx = {
    currentTime: 0,
    state: 'running',
    sampleRate: 8000,
    destination,
    createGain: () => {
      const gain = param(1);
      log.gains.push(gain);
      return { ...node(), gain };
    },
    createOscillator: () => ({
      ...source(),
      type: 'sine',
      frequency: param(440),
      detune: param(0),
    }),
    createBiquadFilter: () => ({
      ...node(),
      type: 'lowpass',
      frequency: param(),
      Q: param(),
    }),
    createBufferSource: () => ({
      ...source(),
      buffer: null,
      loop: false,
      playbackRate: param(1),
    }),
    createBuffer: (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    createStereoPanner: () => ({ ...node(), pan: param(0) }),
    decodeAudioData: async () => ({ duration: 90 }),
    resume: async () => undefined,
  };
  return { ctx: ctx as unknown as AudioBackend & { currentTime: number }, log };
}

function manualTimer() {
  const handles = new Map<number, () => void>();
  let next = 1;
  const timer: MusicTimer = {
    set: (fn) => {
      handles.set(next, fn);
      return next++;
    },
    clear: (h) => {
      handles.delete(h as number);
    },
  };
  return {
    timer,
    active: () => handles.size,
    tick: () => handles.forEach((f) => f()),
  };
}

function setupMusic(master = 1, musicVolume = 1) {
  const fake = fakeContext();
  const t = manualTimer();
  let ticks = 0;
  const music = new MusicSystem(loadMusic(musicData), {
    getContext: () => fake.ctx,
    tuning,
    masterVolume: () => master,
    musicVolume: () => musicVolume,
    timer: t.timer,
    onTick: () => {
      ticks++;
    },
    loadTrack: async () => new ArrayBuffer(1),
  });
  const load = async (...ids: MusicLoopId[]) => {
    music.setState(ids[0]!);
    for (const id of ids) music.preload(id);
    await new Promise((r) => setTimeout(r, 0));
  };
  return { music, fake, t, load, ticks: () => ticks };
}

describe('MusicSystem', () => {
  it('bez stanu nic nie planuje i nie tworzy kontekstu', () => {
    const { music, fake } = setupMusic();
    music.update();
    expect(fake.log.starts).toHaveLength(0);
    expect(music.playing).toBeNull();
  });

  it('planuje przebiegi z wyprzedzeniem i nie dubluje ich przy kolejnych tyknięciach', async () => {
    const { music, fake, load } = setupMusic();
    await load('calm');
    music.setState('calm');
    music.update();
    expect(fake.log.starts).toEqual([0.05]);
    fake.ctx.currentTime = 1;
    music.update();
    expect(fake.log.starts).toHaveLength(1);
    while (fake.log.starts.length < 2 && fake.ctx.currentTime < 100) {
      fake.ctx.currentTime += 0.25;
      music.update();
    }
    const ahead = fake.log.starts[1]! - fake.ctx.currentTime;
    expect(ahead).toBeGreaterThan(1);
    expect(ahead).toBeLessThanOrEqual(1.5);
  });

  it('tyknięcie harmonogramu woła onTick', () => {
    const { music, t, ticks } = setupMusic();
    t.tick();
    t.tick();
    expect(ticks()).toBe(2);
    music.dispose();
  });

  it('crossfade: stara szyna cichnie, nowa narasta, potem stara jest odpinana', async () => {
    const { music, fake, load } = setupMusic();
    await load('calm', 'combat');
    music.setState('calm');
    music.update();
    const oldBus = fake.log.gains[2]!; // wyjście, ducking, szyna calm
    expect(oldBus.ramps.at(-1)).toEqual({ v: 1, t: 1.8 });
    fake.ctx.currentTime = 10;
    music.setState('combat');
    expect(music.playing).toBe('combat');
    expect(oldBus.ramps.at(-1)?.v).toBe(0);
    expect(oldBus.ramps.at(-1)!.t).toBeCloseTo(11.8);
    const newBus = fake.log.gains[4]!; // [3] = obwiednia pierwszego przebiegu
    expect(newBus).not.toBe(oldBus);
    expect(newBus.ramps.at(-1)).toEqual({ v: 1, t: 11.8 });
    const before = fake.log.disconnected;
    fake.ctx.currentTime = 12.5;
    music.update();
    expect(fake.log.disconnected).toBeGreaterThan(before);
  });

  it('off wycisza i zatrzymuje planowanie', async () => {
    const { music, fake, load } = setupMusic();
    await load('boss');
    music.setState('boss');
    music.update();
    expect(music.playing).toBe('boss');
    music.setState('off');
    expect(music.playing).toBeNull();
    const n = fake.log.starts.length;
    fake.ctx.currentTime = 5;
    music.update();
    expect(fake.log.starts).toHaveLength(n);
  });

  it('głośność = masterGain × master × music × musicGain', () => {
    const { music, fake } = setupMusic(0.5, 0.4);
    music.setState('calm');
    music.update();
    const expected =
      tuning.audio.masterGain * 0.5 * 0.4 * tuning.audio.musicGain;
    expect(fake.log.gains[0]!.value).toBeCloseTo(expected, 6);
  });

  it('dispose czyści zegar, odpina wyjście i nic już nie planuje', async () => {
    const { music, fake, t, load } = setupMusic();
    await load('combat', 'boss');
    music.setState('combat');
    music.update();
    expect(t.active()).toBe(1);
    music.dispose();
    expect(t.active()).toBe(0);
    expect(fake.log.gains[0]!.value).toBe(0);
    const n = fake.log.starts.length;
    fake.ctx.currentTime = 20;
    music.update();
    music.setState('boss');
    expect(fake.log.starts).toHaveLength(n);
  });

  it('działa bez Web Audio (getContext zwraca null)', () => {
    const music = new MusicSystem(loadMusic(musicData), {
      getContext: () => null,
      tuning,
      masterVolume: () => 1,
      musicVolume: () => 1,
      timer: manualTimer().timer,
    });
    expect(() => {
      music.setState('combat');
      music.update();
    }).not.toThrow();
    expect(music.playing).toBeNull();
  });
});

describe('ustawienie musicVolume', () => {
  const storage = (raw: string | null): Storage =>
    ({ getItem: () => raw }) as unknown as Storage;

  it('ma wartość domyślną', () => {
    expect(loadSettings(storage(null)).musicVolume).toBe(0.7);
    expect(loadSettings(storage('{"masterVolume":0.4}')).musicVolume).toBe(0.7);
  });

  it('naprawia błędną wartość przez catch, zachowuje poprawną', () => {
    expect(loadSettings(storage('{"musicVolume":"głośno"}')).musicVolume).toBe(
      0.7,
    );
    expect(loadSettings(storage('{"musicVolume":3}')).musicVolume).toBe(0.7);
    expect(loadSettings(storage('{"musicVolume":0.25}')).musicVolume).toBe(
      0.25,
    );
  });
});
