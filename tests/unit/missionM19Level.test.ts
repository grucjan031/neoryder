import { PowerSlots } from '../../src/combat/powers/slots';
import { expect, it, vi } from 'vitest';
import { getMaterial } from '../../src/render/materials';
import { Color, Scene, PointLight, Points, Mesh } from 'three';
import { readFileSync } from 'node:fs';
import { MissionScene } from '../../src/scenes/mission';
import { createMemorySaveStore } from '../../src/core/save';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { missionDefinitions } from '../../src/world/missions';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { MissionLift } from '../../src/world/missionLift';
import { IdaGlowView } from '../../src/render/idaGlowView';
import { auditMap } from '../../src/world/mapAudit';

const id = 'm19-pion',
  mission = missionDefinitions.get(id)!,
  level = levelDefinitions.get(id)!;
it('waliduje trasę od fundamentu do śluzy, nagrody, kolory i budżet źródeł', () => {
  expect(level.objectiveOrder).toEqual([
    'kod-1',
    'jazda-1',
    'kod-2',
    'jazda-2',
    'kratownica',
    'kod-3',
    'jazda-3',
    'sluza',
    'wejscie',
  ]);
  expect(level.elevators!.map((c) => c.stops.map((s) => s.y))).toEqual([
    [0, 40],
    [40, 80],
    [80, 130],
  ]);
  expect(level).toMatchObject({ theme: 'neonStreet', staticBatching: true });
  expect(level.sections.map((s) => s.id)).toEqual([
    'fundament',
    'winda-1',
    'pomost-bulwar',
    'winda-2',
    'kratownica-taras',
    'winda-3',
    'korona',
  ]);
  for (const c of level.elevators!)
    expect(c).toMatchObject({
      open: true,
      width: 10,
      depth: 10,
      rails: ['n', 's'],
    });
  for (const o of mission.objectives.filter((o) => o.id.startsWith('kod-')))
    expect(o).toMatchObject({ kind: 'interact', holdS: 1.5 });
  expect(mission.objectives.at(-1)).toMatchObject({
    kind: 'exit',
    unlockAfter: ['sluza'],
  });
  expect(
    mission.radio
      .slice(-2)
      .map((r) => [r.trigger, r.lines.map((l) => l.speaker)]),
  ).toEqual([
    ['objective:jazda-3:done', ['ida', 'bajt']],
    ['objective:sluza:started', ['nadia']],
  ]);
  expect(mission.objectives.at(-2)).toMatchObject({
    kind: 'interact',
    id: 'sluza',
    holdS: 2,
  });
  expect(level.objectiveAfter?.sluza).toEqual({
    kind: 'encounter',
    id: 'straz',
  });
  expect(
    levelWaves.get(level.encounters.find((e) => e.id === 'straz')!.wave)!
      .waves[0]!.groups,
  ).toEqual([
    { enemy: 'shielder', count: 1 },
    { enemy: 'gunner', count: 2 },
  ]);
  expect(
    level.encounters
      .filter((e) => e.liftSpawn)
      .map((e) => [e.liftSpawn!.id, e.liftSpawn!.percent]),
  ).toEqual([
    ['w1', 30],
    ['w1', 60],
    ['w2', 35],
    ['w3', 50],
  ]);
  for (const [i, c] of level.elevators!.entries()) {
    const lift = new MissionLift(
      c.stops[0]!.y,
      c.stops[1]!.y,
      c.speedMS!,
      !!c.brakeSnap,
    );
    lift.start();
    lift.step([60, 55, 70][i]! - SIM_DT);
    expect(lift.phase).toBe('rising');
    lift.step(SIM_DT + 1e-8);
    expect(lift.phase).toBe('arrived');
  }
  expect(mission.requires).toEqual(['m18-strojenie']);
  expect(mission.rewards.firstClear).toMatchObject({ data: 150 });
  expect(level.lights!.length + 2).toBeLessThanOrEqual(50);
  expect(auditMap(level).filter((issue) => issue.severity === 'error')).toEqual(
    [],
  );
  const colors = new Set(level.displayPanels!.map((p) => p.color));
  expect([...colors].sort()).toEqual(
    ['#ffae1a', '#6dff4a', '#3d70fa', '#fff1d6', '#242832'].sort(),
  );
  // Lampy przeszkodowe są bursztynowe: czerwień należy do wrogów.
  expect(
    level.displayPanels!.filter(
      (p) => p.color === '#ffae1a' && p.position.z < -12 && p.beaconHz,
    ).length,
  ).toBeGreaterThanOrEqual(3);
  expect(
    level.lights!.every(
      (l) =>
        ['#6dff4a', '#ffae1a', '#ffd3a0', '#e4ecff'].includes(l.color) ||
        (l.position.y > 130 && l.color === '#fff1d6'),
    ),
  ).toBe(true);
  expect(
    level.blocks.every((b) =>
      [
        'metal',
        'quay_concrete',
        'steel_grating',
        'fus_shield_panel',
        'rubber_fender',
        'run31_concrete',
        'run31_ivory',
        'run31_floor',
        'run32_panel',
        'concrete_raw_cast',
        'fus_reactor_concrete',
        'fus_control_tile',
      ].includes(b.material!),
    ),
  ).toBe(true);
  expect(
    level
      .displayPanels!.filter((p) => p.gain)
      .every((p) => p.color === '#ffae1a' && p.gain === 2.5),
  ).toBe(true);
  expect(mission.briefing).toHaveLength(11);
  expect(mission.radio.flatMap((r) => r.lines)).toHaveLength(18);
  expect(mission.debrief).toHaveLength(8);
  const script = readFileSync('docs/fabula/misje/misja-19-pion.md', 'utf8');
  const spoken = [
    ...script
      .split('## Dialogi')[1]!
      .split('## Nagrody')[0]!
      .matchAll(/^\*\*(\p{L}+)(?: \(radio\))?:\*\* (.+)$/gmu),
  ].map(([, speaker, text]) => ({
    speaker: speaker!.toLowerCase(),
    text: text!.trimEnd(),
  }));
  expect([
    ...mission.briefing,
    ...mission.radio.flatMap((r) => r.lines),
    ...mission.debrief,
  ]).toEqual(spoken);
});
it('sprawdza pigment i emisję materiałów brył oraz modeli GLB Masztu', () => {
  const allowed = (color: Color, label: string) => {
    const { h, s, l } = color.getHSL({ h: 0, s: 0, l: 0 });
    const hue = h * 360;
    expect(
      l < 0.01 ||
        s < 0.55 ||
        (hue >= 14 && hue <= 282 && !(hue > 169 && hue < 193)),
      label,
    ).toBe(true);
  };
  for (const kind of [
    'metal',
    'quay_concrete',
    'steel_grating',
    'fus_shield_panel',
    'rubber_fender',
  ] as const) {
    const mat = getMaterial(kind);
    allowed(mat.color, kind);
    if ('emissive' in mat) allowed(mat.emissive, kind);
  }
  for (const model of new Set(level.decor!.map((d) => d.model))) {
    const glb = readFileSync('public/assets/models/city/' + model + '.glb');
    const json = JSON.parse(
      glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)),
    ) as {
      materials: {
        name: string;
        emissiveFactor?: [number, number, number];
        pbrMetallicRoughness?: {
          baseColorFactor?: [number, number, number, number];
        };
      }[];
    };
    for (const m of json.materials) {
      const [r, g, b] = m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1];
      allowed(new Color(r, g, b), model + '/' + m.name);
      allowed(
        new Color(...(m.emissiveFactor ?? ([0, 0, 0] as const))),
        model + '/' + m.name,
      );
    }
  }
});
it('łuna jest widoczna od zerwania do zakotwiczenia', () => {
  const view = new IdaGlowView(80, 0, 68);
  const scene = new Scene();
  scene.add(view.root);
  const lights = () => {
    let count = 0;
    scene.traverseVisible((o) => {
      if (o instanceof PointLight) count++;
    });
    return count;
  };
  expect(lights()).toBe(1);
  expect(view.root.children.find((o) => o instanceof Mesh)?.visible).toBe(
    false,
  );
  view.update(101, true, 0.5);
  const light = view.root.children.find(
    (c) => c instanceof PointLight,
  )! as PointLight;
  expect(lights()).toBe(1);
  const half = light.intensity;
  view.update(101, true, 0.5);
  expect(light.intensity).toBe(half * 2);
  expect(light.color.r).toBe(1);
  expect(light.color.g).toBe(0);
  expect(view.root.children.some((c) => c instanceof Points)).toBe(true);
  const shaft = view.root.children.find((c) => c instanceof Mesh)!;
  // Słup łuny sięga od dna szybu do 1,5 m pod pokładem — kamera na platformie nie stoi w poświacie.
  const top = shaft.position.y + view.root.position.y + shaft.scale.y / 2;
  const bottom = shaft.position.y + view.root.position.y - shaft.scale.y / 2;
  expect(bottom).toBeCloseTo(68);
  expect(top).toBeCloseTo(101 - 1.5);
  expect(view.root.position.y).toBe(101);
  expect(view.root.visible).toBe(true);
  view.update(130, false, 1);
  expect(lights()).toBe(1);
  expect(light.intensity).toBe(0);
  view.dispose();
});
async function play(settings = structuredClone(tuning)) {
  const store = createMemorySaveStore(),
    meta = createStarterMetaState();
  meta.campaign.completed = mission.requires;
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry(),
    scene = new MissionScene({
      store,
      loadModels: false,
      navigate() {},
      params: new URLSearchParams({ mission: id }),
    });
  await scene.init(
    {
      commands,
      debug: true,
      bus: new EventBus(),
      rng: new Rng('pion'),
      tuning: settings,
      loop: new GameLoop({ step() {}, render() {} }),
    },
    new Scene(),
  );
  const room = scene['room']!;
  const tick = (n: number, restart = false, pressed = restart) => {
    for (let i = 0; i < n; i++)
      scene.step(SIM_DT, {
        held: new Set(restart ? ['power2' as const] : []),
        pressed: new Set(i === 0 && pressed ? ['power2' as const] : []),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      });
  };
  return { scene, room, commands, tick };
}
it('prowadzi gracza istniejącą podłogą i zapisuje checkpoint po dojeździe', async () => {
  const { scene, room, commands, tick } = await play();
  try {
    commands.execute('god');
    commands.execute('lift speed 10');
    room.teleportPlayer({ x: -4, y: 0, z: 0 }, 0);
    tick(115);
    expect(room.objectiveModel()!.objectives['kod-1']).toBe('done');
    room.teleportPlayer(
      {
        x: 0,
        y: room.playerSnapshot().position.y - tuning.player.capsuleHeight / 2,
        z: 0,
      },
      0,
    );
    const enemy = room.spawnEncounterEnemy(
      'assaulter',
      { x: 2, y: room['cabins'].get('w1')!.state.y + 2.5, z: 1 },
      [{ stat: 'moveSpeed', type: 'mult', value: 0, source: 'test' }],
    )!;
    tick(100);
    expect(room['enemyPosition'](enemy)!.y).toBeCloseTo(
      room['cabins'].get('w1')!.state.y,
      0,
    );
    expect(scene['snapshot'].checkpointId).toBe('start');
    tick(320);
    expect(room.playerSnapshot().position.y).toBeCloseTo(
      40 + tuning.player.capsuleHeight / 2,
      0,
    );
    expect(scene['snapshot'].checkpointId).toBe('bulwar');
  } finally {
    scene.dispose();
  }
});

it('upadek kosztuje 25 HP, a śmierć przywraca początek rozpoczętej jazdy', async () => {
  const { room, scene, tick, commands } = await play();
  try {
    room.teleportPlayer({ x: -4, y: 0, z: 0 }, 0);
    tick(110);
    room['damage'].deal(room.playerId, {
      source: null,
      amount: 1,
      tags: ['#hazard'],
    });
    const before = room.exportState().hp;
    commands.execute('god');
    room.teleportPlayer({ x: 12, y: -10, z: 15 }, 0);
    tick(1);
    expect(room.exportState().hp).toBe(before);
    commands.execute('god');
    room.teleportPlayer({ x: 12, y: -10, z: 15 }, 0);
    tick(2);
    expect(room.exportState().hp).toBe(before - 25);
    expect(Math.abs(room.playerSnapshot().position.x)).toBeLessThan(5);
    room['damage'].health(room.playerId)!.set(25);
    room.teleportPlayer({ x: 12, y: -10, z: 15 }, 0);
    tick(1);
    expect(scene['state']).toBe('respawning');
    tick(Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2);
    expect(JSON.parse(String(commands.execute('lift state')))[0]).toMatchObject(
      { phase: 'waiting', y: 0, hp: 100 },
    );
    expect(room.objectiveModel()!.objectives['kod-1']).not.toBe('done');
  } finally {
    scene.dispose();
  }
});
it('haker z mijanki obiera konsolę za cel, a restart na pokładzie przywraca połowę HP', async () => {
  const { room, scene, commands, tick } = await play();
  try {
    commands.execute('god');
    commands.execute('mission stage 2');
    commands.execute('lift speed 8');
    room.teleportPlayer({ x: 31, y: 40, z: 0 }, 0);
    tick(245);
    const c = room['cabins'].get('w2')!;
    const ids = [...scene['active'].get('mijanka2p35')!.enemies];
    const hacker = ids.find((id) => room['entities'].kind(id) === 'hacker')!;
    expect(hacker).toBeDefined();
    const target = room['enemyTarget'](
      { id: hacker, position: room['enemyPosition'](hacker)! },
      null,
    )!;
    expect(target.position.y).toBeCloseTo(c.state.y + 1);
    expect(target.id).not.toBe(room.playerId);
    room['damage'].deal(target.id, {
      source: hacker,
      amount: 9999,
      tags: ['#hack'],
    });
    expect(c.lift!.phase).toBe('stalled');
    const stopped = c.state.y;
    tick(5);
    expect(c.state.y).toBe(stopped);
    room.teleportPlayer({ x: 38, y: stopped, z: -3 }, 0);
    const power = room['powers'].get(0);
    expect(power).toBeTruthy();
    room['powers'] = new PowerSlots([null, power]);
    const powers: string[] = [];
    room['ctx'].bus.on('power_used', (e) => powers.push(e.power));
    tick(119, true);
    expect(c.lift!.phase).toBe('stalled');
    tick(2, true, false);
    expect(powers).toEqual([]);
    expect(c.lift!.hp).toBe(50);
    expect(c.state.y).toBeGreaterThan(stopped);
    tick(1, true);
    expect(powers.length).toBe(1);
  } finally {
    scene.dispose();
  }
});
it('pobiera pozycję konsoli oraz oba zasięgi restartu z tuningu', async () => {
  const settings = structuredClone(tuning);
  Object.assign(settings.missions.pion, {
    consoleX: -2,
    consoleZ: 1,
    restartRadiusM: 1,
    restartHeightM: 0.5,
  });
  const { scene, commands, room, tick } = await play(settings);
  try {
    commands.execute('god');
    const lift = room['cabins'].get('w1')!.lift!;
    lift.start();
    lift.damage(999);
    for (const [x, y] of [
      [0, 0],
      [-2, 0.9],
    ] as const) {
      for (let i = 0; i < 121; i++) {
        room.teleportPlayer({ x, y, z: 1 }, 0);
        tick(1, true);
      }
      expect(lift.phase).toBe('stalled');
    }
    room.teleportPlayer({ x: -2, y: 0, z: 1 }, 0);
    tick(121, true);
    expect(lift.phase).toBe('rising');
  } finally {
    scene.dispose();
  }
});
it('strefa wiatru spycha skaczącego tylko na kratownicy', async () => {
  const { room, scene, commands, tick } = await play();
  try {
    commands.execute('mission stage 3');
    const drift = (x: number) => {
      room.teleportPlayer({ x, y: 82, z: 0 }, 0);
      tick(10);
      return room.playerSnapshot().position.z;
    };
    expect(Math.abs(drift(41 - 2))).toBeLessThan(0.002);
    expect(drift(54)).toBeGreaterThan(0.005);
  } finally {
    scene.dispose();
  }
});
it.each(['forward', 'dash', 'groundDash', 'ground', 'hitstop'] as const)(
  'mierzy boczny wiatr podczas %s',
  async (mode) => {
    const { room, scene, commands, tick } = await play();
    try {
      commands.execute('mission stage 3');
      const onGround = mode === 'ground' || mode === 'groundDash';
      room.teleportPlayer({ x: 54, y: onGround ? 80 : 82, z: 0 }, 90);
      if (onGround) tick(3);
      const input = {
        held: new Set(['moveForward' as const]),
        pressed: new Set(
          mode === 'dash' || mode === 'groundDash' ? ['dash' as const] : [],
        ),
        released: new Set<never>(),
        lookDelta: { x: 0, y: 0 },
      };
      const before = room.playerSnapshot().position.z;
      if (mode === 'hitstop') {
        room['ctx'].feel = { playerDt: () => 0, focusActive: false };
        for (let i = 0; i < 12; i++) room.step(SIM_DT, input);
        expect(room.playerSnapshot().position.z).toBeCloseTo(before, 6);
        room['ctx'].feel = undefined;
      }
      room.step(SIM_DT, input);
      const drift = room.playerSnapshot().position.z - before;
      if (mode === 'ground') {
        expect(drift).toBeGreaterThan(0.002);
        expect(drift).toBeLessThan(0.009);
      } else {
        expect(drift).toBeGreaterThan(0.07);
        expect(drift).toBeLessThan(0.12);
      }
      if (mode === 'dash')
        expect(room.playerSnapshot().dashS).toBeGreaterThan(0);
    } finally {
      scene.dispose();
    }
  },
);
it.each([
  [0, 0, false],
  [1, 0, true],
  [1, 182, false],
] as const)(
  'rozlicza upadek z pomostu przy odrzucie %s i wieku %s',
  async (knockback, delay, credit) => {
    const { room, scene, commands, tick } = await play();
    try {
      commands.execute('mission stage 3');
      commands.execute('god');
      const id = room.spawnEncounterEnemy('assaulter', { x: 17, y: 40, z: 0 }, [
        { stat: 'moveSpeed', type: 'mult', value: 0, source: 'test' },
      ])!;
      tick(2);
      expect(room['damage'].health(id)?.dead).toBe(false);
      const kills: (number | null)[] = [];
      room['ctx'].bus.on('enemy_killed', (e) => {
        if (e.id === id) kills.push(e.killer);
      });
      room['damage'].deal(id, {
        source: room.playerId,
        amount: 1,
        knockback,
        tags: ['#gun'],
      });
      tick(delay);
      room['manager'].forEach((e) => {
        if (e.id === id) e.current.position = { x: 18, y: 33, z: 10 };
      });
      tick(1);
      expect(kills).toEqual([credit ? room.playerId : null]);
    } finally {
      scene.dispose();
    }
  },
);
it('wyzwala mijankę przy dojeździe i rozstawia desant', async () => {
  const { room, scene, commands, tick } = await play();
  try {
    commands.execute('god');
    const spawn = vi.spyOn(room, 'spawnEncounterEnemy');
    const first = room['cabins'].get('w1')!;
    first.lift!.start();
    first.lift!.speedScale = 100000;
    tick(1);
    expect(scene['runtime'].active.has('mijanka1p30')).toBe(true);
    commands.execute('mission stage 3');
    room.teleportPlayer({ x: 71, y: 80, z: 3.8 }, 0);
    tick(3);
    expect(room.objectiveModel()!.objectives.kratownica).toBe('done');
    room.teleportPlayer({ x: 76, y: 80, z: 0 }, 0);
    tick(100);
    commands.execute('lift speed 100000');
    tick(140);
    expect(scene['runtime'].active.has('mijanka3p50')).toBe(true);
    const points = spawn.mock.calls
      .map((call) => call[1])
      .filter((p) => p.x > 75 && p.z === -3.5 && p.y! > 82);
    expect(points).toHaveLength(5);
    for (const [i, a] of points.entries())
      for (const b of points.slice(i + 1))
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(1.2);
  } finally {
    scene.dispose();
  }
});
it('pomija zamkniętą kabinę i interpoluje światło otwartej', async () => {
  const mixed = level.elevators!;
  mixed.push({
    id: 'zamknieta',
    x: -48,
    z: 0,
    width: 3,
    depth: 3,
    startStop: 0,
    stops: [
      { y: 0, doorSide: 'w' },
      { y: 40, doorSide: 'e' },
    ],
  });
  try {
    const { scene, room, commands, tick } = await play();
    try {
      expect(JSON.parse(String(commands.execute('lift state')))).toHaveLength(
        3,
      );
      const lights = () => {
        const result: PointLight[] = [];
        room['root'].traverseVisible((o) => {
          if (o instanceof PointLight) result.push(o);
        });
        return result;
      };
      const before = lights();
      const cabin = room['cabins'].get('w3')!;
      cabin.lift!.start();
      tick(60);
      commands.execute('lift snap');
      tick(3);
      room.render(0.25, SIM_DT);
      expect(lights()).toHaveLength(before.length);
      const glow = lights().find((l) => l.color.getHex() === 0xff00ae)!;
      expect(glow.parent!.position.y).toBeCloseTo(
        cabin.previousY + 0.25 * (cabin.state.y - cabin.previousY),
        6,
      );
    } finally {
      scene.dispose();
    }
  } finally {
    mixed.pop();
  }
});
it('czeka na koniec radia przed podsumowaniem', async () => {
  const { scene, commands, tick } = await play();
  try {
    commands.execute('mission stage 4');
    const radio = {
      step() {},
      setCombat() {},
      signal() {},
      dispose() {},
      snapshot: vi.fn().mockReturnValue({
        active: { speaker: 'nadia' },
        pending: { tactical: 0, story: 0 },
      }),
    };
    Object.assign(scene, { radio, finishPending: true });
    tick(1);
    expect(scene['state']).toBe('playing');
    radio.snapshot.mockReturnValue({
      active: null,
      pending: { tactical: 0, story: 0 },
    });
    tick(1);
    expect(scene['state']).toBe('settling');
    await Promise.resolve();
  } finally {
    scene.dispose();
  }
});
it('zaległa kolejka radia nie odsuwa podsumowania dłużej niż limit z tuningu', async () => {
  const { scene, commands, tick } = await play();
  try {
    commands.execute('mission stage 4');
    // Straż tarasu nie może zabić gracza w trakcie 12 s czekania (respawn kasuje zakończenie).
    commands.execute('god');
    const radio = {
      step() {},
      setCombat() {},
      signal() {},
      dispose() {},
      snapshot: () => ({
        active: { speaker: 'mira' },
        pending: { tactical: 0, story: 5 },
      }),
    };
    Object.assign(scene, { radio, finishPending: true });
    const steps = Math.ceil(tuning.missions.exitRadioMaxWaitS / SIM_DT);
    tick(steps - 5);
    expect(scene['state']).toBe('playing');
    tick(10);
    expect(scene['state']).toBe('settling');
    await Promise.resolve();
  } finally {
    scene.dispose();
  }
});
it('uruchamia zerwanie z dolnego przystanku przez debug', async () => {
  const { commands, tick, scene } = await play();
  try {
    expect(commands.execute('lift snap')).toBe('OK');
    tick(36);
    expect(JSON.parse(String(commands.execute('lift state')))[2]).toMatchObject(
      { y: 80, snapped: true },
    );
  } finally {
    scene.dispose();
  }
});
it.each([true, false])(
  'premia za wieże zależy od oczyszczenia przed przejściem (oczyszczono %s)',
  async (cleared) => {
    const { scene, room, commands, tick } = await play();
    try {
      commands.execute('mission stage 3');
      tick(25);
      expect(scene['runtime'].active.has('wieze')).toBe(true);
      if (cleared) {
        for (let i = 0; i < 3; i++) {
          tick(20);
          commands.execute('kill all');
        }
        tick(120);
      }
      room.teleportPlayer({ x: 71, y: 80, z: 0 }, 0);
      tick(2);
      expect(scene['runtime'].bonusStates.snajperzy).toBe(
        cleared ? 'done' : 'failed',
      );
    } finally {
      scene.dispose();
    }
  },
);
it('przyznaje premię za oba napędy dokładnie od 75 procent', async () => {
  const { room, scene, commands, tick } = await play();
  try {
    const run = (damage: number) => {
      commands.execute('mission stage 1');
      commands.execute('lift speed 100');
      for (const [x, y] of [
        [0, 0],
        [35, 40],
      ] as const) {
        room.teleportPlayer({ x: x - 4, y, z: 0 }, 0);
        tick(93);
        const cabin = [...room['cabins'].values()].find((c) => c.def.x === x)!;
        expect(cabin.lift!.phase).toBe('rising');
        cabin.lift!.damage(damage);
        room.teleportPlayer({ x, y: cabin.state.y, z: 0 }, 0);
        tick(50);
      }
      return scene['runtime'].bonusStates.konsola;
    };
    expect(run(25)).toBe('done');
    expect(run(26)).toBe('failed');
  } finally {
    scene.dispose();
  }
});

it.runIf(process.env.M19_RENDER_BENCH === '1')(
  'mierzy całą klatkę fx=lite przez RenderInfoProbe',
  async () => {
    const { chromium } = await import('playwright');
    const { createServer } = await import('vite');
    const { realpath } = await import('node:fs/promises');
    const entry = '/m19-render-probe.js';
    const server = await createServer({
      configFile: false,
      cacheDir: 'node_modules/.vite/m19-render-bench',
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
          name: 'm19-render-probe',
          resolveId(id) {
            if (id === entry) return '\0m19-render-probe.js';
          },
          load(id) {
            if (id === '\0m19-render-probe.js')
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
  const params=new URLSearchParams('mission=m19-pion&debug=1&fx=lite&seed=targ');
  configureFx(params);
  const renderer=new WebGLRenderer();
  const pipeline=createRenderPipeline(renderer);
  const probe=new RenderInfoProbe(renderer);
  applyQuality('low',{renderer,pipeline,width:1920,height:1080,devicePixelRatio:1});
  const camera=new PerspectiveCamera(tuning.camera.fov,16/9,0.1,200);
  const world=new Scene();
  const store=createMemorySaveStore();
  const meta=createStarterMetaState();
  meta.campaign.completed=['m18-strojenie'];
  await saveMetaManager(store,new MetaManager(meta));
  const scene=new MissionScene({store,navigate(){},params});
  const commands=new CommandRegistry();
  try {
    await scene.init({commands,bus:new EventBus(),debug:true,rng:new Rng('targ'),tuning,camera,
      loop:new GameLoop({step(){},render(){}})},world);
    commands.execute('god');
    const models=missionDefinitions.get('m19-pion').enemies.map(kind=>loadEnemyModel(enemyDefinitions.get(kind).model));
    if((await Promise.all(models)).some(model=>!model)) throw Error('Brak modelu przeciwnika');
    const input={held:new Set(),released:new Set(),pressed:new Set(),lookDelta:{x:0,y:0}};
    const calls=[];
    const tick=n=>{for(let i=0;i<n;i++)scene.step(SIM_DT,input)};
    for(const [index,[x,z,yaw,pitch]] of points.entries()){
      if(index===0 || index===3){
        commands.execute('mission stage '+(index===0?1:3));
        const n=index===0?1:3;
        if(n===3){commands.execute('tp 71 0 -90 0 80');tick(3);}
        commands.execute('tp '+(x-4)+' 0 -90 0 '+(n===1?0:80));
        tick(100);
        if(!JSON.parse(commands.execute('lift state')).some(c=>c.id==='w'+n && c.phase==='rising'))throw Error('Nie ruszyła winda '+n);
        commands.execute('lift speed 10');
        if(n===1)tick(180);
        else{
          tick(145);
          if(!JSON.parse(commands.execute('lift state'))[2].snapped)throw Error('Brak zerwania w połowie przejazdu');
          tick(75);
        }
      } else if(index===2 || index===4) commands.execute('mission stage '+(index===2?3:4));
      const cabins=JSON.parse(commands.execute('lift state'));
      const y=index<=1?cabins[0].y:index===3?cabins[2].y:index===2?80:130;
      const teleport='tp '+x+' '+z+' '+yaw+' '+pitch+' '+y;
      commands.execute(teleport);
      tick(index===2||index===4?90:1);scene.render(1,SIM_DT);await Promise.resolve();
      commands.execute(teleport);scene.render(1,SIM_DT);
      if(Math.hypot(camera.position.x-x,camera.position.z-z)>.5)throw Error('Pozycja kamery poza punktem pomiaru');
      probe.beginFrame();
      pipeline.render(world,camera,SIM_DT);
      probe.endFrame();
      let lights=0;world.traverseVisible(o=>{if(o.isLight)lights++});
      calls.push({calls:probe.snapshot.calls,lights});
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
        [0, 0, 10, -72],
        [0, 0, 45, 0],
        [55, 0, -85, 0],
        [80, 0, 10, -75],
        [93, 0, -75, 7],
        ...Array.from({ length: 8 }, (_, i) => [86.5, 0, i * 45, 0]),
      ];
      const calls: { calls: number; lights: number }[] = await page.evaluate(
        `import(${JSON.stringify(entry)}).then(module => module.measure(${JSON.stringify(points)}))`,
      );
      process.stdout.write(
        'M19 renderInfo.calls ' + JSON.stringify(calls) + '\n',
      );
      expect(calls).toHaveLength(points.length);
      for (const { calls: count, lights } of calls) {
        expect(lights).toBeLessThanOrEqual(50);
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
