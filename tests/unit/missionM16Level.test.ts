// @vitest-environment jsdom
import { readFile } from 'node:fs/promises';
import { expect, it, vi } from 'vitest';
import {
  Box3,
  Ray,
  Vector3,
  Frustum,
  Matrix4,
  Mesh,
  PerspectiveCamera,
  Scene,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EventBus } from '../../src/core/events';
import { GameLoop } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { MissionScene } from '../../src/scenes/mission';
import { MissionRadio } from '../../src/ui/missionUi';
import { MissionStealthView } from '../../src/render/missionView';
import { getMaterial } from '../../src/render/materials';
import { cloneCityModel } from '../../src/render/cityModels';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { missionDefinitions } from '../../src/world/missions';
import { loadLevel } from '../../src/world/levelSchema';
import { isOptional } from '../../src/world/missionSchema';
import { insideLevelZone } from '../../src/world/levelRuntime';
import { auditMap } from '../../src/world/mapAudit';
import { ArenaSurfaceNavigation } from '../../src/world/arenaSurfaceNavigation';
import raw from '../../src/data/levels/m16-sala-monitorow.json';

const id = 'm16-sala-monitorow';
const level = levelDefinitions.get(id)!;
const mission = missionDefinitions.get(id)!;
const required = ['brama', 'wlaz', 'korytarz', 'sala', 'pobieranie', 'szyb'];
const objective = (id: string) => mission.objectives.find((o) => o.id === id)!;

it('ładuje liniową trasę po M15 i łączy cele z siedmioma sekcjami', () => {
  expect(loadLevel(raw, mission, levelWaves)).toEqual(level);
  expect(mission).toMatchObject({
    number: 16,
    act: 3,
    requires: ['m15-kamienna'],
    level: id,
    rewards: { firstClear: { data: 115 } },
  });
  expect(level).toMatchObject({
    theme: 'neonStreet',
    weather: 'bulwarBackstreets',
  });
  expect(level.sections.map((s) => s.id)).toEqual([
    'rampa',
    'zaplecze',
    'hala',
    'pion',
    'korytarz',
    'przedpole',
    'sala',
  ]);
  expect(
    level.objectiveOrder.filter((id) => !isOptional(objective(id))),
  ).toEqual(required);
  expect(level.checkpoints.map((c) => c.id)).toEqual([
    'start',
    'przed-hala',
    'przed-korytarzem',
    'przed-sala',
  ]);
  expect(objective('pobieranie')).toMatchObject({
    kind: 'defend',
    durationS: 25,
    withEscort: true,
    position: level.escort!.station,
  });
  expect(objective('sala')).toMatchObject({ kind: 'reach', withEscort: true });
  expect(objective('szyb')).toMatchObject({ kind: 'exit', withEscort: true });
  for (const item of mission.objectives)
    if (item.kind === 'interact') expect(item.prop, item.id).toBe('authored');
  expect(
    auditMap(level).filter(
      (f) => f.severity === 'error' || f.rule === 'forbiddenColor',
    ),
  ).toEqual([]);
  const nav = new ArenaSurfaceNavigation({ ...level, doors: [] }, tuning);
  let from = level.playerSpawn;
  for (const id of required) {
    const to = level.objectivePositions[id]!;
    const path = nav.path(from, to);
    expect(path.length, id).toBeGreaterThan(0);
    from = to;
  }
});

it('wyprowadza wszystkie punkty posiłków przez kanał przy zamkniętych grodziach', () => {
  const closed = level.gates.filter(
    (g) => g.closedDuring || g.id === 'krata-kanalu',
  );
  const nav = new ArenaSurfaceNavigation(
    {
      ...level,
      doors: [],
      blocks: [...level.blocks, ...closed.map((g) => g.block)],
    },
    tuning,
  );
  const targets = [
    [100.5, -4.4],
    [124, 0],
    [133.8, 1],
  ];
  for (const e of level.encounters.filter((e) =>
    e.id.startsWith('alarm-korytarz'),
  )) {
    for (const p of [
      ...e.spawnPoints,
      ...levelWaves.get(e.wave)!.spawnPoints,
      ...Object.values(e.deployment ?? {}).flat(),
    ]) {
      expect(p.x).toBeGreaterThanOrEqual(124);
      for (const [x, z] of targets)
        expect(
          nav.path({ ...p, y: p.y! }, { x: x!, y: p.y!, z: z! }).length,
        ).toBeGreaterThan(0);
    }
  }
});
it('pięć osiągalnych wnęk pozostaje za osłoną i z dala od tras patrolowych', () => {
  const nav = new ArenaSurfaceNavigation({ ...level, doors: [] }, tuning);
  const cover = level.blocks
    .filter(
      (b) =>
        !b.rotation &&
        !b.walkable &&
        !b.ceiling &&
        b.material !== 'glass_clear',
    )
    .map((b) => {
      const center = new Vector3().copy(b.position),
        half = new Vector3().copy(b.size).multiplyScalar(0.5);
      return new Box3(center.clone().sub(half), center.add(half));
    });
  expect(level.escort!.hideSpots).toHaveLength(5);
  for (const spot of level.escort!.hideSpots) {
    expect(
      nav.path(level.playerSpawn, spot).length,
      JSON.stringify(spot),
    ).toBeGreaterThan(0);
    const target = new Vector3().copy(spot);
    target.y += 1.55;
    for (const e of level.encounters)
      for (const patrol of e.stealth?.patrols ?? []) {
        for (let i = 1; i < patrol.points.length; i++) {
          const a = new Vector3().copy(patrol.points[i - 1]!),
            b = new Vector3().copy(patrol.points[i]!);
          const count = Math.ceil(a.distanceTo(b) / 0.25);
          const delta = b.clone().sub(a),
            fraction = Math.max(
              0,
              Math.min(
                1,
                new Vector3().copy(spot).sub(a).dot(delta) / delta.lengthSq(),
              ),
            );
          expect(
            a
              .clone()
              .addScaledVector(delta, fraction)
              .distanceTo(new Vector3().copy(spot)),
          ).toBeGreaterThanOrEqual(4);
          for (let n = 0; n <= count; n++) {
            const eye = a.clone().lerp(b, n / count);
            eye.y += patrol.enemy === 'drone' ? 2.4 : 1.65;
            const ray = new Ray(eye, target.clone().sub(eye).normalize());
            const hit = new Vector3();
            expect(
              cover.some(
                (box) =>
                  ray.intersectBox(box, hit) &&
                  eye.distanceTo(hit) < eye.distanceTo(target),
              ),
              JSON.stringify({ spot, eye }),
            ).toBe(true);
          }
        }
      }
  }
});
it('zamyka półkole sufitem i rozmieszcza pulpity, Martę i stanowisko na łukach', () => {
  const roofs = level.blocks.filter(
    (b) => b.ceiling && b.position.y >= 17 && b.visible !== false,
  );
  const roomLights = level.lights!.filter((l) => l.position.x >= 153);
  // Światło Marty, dwa kinkiety i dwie oprawy nad salą, bez których podłoga była czarna.
  expect(roomLights).toHaveLength(5);
  expect(
    roomLights.filter((l) => l.range === 6 && l.intensity <= 1.5),
  ).toHaveLength(2);
  expect(
    level.displayPanels!.filter((p) => p.color === '#a67532'),
  ).toHaveLength(4);
  expect(
    level.displayPanels!.filter((p) => p.color === '#e0eafa'),
  ).toHaveLength(1);
  for (let dx = 0; dx <= 14; dx += 0.5)
    for (let z = -14; z <= 14; z += 0.5)
      if (Math.hypot(dx, z) <= 14)
        expect(
          roofs.some(
            (b) =>
              Math.abs(153 + dx - b.position.x) <= b.size.x / 2 &&
              Math.abs(z - b.position.z) <= b.size.z / 2,
          ),
        ).toBe(true);
  const desks = level.blocks.filter(
    (b) => b.position.x > 153 && b.material === 'lacquer',
  );
  const radii = [4.5, 6.5, 8.5, 10.5, 12.5];
  for (const r of radii)
    expect(
      desks.filter(
        (b) => Math.abs(Math.hypot(b.position.x - 153, b.position.z) - r) < 0.3,
      ).length,
    ).toBeGreaterThan(1);
  for (const b of desks)
    expect(
      Math.min(
        ...radii.map((r) =>
          Math.abs(Math.hypot(b.position.x - 153, b.position.z) - r),
        ),
      ),
    ).toBeLessThan(0.3);
  const shade = level.blocks.find(
    (b) => b.position.x > 153 && b.material === 'light_white',
  )!;
  const target = new Vector3().copy(shade.position);
  for (const entryX of [153.05, 153.7]) {
    const eye = new Vector3(entryX, 11.73, 0);
    for (const block of level.blocks) {
      if (block === shade) continue;
      const yaw = -(block.rotation?.y ?? 0);
      const axis = new Vector3(0, 1, 0);
      const local = eye
        .clone()
        .sub(new Vector3().copy(block.position))
        .applyAxisAngle(axis, yaw);
      const ray = new Ray(
        local,
        target.clone().sub(eye).normalize().applyAxisAngle(axis, yaw),
      );
      const half = new Vector3().copy(block.size).multiplyScalar(0.5);
      const hit = ray.intersectBox(
        new Box3(half.clone().negate(), half),
        new Vector3(),
      );
      expect(
        hit && local.distanceTo(hit) < eye.distanceTo(target),
        'Klosz przesłania ' + JSON.stringify(block.position),
      ).toBeFalsy();
    }
  }
  const fourth = desks
    .filter(
      (b) =>
        Math.abs(Math.hypot(b.position.x - 153, b.position.z) - 10.5) < 0.3,
    )
    .sort((a, b) => b.position.z - a.position.z);
  const lamp = level.lights!.find((l) => l.color === '#ffdbac')!;
  for (const [point, i] of [
    [lamp.position, 1],
    [level.objectiveNpcs![0]!.spawn, 1],
    [level.escort!.station, 2],
  ] as const)
    expect(
      Math.hypot(
        point.x - fourth[i]!.position.x,
        point.z - fourth[i]!.position.z,
      ),
    ).toBeLessThan(1.1);
  expect(level.decals!.filter((d) => d.texture === 'screen_map')).toHaveLength(
    8,
  );
  expect(
    level.decals!.filter((d) => d.texture === 'screen_res_radar'),
  ).toHaveLength(4);
  expect(
    level.decals!.filter(
      (d) => d.texture === 'screen_fus_grid' && d.size.w > 1,
    ),
  ).toHaveLength(3);
});

it('oddziela osłony hali, patrole obu pięter, warty i neutralne stanowisko Marty', () => {
  const hall = level.sections.find((s) => s.id === 'hala')!;
  const cover = level.blocks.filter(
    (b) =>
      insideLevelZone(b.position, hall.zone) &&
      b.material?.startsWith('container_'),
  );
  expect(cover.length).toBeGreaterThanOrEqual(6);
  const rows = [...new Set(cover.map((b) => b.position.x))].sort(
    (a, b) => a - b,
  );
  expect(rows.length).toBeGreaterThanOrEqual(4);
  for (let i = 1; i < rows.length; i++) {
    expect(rows[i]! - rows[i - 1]!).toBeGreaterThanOrEqual(4);
    expect(rows[i]! - rows[i - 1]!).toBeLessThanOrEqual(6);
  }
  for (const b of cover) {
    const top = b.position.y + b.size.y / 2;
    expect(top).toBeGreaterThanOrEqual(1.19);
    expect(top).toBeLessThanOrEqual(2.5);
  }
  const roster = level.encounters
    .filter((e) => e.stealth)
    .map((e) => [
      e.stealth!.alarmGroup,
      e.stealth!.visibleCone ?? false,
      levelWaves.get(e.wave)!.waves[0]!.groups.map((g) => [g.enemy, g.count]),
    ]);
  expect(roster).toEqual(
    expect.arrayContaining([
      ['hala', true, [['drone', 3]]],
      ['hala', false, [['gunner', 1]]],
      ['przedpole', true, [['drone', 1]]],
      ['przedpole', false, [['gunner', 1]]],
    ]),
  );
  const zone = level.radioZones!.find((z) => z.id === 'marta')!;
  expect(level.objectiveNpcs).toHaveLength(1);
  expect(level.objectiveNpcs![0]).toMatchObject({
    seated: { id: 'marta', shade: 5 },
    look: { torso: 'jacket', headwear: 'hair_bob', prop: 'none' },
  });
  expect(insideLevelZone(level.objectiveNpcs![0]!.spawn, zone.zone)).toBe(true);
  const waveGroups = level.encounters.flatMap((e) =>
    levelWaves.get(e.wave)!.waves.flatMap((w) => w.groups),
  );
  expect(waveGroups.map((g) => g.enemy)).not.toContain('marta');
  expect(level.lights!.length).toBeLessThanOrEqual(45);
  expect(
    mission.radio
      .find((r) => r.trigger === 'enterZone:marta')
      ?.lines.map((l) => l.speaker),
  ).toContain('marta');
});

it('konfiguruje trzy bramki, obejście, alarmowe grodzie, dwie fale i wypłaty', () => {
  const lasers = level
    .hazards!.filter((h) => h.kind === 'laser_gate')
    .sort((a, b) => a.from.x - b.from.x);
  expect(lasers).toHaveLength(3);
  for (const [i, laser] of lasers.entries()) {
    expect(laser.cycle).toMatchObject({ onS: 3, offS: 2 });
    if (i)
      expect(laser.from.x - lasers[i - 1]!.from.x).toBeGreaterThanOrEqual(6);
    if (i < 2)
      expect(objective('wylacznik-' + (i + 1))).toMatchObject({
        optional: true,
        holdS: 1.5,
        disablesHazards: [laser.id],
      });
  }
  expect(objective('krata')).toMatchObject({ optional: true, holdS: 3 });
  expect(
    level.gates.filter((g) => g.closedDuring === 'alarm-korytarz'),
  ).toHaveLength(2);
  const blocked = level.encounters.find((e) => e.id === 'alarm-korytarz')!;
  expect(blocked.after).toEqual({
    kind: 'alarm',
    id: 'hala',
  });
  expect(
    level.encounters.find((e) => e.id === 'alarm-korytarz-przedpole'),
  ).toMatchObject({
    after: { kind: 'alarm', id: 'przedpole' },
    wave: blocked.wave,
  });
  const waves = level.encounters.filter((e) =>
    e.reinforcementFor?.startsWith('pobieranie:'),
  );
  expect(waves.map((e) => e.reinforcementFor)).toEqual([
    'pobieranie:0',
    'pobieranie:1',
  ]);
  for (const wave of waves)
    expect(wave.after).toEqual({
      kind: 'alarm',
      id: 'hala',
      anyOf: ['przedpole'],
    });
  expect(
    level.encounters.filter((e) =>
      levelWaves
        .get(e.wave)!
        .waves.some((w) => w.groups.some((g) => g.enemy === 'turret')),
    ),
  ).toEqual([
    blocked,
    level.encounters.find((e) => e.id === 'alarm-korytarz-przedpole'),
  ]);
  expect(mission.bonuses).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: 'noAlarm',
        label: 'Ciche wejście',
        alarmGroup: ['hala', 'przedpole'],
        until: 'pobieranie',
        reward: { data: 35 },
      }),
      expect.objectContaining({ objective: 'skrytka', reward: { data: 10 } }),
      expect.objectContaining({
        objective: 'archiwum',
        until: 'korytarz',
        reward: { data: 20 },
      }),
    ]),
  );
});

it('pomija meldunek o cichym przejściu po alarmie i odtwarza go przed alarmem', () => {
  const radio = new MissionRadio(mission);
  try {
    radio.signal('enterSection:pion', {}, true);
    radio.step(0);
    expect(radio.snapshot().active).toBeNull();
    radio.signal('enterSection:pion', {}, false);
    radio.step(0);
    expect(radio.snapshot().active?.text).toBeTruthy();
  } finally {
    radio.dispose();
  }
});

it('mierzy siatki załadowanego poziomu i sprawdza stan stożka drona', async () => {
  // Sam graf Three.js i Rapier; pomiar nie uruchamia WebGL ani renderera.
  vi.stubGlobal('document', undefined);
  vi.stubGlobal('window', undefined);
  const loader = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (url) => {
      const bytes = await readFile('public' + url);
      return new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '');
    });
  const world = new Scene(),
    store = createMemorySaveStore();
  const meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const scene = new MissionScene({
    store,
    loadModels: true,
    navigate() {},
    params: new URLSearchParams({ mission: id }),
  });
  const cones = new MissionStealthView(level.encounters, {
    opacity: 0.15,
    suspiciousOpacity: 0.63,
    floorOffsetM: 0.051,
  });
  try {
    for (const name of new Set([
      ...level.blocks.flatMap((b) => b.model ?? []),
      ...(level.decor ?? []).map((d) => d.model),
    ])) {
      expect(await cloneCityModel(name), name).toBeTruthy();
    }
    await scene.init(
      {
        bus: new EventBus(),
        rng: new Rng(id),
        debug: false,
        tuning: structuredClone(tuning),
        loop: new GameLoop({ step() {}, render() {} }),
      },
      world,
    );
    const room = scene['room']!;
    const cameras = level.encounters.find((e) => e.stealth?.visibleCone)!;
    const patrol = cameras.stealth!.patrols![0]!;
    const spawn = {
      groupId: 'hala',
      visionRangeM: 12,
      visionAngleDeg: 68,
      patrol,
      visibleCone: true,
    };
    const drone = room['manager'].spawn('drone', patrol.points[0]!, spawn);
    const gunner = room['manager'].spawn('gunner', patrol.points[0]!, spawn);
    cones.beginFrame();
    cones.show(gunner, 1);
    expect(cones.root.children).toHaveLength(0);
    const hidden = { ...spawn, visibleCone: false };
    cones.show(room['manager'].spawn('drone', patrol.points[0]!, hidden), 1);
    expect(cones.root.children).toHaveLength(0);
    cones.show(drone, 1);
    const mesh = cones.root.children[0] as Mesh<
      import('three').CircleGeometry,
      import('three').MeshBasicMaterial
    >;
    expect(mesh.material.color.getHex()).toBe(
      getMaterial('enemyGlow').color.getHex(),
    );
    expect(mesh.position.y).toBeCloseTo(patrol.points[0]!.y + 0.051);
    expect(mesh.scale.x).toBe(spawn.visionRangeM);
    expect(mesh.geometry.parameters.thetaLength).toBeCloseTo(
      (spawn.visionAngleDeg * Math.PI) / 180,
    );
    expect(mesh.castShadow || mesh.receiveShadow).toBe(false);
    expect(mesh.material.opacity).toBe(0.15);
    drone.perception!.suspect(level.playerSpawn);
    cones.beginFrame();
    cones.show(drone, 1);
    expect(cones.root.children).toEqual([mesh]);
    expect(mesh.material.opacity).toBe(0.63);
    drone.current.state = 'dead';
    cones.beginFrame();
    cones.show(drone, 1);
    expect(mesh.visible).toBe(false);

    world.updateMatrixWorld(true);
    const camera = new PerspectiveCamera(90, 16 / 9, 0.1, 200);
    const rows = [];
    for (const section of level.sections) {
      const { position } = section.zone;
      const left =
        section.zone.kind === 'box'
          ? position.x - section.zone.size.x / 2 + 0.7
          : position.x;
      const floorY = section.id === 'pion' ? 4 : position.x >= 93 ? 10.08 : 0;
      camera.position.set(left, floorY + 1.65, 0);
      camera.lookAt(position.x + 4, floorY + 1.65, 0);
      camera.updateMatrixWorld();
      const frustum = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(
          camera.projectionMatrix,
          camera.matrixWorldInverse,
        ),
      );
      const materials = new Set<string>();
      let meshes = 0,
        calls = 0;
      world.traverseVisible((o) => {
        if (
          !(o instanceof Mesh) ||
          (o.frustumCulled && !frustum.intersectsObject(o))
        )
          return;
        meshes++;
        if (Array.isArray(o.material)) {
          for (const g of o.geometry.groups) {
            const m = o.material[g.materialIndex ?? 0];
            if (m?.visible) {
              calls++;
              materials.add(m.uuid);
            }
          }
        } else if (o.material.visible) {
          calls++;
          materials.add(o.material.uuid);
        }
      });
      expect(calls, section.id).toBeGreaterThan(0);
      expect(calls, section.id).toBeLessThanOrEqual(
        section.id === 'sala' ? 600 : 650,
      );
      rows.push({
        section: section.id,
        meshes,
        materials: materials.size,
        draws: calls,
      });
    }
    console.info(
      'M16 — szacunek siatek, materiałów i wywołań w widokach sekcji',
      JSON.stringify(rows),
    );
  } finally {
    cones.dispose();
    scene.dispose();
    loader.mockRestore();
    vi.unstubAllGlobals();
  }
}, 60000);
