import { expect, it, vi } from 'vitest';
import { Scene, Group, Color } from 'three';
import { readFileSync } from 'node:fs';
import { getMaterial } from '../../src/render/materials';
import { auditMap } from '../../src/world/mapAudit';
import { ChorusCoreView } from '../../src/render/chorusCoreView';
import { createRequire } from 'node:module';
import { MissionCoreHud, MissionRadio } from '../../src/ui/missionUi';
import { createPower } from '../../src/combat/powers/registry';
import { GrabPhysics } from '../../src/physics/grabPhysics';
import { queryHurtboxes } from '../../src/combat/damage/hurtbox';
import { PowerSlots } from '../../src/combat/powers/slots';
import { roomDefinitions } from '../../src/world/rooms';
import { HazardSystem, missionHazards } from '../../src/world/hazards';
import { HazardView } from '../../src/render/hazardView';
import { palette } from '../../src/render/palette';
import { type Action } from '../../src/core/input';
import { MissionScene } from '../../src/scenes/mission';
import { createMemorySaveStore, loadSettings } from '../../src/core/save';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { missionDefinitions } from '../../src/world/missions';
import { levelDefinitions } from '../../src/world/levels';

const id = 'm20-cisza',
  mission = missionDefinitions.get(id)!,
  level = levelDefinitions.get(id)!;
it('waliduje układ, barwy architektury, łuki, nagrody i kolejność faz', () => {
  expect(level.sections.map((s) => s.id)).toEqual([
    'sluza',
    'pierscien',
    'bufor',
    'korytarz',
    'wezel',
    'biuro',
  ]);
  expect(level.objectiveOrder).toEqual([
    'obrona',
    'nosnik',
    'transfer',
    'rdzen',
    'transmisja',
  ]);
  expect(auditMap(level).filter((f) => f.severity === 'error')).toEqual([]);
  expect([...new Set(level.blocks.map((b) => b.material))].sort()).toEqual([
    'concrete_raw_cast',
    'fus_control_tile',
    'glass_clear',
    'mall_acoustic_ceiling',
    'med_wall_panel',
    'metal',
    'off_carpet_tile',
    'off_wood_slat_wall',
    'quay_concrete',
    'rubber',
    'run31_floor',
    'run31_ivory',
    'run32_panel',
    'steel_grating',
  ]);
  const view = new ChorusCoreView(new Group(), level.chorusCore!.position);
  try {
    expect(view['arc'].color.getHexString()).toBe(palette.magenta.slice(1));
    for (const phase of [1, 2, 3, 4]) {
      view.update(phase, phase, 0.25, phase === 3 ? 2 : 8, true);
      expect(view['shield'].visible).toBe(phase < 3);
      expect(view['sparks'].visible).toBe(phase === 3);
      expect(view['head'].visible).toBe(phase < 4);
      for (const lamp of view['lights'])
        expect(lamp.color.getHexString()).toBe(
          phase === 2 ? palette.enemy.slice(1) : 'fff1d6',
        );
    }
  } finally {
    view.dispose();
  }
  expect(level.checkpoints).toHaveLength(5);
  expect(level.lights!.length + 2).toBeLessThanOrEqual(50);
  for (const p of [...level.lights!, ...level.displayPanels!])
    expect(['#fff1d6', '#3d70fa', '#6dff4a', palette.enemy]).toContain(p.color);
  expect(mission.rewards.firstClear).toEqual({ data: 200 });
  expect(mission.requires).toEqual(['m19-pion']);
  expect(mission.bonuses?.map((b) => b.reward.data)).toEqual([30, 40]);
  const fields = level.hazards!.filter((h) => h.kind === 'electric_field');
  expect(fields).toHaveLength(6);
  for (let frame = 0; frame < 360; frame++) {
    const active = fields.filter(
      (f) => (frame / 60 + f.cycle!.offsetS!) % 6 >= 4,
    );
    expect(active).toHaveLength(2);
  }
  for (const h of fields)
    expect(h).toMatchObject({
      warnS: 1,
      palette: 'orbis',
      cycle: { onS: 2, offS: 4 },
    });
});
it('zamyka suche biuro wokół krzesła, lampki i panoramicznej szyby', () => {
  const at = (x: number, y: number, z: number) =>
    level.blocks.find(
      (b) => b.position.x === x && b.position.y === y && b.position.z === z,
    );
  expect(at(18, 3.08, 0)).toMatchObject({
    ceiling: true,
    size: { x: 6.16, z: 5.16 },
  });
  for (const sign of [-1, 1]) {
    expect(at(18, 1.5, sign * 2.5)).toMatchObject({ size: { x: 6, y: 3 } });
    expect(at(15, 1.5, sign * 1.8)).toMatchObject({ size: { z: 1.4, y: 3 } });
  }
  expect(at(15, 2.65, 0)).toMatchObject({ size: { z: 2.2, y: 0.7 } });
  expect(at(21, 0.45, 0)).toMatchObject({ size: { z: 5, y: 0.9 } });
  expect(at(21, 2.85, 0)).toMatchObject({ size: { z: 5, y: 0.3 } });
  expect(at(21, 1.8, 0)).toMatchObject({
    size: { z: 5, y: 1.8 },
    material: 'glass_clear',
  });
  expect(level.rainShelters).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        position: { x: 18, y: 1.5, z: 0 },
        size: { x: 6.2, y: 3.2, z: 5.2 },
      }),
      expect.objectContaining({ size: { x: 30, y: 15, z: 30 } }),
    ]),
  );
  expect(level.lights!.filter((l) => l.position.x >= 15)).toEqual([
    expect.objectContaining({ color: '#fff1d6', intensity: 2.5, range: 3 }),
  ]);
  expect(level.displayPanels!.find((p) => p.beaconHz)).toMatchObject({
    color: palette.enemy,
    beaconHz: 0.5,
  });
  expect(level.objectiveNpcs![0]).toMatchObject({
    seated: { id: 'sarnecki', heightM: 0.48 },
    spawn: { x: 19.75, y: 0, z: 0 },
  });
  expect(level.blackoutAtStart).toBe(true);
});
it('sprawdza materiały brył i emisję anten oraz zgodność dialogów ze scenariuszem', () => {
  const allowed = (c: Color, label: string) => {
    const { h, s, l } = c.getHSL({ h: 0, s: 0, l: 0 });
    const hue = h * 360;
    expect(
      l < 0.01 ||
        s < 0.55 ||
        (hue >= 14 && hue <= 282 && !(hue > 169 && hue < 193)),
      label,
    ).toBe(true);
  };
  for (const b of new Set(level.blocks.map((b) => b.material!))) {
    const m = getMaterial(b);
    allowed(m.color, b);
    if ('emissive' in m) allowed(m.emissive, b);
  }
  for (const model of new Set(level.decor!.map((d) => d.model))) {
    const data = readFileSync('public/assets/models/city/' + model + '.glb');
    const glb = JSON.parse(
      data.toString('utf8', 20, 20 + data.readUInt32LE(12)),
    ) as {
      materials: {
        name: string;
        emissiveFactor?: [number, number, number];
        pbrMetallicRoughness?: {
          baseColorFactor?: [number, number, number, number];
        };
      }[];
    };
    for (const mat of glb.materials) {
      const [r, g, b] = mat.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1];
      allowed(new Color(r, g, b), model + '/' + mat.name);
      allowed(
        new Color(...(mat.emissiveFactor ?? ([0, 0, 0] as const))),
        model + '/' + mat.name,
      );
    }
  }
  const script = readFileSync('docs/fabula/misje/misja-20-cisza.md', 'utf8')
    .split('## Dialogi')[1]!
    .split('## Nagrody')[0]!;
  const spoken = [
    ...script.matchAll(/^\*\*(\p{L}+)(?: \([^\n]*?\))?:\*\* (.+)$/gmu),
  ].map(([, speaker, line]) => ({
    speaker: speaker!.toLowerCase(),
    text: line!.trim().replace(/^([*_])\(.*?\)\1 /, ''),
  }));
  expect([
    ...mission.briefing,
    ...mission.radio.flatMap((r) => r.lines),
    ...mission.debrief,
  ]).toEqual(spoken);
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
      rng: new Rng('cisza'),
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
  return { scene, room, commands, tick, store };
}

it('pauzuje transfer poza portem, wyłącza Chór i otwiera biuro po zniszczeniu jądra', async () => {
  const { scene, room, commands, tick } = await play();
  try {
    commands.execute('god');
    expect(commands.execute('mission stage 3')).toBe('OK');
    room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
    tick(95, true);
    const model = room.objectiveModel()!;
    expect(model.objectives.nosnik).toBe('done');
    room.teleportPlayer({ x: -5, y: 0, z: 0 }, 0);
    const before = model.progress.transfer;
    tick(15);
    expect(model.progress.transfer).toBe(before);
    let off = 0;
    room['ctx'].bus.on('chorus:off', () => off++);
    expect(commands.execute('transfer done')).toBe('OK');
    tick(2);
    expect(off).toBe(1);
    expect(model.objectives.rdzen).toBe('pending');
    expect(commands.execute('mission stage 5')).toBe('OK');
    expect(model.objectives.rdzen).toBe('done');
  } finally {
    scene.dispose();
  }
});
it('wycisza muzykę w biurze i oddaje sterowanie dyrektorowi po wyjściu', async () => {
  const { scene, room, commands, tick } = await play();
  const modes: string[] = [];
  commands.register('music', 'music', ([mode]) => {
    modes.push(mode!);
    return 'OK';
  });
  try {
    commands.execute('mission stage 5');
    tick(2);
    expect(scene.query('screen')).toBe('playing');
    expect(modes).toEqual(['off']);
    room.teleportPlayer({ x: 12, y: 0, z: 0 }, 0);
    tick(2);
    expect(modes).toEqual(['off', 'auto']);
  } finally {
    scene.dispose();
  }
});
it('pokazuje klawisz portu z przypisania, etykietę fazy i HP odsłoniętego rdzenia', () => {
  const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
    JSDOM: new () => { window: Window };
  };
  const win = new JSDOM().window;
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', win.document);
  const settings = loadSettings(),
    original = settings.bindings;
  try {
    settings.bindings = { ...original, power2: 'KeyG' };
    const hud = new MissionCoreHud(480);
    hud.update(2, 480, true, true, true);
    expect(hud.root.textContent).toBe('PORT ZRESETOWANY — przytrzymaj G');
    const bar = hud.root.querySelector('progress')!;
    expect(bar.hidden).toBe(true);
    hud.update(3, 245, false, false, true);
    expect(hud.root.textContent).toBe('Węzeł Chóru · Faza 3');
    expect(bar.hidden).toBe(false);
    expect(bar.value).toBe(245);
    expect(bar.max).toBe(480);
    expect(bar.getAttribute('aria-label')).toBe('Węzeł Chóru');
    hud.update(4, 0, false, false, true);
    expect(hud.root.hidden).toBe(true);
  } finally {
    settings.bindings = original;
    vi.unstubAllGlobals();
    win.close();
  }
});
it('kończy transmisję po ostatniej stronie prawdziwego radia, także przy zaległej kolejce ma limit', async () => {
  const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
    JSDOM: new () => { window: Window };
  };
  for (const backlog of [false, true]) {
    const { scene, room, commands, tick } = await play();
    const win = new JSDOM().window;
    commands.execute('mission stage 5');
    vi.stubGlobal('window', win);
    vi.stubGlobal('getComputedStyle', win.getComputedStyle.bind(win));
    vi.stubGlobal('document', win.document);
    const radio = new MissionRadio(mission);
    vi.stubGlobal('document', undefined);
    scene['radio'] = radio;
    try {
      if (backlog)
        for (let i = 0; i < 6; i++) radio.signal('objective:transmisja:done');
      room.teleportPlayer({ x: 17.5, y: 0, z: 0 }, 0);
      let sawLast = false,
        steps = 0;
      const limit = tuning.missions[level.exitRadioTiming!].exitRadioMaxWaitS;
      while (
        scene.query('screen') === 'playing' &&
        steps < Math.ceil(limit / SIM_DT) + 3
      ) {
        if (radio.snapshot().active?.text.includes('Wracamy na Kamienną.'))
          sawLast = true;
        tick(1);
        steps++;
      }
      if (backlog) {
        expect(steps * SIM_DT).toBeCloseTo(limit, 1);
        expect(radio.snapshot().active).toBeTruthy();
      } else {
        expect(sawLast).toBe(true);
        expect(radio.snapshot().active).toBeNull();
        expect(steps * SIM_DT).toBeLessThan(limit);
      }
      await vi.waitFor(() => expect(scene.query('screen')).toBe('summary'));
    } finally {
      scene.dispose();
      vi.unstubAllGlobals();
      win.close();
    }
  }
});
it('zapisuje finał dopiero po transmisji przy biurku', async () => {
  const { scene, room, commands, tick, store } = await play();
  try {
    commands.execute('mission stage 5');
    expect((await store.loadMeta())?.meta.campaign.completed).not.toContain(id);
    room.teleportPlayer({ x: 17.5, y: 0, z: 0 }, 0);
    tick(2);
    await vi.waitFor(() => expect(scene.query('screen')).toBe('summary'));
    expect((await store.loadMeta())?.meta.campaign.completed).toContain(id);
  } finally {
    scene.dispose();
  }
});
it('po śmierci w transferze wznawia przy porcie z dostępnym Rezonansem', async () => {
  const { scene, commands, room, tick } = await play();
  try {
    commands.execute('mission stage 3');
    room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
    tick(96, true);
    expect(room.objectiveModel()!.objectives.nosnik).toBe('done');
    // Stałe wieżyczki strzelają od razu, więc cios może trafić w nietykalność po ich trafieniu.
    for (let i = 0; i < 30 && scene['state'] !== 'respawning'; i++) {
      room['damage'].deal(room.playerId, {
        source: null,
        amount: 99999,
        tags: ['#hazard'],
      });
      tick(1);
    }
    expect(scene['state']).toBe('respawning');
    tick(Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 4);
    expect(scene.query('mission')).toMatchObject({
      checkpointId: 'port',
      objectives: { obrona: 'done', nosnik: 'pending', transfer: 'pending' },
    });
    const used: string[] = [];
    room['ctx'].bus.on('power_used', (e) => used.push(e.power));
    scene.step(SIM_DT, {
      held: new Set(['power']),
      pressed: new Set(['power']),
      released: new Set(),
      lookDelta: { x: 0, y: 0 },
    });
    expect(used).toHaveLength(1);
  } finally {
    scene.dispose();
  }
});
it('w pierwszym kroku zagłuszenia przerywa Focus i chwyt bez rzutu oraz kasuje bufor hitstopu', async () => {
  const { scene, room, tick } = await play();
  try {
    scene['runtime'].completed.add(level.objectiveAfter!.obrona!.id);
    const bus = room['ctx'].bus;
    const uses: string[] = [];
    bus.on('power_used', (e) => uses.push(e.power));
    const physics = new GrabPhysics(room['world'], room['entities'], () => []);
    const body = room['world'].createRigidBody(
      room['rapier'].RigidBodyDesc.dynamic().setTranslation(-77, 1.5, -1),
    );
    room['world'].createCollider(room['rapier'].ColliderDesc.ball(0.1), body);
    physics.registerObject(
      room['entities'].create('crate', 'neutral'),
      body,
      1,
    );
    const deps = {
      owner: room.playerId,
      bus,
      tuning,
      damage: room['damage'],
      energy: room['energy'],
      grab: physics,
      aim: () => ({
        origin: { x: -77, y: 1.5, z: 0 },
        dir: { x: 0, y: 0, z: -1 },
      }),
      targets: () => [],
      castWall: () => null,
    };
    const focus = createPower('focus', deps),
      grab = createPower('grab', deps);
    room['powers'] = new PowerSlots([focus, grab]);
    const press = {
      held: new Set<Action>(['power', 'power2']),
      pressed: new Set<Action>(['power', 'power2']),
      released: new Set<Action>(),
      lookDelta: { x: 0, y: 0 },
    };
    scene.step(SIM_DT, press);
    expect([focus.active, grab.active, body.isKinematic()]).toEqual([
      true,
      true,
      true,
    ]);
    expect(room.objectiveModel()!.done('obrona')).toBe(true);
    expect([focus.active, grab.active]).toEqual([false, false]);
    tick(1);
    expect([focus.active, grab.active, body.isDynamic()]).toEqual([
      false,
      false,
      true,
    ]);
    expect(Math.abs(body.linvel().z)).toBeLessThan(1);
    expect(uses).toEqual(['focus', 'grab']);
    // Osobna próba: pierwsze wciśnięcie mocy następuje dopiero podczas hitstopu.
    room.objectiveModel()!.objectives.obrona = 'pending';
    tick(1);
    scene.step(0, press);
    expect(room.objectiveModel()!.done('obrona')).toBe(true);
    tick(1);
    expect(uses).toEqual(['focus', 'grab']);
  } finally {
    scene.dispose();
  }
});
it('odczytuje promienie kolizji i wysokość konsoli z tuningu, a uczestników taktu z danych spotkania', async () => {
  const tuned = structuredClone(tuning);
  Object.assign(tuned.missions.cisza, {
    consoleHeightM: 1.7,
    coreRadiusM: 1.1,
    portRadiusM: 0.4,
  });
  const { scene, room } = await play(tuned);
  try {
    const state = scene.query('cisza') as CoreState;
    const found: number[] = [];
    room['world'].forEachCollider((c) => {
      const id = room['entities'].byCollider(c.handle);
      if (id === state.coreId || id === state.portId) {
        found.push(id);
        expect(c.radius()).toBeCloseTo(id === state.coreId ? 1.1 : 0.4);
        if (id === state.portId) expect(c.translation().y).toBeCloseTo(1.7);
      }
    });
    expect(found.sort()).toEqual([state.coreId, state.portId].sort());
    const chorusRoom = room as typeof room & {
      join(
        id: number,
        enemy: string,
        e: (typeof level.encounters)[number],
      ): void;
      canAttack(id: number, lead: number): boolean;
    };
    const e = { ...level.encounters[0]!, chorus: { members: ['drone'] } };
    chorusRoom.join(901, 'drone', e);
    chorusRoom.join(902, 'gunner', e);
    expect(
      chorusRoom.canAttack(901, tuning.missions.chorus.windowS + 0.01),
    ).toBe(false);
    expect(
      chorusRoom.canAttack(902, tuning.missions.chorus.windowS + 0.01),
    ).toBe(true);
  } finally {
    scene.dispose();
  }
});
it('stacja serwisowa przechwytuje drugi slot także w kroku leczenia', async () => {
  const { scene, room, tick } = await play();
  try {
    const power = room['powers'].get(0)!;
    room['powers'] = new PowerSlots([null, power]);
    const used = vi.fn();
    room['ctx'].bus.on('power_used', used);
    room.teleportPlayer(level.chorusCore!.service, 0);
    const hp = room['damage'].health(room.playerId)!;
    hp.set(hp.max - 1);
    tick(1, true);
    expect(hp.current).toBe(hp.max);
    expect(used).not.toHaveBeenCalled();
  } finally {
    scene.dispose();
  }
});
it('pomija trzy zniszczone wieżyczki i wyłącza ostatnią po 0,4 s', async () => {
  const { scene, room, tick, commands } = await play();
  try {
    commands.execute('god');
    commands.execute('mission stage 3');
    room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
    tick(180, true);
    const state = () => scene.query('cisza') as CoreState;
    expect(state().turrets).toHaveLength(4);
    const last = state().turrets[3]!;
    for (const id of state().turrets.slice(0, 3))
      room['damage'].deal(id, {
        source: room.playerId,
        amount: 10000,
        tags: ['#gun'],
      });
    commands.execute('transfer done');
    tick(23);
    expect(state().turrets).toEqual([last]);
    tick(1);
    expect(state().turrets).toEqual([]);
    expect(room['damage'].health(last)).toBeUndefined();
  } finally {
    scene.dispose();
  }
});
it('przyznaje bezResetu po śmierci mimo resetu w poprzedniej próbie', async () => {
  const { scene, room, tick, commands } = await play();
  try {
    commands.execute('mission stage 3');
    room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
    tick(180, true);
    const state = scene.query('cisza') as CoreState;
    room['damage'].deal(state.portId, {
      source: state.hackers[0]!,
      amount: 10000,
      tags: ['#gun'],
    });
    expect((scene.query('cisza') as CoreState).portHp).toBe(0);
    room['damage'].deal(room.playerId, {
      source: null,
      amount: 10000,
      tags: ['#hazard', '#status'],
    });
    expect(scene.query('screen')).toBe('respawning');
    tick(Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 4);
    room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
    expect(scene['runtime'].bonusStates.bezResetu).toBeUndefined();
    tick(100, true);
    expect(commands.execute('transfer done')).toBe('OK');
    expect(scene.query('mission')).toMatchObject({
      bonusStates: { bezResetu: 'done' },
    });
  } finally {
    scene.dispose();
  }
});
it('chroni rdzeń w pierwszej fazie', async () => {
  const { scene, room } = await play();
  try {
    const state = scene.query('cisza') as CoreState;
    expect(state.phase).toBe(1);
    room['damage'].deal(state.coreId, {
      source: room.playerId,
      amount: 10000,
      tags: ['#gun'],
    });
    expect((scene.query('cisza') as CoreState).hp).toBe(state.hp);
  } finally {
    scene.dispose();
  }
});
it('wyklucza siedzącego Sarneckiego z trafień wręcz, pociskiem i obszarowych', async () => {
  const { scene, room, tick } = await play();
  try {
    tick(1);
    const npc = level.objectiveNpcs![0]!;
    const center = { ...npc.spawn, y: 1 };
    const world = room['world'],
      rapier = room['rapier'],
      boxes = room['hurtboxes'];
    for (const radius of [0.5, 2.5])
      expect(
        queryHurtboxes(world, boxes, new rapier.Ball(radius), center, {
          x: 0,
          y: 0,
          z: 0,
          w: 1,
        }),
      ).toEqual([]);
    const hits: number[] = [];
    world.intersectionsWithRay(
      new rapier.Ray({ ...center, x: center.x - 2 }, { x: 1, y: 0, z: 0 }),
      3,
      true,
      (hit) => {
        if (boxes.get(hit.collider.handle)) hits.push(hit.collider.handle);
        return true;
      },
    );
    expect(hits).toEqual([]);
    expect(
      scene['objectiveNpcs'][0]!.root.getObjectByName('npc:sarnecki'),
    ).toBeTruthy();
  } finally {
    scene.dispose();
  }
});
it('odsłonięte jądro otrzymuje trafienia z wyposażonej mocy, ostrza i pistoletu', async () => {
  const { scene, room, commands, tick } = await play();
  const hp = () => (scene.query('cisza') as CoreState).hp;
  const press = (action: Action) =>
    scene.step(SIM_DT, {
      pressed: new Set([action]),
      held: new Set([action]),
      released: new Set(),
      lookDelta: { x: 0, y: 0 },
    });
  try {
    commands.execute('mission stage 4');
    commands.execute('god');
    room.teleportPlayer({ x: -1.6, y: 0, z: 0 }, -90);
    tick(3);
    let before = hp();
    press('power');
    tick(3);
    expect(hp(), 'Rezonans').toBeLessThan(before);
    room['heldItem'].reset('blade');
    before = hp();
    press('attack');
    tick(32);
    expect(hp(), 'ostrze').toBeLessThan(before);
    room['heldItem'].reset('gun');
    before = hp();
    press('attack');
    tick(20);
    expect(hp(), 'strzał').toBeLessThan(before);
  } finally {
    scene.dispose();
  }
});
type CoreState = {
  phase: number;
  shield: boolean;
  hp: number;
  coreId: number;
  portId: number;
  portHp: number;
  turrets: number[];
  hackers: number[];
  beat: boolean;
};
it('sprawdza dawne fazy i pigment pól runu i M17 oraz obrót wszystkich sześciu łuków w symulacji', async () => {
  const { scene, room } = await play();
  try {
    const old = [
      ...roomDefinitions.get('combatSubstation')!.hazards!,
      ...levelDefinitions.get('m17-przerwa-w-dostawie')!.hazards!,
    ].filter((h) => h.kind === 'electric_field');
    const fields = [
      ...old,
      ...level.hazards!.filter((h) => h.kind === 'electric_field'),
    ];
    expect(new Set(old.map((h) => h.id)).size).toBeGreaterThan(4);
    const system = new HazardSystem({
      ...room['hazards']['options'],
      hazards: missionHazards(fields, {
        floodActive: () => false,
        disabled: () => false,
        countdownRunning: () => true,
        warn() {},
        contact() {},
      }),
      targets: () => [],
    });
    const view = new HazardView(fields);
    try {
      // Próbki dawnych pól co 0,5 s. Kropka = wyłączone, w = ostrzeżenie, + = aktywne.
      const legacy: Record<string, string> = {
        'substation-west': '......w+++++',
        'substation-east': 'w+++++......',
        'substation-south-west': '....w++++...',
        'substation-south-east': '++++.......w',
        'huty-luk-0': '....w++....w',
        'huty-luk-1': '..w++....w++',
        'huty-luk-2': 'w++....w++..',
        'bulwar-luk-0': '....w++....w',
        'bulwar-luk-1': '..w++....w++',
        'bulwar-luk-2': 'w++....w++..',
        'tama-luk-0': '....w++....w',
        'tama-luk-1': '..w++....w++',
        'tama-luk-2': 'w++....w++..',
      };
      const arcPhases: Record<string, string> = {
        'luk-0': '...w++',
        'luk-1': '..w++.',
        'luk-2': '.w++..',
        'luk-3': 'w++...',
        'luk-4': '++...w',
        'luk-5': '+...w+',
      };
      for (let frame = 0; frame < 192; frame++) {
        const states = system.state();
        view.update(states, 1);
        expect(
          states.filter((s) => s.id.startsWith('luk-') && s.phase === 'on'),
        ).toHaveLength(2);
        for (const f of fields) {
          if (f.palette || frame % 16 === 0) {
            const sample = f.palette
              ? arcPhases[f.id]![Math.floor(frame / 32)]
              : legacy[f.id]![frame / 16];
            expect(
              states.find((s) => s.id === f.id)!.phase,
              f.id + ' ' + frame,
            ).toBe(sample === '+' ? 'on' : sample === 'w' ? 'warn' : 'off');
          }
          const uniforms = view['views'].get(f.id)!.field!.uniforms;
          expect(uniforms.uAmber!.value.getHexString()).toBe(
            f.palette === 'orbis' ? palette.enemy.slice(1) : 'ffb84d',
          );
          if (!f.palette)
            expect(uniforms.uWhite!.value.getHexString()).toBe('fff1d6');
        }
        system.step(1 / 32);
      }
    } finally {
      view.dispose();
      system.dispose();
    }
  } finally {
    scene.dispose();
  }
});
it.each([true, false])(
  'rozlicza wieżyczki i sprawność portu na granicy transferu (%s)',
  async (clean) => {
    const { scene, room, commands, tick } = await play();
    const core = () => scene.query('cisza') as CoreState;
    try {
      commands.execute('god');
      commands.execute('mission stage 3');
      room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
      tick(80);
      const damage = (id: number, source: number, n: number) =>
        room['damage'].deal(id, { source, amount: n, tags: ['#gun'] });
      const hp = core().hp;
      damage(core().coreId, room.playerId, 300);
      expect(core().hp).toBe(hp);
      expect(core().turrets).toHaveLength(4);
      if (clean) {
        for (const id of core().turrets) damage(id, room.playerId, 10000);
        tick(5);
      }
      tick(100, true);
      tick(80);
      expect(room.objectiveModel()!.objectives.nosnik).toBe('done');
      if (!clean) {
        const hacker = core().hackers[0]!;
        expect(hacker).toBeDefined();
        // Haker przy samym gnieździe wstrzymuje transfer jeszcze przy dodatnim HP.
        const pauseBefore = room.objectiveModel()!.progress.transfer;
        room['manager'].forEach((e) => {
          if (e.id === hacker) e.current.position = { x: 0, y: 1, z: 1 };
        });
        tick(1);
        expect(room.objectiveModel()!.progress.transfer).toBe(pauseBefore);
        damage(core().portId, hacker, 10000);
        expect(core().portHp).toBe(0);
        const progress = room.objectiveModel()!.progress.transfer;
        tick(8);
        expect(room.objectiveModel()!.progress.transfer).toBe(progress);
        tick(89, true);
        expect(core().portHp).toBe(0);
        tick(2, true);
        expect(core().portHp).toBeGreaterThan(0);
      }
      commands.execute('transfer done');
      tick(1);
      expect(core()).toMatchObject({ phase: 3, shield: false, beat: false });
      expect(scene.query('mission')).toMatchObject({
        bonusStates: {
          bezResetu: clean ? 'done' : 'failed',
          wiezyczki: clean ? 'done' : 'failed',
        },
      });
      if (!clean) {
        tick(22);
        expect(core().turrets).toHaveLength(4);
        tick(1);
        expect(core().turrets).toHaveLength(3);
        tick(72);
        expect(core().turrets).toHaveLength(0);
      }
      damage(core().coreId, room.playerId, 10000);
      tick(1);
      expect(scene.query('mission')).toMatchObject({
        openGates: ['grodz'],
        checkpointId: 'biuro',
      });
      expect(core().phase).toBe(4);
    } finally {
      scene.dispose();
    }
  },
);
it('filtruje obie moce w trakcie podłączenia i transferu, przywraca po transferze i blokuje broń przy biurku', async () => {
  const { scene, room, commands, tick } = await play();
  const events: string[] = [];
  const press = (...actions: Action[]) =>
    scene.step(SIM_DT, {
      held: new Set(actions),
      pressed: new Set(actions),
      released: new Set(),
      lookDelta: { x: 0, y: 0 },
    });
  try {
    commands.execute('god');
    commands.execute('mission stage 3');
    room.teleportPlayer({ x: 0, y: 0, z: 0 }, 0);
    const power = room['powers'].get(0)!;
    room['ctx'].bus.on('power_used', () => events.push('power'));
    room['ctx'].bus.on('melee_swing', () => events.push('attack'));
    room['ctx'].bus.on('weapon_fired', () => events.push('shot'));
    for (const slot of [0, 1]) {
      room['powers'] = new PowerSlots(
        slot === 0 ? [power, null] : [null, power],
      );
      press(slot === 0 ? 'power' : 'power2');
      expect(events).toEqual([]);
    }
    tick(95, true);
    press('power2');
    expect(events).toEqual([]);
    commands.execute('transfer done');
    press('power2');
    expect(events).toEqual(['power']);
    commands.execute('mission stage 5');
    room.teleportPlayer({ x: 16, y: 0, z: 0 }, 0);
    for (const held of ['blade', 'gun'] as const) {
      room['heldItem'].reset(held);
      press('attack', 'power', 'power2', 'bladeThrow');
      tick(10);
    }
    expect(events).toEqual(['power']);
  } finally {
    scene.dispose();
  }
});

it.runIf(process.env.M20_RENDER_BENCH === '1')(
  'mierzy całą klatkę fx=lite przez RenderInfoProbe',
  async () => {
    const { chromium } = await import('playwright');
    const { createServer } = await import('vite');
    const { realpath } = await import('node:fs/promises');
    const entry = '/m20-render-probe.js';
    const server = await createServer({
      configFile: false,
      cacheDir: 'node_modules/.vite/m20-render-bench',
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
          name: 'm20-render-probe',
          resolveId(id) {
            if (id === entry) return '\0m20-render-probe.js';
          },
          load(id) {
            if (id === '\0m20-render-probe.js')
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
  const params=new URLSearchParams('mission=m20-cisza&debug=1&fx=lite&seed=targ');
  configureFx(params);
  const renderer=new WebGLRenderer();
  const pipeline=createRenderPipeline(renderer);
  const probe=new RenderInfoProbe(renderer);
  applyQuality('low',{renderer,pipeline,width:1920,height:1080,devicePixelRatio:1});
  const camera=new PerspectiveCamera(tuning.camera.fov,16/9,0.1,200);
  const world=new Scene();
  const store=createMemorySaveStore();
  const meta=createStarterMetaState();
  meta.campaign.completed=['m19-pion'];
  await saveMetaManager(store,new MetaManager(meta));
  const scene=new MissionScene({store,navigate(){},params});
  const commands=new CommandRegistry();
  try {
    await scene.init({commands,bus:new EventBus(),debug:true,rng:new Rng('targ'),tuning,camera,
      loop:new GameLoop({step(){},render(){}})},world);
    commands.execute('god');
    const models=missionDefinitions.get('m20-cisza').enemies.map(kind=>loadEnemyModel(enemyDefinitions.get(kind).model));
    if((await Promise.all(models)).some(model=>!model)) throw Error('Brak modelu przeciwnika');
    const input={held:new Set(),released:new Set(),pressed:new Set(),lookDelta:{x:0,y:0}};
    const calls=[];
    const tick=n=>{for(let i=0;i<n;i++)scene.step(SIM_DT,input)};
    for(const [index,[x,z,yaw,pitch]] of points.entries()){
      commands.execute('mission stage '+[2,3,5][index]);
      if(index===1){
        commands.execute('tp 0 0 -90 0 0');
        commands.execute('objective done nosnik');
        const full=()=>{const s=scene.query('cisza');return s.phase===2 && s.turrets.length===4 && s.hackers.length>=2 && scene.query('enemies')>=9;};
        for(let frame=0;frame<240 && !full();frame++)tick(1);
        if(!full())throw Error('Niepełna obsada transferu '+JSON.stringify([scene.query('cisza'),scene.query('enemies')]));
        if(!scene.query('mission').activeEncounters.includes('port'))throw Error('Brak natarcia na konsolę');
      }
      const y=index===1?5:0;
      const teleport='tp '+x+' '+z+' '+yaw+' '+pitch+' '+y;
      commands.execute(teleport);
      tick(1);scene.render(1,SIM_DT);await Promise.resolve();
      commands.execute(teleport);scene.render(1,SIM_DT);
      if(Math.hypot(camera.position.x-x,camera.position.z-z)>.5)throw Error('Pozycja kamery poza punktem pomiaru');
      probe.beginFrame();
      pipeline.render(world,camera,SIM_DT);
      probe.endFrame();
      let lights=0;world.traverseVisible(o=>{if(o.isLight)lights++});
      calls.push({calls:probe.snapshot.calls,lights,enemies:scene.query("enemies")});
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
        [-14, 0, -90, 10],
        [0, 13, 0, -12],
        [16.5, 0, -90, 0],
      ];
      const calls: { calls: number; lights: number }[] = await page.evaluate(
        `import(${JSON.stringify(entry)}).then(module => module.measure(${JSON.stringify(points)}))`,
      );
      process.stdout.write(
        'M20 renderInfo.calls ' + JSON.stringify(calls) + '\n',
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
