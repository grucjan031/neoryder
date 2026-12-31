import { afterEach, expect, it, vi } from 'vitest';
import { Scene as ThreeScene } from 'three';
import data from '../../src/data/levels/m04-ladunek-klasy-k.json';
import { MissionScene } from '../../src/scenes/mission';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore, type SaveStore } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { CommandRegistry } from '../../src/ui/debugCommands';
import type { InputSnapshot } from '../../src/core/input';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { loadLevel } from '../../src/world/levelSchema';
import {
  RailPayload,
  saboteurFocus,
  type PayloadSnapshot,
} from '../../src/world/railPayload';
import { missionDefinitions } from '../../src/world/missions';
import { RADIO_TRIGGER } from '../../src/world/missionSchema';
import { MetaManager } from '../../src/progression/meta';
import {
  saveMetaManager,
  loadMetaManagerStrict,
} from '../../src/progression/metaSave';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { existsSync } from 'node:fs';

const ID = 'm04-ladunek-klasy-k';
it('oprawa M04 oświetla tor i postoje, używa istniejących zasobów i palety Neon Noir', () => {
  const palette = ['#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff', '#fff1d6'];
  for (const light of data.lights) expect(palette).toContain(light.color);
  for (const sign of data.signs) {
    expect(palette).toContain(sign.tint);
    expect(
      existsSync(`public/assets/textures/signs/${sign.texture}.webp`),
    ).toBe(true);
  }
  for (const item of data.decor)
    expect(existsSync(`public/assets/models/city/${item.model}.glb`)).toBe(
      true,
    );
  for (const decal of data.decals)
    expect(
      existsSync(
        `public/assets/textures/${decal.textureFolder ?? 'decals'}/${decal.texture}.webp`,
      ),
    ).toBe(true);
  const lamps = data.decor.filter((item) => item.model === 'city_street_lamp');
  expect(lamps.length).toBeGreaterThan(0);
  for (let index = 1; index < lamps.length; index++) {
    const gap = lamps[index]!.position.x - lamps[index - 1]!.position.x;
    expect(gap).toBeGreaterThanOrEqual(12);
    expect(gap).toBeLessThanOrEqual(16);
  }
  for (const stop of data.payload.stops)
    expect(
      data.lights.some(
        ({ position, range }) =>
          Math.hypot(position.x - (12 + stop.atM), position.z) < range / 2,
      ),
    ).toBe(true);
  expect(data.signs.length).toBeGreaterThan(0);
  expect(data.decals.some((item) => item.texture === 'floor_hazard')).toBe(
    true,
  );
  expect(data.ambientFx.some((item) => item.kind === 'drip')).toBe(true);
});
const level = levelDefinitions.get(ID)!;
const mission = missionDefinitions.get(ID)!;
const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
it('sabotażysta przechodzi z wagonu na drużynę poza zasięgiem i po zniszczeniu, a bliskość prowokuje na cztery sekundy', () => {
  const cart = new RailPayload(
    level.payload!.route,
    [],
    tuning.prototypes.payload,
    { reinforce() {} },
  );
  const enemy = { ...cart.position };
  const role = { until: 0 };
  const decide = (now: number, x: number) =>
    saboteurFocus(role, now, enemy, { ...enemy, x }, cart, tuning.missions);
  expect(decide(0, 100)).toBe('wagon');
  expect(decide(1, enemy.x + 3)).toBe('gracz');
  expect(decide(4.9, 100)).toBe('gracz');
  expect(decide(5, 100)).toBe('wagon');
  enemy.x += tuning.missions.saboteurRangeM + 1;
  expect(decide(6, 100)).toBeNull();
  enemy.x = cart.position.x;
  cart.setHp(0);
  expect(decide(7, 100)).toBeNull();
});

it('trafienie gracza prowokuje oznaczonych wrogów na rogatce', async () => {
  const { scene, commands } = await setup();
  commands.execute('god');
  expect(commands.execute('payload ambush')).toContain('Rogatka');
  steps(scene, 180);
  const targets = () =>
    JSON.parse(commands.execute('payload saboteurs')) as {
      id: number;
      target: string;
    }[];
  expect(targets()).toHaveLength(2);
  expect(targets().every((s) => s.target === 'wagon')).toBe(true);
  commands.execute('hit 1');
  steps(scene, 2);
  expect(targets().every((s) => s.target === 'gracz')).toBe(true);
});

it('niebroniony wagon ginie od rzeczywistych ataków przy rogatce', async () => {
  const { scene, commands } = await setup();
  commands.execute('god');
  commands.execute('payload ambush');
  commands.execute('tp 61 4 -90');
  for (let i = 0; i < 60 * 120 && payload(scene).hp > 0; i++)
    scene.step(SIM_DT, idle);
  expect(payload(scene).hp, commands.execute('payload saboteurs')).toBe(0);
  expect(scene.query('screen')).toBe('failed');
});

it('na rozjeździe wschodnim atak wręcz trafia hurtbox wagonu', async () => {
  const { scene, commands, bus, wagonId } = await setup();
  commands.execute('god');
  for (const id of ['barricade', 'laser', 'switch-1'])
    commands.execute(`objective done ${id}`);
  for (let stop = 0; stop < 4; stop++) commands.execute('payload skip');
  commands.execute('tp 108 8 -90');
  const struck = new Set<number>();
  bus.on('damage_dealt', (e) => {
    if (e.target === wagonId && e.source !== null && e.tags.includes('#melee'))
      struck.add(e.source);
  });
  for (let tick = 0; tick < 1800 && !struck.size; tick++)
    scene.step(SIM_DT, idle);
  const roles = JSON.parse(commands.execute('payload saboteurs')) as {
    id: number;
    target: string;
  }[];
  expect(
    roles.some((role) => struck.has(role.id) && role.target === 'wagon'),
    JSON.stringify(roles),
  ).toBe(true);
  expect(payload(scene).hp).toBeLessThan(400);
});

it('wyzwalacz trafienia wagonu ma taktyczną kwestię Szrona', () => {
  expect(RADIO_TRIGGER.test('payload:attacked')).toBe(true);
  expect(RADIO_TRIGGER.test('payload:attack')).toBe(false);
  expect(mission.radio.filter((e) => e.trigger === 'payload:attacked')).toEqual(
    [
      {
        trigger: 'payload:attacked',
        priority: 'tactical',
        lines: [
          { speaker: 'szron', text: 'Biją w wagon! Zdejmij ich z toru.' },
        ],
      },
    ],
  );
});
const active: MissionScene[] = [];
afterEach(() => active.splice(0).forEach((scene) => scene.dispose()));
async function unlockedStore() {
  const store = createMemorySaveStore();
  const meta = createStarterMetaState();
  meta.campaign.completed = ['m01-maszty', 'm03-list-przewozowy'];
  await saveMetaManager(store, new MetaManager(meta));
  return store;
}
async function setup(store?: SaveStore, resume = false) {
  store ??= await unlockedStore();
  const commands = new CommandRegistry();
  const navigate = vi.fn();
  const bus = new EventBus();
  let wagonId: number | undefined;
  bus.on('entity_spawned', ({ id, kind }) => {
    if (kind === 'payloadWagon') wagonId = id;
  });
  const scene = new MissionScene({
    store,
    loadModels: false,
    navigate,
    params: new URLSearchParams(
      `mission=${ID}&seed=m04-test${resume ? '&continue=1' : ''}`,
    ),
  });
  active.push(scene);
  await scene.init(
    {
      bus,
      commands,
      rng: new Rng('m04-test'),
      tuning: structuredClone(tuning),
      debug: true,
      loop: new GameLoop({ step() {}, render() {} }),
    },
    new ThreeScene(),
  );
  return { scene, commands, navigate, store, bus, wagonId };
}
const payload = (scene: MissionScene) =>
  scene.query('payload') as PayloadSnapshot;
const state = (scene: MissionScene) =>
  scene.query('mission') as {
    checkpointId: string;
    objectives: Record<string, string>;
    activeEncounters: string[];
    openGates: string[];
  };
const position = (scene: MissionScene) =>
  scene.query('playerPos') as { x: number; y: number; z: number };
function steps(scene: MissionScene, n: number, commands?: CommandRegistry) {
  for (let i = 0; i < n; i++) {
    scene.step(SIM_DT, idle);
    if (commands && i % 30 === 0) commands.execute('kill all');
  }
}
function walkTo(
  scene: MissionScene,
  commands: CommandRegistry,
  x: number,
  z: number,
) {
  const walk: InputSnapshot = { ...idle, held: new Set(['moveForward']) };
  for (let i = 0; i < 4000; i++) {
    const at = position(scene),
      dx = x - at.x,
      dz = z - at.z;
    if (Math.hypot(dx, dz) < 0.15) return;
    commands.execute(`look ${(Math.atan2(-dx, -dz) * 180) / Math.PI}`);
    scene.step(SIM_DT, walk);
    if (i % 30 === 0) commands.execute('kill all');
  }
  throw new Error(
    `Trasa zablokowana przed ${x},${z}: ${JSON.stringify(position(scene))}`,
  );
}

it('M04: pełny poziom, Szron, osiem celów, dialogi, nagrody i następna misja', () => {
  expect(loadLevel(data, mission, levelWaves)).toEqual(level);
  expect(level.sections).toHaveLength(5);
  expect(level.encounters).toHaveLength(4);
  expect(level.allies).toEqual([
    { id: 'szron', spawn: { x: 10, y: 0, z: -4 } },
  ]);
  expect(mission.requires).toEqual(['m03-list-przewozowy']);
  expect(missionDefinitions.get('m05-adiutant')!.requires).toEqual([ID]);
  expect(mission.briefing.length).toBeLessThanOrEqual(3);
  expect(mission.debrief.length).toBeLessThanOrEqual(6);
  expect(mission.rewards.firstClear).toEqual({ data: 120 });
  expect(mission.radio.flatMap((event) => event.lines)).toContainEqual({
    speaker: 'ida',
    text: '...Która godzina?',
  });
  for (const stop of level.payload!.stops)
    expect(level.objectiveOrder).toContain(stop.unlockAfter);
});

it('odrzuca błędną trasę, postój, cel i checkpoint wagonu', () => {
  for (const change of [
    (d: typeof data) => {
      d.encounters[1]!.saboteurs = 5;
    },
    (d: typeof data) => {
      d.encounters[1]!.saboteurs = -1;
    },
    (d: typeof data) => {
      d.encounters[1]!.saboteurs = 1.5;
    },
    (d: typeof data) => {
      d.payload.stops[0]!.unlockAfter = 'missing';
    },
    (d: typeof data) => {
      d.payload.stops[1]!.atM = 1;
    },
    (d: typeof data) => {
      d.payload.stops[0]!.unlockAfter = 'payload';
    },
    (d: typeof data) => {
      d.payload.route[1] = d.payload.route[0]!;
    },
    (d: typeof data) => {
      d.checkpoints[0]!.payloadDistanceM = 999;
    },
    (d: typeof data) => {
      d.payload.objective = 'exit';
    },
  ]) {
    const invalid = structuredClone(data);
    change(invalid);
    expect(() => loadLevel(invalid, mission, levelWaves)).toThrow();
  }
});

it('RailPayload: brama zatrzymuje wagon mimo braku wrogów; po interakcji rusza, checkpoint nie powtarza fal', () => {
  let opened = false;
  const reinforce = vi.fn();
  const cart = new RailPayload(
    [
      { x: 0, y: 0, z: 0 },
      { x: 30, y: 0, z: 0 },
    ],
    [
      {
        id: 'gate',
        name: 'Brama',
        atM: 5,
        holdS: 0,
        wave: 'wave',
        clearRequired: false,
      },
    ],
    tuning.prototypes.payload,
    { reinforce, canDepart: () => opened },
  );
  const input = { player: { x: 5, y: 0, z: 0 }, hostiles: [] };
  cart.step(2, input);
  cart.step(30, input);
  expect(cart.distanceM).toBe(5);
  expect(cart.status).toBe('holding');
  opened = true;
  cart.step(1, input);
  expect(cart.distanceM).toBeGreaterThan(5);
  cart.restore(15);
  expect(reinforce).toHaveBeenCalledOnce();
  expect(cart.snapshot()).toMatchObject({
    distanceM: 15,
    stopIndex: 1,
    hp: 400,
  });
  expect(() => cart.restore(31)).toThrow();
  cart.setHp(0);
  cart.step(1, input);
  expect(cart.status).toBe('destroyed');
});

it('blokuje start bez M03, exit bez wagonu; zniszczenie usuwa próbę bez nagród', async () => {
  await expect(setup(createMemorySaveStore())).rejects.toThrow(
    'Ta misja jest jeszcze zablokowana',
  );
  const { scene, commands, store, navigate, bus } = await setup();
  expect(scene.query('allies')).toEqual(
    expect.arrayContaining([expect.objectContaining({ id: 'szron' })]),
  );
  expect(commands.execute('objective done exit')).toBe('Cel niedostępny.');
  commands.execute('payload hp 0');
  steps(scene, 1);
  expect(scene.query('screen')).toBe('failed');
  await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('?scene=hub'));
  expect(await store.loadMission!()).toBeNull();
  const meta = await loadMetaManagerStrict(store, bus);
  expect(meta.state.campaign.completed).not.toContain(ID);
  expect(meta.state.campaign.pendingDebrief).toBeNull();
});

it('wznowienie checkpointu odtwarza wagon i ukończone blokady', async () => {
  const { scene, commands, store } = await setup();
  for (const id of ['barricade', 'laser', 'switch-1'])
    commands.execute(`objective done ${id}`);
  commands.execute('checkpoint za-rogatka');
  await vi.waitFor(() => expect(scene.query('savePending')).toBe(false));
  scene.dispose();
  const resumed = await setup(store, true);
  expect(payload(resumed.scene)).toMatchObject({ distanceM: 84, hp: 400 });
  expect(state(resumed.scene).objectives['switch-1']).toBe('done');
  expect(state(resumed.scene).openGates).toContain('gate-switch-1');
});

it.each(['retry', 'resume', 'resume po starszej wersji'])(
  'przerwane rozliczenie porażki przy %s przyznaje XP drużynie tylko raz',
  async (mode) => {
    const store = await unlockedStore();
    const clear = store.clearMission!;
    store.clearMission = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(clear);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { scene, commands, navigate } = await setup(store);
      commands.execute('payload hp 0');
      steps(scene, 1);
      await vi.waitFor(() => expect(scene.query('saveError')).toBe('offline'));
      expect(navigate).not.toHaveBeenCalled();
      expect(commands.execute('objective done barricade')).toBe(
        'Cel niedostępny.',
      );
      expect(commands.execute('checkpoint za-rogatka')).toBe(
        'Niedostępny punkt kontrolny.',
      );
      expect((await store.loadMission!())?.failed).toBe(true);
      const first = await store.loadMeta();
      expect(first?.meta.allies.szron?.xp).toBe(15);
      let navigateAfter = navigate;
      if (mode !== 'retry') {
        scene.dispose();
        if (mode !== 'resume') {
          // Starsza wersja gry zapisywała rozliczoną porażkę pod samym `attemptId`.
          const old = structuredClone(first!);
          old.meta.appliedRunIds = old.meta.appliedRunIds.map((id) =>
            id.replace(/:death$/, ''),
          );
          expect(old.meta.appliedRunIds).not.toEqual(first!.meta.appliedRunIds);
          await store.saveMeta(old);
        }
        navigateAfter = (await setup(store, true)).navigate;
      } else commands.execute('mission retry');
      await vi.waitFor(() =>
        expect(navigateAfter).toHaveBeenCalledWith('?scene=hub'),
      );
      expect(await store.loadMission!()).toBeNull();
      expect((await store.loadMeta())?.meta.allies).toEqual(first!.meta.allies);
    } finally {
      error.mockRestore();
    }
  },
);

it('przechodzi kapsułą całą trasę: interakcje, bramy, Egzekutor, rzeczywisty dojazd wagonu i tunel', async () => {
  const { scene, commands, store, bus } = await setup();
  commands.execute('god');
  // Eskorta idzie tempem wagonu; cele boczne wymagają krótkiego odejścia od toru.
  for (const id of ['barricade', 'laser', 'switch-1', 'carts', 'switch-2']) {
    const target = level.objectivePositions[id]!;
    for (let x = position(scene).x; x < target.x; x += 3) {
      walkTo(scene, commands, x, 4);
      steps(scene, 65, commands);
    }
    walkTo(scene, commands, target.x, target.z);
    steps(scene, 150, commands);
    expect(state(scene).objectives[id]).toBe('done');
    expect(state(scene).openGates).toContain(`gate-${id}`);
    walkTo(scene, commands, target.x, 4);
  }
  walkTo(scene, commands, 180, 4);
  steps(scene, 600, commands);
  expect(state(scene).objectives.executor).toBe('done');
  expect(state(scene).objectives.payload).not.toBe('done');
  expect(commands.execute('objective done exit')).toBe('Cel niedostępny.');
  // Wracamy po wagon, jeśli wyprzedziliśmy go podczas walki.
  walkTo(scene, commands, payload(scene).position.x, 4);
  for (let x = payload(scene).position.x; x < 240; x += 3) {
    walkTo(scene, commands, x, 4);
    steps(scene, 65, commands);
  }
  walkTo(scene, commands, 240, 4);
  steps(scene, 180, commands);
  expect(payload(scene).status).toBe('arrived');
  expect(state(scene).objectives.payload).toBe('done');
  walkTo(scene, commands, 249, 4);
  steps(scene, 150);
  await vi.waitFor(() => expect(scene.query('screen')).toBe('summary'));
  expect(
    (await loadMetaManagerStrict(store, bus)).state.campaign.completed,
  ).toContain(ID);
}, 300_000);
