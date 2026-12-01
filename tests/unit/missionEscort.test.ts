import { describe, expect, it, vi } from 'vitest';
import { Scene } from 'three';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { MissionScene } from '../../src/scenes/mission';
import { MissionEscort } from '../../src/world/missionEscort';
import { ArenaSurfaceNavigation } from '../../src/world/arenaSurfaceNavigation';
import { levelDefinitions } from '../../src/world/levels';
import { missionDefinitions } from '../../src/world/missions';
import type { Vec3 } from '../../src/core/math';
import progression from '../../src/data/meta/progression.json';

const missionId = 'm16-sala-monitorow';
const level = levelDefinitions.get(missionId)!;
const mission = missionDefinitions.get(missionId)!;
const def = level.escort!;
const p = (x: number): Vec3 => ({ x, y: 0, z: 0 });
const tickEscort = (
  escort: MissionEscort,
  frames: number,
  player: Vec3,
  alarm = false,
  download = false,
) => {
  for (let i = 0; i < frames; i++) escort.step(SIM_DT, player, alarm, download);
};

describe('Bajt', () => {
  it('dochodzi po powierzchniach od rampy przez pion do stanowiska', () => {
    const nav = new ArenaSurfaceNavigation({ ...level, doors: [] });
    const actor = new MissionEscort(def, nav, tuning);
    const route = nav.path(def.start, def.station);
    expect(route.length).toBeGreaterThan(1);
    expect(Math.max(...route.map((v) => v.y))).toBeGreaterThanOrEqual(10);
    for (const point of route) tickEscort(actor, 30, point);
    tickEscort(actor, 180, def.station, false, true);
    expect(actor.atStation(), JSON.stringify(actor.snapshot())).toBe(true);
  });

  it('wybiera najbliższą wnękę, zachowuje HP i stan, wraca po odwołaniu lub wybiciu', () => {
    const create = () =>
      new MissionEscort(
        { ...def, start: p(0), hideSpots: [p(20), p(6)], station: p(15) },
        {
          next: (_, goal) => goal,
          path: (_, goal) => [goal],
        },
        tuning,
      );
    const run = () => {
      const actor = create();
      actor.setHp(23);
      tickEscort(actor, 180, p(-1), true);
      expect(actor.snapshot()).toMatchObject({ state: 'holding', hp: 23 });
      expect(actor.at(p(6), 1.5)).toBe(true);
      const saved = actor.checkpoint();
      const resumed = create();
      resumed.restore(structuredClone(saved));
      expect(resumed.checkpoint()).toEqual(saved);
      tickEscort(resumed, 60, p(-1), true);
      expect(resumed.checkpoint()).toEqual(saved);
      tickEscort(resumed, 1, saved.position, true);
      expect(resumed.snapshot().state).toBe('following');
      tickEscort(actor, 120, p(-1));
      expect(actor.snapshot().state).toBe('following');
      expect(actor.nearPlayer(p(-1))).toBe(true);
      return actor.snapshot();
    };
    expect(run()).toEqual(run());
  });

  it('wybiera pobliską wnękę za Kurierem bez przekraczania środka hali', () => {
    const nav = new ArenaSurfaceNavigation({ ...level, doors: [] }, tuning);
    const actor = new MissionEscort(def, nav, tuning);
    actor.teleport({ x: 59, y: 0, z: -8 });
    const player = { x: 62, y: 0, z: -7 };
    for (let i = 0; i < 360; i++) {
      actor.step(SIM_DT, player, true, false);
      expect(actor.snapshot().position.x).toBeLessThan(65);
    }
    expect(
      actor.at(def.hideSpots[0]!, tuning.prototypes.escort.colliderRadiusM),
    ).toBe(true);
  });

  it('obiega osłonę hali przed przejściem w holding', () => {
    const nav = new ArenaSurfaceNavigation({ ...level, doors: [] });
    const actor = new MissionEscort(def, nav, tuning);
    const spot = def.hideSpots[0]!;
    actor.teleport({ ...spot, z: spot.z + 1.43 });
    tickEscort(actor, 1, level.playerSpawn, true);
    expect(actor.snapshot().state).toBe('following');
    tickEscort(actor, 300, level.playerSpawn, true);
    expect(actor.snapshot().state).toBe('holding');
    expect(actor.at(spot, tuning.prototypes.escort.colliderRadiusM)).toBe(true);
  });
});

async function missionRun() {
  const store = createMemorySaveStore();
  const meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry();
  const scene = new MissionScene({
    store,
    loadModels: false,
    navigate() {},
    params: new URLSearchParams({ mission: missionId, seed: 'patrol' }),
  });
  await scene.init(
    {
      commands,
      bus: new EventBus(),
      debug: true,
      rng: new Rng('sala'),
      tuning: structuredClone(tuning),
      loop: new GameLoop({ step() {}, render() {} }),
    },
    new Scene(),
  );
  const tick = (n = 1) => {
    for (let i = 0; i < n; i++)
      scene.step(SIM_DT, {
        held: new Set(),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      });
  };
  return {
    scene,
    store,
    commands,
    tick,
    room: scene['room']!,
    escort: scene['escortRoom']!,
  };
}

it('trzy kamery bez alarmu poruszają się po różnych trasach hali', async () => {
  const { scene, commands, room, tick } = await missionRun();
  try {
    commands.execute('mission stage 2');
    commands.execute('god');
    room.teleportPlayer({ x: 56, y: 0, z: -9 }, 0);
    const drones = () =>
      room
        .encounterObservers()
        .filter((e) => room['entities'].kind(e.id) === 'drone');
    tick(90);
    const before = drones();
    expect(before).toHaveLength(3);
    tick(120);
    for (const first of before) {
      const now = drones().find((e) => e.id === first.id)!;
      expect(now.state).not.toBe('alerted');
      expect(
        Math.hypot(
          now.position.x - first.position.x,
          now.position.z - first.position.z,
        ),
      ).toBeGreaterThan(1);
    }
  } finally {
    scene.dispose();
  }
});

it('obrażenia od wroga zabijają Bajta i przywracają zapis eskorty', async () => {
  const { scene, room, escort, commands, tick, store } = await missionRun();
  try {
    expect(commands.execute('mission stage 3')).toBe('OK');
    const entities = room['entities'];
    const target = entities.ids().find((id) => entities.kind(id) === 'bajt')!;
    const enemy = entities.create('gunner', 'enemy');
    const damage = (source: number, amount: number) =>
      room['damage'].deal(target, { source, amount, tags: ['#gun'] });
    damage(room.playerId, 1000);
    expect(escort.escortHealth.current).toBe(
      tuning.prototypes.escort.maxHealth,
    );
    damage(enemy, 10);
    tick();
    expect(escort.escortHealth.current).toBeLessThan(
      tuning.prototypes.escort.maxHealth,
    );
    const point = level.checkpoints[2]!;
    commands.execute('checkpoint ' + point.id);
    await scene['saving'];
    const saved = (await store.loadMission!())!.escort!;
    damage(enemy, 1000);
    tick();
    expect(scene.query('mission')).toMatchObject({
      state: 'respawning',
      failureMessage: 'Bajt nie żyje — plany zostały w Sali.',
    });
    tick(Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 1);
    expect(escort.escort.snapshot()).toMatchObject({
      state: saved.state,
      hp: saved.hp,
      position: saved.position,
    });
  } finally {
    scene.dispose();
  }
});

it('czeka przy wejściu do Sali na Bajta także po długiej przerwie', async () => {
  const { scene, commands, escort, room } = await missionRun();
  try {
    commands.execute('mission stage 4');
    const model = room.objectiveModel()!;
    const entry = level.objectivePositions.sala!;
    room.teleportPlayer(entry, 0);
    escort.teleportEscort(def.start);
    model.step(600, entry);
    expect(model.failed).toBeNull();
    expect(model.objectives.sala).not.toBe('done');
    escort.teleportEscort(entry);
    model.step(SIM_DT, entry);
    expect(model.objectives.sala).toBe('done');
  } finally {
    scene.dispose();
  }
});

it('dwa alarmy oddzielnie zamykają grodzie i uruchamiają schronienie', async () => {
  const { scene, commands, tick, room, escort } = await missionRun();
  try {
    commands.execute('mission stage 3');
    commands.execute('god');
    const gates = level.gates.filter((g) => g.closedDuring).map((g) => g.id);
    const state = () =>
      scene.query('mission') as {
        inCombat: boolean;
        openGates: string[];
        completedEncounters: string[];
      };
    for (const group of ['hala', 'przedpole']) {
      const spot = group === 'hala' ? def.hideSpots[2]! : def.hideSpots[4]!;
      escort.teleportEscort(spot);
      commands.execute('alarm ' + group);
      tick(3);
      expect(escort.escort.snapshot().state).toBe('holding');
      expect(escort.escort.checkpoint().hideSpot).toBe(
        def.hideSpots.indexOf(spot),
      );
      expect(state().openGates.filter((g) => gates.includes(g))).toEqual([]);
      const killed = new Map<number, string>();
      for (let i = 0; i < 200 && state().inCombat; i++) {
        room['manager'].forEach((enemy) => {
          if (enemy.current.state === 'dead') return;
          room['damage'].deal(enemy.id, {
            source: room.playerId,
            amount: 10000,
            tags: ['#gun'],
          });
          killed.set(enemy.id, enemy.definition.id);
        });
        tick();
      }
      const expected = ['assaulter', 'hacker', 'turret'];
      if (group === 'hala') expected.push('gunner'); // Warta od schodów już patroluje przedpole.
      expect([...killed.values()].sort()).toEqual(expected.sort());
      expect(state().inCombat).toBe(false);
      expect(state().openGates).toEqual(expect.arrayContaining(gates));
      room.teleportPlayer(spot, 0);
      tick(1);
      expect(escort.escort.checkpoint().hideSpot).toBeUndefined();
      expect(escort.escort.snapshot().state).toBe('following');
      room.teleportPlayer(level.checkpoints[2]!.position, 0);
    }
  } finally {
    scene.dispose();
  }
});

it.each([
  ['hala', 'przedpole'],
  ['przedpole', 'hala'],
])('nadaje kwestie wykrycia tylko raz od grupy %s', async (first, second) => {
  const { scene, commands, tick } = await missionRun();
  try {
    commands.execute('mission stage 3');
    const radio = {
      signal: vi.fn(),
      setCombat: vi.fn(),
      step: vi.fn(),
      dispose: vi.fn(),
    };
    Object.assign(scene, { radio });
    commands.execute('alarm ' + first);
    tick();
    commands.execute('alarm ' + second);
    tick();
    const detection = mission.radio.find(
      (r) => r.trigger === 'alarm:first',
    )!.lines;
    const heard = radio.signal.mock.calls.flatMap(([trigger]) =>
      mission.radio
        .filter((r) => r.trigger === trigger)
        .flatMap((r) => r.lines),
    );
    for (const line of detection)
      expect(heard.filter((l) => l.text === line.text)).toHaveLength(1);
  } finally {
    scene.dispose();
  }
});

it('uwalnia Bajta na stronę gracza przy zamknięciu grodzi przedpola', async () => {
  const { scene, room, commands, tick, escort } = await missionRun();
  try {
    commands.execute('mission stage 4');
    commands.execute('god');
    room.teleportPlayer({ x: 151, y: 10.08, z: 1 }, 0);
    escort.teleportEscort({ x: 112, y: 10.08, z: 0 });
    commands.execute('alarm przedpole');
    tick(2);
    const position = escort.escort.snapshot().position;
    expect(position.x).toBeGreaterThan(119.82);
    const nav = escort['ensureNavigation']();
    const entry = level.objectivePositions.sala!;
    expect(nav.path(position, entry).length).toBeGreaterThan(0);
    // Kurier odbiera Bajta we wnęce i prowadzi go do wejścia.
    const spot = def.hideSpots[escort.escort.checkpoint().hideSpot!]!;
    room.teleportPlayer(spot, 0);
    tick(240);
    for (const waypoint of nav.path(escort.escort.snapshot().position, entry)) {
      room.teleportPlayer(waypoint, 0);
      tick(12);
    }
    room.teleportPlayer(entry, 0);
    tick(120);
    expect(room.objectiveModel()!.objectives.sala).toBe('done');
  } finally {
    scene.dispose();
  }
});

it('odtwarza pozycję za graczem po trzech sekundach bez żadnej drogi', () => {
  const player = p(8),
    start = p(-10);
  const actor = new MissionEscort(
    { ...def, start },
    {
      next: (from, to) => (from.x < 0 ? from : to),
      path: (from, to) => (from.x < 0 ? [] : [from, to, to]),
    },
    tuning,
  );
  tickEscort(actor, 179, player);
  expect(actor.snapshot().position).toEqual(start);
  tickEscort(actor, 1, player);
  expect(actor.snapshot().position.z).toBeGreaterThan(0);
});

it('obie warty przedpola zachowują odstęp po 10 sekundach patrolu', async () => {
  const { scene, room, commands, tick } = await missionRun();
  try {
    commands.execute('mission stage 4');
    commands.execute('god');
    room.teleportPlayer({ x: 152, y: 10.08, z: 7 }, 0);
    tick(600);
    const guards = room
      .encounterObservers()
      .filter((e) => room['entities'].kind(e.id) === 'gunner');
    expect(guards).toHaveLength(2);
    expect(guards.every((e) => e.state !== 'alerted')).toBe(true);
    const [a, b] = guards.map((e) => e.position);
    expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeGreaterThanOrEqual(3);
    const starts = level.encounters
      .filter(
        (e) => e.stealth?.alarmGroup === 'przedpole' && !e.stealth.visibleCone,
      )
      .map((e) => e.stealth!.patrols![0]!.points[0]);
    expect(starts).toHaveLength(2);
    expect(starts[0]).not.toEqual(starts[1]);
  } finally {
    scene.dispose();
  }
});

it('w stałym kroku pobiera plany przez 25 s, wychodzi szybem i rozlicza ciche wejście', async () => {
  const { scene, commands, room, tick, store } = await missionRun();
  try {
    const before = (await store.loadMeta())!.meta;
    commands.execute('mission stage 4');
    tick();
    expect(scene['escortRoom']!['stationDisplay']!.visible).toBe(false);
    commands.execute('mission stage 5');
    tick(24 * 60);
    expect(scene['escortRoom']!['stationDisplay']!.visible).toBe(true);
    expect(room.objectiveModel()!.objectives.pobieranie).not.toBe('done');
    tick(61);
    expect(room.objectiveModel()!.objectives.pobieranie).toBe('done');
    room.teleportPlayer(level.objectivePositions.szyb!, 0);
    commands.execute('escort tp');
    tick(90);
    await vi.waitFor(() =>
      expect(scene.query('mission')).toMatchObject({ state: 'summary' }),
    );
    const after = (await store.loadMeta())!.meta;
    expect(after.campaign.completed).toContain(missionId);
    expect(after.data - before.data).toBe(
      95 + 35 + progression.rewards.dataVictory,
    );
    expect(after.cores - before.cores).toBe(
      2 + progression.rewards.coresVictory,
    );
    expect(await store.loadMission!()).toBeNull();
  } finally {
    scene.dispose();
  }
});

it.each([undefined, 'hala', 'przedpole'])(
  'pobieranie, posiłki, premia i szyb przy alarmie %s',
  async (group) => {
    const { scene, commands, escort, room, tick } = await missionRun();
    try {
      commands.execute('mission stage 5');
      if (group) commands.execute('alarm ' + group);
      const model = room.objectiveModel()!;
      const start = vi.spyOn(
        scene as unknown as { startEncounter(id: string): void },
        'startEncounter',
      );
      escort.teleportEscort(def.start);
      model.step(25, def.station);
      expect(model.progress.pobieranie ?? 0).toBe(0);
      escort.teleportEscort(def.station);
      model.step(25, def.start);
      expect(model.progress.pobieranie ?? 0).toBe(0);
      model.step(25, def.station);
      expect(model.objectives.pobieranie).toBe('done');
      tick();
      const waves = level.encounters
        .filter((e) => e.reinforcementFor?.startsWith('pobieranie:'))
        .map((e) => e.id);
      const started = start.mock.calls
        .map(([id]) => id)
        .filter((id) => waves.includes(id));
      expect(started).toEqual(group ? waves : []);
      expect(scene.query('mission')).toMatchObject({
        bonusStates: { 'ciche-wejscie': group ? 'failed' : 'done' },
      });
      const exit = level.objectivePositions.szyb!;
      room.teleportPlayer(exit, 0);
      model.step(2, exit);
      expect(model.objectives.szyb).not.toBe('done');
      escort.teleportEscort(exit);
      model.step(2, exit);
      expect(model.objectives.szyb).toBe('done');
      expect(escort.escort.snapshot().state).toBe('evacuated');
    } finally {
      scene.dispose();
    }
  },
);
