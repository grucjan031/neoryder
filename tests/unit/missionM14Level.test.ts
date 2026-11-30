import { expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { Mesh, Scene } from 'three';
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
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { missionDefinitions } from '../../src/world/missions';
import { insideLevelZone } from '../../src/world/levelRuntime';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { hubLayoutSchema } from '../../src/world/hubSchema';
import hideout from '../../src/data/hub/hideout.json';
import rewards from '../../src/data/meta/progression.json';
import bounds from '../../src/data/render/mapModelBounds.json';
const level = levelDefinitions.get('m14-palacz')!,
  mission = missionDefinitions.get(level.id)!;
it('prowadzi od kanału do zejścia przez kładki i cztery kontenery', () => {
  expect(level.sections.map((s) => s.id)).toEqual([
    'kanal',
    'uliczka',
    'przepompownia',
    'lacznik',
    'nastawnia',
    'wezel',
    'odwrot',
  ]);
  expect(
    level.blocks.filter((b) => b.model?.startsWith('port_container')),
  ).toHaveLength(4);
  for (const [x, z, n] of [
    [48, 4, 10],
    [148, 11, 15],
  ] as const) {
    const steps = level.blocks.filter(
      (b) => b.walkable && b.position.z === z && b.size.x === 0.6,
    );
    expect(steps).toHaveLength(n);
    steps.forEach((b, i) => {
      expect(b.position.x).toBeCloseTo(x + (i + 0.5) * 0.6);
      expect(b.position.y + b.size.y / 2).toBeCloseTo((i + 1) * 0.24);
    });
  }
  expect(
    level.blocks.filter(
      (b) => b.size.y === 7.8 && b.position.x >= 141 && b.position.x <= 145,
    ),
  ).toHaveLength(4);
  for (const p of Object.values(level.objectivePositions))
    expect(level.sections.some((s) => insideLevelZone(p, s.zone))).toBe(true);
  expect(level.objectivePositions['punkt-a']!.y).toBeCloseTo(2.4);
  const vigil = mission.objectives.find((o) => o.id === 'punkt-a');
  if (vigil?.kind !== 'defend') throw new Error('Brak czuwania na kładce.');
  for (const x of [48, 60])
    for (const z of [2.8, 5.2])
      expect(
        Math.hypot(vigil.position.x - x, vigil.position.z - z),
      ).toBeLessThanOrEqual(vigil.radiusM);
  expect(
    level.encounters.find((e) => e.id === 'zasadzka')?.deployment?.sniper?.[0]
      ?.y,
  ).toBeCloseTo(3.6);
});
it('utrzymuje gęstość, oprawy i paletę poziomu', () => {
  expect(level.blocks.length).toBeGreaterThanOrEqual(500);
  expect(level.lights!.length).toBeGreaterThanOrEqual(44);
  expect(level.lights!.length).toBeLessThanOrEqual(56);
  expect(level.decor!.length).toBeGreaterThanOrEqual(120);
  expect(level.decals!.length).toBeGreaterThanOrEqual(100);
  expect(level.signs!.length).toBeGreaterThanOrEqual(14);
  expect(level.blocks.every((b) => !b.instance || b.model)).toBe(true);
  for (const b of [...level.blocks, ...level.decor!]) {
    if (b.model)
      expect(
        bounds[b.model as keyof typeof bounds].materials.join(' '),
      ).not.toMatch(/_(cyan|magenta|red)\b/);
  }
  for (const l of level.lights!) {
    const walls = level.blocks.filter((b) => b.size.y >= 2.7);
    for (const b of walls) {
      const d = Math.hypot(
        ...(['x', 'y', 'z'] as const).map((k) =>
          Math.max(0, Math.abs(l.position[k] - b.position[k]) - b.size[k] / 2),
        ),
      );
      expect(d, JSON.stringify(l.position)).toBeGreaterThanOrEqual(2);
    }
    expect(
      level.blocks.some(
        (b) =>
          b.size.y <= 0.09 &&
          Math.hypot(
            b.position.x - l.position.x,
            b.position.y - l.position.y,
            b.position.z - l.position.z,
          ) < 0.3,
      ),
    ).toBe(true);
  }
});
it('wiąże przelot, dwie fale zasadzki, dowódcę i obie premie', () => {
  const e = level.encounters.find((e) => e.id === 'zasadzka')!;
  expect(e.after).toEqual({ kind: 'objective', id: 'przekaznik-b' });
  expect(levelWaves.get(e.wave)?.waves).toHaveLength(2);
  expect(levelWaves.get('m14Przelot')?.waves[0]?.groups).toEqual([
    { enemy: 'drone', count: 1 },
  ]);
  expect(level.encounters.find((e) => e.bossFor === 'dowodca')?.after?.id).toBe(
    'zasadzka',
  );
  expect(mission.bonuses).toMatchObject([
    { until: 'punkt-a', reward: { data: 20 } },
    { withinS: 10, reward: { cores: 1 } },
  ]);
});
it('Tomasz znika dopiero po powrocie z Hut', () => {
  const layout = hubLayoutSchema.parse(hideout);
  for (const done of [false, true])
    expect(
      applyHubCampaign(
        layout,
        new Set(done ? [mission.id] : mission.requires),
      ).npcs?.some((n) => n.id === 'tomasz'),
    ).toBe(!done);
});
it('śmierć dowódcy upuszcza tablet podczas starcia, a wznowiony zapis zachowuje limit i powód porażki', async () => {
  const loader = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) => {
      const data = await readFile('public' + url);
      return new GLTFLoader().parseAsync(
        data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
        '',
      );
    });
  const store = createMemorySaveStore(),
    meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry();
  const ctx = {
    commands,
    bus: new EventBus(),
    rng: new Rng('palacz'),
    debug: true,
    tuning: structuredClone(tuning),
    loop: new GameLoop({ step() {}, render() {} }),
  };
  const create = (resume = false) =>
    new MissionScene({
      store,
      loadModels: !resume,
      navigate() {},
      params: new URLSearchParams(
        'mission=m14-palacz' + (resume ? '&continue=1' : ''),
      ),
    });
  let scene = create();
  const tick = (n: number) => {
    for (let i = 0; i < n; i++)
      scene.step(SIM_DT, {
        held: new Set(),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      });
  };
  try {
    const world = new Scene();
    await scene.init(ctx, world);
    const countMeshes = () => {
      let count = 0;
      world.traverseVisible((o) => {
        if (o instanceof Mesh)
          count += Array.isArray(o.material) ? o.geometry.groups.length : 1;
      });
      return count;
    };
    const startMeshes = countMeshes();
    commands.execute('god');
    commands.execute('tp 46 4 -90 0 0');
    tick(95);
    commands.execute('tp 56 1.8 -90 0 0');
    tick(125);
    commands.execute('tp 58 4 -90 0 2.4');
    tick(31 * 60);
    expect(scene.query('mission')).toMatchObject({
      objectives: {
        'przekaznik-a': 'done',
        czujnik: 'done',
        'punkt-a': 'done',
      },
      bonusStates: { rozbrojenie: 'done' },
    });
    commands.execute('tp 145 0 -90 0 0');
    tick(100);
    expect(scene.query('mission')).toMatchObject({
      activeEncounters: expect.arrayContaining(['zasadzka']),
    });
    commands.execute('encounter clear');
    tick(120);
    scene.render(1);
    const encounterMeshes = countMeshes();
    console.info(
      `M14 · grupy rysowania · start ${startMeshes} · dowódca ${encounterMeshes}`,
    );
    expect(Math.min(startMeshes, encounterMeshes)).toBeGreaterThan(0);
    expect(Math.max(startMeshes, encounterMeshes)).toBeLessThanOrEqual(700);
    commands.execute('kill all');
    tick(1);
    const drop = JSON.parse(commands.execute('tablet status'));
    expect(drop).toMatchObject({ id: 'tablet' });
    expect(drop.position.x).toBeGreaterThan(150);
    await expect
      .poll(async () => (await store.loadMission!())?.wipe?.id)
      .toBe('tablet');
    const checkpoint = (await store.loadMission!())!;
    scene.dispose();
    scene = create(true);
    await scene.init(ctx, new Scene());
    expect(JSON.parse(commands.execute('tablet status')).position).toEqual(
      drop.position,
    );
    commands.execute('tablet wipe 0');
    tick(1);
    expect(scene.query('mission')).toMatchObject({
      state: 'failed',
      failureMessage: 'Tablet wyczyszczony',
    });
    await expect.poll(() => store.loadMission!()).toBeNull();
    scene.dispose();
    await store.saveMission!(checkpoint);
    scene = create(true);
    await scene.init(ctx, new Scene());
    commands.execute(
      `tp ${drop.position.x} ${drop.position.z} -90 0 ${drop.position.y}`,
    );
    tick(1);
    expect(scene.query('mission')).toMatchObject({
      objectives: { tablet: 'done' },
      bonusStates: { 'szybki-zrzut': 'done', rozbrojenie: 'done' },
    });
    commands.execute('tp 189 0 -90 0 0');
    tick(70);
    await expect
      .poll(async () => (await store.loadMeta())?.meta.campaign.completed)
      .toContain(level.id);
    const result = (await store.loadMeta())!.meta;
    expect(result.cores - meta.cores).toBe(3 + rewards.rewards.coresVictory);
    expect(result.data - meta.data).toBe(
      165 +
        rewards.rewards.dataVictory +
        (result.stats.kills - meta.stats.kills) * rewards.rewards.dataPerKill,
    );
  } finally {
    scene.dispose();
    loader.mockRestore();
  }
}, 120000);
