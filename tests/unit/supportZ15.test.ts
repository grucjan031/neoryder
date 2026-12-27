import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { enemySchema } from '../../src/enemies/enemySchema';
import { EnemyManager } from '../../src/enemies/manager';
import { SupportHub } from '../../src/enemies/supportHub';
import { attackRate } from '../../src/enemies/supportAura';
import { pickShieldTarget, screenPoint } from '../../src/enemies/supportPick';
import type { AllyView } from '../../src/enemies/types';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { baselineProfile } from './difficultyHarness';
import warden from '../../src/data/enemies/warden.json';
import signaler from '../../src/data/enemies/signaler.json';
import caller from '../../src/data/enemies/caller.json';
import engineer from '../../src/data/enemies/engineer.json';
import shieldDrone from '../../src/data/enemies/shieldDrone.json';
import engineerTurret from '../../src/data/enemies/engineerTurret.json';
import gunner from '../../src/data/enemies/gunner.json';
import bulwar from '../../src/data/sectors/bulwar.json';
import kurogane from '../../src/data/sectors/kurogane.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

/** Arena bez obiektów z graczem w `playerZ`; `jam` to zbiór wrogów zagłuszonych (EMP). */
function setup(playerZ = 16) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  world.createCollider(
    ColliderDesc.cuboid(80, 0.5, 80)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const player = entities.create('player', 'player');
  const body = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.95, playerZ),
  );
  const collider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    body,
  );
  hurtboxes.add(player, collider);
  entities.bindCollider(player, collider.handle);
  damage.register(player, new Health(() => 1e9));
  const jam = new Set<EntityId>();
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const position = { x: 0, y: 0.9, z: playerZ };
  const manager = new EnemyManager(
    { bus, rng: new Rng('z15'), tuning: settings },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      statuses: {
        has: (id: EntityId, status: string) =>
          status === 'jammed' && jam.has(id),
        remaining: () => 0,
      } as never,
      getTarget: () => ({ id: player, position, height: 1.8 }),
    },
    { profile: baselineProfile },
  );
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  let time = 0;
  const steps = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      time += SIM_DT;
      damage.step(SIM_DT);
      manager.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
      projectiles.step(SIM_DT);
    }
  };
  const spawn = (id: string, x = 0, z = 0) => manager.spawn(id, { x, y: 0, z });
  /** Trafienie gracza w wroga: jak każda broń, przez DamageSystem. */
  const hit = (id: EntityId, amount: number) =>
    damage.deal(id, { source: player, amount, tags: ['t'] });
  const hp = (id: EntityId) => damage.health(id)!;
  return {
    world,
    bus,
    entities,
    damage,
    manager,
    projectiles,
    player,
    jam,
    steps,
    spawn,
    hit,
    hp,
    now: () => time,
  };
}

const ally = (id: number, extra: Partial<AllyView> = {}): AllyView => ({
  id,
  position: { x: 0, y: 0, z: 0 },
  health: 50,
  maxHealth: 50,
  boss: false,
  chestY: 1,
  defId: 'helixGuard',
  kind: 'gunner',
  ...extra,
});

describe('dane (B-Z15)', () => {
  it('pięciu wrogów wsparcia i wieżyczka Inżyniera przechodzą schemat', () => {
    expect(enemySchema.parse(warden).shieldAlly?.variant).toBe('bubble');
    expect(enemySchema.parse(signaler).aura?.radiusM).toBe(8);
    expect(enemySchema.parse(caller).summonAllies?.maxAlive).toBe(4);
    expect(enemySchema.parse(engineer).deployTurret?.deployS).toBe(2.5);
    expect(enemySchema.parse(shieldDrone).shieldAlly?.variant).toBe('screen');
    expect(enemySchema.parse(engineerTurret).kind).toBe('turret');
    for (const raw of [warden, signaler, caller, engineer, shieldDrone])
      expect(raw.requiresCompany).toBe(true);
  });

  it('bloki wsparcia trafiają tylko do właściwych archetypów', () => {
    expect(
      enemySchema.safeParse({ ...gunner, shieldAlly: warden.shieldAlly })
        .success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...warden, shieldAlly: shieldDrone.shieldAlly })
        .success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...gunner, aura: signaler.aura }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...warden, shieldAlly: undefined }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({
        ...engineer,
        deployTurret: { ...engineer.deployTurret, minRangeM: 20 },
      }).success,
    ).toBe(false);
  });

  it('pule: Osłaniacz, Dron-tarcza, Wzywacz, Inżynier w Bulwarze, Sygnalista w Kurogane', () => {
    for (const id of ['warden', 'shieldDrone', 'caller', 'engineer']) {
      expect(bulwar.threat.pools.combat).toHaveProperty(id);
      expect(bulwar.threat.unlockLayer).toHaveProperty(id);
    }
    expect(kurogane.threat.pools.combat).toHaveProperty('signaler');
  });
});

describe('Osłaniacz: tarcza przez DamageSystem', () => {
  function scene() {
    const a = setup();
    const w = a.spawn('warden', 0, 4);
    const guard = a.spawn('helixGuard', 3, 5);
    return { a, w, guard };
  }

  it('po zapowiedzi nakłada tarczę, która pochłania shieldHp obrażeń od gracza i znika', () => {
    const { a, w, guard } = scene();
    const events: string[] = [];
    a.bus.on('enemy_shielded', (e) => {
      if (e.sourceId === w.id && e.id === guard.id)
        events.push(`on:${e.amount}`);
    });
    a.bus.on('enemy_shield_down', (e) => events.push(`down:${e.reason}`));
    a.steps(30);
    expect(events).toEqual([]);
    a.steps(60);
    expect(events).toEqual(['on:60']);
    expect(w.current.support?.shield?.target).toBe(guard.id);
    const before = a.hp(guard.id).current;
    a.hit(guard.id, 40);
    expect(a.hp(guard.id).current).toBe(before);
    expect(a.manager.support.shieldOn(guard.id)?.hp).toBeCloseTo(20, 6);
    // 20 pochłonięte, reszta 15 wchodzi w HP.
    a.hit(guard.id, 35);
    expect(a.hp(guard.id).current).toBeCloseTo(before - 15, 6);
    expect(events).toEqual(['on:60', 'down:broken']);
    expect(a.manager.support.shieldOn(guard.id)).toBeUndefined();
    a.hit(guard.id, 5);
    expect(a.hp(guard.id).current).toBeCloseTo(before - 20, 6);
  });

  it('nie pochłania obrażeń spoza drużyny gracza ani statusów', () => {
    const { a, guard } = scene();
    a.steps(90);
    const shield = a.manager.support.shieldOn(guard.id)!;
    const before = a.hp(guard.id).current;
    a.damage.deal(guard.id, { source: null, amount: 10, tags: ['#hazard'] });
    a.damage.deal(guard.id, {
      source: a.player,
      amount: 10,
      tags: ['#fire', '#status'],
    });
    expect(shield.hp).toBe(60);
    expect(a.hp(guard.id).current).toBeCloseTo(before - 20, 6);
  });

  it('śmierć Osłaniacza zdejmuje tarczę natychmiast', () => {
    const { a, w, guard } = scene();
    const down: string[] = [];
    a.bus.on('enemy_shield_down', (e) => down.push(e.reason));
    a.steps(90);
    expect(a.manager.support.shieldOn(guard.id)).toBeDefined();
    a.hit(w.id, 9999);
    expect(a.manager.support.shieldOn(guard.id)).toBeUndefined();
    expect(down).toEqual(['sourceDied']);
    const before = a.hp(guard.id).current;
    a.hit(guard.id, 10);
    expect(a.hp(guard.id).current).toBeCloseTo(before - 10, 6);
  });

  it('po wyczerpaniu tarczy czeka cooldownS, potem nakłada nową', () => {
    const { a, guard } = scene();
    const granted: number[] = [];
    a.bus.on('enemy_shielded', () => granted.push(a.now()));
    a.steps(90);
    a.hit(guard.id, 80);
    const broke = a.now();
    a.steps(60 * 4);
    expect(granted).toHaveLength(1);
    a.steps(60 * 4);
    expect(granted).toHaveLength(2);
    expect(granted[1]! - broke).toBeGreaterThanOrEqual(6);
  });

  it('wybór celu: najbliższy albo najsilniejszy w zasięgu, bez bossów, siebie i osłoniętych', () => {
    const origin = { x: 0, y: 1.5, z: 0 };
    const me = { id: 1, defId: 'warden' };
    const near = ally(2, { position: { x: 3, y: 0, z: 0 } });
    const strong = ally(3, {
      position: { x: 8, y: 0, z: 0 },
      maxHealth: 200,
    });
    const boss = ally(4, { position: { x: 1, y: 0, z: 0 }, boss: true });
    const far = ally(5, { position: { x: 30, y: 0, z: 0 }, maxHealth: 900 });
    const other = ally(6, {
      position: { x: 2, y: 0, z: 0 },
      defId: 'warden',
      kind: 'support',
    });
    const all = [near, strong, boss, far, other];
    const params = { rangeM: 10, target: 'nearest' as const };
    expect(pickShieldTarget(me, origin, all, params, () => false)?.id).toBe(2);
    expect(
      pickShieldTarget(
        me,
        origin,
        all,
        { ...params, target: 'strongest' },
        () => false,
      )?.id,
    ).toBe(3);
    expect(
      pickShieldTarget(me, origin, all, params, (id) => id === 2)?.id,
    ).toBe(3);
  });
});

describe('Dron-tarcza: panel między sojusznikiem a graczem', () => {
  function scene() {
    const a = setup();
    const guard = a.spawn('helixGuard', 0, 0);
    const drone = a.spawn('shieldDrone', 4, 3);
    return { a, guard, drone };
  }

  it('zajmuje punkt standoffM przed sojusznikiem na linii do gracza i trzyma wysokość piersi', () => {
    const { a, guard, drone } = scene();
    a.steps(60 * 6);
    const p = drone.current.position;
    expect(p.x).toBeCloseTo(0, 0);
    expect(p.z).toBeCloseTo(1.5, 0);
    expect(p.y).toBeCloseTo(guard.current.position.y + 1.05, 0);
    expect(drone.current.support?.screen?.anchor).toBe(guard.id);
    expect(a.manager.support.screenOf(drone.id)).toBe(guard.id);
    // Ruch gracza: panel obraca się razem z linią strzału.
    expect(
      screenPoint({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 1.5),
    ).toEqual({ x: 1.5, y: 0, z: 0 });
  });

  it('pocisk gracza na linii trafia w panel, nie w sojusznika; panel ma własne HP', () => {
    const { a, guard, drone } = scene();
    a.steps(60 * 6);
    const guardHp = a.hp(guard.id).current;
    const droneHp = a.hp(drone.id).current;
    a.projectiles.spawn({
      owner: a.player,
      team: 'player',
      origin: { x: 0, y: guard.current.position.y + 1.05, z: 14 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 80,
      damage: 10,
      tags: ['#gun'],
    });
    a.steps(60);
    expect(a.hp(guard.id).current).toBe(guardHp);
    expect(a.hp(drone.id).current).toBeLessThan(droneHp);
  });

  it('po zestrzeleniu panelu kolejny pocisk trafia sojusznika', () => {
    const { a, guard, drone } = scene();
    a.steps(60 * 6);
    a.hit(drone.id, 9999);
    a.steps(5);
    const guardHp = a.hp(guard.id).current;
    a.projectiles.spawn({
      owner: a.player,
      team: 'player',
      origin: { x: 0, y: guard.current.position.y + 1.05, z: 14 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 80,
      damage: 10,
      tags: ['#gun'],
    });
    a.steps(60);
    expect(a.hp(guard.id).current).toBeLessThan(guardHp);
    expect(a.manager.support.screenOf(drone.id)).toBeUndefined();
  });

  it('EMP wyłącza panel: opada z linii strzału i przestaje osłaniać', () => {
    const { a, guard, drone } = scene();
    a.steps(60 * 6);
    a.jam.add(drone.id);
    a.steps(60 * 3);
    expect(drone.current.support?.screen?.off).toBe(true);
    expect(drone.current.position.y).toBeLessThan(guard.current.position.y + 1);
    const guardHp = a.hp(guard.id).current;
    a.projectiles.spawn({
      owner: a.player,
      team: 'player',
      origin: { x: 0, y: guard.current.position.y + 1.25, z: 14 },
      dir: { x: 0, y: 0, z: -1 },
      speed: 80,
      damage: 10,
      tags: ['#gun'],
    });
    a.steps(60);
    expect(a.hp(guard.id).current).toBeLessThan(guardHp);
    // Po zakończeniu zakłócenia wraca na pozycję.
    a.jam.delete(drone.id);
    a.steps(60 * 5);
    expect(drone.current.support?.screen?.off).toBe(false);
    expect(drone.current.position.y).toBeGreaterThan(
      guard.current.position.y + 0.8,
    );
  });

  it('dwa drony nie osłaniają tego samego sojusznika', () => {
    const a = setup();
    a.spawn('helixGuard', 0, 0);
    a.spawn('helixGuard', 5, 0);
    const one = a.spawn('shieldDrone', 2, 3);
    const two = a.spawn('shieldDrone', 3, 3);
    a.steps(60 * 3);
    const anchors = [
      one.current.support?.screen?.anchor,
      two.current.support?.screen?.anchor,
    ];
    expect(anchors[0]).not.toBeNull();
    expect(anchors[1]).not.toBeNull();
    expect(anchors[0]).not.toBe(anchors[1]);
  });
});

describe('Sygnalista: aura przez Stats', () => {
  const params = enemySchema.parse(signaler).aura!;

  function stats(): Stats {
    return new Stats({ moveSpeed: 4 });
  }
  const view = (id: number, x: number, s: Stats, extra = {}): AllyView =>
    ally(id, { position: { x, y: 0, z: 0 }, stats: s, ...extra });

  it('wzmacnia w promieniu, usuwa po wyjściu (z histerezą) i po śmierci źródła', () => {
    const bus = new EventBus();
    const entities = new EntityRegistry(bus);
    const damage = new DamageSystem(bus, entities);
    const hub = new SupportHub(bus, damage, entities);
    const near = stats();
    const edge = stats();
    const far = stats();
    const boss = stats();
    const center = { x: 0, y: 0, z: 0 };
    const feet = hub.tickAura(7, params, center, [
      view(1, 3, near),
      view(2, 7.9, edge),
      view(3, 12, far),
      view(4, 2, boss, { boss: true }),
    ]);
    expect(feet).toHaveLength(2);
    expect(near.get('moveSpeed')).toBeCloseTo(5, 6);
    expect(attackRate(near)).toBeCloseTo(1 / 0.85, 6);
    expect(far.get('moveSpeed')).toBe(4);
    expect(boss.get('moveSpeed')).toBe(4);
    // Histereza: 8,3 m (< 8 + 0,5) zostaje, 9 m traci.
    hub.tickAura(7, params, center, [view(1, 8.3, near), view(2, 9, edge)]);
    expect(near.get('moveSpeed')).toBeCloseTo(5, 6);
    expect(edge.get('moveSpeed')).toBe(4);
    expect(attackRate(edge)).toBe(1);
    expect(edge.modifiers()).toHaveLength(0);
    // Druga aura nie dokłada się do już wzmocnionego.
    hub.tickAura(8, params, center, [view(1, 2, near)]);
    expect(near.modifiers('moveSpeed')).toHaveLength(1);
    // Śmierć źródła zdejmuje modyfikatory.
    bus.emit('enemy_killed', { id: 7, killer: null, tags: [] });
    expect(near.get('moveSpeed')).toBe(4);
    expect(near.modifiers()).toHaveLength(0);
    hub.dispose();
  });

  it('w symulacji: wrogowie w 8 m szybsi o 25%, a po zabiciu Sygnalisty wracają do normy', () => {
    const a = setup();
    const s = a.spawn('signaler', 0, 4);
    const inside = a.spawn('assaulter', 3, 5);
    const outside = a.spawn('assaulter', 30, -20);
    const base = inside.stats!.getBase('moveSpeed');
    a.steps(10);
    expect(inside.stats!.get('moveSpeed')).toBeCloseTo(base * 1.25, 6);
    expect(attackRate(inside.stats)).toBeCloseTo(1 / 0.85, 6);
    expect(outside.stats!.get('moveSpeed')).toBe(base);
    expect(s.current.support?.aura?.targets.length).toBeGreaterThanOrEqual(1);
    a.hit(s.id, 9999);
    expect(inside.stats!.get('moveSpeed')).toBe(base);
    expect(
      inside.stats!.modifiers().some((m) => m.source.startsWith('aura')),
    ).toBe(false);
  });

  it('aura skraca odnowienie Strzelca: tempo ataków rośnie o 1/cooldownMult', () => {
    const s = new Stats({ moveSpeed: 3 });
    expect(attackRate(s)).toBe(1);
    const hub = new SupportHub(
      new EventBus(),
      new DamageSystem(new EventBus(), new EntityRegistry(new EventBus())),
      new EntityRegistry(new EventBus()),
    );
    hub.tickAura(1, params, { x: 0, y: 0, z: 0 }, [
      ally(2, { stats: s, position: { x: 1, y: 0, z: 1 } }),
    ]);
    expect(1 / attackRate(s)).toBeCloseTo(0.85, 6);
    hub.dispose();
  });
});

describe('Wzywacz: przyzwanie dronów', () => {
  const cfg = enemySchema.parse(caller).summonAllies!;

  it('pierwsze wezwanie po firstDelayS + zapowiedzi, potem co intervalS, najwyżej maxAlive', () => {
    const a = setup();
    const c = a.spawn('caller', 0, 3);
    const summoned: { t: number; id: number }[] = [];
    const telegraphs: number[] = [];
    a.bus.on('enemy_summoned', (e) => {
      if (e.sourceId === c.id && e.enemyId === cfg.enemyId)
        summoned.push({ t: a.now(), id: e.id });
    });
    a.bus.on('enemy_telegraph', (e) => {
      if (e.id === c.id && e.kind === 'summon') telegraphs.push(a.now());
    });
    a.steps(60 * 4);
    expect(summoned).toHaveLength(0);
    a.steps(60 * 2);
    expect(summoned).toHaveLength(2);
    expect(telegraphs[0]!).toBeGreaterThanOrEqual(cfg.firstDelayS - 0.1);
    expect(summoned[0]!.t - telegraphs[0]!).toBeGreaterThanOrEqual(
      cfg.telegraphS - 0.05,
    );
    expect(c.current.support?.summon).toBeUndefined();
    // Drugie wezwanie po intervalS (od chwili wezwania), trzecie zablokowane przez maxAlive = 4.
    a.steps(60 * 11);
    expect(summoned).toHaveLength(2);
    a.steps(60 * 3);
    expect(summoned).toHaveLength(4);
    expect(summoned[2]!.t - summoned[0]!.t).toBeGreaterThanOrEqual(
      cfg.intervalS,
    );
    a.steps(60 * 30);
    const alive = summoned.filter((s) => {
      const hp = a.damage.health(s.id);
      return !!hp && !hp.dead;
    });
    expect(alive.length).toBeLessThanOrEqual(cfg.maxAlive);
    expect(summoned.length).toBeLessThanOrEqual(cfg.maxAlive + 2);
  });

  it('w ciasnym kącie drony wychodzą nad Wzywaczem, a nie w murze', () => {
    const a = setup();
    // Okrąg wezwania w całości wypada w ścianach szybu.
    for (const side of [-1, 1])
      for (const [x, z, hx, hz] of [
        [side * 1.4, 3, 0.7, 2.1],
        [0, 3 + side * 1.4, 2.1, 0.7],
      ] as const)
        a.world.createCollider(
          ColliderDesc.cuboid(hx, 1.5, hz)
            .setTranslation(x, 1.5, z)
            .setCollisionGroups(
              interactionGroups(CollisionGroup.World, 0xffff),
            ),
        );
    const c = a.spawn('caller', 0, 3);
    const at: number[] = [];
    a.bus.on('enemy_summoned', ({ id }) =>
      a.manager.forEach((enemy) => {
        const { x, z } = enemy.current.position;
        if (enemy.id === id) at.push(Math.hypot(x, z - 3));
      }),
    );
    a.steps(60 * 6);
    expect(c.removed).toBe(false);
    expect(at.length).toBeGreaterThan(0);
    for (const offset of at) expect(offset).toBeLessThan(0.7);
  });

  it('po zabiciu drona wezwanie uzupełnia do maxAlive, ale nie ponad', () => {
    const a = setup();
    const c = a.spawn('caller', 0, 3);
    const ids: number[] = [];
    a.bus.on('enemy_summoned', (e) => {
      if (e.sourceId === c.id) ids.push(e.id);
    });
    a.steps(60 * 20);
    expect(ids).toHaveLength(4);
    a.hit(ids[0]!, 999);
    a.hit(ids[1]!, 999);
    a.hit(ids[2]!, 999);
    a.steps(60 * 14);
    expect(ids.length).toBe(6);
    const alive = ids.filter((id) => {
      const hp = a.damage.health(id);
      return !!hp && !hp.dead;
    });
    expect(alive.length).toBeLessThanOrEqual(cfg.maxAlive);
  });

  it('zabity w zapowiedzi nie wzywa; drony po jego śmierci zostają', () => {
    const a = setup();
    const c = a.spawn('caller', 0, 3);
    const ids: number[] = [];
    a.bus.on('enemy_summoned', (e) => ids.push(e.id));
    a.steps(60 * 4 + 20);
    expect(c.current.support?.summon).toBeDefined();
    a.hit(c.id, 9999);
    a.steps(60 * 3);
    expect(ids).toHaveLength(0);
    // Drugi Wzywacz: drony przeżywają jego śmierć.
    const d = a.spawn('caller', 5, 3);
    const more: number[] = [];
    a.bus.on('enemy_summoned', (e) => more.push(e.id));
    a.steps(60 * 6);
    expect(more).toHaveLength(2);
    a.hit(d.id, 9999);
    a.steps(10);
    for (const id of more) expect(a.hp(id).dead).toBe(false);
  });
});

describe('Inżynier: stawianie wieżyczki', () => {
  const cfg = enemySchema.parse(engineer).deployTurret!;
  const turrets = (a: ReturnType<typeof setup>) => {
    const found: number[] = [];
    a.manager.forEach((e) => {
      if (e.definition.id === cfg.turretId && !e.removed) found.push(e.id);
    });
    return found;
  };

  it('widząc gracza z 8–15 m rozkłada wieżyczkę po deployS i nie więcej niż jedną', () => {
    const a = setup();
    const e = a.spawn('engineer', 0, 5);
    a.steps(30);
    expect(e.current.support?.deploy).toBeDefined();
    expect(e.current.support!.deploy!.progress).toBeLessThan(0.5);
    a.steps(60 * 2);
    expect(turrets(a)).toHaveLength(0);
    a.steps(60 * 1);
    expect(turrets(a)).toHaveLength(1);
    expect(e.current.support?.deploy).toBeUndefined();
    a.steps(60 * 20);
    expect(turrets(a)).toHaveLength(1);
  });

  it('nie stawia poza zasięgiem 8–15 m od gracza', () => {
    const a = setup(40);
    a.spawn('engineer', 0, 5);
    a.steps(60 * 5);
    expect(turrets(a)).toHaveLength(0);
  });

  it('obrażenia ≥ 20% HP przerywają stawianie i zerują postęp', () => {
    const a = setup();
    const e = a.spawn('engineer', 0, 5);
    a.steps(90);
    const progress = e.current.support!.deploy!.progress;
    expect(progress).toBeGreaterThan(0.4);
    const limit = cfg.interruptDamageFrac * a.hp(e.id).max;
    a.hit(e.id, limit - 1);
    a.steps(2);
    expect(e.current.support?.deploy).toBeDefined();
    a.hit(e.id, 2);
    a.steps(2);
    expect(e.current.support?.deploy).toBeUndefined();
    expect(turrets(a)).toHaveLength(0);
    const interruptedAt = a.now();
    // Od zera: wieżyczka dopiero po ogłuszeniu i pełnym deployS.
    a.steps(60 * 2);
    expect(turrets(a)).toHaveLength(0);
    a.steps(60 * 3);
    expect(turrets(a)).toHaveLength(1);
    expect(a.now() - interruptedAt).toBeGreaterThanOrEqual(
      cfg.deployS + cfg.interruptStunS - 0.2,
    );
  });

  it('zabity w trakcie stawiania nie zostawia wieżyczki', () => {
    const a = setup();
    const e = a.spawn('engineer', 0, 5);
    a.steps(90);
    a.hit(e.id, 9999);
    a.steps(60 * 5);
    expect(turrets(a)).toHaveLength(0);
  });

  it('po zniszczeniu wieżyczki stawia kolejną dopiero po cooldownS', () => {
    const a = setup();
    a.spawn('engineer', 0, 5);
    a.steps(60 * 4);
    const first = turrets(a);
    expect(first).toHaveLength(1);
    a.hit(first[0]!, 9999);
    a.steps(60 * 3);
    expect(turrets(a)).toHaveLength(0);
    a.steps(60 * 10);
    expect(turrets(a).length).toBe(1);
  });
});

describe('Wsparcie: wspólne zasady', () => {
  it('trzyma się z tyłu i ucieka od gracza bliżej niż panicRangeM', () => {
    const a = setup();
    const s = a.spawn('warden', 0, 14);
    a.steps(120);
    const here = s.current.position;
    expect(Math.hypot(here.x - 0, here.z - 16)).toBeGreaterThan(
      warden.support.panicRangeM,
    );
    expect(s.current.speed).toBeGreaterThan(0);
  });

  it('wszyscy wspierający mają requiresCompany i wchodzą do fal areny', async () => {
    const waves = (await import('../../src/data/waves/arena.json')).default;
    const used = new Set<string>();
    for (const wave of waves.waves)
      for (const group of wave.groups) used.add(group.enemy);
    for (const id of [
      'warden',
      'shieldDrone',
      'signaler',
      'caller',
      'engineer',
    ])
      expect(used.has(id), id).toBe(true);
  });
});
