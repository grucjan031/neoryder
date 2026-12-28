import { TraitTest } from '../../src/scenes/traitTest';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Scene } from 'three';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { beforeAll, afterEach, it, expect } from 'vitest';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { StatusSystem } from '../../src/combat/status/statusSystem';
import { EventBus } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { computeStat } from '../../src/core/stats';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { initPhysics } from '../../src/physics';
import { EnemyManager } from '../../src/enemies/manager';
import { attackRate } from '../../src/enemies/supportAura';
import { baselineProfile } from './difficultyHarness';
import { watchTraits } from '../../src/enemies/traits/runTraits';
import type { Enemy } from '../../src/enemies/types';

let physics: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  physics = await initPhysics();
});
let clean: (() => void) | undefined;
afterEach(() => {
  clean?.();
  clean = undefined;
});
function setup(...ids: string[]) {
  const world = new physics.World({ x: 0, y: 0, z: 0 });
  const bus = new EventBus(),
    entities = new EntityRegistry(bus),
    damage = new DamageSystem(bus, entities);
  const player = entities.create('player', 'player');
  damage.register(player, new Health(() => 100));
  const statuses = new StatusSystem(bus, damage, {
    position: () => null,
    targets: () => [],
  });
  let drained = 0,
    credits = 0;
  const rewards = watchTraits(bus, 12, (n) => (credits += n));
  const all: Enemy[] = [];
  const manager: EnemyManager = new EnemyManager(
    { bus, rng: new Rng(1), tuning },
    {
      world,
      entities,
      damage,
      statuses,
      hurtboxes: new Hurtboxes(),
      getTarget: () => ({ id: player, position: { x: 1, y: 0, z: 0 } }),
    },
    {
      profile: baselineProfile,
      drainEnergy: (n) => (drained += n),
      reinforce: (kind, p) => {
        const a = manager.spawn(kind, p);
        all.push(a);
        return a.id;
      },
    },
  );
  clean = () => {
    rewards.dispose();
    manager.dispose();
    statuses.dispose();
    world.free();
  };
  const enemy = manager.spawn('executor', { x: 0, y: 0, z: 0 }, undefined, {
    traits: ids,
  });
  const ally = manager.spawn('assaulter', { x: 2, y: 0, z: 0 });
  all.push(enemy, ally);
  const hp = damage.health(enemy.id)!;
  const hit = (amount: number) =>
    damage.deal(enemy.id, { amount, source: player, tags: ['#gun'] });
  const step = (dt: number) => manager.traits.step(dt, all);
  return {
    enemy,
    ally,
    manager,
    player,
    bus,
    damage,
    all,
    statuses,
    hp,
    step,
    hit,
    rewards,
    credits: () => credits,
    drained: () => drained,
  };
}
it('niestabilny po zabiciu, pauza, jedno trafienie obu drużyn', () => {
  const { manager, step, damage, player, ally } = setup('volatile');
  const hp = damage.health(ally.id)!,
    start = hp.current;
  damage.deal(manager.traits.active[0]!.id, {
    source: player,
    amount: 9999,
    tags: ['#execute'],
  });
  manager.frozen = true;
  manager.step(1);
  step(0);
  step(0.89);
  expect(hp.current).toBe(start);
  step(0.01);
  step(1);
  expect(hp.current).toBe(Math.max(0, start - 40));
  expect(damage.health(player)?.current).toBe(76);
});
it('samonaprawa odczekuje po każdym ciosie i zatrzymuje się na 70%', () => {
  const { hit, hp, step } = setup('selfRepair');
  hit(hp.max * 0.5);
  step(3);
  expect(hp.current).toBeCloseTo(hp.max * 0.5);
  step(1);
  expect(hp.current).toBeCloseTo(hp.max * 0.53);
  hit(1);
  const after = hp.current;
  step(2);
  expect(hp.current).toBe(after);
  step(20);
  expect(hp.current).toBeCloseTo(hp.max * 0.7);
  hit(9999);
  step(10);
  expect(hp.dead).toBe(true);
});
it('osłona odnawia się również po częściowym trafieniu, pęknięcie ogłusza', () => {
  const { hit, manager, enemy, hp, step, statuses } = setup('warded');
  const shield = () => manager.support.shieldOn(enemy.id)?.hp;
  const full = hp.max * 0.35;
  expect(shield()).toBeCloseTo(full);
  hit(5);
  step(7);
  hit(1);
  step(1);
  expect(shield()).toBeCloseTo(full - 6);
  step(7);
  expect(shield()).toBeCloseTo(full);
  hit(full);
  expect(statuses.remaining(enemy.id, 'stunned')).toBeCloseTo(0.8);
  step(7);
  hit(2);
  step(1);
  expect(shield()).toBeUndefined();
  step(7);
  expect(shield()).toBeCloseTo(full);
  hit(9999);
  step(9);
  expect(shield()).toBeUndefined();
});
it('przetaktowanie i pijawka razem, bez skrócenia zapowiedzi i bez leczenia przez blok', () => {
  const { enemy, hp, hit, damage, player, drained, bus, rewards, credits } =
    setup('overclocked', 'leech');
  expect(enemy.stats!.get('moveSpeed')).toBeCloseTo(
    enemy.definition.moveSpeed * 1.22,
  );
  expect(1 / attackRate(enemy.stats)).toBeCloseTo(0.82);
  const warnings: number[] = [];
  bus.on('enemy_telegraph', ({ id, durationS }) => {
    if (id === enemy.id) warnings.push(durationS);
  });
  // Egzekutor odpowiada na lekki cios parowaniem i zapowiedzią kontrataku.
  damage.deal(enemy.id, { source: player, amount: 1, tags: ['#melee'] });
  expect(warnings).toEqual([enemy.definition.telegraphS]);
  hit(hp.max * 0.4);
  const strike = {
    source: enemy.id,
    target: player,
    amount: 2,
    tags: ['#melee'],
    point: null,
    dir: null,
    knockback: 0,
    killed: false,
  };
  bus.emit('damage_dealt', { ...strike, blocked: 2 });
  expect(drained()).toBe(0);
  damage.deal(player, {
    source: enemy.id,
    amount: strike.amount,
    tags: strike.tags,
  });
  expect(drained()).toBe(14);
  expect(hp.current).toBeCloseTo(hp.max * 0.66);
  hit(9999);
  bus.emit('damage_dealt', strike);
  expect(drained()).toBe(14);
  rewards.credit(enemy.id);
  expect(credits()).toBe(24);
});
it.each(['stun', 'death', 'ok'])('jednorazowy alarm %s', (scenario) => {
  const { enemy, hit, hp, all, step, bus, rewards } = setup('beacon');
  hit(hp.max * 0.51);
  step(1.19);
  expect(all).toHaveLength(2);
  if (scenario === 'stun')
    bus.emit('enemy_stunned', { id: enemy.id, durationS: 1 });
  if (scenario === 'death') hit(9999);
  step(0.01);
  hit(1);
  step(4);
  expect(all).toHaveLength(scenario === 'ok' ? 4 : 2);
  if (scenario === 'ok') expect(rewards.credit(all[2]!.id)).toBe(false);
});
it('dowódca pomija siebie, traci zasięg i zdejmuje ochronę po śmierci', () => {
  const { enemy, ally, step, hit } = setup('commander');
  const factor = () => computeStat(1, ally.stats!.modifiers('damageTaken'));
  const base = factor();
  step(1);
  expect(factor()).toBeCloseTo(base * 0.75);
  expect(enemy.stats!.modifiers('damageTaken')).toHaveLength(0);
  ally.current.position.x = 10;
  step(1);
  expect(factor()).toBe(base);
  ally.current.position.x = 2;
  step(1);
  hit(9999);
  expect(factor()).toBe(base);
});
it('reset kasuje także wybuch po śmierci', () => {
  const { manager, hit, damage, player, step } = setup('volatile', 'beacon');
  hit(9999);
  manager.despawnAll();
  step(2);
  expect(manager.traits.query()).toEqual([]);
  expect(damage.health(player)?.current).toBe(100);
});
it('koszt kroku przy 24 wrogach', () => {
  const { manager, all, step } = setup('commander', 'selfRepair');
  while (all.length < 24)
    all.push(manager.spawn('assaulter', { x: all.length % 8, y: 0, z: 1 }));
  for (let i = 0; i < 1000; i++) step(1 / 60);
  const start = performance.now();
  for (let i = 0; i < 10000; i++) step(1 / 60);
  console.log('µs/krok', (performance.now() - start) / 10);
  expect(manager.traits.active[0]!.links).toHaveLength(23);
});

it('sam alarm nie odnawia się od trafień, jednorazowe komunikaty resetują się z runem', () => {
  const { hit, hp, step, all, bus } = setup('beacon');
  hit(hp.max * 0.51);
  step(0.8);
  hit(1);
  step(0.4);
  expect(all).toHaveLength(4);
  let messages = 0;
  bus.on('trait_message', () => messages++);
  const spawn = () =>
    bus.emit('enemy_trait', { id: 12, trait: 'warded', phase: 'spawned' });
  spawn();
  spawn();
  expect(messages).toBe(1);
  bus.emit('run_started', { seed: 'next' });
  spawn();
  expect(messages).toBe(2);
});

it('trait-test uruchamia trzy jednostki, zmienia cechę i przyjmuje spawn z dwiema cechami', async () => {
  const commands = new CommandRegistry();
  const room = new TraitTest(new URLSearchParams('trait=commander'), false);
  try {
    await room.init(
      {
        bus: new EventBus(),
        commands,
        rng: new Rng('traits'),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning: structuredClone(tuning),
        debug: true,
      },
      new Scene(),
    );
    expect(room.query('enemies')).toBe(3);
    expect(room.query('phase')).toBe('stopped');
    room.step(SIM_DT, {
      pressed: new Set(),
      held: new Set(),
      released: new Set(),
      lookDelta: { x: 0, y: 0 },
    });
    room.render(1, SIM_DT);
    expect(room.query('traits')).toMatchObject([
      {
        trait: 'commander',
        protected: [expect.any(Number), expect.any(Number)],
      },
    ]);
    commands.execute('trait warded');
    expect(room.query('traits')).toMatchObject([{ trait: 'warded' }]);
    commands.execute('spawn assaulter --trait volatile,leech');
    expect(room.query('traits')).toMatchObject([
      { trait: 'warded' },
      { trait: 'volatile' },
      { trait: 'leech' },
    ]);
    room.render(1, SIM_DT);
  } finally {
    room.dispose();
  }
}, 90000);
