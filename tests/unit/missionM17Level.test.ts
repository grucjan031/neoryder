import { it, expect, vi } from 'vitest';
import {
  Scene,
  Color,
  Group,
  PerspectiveCamera,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Frustum,
} from 'three';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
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
import { levelDefinitions } from '../../src/world/levels';
import { missionDefinitions } from '../../src/world/missions';
import { MissionRadio } from '../../src/ui/missionUi';
import { StyleLights } from '../../src/render/lights';
import { CityLights } from '../../src/render/city/lights';
import { Panorama } from '../../src/render/panorama';
import {
  createUrbanMaterial,
  facadeGrids,
} from '../../src/render/urbanMaterials';
import { BlackoutView } from '../../src/render/blackoutView';
import { auditMap } from '../../src/world/mapAudit';
const id = 'm17-przerwa-w-dostawie';
const mission = missionDefinitions.get(id)!;
const level = levelDefinitions.get(id)!;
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
      rng: new Rng('podstacje'),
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

it('waliduje odnogi, budżet i barwy Masztu', () => {
  expect(level.sections).toHaveLength(7);
  expect(level.signs).toHaveLength(4);
  expect(
    level.signs!.every((s) => s.grid === false && s.tint === '#6dff4a'),
  ).toBe(true);
  expect(level.staticBatching).toBe(true);
  expect(level.lights!.length).toBeLessThanOrEqual(50);
  expect(auditMap(level).filter((f) => f.severity === 'error')).toEqual([]);
  const palette = ['#ffae1a', '#8a5cff', '#fff1d6', '#6dff4a', '#3d7bff'];
  expect(
    level.lights!.every(
      (l) => palette.includes(l.color) && l.grid !== undefined,
    ),
  ).toBe(true);
  const warning = level.displayPanels!.filter(
    (p) =>
      !palette.includes(p.color) &&
      p.color !== '#e1e7ee' &&
      p.color !== '#151b23',
  );
  expect(warning).toHaveLength(3);
  for (const p of warning)
    expect(p).toMatchObject({
      color: '#ff3024',
      beaconHz: 1,
      grid: false,
      position: { z: -95 },
    });
  for (const decal of level.decals!)
    if (decal.tint) expect(palette).toContain(decal.tint);
  expect(auditMap(level).filter((f) => f.rule === 'forbiddenColor')).toEqual(
    [],
  );
});
it('rysuje tablicę synoptyczną przy dźwigni T-3 światłem słabszym od uchwytu', () => {
  const lever = level.objectivePositions.tama!;
  const panels = level.displayPanels!.filter(
    (p) =>
      Math.abs(p.position.z - lever.z - 1.34) < 0.05 &&
      Math.abs(p.position.y - lever.y - 1.5) < 0.5,
  );
  expect(panels).toHaveLength(8);
  expect(panels.find((p) => p.color === '#151b23')).toMatchObject({
    grid: false,
    size: { x: 2.42, y: 1.08 },
  });
  const diagram = panels.filter((p) => p.grid);
  expect(diagram.filter((p) => p.color === '#fff1d6')).toHaveLength(4);
  expect(diagram.filter((p) => p.color === '#ffae1a')).toHaveLength(3);
  const luminance = ({ r, g, b }: Color) =>
    0.2126 * r + 0.7152 * g + 0.0722 * b;
  const grip = luminance(new Color('#ffae1a'));
  for (const trace of diagram)
    expect(luminance(new Color(trace.color)) * (trace.gain ?? 1)).toBeLessThan(
      grip,
    );
});

it.each([
  ['huty', 'bulwar', 'tama', 60],
  ['bulwar', 'tama', 'huty', 59],
  ['tama', 'huty', 'bulwar', 61],
] as const)(
  'obsługuje kolejność %s, %s, %s i zapas %i',
  async (a, b, c, remaining) => {
    const { scene, room, store } = await missionRun();
    try {
      const model = room.objectiveModel()!;
      const clock = scene['countdown']!;
      for (const key of [a, b, c]) {
        expect(
          model.unlocked(mission.objectives.find((o) => o.id === key)!),
        ).toBe(true);
        expect(model.done(key)).toBe(false);
      }
      const phases = () => {
        room['hazards'].step(SIM_DT);
        return room['hazards'].state();
      };
      expect(phases().every((h) => h.phase === 'off')).toBe(true);
      const rail = (key: string) => {
        const position = level.objectivePositions[key]!;
        model.step(2.5, position);
        expect(model.progress[key] ?? 0).toBe(0);
        scene['runtime'].completed.add(key + '-elita');
        model.step(2.49, position);
        expect(model.objectives[key]).not.toBe('done');
        model.step(0.01, position);
        expect(model.objectives[key]).toBe('done');
      };
      rail(a);
      expect(clock.remainingS).toBe(390);
      expect(clock.running).toBe(true);
      expect(
        phases()
          .filter((h) => h.id.startsWith(a))
          .every((h) => h.phase === 'off'),
      ).toBe(true);
      expect(
        phases().some((h) => h.id.startsWith(b) && h.phase !== 'off'),
      ).toBe(true);
      expect(model.done('kondensatory')).toBe(true);
      expect(clock.remainingS).toBe(410);
      expect(scene['runtime'].bonusStates.kondensatory).toBe('done');
      rail(b);
      clock.remainingS = remaining;
      rail(c);
      expect(clock.running).toBe(false);
      expect(phases().every((h) => h.phase === 'off')).toBe(true);
      expect(scene.query('mission')).toMatchObject({
        blackout: true,
        checkpointId: 'szyna-3',
        bonusStates: { zapas: remaining >= 60 ? 'done' : 'failed' },
      });
      await scene['saving'];
      expect(await store.loadMission!()).toMatchObject({
        blackout: true,
        countdown: { running: false, remainingS: remaining },
      });
      expect(model.done('szyb')).toBe(true);
      expect(scene['runtime'].bonusStates.kondensatory).toBe('done');
    } finally {
      scene.dispose();
    }
  },
);
const orders = [
  ['huty', 'bulwar', 'tama'],
  ['huty', 'tama', 'bulwar'],
  ['bulwar', 'huty', 'tama'],
  ['bulwar', 'tama', 'huty'],
  ['tama', 'huty', 'bulwar'],
  ['tama', 'bulwar', 'huty'],
];
it.each(orders)('wznawia trzy checkpointy %s %s %s', async (...order) => {
  let run = await missionRun();
  const completed = [];
  try {
    for (const rail of order) {
      run.scene['runtime'].completed.add(rail + '-elita');
      const model = run.room.objectiveModel()!;
      expect(model.done(rail)).toBe(true);
      completed.push(rail);
      const clock = run.scene['countdown']!.snapshot();
      await run.scene['saving'];
      run.scene.dispose();
      run = await missionRun(false, new Scene(), run.store);
      expect(run.scene['countdown']!.snapshot()).toEqual(clock);
      expect([...run.scene['runtime'].completed].sort()).toEqual(
        completed.map((id) => id + '-elita').sort(),
      );
      for (const id of order)
        expect(run.room.objectiveModel()!.objectives[id]).toBe(
          completed.includes(id) ? 'done' : 'pending',
        );
      for (const lamp of run.scene['level'].lights!.filter((l) => l.grid))
        expect(lamp.intensity === 0).toBe(completed.length === 3);
    }
    expect(run.room.objectiveModel()!.done('szyb')).toBe(true);
  } finally {
    run.scene.dispose();
  }
});
it('odrzuca ukończony szyb przed niezaliczoną szyną', async () => {
  const { scene } = await missionRun();
  try {
    scene['snapshot'].objectives.szyb = 'done';
    expect(() => scene['validateSnapshot']()).toThrow(
      'Nieprawidłowa kolejność',
    );
  } finally {
    scene.dispose();
  }
});
it('pilnuje okna kondensatorów i blokady obstawy', async () => {
  const { scene, room } = await missionRun();
  try {
    const model = room.objectiveModel()!,
      rail = mission.objectives.find((o) => o.id === 'huty')!,
      cap = mission.objectives.find((o) => o.id === 'kondensatory')!;
    expect(model.unlocked(cap)).toBe(false);
    expect(model.blockedByEncounter(rail)).toBe(true);
    model.step(4, level.objectivePositions.huty!);
    expect(model.progress.huty ?? 0).toBe(0);
    scene['runtime'].completed.add('huty-elita');
    expect(model.blockedByEncounter(rail)).toBe(false);
    model.done('huty');
    expect(model.unlocked(cap)).toBe(true);
    scene['runtime'].completed.add('tama-elita');
    model.done('tama');
    expect(model.unlocked(cap)).toBe(false);
  } finally {
    scene.dispose();
  }
});
it('upadek elity pod taras odblokowuje szynę bez kredytu', async () => {
  const { scene, room, tick, bus } = await missionRun();
  try {
    const death = vi.fn();
    bus.on('enemy_killed', death);
    room.teleportPlayer(level.objectivePositions.bulwar!, 0);
    tick(70);
    const kills = scene['snapshot'].kills;
    const ids = scene['active'].get('bulwar-elita')!.enemies;
    expect(ids.size).toBe(1);
    const [id] = ids;
    room['manager'].forEach((e) => {
      if (e.id !== id) return;
      const target = e.grabTarget!();
      target.body.setTranslation(
        { ...target.body.translation(), y: 3 - 20 },
        true,
      );
      e.syncControlled?.();
    });
    tick(90);
    expect(death).toHaveBeenCalledWith(
      expect.objectContaining({
        id,
        killer: null,
        tags: expect.arrayContaining(['#hazard']),
      }),
    );
    expect(scene['snapshot'].kills).toBe(kills);
    expect(scene['runtime'].completed.has('bulwar-elita')).toBe(true);
    expect(room.objectiveModel()!.done('bulwar')).toBe(true);
  } finally {
    scene.dispose();
  }
});
it('śmierć przy 5 s zachowuje czas, nagrodę i liczniki próby', async () => {
  const { scene, room, tick, bus, commands } = await missionRun();
  try {
    commands.execute('mission stage 2');
    const model = room.objectiveModel()!;
    expect(model.done('kondensatory')).toBe(true);
    scene['countdown']!.remainingS = 5;
    scene['snapshot'].kills = 7;
    scene['snapshot'].elapsedS = 260;
    bus.emit('player_died', { id: room.playerId });
    tick(Math.ceil(tuning.level.respawnDelayS * 60) + 1);
    expect(scene['countdown']!.remainingS).toBeLessThanOrEqual(5);
    expect(model.done('kondensatory')).toBe(false);
    tick(302);
    expect(scene['state']).toBe('respawning');
    tick(75);
    expect(scene['snapshot'].kills).toBe(7);
    expect(scene['snapshot'].elapsedS).toBeGreaterThan(264.9);
    expect(scene['snapshot'].checkpointId).toBe('start');
  } finally {
    scene.dispose();
  }
});
it('dwa mrugnięcia CityLights trafiają w klatki obu minimów', () => {
  const copy = structuredClone(level),
    lamp = copy.lights![0]!;
  lamp.position = { x: 0, y: 0, z: -3 };
  const rig = new CityLights([lamp]),
    view = new BlackoutView(copy, new Group(), false),
    camera = new PerspectiveCamera();
  try {
    rig.update(0, 3, camera);
    const sample = (delta: number) => {
      view.update(true, delta, true);
      rig.update(0, SIM_DT, camera);
      return rig.pool[0]!.intensity;
    };
    const quarter = tuning.missions.blackout.durationS / 4;
    const start = sample(0),
      dip1 = sample(quarter),
      mid = sample(quarter),
      dip2 = sample(quarter);
    expect(start).toBeGreaterThan(0);
    expect(mid).toBeGreaterThan(start * 0.4);
    expect(dip1).toBeLessThan(start * 0.2);
    expect(dip2).toBeLessThan(mid * 0.2);
  } finally {
    view.dispose();
    rig.dispose();
  }
});
it('wygasza w trzech pasmach wyłącznie panoramę i fasady tej sceny', () => {
  const world = new Scene(),
    root = new Group(),
    other = new Panorama('kryjówka', 0),
    skyline = new Panorama('misja', 0);
  const mat = createUrbanMaterial('facade'),
    otherMat = createUrbanMaterial('facade');
  const building = new Mesh(undefined, mat);
  root.add(building);
  world.add(root, skyline);
  const view = new BlackoutView(structuredClone(level), root, false);
  try {
    view.update(true, 0.45, false);
    const rgb = skyline['uniforms'].windowGrid.value;
    expect(rgb.x).toBeLessThan(rgb.y);
    expect(rgb.y).toBeLessThan(rgb.z);
    expect(facadeGrids.get(building.material)!.bands.value.toArray()).toEqual(
      rgb.toArray(),
    );
    expect(facadeGrids.get(mat)!.bands.value.toArray()).toEqual([1, 1, 1]);
    view.update(true, 3, false);
    expect(rgb.toArray()).toEqual([0, 0, 0]);
    expect(other['uniforms'].windowGrid.value.toArray()).toEqual([1, 1, 1]);
    expect(facadeGrids.get(otherMat)!.bands.value.toArray()).toEqual([1, 1, 1]);
  } finally {
    view.dispose();
    other.dispose();
    skyline.dispose();
    building.geometry.dispose();
    mat.dispose();
    otherMat.dispose();
  }
});
it('po wygaśnięciu odtwarza start, a po zwykłym respawnie etap z zegarem', async () => {
  const { scene, commands, tick } = await missionRun();
  try {
    commands.execute('mission stage 2');
    scene['respawn']();
    expect(scene['countdown']!.running).toBe(true);
    expect(scene['countdown']!.step(390 - SIM_DT / 2)).toBe(false);
    tick(1);
    expect(scene.query('mission')).toMatchObject({
      state: 'respawning',
      failureMessage: mission.countdown!.retryFromStart,
    });
    tick(Math.ceil(tuning.level.respawnDelayS * 60) + 1);
    expect(scene.query('mission')).toMatchObject({
      state: 'playing',
      checkpointId: 'start',
      objectives: { huty: 'pending', tama: 'pending', bulwar: 'pending' },
    });
    expect(scene['countdown']!.running).toBe(false);
  } finally {
    scene.dispose();
  }
});
it('wygasza tylko lampy sieci i pozostawia neony bateryjne', () => {
  const copy = structuredClone(level);
  const view = new BlackoutView(copy, new Group(), false);
  try {
    view.update(true, 3, true);
    copy.lights!.forEach((l, i) =>
      expect(l.intensity).toBe(l.grid ? 0 : level.lights![i]!.intensity),
    );
    view.update(false, 0, true);
    expect(copy.lights).toEqual(level.lights);
  } finally {
    view.dispose();
  }
});
it.each(['huty', 'bulwar', 'tama'])(
  'pierwsza hala %s i warianty na trasie żywej sceny',
  async (first) => {
    const { room, scene, tick } = await missionRun();
    const signal = vi.spyOn(
      scene as unknown as { signal(trigger: string): void },
      'signal',
    );
    const enter = (section: string) => {
      const p = level.sections.find((s) => s.id === section)!.zone.position;
      room.teleportPlayer(
        {
          ...p,
          y: section.startsWith('bulwar')
            ? 3
            : section.startsWith('tama')
              ? -3
              : 0,
        },
        0,
      );
      tick(1);
    };
    const calls = (trigger: string) =>
      signal.mock.calls.filter(([s]) => s === trigger).length;
    try {
      enter(first + '-podejscie');
      expect(calls('enterSection:' + first + '-podejscie')).toBe(0);
      expect(calls('firstStation')).toBe(0);
      enter(first);
      expect(calls('firstStation')).toBe(1);
      scene['runtime'].completed.add(first + '-elita');
      room.objectiveModel()!.done(first);
      for (const next of ['huty', 'bulwar', 'tama'].filter(
        (s) => s !== first,
      )) {
        enter(next + '-podejscie');
        expect(calls('enterSection:' + next + '-podejscie')).toBe(1);
        enter(next);
        expect(calls('firstStation')).toBe(1);
        scene['runtime'].completed.add(next + '-elita');
        room.objectiveModel()!.done(next);
      }
      expect(scene['countdown']!.running).toBe(false);
    } finally {
      scene.dispose();
    }
  },
);
it('dobiera radio podejścia i pierwszej hali według pracy zegara', () => {
  const push = vi.fn();
  for (const running of [true, false]) {
    for (const [trigger, expected] of [
      ['firstStation', !running],
      ['enterSection:bulwar-podejscie', running],
    ] as const) {
      push.mockClear();
      MissionRadio.prototype.signal.call(
        { mission, queue: { push } } as unknown as MissionRadio,
        trigger,
        {},
        false,
        running,
      );
      expect(push.mock.calls.length).toBe(Number(expected));
    }
  }
});

it('mieści widok każdej sekcji w budżecie siatek i grup materiałów', async () => {
  const loader = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) => {
      const data = await readFile('public' + url);
      return new GLTFLoader().parseAsync(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
        '',
      );
    });
  const world = new Scene();
  const { scene } = await missionRun(true, world);
  try {
    const gridModels = world.getObjectByName('grid-models');
    expect(gridModels?.children).toHaveLength(7);
    const lamps: MeshBasicMaterial[] = [];
    for (const model of gridModels!.children) {
      const local = new Set<MeshBasicMaterial>();
      model.traverse((o) => {
        if (o instanceof Mesh)
          for (const mat of [o.material].flat())
            if (mat instanceof MeshBasicMaterial && mat.userData.bloom)
              local.add(mat);
      });
      expect(local.size).toBeGreaterThan(0);
      lamps.push(...local);
    }
    expect(lamps.every((m) => m.color.getHex() > 0)).toBe(true);
    const camera = new PerspectiveCamera(90, 16 / 9, 0.1, 200);
    world.updateMatrixWorld(true);
    for (const section of level.sections) {
      const p = section.zone.position;
      const elevated = section.id.startsWith('bulwar')
        ? 3
        : section.id.startsWith('tama')
          ? -3
          : 0;
      camera.position.set(
        p.x,
        1.7 + (section.id.endsWith('podejscie') ? elevated / 2 : elevated),
        p.z,
      );
      let maxMeshes = 0,
        maxMaterials = 0,
        maxCalls = 0;
      for (let angle = 0; angle < 360; angle += 45) {
        camera.rotation.y = (angle * Math.PI) / 180;
        camera.updateMatrixWorld();
        const frustum = new Frustum().setFromProjectionMatrix(
          new Matrix4().multiplyMatrices(
            camera.projectionMatrix,
            camera.matrixWorldInverse,
          ),
        );
        let meshes = 0,
          calls = 0;
        const materials = new Set();
        world.traverseVisible((o) => {
          if (
            !(o instanceof Mesh) ||
            (o.frustumCulled && !frustum.intersectsObject(o))
          )
            return;
          meshes++;
          const list = Array.isArray(o.material) ? o.material : [o.material];
          for (const mat of list) materials.add(mat.uuid);
          const groups = Array.isArray(o.material)
            ? o.geometry.groups.map(
                (g: { materialIndex: number }) => o.material[g.materialIndex],
              )
            : list;
          for (const mat of groups)
            if (mat?.visible)
              calls +=
                mat.transparent && mat.side === 2 && !mat.forceSinglePass
                  ? 2
                  : 1;
        });
        maxMeshes = Math.max(meshes, maxMeshes);
        maxMaterials = Math.max(materials.size, maxMaterials);
        maxCalls = Math.max(calls, maxCalls);
      }
      console.info('M17', section.id, {
        meshes: maxMeshes,
        materials: maxMaterials,
        passes: maxCalls,
      });
      expect(maxCalls).toBeLessThanOrEqual(650);
    }
    scene['snapshot'].blackout = true;
    scene.render(1, 3);
    expect(lamps.every((m) => m.color.getHex() === 0)).toBe(true);
    const style = world.getObjectByProperty('type', 'HemisphereLight')?.parent;
    expect(style).toBeInstanceOf(StyleLights);
    expect((style as StyleLights).hemisphere.intensity).toBeCloseTo(
      tuning.render.hemiIntensity * tuning.missions.blackout.ambientScale,
    );
  } finally {
    scene.dispose();
    loader.mockRestore();
  }
});

it('łuk w wodzie trafia stojącego gracza obok transformatora', async () => {
  const { scene, room, commands } = await missionRun();
  try {
    const field = level.hazards!.find((h) => h.id === 'tama-luk-0')!;
    if (field.kind !== 'electric_field')
      throw new Error('Brak pola przy tamie');
    const { x, y, z } = field.position;
    const place = () =>
      commands.execute(`tp ${x + 2} ${z} 0 0 ${y - field.size.y / 2}`);
    const cycle = () => {
      for (let frame = 0; frame < 240; frame++) room['hazards'].step(SIM_DT);
    };
    place();
    const hp = room.query('playerHp');
    cycle();
    expect(room.query('playerHp')).toBe(hp);
    commands.execute('mission stage 2');
    place();
    cycle();
    expect(room.query('playerHp')).toBeLessThan(Number(hp));
  } finally {
    scene.dispose();
  }
});
