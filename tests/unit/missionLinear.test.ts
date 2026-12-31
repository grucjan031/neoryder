import { afterEach, expect, it, vi } from 'vitest';
import {
  Box3,
  Euler,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Ray,
  Scene as ThreeScene,
  Vector3,
} from 'three';
import { MissionScene } from '../../src/scenes/mission';
import { RoomScene } from '../../src/scenes/roomScene';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore, type SaveStore } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { CommandRegistry } from '../../src/ui/debugCommands';
import type { InputSnapshot } from '../../src/core/input';
import { levelDefinitions } from '../../src/world/levels';
import { Panorama } from '../../src/render/panorama';
import {
  loadMetaManagerStrict,
  saveMetaManager,
} from '../../src/progression/metaSave';
import {
  computeRunRewards,
  defaultMetaRules,
} from '../../src/progression/meta';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const active: MissionScene[] = [];
afterEach(() => active.splice(0).forEach((scene) => scene.dispose()));

async function setup(
  store: SaveStore = createMemorySaveStore(),
  resume = false,
  timed = false,
) {
  const commands = new CommandRegistry();
  const bus = new EventBus();
  let playerId = 0;
  bus.on('entity_spawned', (e) => {
    if (e.kind === 'player') playerId = e.id;
  });
  const navigate = vi.fn();
  const three = new ThreeScene();
  const scene = new MissionScene({
    store,
    loadModels: false,
    navigate,
    params: new URLSearchParams(
      `mission=m01-maszty&seed=linear-unit&speedrun=${Number(timed)}${resume ? '&continue=1' : ''}`,
    ),
  });
  active.push(scene);
  await scene.init(
    {
      bus,
      commands,
      rng: new Rng('linear-unit'),
      tuning: structuredClone(tuning),
      debug: true,
      loop: new GameLoop({ step() {}, render() {} }),
    },
    three,
  );
  return { scene, commands, bus, store, three, navigate, playerId };
}
const state = (scene: MissionScene) =>
  scene.query('mission') as {
    checkpointId: string;
    state: string;
    objectives: Record<string, string>;
    completedEncounters: string[];
    activeEncounters: string[];
    openGates: string[];
  };
function steps(scene: MissionScene, count: number) {
  for (let index = 0; index < count; index++) scene.step(SIM_DT, idle);
}

it('Na czas sumuje kroki symulacji i kończy próbę po śmierci, zachowując punkt kampanii', async () => {
  const store = createMemorySaveStore();
  await setup(store);
  const checkpoint = await store.loadMission!();
  const { scene, bus, playerId } = await setup(store, true, true);
  const loop = new GameLoop({
    step: (dt) => scene.step(dt, idle),
    render() {},
  });
  loop.timeScale = 3;
  loop.advance(4 * SIM_DT * 1000);
  loop.paused = true;
  loop.advance(500);
  expect(scene.query('speedrun')).toMatchObject({
    elapsedS: expect.closeTo(12 * SIM_DT, 8),
  });
  bus.emit('player_died', { id: playerId });
  steps(scene, 10);
  expect(scene.query('screen')).toBe('respawning');
  steps(scene, Math.ceil(tuning.run.deathLockS / SIM_DT));
  expect(scene.query('screen')).toBe('failed');
  expect(await store.loadMission!()).toEqual(checkpoint);
});
it('bryły panoramy nie przecinają podłogi na żadnym odcinku M01', async () => {
  const { three } = await setup();
  const floor = levelDefinitions
    .get('m01-maszty')!
    .blocks.filter((block) => block.material === 'asphalt')
    .map(({ position, size }) =>
      new Box3().setFromCenterAndSize(
        new Vector3(position.x, position.y, position.z),
        new Vector3(size.x, size.y, size.z),
      ),
    );
  const intersections = (buildings: InstancedMesh) => {
    const unitBox = new Box3(
      new Vector3(-0.5, -0.5, -0.5),
      new Vector3(0.5, 0.5, 0.5),
    );
    const bounds = new Box3();
    const matrix = new Matrix4();
    buildings.updateWorldMatrix(true, false);
    let count = 0;
    for (let i = 0; i < buildings.count; i++) {
      buildings.getMatrixAt(i, matrix);
      bounds
        .copy(unitBox)
        .applyMatrix4(matrix.premultiply(buildings.matrixWorld));
      if (floor.some((block) => block.intersectsBox(bounds))) count++;
    }
    return count;
  };
  const original = new Panorama('m01-maszty', 0);
  original.sync(0);
  expect(
    intersections(
      original.getObjectByName('skyline-buildings') as InstancedMesh,
    ),
  ).toBeGreaterThan(0);
  expect(
    intersections(three.getObjectByName('skyline-buildings') as InstancedMesh),
  ).toBe(0);
  original.dispose();
});

it('nie tworzy stanu runu, ładuje całą geometrię i blokuje cele poza kolejnością', async () => {
  const { scene, commands, store, three } = await setup();
  expect(scene.query('runState')).toBeUndefined();
  expect(await store.loadRun()).toBeNull();
  expect(scene.query('screen')).toBe('playing');
  expect(three.getObjectByName('gate:gate-mast-1')?.visible).toBe(true);
  expect(commands.execute('objective done mast-2')).toBe('Cel niedostępny.');
  commands.execute('god');
  commands.execute('objective done mast-1');
  expect(state(scene).openGates).toContain('gate-mast-1');
  expect(three.getObjectByName('gate:gate-mast-1')?.visible).toBe(false);
  expect(state(scene).openGates).not.toContain('gate-mast-2');
});

it('brama ma rzeczywistą kolizję; po ukończeniu celu można przez nią przejść', async () => {
  const { scene, commands } = await setup();
  commands.execute('god');
  commands.execute('tp 98 0 -90');
  const walk: InputSnapshot = { ...idle, held: new Set(['moveForward']) };
  for (let i = 0; i < 60; i++) scene.step(SIM_DT, walk);
  expect((scene.query('playerPos') as { x: number }).x).toBeLessThan(100);
  commands.execute('objective done mast-1');
  for (let i = 0; i < 60; i++) scene.step(SIM_DT, walk);
  expect((scene.query('playerPos') as { x: number }).x).toBeGreaterThan(100);
});

it('checkpoint zapisuje spotkania; śmierć przywraca pozycję, HP i cele, a resetuje walki za checkpointem', async () => {
  const { scene, commands, store } = await setup();
  commands.execute('god');
  commands.execute('tp 18 0');
  steps(scene, 4);
  expect(state(scene).activeEncounters).toContain('patrol-wejscie');
  commands.execute('encounter clear');
  commands.execute('objective done mast-1');
  commands.execute('checkpoint po-maszcie-1');
  commands.execute('tp 116 0');
  steps(scene, 4);
  expect(state(scene).activeEncounters).toContain('patrol-tunel');
  commands.execute('god');
  commands.execute('hurt 9999');
  expect(state(scene).state).toBe('respawning');
  steps(scene, Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2);
  expect(state(scene).state).toBe('playing');
  expect(state(scene).objectives['mast-1']).toBe('done');
  expect(state(scene).completedEncounters).toEqual(['patrol-wejscie']);
  expect(state(scene).activeEncounters).not.toContain('patrol-tunel');
  expect(scene.query('playerHp')).toBe(scene.query('playerMaxHp'));
  expect((scene.query('playerPos') as { x: number }).x).toBeCloseTo(104);
  await vi.waitFor(async () =>
    expect((await store.loadMission!())?.checkpointId).toBe('po-maszcie-1'),
  );
  scene.dispose();
  const resumed = await setup(store, true);
  expect(state(resumed.scene).checkpointId).toBe('po-maszcie-1');
  expect(state(resumed.scene).objectives['mast-1']).toBe('done');
  expect(resumed.scene.query('playerLook')).toMatchObject({ yawDeg: -90 });
});

it('checkpoint przywraca ładunek Echa po śmierci i po wznowieniu z dysku', async () => {
  const store = createMemorySaveStore();
  const meta = await loadMetaManagerStrict(store);
  meta.debugUnlockAll();
  meta.setLoadout({ ...meta.state.loadout, cores: { power: 'echo' } });
  await saveMetaManager(store, meta);
  const { scene, commands, bus } = await setup(store);
  const charges: (number | null)[] = [];
  bus.on('power_echo_charge', ({ charge }) => charges.push(charge));
  const cast: InputSnapshot = { ...idle, pressed: new Set(['power']) };
  scene.step(SIM_DT, cast);
  expect(charges.at(-1)).toBe(1);
  commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(async () =>
    expect((await store.loadMission!())?.echoCharge).toBe(1),
  );
  commands.execute('hurt 9999');
  steps(scene, Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2);
  expect(charges.at(-1)).toBe(1);
  scene.dispose();
  const resumed = await setup(store, true);
  resumed.bus.on('power_echo_charge', ({ charge }) => charges.push(charge));
  resumed.scene.step(SIM_DT, cast);
  expect(charges.at(-1)).toBe(2);
});

it('checkpoint przywraca liczniki perków po śmierci i po wznowieniu z dysku', async () => {
  const store = createMemorySaveStore();
  const { scene, commands } = await setup(store);
  const counters = async () => (await store.loadMission!())?.perkCounters;
  commands.execute('talent resCataclysm');
  scene.step(SIM_DT, { ...idle, pressed: new Set(['power']) });
  commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(async () => expect((await counters())?.casts).toBe(1));
  commands.execute('hurt 9999');
  steps(scene, Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2);
  expect(state(scene).state).toBe('playing');
  commands.execute('checkpoint start');
  await vi.waitFor(async () =>
    expect((await store.loadMission!())?.checkpointId).toBe('start'),
  );
  expect((await counters())?.casts).toBe(1);
  scene.dispose();
  const resumed = await setup(store, true);
  resumed.commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(async () =>
    expect((await store.loadMission!())?.checkpointId).toBe('po-maszcie-1'),
  );
  expect((await counters())?.casts).toBe(1);
});

it('zabójstwa gracza sumują się przez odrodzenie i wznowienie checkpointu', async () => {
  const { scene, commands, bus, store } = await setup();
  expect(commands.execute('spawn assaulter')).toBe('Utworzono: 1');
  commands.execute('kill all');
  bus.emit('enemy_killed', { id: 100, killer: 101, tags: [] }); // cios sojusznika
  commands.execute('objective done mast-1');
  commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(async () =>
    expect(await store.loadMission!()).toMatchObject({
      checkpointId: 'po-maszcie-1',
      kills: 1,
    }),
  );

  commands.execute('hurt 9999');
  expect(scene.query('screen')).toBe('respawning');
  steps(scene, Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2);
  expect(scene.query('screen')).toBe('playing');
  await vi.waitFor(() => expect(scene.query('savePending')).toBe(false));
  expect((await store.loadMission!())?.kills).toBe(1);
  scene.dispose();

  const resumed = await setup(store, true);
  expect(resumed.scene.query('kills')).toBe(0);
  expect((await store.loadMission!())?.kills).toBe(1);
  expect(resumed.commands.execute('spawn assaulter')).toBe('Utworzono: 1');
  resumed.commands.execute('kill all');
  resumed.commands.execute('kill all');
  resumed.commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(() =>
    expect(resumed.scene.query('savePending')).toBe(false),
  );
  expect((await store.loadMission!())?.kills).toBe(2);
});

it('ukończenie po checkpoincie zachowuje cel po śmierci i po ponownym wczytaniu starego zapisu', async () => {
  const { scene, commands, store } = await setup();
  commands.execute('objective done mast-1');
  commands.execute('hurt 9999');
  steps(scene, Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2);
  expect(state(scene).checkpointId).toBe('start');
  expect(state(scene).objectives['mast-1']).toBe('done');
  await vi.waitFor(async () =>
    expect((await store.loadMission!())?.objectives['mast-1']).toBe('done'),
  );
  scene.dispose();
  const oldCheckpoint = (await store.loadMission!())!;
  delete oldCheckpoint.kills;
  await store.saveMission!(oldCheckpoint);
  const resumed = await setup(store, true);
  expect(state(resumed.scene).objectives['mast-1']).toBe('done');
  expect((await store.loadMission!())?.kills).toBe(0);
});

it('misja zaczęta w drugiej karcie: pierwsza nie nadpisuje jej punktu, a jej ukończenie i tak daje nagrodę', async () => {
  const store = createMemorySaveStore();
  const first = await setup(store);
  await vi.waitFor(async () =>
    expect(await store.loadMission!()).not.toBeNull(),
  );
  const own = (await store.loadMission!())!;
  const other = { ...own, attemptId: 'mission:druga-karta:1' };
  await store.saveMission!(other);
  first.commands.execute('god');
  first.commands.execute('objective done mast-1');
  first.commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(() => expect(first.scene.query('savePending')).toBe(false));
  expect(await store.loadMission!()).toEqual(other);
  expect(first.scene.query('screen')).toBe('playing');
  for (const id of levelDefinitions.get('m01-maszty')!.objectiveOrder)
    first.commands.execute(`objective done ${id}`);
  await vi.waitFor(() => expect(first.scene.query('screen')).toBe('summary'));
  expect((await store.loadMeta())?.meta.campaign.completed).toEqual([
    'm01-maszty',
  ]);
  expect(await store.loadMission!()).toEqual(other);
});

it('ta sama próba w dwóch kartach: starszy punkt nie cofa nowszego, a porażka nie odbiera zwycięstwa', async () => {
  const store = createMemorySaveStore();
  const first = await setup(store);
  await vi.waitFor(() => expect(first.scene.query('savePending')).toBe(false));
  first.scene.dispose();
  const ahead = await setup(store, true);
  const behind = await setup(store, true);
  ahead.commands.execute('objective done mast-1');
  ahead.commands.execute('checkpoint po-maszcie-1');
  await vi.waitFor(() => expect(ahead.scene.query('savePending')).toBe(false));
  const newest = await store.loadMission!();
  expect(newest?.checkpointId).toBe('po-maszcie-1');
  behind.scene['persist']();
  await vi.waitFor(() => expect(behind.scene.query('savePending')).toBe(false));
  expect(await store.loadMission!()).toEqual(newest);

  behind.scene['snapshot'].bestiary = { gunner: 1 };
  behind.scene['failPayload']('koniec');
  await vi.waitFor(() => expect(behind.scene.query('savePending')).toBe(false));
  expect(await store.loadMission!()).toEqual(newest);
  ahead.commands.execute('god');
  for (const id of levelDefinitions.get('m01-maszty')!.objectiveOrder)
    ahead.commands.execute(`objective done ${id}`);
  await vi.waitFor(() => expect(ahead.scene.query('screen')).toBe('summary'));
  expect((await store.loadMeta())?.meta.campaign.completed).toEqual([
    'm01-maszty',
  ]);
  expect(await store.loadMission!()).toBeNull();
});

it('cały zestaw celów ma oryginalne czasy i pozycje z poziomu, firstClear rozlicza się tylko raz, a powtórka daje 25% zwykłych nagród runu', async () => {
  const store = createMemorySaveStore();
  const meta = await loadMetaManagerStrict(store);
  const before = meta.state.data;
  await saveMetaManager(store, meta);
  let afterFirst: number | undefined;
  const victory = {
    outcome: 'victory',
    roomsCleared: 0,
    elitesCleared: 0,
  } as const;
  const threat = defaultMetaRules.threat[meta.state.threat.selected]!;
  const rewards = defaultMetaRules.progression.rewards;
  const ordinary = computeRunRewards({ ...victory, kills: 2 }, threat, rewards);
  expect(ordinary.data).toBeGreaterThan(
    computeRunRewards({ ...victory, kills: 0 }, threat, rewards).data,
  );
  for (let attempt = 0; attempt < 2; attempt++) {
    const { scene, commands } = await setup(store);
    commands.execute('god');
    expect(commands.execute('spawn assaulter 2')).toBe('Utworzono: 2');
    commands.execute('kill all');
    for (const id of levelDefinitions.get('m01-maszty')!.objectiveOrder)
      expect(commands.execute(`objective done ${id}`)).toBe('Cel ukończony.');
    await vi.waitFor(() => expect(scene.query('screen')).toBe('summary'));
    expect(await store.loadMission!()).toBeNull();
    const saved = await store.loadMeta();
    expect(saved?.meta.campaign.completed).toEqual(['m01-maszty']);
    expect(saved?.meta.stats.kills).toBe((attempt + 1) * 2);
    // firstClear (60) tylko raz; naszywki Iskry mogą dodać własną nagrodę przy pierwszym ukończeniu.
    // Kolejne ukończenie daje 25% zwykłych nagród runu (bez firstClear).
    if (afterFirst === undefined) {
      expect(saved!.meta.data - before).toBeGreaterThanOrEqual(
        ordinary.data + 60,
      );
      expect(saved!.meta.xp - meta.state.xp).toBe(ordinary.xp);
      expect(saved?.meta.lastRuns[0]?.rewards).toEqual({
        ...ordinary,
        data: ordinary.data + 60,
      });
      afterFirst = saved!.meta.data;
    } else {
      const repeat = saved!.meta.lastRuns[0]!.rewards;
      expect(repeat).toEqual({
        xp: Math.round(ordinary.xp * 0.25),
        data: Math.round(ordinary.data * 0.25),
      });
      expect(repeat.data).toBeGreaterThan(0);
      expect(saved!.meta.data - afterFirst).toBe(repeat.data);
      expect(saved!.meta.xp - meta.state.xp).toBe(ordinary.xp + repeat.xp);
    }
    expect(saved?.meta.threat.max).toBe(meta.state.threat.max);
    scene.dispose();
  }
});

it.each(['retry', 'resume'])(
  'przerwane rozliczenie pozostawia ukończony rekord i nie powiela nagrody (%s)',
  async (mode) => {
    const store = createMemorySaveStore();
    const clear = store.clearMission!;
    store.clearMission = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(clear);
    const { scene, commands } = await setup(store);
    commands.execute('god');
    for (const id of levelDefinitions.get('m01-maszty')!.objectiveOrder)
      commands.execute(`objective done ${id}`);
    await vi.waitFor(() => expect(scene.query('screen')).toBe('error'));
    expect((await store.loadMission!())?.completed).toBe(true);
    const first = await store.loadMeta();
    let settledScene = scene;
    if (mode === 'resume') {
      scene.dispose();
      settledScene = (await setup(store, true)).scene;
    } else commands.execute('mission retry');
    await vi.waitFor(() =>
      expect(settledScene.query('screen')).toBe('summary'),
    );
    expect(await store.loadMeta()).toMatchObject({
      meta: {
        data: first!.meta.data,
        appliedRunIds: first!.meta.appliedRunIds,
      },
    });
    expect(await store.loadMission!()).toBeNull();
  },
);

const approaches: Record<string, [number, number][]> = {
  'mast-1': [
    [54, 0],
    [54, 3],
    [61, 3],
    [66, -3],
    [78, -3],
  ],
  'mast-2': [
    [148, 0],
    [148, 3],
    [155, 3],
    [160, -3],
    [169, -3],
  ],
  'mast-3': [
    [201, 0],
    [201, 2.65],
    [211, 2.65],
    [217, 0],
    [237, 0],
    [237, 3],
    [245, 3],
    [250, -3],
    [265, -3],
  ],
  // Właz leży przy wschodnim murze, za transformatorem stojącym na osi kanału.
  exit: [
    [306, 0],
    [306, 3.5],
    [316, 3.5],
  ],
};

it('cała trasa po asfalcie ma ciągły prześwit 3 m po otwarciu bram', () => {
  const level = levelDefinitions.get('m01-maszty')!;
  const walls = level.blocks
    .map(({ position, size, rotation }) => {
      const bounds = new Box3().setFromCenterAndSize(
        new Vector3(),
        new Vector3(size.x, size.y, size.z),
      );
      const transform = new Matrix4().compose(
        new Vector3(position.x, position.y, position.z),
        new Quaternion().setFromEuler(
          new Euler(rotation?.x ?? 0, rotation?.y ?? 0, rotation?.z ?? 0),
        ),
        new Vector3(1, 1, 1),
      );
      return bounds.applyMatrix4(transform);
    })
    .filter(
      (bounds) =>
        bounds.max.y > 0 && bounds.min.y < tuning.player.capsuleHeight,
    )
    .map((bounds) => {
      bounds.min.y = 0;
      bounds.max.y = 1;
      return bounds.expandByVector(new Vector3(1.5, 0, 1.5));
    });
  let start = new Vector3(level.playerSpawn.x, 0.5, level.playerSpawn.z);
  for (const id of level.objectiveOrder) {
    const target = level.objectivePositions[id]!;
    for (const [x, z] of [
      ...(approaches[id] ?? []),
      [target.x, target.z] as const,
    ]) {
      const end = new Vector3(x, 0.5, z);
      const direction = end.clone().sub(start);
      const length = direction.length();
      const ray = new Ray(start, direction.normalize());
      for (const wall of walls) {
        expect(wall.containsPoint(start), `Odcinek do ${x}, ${z}`).toBe(false);
        const hit = ray.intersectBox(wall, new Vector3());
        expect(
          hit === null || hit.distanceTo(start) > length,
          `Odcinek do ${x}, ${z}`,
        ).toBe(true);
      }
      start = end;
    }
  }
});

function walkTo(
  scene: MissionScene,
  commands: CommandRegistry,
  x: number,
  z: number,
) {
  const walk: InputSnapshot = { ...idle, held: new Set(['moveForward']) };
  for (let index = 0; index < 4000; index++) {
    const position = scene.query('playerPos') as {
      x: number;
      y: number;
      z: number;
    };
    const dx = x - position.x;
    const dz = z - position.z;
    if (Math.hypot(dx, dz) <= 0.12) return position;
    commands.execute(`look ${(Math.atan2(-dx, -dz) * 180) / Math.PI}`);
    scene.step(SIM_DT, walk);
    if (state(scene).activeEncounters.length)
      commands.execute('encounter clear');
  }
  throw new Error(
    `Nie można dojść do (${x}, ${z}): ${JSON.stringify(scene.query('playerPos'))}`,
  );
}

it.each([-5.5, 5.5])(
  'pozwala wejść na kładkę z=%s, przejść nad patrolem i zejść drugą rampą',
  async (z) => {
    const { scene, commands } = await setup();
    commands.execute('god');
    for (const id of ['mast-1', 'mast-2', 'helix'])
      commands.execute(`objective done ${id}`);
    commands.execute(`tp 188.7 ${z} -90`);
    steps(scene, 10);
    const ground = (scene.query('playerPos') as { y: number }).y;
    expect(walkTo(scene, commands, 199, z).y - ground).toBeCloseTo(4.25, 1);
    expect(walkTo(scene, commands, 216, z).y - ground).toBeCloseTo(4.25, 1);
    expect(walkTo(scene, commands, 225, z).y).toBeCloseTo(ground, 1);
  },
);

it('pozwala fizycznie przejść całą trasę: bez teleportacji i komend kończących cele', async () => {
  const { scene, commands } = await setup();
  commands.execute('god');
  const level = levelDefinitions.get('m01-maszty')!;
  for (const id of level.objectiveOrder) {
    const target = level.objectivePositions[id]!;
    for (const [x, z] of approaches[id] ?? []) walkTo(scene, commands, x, z);
    walkTo(scene, commands, target.x, target.z);
    // Rzeczywisty czas podłożenia 2,5 s + lont 6 s, podniesienie modułu i 2 s włazu.
    for (
      let index = 0;
      index < 600 && state(scene).objectives[id] !== 'done';
      index++
    ) {
      scene.step(SIM_DT, idle);
      if (state(scene).activeEncounters.length)
        commands.execute('encounter clear');
    }
    expect(state(scene).objectives[id]).toBe('done');
  }
  await vi.waitFor(() => expect(scene.query('screen')).toBe('summary'));
});

it('dispose po nieudanym init zwalnia pokój', async () => {
  vi.spyOn(RoomScene.prototype, 'init').mockRejectedValue(new Error('init'));
  const dispose = vi.spyOn(RoomScene.prototype, 'dispose');
  const scene = new MissionScene({
    store: createMemorySaveStore(),
    loadModels: false,
    navigate: vi.fn(),
    params: new URLSearchParams('mission=m01-maszty&seed=linear-fail'),
  });
  await expect(
    scene.init(
      {
        bus: new EventBus(),
        commands: new CommandRegistry(),
        rng: new Rng('linear-fail'),
        tuning: structuredClone(tuning),
        debug: true,
        loop: new GameLoop({ step() {}, render() {} }),
      },
      new ThreeScene(),
    ),
  ).rejects.toThrow('init');
  scene.dispose();
  expect(dispose).toHaveBeenCalledTimes(1);
});
