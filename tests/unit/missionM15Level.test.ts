import { expect, it, vi } from 'vitest';
import {
  Color,
  type Object3D,
  Frustum,
  PerspectiveCamera,
  Matrix4,
  Mesh,
  Scene,
} from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MissionView } from '../../src/render/missionView';
import { AmbientFx } from '../../src/vfx/ambientFx';
import { cloneCityModel } from '../../src/render/cityModels';
import { getMaterial } from '../../src/render/materials';
import { isOptional } from '../../src/world/missionSchema';
import { MissionObjectives } from '../../src/world/missionObjectives';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { saveMetaManager } from '../../src/progression/metaSave';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { MissionScene } from '../../src/scenes/mission';
import { levelSchema } from '../../src/world/levelSchema';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { loadHubLayout } from '../../src/world/hubSchema';
import { missionDefinitions } from '../../src/world/missions';
import hideout from '../../src/data/hub/hideout.json';
const id = 'm15-kamienna';
const level = levelDefinitions.get(id)!;
const mission = missionDefinitions.get(id)!;
it('zachowuje liczbę brył i obiektów oprawy wszystkich wcześniejszych misji', () => {
  const earlier = [...missionDefinitions.values()]
    .filter((m) => m.number < 15 && m.level)
    .sort((a, b) => a.number - b.number);
  expect(
    earlier.map((m) => {
      const l = levelDefinitions.get(m.level!)!;
      return [l.blocks, l.decor, l.setPieces, l.decals, l.lights, l.signs].map(
        (items) => items?.length ?? 0,
      );
    }),
  ).toEqual([
    [1366, 598, 0, 112, 91, 30],
    [1008, 580, 0, 182, 95, 11],
    [513, 366, 0, 45, 47, 8],
    [854, 570, 0, 169, 97, 21],
    [1270, 761, 0, 181, 92, 12],
    [1378, 608, 0, 46, 73, 19],
    [1442, 857, 0, 127, 168, 47],
    [1205, 827, 0, 277, 82, 21],
    [967, 695, 0, 142, 155, 30],
    [1257, 774, 0, 86, 74, 14],
    [756, 238, 0, 164, 58, 16],
    [1034, 449, 0, 128, 58, 13],
    [1920, 599, 0, 100, 166, 14],
    [1320, 358, 0, 239, 50, 14],
  ]);
});
it('oddala ładunek od wszystkich punktów spawnu i stanowisk', () => {
  const charge = level.objectivePositions.odnoga!;
  for (const point of level.encounters.flatMap((e) => [
    ...e.spawnPoints,
    ...Object.values(e.deployment ?? {}).flat(),
  ])) {
    expect(
      Math.hypot(charge.x - point.x, charge.z - point.z),
    ).toBeGreaterThanOrEqual(6);
  }
});
it('bierze wysokość zalania i wygląd napisu z danych stacji', () => {
  const flood = level.floodFinale!;
  // W misji woda dochodzi pod peron; w kryjówce pompy trzymają ją niżej.
  expect(flood.surfaceY).toBeGreaterThanOrEqual(
    hideout.setPieces.find((p) => p.kind === 'waterSurface' && p.after === id)!
      .position.y,
  );
  expect(
    levelSchema.safeParse({
      ...level,
      floodFinale: { ...flood, surfaceY: flood.position.y },
    }).success,
  ).toBe(false);
  expect(level.terminalMessage).toMatchObject({ color: '#6dff4a', yawDeg: 0 });
});
/** Kryjówka w stanie, w jakim zastaje ją M15: po ukończeniu misji 1–14. */
const before = applyHubCampaign(
  loadHubLayout(hideout),
  new Set(
    [...missionDefinitions.values()]
      .filter((m) => m.number < 15)
      .map((m) => m.id),
  ),
);
/** Wagon Tea jest na czas obławy zamknięty: pełna bryła zamiast ścian, podłogi i mebli. */
const inHome = ({
  position: p,
  size: s,
}: {
  position: { x: number; y: number; z: number };
  size: { x: number; y: number; z: number };
}) =>
  p.x - s.x / 2 > -14.01 &&
  p.x + s.x / 2 < -0.49 &&
  p.y - s.y / 2 > -1.31 &&
  p.y + s.y / 2 < 2.31 &&
  p.z - s.z / 2 > 3.09 &&
  p.z + s.z / 2 < 5.91;
/** Kamienna Dolna (hala, trzy sale i schody kurierów) jest w misji zaspawana. */
const cell = before.rooms!.find(({ id }) => id === 'mentor')!;
const dolnaRooms = before.rooms!.filter(({ id }) => id.startsWith('dolna'));
const inDolna = ({
  position: p,
}: {
  position: { x: number; y: number; z: number };
}) =>
  dolnaRooms.some(
    ({ rect: r }) =>
      p.x > r.x0 - 0.2 &&
      p.x < r.x1 + 0.1 &&
      p.z > r.z0 - 0.1 &&
      p.z < r.z1 + 0.2,
  ) &&
  // Wspólna ściana Kuźni zostaje, a schody kurierów biegną pod czerpnią Seweryna.
  !(p.x < -33.5 && p.z < 9.3) &&
  !(
    p.y > -1.9 &&
    p.x > cell.rect.x0 - 0.5 &&
    p.z > cell.rect.z0 - 0.4 &&
    p.z < cell.rect.z1 + 0.5
  );
/** Bryły posłania i pacynek, które zasłaniały kratę szybu na antresoli. */
const atShaft = (b: (typeof before.blocks)[number]) =>
  b.visible === false &&
  b.position.x > 19.5 &&
  b.position.x < 22.5 &&
  b.position.y > 5 &&
  b.position.y < 7.5 &&
  b.position.z > -13 &&
  b.position.z < -11;
const shared = before.blocks.filter(
  (b) => !inHome(b) && !inDolna(b) && !atShaft(b),
);
it('zostawia wolne dojście do kraty szybu', () => {
  expect(before.blocks.some(atShaft)).toBe(true);
  expect(level.blocks.filter(atShaft)).toEqual([]);
});
/** Za kryjówką idą: bryła wagonu, płyta czerpni i siedem płyt Kamiennej Dolnej. */
const PLATES = 7;
const covers = level.blocks.slice(shared.length + 2 + PLATES);
it('stoi na tej samej stacji co kryjówka: po każdej jej zmianie `buildM15.mjs --level`', () => {
  // Obrót bryły jest w poziomie wpisany w rozmiar albo w rotację, więc porównujemy położenie i wysokość.
  const place = (b: {
    position: { x: number; y: number; z: number };
    size: { y: number };
  }) => [b.position.x, b.position.y, b.position.z, b.size.y];
  expect(level.blocks.slice(0, shared.length).map(place)).toEqual(
    shared.map(place),
  );
  expect(level.blocks[shared.length]!.size).toEqual({
    x: 13.5,
    y: 3.6,
    z: 2.8,
  });
  // Czerpnia Seweryna jest zaryglowana: płyta w drzwiach, bez wnętrza.
  const plate = level.blocks[shared.length + 1]!;
  expect(plate.position.z).toBeCloseTo((cell.door.z0 + cell.door.z1) / 2);
  expect(plate.size.y).toBeGreaterThan(2.3);
  expect(
    level.decor!.filter(
      ({ position: p }) =>
        p.x > cell.rect.x0 &&
        p.x < cell.rect.x1 - 0.7 &&
        p.z > cell.rect.z0 &&
        p.z < cell.rect.z1,
    ),
  ).toEqual([]);
  expect(level.blocks.filter(inHome)).toHaveLength(1);
  // Wagon zewsząd ten sam, tylko bez wnętrza.
  const models = level.decor!.map(({ model }) => model);
  expect(models).not.toContain('kz_home_wagon');
  expect(
    models.filter((m) => m.startsWith('kz_home_d') && m !== 'kz_home_door'),
  ).toEqual([]);
  const upstairs = before.decor!.filter((piece) => !inDolna(piece)).length;
  expect(level.decor!.length).toBeLessThan(upstairs + 1);
  expect(level.decor!.length).toBeGreaterThan(upstairs - 60);
  expect(covers.length).toBeGreaterThanOrEqual(12);
  for (const cover of covers) expect(cover.model).toBeDefined();
});
it('Kamienna Dolna jest zaspawana: nic z niej nie widać, a brama, okna i schody są zamknięte', () => {
  expect(dolnaRooms).toHaveLength(5);
  for (const list of [level.blocks, level.decor!, level.lights!, level.signs!])
    expect(list.filter(inDolna)).toEqual([]);
  const plates = level.blocks.slice(
    shared.length + 2,
    shared.length + 2 + PLATES,
  );
  const closed = (x: number, y: number, z: number) =>
    plates.some(
      ({ position: p, size: s }) =>
        Math.abs(p.x - x) <= s.x / 2 &&
        Math.abs(p.y - y) <= s.y / 2 &&
        Math.abs(p.z - z) <= 0.4,
    );
  for (let x = -49.2; x <= -45.2; x += 0.2)
    for (const y of [0.1, 1.5, 3.9]) expect(closed(x, y, 9.2)).toBe(true);
  for (const x of [-42.7, -39.25, -35.8])
    for (const dx of [-1.6, 0, 1.6])
      expect(closed(x + dx, 2.4, 9.2)).toBe(true);
  for (const x of [-30.9, -30.1, -29.3]) expect(closed(x, 1.2, 5.2)).toBe(true);
});
it('ma kolejność celów, fale i dialogi obrony stacji', () => {
  expect(level.objectiveOrder).toEqual([
    'antresola',
    'odnoga',
    'lacznosc',
    'skrzynia-1',
    'skrzynia-2',
    'magazyn',
    'zastawka',
    'szyb',
  ]);
  expect(level.encounters.every((e) => levelWaves.has(e.wave))).toBe(true);
  expect(mission.radio.at(-1)?.lines.at(-1)?.text).toBe('...Tomasz?');
  expect(
    mission.radio.find((r) => r.trigger === 'countdown:zastawka:10')?.lines[0]
      ?.speaker,
  ).toBe('szron');
  expect(mission.bonuses?.map((b) => b.reward)).toEqual([
    { data: 10 },
    { data: 10 },
    { data: 10 },
  ]);
  const ramps = level.blocks.filter((b) => b.walkable && b.rotation?.z);
  // Dwa zejścia do kanału oraz schody na antresolę i galerię południową.
  expect(ramps).toHaveLength(4);
  const zones = {
    deck: { x0: 4, z0: -13, x1: 24, z1: -8 },
    forge: { x0: -50, z0: -9, x1: -34, z1: 9 },
    server: { x0: -2, z0: 14, x1: 12, z1: 22 },
    platform_n: { x0: -28, z0: -13, x1: 28, z1: -7 },
    portal_e: { x0: 24, z0: -6, x1: 34, z1: 6 },
  };
  for (const [objective, zoneId] of [
    ['szyb', 'deck'],
    ['skrzynia-1', 'forge'],
    ['skrzynia-2', 'forge'],
    ['lacznosc', 'server'],
    ['magazyn', 'platform_n'],
    ['odnoga', 'portal_e'],
  ] as const) {
    const p = level.objectivePositions[objective]!,
      r = zones[zoneId];
    expect(p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1).toBe(true);
  }
  expect(level.objectivePositions.szyb!.y).toBe(5.5);
  expect(level.checkpoints.map((p) => p.id)).toEqual([
    'start',
    'lacznosc',
    'magazyn',
    'zastawka',
  ]);
});
it('odlicza ekstrakcję tylko w trzecim etapie i kończy ją również po wybiciu grupy', () => {
  const simulate = (clear: boolean) => {
    const events: string[] = [];
    const model = new MissionObjectives(
      mission,
      level.objectiveOrder,
      {},
      { signal: (e) => events.push(e), explode() {} },
      1,
      1,
      level.objectiveOrder,
    );
    model.step(61, level.playerSpawn);
    expect(model.objectives.magazyn).not.toBe('done');
    model.done('antresola');
    model.done('lacznosc');
    model.step(50, level.playerSpawn);
    model.resetTimers();
    model.step(59, level.playerSpawn);
    expect(model.objectives.magazyn).not.toBe('done');
    expect(
      events.filter((e) => e === 'objective:magazyn:progress:80'),
    ).toHaveLength(2);
    if (clear) expect(model.done('magazyn')).toBe(true);
    model.step(1, level.playerSpawn);
    expect(model.objectives.magazyn).toBe('done');
    expect(events.filter((e) => e === 'objective:magazyn:done')).toHaveLength(
      1,
    );
    return events;
  };
  expect(simulate(false)).toEqual(simulate(false));
  simulate(true);
});
async function missionRun(
  loadModels = false,
  world = new Scene(),
  checkpoint?: ReturnType<typeof createMemorySaveStore>,
) {
  const store = checkpoint ?? createMemorySaveStore();
  const meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry();
  const bus = new EventBus();
  const scene = new MissionScene({
    store,
    loadModels,
    navigate() {},
    params: new URLSearchParams(
      checkpoint ? { mission: id, continue: '1' } : { mission: id },
    ),
  });
  await scene.init(
    {
      commands,
      bus,
      debug: true,
      rng: new Rng('kamienna'),
      tuning: structuredClone(tuning),
      loop: new GameLoop({ step() {}, render() {} }),
    },
    world,
  );
  const room = scene['room']!;
  const tick = (frames: number) => {
    for (let i = 0; i < frames; i++)
      scene.step(SIM_DT, {
        held: new Set(),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      });
  };
  return { scene, room, commands, bus, store, tick };
}
it('prowadzi do celu wymaganego i równocześnie udostępnia interakcje poboczne', async () => {
  const { scene, room, commands } = await missionRun();
  try {
    const model = room.objectiveModel()!;
    const available = () =>
      model.mission.objectives
        .filter((o) => model.unlocked(o) && model.objectives[o.id] !== 'done')
        .map((o) => o.id);
    expect(available()).toEqual(['antresola', 'odnoga']);
    commands.execute('mission stage 2');
    expect(available()).toEqual(['lacznosc', 'skrzynia-1', 'skrzynia-2']);
  } finally {
    scene.dispose();
  }
});
it('wiązkami dwóch hakerów przerywa obronę, ponawia checkpoint i przestaje zadawać obrażenia po ich zabiciu', async () => {
  const { scene, room, commands, tick, bus, store } = await missionRun();
  try {
    const signal = vi.spyOn(
      scene as unknown as { signal(trigger: string): void },
      'signal',
    );
    const sources = new Set<number>();
    bus.on('damage_dealt', (e) => {
      if (e.source !== null && e.tags.includes('#hack')) sources.add(e.source);
    });
    // Strzelcy ostrzeliwują bezczynnego gracza z dystansu; test mierzy tylko tempo hakerów.
    commands.execute('god');
    commands.execute('mission stage 2');
    commands.execute('tp 8.6 16.4 0 0 0');
    const terminal = () =>
      scene.query('mission') as {
        terminalHp: number;
        state: string;
        failureMessage?: string;
      };
    const hp = tuning.missions.kamienna.terminalHp;
    expect(terminal().terminalHp).toBe(hp);
    let seconds = 0;
    while (seconds < 46 && terminal().state === 'playing') {
      tick(1);
      seconds += SIM_DT;
    }
    console.info('Dwaj hakerzy', seconds);
    expect(sources.size).toBe(2);
    expect(
      signal.mock.calls.filter(([name]) => name === 'terminal:half'),
    ).toHaveLength(1);
    expect(seconds).toBeGreaterThanOrEqual(20);
    expect(seconds).toBeLessThanOrEqual(25);
    expect(terminal()).toMatchObject({
      state: 'respawning',
      terminalHp: 0,
      failureMessage: 'Terminal Bajta zniszczony — łączność zerwana.',
    });
    await scene['saving'];
    expect((await store.loadMission!())?.checkpointId).toBe('lacznosc');
    tick(Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 1);
    expect(terminal()).toMatchObject({ state: 'playing', terminalHp: hp });
    tick(12 * 60);
    const damaged = terminal().terminalHp;
    expect(damaged).toBeLessThan(hp);
    commands.execute('kill all');
    tick(8 * 60);
    expect(terminal().terminalHp).toBe(damaged);

    commands.execute('mission stage 2');
    tick(4 * 60);
    const targets: number[] = [];
    room['manager'].forEach((e) => {
      if (e.definition.kind === 'hacker') targets.push(e.id);
    });
    expect(targets).toHaveLength(2);
    room['damage'].deal(targets[1]!, {
      source: room.playerId,
      amount: 9999,
      tags: ['#debug'],
    });
    seconds = 4;
    while (seconds < 50 && terminal().state === 'playing') {
      tick(1);
      seconds += SIM_DT;
    }
    console.info('Jeden haker', seconds);
    expect(seconds).toBeGreaterThan(36);
    expect(seconds).toBeLessThan(45);
    expect(terminal().terminalHp).toBe(0);
  } finally {
    scene.dispose();
  }
});
it('każde stanowisko hakera w łączności ma czystą linię strzału do terminala', async () => {
  const { scene, room } = await missionRun();
  try {
    const to = level.objectivePositions.lacznosc!;
    const posts = level.encounters.find((e) => e.id === 'kladka')!.deployment!
      .hacker!;
    expect(posts.length).toBeGreaterThanOrEqual(4);
    for (const post of posts.filter((p) => p.z > 14)) {
      const d = { x: to.x - post.x, y: 0, z: to.z - post.z };
      const length = Math.hypot(d.x, d.z);
      expect(
        room['castWall'](
          { x: post.x, y: 1.4, z: post.z },
          { x: d.x / length, y: 0, z: d.z / length },
          length - 1,
        ),
        `${post.x}, ${post.z}`,
      ).toBeNull();
    }
  } finally {
    scene.dispose();
  }
});
it('wznawia zapis łączności z pełną wytrzymałością terminalu', async () => {
  const first = await missionRun();
  try {
    first.commands.execute('mission stage 2');
    first.tick(10 * 60);
    const hp = tuning.missions.kamienna.terminalHp;
    const health = (first.scene.query('mission') as { terminalHp: number })
      .terminalHp;
    expect(health).toBeGreaterThan(0);
    expect(health).toBeLessThan(hp);
    await first.scene['saving'];
    first.scene.dispose();
    const resumed = await missionRun(false, new Scene(), first.store);
    try {
      expect(resumed.scene.query('mission')).toMatchObject({
        state: 'playing',
        checkpointId: 'lacznosc',
        terminalHp: hp,
      });
    } finally {
      resumed.scene.dispose();
    }
  } finally {
    first.scene.dispose();
  }
});
it('ponawia 60 sekund po śmierci i wycofuje żywy oddział bez zabójstw i łupu', async () => {
  const { scene, room, commands, tick, bus } = await missionRun();
  try {
    commands.execute('mission stage 3');
    commands.execute('god');
    tick(50 * 60);
    bus.emit('player_died', { id: room.playerId });
    tick(Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 1);
    tick(59 * 60);
    expect(scene.query('mission')).toMatchObject({
      state: 'playing',
      activeEncounters: ['ekstrakcja'],
      objectives: { magazyn: 'pending' },
    });
    const group = new Map<number, string>();
    room['manager'].forEach((e) => {
      if (!e.removed && e.current.state !== 'dead')
        group.set(e.id, e.definition.id);
    });
    expect([...group.values()].sort()).toEqual([
      'drone',
      'drone',
      'executor',
      'shielder',
      'shielder',
    ]);
    const kills = scene.query('kills');
    const death = vi.fn();
    bus.on('enemy_killed', death);
    tick(62);
    expect(scene.query('mission')).toMatchObject({
      objectives: { magazyn: 'done' },
    });
    expect([...group.keys()].filter((id) => room['damage'].health(id))).toEqual(
      [],
    );
    expect(scene.query('kills')).toBe(kills);
    expect(death).not.toHaveBeenCalled();
  } finally {
    scene.dispose();
  }
});
it('zatapia obsadę po dojściu tafli i przez 30 sekund nie odtwarza fal', async () => {
  const { scene, room, commands, tick, bus } = await missionRun();
  try {
    commands.execute('mission stage 4');
    commands.execute('god');
    const victims = new Set<number>();
    bus.on('enemy_killed', (e) => victims.add(e.id));
    const basin = room.spawnEncounterEnemy('turret', { x: 0, y: -1.6, z: 0 })!;
    const platform = room.spawnEncounterEnemy('turret', { x: 10, y: 0, z: 7 })!;
    const sniper = room.spawnEncounterEnemy('sniper', { x: 6, y: 5.5, z: 1 })!;
    expect([basin, platform, sniper]).not.toContain(null);
    commands.execute('flood now');
    const spawns = vi.spyOn(room['manager'], 'spawn');
    tick(30);
    expect(victims.has(basin)).toBe(false);
    tick(205);
    expect(victims.has(basin)).toBe(true);
    expect(victims.has(platform)).toBe(false);
    expect(victims.has(sniper)).toBe(false);
    tick(30 * 60);
    expect(spawns).not.toHaveBeenCalled();
    expect(scene.query('mission')).toMatchObject({
      state: 'playing',
      floodElapsedS: 4,
    });
  } finally {
    scene.dispose();
  }
});
it('odrzuca komendy w stanie failed bez zapisu nowej próby', async () => {
  const { scene, commands, store } = await missionRun();
  try {
    scene['failPayload']();
    await scene['saving'];
    expect(scene.query('mission')).toMatchObject({ state: 'failed' });
    expect(commands.execute('mission stage 1')).toBe('Misja nieaktywna.');
    expect(commands.execute('flood now')).toBe('Misja nieaktywna.');
    await scene['saving'];
    expect(await store.loadMission!()).toBeNull();
  } finally {
    scene.dispose();
  }
});

function loadLocalModels() {
  return vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) => {
      const data = await readFile('public' + url);
      return new GLTFLoader().parseAsync(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
        '',
      );
    });
}
it('scala statykę w widokach serwerowni, magazynu i galerii', async () => {
  const loader = loadLocalModels();
  const world = new Scene();
  const { scene } = await missionRun(true, world);
  try {
    const camera = new PerspectiveCamera(90, 16 / 9, 0.1, 200);
    let decals = 0;
    for (const [name, x, y, z] of [
      ['serwerownia', 3, 1.7, 15],
      ['magazyn', 18, 1.7, -8.4],
      ['galeria', 9, 7.2, -10],
    ] as const) {
      camera.position.set(x, y, z);
      camera.lookAt(0, 1, 0);
      camera.updateMatrixWorld();
      world.updateMatrixWorld(true);
      const frustum = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      const materials = new Set<string>();
      let meshes = 0;
      let flatSinglePass = 0;
      world.traverseVisible((o) => {
        if (
          !(o instanceof Mesh) ||
          (o.frustumCulled && !frustum.intersectsObject(o))
        )
          return;
        meshes++;
        if (
          o.material.transparent &&
          o.material.forceSinglePass &&
          o.material.polygonOffset
        )
          flatSinglePass++;
        for (const mat of Array.isArray(o.material) ? o.material : [o.material])
          materials.add(mat.uuid);
      });
      console.info(name, { meshes, materials: materials.size, flatSinglePass });
      expect(meshes, name).toBeLessThanOrEqual(360);
      decals += flatSinglePass;
    }
    // Serwerownia nie ma plam na podłodze; hala i galeria mają.
    expect(decals).toBeGreaterThan(0);
  } finally {
    scene.dispose();
    loader.mockRestore();
  }
});
it('sprawdza barwy osłon, rekwizytów, świateł, napisu i cząstek powodziowej stacji', async () => {
  const loader = loadLocalModels();
  const { scene } = await missionRun();
  try {
    const assertPalette = (root: Object3D) => {
      const colors: string[] = [];
      root.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          if (m.color instanceof Color)
            colors.push('#' + m.color.getHexString());
          if (m.emissive instanceof Color)
            colors.push('#' + m.emissive.getHexString());
        }
      });
      expect(colors.length).toBeGreaterThan(0);
      colors.forEach(checkColor);
    };
    const checkColor = (hex: string) => {
      const { h, s } = new Color(hex).getHSL({ h: 0, s: 0, l: 0 });
      expect(
        s > 0.55 &&
          (h * 360 < 12 ||
            h * 360 > 348 ||
            (h * 360 >= 172 && h * 360 <= 193) ||
            (h * 360 >= 293 && h * 360 <= 327)),
        hex,
      ).toBe(false);
    };
    for (const cover of covers)
      checkColor('#' + getMaterial(cover.material!).color.getHexString());
    for (const model of new Set(
      covers
        .map((b) => b.model!)
        .concat(level.decor!.slice(-1).map((d) => d.model)),
    ))
      assertPalette((await cloneCityModel(model))!);
    const model = scene['room']!.objectiveModel()!;
    const view = new MissionView(model, tuning.mission.zoneRadiusM);
    for (const o of model.mission.objectives.filter(isOptional)) {
      const p = model.position(o)!;
      assertPalette(
        view.root.children.find(
          (c) =>
            c.position.x === p.x &&
            c.position.y === p.y &&
            c.position.z === p.z,
        )!,
      );
    }
    view.dispose();
    checkColor(level.terminalMessage!.color!);
    level.lights!.slice(-5).forEach((l) => checkColor(l.color));
    const fx = new AmbientFx(level.ambientFx!.slice(-4));
    fx.update(1.1, 1.1, new PerspectiveCamera());
    for (const batch of [fx.steam, fx.sparks]) {
      const emitted = batch.pool.particles.filter((p) => p.life > 0);
      expect(emitted.length).toBeGreaterThan(0);
      emitted.forEach((p) =>
        checkColor('#' + p.color.toString(16).padStart(6, '0')),
      );
    }
    fx.dispose();
  } finally {
    scene.dispose();
    loader.mockRestore();
  }
});
it('otwarcie zastawki usuwa obsadę torów bez kredytu, rani gracza i zapisuje zalanie', async () => {
  const store = createMemorySaveStore(),
    meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry(),
    bus = new EventBus();
  const ctx = {
    commands,
    bus,
    debug: true,
    rng: new Rng('kamienna'),
    tuning: structuredClone(tuning),
    loop: new GameLoop({ step() {}, render() {} }),
  };
  const create = (resume = false) =>
    new MissionScene({
      store,
      loadModels: false,
      navigate() {},
      params: new URLSearchParams(
        'mission=' + id + (resume ? '&continue=1' : ''),
      ),
    });
  let scene = create();
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) {
      scene.step(SIM_DT, {
        held: new Set(),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      });
    }
  };
  const hits: number[] = [];
  bus.on('damage_dealt', (e) => {
    if (
      e.source === null &&
      e.tags.includes('#hazard') &&
      e.statuses?.some((s) => s.id === 'slowed')
    )
      hits.push(e.amount);
  });
  const drowned: number[] = [];
  bus.on('enemy_killed', (e) => {
    if (e.killer === null) drowned.push(e.id);
  });
  try {
    const world = new Scene();
    await scene.init(ctx, world);

    commands.execute('mission stage 4');
    await expect
      .poll(async () => (await store.loadMission!())?.countdown?.running)
      .toBe(true);
    const dryCheckpoint = (await store.loadMission!())!;
    tick(180);
    expect(scene.query('mission')).toMatchObject({
      activeEncounters: ['napor'],
    });
    scene.render(1);

    commands.execute('tp 5 2 -90 0 -1.6');
    commands.execute('flood now');
    tick(241);
    scene.render(1);
    expect(hits.length).toBeGreaterThan(0);
    expect(drowned.length).toBeGreaterThan(0);
    expect(scene.query('mission')).toMatchObject({
      activeEncounters: [],
      floodElapsedS: 4,
      objectives: { zastawka: 'done' },
    });
    await expect
      .poll(async () => (await store.loadMission!())?.floodElapsedS)
      .toBe(4);
    const wetCheckpoint = (await store.loadMission!())!;
    const firstHits = [...hits],
      firstDrowned = drowned.length;
    scene.dispose();
    await store.saveMission!(dryCheckpoint);
    scene = create(true);
    await scene.init(ctx, new Scene());
    hits.length = drowned.length = 0;
    tick(180);
    commands.execute('tp 5 2 -90 0 -1.6');
    commands.execute('flood now');
    tick(241);
    expect(hits).toEqual(firstHits);
    expect(drowned).toHaveLength(firstDrowned);
    await expect
      .poll(async () => (await store.loadMission!())?.floodElapsedS)
      .toBe(4);
    scene.dispose();
    // Odwrót na antresolę ma pozwolić przeżyć pełne 72 s bez komendy god.
    await store.saveMission!(dryCheckpoint);
    scene = create(true);
    await scene.init(ctx, new Scene());
    commands.execute('tp 21.6 -11.7 0 0 5.5');
    tick(72 * 60 - 2);
    expect(scene.query('mission')).toMatchObject({
      activeEncounters: ['napor'],
    });
    tick(4);
    expect(scene.query('mission')).toMatchObject({
      state: 'playing',
      objectives: { zastawka: 'done' },
    });
    await expect
      .poll(async () => (await store.loadMission!())?.objectives.zastawka)
      .toBe('done');
    scene.dispose();
    await store.saveMission!(wetCheckpoint);
    scene = create(true);
    await scene.init(ctx, new Scene());
    tick(2);
    expect(scene.query('mission')).toMatchObject({
      activeEncounters: [],
      floodElapsedS: 4,
    });
    commands.execute('tp 21.6 -11.7 0 0 5.5');
    tick(70);
    await expect
      .poll(async () => (await store.loadMeta())?.meta.campaign.completed)
      .toContain(id);
    await scene['saving'];
    expect(scene.query('mission')).toMatchObject({ state: 'summary' });
    const saved = await store.loadMission!();
    expect(commands.execute('mission stage 1')).toBe('Misja nieaktywna.');
    expect(commands.execute('flood now')).toBe('Misja nieaktywna.');
    await scene['saving'];
    expect(await store.loadMission!()).toEqual(saved);
    expect((await store.loadMeta())!.meta.data).toBeGreaterThanOrEqual(
      meta.data + 175,
    );
  } finally {
    scene.dispose();
  }
}, 120000);

it('paski obrony mają podpisy z fabuły zamiast domyślnego „Transfer”', () => {
  const labels = Object.fromEntries(
    mission.objectives
      .filter((o) => o.kind === 'defend')
      .map((o) => [o.id, [o.progressLabel, o.pausedLabel]]),
  );
  expect(labels).toEqual({
    antresola: [
      'Ewakuacja kamertonów',
      'EWAKUACJA WSTRZYMANA — wróć pod schody',
    ],
    lacznosc: [
      'Czyszczenie terminala',
      'CZYSZCZENIE WSTRZYMANE — wróć do terminalu',
    ],
  });
});
it('obraca ramę wyjścia przodem do nadchodzącego gracza', () => {
  const checked: string[] = [];
  for (const mission of missionDefinitions.values()) {
    const exit = mission.objectives.find((o) => o.kind === 'exit');
    if (exit?.kind !== 'exit' || exit.yaw === undefined) continue;
    checked.push(mission.id);
    const model = new MissionObjectives(
      mission,
      [exit.id],
      { objectives: {}, objectiveProgress: {} },
      {} as never,
      1,
      1,
    );
    const view = new MissionView(model, 1);
    const frame = view.root.children.find(
      (o) =>
        Math.hypot(
          o.position.x - exit.position.x,
          o.position.z - exit.position.z,
        ) < 1e-6 && Math.abs(o.rotation.y - exit.yaw!) < 1e-6,
    );
    expect(frame, mission.id).toBeDefined();
    // Gracz nadchodzi od poprzedniego celu, a gdy ten leży przy samej ramie albo jest ich kilka, od ostatniego checkpointu.
    const before = mission.objectives.filter((o) =>
      exit.unlockAfter?.includes(o.id),
    );
    const last =
      before.length === 1 && 'position' in before[0]!
        ? before[0].position
        : undefined;
    const near =
      !last ||
      Math.hypot(last.x - exit.position.x, last.z - exit.position.z) < 2;
    const to = near
      ? levelDefinitions.get(mission.level!)!.checkpoints.at(-1)!.position
      : last;
    const dot =
      (to.x - exit.position.x) * Math.sin(exit.yaw) +
      (to.z - exit.position.z) * Math.cos(exit.yaw);
    expect(dot, mission.id).toBeGreaterThan(0);
    view.dispose();
  }
  expect(checked).toContain('m02-punkt-kontrolny');
});
