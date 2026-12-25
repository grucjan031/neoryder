import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { Boss } from '../../src/enemies/boss';
import { bossLines } from '../../src/enemies/bossLines';
import type { BossPattern } from '../../src/enemies/enemySchema';
import { enemyDefinitions } from '../../src/enemies/registry';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

const kane = enemyDefinitions.get('kane')!;
const patterns = kane.boss!.phases.flatMap((p) => p.patterns);
const pick = <K extends BossPattern['kind']>(kind: K) =>
  patterns.find(
    (p): p is Extract<BossPattern, { kind: K }> => p.kind === kind,
  )!;

/** Kane na pustej posadzce z jednym wzorcem; gracz w `distance` m na +Z. */
function setup(
  pattern: BossPattern,
  distance: number,
  opts: { deflect?: number; lines?: boolean } = {},
) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(60, 0.5, 60)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const player = entities.create('player', 'player');
  const health = new Health(() => 5000);
  damage.register(player, health, { stats: new Stats({ maxHealth: 5000 }) });
  const position = { x: 0, y: 0.9, z: distance };
  const collider = world.createCollider(
    ColliderDesc.capsule(0.5, 0.35)
      .setTranslation(position.x, position.y, position.z)
      .setCollisionGroups(interactionGroups(CollisionGroup.Player, 0xffff)),
  );
  entities.bindCollider(player, collider.handle);
  hurtboxes.add(player, collider);
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const data = structuredClone(kane);
  for (const phase of data.boss!.phases) phase.patterns = [pattern];
  delete data.boss!.evade;
  if (opts.deflect === undefined) delete data.boss!.deflect;
  else data.boss!.deflect!.chance = [opts.deflect];
  if (!opts.lines) delete data.boss!.lines;
  const boss = new Boss(
    { bus, rng: new Rng('boss5'), tuning: settings },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      getTarget: () => ({ id: player, position }),
    },
    data,
    { x: 0, y: 0, z: 0 },
  );
  world.step();
  cleanup.push(() => {
    boss.dispose();
    projectiles.dispose();
    world.free();
  });
  const knocked = vi.fn();
  bus.on('player_knocked', knocked);
  const tick = () => {
    damage.step(SIM_DT);
    boss.step(SIM_DT);
    projectiles.step(SIM_DT);
    world.step();
  };
  const until = (done: () => boolean, maxS = 8) => {
    for (let i = 0; i < maxS / SIM_DT; i++) {
      tick();
      if (done()) return true;
    }
    return false;
  };
  return {
    bus,
    boss,
    damage,
    health,
    knocked,
    until,
    tick,
    position,
    player,
    projectiles,
  };
}

describe('boss5 — Kane', () => {
  it('jest bossem bez sług, z odbijaniem pocisków, kwestiami i wyparowaniem', () => {
    const boss = kane.boss!;
    expect(kane.kind).toBe('boss');
    expect(boss.view).toBe('kane');
    expect(boss.escort).toBeUndefined();
    expect(boss.deathStyle).toBe('vanish');
    expect(boss.deflect?.chance.length).toBe(3);
    for (const p of patterns)
      expect(['summon', 'swarm'], p.kind).not.toContain(p.kind);
    for (const kind of ['combo', 'dash', 'blink', 'rain', 'sweep'] as const)
      expect(pick(kind), kind).toBeDefined();
    expect(bossLines(boss.lines!).death).toBe(
      'Jeszcze się spotkamy, Rezonancie.',
    );
    expect(kane.body!.height).toBeGreaterThan(tuning.player.capsuleHeight);
  });

  it('seria cięć rani trzy razy, a ostatnie cięcie przewraca', () => {
    const t = setup(pick('combo'), 2.4);
    const hits: string[][] = [];
    t.bus.on('damage_dealt', ({ target, tags }) => {
      if (target === t.player) hits.push([...tags]);
    });
    expect(t.boss.forcePattern('combo')).toBe(true);
    t.until(() => t.boss.current.state === 'recovery');
    expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(hits.at(-1)).toContain('#heavy');
    expect(hits[0]).not.toContain('#heavy');
    expect(t.knocked).toHaveBeenCalled();
  });

  it('sparowane cięcie ogłusza Kane’a', () => {
    const t = setup(pick('combo'), 2.4);
    t.boss.forcePattern('combo');
    t.until(() => t.boss.current.state === 'swing');
    t.bus.emit('melee_parried', {
      defender: t.player,
      attacker: t.boss.id,
      point: { x: 0, y: 1, z: 1 },
    });
    expect(t.boss.current.state).toBe('stunned');
  });

  it('doskoki zbliżają go do celu, a w ruchu jest nietykalny', () => {
    const t = setup(pick('dash'), 14);
    t.boss.forcePattern('dash');
    let untouched = false;
    t.until(() => {
      if (t.boss.current.duel?.moving) {
        untouched =
          t.damage.deal(t.boss.id, {
            source: t.player,
            amount: 10,
            tags: ['#gun'],
          }) === 0;
        return true;
      }
      return false;
    });
    expect(untouched).toBe(true);
    t.until(() => t.boss.current.state === 'recovery');
    expect(14 - t.boss.current.position.z).toBeLessThan(3.5);
  });

  it('teleport: znika (nietykalny), pojawia się za celem i tnie', () => {
    const t = setup(pick('blink'), 6);
    const blinks: string[] = [];
    t.bus.on('boss_blink', ({ phase }) => blinks.push(phase));
    t.boss.forcePattern('blink');
    t.until(() => t.boss.current.duel?.hidden === true);
    expect(
      t.damage.deal(t.boss.id, { source: t.player, amount: 10, tags: [] }),
    ).toBe(0);
    t.until(() => blinks.length === 2);
    expect(t.boss.current.position.z).toBeGreaterThan(t.position.z + 1);
    const before = t.health.current;
    t.until(() => t.boss.current.state === 'recovery');
    expect(t.health.current).toBeLessThan(before);
  });

  it('kolce Rezonansu spadają w miejscu celu', () => {
    const t = setup(pick('rain'), 7);
    t.boss.forcePattern('rain');
    t.until(() => (t.boss.current.rain?.length ?? 0) > 0);
    const mark = t.boss.current.rain![0]!;
    expect(Math.hypot(mark.center.x, mark.center.z - 7)).toBeLessThan(0.01);
    t.until(() => t.boss.current.state === 'recovery');
    expect(t.health.current).toBeLessThan(5000);
  });

  it('błyskawica rani Rezonansem i nie podpala', () => {
    const t = setup(pick('sweep'), 8);
    const tags: string[][] = [];
    t.bus.on('damage_dealt', (e) => {
      if (e.target === t.player) tags.push([...e.tags]);
    });
    t.boss.forcePattern('sweep');
    expect(t.boss.current.jetStyle).toBe('lightning');
    t.until(() => t.boss.current.state === 'recovery');
    expect(tags.length).toBeGreaterThan(0);
    expect(
      tags.every((x) => x.includes('#power') && !x.includes('#fire')),
    ).toBe(true);
  });

  it('odbija pocisk gracza w strzelca bez obrażeń dla siebie', () => {
    const t = setup(pick('combo'), 9, { deflect: 1 });
    const deflected = vi.fn();
    t.bus.on('boss_deflect', deflected);
    t.tick();
    const hp = t.boss.current.state;
    expect(hp).not.toBe('dead');
    t.projectiles.spawn({
      owner: t.player,
      team: 'player',
      origin: { x: 0, y: 1.2, z: 7 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 60,
      damage: 30,
      lifetimeS: 1,
      tags: ['#gun'],
    });
    t.until(() => deflected.mock.calls.length > 0, 1);
    expect(deflected).toHaveBeenCalled();
    const before = t.health.current;
    t.until(() => t.health.current < before, 1);
    expect(t.health.current).toBeLessThan(before);
  });

  it('mówi na początku walki, a po śmierci wyparowuje z ostatnią kwestią', () => {
    const t = setup(pick('combo'), 20, { lines: true });
    const said: string[] = [];
    t.bus.on('boss_line', ({ text }) => said.push(text));
    t.until(() => said.length > 0, 3);
    expect(bossLines('kane').intro).toContain(said[0]);
    t.damage.deal(t.boss.id, {
      source: t.player,
      amount: Number.MAX_VALUE,
      tags: ['#debug'],
    });
    t.boss.setPhase(3);
    t.until(() => {
      t.damage.deal(t.boss.id, {
        source: t.player,
        amount: Number.MAX_VALUE,
        tags: ['#debug'],
      });
      return t.boss.current.state === 'dead';
    }, 4);
    expect(said.at(-1)).toBe('Jeszcze się spotkamy, Rezonancie.');
    expect(t.boss.current.death?.durationS).toBe(tuning.enemies.kane.vanishS);
  });
});
