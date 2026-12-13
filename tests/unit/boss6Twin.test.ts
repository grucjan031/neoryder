import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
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

const twin = enemyDefinitions.get('twin')!;
const echoDef = enemyDefinitions.get('twin_echo')!;
const patterns = twin.boss!.phases.flatMap((p) => p.patterns);
const pick = <K extends BossPattern['kind']>(kind: K) =>
  patterns.find(
    (p): p is Extract<BossPattern, { kind: K }> => p.kind === kind,
  )!;

/** Twin na pustej posadzce z podanymi wzorcami; gracz w `distance` m na +Z. */
function setup(
  list: BossPattern[],
  distance: number,
  opts: { lines?: boolean; echo?: BossPattern[] } = {},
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
  const health = new Health(() => 50000);
  damage.register(player, health, { stats: new Stats({ maxHealth: 50000 }) });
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
  const strip = (source: typeof twin, list: BossPattern[]) => {
    const data = structuredClone(source);
    for (const phase of data.boss!.phases) phase.patterns = list;
    delete data.boss!.evade;
    delete data.boss!.deflect;
    if (!opts.lines) delete data.boss!.lines;
    return data;
  };
  const echoes: Boss[] = [];
  const deps = {
    world,
    entities,
    damage,
    hurtboxes,
    projectiles,
    getTarget: () => ({ id: player, position }),
    spawnEnemy: (id: string, at: Vec3) => {
      expect(id).toBe('twin_echo');
      const echo = new Boss(
        { bus, rng: new Rng('echo'), tuning: settings },
        deps,
        strip(echoDef, opts.echo ?? [pick('combo')]),
        at,
      );
      echoes.push(echo);
      return echo;
    },
  };
  const boss = new Boss(
    { bus, rng: new Rng('boss6'), tuning: settings },
    deps,
    strip(twin, list),
    { x: 0, y: 0, z: 0 },
  );
  world.step();
  cleanup.push(() => {
    for (const e of echoes) e.dispose();
    boss.dispose();
    projectiles.dispose();
    world.free();
  });
  const knocked = vi.fn();
  bus.on('player_knocked', knocked);
  const tick = () => {
    damage.step(SIM_DT);
    boss.step(SIM_DT);
    for (const e of echoes) e.step(SIM_DT);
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
  return { bus, boss, damage, knocked, until, tick, player, echoes };
}

describe('boss6 — Twin', () => {
  it('jest bossem bez sług Kurogane, z rozszczepieniem, kwestiami i wyparowaniem', () => {
    const boss = twin.boss!;
    expect(twin.kind).toBe('boss');
    expect(boss.view).toBe('twin');
    expect(boss.escort).toBeUndefined();
    expect(boss.deathStyle).toBe('vanish');
    for (const p of patterns)
      expect(['summon', 'swarm'], p.kind).not.toContain(p.kind);
    for (const kind of ['combo', 'dash', 'spin', 'throw', 'split', 'swap'])
      expect(
        patterns.some((p) => p.kind === kind),
        kind,
      ).toBe(true);
    // Pierwsza faza bez rozszczepienia, każda dalsza z nim.
    expect(boss.phases[0]!.patterns.some((p) => p.kind === 'split')).toBe(
      false,
    );
    for (const phase of boss.phases.slice(1))
      expect(phase.patterns.some((p) => p.kind === 'split')).toBe(true);
    expect(echoDef.boss!.echo?.linkDamage).toBeGreaterThan(0);
    expect(echoDef.boss!.lines).toBeUndefined();
    expect(
      echoDef.boss!.phases.flatMap((p) => p.patterns).map((p) => p.kind),
    ).not.toContain('split');
    const lines = bossLines(boss.lines!);
    expect(lines.split?.length).toBeGreaterThan(0);
    expect(lines.merge?.length).toBeGreaterThan(0);
    expect(lines.echoLost?.length).toBeGreaterThan(0);
  });

  it('wir sunie do celu, tnie wiele razy, a ostatnie cięcie przewraca', () => {
    const t = setup([pick('spin')], 4);
    const hits: string[][] = [];
    t.bus.on('damage_dealt', ({ target, tags }) => {
      if (target === t.player) hits.push([...tags]);
    });
    expect(t.boss.forcePattern('spin')).toBe(true);
    t.until(() => t.boss.current.state === 'recovery');
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.at(-1)).toContain('#heavy');
    expect(t.knocked).toHaveBeenCalledTimes(1);
    expect(t.boss.current.position.z).toBeGreaterThan(1);
  });

  it('rzucone ostrze leci do celu i wraca do bossa', () => {
    const t = setup([pick('throw')], 8);
    const hits: string[][] = [];
    t.bus.on('damage_dealt', ({ target, tags }) => {
      if (target === t.player) hits.push([...tags]);
    });
    expect(t.boss.forcePattern('throw')).toBe(true);
    let peak = 0;
    t.until(() => {
      peak = Math.max(peak, t.boss.current.duel?.timeS ?? 0);
      return t.boss.current.state === 'recovery';
    });
    expect(hits.length).toBeGreaterThanOrEqual(1);
    expect(hits[0]).toContain('#blade_throw');
    // Lot w obie strony trwa dłużej niż sam lot do celu.
    expect(peak).toBeGreaterThan(8 / pick('throw').projectileSpeed);
  });

  it('rozszczepia się: połowa pojawia się obok, bez paska bossa, a jej rany przechodzą na Twina', () => {
    const t = setup([pick('split'), pick('combo')], 6);
    const spawned = vi.fn();
    const split = vi.fn();
    t.bus.on('boss_spawned', spawned);
    t.bus.on('boss_split', split);
    expect(t.boss.forcePattern('split')).toBe(true);
    t.until(() => t.echoes.length > 0);
    expect(t.echoes.length).toBe(1);
    expect(split).toHaveBeenCalledTimes(1);
    expect(spawned).not.toHaveBeenCalled();
    const echo = t.echoes[0]!;
    const gap = Math.hypot(
      echo.current.position.x - t.boss.current.position.x,
      echo.current.position.z - t.boss.current.position.z,
    );
    expect(gap).toBeGreaterThan(2);
    // Drugiego rozszczepienia nie ma, dopóki połowa żyje.
    t.until(() => t.boss.current.state === 'cooldown');
    expect(t.boss.forcePattern('split')).toBe(false);
    const before = t.damage.health(t.boss.id)!.current;
    t.damage.deal(echo.id, { source: t.player, amount: 100, tags: ['#gun'] });
    t.tick();
    const lost = before - t.damage.health(t.boss.id)!.current;
    expect(lost).toBeCloseTo(100 * echoDef.boss!.echo!.linkDamage, 3);
  });

  it('niezabita połowa wraca po czasie i leczy Twina', () => {
    const split = { ...pick('split'), echoS: 1.5 };
    const t = setup([split], 6);
    const merge = vi.fn();
    t.bus.on('boss_merge', merge);
    const health = t.damage.health(t.boss.id)!;
    expect(t.boss.forcePattern('split')).toBe(true);
    t.until(() => t.echoes.length > 0);
    t.damage.deal(t.boss.id, { source: t.player, amount: 200, tags: ['#gun'] });
    t.tick();
    const wounded = health.current;
    expect(t.until(() => merge.mock.calls.length > 0, 4)).toBe(true);
    expect(health.current).toBeGreaterThan(wounded);
    expect(health.current).toBeLessThanOrEqual(health.max);
    t.until(() => t.echoes[0]!.removed, 4);
    expect(t.echoes[0]!.removed).toBe(true);
  });

  it('zamiana miejsc: Twin staje tam, gdzie była połowa, a ona na jego miejscu', () => {
    const t = setup([pick('split'), pick('swap')], 6);
    expect(t.boss.forcePattern('split')).toBe(true);
    t.until(() => t.echoes.length > 0);
    t.until(() => t.boss.current.state === 'cooldown');
    t.until(
      () => t.boss.current.state === 'idle' || t.boss.current.state === 'chase',
    );
    const echo = t.echoes[0]!;
    // Pozycje w chwili zamiany: połowa znika ze swojego miejsca i pojawia się w miejscu Twina.
    let was: Vec3 | undefined, mine: Vec3 | undefined;
    t.bus.on('boss_blink', ({ id, phase }) => {
      if (id === echo.id && phase === 'out') {
        was = { ...echo.current.position };
        mine = { ...t.boss.current.position };
      }
    });
    expect(t.boss.forcePattern('swap')).toBe(true);
    t.until(() => t.boss.current.duel?.hidden === false);
    expect(was && mine).toBeTruthy();
    const near = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
    expect(near(t.boss.current.position, was!)).toBeLessThan(0.3);
    expect(near(echo.current.position, mine!)).toBeLessThan(0.3);
  });

  it('ciosy Twina nie ranią jego połowy', () => {
    const t = setup([pick('split'), pick('spin')], 3);
    expect(t.boss.forcePattern('split')).toBe(true);
    t.until(() => t.echoes.length > 0);
    const echo = t.echoes[0]!;
    t.until(() => t.boss.current.state === 'cooldown');
    t.until(
      () => t.boss.current.state === 'idle' || t.boss.current.state === 'chase',
    );
    const before = t.damage.health(echo.id)!.current;
    expect(t.boss.forcePattern('spin')).toBe(true);
    t.until(() => t.boss.current.state === 'recovery');
    expect(t.damage.health(echo.id)!.current).toBe(before);
  });

  it('wejście w drugą fazę od razu rozszczepia, a śmierć Twina zabiera połowę', () => {
    const t = setup(twin.boss!.phases[1]!.patterns, 6);
    expect(t.boss.setPhase(2)).toBe(true);
    expect(t.until(() => t.echoes.length > 0, 5)).toBe(true);
    const echo = t.echoes[0]!;
    // Próg fazy chroni przed zabiciem jednym ciosem: ostatnia faza, potem śmiertelny cios.
    expect(t.boss.setPhase(3)).toBe(true);
    t.until(() => false, tuning.enemies.phaseShiftS + 0.1);
    t.damage.deal(t.boss.id, {
      source: t.player,
      amount: Number.MAX_VALUE,
      tags: ['#debug'],
    });
    t.until(() => echo.current.state === 'dead', 1);
    expect(echo.current.state).toBe('dead');
    expect(t.boss.current.state).toBe('dead');
  });
});
