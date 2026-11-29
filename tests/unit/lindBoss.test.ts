import { expect, it, vi } from 'vitest';
import { Scene } from 'three';
import { BossTest } from '../../src/scenes/bossTest';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { EntityRegistry } from '../../src/core/entities';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { Boss } from '../../src/enemies/boss';
import { enemySchema } from '../../src/enemies/enemySchema';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import type { DamageInfo } from '../../src/combat/damage';
import raw from '../../src/data/enemies/lind.json';

const data = enemySchema.parse(raw);
function setup(seed = 'lind') {
  const bus = new EventBus(),
    entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities),
    player = entities.create('player', 'player');
  const health = new Health(() => 1000);
  damage.register(player, health, { invulnMs: () => 250 });
  const point = { x: 0, y: 1, z: 4 };
  const shot = vi.fn(() => 42);
  const boss = new Boss(
    { bus, rng: new Rng(seed), tuning },
    {
      entities,
      damage,
      hurtboxes: new Hurtboxes(),
      getTarget: () => ({ id: player, position: point }),
      projectiles: { spawn: shot, addInterceptor: () => () => {} },
    },
    data,
    { x: 0, y: 0, z: 0 },
  );
  const move = vi.fn(
    (_id: number, delta: { x: number; y: number; z: number }) => {
      point.x += delta.x;
      point.y += delta.y;
      point.z += delta.z;
      return false;
    },
  );
  const covered = vi.fn(() => false);
  boss.lindArena = {
    covered,
    moveTarget: move,
    debrisAnchors: [
      { x: 6, y: 1, z: 2 },
      { x: 2, y: 1, z: 0 },
    ],
  };
  function step(n: number) {
    for (let i = 0; i < n; i++) {
      damage.step(SIM_DT);
      boss.step(SIM_DT);
    }
  }
  const hit = (
    amount: number,
    tags: string[] = ['#gun'],
    extra: Partial<DamageInfo> = {},
  ) => damage.deal(boss.id, { source: player, amount, tags, ...extra });
  return { boss, bus, health, player, shot, step, hit, covered, move, point };
}

it('waliduje dane i przechodzi przez oba progi, również przy śmiertelnym ciosie', () => {
  expect(data.boss!.name).toBe('dr Agata Lind');
  const { boss, hit, step, bus } = setup();
  expect(hit(1e6)).toBeCloseTo(data.maxHealth * 0.35, 6);
  expect(boss.phase).toBe(2);
  step(65);
  expect(hit(1e6)).toBeCloseTo(data.maxHealth * 0.35, 6);
  expect(boss.phase).toBe(3);
  const killed = vi.fn();
  bus.on('enemy_killed', killed);
  step(65);
  hit(1e6);
  step(300);
  expect(killed).toHaveBeenCalledOnce();
  expect(boss.current.state).toBe('dead');
  expect(boss.removed).toBe(false);
  expect(boss.forcePattern('push')).toBe(false);
});

it('Pchnięcie porusza celem i rozlicza jedno zderzenie także podczas ochrony po trafieniu', () => {
  const { boss, health, move, point, step } = setup();
  boss.forcePattern('push');
  step(52);
  expect(point.z).toBeGreaterThan(4);
  move.mockReturnValueOnce(true);
  step(27);
  expect(health.current).toBe(970);
});

it.each([
  ['ciężkiego ostrza', ['#melee', '#heavy'], {}],
  ['Fali', ['#power'], { knockback: 9 }],
  [
    'EMP',
    ['#gun', '#elektrycznosc'],
    { statuses: [{ id: 'overload', durationS: 4 }] },
  ],
] as const)(
  'Bariera przepuszcza strzał od tyłu i pęka od %s',
  (_, tags, extra) => {
    const { boss, hit, step } = setup();
    boss.forcePattern('barrier');
    step(40);
    expect(hit(10, ['#gun'], { dir: { x: 0, y: 0, z: -1 } })).toBe(0);
    expect(hit(10, ['#gun'], { dir: { x: 0, y: 0, z: 1 } })).toBe(10);
    expect(hit(10, [...tags], { ...extra })).toBe(0);
    expect(boss.shield).toBe(0);
    expect(hit(10)).toBe(15);
  },
);

it('Chwyt za osłoną rzuca najbliższą aparaturą, na otwartej przestrzeni unosi i rzuca graczem', () => {
  const a = setup();
  a.covered.mockReturnValue(true);
  a.boss.forcePattern('grab');
  a.step(61);
  expect(a.shot).toHaveBeenCalledWith(
    expect.objectContaining({ origin: { x: 2, y: 1, z: 0 }, damage: 15 }),
  );
  const b = setup();
  b.boss.forcePattern('grab');
  b.step(90);
  expect(b.boss.holdingTarget).toBe(b.player);
  expect(b.point.y).toBeCloseTo(1.5);
  b.step(31);
  expect(b.point.y).toBeCloseTo(1);
  expect(b.health.current).toBe(976);
});

it.each(['dash', 'trafienie'])('przerywa namierzanie przez %s', (mode) => {
  const { boss, bus, step, hit, player, health, shot } = setup();
  boss.forcePattern('grab');
  step(25);
  if (mode === 'dash')
    bus.emit('dash_used', { user: player, dir: { x: 1, y: 0, z: 0 } });
  else hit(25);
  step(96);
  expect(health.current).toBe(1000);
  expect(shot).not.toHaveBeenCalled();
});

it('po dwóch wzorcach otwiera powtarzalne okno rozstrojenia', () => {
  function series() {
    const { boss, bus, hit, step } = setup();
    boss.setPhase(3);
    const durations: number[] = [];
    const attacks: string[] = [];
    bus.on('enemy_stunned', (e) => durations.push(e.durationS));
    bus.on('enemy_telegraph', (e) => attacks.push(e.kind));
    for (let n = 0; n < 700 && !durations.length; n++) step(1);
    expect(attacks).toHaveLength(2);
    expect(durations[0]).toBeGreaterThanOrEqual(1.5);
    expect(durations[0]).toBeLessThanOrEqual(2);
    expect(hit(10)).toBe(17.5);
    return { durations, attacks };
  }
  expect(series()).toEqual(series());
});

it('w Rozstrojeniu Bariera gaśnie po jednym strzale albo po 1,5 s', () => {
  for (const shoot of [false, true]) {
    const { boss, step, hit } = setup();
    boss.setPhase(3);
    step(Math.ceil(tuning.enemies.phaseShiftS / SIM_DT));
    expect(boss.forcePattern('barrier')).toBe(true);
    step(39);
    expect(boss.shield).toBe(1);
    if (shoot) expect(hit(1)).toBe(0);
    else {
      step(89);
      expect(boss.shield).toBe(1);
      step(1);
    }
    expect(boss.shield).toBe(0);
  }
});

it('arena używa kapsuły gracza Rapiera i mierzy TTK blastera', async () => {
  const commands = new CommandRegistry(),
    scene = new BossTest(false, '?boss=lind');
  const ctx = {
    bus: new EventBus(),
    rng: new Rng('test'),
    loop: new GameLoop({ step() {}, render() {} }),
    commands,
    tuning,
    debug: false,
  };
  try {
    await scene.init(ctx, new Scene());
    const input = {
      held: new Set<never>(),
      pressed: new Set<never>(),
      released: new Set<never>(),
      lookDelta: { x: 0, y: 0 },
    };
    expect(commands.execute('boss pattern push')).toContain('Wzorzec bossa');
    for (let i = 0; i < 76; i++) scene.step(SIM_DT, input);
    expect((scene.query('playerPos') as { z: number }).z).toBeGreaterThan(4);
    scene.render(0.5);
    const ttk = Number(commands.execute('boss ttk').match(/: ([\d.]+) s/)?.[1]);
    expect(ttk).toBeGreaterThanOrEqual(50);
    expect(ttk).toBeLessThanOrEqual(90);
    scene.reset();
    expect(commands.execute('boss pattern grab')).toContain('Wzorzec bossa');
    for (let i = 0; i < 61; i++) scene.step(SIM_DT, input);
    const start = scene.query('playerPos') as { x: number; y: number };
    for (let i = 0; i < 55; i++)
      scene.step(SIM_DT, { ...input, held: new Set(['moveRight']) });
    const lifted = scene.query('playerPos') as { x: number; y: number };
    expect(lifted.y - start.y).toBeGreaterThan(0.8);
    expect(Math.abs(lifted.x - start.x)).toBeLessThan(0.05);
    for (let i = 0; i < 8; i++) scene.step(SIM_DT, input);
    expect((scene.query('playerPos') as { y: number }).y).toBeCloseTo(
      start.y,
      1,
    );
    expect(scene.query('playerHp')).toBe(76);
    const shake = vi.fn(),
      killed = vi.fn();
    ctx.bus.on('camera_shake', shake);
    ctx.bus.on('enemy_killed', killed);
    commands.execute('boss phase 3');
    for (let i = 0; i < 65; i++) scene.step(SIM_DT, input);
    shake.mockClear();
    commands.execute('hit 99999');
    expect(killed).toHaveBeenCalledOnce();
    expect(shake).not.toHaveBeenCalledWith(
      expect.objectContaining({ intensity: tuning.vfx.bossDeathShake }),
    );
    for (let i = 0; i < 240; i++) scene.step(SIM_DT, input);
    scene.render(1);
    expect(scene.query('bosses')).toEqual([
      { id: expect.any(Number), phase: 3, hp: 0 },
    ]);
  } finally {
    scene.dispose();
  }
});
