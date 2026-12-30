// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodeEndless } from '../../src/core/endlessSave';
import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import { EventBus } from '../../src/core/events';
import { choiceSchema, ReplayChoices } from '../../src/core/replayChoices';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import {
  createIndexedDbSaveStore,
  createMemorySaveStore,
  SAVE_VERSION,
} from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { Arena } from '../../src/scenes/arena';
import arenaWaves from '../../src/data/waves/arena.json';
import { CommandRegistry } from '../../src/ui/debugCommands';
import {
  scoreTime,
  rankLabel,
  equipmentLabel,
} from '../../src/ui/endlessScreens';
import {
  endless,
  endlessImplantOffers,
  endlessMutator,
  endlessRewardRooms,
  endlessSpawnModifiers,
  planEndlessWave,
} from '../../src/world/endless';
import { WaveDirector } from '../../src/world/waves';
import { simulateFreeplay } from '../../src/balance/freeplayVariety';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};

it('formatuje wynik, miejsce i pełną nazwę skróconego ekwipunku', () => {
  expect([3.9, 59.99, 60, 6125].map(scoreTime)).toEqual([
    '0:03',
    '0:59',
    '1:00',
    '102:05',
  ]);
  expect(rankLabel(3)).toBe('Miejsce 3 z 10');
  expect(rankLabel(null)).toBe('Poza dziesiątką');
  expect(equipmentLabel(null).short).toBe('—');
  const build = { blade: 'plasmaBlade', weapons: ['pistol'], powers: [] };
  expect(equipmentLabel(build).short).toBe('Ostrze plazmowe · Pistolet');
  const gear = equipmentLabel({ ...build, weapons: ['pistol', 'rifle'] });
  expect(gear.short).toMatch(/^.{1,27}…$/);
  expect(gear.full).toContain('Pistolet · ');
});

it('skład i mutatory są deterministyczne, a trudność rośnie po nasyceniu kolejki', () => {
  const rng = new Rng('strefa');
  const plan = (wave: number) =>
    planEndlessWave(wave, rng.fork(String(wave)), 0.7);
  expect(plan(1).groups).toEqual([
    { enemy: 'assaulter', count: endless.baseCount },
  ]);
  expect(plan(5)).toEqual(plan(5));
  expect(plan(5).groups).toContainEqual({
    enemy: endless.eliteEnemy,
    count: 1,
  });
  expect(plan(6).groups.map(({ enemy }) => enemy)).not.toContain(
    endless.eliteEnemy,
  );
  expect(plan(1000).groups.reduce((sum, { count }) => sum + count, 0)).toBe(
    endless.maxCount + 1,
  );
  expect(endlessSpawnModifiers(1001)[0]!.value).toBeGreaterThan(
    endlessSpawnModifiers(1000)[0]!.value,
  );
  expect(endlessMutator(2, rng)).toBeNull();
  expect(endlessMutator(3, rng)).not.toBeNull();
  expect(endlessMutator(3, rng)).toEqual(endlessMutator(5, rng));
  const offers = endlessImplantOffers(3, [], rng).map(({ id }) => id);
  expect(offers).toHaveLength(endless.implantChoices);
  expect(
    endlessImplantOffers(3, offers, rng).some(({ id }) => offers.includes(id)),
  ).toBe(false);
  expect(endlessRewardRooms(4)).toBe(0);
  expect(endlessRewardRooms(5)).toBe(1);
  expect(endlessRewardRooms(1000)).toBe(endless.maxRewardRooms);
});

it('reżyser zamawia kolejne fale po przekroczeniu długości szablonu', () => {
  const bus = new EventBus();
  const rng = new Rng('director');
  const position = { x: 0, y: 0, z: 0 };
  const endlessWave = vi.fn(() => ({
    spawnIntervalS: 0.1,
    groups: [{ enemy: 'assaulter', count: 1 }],
  }));
  let id = 0;
  const cleared: number[] = [];
  bus.on('wave_cleared', ({ wave }) => cleared.push(wave));
  const director = new WaveDirector(
    {
      id: 'test',
      firstBreakS: 0,
      breakS: 0,
      maxAlive: 1,
      minSpawnDistance: 0,
      spawnPoints: [position],
      waves: [endlessWave()],
    },
    {
      difficulty: 'normal',
      endlessWave,
      spawn: () => ++id,
      playerPosition: () => position,
    },
    bus,
    rng,
  );
  director.start();
  for (let i = 1; i <= 15; i++) {
    director.step(SIM_DT);
    director.step(SIM_DT);
    expect(director.spawnLog).toHaveLength(1);
    expect(director.spawnLog[0]?.wave).toBe(i);
    bus.emit('enemy_killed', { id, killer: null, tags: [] });
  }
  expect(cleared).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
  expect(endlessWave).toHaveBeenLastCalledWith(15, 1);
  expect(director.currentPhase).toBe('break');
  director.dispose();
});

it('IndexedDB zachowuje najwyższą falę i rozstrzyga remis krótszym czasem w transakcji', async () => {
  const name = 'test-endless-score';
  const first = createIndexedDbSaveStore(name);
  const second = createIndexedDbSaveStore(name);
  const updateMeta = vi.fn(
    (save: Awaited<ReturnType<typeof first.loadMeta>>) => ({
      saveVersion: SAVE_VERSION,
      createdAt: 0,
      updatedAt: 1,
      meta: {
        ...(save?.meta ?? createStarterMetaState()),
        xp: (save?.meta.xp ?? 0) + 25,
      },
    }),
  );
  await first.challenge!.begin('2026-11-22');
  await Promise.all([
    first.endless!.finish({ wave: 5, elapsedS: 153 }, updateMeta),
    second.endless!.finish({ wave: 5, elapsedS: 149 }, updateMeta),
    first.endless!.finish({ wave: 4, elapsedS: 79 }),
  ]);
  expect(await createIndexedDbSaveStore(name).endless!.loadBest()).toEqual({
    wave: 5,
    elapsedS: 149,
  });
  expect((await second.loadMeta())?.meta.xp).toBe(50);
  expect(await second.challenge!.loadHistory()).toEqual({ '2026-11-22': null });
  await expect(
    second.endless!.finish({ wave: 6, elapsedS: 200 }, () => {
      throw new Error('meta');
    }),
  ).rejects.toThrow('meta');
  expect(await first.endless!.loadBest()).toEqual({ wave: 5, elapsedS: 149 });
});

const active: Arena[] = [];
afterEach(() => {
  for (const scene of active.splice(0)) scene.dispose();
});

function confirmDeath(scene: Arena): void {
  for (let i = 0; i < Math.ceil(tuning.run.deathLockS / SIM_DT); i++)
    scene.step(SIM_DT, idle);
  scene.step(SIM_DT, { ...idle, pressed: new Set(['power2']) });
}

async function setupArena(
  mode: 'endless' | 'arena' | 'freeplay' | 'weekly' = 'endless',
  replayChoices?: ReplayChoices,
) {
  const store = createMemorySaveStore();
  const bus = new EventBus();
  let playerId = 0;
  bus.on('entity_spawned', ({ id, kind }) => {
    if (kind === 'player') playerId = id;
  });
  const commands = new CommandRegistry();
  const scene = new Arena(false, false, mode, store.endless, false, store);
  const settings = structuredClone(tuning);
  settings.endless.firstBreakS = 0;
  settings.endless.breakS = 0;
  settings.endless.spawnIntervalS = SIM_DT;
  await scene.init(
    {
      bus,
      rng: new Rng('endless-integration'),
      replayChoices,
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: settings,
      debug: true,
      camera: new PerspectiveCamera(),
      commands,
    },
    new ThreeScene(),
  );
  active.push(scene);
  return {
    scene,
    commands,
    bus,
    store,
    die: () => bus.emit('player_died', { id: playerId }),
    step(steps = 1) {
      for (let i = 0; i < steps; i++) scene.step(SIM_DT, idle);
    },
  };
}

it('model F6 powtarza losowania areny aż do pierwszej oferty', async () => {
  const trace = vi.spyOn(Rng.prototype, 'fork');
  const labels = () =>
    trace.mock.calls
      .map(([key]) => key)
      .filter(
        (key) => key.startsWith('endless:') || key.startsWith('freeplay:'),
      );
  try {
    const { step, commands } = await setupArena('freeplay');
    for (let i = 0; i < 3; i++) {
      step(20);
      commands.execute('kill all');
      step();
    }
    const game = labels();
    expect(game.at(-1)).toBe('endless:implants:3');
    trace.mockClear();
    simulateFreeplay('endless-integration');
    expect(labels().slice(0, game.length)).toEqual(game);
  } finally {
    trace.mockRestore();
  }
});

it('arena tygodnia nakłada oba mutatory na pierwszą falę i wypłaca nagrodę przed śmiercią', async () => {
  const { scene, bus, die, store, step } = await setupArena('weekly');
  const weekly = scene.query('weekly') as ReturnType<
    typeof import('../../src/world/weekly').weeklyChallenge
  >;
  step(2);
  expect(scene.query('endless')).toMatchObject({
    mutators: weekly.mutators.map((m) => m.id),
  });
  bus.emit('wave_cleared', { wave: weekly.goal });
  await vi.waitFor(async () =>
    expect((await store.loadMeta())?.meta.weekly.lastClaimedWeek).toBe(
      weekly.week,
    ),
  );
  die();
  await vi.waitFor(() =>
    expect(scene.query('endless')).toMatchObject({ settlement: 'saved' }),
  );
  expect((await store.loadMeta())?.meta).toMatchObject({ data: 80 });
  expect((await store.endless!.loadBest(weekly.key))?.wave).toBe(weekly.goal);
});
it('po trzeciej fali wybór implantu zatrzymuje czas, a walka kontynuuje numerację i mutator', async () => {
  const { scene, commands, store, step, die } = await setupArena();
  expect(commands.execute('endless wave 3')).toBe('Fala 3.');
  step(15);
  expect(scene.query('phase')).toBe('fighting');
  commands.execute('kill all');
  step();
  const before = scene.query('endless');
  expect(scene.query('state')).toBe('intermission');
  step(60);
  expect(scene.query('endless')).toEqual(before);
  expect(document.querySelectorAll('.run-screen__card')).toHaveLength(3);
  document.querySelector<HTMLButtonElement>('.run-screen__card')!.click();
  step();
  expect(scene.query('endless')).toMatchObject({
    wave: 4,
    implants: [expect.any(String)],
    practice: true,
  });
  expect(scene.query('mutator')).not.toBeNull();
  die();
  expect(scene.query('endless')).toMatchObject({ settlement: 'practice' });
  expect(await store.endless!.loadBest()).toBeNull();
  expect(await store.loadMeta()).toBeNull();
});

it('odtwarza ponowną próbę wybraną z podsumowania areny', async () => {
  const record = vi.fn();
  const live = await setupArena('endless', new ReplayChoices(record, false));
  live.die();
  await vi.waitFor(() =>
    expect(live.scene.query('endless')).toMatchObject({ settlement: 'saved' }),
  );
  confirmDeath(live.scene);
  document.querySelector<HTMLButtonElement>('[data-action=retry]')!.click();
  expect(record).toHaveBeenCalledTimes(1);
  const choices = new ReplayChoices(() => {}, true);
  const playback = await setupArena('endless', choices);
  playback.die();
  confirmDeath(playback.scene);
  expect(playback.scene.query('state')).toBe('dead');
  choices.play(choiceSchema.parse({ step: 1, ...record.mock.calls[0]![0] }));
  expect(playback.scene.query('state')).toBe('playing');
});

it('śmierć rozlicza próbę jeden raz, aktualizuje rekord i pozwala zagrać od nowa', async () => {
  const { scene, bus, store, step, die } = await setupArena();
  step(10);
  bus.emit('wave_cleared', { wave: 100 });
  die();
  die();
  await vi.waitFor(() =>
    expect(scene.query('endless')).toMatchObject({ settlement: 'saved' }),
  );
  expect(await store.endless!.loadBest()).toEqual({
    wave: 100,
    elapsedS: 10 * SIM_DT,
  });
  const meta = await store.loadMeta();
  expect(meta?.meta).toMatchObject({
    xp: 50,
    data: 10,
    appliedRunIds: [expect.any(String)],
  });
  confirmDeath(scene);
  document.querySelector<HTMLButtonElement>('[data-action=retry]')!.click();
  expect(scene.query('endless')).toMatchObject({
    wave: 0,
    score: { wave: 0, elapsedS: 0 },
    implants: [],
  });
});

it.each(['endless', 'freeplay'] as const)(
  'w %s śmierć z drużyną przed pierwszą falą rozlicza tylko XP sojusznika',
  async (mode) => {
    const { scene, die, store } = await setupArena(mode);
    scene.chooseLoadout('classic', undefined, ['szron']);
    die();
    die();
    await vi.waitFor(() =>
      expect(scene.query('endless')).toMatchObject({ settlement: 'saved' }),
    );
    expect((await store.loadMeta())?.meta).toMatchObject({
      xp: 0,
      allies: { szron: { xp: 15, gear: null } },
      stats: { runs: 0 },
    });
  },
);

it('zwycięstwo w ostatniej fali areny rozlicza próbę tylko raz, ponowna próba startuje z trwałym XP', async () => {
  const { scene, die, store, bus } = await setupArena('arena');
  scene.chooseLoadout('classic', undefined, ['szron']);
  bus.emit('wave_cleared', { wave: arenaWaves.waves.length });
  die();
  await vi.waitFor(async () =>
    expect((await store.loadMeta())?.meta.allies.szron?.xp).toBe(40),
  );
  scene.reset();
  die();
  await vi.waitFor(async () =>
    expect((await store.loadMeta())?.meta.allies.szron?.xp).toBe(55),
  );
  expect(scene.query('allyProgress')).toMatchObject({ szron: { xp: 55 } });
});

describe('rekord endless: odczyt', () => {
  it('brak rekordu to pusty rekord, a poprawny odczytuje się bez zmian', async () => {
    const store = createMemorySaveStore();
    expect(await store.endless!.loadBest()).toBeNull();
    expect(decodeEndless(undefined).boards).toEqual({
      endless: [],
      freeplay: [],
    });
    expect(
      decodeEndless({ endlessVersion: 1, best: { wave: 3, elapsedS: 10 } }),
    ).toEqual({
      status: 'ok',
      boards: {
        endless: [
          {
            wave: 3,
            elapsedS: 10,
            date: null,
            threatTier: null,
            seed: null,
            squad: [],
            mutators: [],
            build: null,
          },
        ],
        freeplay: [],
      },
    });
  });

  it('zepsuty rekord jest wykrywany, nowszy osobno', () => {
    expect(
      decodeEndless({ endlessVersion: 1, best: { wave: -1 } }).status,
    ).toBe('corrupt');
    expect(decodeEndless('x').status).toBe('corrupt');
    expect(
      decodeEndless({ endlessVersion: 3, best: { wave: 9, elapsedS: 1 } })
        .status,
    ).toBe('future');
  });
});

function rawPut(name: string, key: string, data: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('saves');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(data, key);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
    };
  });
}

it('pierwszy zapis freeplay przenosi stary rekord endless i zachowuje szczegóły próby', async () => {
  const name = 'endless-migracja-freeplay';
  const legacy = { wave: 18, elapsedS: 390 };
  await rawPut(name, 'endless', { endlessVersion: 1, best: legacy });
  const port = createIndexedDbSaveStore(name).endless!;
  const score = {
    wave: 7,
    elapsedS: 132,
    threatTier: 2,
    date: '2026-12-01T09:00:00.000Z',
    seed: 'po-finale',
    build: { weapons: ['carbine'], powers: ['push'], blade: 'plasmaBlade' },
    squad: ['ida'],
    mutators: ['darkness'],
  };
  expect(await port.finish(score, undefined, 'freeplay')).toEqual({
    rank: 1,
    board: [score],
  });
  const reopened = createIndexedDbSaveStore(name).endless!;
  expect(await reopened.loadBoard('freeplay')).toEqual([score]);
  expect(await reopened.loadBest()).toEqual(legacy);
  expect(await reopened.loadBoard('endless')).toHaveLength(1);
});

describe('rekord endless: zepsuty i nowszy w IndexedDB', () => {
  it('loadBest daje pusty rekord i ostrzeżenie, a finish przy nowszym odmawia bez ruszania meta', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const corruptName = 'test-endless-corrupt';
    await rawPut(corruptName, 'endless', { endlessVersion: 1, best: 'x' });
    const corrupt = createIndexedDbSaveStore(corruptName);
    expect(await corrupt.endless!.loadBest()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);

    const futureName = 'test-endless-future';
    const future = { endlessVersion: 3, best: { wave: 9, elapsedS: 1 } };
    await rawPut(futureName, 'endless', future);
    const store = createIndexedDbSaveStore(futureName);
    expect(await store.endless!.loadBest()).toBeNull();
    expect(warn).toHaveBeenCalledTimes(2);
    const updateMeta = vi.fn(() => null);
    await expect(
      store.endless!.finish({ wave: 12, elapsedS: 5 }, updateMeta),
    ).rejects.toThrow();
    expect(updateMeta).not.toHaveBeenCalled();
    expect(await store.loadMeta()).toBeNull();
    warn.mockRestore();
  });
});

describe('skalowanie fali przez trudność', () => {
  it('łączna liczba wrogów nie przekracza limitu, a Egzekutor jest jeden', () => {
    const wave = planEndlessWave(100, new Rng('cap'), 0.7, 1.5);
    const total = wave.groups.reduce((sum, { count }) => sum + count, 0);
    expect(total).toBe(endless.maxCount + 1);
    expect(
      wave.groups.find(({ enemy }) => enemy === endless.eliteEnemy),
    ).toEqual({ enemy: endless.eliteEnemy, count: 1 });
  });

  it('reżyser w endless nie mnoży grup drugi raz', () => {
    const bus = new EventBus();
    const position = { x: 0, y: 0, z: 0 };
    const director = new WaveDirector(
      {
        id: 'test',
        firstBreakS: 0,
        breakS: 0,
        maxAlive: 50,
        minSpawnDistance: 0,
        spawnPoints: [position],
        waves: [{ spawnIntervalS: 0, groups: [] }],
      },
      {
        difficulty: 'nightmare',
        endlessWave: () => ({
          spawnIntervalS: 0,
          groups: [{ enemy: 'executor', count: 1 }],
        }),
        spawn: () => 1,
        playerPosition: () => position,
      },
      bus,
      new Rng('x'),
    );
    director.start();
    for (let i = 0; i < 20; i++) director.step(SIM_DT);
    expect(director.spawnLog).toHaveLength(1);
    director.dispose();
  });
});

describe('Nieskończona strefa: poprawki przeglądu', () => {
  it('odznaki implantów znikają po ponownej próbie', async () => {
    const { scene, commands, step, die } = await setupArena();
    commands.execute('endless wave 3');
    step(15);
    commands.execute('kill all');
    step();
    document.querySelector<HTMLButtonElement>('.run-screen__card')!.click();
    step();
    expect(document.querySelectorAll('.run-hud__implant')).toHaveLength(1);
    die();
    confirmDeath(scene);
    document.querySelector<HTMLButtonElement>('[data-action=retry]')!.click();
    expect(scene.query('endless')).toMatchObject({ implants: [] });
    expect(document.querySelectorAll('.run-hud__implant')).toHaveLength(0);
  });

  it('mutator następnej fali działa już w przerwie przed nią', async () => {
    const { scene, bus, step } = await setupArena();
    step(2);
    expect(scene.query('mutator')).toBeNull();
    bus.emit('wave_cleared', { wave: 5 });
    expect(scene.query('mutator')).not.toBeNull();
  });

  it('klatki hitstopu nie wydłużają czasu próby', async () => {
    const { scene, step } = await setupArena();
    step(5);
    const before = scene.query('endless');
    for (let i = 0; i < 10; i++) scene.step(0, idle);
    expect(scene.query('endless')).toEqual(before);
    scene.step(4 * SIM_DT, idle);
    expect(scene.query('endless')).toMatchObject({
      score: { elapsedS: 9 * SIM_DT },
    });
  });

  it('ekwipunek nie otwiera się nad oczekującym wyborem implantu', async () => {
    const { scene, bus } = await setupArena();
    bus.emit('wave_cleared', { wave: 3 });
    scene.step(SIM_DT, { ...idle, pressed: new Set(['inventory']) });
    expect(document.querySelector('.run-inventory')).toBeNull();
    expect(scene.query('state')).toBe('intermission');
  });
});
