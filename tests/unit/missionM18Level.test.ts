import { expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene } from 'three';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { saveMetaManager } from '../../src/progression/metaSave';
import { MissionScene } from '../../src/scenes/mission';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { bindCombatDifficulty } from '../../src/world/difficulty';
import { ArenaSurfaceNavigation } from '../../src/world/arenaSurfaceNavigation';
import { insideLevelZone } from '../../src/world/levelRuntime';
import { auditMap } from '../../src/world/mapAudit';
import { missionDefinitions } from '../../src/world/missions';
import { ChorusView } from '../../src/render/chorusView';
import type { EntityId } from '../../src/core/events';
import type { Vec3 } from '../../src/core/math';

const id = 'm18-strojenie';
const mission = missionDefinitions.get(id)!;
const level = levelDefinitions.get(id)!;
type ChorusStatus = {
  civilianIds: EntityId[];
  tymonId?: EntityId;
  relayId: EntityId;
  relayHp: number;
  active: boolean;
  openS: number;
  periodS: number;
  elapsedS: number;
  parries: number;
  warned: boolean;
};
async function missionRun(
  loadModels = false,
  world = new Scene(),
  checkpoint?: ReturnType<typeof createMemorySaveStore>,
) {
  const store = checkpoint ?? createMemorySaveStore(),
    meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry(),
    bus = new EventBus();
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
      rng: new Rng('targ'),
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
  return { scene, room, world, commands, bus, store, tick };
}

it('ciało Akordowca zatrzymuje Kuriera, pomija namierzanie i przeżywa trafienia z jednym ostrzeżeniem', async () => {
  const { scene, room, tick } = await missionRun();
  try {
    const signal = vi.spyOn(
      scene as unknown as { signal(key: string): void },
      'signal',
    );
    const state = () => scene.query('chorus') as ChorusStatus;
    expect(scene.query('mission')).toMatchObject({ blackout: true });
    const lights = scene['level'].lights!;
    expect(lights.filter((l) => l.grid).every((l) => l.intensity === 0)).toBe(
      true,
    );
    expect(lights.filter((l) => !l.grid).every((l) => l.intensity > 0)).toBe(
      true,
    );
    const pulse = vi.fn();
    room['ctx'].bus.on('chorus:pulse', pulse);
    tick(145);
    expect(pulse).not.toHaveBeenCalled();
    const support = room.spawnEncounterEnemy('drone', { x: 14, y: 2, z: 1 })!;
    scene['chorusRoom']!.join(support, false);
    tick(144);
    expect(pulse).toHaveBeenCalledWith({ ids: [] });
    room['manager'].despawnAll();
    const citizen = state().civilianIds[0]!;
    const p = level.civilians![0]!.position;
    room.teleportPlayer({ ...p, z: p.z + 1.7 }, 0);
    for (let i = 0; i < 90; i++) {
      scene.step(SIM_DT, {
        held: new Set(['moveForward']),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      });
      const position = room.query('playerPos') as Vec3;
      expect(Math.hypot(position.x - p.x, position.z - p.z)).toBeGreaterThan(
        0.65,
      );
      if (i === 20)
        expect(position.z - p.z).toBeCloseTo(
          tuning.civilians.radiusM + tuning.player.capsuleRadius,
          1,
        );
    }
    expect(room['player']['aimTargets']!()).toEqual([]);
    const health = room['damage'].health(citizen)!;
    room.fireEncounterProjectile({
      owner: room.playerId,
      team: 'player',
      origin: { x: p.x, y: p.y + 1, z: p.z + 1 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 60,
      damage: 10000,
      tags: ['#gun'],
    });
    tick(2);
    expect(state().warned).toBe(true);
    expect(health.current).toBe(health.max);
    for (const tag of ['#melee', '#gun', '#power'])
      expect(
        room['damage'].deal(citizen, {
          source: room.playerId,
          amount: 1000,
          tags: [tag],
        }),
      ).toBe(0);
    tick(1);
    expect(health.current).toBe(health.max);
    expect(state().warned).toBe(true);
    expect(
      signal.mock.calls.filter(([key]) => key === 'chorus:civilian'),
    ).toHaveLength(1);
  } finally {
    scene.dispose();
  }
});

it('próg pojmania otwiera osłonę na dwanaście sekund, po utracie okna Tymon wraca do walki', async () => {
  const { scene, room, bus, commands, tick, world } = await missionRun();
  try {
    const state = () => scene.query('chorus') as ChorusStatus;
    const damage = room['damage'];
    const hit = (target: number) =>
      damage.deal(target, {
        source: room.playerId,
        amount: 10000,
        tags: ['#gun', '#heavy'],
      });
    const off = vi.fn(() => [...scene['runtime'].active]);
    bus.on('chorus:off', off);
    expect(hit(state().relayId)).toBe(0);
    commands.execute('mission stage 3');
    room.teleportPlayer({ x: 149, y: 0, z: 1 }, -90);
    tick(8);
    const tymon = state().tymonId!;
    expect(tymon).toBeDefined();
    tick(35);
    room['manager'].forEach((e) => {
      if (e.id !== tymon) hit(e.id);
    });
    const boss = room['enemy'](tymon)!;
    expect(boss.definition.attackTags).toEqual(['#melee']);
    room.teleportPlayer(
      { ...boss.current.position, x: boss.current.position.x - 1.45 },
      -90,
    );
    for (let i = 0; i < 480 && boss.current.state !== 'swing'; i++) tick(1);
    expect(boss.current.state).toBe('swing');
    const hp = damage.health(tymon)!;
    expect(Reflect.get(boss, 'hitbox')).toBeDefined();
    // Zwykły pocisk przekracza próg pojmania bez ogłuszenia ciężkim trafieniem.
    expect(
      damage.deal(tymon, {
        source: room.playerId,
        amount: 10000,
        tags: ['#gun'],
      }),
    ).toBeGreaterThan(0);
    tick(1);
    expect(hp.current / hp.max).toBeCloseTo(0.1);
    expect(hp.dead).toBe(false);
    expect(Reflect.get(boss, 'hitbox')).toBeUndefined();
    expect(state().openS).toBeCloseTo(12, 1);
    room.teleportPlayer({ x: 134, y: 3, z: 0 }, 90);
    tick(715);
    expect(state().openS).toBeGreaterThan(0);
    tick(7);
    expect(state().openS).toBe(0);
    expect(hp.current / hp.max).toBeCloseTo(0.3);
    expect(hit(state().relayId)).toBe(0);
    hit(tymon);
    tick(1);
    expect(state().openS).toBeGreaterThan(11);
    scene.render(1, SIM_DT);
    const crowd = world.getObjectByName('chorus-crowd') as Mesh;
    const standing = crowd.geometry;
    const cleared = vi.fn();
    bus.on('wave_cleared', cleared);
    const core = level.chorusRelay!.position;
    room.fireEncounterProjectile({
      owner: room.playerId,
      team: 'player',
      origin: { ...core, x: core.x - 1.6 },
      dir: { x: 1, y: 0, z: 0 },
      speed: 100,
      damage: 10000,
      tags: ['#gun'],
    });
    tick(2);
    scene.render(1, SIM_DT);
    expect(state().active).toBe(false);
    expect(off).toHaveBeenCalledTimes(1);
    expect(off).toHaveReturnedWith([]);
    expect(scene['runtime'].active.has('tymon')).toBe(false);
    expect(scene['runtime'].inCombat).toBe(false);
    expect(cleared).toHaveBeenCalledTimes(1);
    expect(world.getObjectByName('chorus-implants')!.visible).toBe(false);
    expect(crowd.geometry).not.toBe(standing);
    expect(scene['chorusRoom']!.canAttack(tymon)).toBe(true);
    expect(scene['snapshot'].checkpointId).toBe('po-przekazniku');
    const escort = scene['escortRoom']!;
    const goal = mission.objectives.find((o) => o.id === 'winda')!;
    expect(escort.canEscort(goal)).toBe(false);
    const elevator = level.escort!.station;
    const route = [
      { x: 156, y: 0, z: 3.5 },
      { x: 161, y: 0, z: 4.1 },
      { x: 168, y: 0, z: 3.8 },
      { x: 173, y: -0.32, z: 1 },
      { x: 177, y: -1.44, z: 0 },
      { x: 182, y: -2.4, z: 0 },
      elevator,
    ];
    for (const point of route) {
      room.teleportPlayer(point, 0);
      tick(180);
    }
    expect(escort.escort.snapshot().state).toBe('evacuated');
    expect(room.objectiveModel()!.objectives['winda']).toBe('done');
    expect(
      damage.deal(escort['escortId']!, {
        source: tymon,
        amount: 10000,
        tags: ['#gun'],
      }),
    ).toBe(0);
  } finally {
    scene.dispose();
  }
});

it('przy trzech wzmacniaczach spowalnia plac', async () => {
  const { scene, room, tick } = await missionRun();
  try {
    const state = () => scene.query('chorus') as ChorusStatus;
    const model = room.objectiveModel()!;
    expect(model.done('targ')).toBe(true);
    for (const amp of level.chorusRelay!.amplifiers) {
      room.teleportPlayer(level.objectivePositions[amp]!, 0);
      tick(65);
      expect(model.objectives[amp]).toBe('done');
    }
    expect(scene['runtime'].bonusStates['wzmacniacze']).toBe('done');
    room.teleportPlayer({ x: 149, y: 0, z: 0 }, 0);
    tick(8);
    expect(state().periodS).toBe(3);
    expect(state().tymonId).toBeDefined();
  } finally {
    scene.dispose();
  }
});

it('zalicza pięć rzeczywistych parowań, w tym pocisk salwy po zamknięciu okna', async () => {
  const { scene, room, commands, bus } = await missionRun();
  try {
    const chorus = scene['chorusRoom']!;
    room.teleportPlayer({ x: 29, y: 0, z: 0 }, -90);
    commands.execute('god');
    commands.execute('hold blade');
    const parries: { shot: boolean; elapsed: number }[] = [];
    bus.on('parry_success', (e) => {
      if (e.defender === room.playerId)
        parries.push({
          shot: e.projectile !== null,
          elapsed: (scene.query('chorus') as ChorusStatus).elapsedS,
        });
    });
    for (const kind of ['assaulter', 'gunner']) {
      const melee = kind === 'assaulter';
      const enemy = room.spawnEncounterEnemy(
        kind,
        { x: 29 + (melee ? 1.5 : 9), y: 0, z: 0 },
        [{ stat: 'maxHealth', type: 'mult', value: 10, source: 'test' }],
      )!;
      chorus.join(enemy);
      for (
        let frame = 0;
        frame < 2400 && chorus.parries < (melee ? 4 : 5);
        frame++
      ) {
        const foe = room['enemy'](enemy);
        if (foe) {
          const p = room.playerSnapshot().position;
          commands.execute(
            'look ' +
              (Math.atan2(
                p.x - foe.current.position.x,
                p.z - foe.current.position.z,
              ) *
                180) /
                Math.PI,
          );
        }
        scene.step(SIM_DT, {
          held: new Set(frame % 7 !== 1 ? ['block'] : []),
          pressed: new Set(),
          released: new Set(),
          lookDelta: { x: 0, y: 0 },
        });
      }
      expect(chorus.parries, kind).toBeGreaterThanOrEqual(melee ? 4 : 5);
      room['manager'].despawnAll();
    }
    expect(chorus.countParry(null)).toBe(false);
    expect(parries.some((p) => !p.shot)).toBe(true);
    expect(parries.some((p) => p.shot && p.elapsed >= 0.35)).toBe(true);
    expect(scene['runtime'].bonusStates['parowania']).toBe('done');
  } finally {
    scene.dispose();
  }
});

it('ładuje cele, spotkania, eskortę i checkpointy w kolejności scenariusza', () => {
  expect(mission).toMatchObject({
    number: 18,
    act: 3,
    requires: ['m17-przerwa-w-dostawie'],
    rewards: { firstClear: { data: 130 } },
  });
  expect(
    mission.objectives
      .filter((o) => !('optional' in o && o.optional))
      .map((o) => [o.id, o.kind]),
  ).toEqual([
    ['targ', 'reach'],
    ['wezel', 'reach'],
    ['tymon', 'subdue'],
    ['przekaznik', 'interact'],
    ['winda', 'exit'],
  ]);
  expect(mission.objectives.find((o) => o.id === 'tymon')).toMatchObject({
    hpFraction: 0.1,
    neutralizeWith: 'przekaznik',
  });
  expect(mission.objectives.find((o) => o.id === 'winda')).toMatchObject({
    withEscort: true,
    unlockAfter: ['przekaznik'],
  });
  expect(level.escort).toMatchObject({
    id: 'tymon',
    hideSpots: [],
    startAfter: { kind: 'objective', id: 'przekaznik' },
  });
  expect(level.checkpoints.map((c) => c.id)).toEqual([
    'start',
    'przed-targiem',
    'przed-wezlem',
    'przed-placem',
    'po-przekazniku',
  ]);
  const navigation = new ArenaSurfaceNavigation(
    { ...level, doors: [] },
    tuning,
  );
  let previous = level.playerSpawn;
  for (const target of ['targ', 'wezel', 'tymon', 'przekaznik', 'winda']) {
    const next = level.objectivePositions[target]!;
    expect(navigation.path(previous, next).length, target).toBeGreaterThan(0);
    previous = next;
  }
  const squads = Object.fromEntries(
    level.encounters.map((e) => [
      e.id,
      Object.fromEntries(
        levelWaves
          .get(e.wave)!
          .waves.flatMap((w) => w.groups.map((g) => [g.enemy, g.count])),
      ),
    ]),
  );
  expect(squads).toEqual({
    krag: { assaulter: 3, gunner: 1 },
    pasaz: { drone: 3 },
    wezel: { shielder: 2, gunner: 1, drone: 1, hacker: 1 },
    tymon: { executor: 1 },
    obstawa: { gunner: 2, drone: 1 },
  });
  for (const e of level.encounters)
    if (e.id === 'pasaz') expect(e.chorus).toBeUndefined();
    else
      expect(e.chorus).toEqual(
        ['tymon', 'obstawa'].includes(e.id)
          ? { periodS: 2.4, windowS: 0.35, periodSIfBonus: 3 }
          : { periodS: 2.4, windowS: 0.35 },
      );
  expect(mission.bonuses).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'parriesOnPulse',
        count: 5,
        reward: { data: 25 },
      }),
      expect.objectContaining({
        kind: 'allObjectives',
        beforeSection: 'plac',
        objectives: level.chorusRelay!.amplifiers,
        reward: { data: 30 },
      }),
    ]),
  );
});

it('skalowanie grup Chóru korzysta z trudności runu', async () => {
  const { scene, room, bus, tick } = await missionRun();
  try {
    bindCombatDifficulty(bus, 'hard');
    room.teleportPlayer({ x: 55, y: 0, z: 1 }, 0);
    tick(80);
    const spawns = scene['active'].get('krag')!.director.spawnLog;
    expect(spawns.filter((s) => s.enemy === 'assaulter')).toHaveLength(4);
  } finally {
    scene.dispose();
  }
});

it('rozmieszcza cywilów pod wiatami, wygasza targ i mieści światła w budżecie', () => {
  expect(level).toMatchObject({
    blackoutAtStart: true,
    staticBatching: true,
    theme: 'neonStreet',
    weather: 'bulwarNightMarket',
  });
  const population = level.sections.map((s) => [
    s.id,
    level.civilians!.filter((c) => insideLevelZone(c.position, s.zone)).length,
  ]);
  expect(Object.fromEntries(population)).toEqual({
    schody: 2,
    obrzeza: 0,
    targ: 16,
    pasaze: 0,
    wezel: 7,
    pomosty: 0,
    plac: 8,
    rampa: 0,
  });
  expect(level.civilians).toHaveLength(33);
  const screens = level.sightScreenBlocks!.map((index) => level.blocks[index]!);
  expect(screens).toHaveLength(7);
  for (let i = 0; i < 6; i += 2) {
    const [a, b] = screens.slice(i, i + 2);
    const opening = (s: (typeof screens)[number]) =>
      (s.position.z -
        Math.sign(s.position.z) * (s.size.z / 2 + (i === 0 ? 6.5 : 5))) /
      2;
    expect(Math.abs(opening(a!) - opening(b!))).toBeGreaterThanOrEqual(6);
  }
  // Promień na wysokości oczu pomiędzy przekrojami sektorów musi przeciąć pełną płytę.
  for (const [from, to, widthA, widthB] of [
    [20, 58, 7, 20],
    [32, 84, 13, 10],
    [58, 106, 20, 20],
    [84, 134, 10, 6],
  ] as const) {
    for (let z = -widthA / 2; z <= widthA / 2; z += 0.5) {
      for (let end = -widthB / 2; end <= widthB / 2; end += 0.5) {
        const blocked = screens.some((b) => {
          const u = (b.position.x - from) / (to - from);
          const rayZ = z + u * (end - z);
          const rayY = 1.7 + (to === 134 ? 3 * u : 0);
          return (
            u > 0 &&
            u < 1 &&
            Math.abs(rayZ - b.position.z) <= b.size.z / 2 &&
            Math.abs(rayY - b.position.y) <= b.size.y / 2
          );
        });
        expect(blocked, `widok ${from},${z} → ${to},${end}`).toBe(true);
      }
    }
  }
  const market = level.sections.find((s) => s.id === 'targ')!;
  // Modele miejskiej sieci rysują się osobno, bez łączenia statyki, więc ich liczba ma limit.
  expect(
    level.decor!.filter(
      (d) => d.grid && insideLevelZone(d.position, market.zone),
    ).length,
  ).toBeLessThanOrEqual(10);
  const mast = level.blocks.filter(
    (b) =>
      Math.hypot(
        b.position.x - level.chorusRelay!.emitter.x,
        b.position.z - level.chorusRelay!.emitter.z,
      ) < 0.01,
  );
  expect(mast.map((b) => b.size.x)).toEqual([0.5, 0.35, 0.22]);
  expect(mast.reduce((h, b) => h + b.size.y, 0)).toBeCloseTo(7);
  expect(level.sections.find((s) => s.id === 'plac')!.zone).toMatchObject({
    size: { x: 26, z: 22 },
  });
  expect(level.setPieces!.find((s) => s.kind === 'waterSurface')).toBeDefined();
  expect(level.hazards ?? []).toHaveLength(0);
  // Naraz świeci tylko pula najbliższych źródeł; limit pilnuje odcinka, nie całej trasy.
  for (const section of level.sections)
    expect(
      level.lights!.filter((l) => insideLevelZone(l.position, section.zone))
        .length,
      section.id,
    ).toBeLessThanOrEqual(24);
  expect(auditMap(level).filter((f) => f.severity === 'error')).toEqual([]);
  const palette = new Set([
    '#ffae1a',
    '#fff1d6',
    '#6dff4a',
    '#8a5cff',
    '#3d7bff',
  ]);
  for (const lamp of level.lights!) expect(palette.has(lamp.color)).toBe(true);
  for (const p of level.displayPanels!) {
    if (p.color === '#902827') expect(p.size.y).toBeLessThanOrEqual(0.05);
    else expect(palette.has(p.color)).toBe(true);
  }
});

it('wczytuje checkpoint po wyłączeniu Chóru, oswobodzony Tymon podejmuje eskortę', async () => {
  const first = await missionRun();
  try {
    first.commands.execute('mission stage 3');
    first.room.teleportPlayer({ x: 149, y: 0, z: 1 }, -90);
    first.tick(8);
    first.commands.execute('relay open');
    const state = first.scene.query('chorus') as ChorusStatus;
    expect(state.openS).toBeGreaterThan(0);
    first.room['damage'].deal(state.relayId, {
      source: first.room.playerId,
      amount: 10000,
      tags: ['#gun'],
    });
    first.tick(2);
    await first.scene['saving'];
    expect(await first.store.loadMission!()).toMatchObject({
      checkpointId: 'po-przekazniku',
      objectives: { przekaznik: 'done' },
      chorus: { clock: { active: false } },
    });
  } finally {
    first.scene.dispose();
  }
  const restored = await missionRun(false, new Scene(), first.store);
  try {
    const { scene, room, tick, world } = restored;
    const repeatOff = vi.fn();
    restored.bus.on('chorus:off', repeatOff);
    tick(1);
    scene.render(1, SIM_DT);
    expect(scene.query('chorus')).toMatchObject({
      active: false,
      relayHp: 0,
      openS: 0,
    });
    expect(world.getObjectByName('chorus-implants')!.visible).toBe(false);
    expect(room.objectiveModel()!.objectives['tymon']).toBe('done');
    const escort = scene['escortRoom']!.escort;
    const before = escort.snapshot();
    expect(before.state).toBe('following');
    room.teleportPlayer(
      { x: before.position.x + 6, y: 0, z: before.position.z + 3 },
      0,
    );
    tick(90);
    expect(escort.snapshot().position.x - before.position.x).toBeGreaterThan(1);
    expect(repeatOff).not.toHaveBeenCalled();
  } finally {
    restored.scene.dispose();
  }
});

it('przegroda ukrywa wyłącznie całkowicie zasłoniętą statykę i przywraca ją po przejściu', () => {
  const root = new Group(),
    station = new Group();
  station.name = 'mission-static';
  root.add(station);
  const geometry = new BoxGeometry(1, 1, 1),
    material = new MeshBasicMaterial();
  const hidden = new Mesh(geometry, material),
    above = new Mesh(geometry, material);
  station.add(hidden, above);
  const index = level.sightScreenBlocks![0]!;
  const wall = level.blocks[index]!;
  hidden.position.copy(wall.position);
  hidden.position.x += 2;
  above.position.copy(hidden.position);
  above.position.y += wall.size.y;
  const view = new ChorusView({ ...level, sightScreenBlocks: [index] }, root);
  try {
    view.cullCovered({ ...wall.position, x: wall.position.x - 4 });
    expect(hidden.visible).toBe(false);
    expect(above.visible).toBe(true);
    view.cullCovered({ ...wall.position, x: wall.position.x + 4 });
    expect(hidden.visible).toBe(true);
  } finally {
    view.dispose();
    geometry.dispose();
    material.dispose();
  }
});

/** Osobny pomiar komponentu renderującego. Zwykły Vitest działa także bez instalacji Chromium. */
it.runIf(process.env.M18_RENDER_BENCH === '1')(
  'mierzy całą klatkę fx=lite przez RenderInfoProbe',
  async () => {
    const { chromium } = await import('playwright');
    const { createServer } = await import('vite');
    const { realpath } = await import('node:fs/promises');
    const entry = '/m18-render-probe.js';
    const server = await createServer({
      configFile: false,
      cacheDir: 'node_modules/.vite/m18-render-bench',
      optimizeDeps: {
        noDiscovery: true,
        include: [
          'three',
          '@dimforge/rapier3d-compat',
          'zod',
          'stats.js',
          'lil-gui',
        ],
      },
      logLevel: 'error',
      server: {
        host: '127.0.0.1',
        port: 0,
        fs: { allow: [process.cwd(), await realpath('node_modules')] },
      },
      plugins: [
        {
          name: 'm18-render-probe',
          resolveId(id) {
            if (id === entry) return '\0m18-render-probe.js';
          },
          load(id) {
            if (id === '\0m18-render-probe.js')
              return `import {PerspectiveCamera, Scene, WebGLRenderer} from 'three';
import {MissionScene} from '/src/scenes/mission';
import {createMemorySaveStore} from '/src/core/save';
import {createStarterMetaState} from '/src/progression/progressionSchema';
import {MetaManager} from '/src/progression/meta';
import {saveMetaManager} from '/src/progression/metaSave';
import {EventBus} from '/src/core/events';
import {GameLoop,SIM_DT} from '/src/core/loop';
import {Rng} from '/src/core/rng';
import {tuning} from '/src/core/tuning';
import {CommandRegistry} from '/src/ui/debugCommands';
import {configureFx} from '/src/render/fxMode';
import {createRenderPipeline} from '/src/render/outline';
import {applyQuality} from '/src/render/quality';
import {RenderInfoProbe} from '/src/render/renderInfo';
import {loadEnemyModel} from '/src/enemies/enemyView';
import {enemyDefinitions} from '/src/enemies/registry';
import {missionDefinitions} from '/src/world/missions';

export async function measure(points) {
  const params=new URLSearchParams('mission=m18-strojenie&debug=1&fx=lite&seed=targ');
  configureFx(params);
  const renderer=new WebGLRenderer();
  const pipeline=createRenderPipeline(renderer);
  const probe=new RenderInfoProbe(renderer);
  applyQuality('low',{renderer,pipeline,width:1920,height:1080,devicePixelRatio:1});
  const camera=new PerspectiveCamera(tuning.camera.fov,16/9,0.1,200);
  const world=new Scene();
  const store=createMemorySaveStore();
  const meta=createStarterMetaState();
  meta.campaign.completed=['m17-przerwa-w-dostawie'];
  await saveMetaManager(store,new MetaManager(meta));
  const scene=new MissionScene({store,navigate(){},params});
  const commands=new CommandRegistry();
  try {
    await scene.init({commands,bus:new EventBus(),debug:true,rng:new Rng('targ'),tuning,camera,
      loop:new GameLoop({step(){},render(){}})},world);
    commands.execute('god');
    const models=missionDefinitions.get('m18-strojenie').enemies.map(kind=>loadEnemyModel(enemyDefinitions.get(kind).model));
    if((await Promise.all(models)).some(model=>!model)) throw Error('Brak modelu przeciwnika');
    const input={held:new Set(),released:new Set(),pressed:new Set(),lookDelta:{x:0,y:0}};
    const calls=[];
    for(const [x,z] of points){
      const teleport='tp '+x+' '+z+' -90 0 0';
      commands.execute(teleport);
      for(let i=0;i<90;i++)scene.step(SIM_DT,input);
      scene.render(1,SIM_DT);
      await Promise.resolve();
      commands.execute(teleport);
      scene.render(1,SIM_DT);
      if(Math.hypot(camera.position.x-x,camera.position.z-z)>0.5)throw Error('Pozycja kamery poza punktem pomiaru');
      probe.beginFrame();
      pipeline.render(world,camera,SIM_DT);
      probe.endFrame();
      calls.push(probe.snapshot.calls);
    }
    return calls;
  } finally { scene.dispose();pipeline.dispose();renderer.dispose(); }
}`;
          },
        },
      ],
    });
    let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
    try {
      await server.listen();
      browser = await chromium.launch({
        executablePath: chromium.executablePath(),
        args: ['--enable-unsafe-swiftshader'],
      });
      const page = await browser.newPage({
        viewport: { width: 1920, height: 1080 },
      });
      await page.route('**/probe.html', (route) =>
        route.fulfill({
          contentType: 'text/html',
          body: '<div id="app"></div>',
        }),
      );
      await page.goto(server.resolvedUrls!.local[0]! + 'probe.html');
      const points = [
        [22, 0],
        [46, 0],
        [58, 5],
        [96, 0],
      ];
      const calls: number[] = await page.evaluate(
        `import(${JSON.stringify(entry)}).then(module => module.measure(${JSON.stringify(points)}))`,
      );
      console.info('M18 renderInfo.calls', calls);
      expect(calls).toHaveLength(points.length);
      const z1Fixture = [1038, 592, 360, 375];
      const z1Review = [1004, 1262, 933, 813];
      const calibrated = calls.map((count, i) =>
        Math.ceil((count * z1Review[i]!) / z1Fixture[i]!),
      );
      console.info('M18 po kalibracji Z1', calibrated);
      for (const count of [...calls, ...calibrated]) {
        expect(count).toBeGreaterThan(0);
        expect(count).toBeLessThanOrEqual(650);
      }
    } finally {
      await browser?.close();
      await server.close();
    }
  },
  240_000,
);

it('gniazdo roju z fali misji pojawia się bez własnego zdrowia i wypuszcza kule', async () => {
  const { scene, room, tick } = await missionRun();
  try {
    const nest = room.spawnEncounterEnemy('swarmNest', { x: 14, y: 2, z: 1 });
    expect(nest).not.toBeNull();
    tick(2);
    let swarmlings = 0;
    room['manager'].forEach((enemy) => {
      if (enemy.definition.id === 'swarmling') swarmlings++;
    });
    expect(swarmlings).toBeGreaterThan(0);
  } finally {
    scene.dispose();
  }
});
