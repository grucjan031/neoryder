import { describe, expect, it, vi } from 'vitest';
import { existsSync } from 'node:fs';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { MusicSystem } from '../../src/audio/music';
import { MusicDirector } from '../../src/audio/musicDirector';
import {
  loadMusic,
  recordingSchema,
  recordingSpan,
} from '../../src/audio/musicSchema';
import type { MusicLoopId } from '../../src/audio/musicSchema';
import type { AudioBackend } from '../../src/audio/synth';
import musicData from '../../src/data/audio/music.json';

const flush = () => new Promise((r) => setTimeout(r, 0));

function setup(
  tracks: Partial<Record<MusicLoopId, object[]>>,
  opts: { fail?: string; durationS?: number; seed?: string } = {},
) {
  const starts: { file: string; at: number; offset: number; stopAt: number }[] =
    [];
  let oscillators = 0;
  const param = () => {
    const p = {
      value: 0,
      setValueAtTime: (v: number) => ((p.value = v), p),
      setTargetAtTime: () => p,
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
    createGain: () => ({ ...node(), gain: param() }),
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createOscillator: () => {
      oscillators++;
      return {
        ...node(),
        frequency: param(),
        detune: param(),
        start: () => {},
        stop: () => {},
      };
    },
    createBufferSource: () => {
      const s = {
        ...node(),
        buffer: null as { file?: string } | null,
        entry: null as (typeof starts)[number] | null,
        start: (at: number, offset = 0) => {
          if (!s.buffer?.file) return;
          s.entry = { file: s.buffer.file, at, offset, stopAt: Infinity };
          starts.push(s.entry);
        },
        stop: (at = 0) => {
          if (s.entry) s.entry.stopAt = at;
        },
      };
      return s;
    },
    createBuffer: (_c: number, length: number) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    },
    decodeAudioData: async (bytes: ArrayBuffer) => ({
      duration: opts.durationS ?? 90,
      file: new TextDecoder().decode(bytes),
    }),
    resume: async () => {},
  };
  const raw = structuredClone(musicData) as {
    loops: Record<string, { recordings: object[] }>;
  };
  for (const [id, loop] of Object.entries(raw.loops))
    loop.recordings = tracks[id as MusicLoopId] ?? [{ file: `brak-${id}.mp3` }];
  const loadTrack = vi.fn(async (file: string) => {
    if (file === opts.fail || file.startsWith('brak-')) throw new Error('404');
    return new TextEncoder().encode(file).buffer as ArrayBuffer;
  });
  const music = new MusicSystem(loadMusic(raw), {
    getContext: () => ctx as unknown as AudioBackend,
    tuning,
    masterVolume: () => 1,
    musicVolume: () => 1,
    timer: { set: () => 0, clear: () => {} },
    loadTrack,
    ...(opts.seed ? { seed: opts.seed } : {}),
  });
  const run = (untilS: number): void => {
    for (; ctx.currentTime < untilS; ctx.currentTime += 0.25) music.update();
  };
  return {
    music,
    ctx,
    starts,
    loadTrack,
    run,
    synthNotes: () => oscillators,
  };
}

const track = (file: string, extra = {}) => ({
  file,
  loopStartS: 4,
  loopEndS: 84,
  loopFadeS: 2,
  ...extra,
});

it('pliki utworów z music.json istnieją', () => {
  for (const loop of Object.values(loadMusic(musicData).loops))
    for (const { file } of loop.recordings)
      expect(existsSync(`public/assets/music/${file}`), file).toBe(true);
});

describe('nagrane utwory', () => {
  it('do wczytania jest cisza, potem nagranie od początku pliku', async () => {
    const t = setup({ calm: [track('calm.mp3')] });
    t.music.setState('calm');
    t.music.update();
    expect(t.starts).toEqual([]);
    expect(t.music.playing).toBeNull();
    await flush();
    t.run(10);
    expect(t.starts).toHaveLength(1);
    expect(t.starts[0]).toMatchObject({ file: 'calm.mp3', offset: 0 });
    expect(t.synthNotes()).toBe(0);
    expect(t.loadTrack).toHaveBeenCalledOnce();
  });

  it('drugi egzemplarz wchodzi od loopStartS dokładnie w loopEndS i nakłada się przez loopFadeS', async () => {
    const t = setup({ calm: [track('calm.mp3')] });
    t.music.preload('calm');
    t.music.setState('calm');
    await flush();
    t.run(200);
    const [first, second, third] = t.starts;
    expect(second!.at).toBeCloseTo(first!.at + 84);
    expect(second!.offset).toBeCloseTo(4);
    expect(first!.stopAt).toBeCloseTo(first!.at + 86);
    // Kolejne przebiegi mają długość loopEndS − loopStartS, bez dryfu.
    expect(third!.at).toBeCloseTo(second!.at + 80);
  });

  it('gdy za końcem pętli nie ma dźwięku, wchodzi wcześniej, ale w tej samej fazie', () => {
    const r = recordingSchema.parse(track('a.mp3', { loopEndS: 90 }));
    const span = recordingSpan(r, 90);
    expect(span).toEqual({ startS: 4, endS: 90, fadeS: 2, leadS: 2 });
    const bare = recordingSpan(recordingSchema.parse({ file: 'a.mp3' }), 90);
    expect(bare.fadeS).toBeCloseTo(0.01);
    expect(bare).toMatchObject({ startS: 0, endS: 90, leadS: 0 });
  });

  it('brak pliku to cisza bez syntezy, a plik nie jest pobierany w kółko', async () => {
    const t = setup({ calm: [track('calm.mp3')] }, { fail: 'calm.mp3' });
    t.music.setState('calm');
    await flush();
    t.run(20);
    expect(t.starts).toEqual([]);
    expect(t.synthNotes()).toBe(0);
    expect(t.loadTrack).toHaveBeenCalledOnce();
  });

  it('wariant z błędem jest pomijany, gra drugi', async () => {
    const t = setup(
      { calm: [track('a.mp3'), track('b.mp3')] },
      { fail: 'a.mp3' },
    );
    t.music.setState('calm');
    for (let i = 0; i < 3; i++) {
      await flush();
      t.run(t.ctx.currentTime + 1);
    }
    expect(t.starts.map((s) => s.file)).toEqual(['b.mp3']);
  });

  it('czekając na plik walki, gra poprzedni utwór, a potem w niego przechodzi', async () => {
    const t = setup({
      calm: [track('calm.mp3')],
      combat: [track('combat.mp3')],
    });
    t.music.setState('calm');
    await flush();
    t.run(5);
    t.music.setState('combat');
    t.run(20);
    expect(t.music.playing).toBe('calm');
    await flush();
    t.music.update();
    expect(t.music.playing).toBe('combat');
    expect(t.starts.map((s) => s.file)).toEqual(['calm.mp3', 'combat.mp3']);
  });

  it('po musicRotateS w jednym stanie wchodzi następny wariant; jedyny utwór gra dalej', async () => {
    const wait = tuning.audio.musicRotateS;
    const t = setup({ calm: [track('a.mp3'), track('b.mp3')] }, { seed: '1' });
    t.music.setState('calm');
    await flush();
    t.run(wait - 5);
    expect(new Set(t.starts.map((s) => s.file)).size).toBe(1);
    t.run(wait + 1);
    await flush();
    t.run(wait + 5);
    const files = [...new Set(t.starts.map((s) => s.file))];
    expect(files.sort()).toEqual(['a.mp3', 'b.mp3']);
    expect(t.music.playing).toBe('calm');

    const single = setup({ calm: [track('a.mp3')] });
    single.music.setState('calm');
    await flush();
    single.run(wait * 2);
    const { starts } = single;
    expect(starts.slice(1).every((s) => s.offset === 4)).toBe(true);
  });

  it('utwór wczytany z góry wchodzi od razu', async () => {
    const t = setup({ combat: [track('combat.mp3')] });
    t.music.setState('calm');
    t.music.preload('combat');
    await flush();
    t.music.setState('combat');
    t.music.update();
    expect(t.starts.map((s) => s.file)).toEqual(['combat.mp3']);
  });

  it('warianty zmieniają się przy kolejnych wejściach, pierwszy zależy od seeda', async () => {
    const order = async (seed: string) => {
      const t = setup(
        {
          calm: [track('calm.mp3')],
          combat: [track('a.mp3'), track('b.mp3')],
        },
        { seed },
      );
      for (let i = 0; i < 3; i++) {
        t.music.setState('calm');
        await flush();
        t.run(t.ctx.currentTime + 3);
        t.music.setState('combat');
        await flush();
        t.run(t.ctx.currentTime + 3);
      }
      return t.starts
        .filter((s) => s.file !== 'calm.mp3')
        .map((s) => s.file[0])
        .join('');
    };
    const orders = await Promise.all(['1', '2', '3', '4', '5'].map(order));
    expect(new Set(orders)).toEqual(new Set(['aba', 'bab']));
    expect(await order('1')).toBe(orders[0]);
  });

  it('klub przechodzi w walkę w tej samej fazie taktu', async () => {
    const t = setup({
      club: [track('club.mp3', { sync: 'puls' })],
      clubCombat: [track('fight.mp3', { sync: 'puls', loopStartS: 8 })],
    });
    t.music.preload('club');
    t.music.setState('club');
    t.music.preload('clubCombat');
    await flush();
    t.run(30);
    t.music.setState('clubCombat');
    t.music.update();
    const club = t.starts.find((s) => s.file === 'club.mp3')!;
    const fight = t.starts.find((s) => s.file === 'fight.mp3')!;
    const clubPhase = club.offset + fight.at - club.at - 4;
    expect(fight.offset - 8).toBeCloseTo(clubPhase);
  });

  it('trzyma w pamięci najwyżej musicKeep utworów', async () => {
    const ids = ['calm', 'combat', 'boss', 'stealth', 'menu'] as const;
    const t = setup(
      Object.fromEntries(ids.map((id) => [id, [track(`${id}.mp3`)]])),
    );
    t.music.setState('calm');
    for (const id of ids) {
      t.music.preload(id);
      await flush();
    }
    t.loadTrack.mockClear();
    for (const id of ids.slice(-tuning.audio.musicKeep)) t.music.preload(id);
    expect(t.loadTrack).not.toHaveBeenCalled();
    t.music.preload('combat');
    expect(t.loadTrack).toHaveBeenCalledWith('combat.mp3');
  });
});

describe('dyrektor: muzyka pokoju', () => {
  it('klub ma własny spokój i walkę, zapowiada następny utwór i tłumi go za ścianą', () => {
    const bus = new EventBus();
    let now = 0;
    const next: string[] = [];
    const director = new MusicDirector(bus, {
      now: () => now,
      onState: () => {},
      onNext: (id) => next.push(id),
    });
    expect(next).toEqual([]);
    bus.emit('room_music', {
      music: {
        calm: 'club',
        combat: 'clubCombat',
        clearZone: { minX: -20, maxX: 20, minZ: -16, maxZ: 17, fadeM: 5 },
      },
      next: 'combat',
    });
    bus.emit('scene_loaded', { sceneId: 'run' });
    expect(director.state).toBe('club');
    expect(next.at(-1)).toBe('clubCombat');
    expect(director.muffledAt({ x: 0, y: 0, z: 0 })).toBe(0);
    expect(director.muffledAt({ x: 0, y: 0, z: 24 })).toBe(1);
    expect(director.muffledAt({ x: 0, y: 0, z: 18 })).toBeCloseTo(0.2);
    bus.emit('wave_started', { wave: 1, count: 3 });
    expect(director.state).toBe('clubCombat');
    expect(next.at(-1)).toBe('club');
    bus.emit('wave_cleared', { wave: 1 });
    now = 10;
    director.poll();
    expect(director.state).toBe('club');
    bus.emit('room_music', { music: null, next: 'boss' });
    expect(director.state).toBe('calm');
    expect(next.at(-1)).toBe('boss');
    director.dispose();
  });
});
