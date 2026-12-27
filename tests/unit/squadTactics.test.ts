import { afterEach, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { CampMemory } from '../../src/enemies/tactics/camp';
import type { Enemy } from '../../src/enemies/types';
import { difficulties } from '../../src/world/difficulty';
import { difficultyArena } from './difficultyHarness';
import { ArenaNavigation } from '../../src/world/arenaNavigation';

const arenas: Awaited<ReturnType<typeof difficultyArena>>[] = [];
afterEach(() => {
  for (const a of arenas.splice(0)) a.dispose();
});
async function setup(allowed = true, easy = false, seed = 'squad') {
  const vision = { visible: true, allowed };
  const level = easy ? 'easy' : 'normal';
  const a = await difficultyArena(
    level,
    seed,
    false,
    { ...difficulties[level], roleFlankChance: 1, coverUse: 0 },
    { los: () => vision.visible, attackGate: () => vision.allowed },
  );
  arenas.push(a);
  const spawn = (kind: string, x = 0, z = 10) => a.spawn(kind, { x, y: 0, z });
  const kill = (e: Enemy, amount = 10000) =>
    a.damage.deal(e.id, { source: a.player, tags: ['#debug'], amount });
  return { ...a, spawn, kill, vision, camp: a.manager.director!.squad!.camp };
}

it.each(['assaulter', 'gunner'])(
  '%s dostaje węzeł nawigacji mimo braku partnera w zapowiedzi',
  async (kind) => {
    const a = await setup(false);
    a.spawn('gunner');
    a.spawn(kind, 2);
    a.spawn(kind, -2);
    const nav = Object.create(ArenaNavigation.prototype) as ArenaNavigation;
    const via = { x: 1, y: 0, z: 13 };
    let routed = false;
    nav.nextBatch = (agents) => {
      for (const e of a.enemies) {
        if (e.current.role !== 'flank') continue;
        expect(e.moveGoal).toBe(e.orders!.goal);
        expect(agents).toContain(e);
        e.moveGoal = via;
        e.moveGoalFinal = false;
        routed = true;
      }
      return new Uint32Array(agents.length + 1);
    };
    a.manager.step(SIM_DT, nav);
    expect(routed).toBe(true);
    const f = a.enemies.find((e) => e.current.role === 'flank')!;
    expect(f.current.position.z).toBeGreaterThan(10);
    expect(f.moveGoal).toBeUndefined();
    expect(a.manager.director!.snapshot().tokens.melee).not.toContain(f.id);
  },
);

it('rozrzut zaporowy mnoży ten sam kąt wylosowany z seeda przez 1,4', async () => {
  async function angle(group: boolean) {
    const a = await setup();
    const e = a.spawn('gunner');
    e.current.yaw = Math.PI;
    if (group) {
      a.spawn('assaulter', -8);
      a.spawn('assaulter', 8);
    }
    let delta = NaN;
    a.bus.on('projectile_spawned', (event) => {
      if (event.owner === e.id)
        a.projectiles.forEachActive((id, p, d) => {
          if (id === event.id)
            delta = Math.atan2(d.x, d.z) - Math.atan2(-p.x, -p.z);
        });
    });
    a.step(36);
    return Math.atan2(Math.sin(delta), Math.cos(delta));
  }
  const regular = await angle(false);
  expect(Math.abs(regular)).toBeGreaterThan(0);
  expect(await angle(true)).toBeCloseTo(regular * 1.4, 6);
});

it('pamięta wyłącznie wzrok w obrębie 3 m, wypiera 6 s i odpoczywa co najmniej 10 s', () => {
  const memory = new CampMemory(tuning.enemies.tactics, 9);
  const p = { id: 1, position: { x: 0, y: 0, z: 0 } };
  expect(memory.step(15, p, false, true)).toBe(false);
  p.position.x = 4;
  memory.step(1, p, true, true);
  p.position.x = 7;
  expect(memory.step(8, p, false, true)).toBe(false);
  expect(memory.step(SIM_DT, p, false, true)).toBe(true);
  expect(memory.last.position.x).toBe(4);
  expect(memory.leftS).toBe(6);
  memory.step(6, p, true, true);
  expect(memory.leftS).toBe(0);
  expect(memory.step(9.99, p, true, true)).toBe(false);
  expect(memory.step(0.01, p, false, true)).toBe(true);
  memory.step(6, p, false, true);
  expect(memory.step(14, p, false, true)).toBe(false);
});

it.each([3, 6])(
  'przydział, kąt, zmiana flanki, ogłuszenie i utrata kontaktu (%i)',
  async (n) => {
    const a = await setup(false);
    const leader = a.spawn('gunner');
    a.spawn('gunner', 2);
    a.step();
    expect(leader.current.role).toBeUndefined();
    for (let i = 2; i < n; i++) a.spawn('gunner', i * 2);
    a.step();
    const flank = () => a.enemies.filter((e) => e.current.role === 'flank');
    expect(a.enemies.filter((e) => e.current.role === 'suppress')).toEqual([
      leader,
    ]);
    const first = flank();
    expect(first).toHaveLength(n === 6 ? 2 : 1);
    // Droga prowadzi po łuku: cel wyprzedza flankującego najwyżej o `flankLeadDeg`.
    for (const e of first) {
      const goal = e.orders!.goal;
      const { x, z } = e.current.position;
      const lead = Math.atan2(goal.x * z - goal.z * x, goal.x * x + goal.z * z);
      expect((Math.abs(lead) * 180) / Math.PI).toBeLessThanOrEqual(
        tuning.enemies.tactics.flankLeadDeg + 1,
      );
      expect(Math.hypot(goal.x, goal.z)).toBeCloseTo(
        e.definition.preferredRange!,
      );
    }
    // Końcowy punkt leży dokładnie 90° od linii gracz–prowadzący.
    const offset = first.map(() => Infinity);
    for (let i = 0; i < 350; i++) {
      const { x, z } = leader.current.position;
      a.step();
      first.forEach((e, j) => {
        const goal = e.orders!.goal;
        offset[j] = Math.min(offset[j]!, Math.abs(goal.x * x + goal.z * z));
      });
    }
    for (const value of offset) expect(value).toBeCloseTo(0);
    expect(flank().map((e) => e.id)).toEqual(first.map((e) => e.id));
    // Oddzielamy wygaśnięcie roli od nowego rozdania wywołanego kampieniem.
    a.position.x = 4;
    a.step(190);
    for (const e of flank()) expect(first.includes(e)).toBe(false);
    const next = flank()[0]!;
    a.bus.emit('enemy_stunned', { id: next.id, durationS: 1 });
    expect(next.current.role).toBeUndefined();
    a.kill(leader);
    expect(leader.current.role).toBeUndefined();
    a.vision.visible = false;
    a.step(10);
    expect(a.enemies.some((e) => !!e.current.role)).toBe(false);
  },
);

it('flankujący z drugiej strony okrąża gracza, zamiast przechodzić mu przed twarzą', async () => {
  const a = await setup(false);
  const leader = a.spawn('gunner');
  const others = [a.spawn('gunner', 9, -3), a.spawn('gunner', -9, -3)];
  let closest = Infinity,
    walked = 0;
  for (let i = 0; i < 40 * 60; i++) {
    a.step();
    for (const e of others) {
      const { x, z } = e.current.position;
      if (e.current.role === 'flank') {
        walked++;
        closest = Math.min(closest, Math.hypot(x, z));
      }
    }
  }
  expect(leader.current.role).toBeDefined();
  expect(walked).toBeGreaterThan(300);
  expect(closest).toBeGreaterThan(5);
}, 30000);

it('strzelec w obejściu przystaje na serię, gdy widzi gracza, i idzie dalej', async () => {
  const a = await setup();
  a.spawn('gunner');
  const others = [a.spawn('gunner', 9, -3), a.spawn('gunner', -9, -3)];
  const { flankMarchS } = tuning.enemies.tactics;
  let bursts = 0,
    moved = 0,
    routeS = 0;
  const before = new Map<Enemy, string>();
  for (let i = 0; i < 20 * 60; i++) {
    a.step();
    for (const e of others) {
      const s = e.current;
      if (s.role === 'flank' && e.orders!.travelS > 0) {
        routeS += SIM_DT;
        if (s.state === 'burst' && before.get(e) !== 'burst') bursts++;
        if (s.state === 'reposition' && s.speed > 1) moved += SIM_DT;
      }
      before.set(e, s.state);
    }
  }
  expect(routeS).toBeGreaterThan(5);
  expect(bursts).toBeGreaterThanOrEqual(2);
  expect(moved).toBeGreaterThan(bursts * flankMarchS * 0.8);
  a.vision.allowed = false;
  const [e] = others;
  const from = { ...e!.current.position };
  a.step(4 * 60);
  expect(
    Math.hypot(e!.current.position.x - from.x, e!.current.position.z - from.z),
  ).toBeGreaterThan(0.5);
}, 30000);

it('ten sam seed odtwarza przydziały i przebieg manewru', async () => {
  async function trace() {
    const a = await setup();
    a.spawn('gunner');
    a.spawn('assaulter', 2);
    a.spawn('assaulter', -2);
    a.step(70);
    return a.enemies.map((e) => [
      e.current.role,
      e.current.position,
      e.orders?.travelS,
    ]);
  }
  expect(await trace()).toEqual(await trace());
});

it('ogień zaporowy utrzymuje linię, skraca przerwę i nie pomija bramki ani zapowiedzi', async () => {
  const a = await setup(false);
  const e = a.spawn('gunner');
  a.face(Math.PI);
  a.spawn('assaulter', -8);
  a.spawn('assaulter', 8);
  const aims: number[] = [];
  let tick = 0;
  a.bus.on('enemy_telegraph', (event) => {
    if (event.id === e.id) {
      expect(event.durationS).toBeCloseTo(e.definition.aimTelegraphS!);
      aims.push(tick);
    }
  });
  a.step(60);
  expect(aims).toEqual([]);
  expect(e.current.position.x).toBeCloseTo(0);
  expect(e.current.position.z).toBeCloseTo(10);
  a.vision.allowed = true;
  for (; tick < 200; tick++) a.step();
  expect(aims).toHaveLength(2);
  const expected =
    e.definition.aimTelegraphS! +
    2 * e.definition.burstIntervalS! +
    0.75 * e.definition.cooldownS;
  expect(Math.abs((aims[1]! - aims[0]!) * SIM_DT - expected)).toBeLessThan(
    4 * SIM_DT,
  );
});

it('zaporowy podchodzi między seriami na skuteczny dystans i tam trzyma linię', async () => {
  const a = await setup();
  const e = a.spawn('gunner', 0, 15);
  a.spawn('assaulter', -8);
  a.spawn('assaulter', 8);
  const { preferredRange, rangeTolerance } = e.definition;
  const near = preferredRange! + rangeTolerance!;
  a.step(6 * 60);
  expect(e.current.role).toBe('suppress');
  const { x, z } = e.current.position;
  expect(Math.hypot(x, z)).toBeLessThan(near + 0.1);
  expect(Math.hypot(x, z)).toBeGreaterThan(near - 1);
});

it('łatwy rozdziela taktyki i chroni pierwsze dwie fale', async () => {
  const a = await setup(false, true);
  a.spawn('gunner');
  a.spawn('assaulter', 2);
  a.spawn('assaulter', -2);
  for (const wave of [1, 2]) {
    a.bus.emit('wave_started', { wave, count: 3 });
    a.step(850);
    expect(a.camp.leftS).toBe(0);
    expect(
      a.enemies.filter((e) => e.current.role && e.current.role !== 'hold'),
    ).toHaveLength(1);
  }
  a.bus.emit('wave_started', { wave: 3, count: 3 });
  a.step();
  expect(a.camp.leftS).toBe(6);
});

it('bez artylerii wypiera z obu stron, bez zastępczego rzutu', async () => {
  const a = await setup(false);
  const l = a.spawn('assaulter', -3);
  const r = a.spawn('assaulter', 3);
  a.step(541);
  expect(a.camp.leftS).toBeGreaterThan(0);
  expect(l.orders!.side * r.orders!.side).toBe(-1);
  expect(a.camp.used).toBe(false);
  expect(a.manager.ordnance.items).toHaveLength(0);
});

it.each(['mortarman', 'grenadier'])(
  '%s dzieli jeden rzut na zapamiętany punkt mimo braku widoczności',
  async (kind) => {
    const a = await setup(false);
    a.spawn(kind, 0, 17);
    a.spawn(kind, 3, 17);
    a.step(510);
    a.vision.visible = false;
    a.step(12);
    a.position.x = 2.8;
    a.step(20);
    expect(a.camp.used).toBe(false);
    a.vision.allowed = true;
    const markers: number[] = [];
    a.bus.on('enemy_telegraph', (event) => {
      if (event.kind === 'grenade' || event.kind === 'mortar')
        markers.push(event.durationS);
    });
    a.step(20);
    expect(a.manager.ordnance.items).toHaveLength(0);
    a.step(40);
    expect(a.manager.ordnance.items).toHaveLength(1);
    expect(Math.abs(a.manager.ordnance.items[0]!.to.x)).toBeLessThanOrEqual(
      kind === 'grenadier' ? 1.2 : 0.001,
    );
    a.step(270);
    expect(markers).toHaveLength(1);
    expect(markers[0]).toBeGreaterThanOrEqual(kind === 'grenadier' ? 1.4 : 1.6);
  },
);

it.each(['warden', 'executor'])(
  'utrata dowódcy %s wstrzymuje token, potem walka wraca',
  async (kind) => {
    const a = await setup();
    const e = a.spawn('assaulter', 0, 1.7);
    const g = a.spawn('gunner', 6);
    a.kill(a.spawn(kind, 3));
    a.step(40);
    expect(e.current.shaken).toBe(true);
    expect(a.manager.director!.snapshot().tokens.melee).not.toContain(e.id);
    a.step(15);
    expect(e.current.shaken).toBe(false);
    expect(g.current.shaken).toBe(true);
    a.step(100);
    expect(g.current.shaken).toBe(false);
  },
);

it.each([true, false])(
  'połowa grupy w oknie ośmiu sekund (%s)',
  async (recent) => {
    const a = await setup(false);
    const g = a.spawn('gunner');
    const first = a.spawn('assaulter', 2);
    const second = a.spawn('assaulter', 4);
    a.spawn('assaulter', 6);
    a.kill(first);
    a.step(recent ? 20 : 500);
    expect(g.current.shaken).toBe(false);
    a.kill(second);
    a.step();
    expect(g.current.shaken).toBe(recent);
  },
);

it('strzelec nie cofa się drugi raz, zanim nie minie odpoczynek od odwrotu', async () => {
  const { regroupS, regroupRestS } = tuning.enemies.tactics;
  const a = await setup(false);
  const g = a.spawn('gunner');
  const leaders = [2, 4, 6].map((x) => a.spawn('warden', x));
  a.kill(leaders[0]!);
  a.step();
  expect(g.current.shaken).toBe(true);
  a.step(Math.ceil((regroupS + 0.5) * 60));
  expect(g.current.shaken).toBe(false);
  a.kill(leaders[1]!);
  a.step();
  expect(g.current.shaken).toBe(false);
  a.step(Math.ceil(regroupRestS * 60));
  a.kill(leaders[2]!);
  a.step();
  expect(g.current.shaken).toBe(true);
});

it('agresja tylko w promieniu 10 m, na 4 s, bez kumulacji i skrócenia zapowiedzi, maszyna obojętna', async () => {
  const a = await setup(false);
  const near = a.spawn('shotgunner', 1);
  const far = a.spawn('shotgunner', 12);
  const drone = a.spawn('drone', 2);
  const aim = near.definition.aimTelegraphS;
  a.kill(a.spawn('warden'));
  a.kill(a.spawn('gunner', -1));
  a.step();
  expect(near.stats!.get('moveSpeed')).toBeCloseTo(
    near.definition.moveSpeed * 1.15,
  );
  expect(near.definition.aimTelegraphS).toBe(aim);
  expect(far.stats!.get('moveSpeed')).toBe(far.definition.moveSpeed);
  expect(drone.definition.temperament).toBe('machine');
  expect(drone.orders!.moraleS).toBe(0);
  expect(drone.current.shaken).toBe(false);
  a.step(240);
  expect(near.stats!.get('moveSpeed')).toBe(near.definition.moveSpeed);
});

it('jednorazowy odwrót poniżej 30% do żywego Sanitariusza', async () => {
  const a = await setup();
  const e = a.spawn('pistolero');
  const healer = a.spawn('helixMedic', 6);
  a.kill(e, 21);
  a.step();
  expect(e.current.shaken).toBe(false);
  a.kill(e, 1);
  a.step();
  expect(e.current.shaken).toBe(true);
  expect(e.orders!.retreat).toEqual(healer.previous.position);
  a.step(100);
  expect(e.current.position.x).toBeGreaterThan(1);
  a.step(150);
  expect(e.current.shaken).toBe(false);
  expect(e.orders!.fled).toBe(true);
});

it('śmierć jednego z kilku Strażników Helixu nie płoszy oddziału, śmierć ostatniego tak', async () => {
  const a = await setup(false);
  const g = a.spawn('gunner');
  for (const x of [-4, 4, 6, 8]) a.spawn('gunner', x);
  const guards = [a.spawn('helixGuard', 2), a.spawn('helixGuard', -2)];
  a.kill(guards[0]!);
  a.step();
  expect(g.current.shaken).toBe(false);
  a.kill(guards[1]!);
  a.step();
  expect(g.current.shaken).toBe(true);
});

it('trasa do gracza nie przerywa zapowiedzi strzelca, który ma linię strzału', async () => {
  const a = await setup();
  const g = a.spawn('gunner', 0, 14.2);
  // Gracz bliżej niż ulubiony dystans: strzelec celuje dopiero po chwili, a trasa ma jeszcze węzeł.
  let aims = 0,
    broken = 0;
  let before = g.current.state;
  for (let i = 0; i < 900; i++) {
    g.routeToPlayer = true;
    g.moveGoal = { x: 6, y: 0, z: 18 };
    g.moveGoalFinal = false;
    a.position.x = g.current.position.x;
    a.position.z = g.current.position.z + 4;
    a.step();
    if (g.current.state === 'aim' && before !== 'aim') aims++;
    if (before === 'aim' && g.current.state === 'reposition') broken++;
    before = g.current.state;
  }
  expect(aims).toBeGreaterThan(0);
  expect(broken).toBe(0);
});
