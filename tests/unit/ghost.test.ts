// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene } from 'three';
import { EventBus } from '../../src/core/events';
import {
  decodeGhost,
  GHOST_SAMPLE_S,
  GHOST_VERSION,
  type GhostRun,
} from '../../src/core/ghostSave';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import {
  createMemorySaveStore,
  loadSettings,
  saveSettings,
  type SaveStore,
} from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { MissionScene } from '../../src/scenes/mission';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { SpeedrunClock, splitDelta } from '../../src/ui/hudSpeedrun';
import { showRaceSummary } from '../../src/ui/speedrunSummary';
import {
  GhostRecorder,
  ghostMapHash,
  ghostPose,
  ghostTrack,
  sampleGhost,
  type GhostPlayer,
} from '../../src/world/ghost';
import { levelDefinitions } from '../../src/world/levels';

HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});

const player = (patch: Partial<GhostPlayer> = {}): GhostPlayer => ({
  position: { x: 0, y: 0, z: 0 },
  velocity: { x: 0, y: 0, z: 0 },
  yaw: 0,
  height: 0,
  grounded: true,
  sliding: false,
  dashS: 0,
  ...patch,
});

/** Bieg po okręgu z dużą współrzędną: najgorszy przypadek zapisu różnicowego. */
function circle(seconds: number) {
  const recorder = new GhostRecorder(tuning.ghost);
  const p = player({ velocity: { x: 8, y: 0, z: 0 } });
  const truth: { x: number; y: number; z: number; yaw: number }[] = [];
  const steps = Math.round(seconds / SIM_DT);
  for (let i = 0; i <= steps; i++) {
    const t = i * SIM_DT;
    p.position.x = 100 + 40 * Math.cos(t / 5);
    p.position.y = 3 + Math.sin(t);
    p.position.z = -100 + 40 * Math.sin(t / 5);
    p.yaw = Math.atan2(Math.sin(t / 5), -Math.cos(t / 5));
    const before = recorder.samples;
    recorder.step(t, p, 0);
    if (recorder.samples > before) truth.push({ ...p.position, yaw: p.yaw });
  }
  return { recorder, truth };
}

describe('nagranie ducha', () => {
  it('koduje i dekoduje z błędem poniżej 1 cm', () => {
    const { recorder, truth } = circle(60);
    const run = recorder.run('m01-maszty', 1, 60);
    const track = ghostTrack(
      decodeGhost(JSON.parse(JSON.stringify(run)), 'm01-maszty')!,
    );
    expect(track.count).toBe(601);
    const out = ghostPose();
    let worst = 0;
    truth.forEach((at, i) => {
      sampleGhost(track, i * GHOST_SAMPLE_S + 1e-7, out);
      worst = Math.max(
        worst,
        Math.hypot(out.x - at.x, out.y - at.y, out.z - at.z),
      );
      const turn = out.yaw - at.yaw;
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))).toBeLessThan(
        0.02,
      );
    });
    expect(worst).toBeLessThan(0.01);
    expect(out.state).toBe('run');
  });

  it('próba pięciominutowa mieści się w 60 KB', () => {
    const run = circle(300).recorder.run('m01-maszty', 1, 300);
    const bytes = new TextEncoder().encode(JSON.stringify(run)).length;
    console.info(`Duch 5 min: ${bytes} B`);
    expect(bytes).toBeLessThan(60 * 1024);
  });

  it('rozpoznaje stany ruchu', () => {
    const recorder = new GhostRecorder(tuning.ghost);
    const moving = { x: 5, y: 0, z: 0 };
    [
      player(),
      player({ velocity: moving }),
      player({ velocity: moving, sliding: true }),
      player({ grounded: false }),
      player({ grounded: false, dashS: 0.1 }),
    ].forEach((p, i) => recorder.step(i * GHOST_SAMPLE_S, p, 0));
    const track = ghostTrack(recorder.run('m', 1, 0.4));
    expect([...track.state]).toEqual([0, 1, 2, 3, 4]);
  });

  it('skok pozycji to przerwa, przez którą duch nie przelatuje', () => {
    const recorder = new GhostRecorder(tuning.ghost);
    const p = player();
    for (let i = 0; i <= 60; i++) {
      p.position.x = i < 33 ? i * 0.1 : 50;
      recorder.step(i * SIM_DT, p, 0);
    }
    const run = recorder.run('m', 1, 1);
    expect(run.breaks).toEqual([6]);
    const track = ghostTrack(run);
    const out = ghostPose();
    expect(sampleGhost(track, 0.55, out)!.x).toBeCloseTo(3, 2);
    expect(sampleGhost(track, 0.601, out)!.x).toBe(50);
  });

  it('po limicie nagrywanie ustaje, a duch kończy bieg', () => {
    const recorder = new GhostRecorder({ ...tuning.ghost, limitS: 1 });
    for (let i = 0; i <= 180; i++) recorder.step(i * SIM_DT, player(), 0);
    expect(recorder.samples).toBe(11);
    const track = ghostTrack(recorder.run('m', 1, 3));
    expect(sampleGhost(track, 3, ghostPose())!.overS).toBeCloseTo(2);
  });

  it('rośnie ponad pierwszy bufor i mieści się w domyślnym limicie', () => {
    const recorder = new GhostRecorder(tuning.ghost);
    recorder.step(1000, player(), 0);
    expect(recorder.samples).toBe(tuning.ghost.limitS * 10 + 1);
  });

  it('pamięta pierwsze ukończenie celu', () => {
    const recorder = new GhostRecorder(tuning.ghost);
    expect(recorder.split('a', 1.2345)).toBe(true);
    expect(recorder.split('a', 9)).toBe(false);
    expect(recorder.run('m', 1, 2).splits).toEqual([{ id: 'a', ms: 1235 }]);
  });

  it('skrót mapy zmienia się z liczbami, a nie z tekstami', () => {
    const level = levelDefinitions.get('m01-maszty')!;
    const moved = structuredClone(level);
    moved.playerSpawn.x += 1;
    const renamed = { ...structuredClone(level), name: 'Masts' };
    expect(ghostMapHash(renamed)).toBe(ghostMapHash(level));
    expect(ghostMapHash(moved)).not.toBe(ghostMapHash(level));
  });
});

const sample: GhostRun = {
  ghostVersion: GHOST_VERSION,
  missionId: 'm01-maszty',
  map: 1,
  ms: 100,
  splits: [],
  data: [0, 0, 0, 0, 0, 1, 0, 0, 0, 1],
  breaks: [],
};

describe('zapis ducha', () => {
  it.each([
    ['brak', undefined],
    ['śmieci', 'xx'],
    ['urwane próbki', { ...sample, data: [1, 2, 3] }],
    ['zły stan', { ...sample, data: [0, 0, 0, 0, 9] }],
    ['dodatkowe pole', { ...sample, extra: 1 }],
    ['inna misja', { ...sample, missionId: 'm02' }],
    ['nowsza wersja', { ...sample, ghostVersion: 2 }],
  ])('%s oznacza brak ducha', (_name, raw) => {
    expect(decodeGhost(raw, 'm01-maszty')).toBeNull();
  });

  it('trzyma jedną próbę na misję', async () => {
    const port = createMemorySaveStore().ghost!;
    await port.save(sample);
    await port.save({ ...sample, ms: 50 });
    expect((await port.load('m01-maszty'))!.ms).toBe(50);
    expect(await port.load('m02-punkt-kontrolny')).toBeNull();
  });

  it('ustawienie jest domyślnie włączone i przetrwa zapis', () => {
    expect(loadSettings().speedrunGhost).toBe(true);
    saveSettings({ ...loadSettings(), speedrunGhost: false });
    expect(loadSettings().speedrunGhost).toBe(false);
  });
});

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const forward: InputSnapshot = { ...idle, held: new Set(['moveForward']) };

async function mission(store: SaveStore, extra: Record<string, string> = {}) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const commands = new CommandRegistry();
  const scene = new MissionScene({
    store,
    loadModels: false,
    navigate() {},
    params: new URLSearchParams({
      mission: 'm01-maszty',
      speedrun: '1',
      ...extra,
    }),
  });
  await scene.init(
    {
      bus: new EventBus(),
      commands,
      rng: new Rng('ghost'),
      tuning: structuredClone(tuning),
      debug: true,
      camera: new PerspectiveCamera(),
      loop: new GameLoop({ step() {}, render() {} }),
    },
    new Scene(),
  );
  return { scene, commands };
}
const status = (scene: MissionScene) =>
  scene.query('ghost') as {
    samples: number;
    best: { ms: number; splits: number } | null;
    track: boolean;
  } | null;
const finish = async (scene: MissionScene, commands: CommandRegistry) => {
  commands.execute('speedrun finish');
  await vi.waitFor(() => expect(scene.query('screen')).toBe('summary'));
};
const run = (scene: MissionScene, ticks: number, input = forward) => {
  for (let i = 0; i < ticks; i++) scene.step(SIM_DT, input);
  scene.render(0.5, SIM_DT);
};

describe('duch w misji', () => {
  it('zapisuje się tylko przy nowym rekordzie, razem z czasem', async () => {
    const store = createMemorySaveStore();
    const attempt = async (ticks: number) => {
      const { scene, commands } = await mission(store);
      const before = status(scene)!.best;
      run(scene, ticks);
      await finish(scene, commands);
      scene.dispose();
      document.body.replaceChildren();
      return before;
    };
    expect(await attempt(60)).toBeNull();
    const first = (await store.ghost!.load('m01-maszty'))!;
    expect(first.ms).toBe(1000);
    expect(
      (await store.loadMeta())!.meta.speedrun['m01-maszty']!.bestS,
    ).toBeCloseTo(1, 3);
    expect((await attempt(120))!.ms).toBe(1000);
    expect((await store.ghost!.load('m01-maszty'))!.ms).toBe(1000);
    await attempt(30);
    expect((await store.ghost!.load('m01-maszty'))!.ms).toBe(500);
  });

  it('rekord bez ducha: zapisuje pierwszą ukończoną próbę, potem tylko szybsze', async () => {
    const store = createMemorySaveStore();
    const attempt = async (ticks: number) => {
      const { scene, commands } = await mission(store);
      run(scene, ticks);
      await finish(scene, commands);
      scene.dispose();
      document.body.replaceChildren();
      return (await store.ghost!.load('m01-maszty'))?.ms ?? null;
    };
    // Rekord sprzed nagrywania duchów: czas jest, przebiegu nie ma.
    vi.spyOn(store.ghost!, 'save').mockResolvedValueOnce(undefined);
    expect(await attempt(60)).toBeNull();
    expect(await attempt(120)).toBe(2000);
    expect(await attempt(150)).toBe(2000);
    expect(await attempt(90)).toBe(1500);
    expect(
      (await store.loadMeta())!.meta.speedrun['m01-maszty']!.bestS,
    ).toBeCloseTo(1, 3);
    // Nieudany odczyt to nie brak ducha: wolniejsza próba go nie nadpisuje.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(store.ghost!, 'load').mockRejectedValueOnce(new Error('baza'));
    expect(await attempt(120)).toBe(1500);
  });

  it('po zmianie mapy nie pokazuje sylwetki, a międzyczasy zostają', async () => {
    const store = createMemorySaveStore();
    await store.ghost!.save({ ...sample, splits: [{ id: 'x', ms: 1 }] });
    const { scene } = await mission(store);
    expect(status(scene)).toMatchObject({
      best: { splits: 1 },
      track: false,
    });
    scene.dispose();
  });

  it('uszkodzony zapis i błąd odczytu nie psują misji', async () => {
    const store = createMemorySaveStore();
    store.ghost!.load = () => Promise.reject(new Error('baza'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { scene } = await mission(store);
    run(scene, 12);
    expect(status(scene)).toMatchObject({ best: null });
    expect(scene.query('screen')).toBe('playing');
    scene.dispose();
  });

  it('podczas odtwarzania i poza trybem Na czas jest wyłączony', async () => {
    for (const extra of [{ replay: 'x' }, { speedrun: '0' }] as Record<
      string,
      string
    >[]) {
      const { scene } = await mission(createMemorySaveStore(), extra);
      expect(status(scene)).toBeNull();
      scene.dispose();
    }
  });

  it('nie zmienia sum kontrolnych', async () => {
    const sums = async (withGhost: boolean) => {
      const store = createMemorySaveStore();
      if (!withGhost) delete store.ghost;
      const { scene, commands } = await mission(store);
      if (withGhost) commands.execute('ghost fake');
      const result: unknown[] = [];
      for (let i = 0; i < 6; i++) {
        run(scene, 30);
        result.push(scene.query('replayChecksum'));
      }
      expect(status(scene)!.track).toBe(withGhost);
      scene.dispose();
      return result;
    };
    expect(await sums(true)).toEqual(await sums(false));
  });

  it('komenda ghost fake prowadzi trasą przez wszystkie cele', async () => {
    const { scene, commands } = await mission(createMemorySaveStore());
    commands.execute('ghost fake');
    const level = levelDefinitions.get('m01-maszty')!;
    expect(status(scene)).toMatchObject({
      track: true,
      best: { splits: level.objectiveOrder.length },
    });
    scene.dispose();
  });
});

describe('międzyczasy na ekranie', () => {
  it.each([
    [-1.44, 'faster', '−1,4 s'],
    [0.8, 'slower', '+0,8 s'],
    [0.01, 'even', '±0,0 s'],
  ])('różnica %s ma znak i ikonę', (delta, pace, value) => {
    expect(splitDelta(delta)).toMatchObject({ pace, value });
  });

  it('HUD pokazuje różnicę przez 2,5 s, a bez niej zegar jak dotąd', () => {
    const clock = new SpeedrunClock(100);
    const badge = clock.root.querySelector<HTMLElement>(
      '.mission-race__split',
    )!;
    expect(badge.hidden).toBe(true);
    clock.split(-1.4, 10);
    clock.update(12.4);
    expect(badge.hidden).toBe(false);
    expect(badge.textContent).toBe('−1,4 s');
    expect(badge.querySelector('[data-pace="faster"]')).not.toBeNull();
    clock.update(12.5);
    expect(badge.hidden).toBe(true);
  });

  it('podsumowanie pokazuje tabelę międzyczasów', () => {
    const dispose = showRaceSummary(
      { id: 'm01-maszty', title: 'Maszty' },
      {
        s: 90,
        previousS: 91,
        medal: 'gold',
        history: [],
        reward: null,
        rank: 1,
        splits: [
          { label: 'Maszt', s: 30, deltaS: 0.8 },
          { label: 'Wyjście', s: 90, deltaS: null },
        ],
      },
      { retry: vi.fn(), back: vi.fn() },
    );
    const rows = [
      ...document.querySelectorAll<HTMLTableRowElement>(
        '.race-splits tbody tr',
      ),
    ].map((row) => [...row.cells].map((c) => c.textContent));
    expect(rows).toEqual([
      ['Maszt', '0:30.0', '+0,8 s'],
      ['Wyjście', '1:30.0', '—'],
    ]);
    dispose();
  });
});
