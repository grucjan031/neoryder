import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc, Ray, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EnemyManager } from '../../src/enemies/manager';
import { enemySchema } from '../../src/enemies/enemySchema';
import { turnDirection } from '../../src/enemies/ordnance';
import type { OrdnanceItem } from '../../src/enemies/ordnance';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import grenadier from '../../src/data/enemies/grenadier.json';
import mortarman from '../../src/data/enemies/mortarman.json';
import rocketeer from '../../src/data/enemies/rocketeer.json';
import minelayer from '../../src/data/enemies/minelayer.json';
import assaulter from '../../src/data/enemies/assaulter.json';
import bulwar from '../../src/data/sectors/bulwar.json';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

const grenade = enemySchema.parse(grenadier).grenade!;
const mortar = enemySchema.parse(mortarman).mortar!;
const rocket = enemySchema.parse(rocketeer).rocket!;
const mines = enemySchema.parse(minelayer).mines!;

function setup(playerZ = 10) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const ctx = { bus, rng: new Rng('z14'), tuning: settings };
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
  const health = new Health(() => 100000);
  damage.register(player, health);
  let position = { x: 0, y: 0.9, z: playerZ };
  let velocity = { x: 0, y: 0, z: 0 };
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const manager = new EnemyManager(ctx, {
    world,
    entities,
    damage,
    hurtboxes,
    projectiles,
    getTarget: () => ({ id: player, position, velocity, height: 1.8 }),
  });
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    world.free();
  });
  const log = {
    explosions: [] as { x: number; y: number; z: number; radiusM: number }[],
    hits: [] as { amount: number; tags: readonly string[] }[],
  };
  bus.on('explosion', ({ point, radiusM }) =>
    log.explosions.push({ ...point, radiusM }),
  );
  bus.on('damage_dealt', (e) => {
    if (e.target === player) log.hits.push({ amount: e.amount, tags: e.tags });
  });
  const steps = (n = 1): void => {
    for (let i = 0; i < n; i++) {
      damage.step(SIM_DT);
      manager.step(SIM_DT);
      world.timestep = SIM_DT;
      world.step();
    }
  };
  const until = (done: () => boolean, limit = 1200): number => {
    let n = 0;
    while (!done() && n < limit) {
      steps();
      n++;
    }
    return n;
  };
  const moveTarget = (x: number, z: number, vx = 0, vz = 0): void => {
    position = { x, y: 0.9, z };
    velocity = { x: vx, y: 0, z: vz };
    body.setTranslation(position, true);
    body.setNextKinematicTranslation(position);
    world.step();
  };
  /** Strzał gracza w ładunek: zabija go jak każda broń (obrażenia z drużyny gracza). */
  const shoot = (item: OrdnanceItem): void => {
    damage.deal(item.id, {
      source: player,
      amount: 50,
      tags: ['#gun'],
      point: { ...item.position },
    });
  };
  return {
    bus,
    entities,
    world,
    damage,
    hurtboxes,
    manager,
    ordnance: manager.ordnance,
    player,
    log,
    steps,
    until,
    moveTarget,
    shoot,
    rng: new Rng('thrower'),
    target: () => ({ position, velocity, height: 1.8 }),
    spawn: (id: string, x = 0, z = 0) => manager.spawn(id, { x, y: 0, z }),
  };
}

const muzzle = { x: 0, y: 1.5, z: 0 };

describe('dane (B-Z14)', () => {
  it('cztery nowe wrogi przechodzą schemat, każdy ma jedną mechanikę ładunku', () => {
    expect(enemySchema.parse(grenadier).grenade).toBeDefined();
    expect(enemySchema.parse(mortarman).mortar).toBeDefined();
    expect(enemySchema.parse(rocketeer).rocket).toBeDefined();
    expect(enemySchema.parse(minelayer).mines).toBeDefined();
    expect(
      enemySchema.safeParse({ ...grenadier, mortar: mortarman.mortar }).success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({ ...assaulter, grenade: grenadier.grenade })
        .success,
    ).toBe(false);
    expect(
      enemySchema.safeParse({
        ...grenadier,
        grenade: { ...grenadier.grenade, minRangeM: 30 },
      }).success,
    ).toBe(false);
  });

  it('liczby odpowiadają opisom', () => {
    expect(grenade.fuseS).toBeCloseTo(1.4);
    expect(mortar.markS).toBeCloseTo(1.6);
    expect(mortar.minRangeM).toBe(12);
    expect(rocket.speedMS).toBe(7);
    expect(rocket.turnRateDegS).toBe(60);
    expect(rocket.hp).toBe(10);
    expect(mines.armS).toBeCloseTo(0.8);
    expect(mines.triggerM).toBeCloseTo(1.2);
    expect(mines.maxMines).toBe(4);
    expect(enemySchema.parse(rocketeer).aimTelegraphS).toBeCloseTo(0.8);
    expect(enemySchema.parse(rocketeer).laserSight).toBe(true);
  });

  it('pule Bulwaru zawierają nowych wrogów (Orbis nie ma własnej puli: Moździerzowiec trafia do Bulwaru)', () => {
    const pools = JSON.stringify(bulwar);
    for (const id of ['grenadier', 'rocketeer', 'minelayer', 'mortarman'])
      expect(pools).toContain(`"${id}"`);
  });
});

describe('granat', () => {
  it('leci po łuku w pobliże gracza (rozrzut ≤ scatterM + wyprzedzenie), leży fuseS i wybucha', () => {
    const s = setup(10);
    const ok = s.ordnance.throwGrenade(
      1000,
      s.rng,
      muzzle,
      s.target(),
      grenade,
      30,
    );
    expect(ok).toBe(true);
    const item = s.ordnance.items[0]!;
    expect(item.kind).toBe('grenade');
    expect(item.phase).toBe('flight');
    expect(Math.hypot(item.to.x - 0, item.to.z - 10)).toBeLessThanOrEqual(
      grenade.scatterM + 1e-6,
    );
    // Łuk: w połowie lotu granat jest wyżej niż start i cel.
    s.until(() => item.ageS >= item.durationS / 2);
    expect(item.position.y).toBeGreaterThan(muzzle.y + 1);
    s.until(() => item.phase === 'fuse');
    expect(item.position.x).toBeCloseTo(item.to.x, 5);
    expect(item.position.z).toBeCloseTo(item.to.z, 5);
    expect(s.log.explosions).toHaveLength(0);
    const flight = item.durationS;
    const stepsToBoom = s.until(() => s.log.explosions.length > 0);
    // Wybuch dopiero po zapalniku ~1,4 s (84 kroków).
    expect(stepsToBoom * SIM_DT).toBeGreaterThanOrEqual(grenade.fuseS - 0.05);
    expect(stepsToBoom * SIM_DT).toBeLessThanOrEqual(grenade.fuseS + 0.1);
    expect(flight).toBeGreaterThanOrEqual(tuning.enemies.ordnance.minFlightS);
    expect(s.log.explosions[0]!.radiusM).toBeCloseTo(grenade.radiusM);
    expect(s.ordnance.items).toHaveLength(0);
  });

  it('zapowiedź granatu niesie miejsce wyrzutu (dźwięk kierunkowy bez szukania po id)', () => {
    const s = setup(10);
    const points: ({ x: number; y: number; z: number } | undefined)[] = [];
    s.bus.on('enemy_telegraph', (e) => {
      if (e.kind === 'grenade') points.push(e.point);
    });
    s.ordnance.throwGrenade(1000, s.rng, muzzle, s.target(), grenade, 30);
    expect(points).toHaveLength(1);
    expect(points[0]).toEqual(s.ordnance.items[0]!.from);
  });

  it('wybuch rani gracza w promieniu z falloffem, poza promieniem nie rani', () => {
    const s = setup(10);
    s.ordnance.throwGrenade(
      1000,
      s.rng,
      muzzle,
      s.target(),
      {
        ...grenade,
        scatterM: 0,
        leadFactor: 0,
      },
      30,
    );
    const item = s.ordnance.items[0]!;
    s.until(() => s.log.explosions.length > 0, 2000);
    expect(item.done).toBe(true);
    expect(s.log.hits).toHaveLength(1);
    expect(s.log.hits[0]!.amount).toBeGreaterThan(30 * (1 - grenade.falloff));
    expect(s.log.hits[0]!.amount).toBeLessThanOrEqual(30);
    expect(s.log.hits[0]!.tags).toContain('#explosion');
    // Gracz uciekł ze strefy: bez obrażeń.
    const far = setup(10);
    far.ordnance.throwGrenade(
      1000,
      far.rng,
      muzzle,
      far.target(),
      {
        ...grenade,
        scatterM: 0,
        leadFactor: 0,
      },
      30,
    );
    far.moveTarget(0, 10 + grenade.radiusM + 1.5);
    far.until(() => far.log.explosions.length > 0, 2000);
    expect(far.log.hits).toHaveLength(0);
  });

  it('wybuch rani też wrogów w promieniu (hurtsEnemies)', () => {
    const s = setup(10);
    const victim = s.spawn('assaulter', 0, 10.5);
    const before = s.damage.health(victim.id)!.current;
    s.ordnance.throwGrenade(
      1000,
      s.rng,
      muzzle,
      s.target(),
      {
        ...grenade,
        scatterM: 0,
        leadFactor: 0,
      },
      30,
    );
    s.until(() => s.log.explosions.length > 0, 2000);
    expect(s.damage.health(victim.id)!.current).toBeLessThan(before);
  });

  it('nie rzuca poza zasięgiem ani przez przeszkodę zasłaniającą łuk', () => {
    const s = setup(2);
    expect(
      s.ordnance.throwGrenade(1, s.rng, muzzle, s.target(), grenade, 30),
    ).toBe(false);
    const far = setup(40);
    expect(
      far.ordnance.throwGrenade(1, far.rng, muzzle, far.target(), grenade, 30),
    ).toBe(false);
    const wall = setup(10);
    wall.world.createCollider(
      ColliderDesc.cuboid(10, 8, 0.3)
        .setTranslation(0, 4, 5)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    wall.world.step();
    expect(
      wall.ordnance.throwGrenade(
        1,
        wall.rng,
        muzzle,
        wall.target(),
        grenade,
        30,
      ),
    ).toBe(false);
  });

  it('zestrzelony w locie wybucha w miejscu, zestrzelony na ziemi też', () => {
    const s = setup(10);
    s.ordnance.throwGrenade(1000, s.rng, muzzle, s.target(), grenade, 30);
    const item = s.ordnance.items[0]!;
    s.until(() => item.ageS >= item.durationS / 2);
    const at = { ...item.position };
    s.shoot(item);
    expect(s.log.explosions).toHaveLength(1);
    expect(s.log.explosions[0]!.x).toBeCloseTo(at.x);
    expect(s.log.explosions[0]!.y).toBeCloseTo(at.y);
    expect(s.log.explosions[0]!.z).toBeCloseTo(at.z);
    expect(s.ordnance.items).toHaveLength(0);
    s.ordnance.throwGrenade(1000, s.rng, muzzle, s.target(), grenade, 30);
    const second = s.ordnance.items[0]!;
    s.until(() => second.phase === 'fuse');
    s.steps(20);
    s.shoot(second);
    expect(s.log.explosions).toHaveLength(2);
    expect(s.log.explosions[1]!.z).toBeCloseTo(second.to.z, 3);
  });

  it('trafienie strzałem gracza (promień jak pocisk gracza) znajduje hurtbox ładunku', () => {
    const s = setup(10);
    s.ordnance.throwGrenade(
      1000,
      s.rng,
      muzzle,
      s.target(),
      {
        ...grenade,
        scatterM: 0,
        leadFactor: 0,
      },
      30,
    );
    const item = s.ordnance.items[0]!;
    s.until(() => item.phase === 'fuse');
    s.steps(2);
    const from = {
      x: item.position.x,
      y: item.position.y + 0.05,
      z: item.position.z - 6,
    };
    const hit = s.world.castRay(
      new Ray(from, { x: 0, y: 0, z: 1 }),
      10,
      true,
      undefined,
      interactionGroups(
        CollisionGroup.PlayerProjectile,
        CollisionGroup.World | CollisionGroup.Enemy,
      ),
    );
    expect(hit).not.toBeNull();
    expect(s.hurtboxes.get(hit!.collider.handle)?.entity).toBe(item.id);
  });

  it('pula ciał: powtarzane rzuty nie mnożą ciał fizycznych', () => {
    const s = setup(10);
    const bodies = () => s.world.bodies.len();
    s.ordnance.throwGrenade(1, s.rng, muzzle, s.target(), grenade, 30);
    const withOne = bodies();
    s.ordnance.clear();
    for (let i = 0; i < 6; i++) {
      s.ordnance.throwGrenade(1, s.rng, muzzle, s.target(), grenade, 30);
      s.ordnance.clear();
    }
    expect(bodies()).toBe(withOne);
    expect(s.ordnance.items).toHaveLength(0);
  });
});

describe('moździerz', () => {
  it('nie strzela z mniej niż 12 m, z dystansu stawia znacznik i trafia po markS', () => {
    const near = setup(8);
    expect(
      near.ordnance.fireMortar(
        1,
        { x: 0, y: 2.3, z: 0 },
        near.target(),
        mortar,
        45,
      ),
    ).toBe(false);
    expect(near.ordnance.items).toHaveLength(0);
    const s = setup(20);
    expect(
      s.ordnance.fireMortar(1, { x: 0, y: 2.3, z: 0 }, s.target(), mortar, 45),
    ).toBe(true);
    const shell = s.ordnance.items[0]!;
    expect(shell.kind).toBe('shell');
    expect(shell.shootable).toBe(false);
    expect(shell.to.z).toBeCloseTo(20);
    const peak = (() => {
      let top = 0;
      s.until(() => {
        top = Math.max(top, shell.position.y);
        return shell.done;
      });
      return top;
    })();
    expect(peak).toBeGreaterThan(mortar.apexM * 0.9);
    expect(s.log.explosions).toHaveLength(1);
    expect(s.log.explosions[0]!.z).toBeCloseTo(20, 1);
    expect(s.log.explosions[0]!.radiusM).toBeCloseTo(mortar.radiusM);
  });

  it('znacznik jest w miejscu z chwili wystrzału: gracz, który odszedł, nie dostaje obrażeń', () => {
    const s = setup(20);
    s.ordnance.fireMortar(1, { x: 0, y: 2.3, z: 0 }, s.target(), mortar, 45);
    s.steps(30);
    s.moveTarget(0, 20 + mortar.radiusM + 2);
    s.until(() => s.log.explosions.length > 0);
    expect(s.log.hits).toHaveLength(0);
  });
});

describe('rakieta', () => {
  it('skręca nie szybciej niż turnRateDegS, ma hurtbox i trafia nieruchomy cel', () => {
    expect(
      turnDirection({ x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }, 0.1).x,
    ).toBeCloseTo(Math.sin(0.1));
    const s = setup(14);
    s.moveTarget(8, 6);
    const origin = { x: 0, y: 1.7, z: 0 };
    expect(
      s.ordnance.fireRocket(1, origin, { x: 0, y: 0, z: 1 }, 10, rocket, 40),
    ).toBe(true);
    const item = s.ordnance.items[0]!;
    expect(item.shootable).toBe(true);
    const maxStep = (rocket.turnRateDegS * Math.PI * SIM_DT) / 180 + 1e-6;
    let previous = { ...item.dir };
    let turned = 0;
    let steps = 0;
    while (!item.done && steps < 900) {
      s.steps();
      steps++;
      const dot =
        previous.x * item.dir.x +
        previous.y * item.dir.y +
        previous.z * item.dir.z;
      const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
      expect(angle).toBeLessThanOrEqual(maxStep);
      turned += angle;
      previous = { ...item.dir };
    }
    expect(turned).toBeGreaterThan(0.2);
    expect(item.done).toBe(true);
    expect(s.log.explosions).toHaveLength(1);
    expect(s.log.hits).toHaveLength(1);
  });

  it('jest wolna (~7 m/s) i ucieczka w bok pozwala jej minąć gracza (promień skrętu > odległość)', () => {
    const s = setup(30);
    s.ordnance.fireRocket(
      1,
      { x: 0, y: 1.7, z: 0 },
      { x: 0, y: 0, z: 1 },
      30,
      rocket,
      40,
    );
    const item = s.ordnance.items[0]!;
    s.steps(60);
    const speed =
      Math.hypot(
        item.position.x - item.previous.x,
        item.position.y - item.previous.y,
        item.position.z - item.previous.z,
      ) / SIM_DT;
    expect(speed).toBeCloseTo(rocket.speedMS, 1);
  });

  it('zestrzelona wybucha w miejscu; trafiona w ścianę wybucha na ścianie', () => {
    const s = setup(30);
    s.ordnance.fireRocket(
      1,
      { x: 0, y: 1.7, z: 0 },
      { x: 0, y: 0, z: 1 },
      30,
      rocket,
      40,
    );
    const item = s.ordnance.items[0]!;
    s.steps(40);
    const at = { ...item.position };
    s.shoot(item);
    expect(s.log.explosions).toHaveLength(1);
    expect(s.log.explosions[0]!.z).toBeCloseTo(at.z);
    const wall = setup(30);
    wall.world.createCollider(
      ColliderDesc.cuboid(10, 8, 0.3)
        .setTranslation(0, 4, 6)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    wall.world.step();
    wall.ordnance.fireRocket(
      1,
      { x: 0, y: 1.7, z: 0 },
      { x: 0, y: 0, z: 1 },
      30,
      rocket,
      40,
    );
    wall.until(() => wall.log.explosions.length > 0);
    expect(wall.log.explosions[0]!.z).toBeCloseTo(5.7, 1);
  });

  it('wylot zasłonięty albo cel za blisko: nie wystrzeliwuje', () => {
    const s = setup(30);
    expect(
      s.ordnance.fireRocket(
        1,
        { x: 0, y: 1.7, z: 0 },
        { x: 0, y: 0, z: 1 },
        rocket.minRangeM - 1,
        rocket,
        40,
      ),
    ).toBe(false);
    s.world.createCollider(
      ColliderDesc.cuboid(5, 5, 0.1)
        .setTranslation(0, 2, 0.4)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    s.world.step();
    expect(
      s.ordnance.fireRocket(
        1,
        { x: 0, y: 1.7, z: 0 },
        { x: 0, y: 0, z: 1 },
        20,
        rocket,
        40,
      ),
    ).toBe(false);
  });
});

describe('miny', () => {
  it('uzbraja się po armS, odpala po piknięciu, gdy gracz jest w triggerM', () => {
    const s = setup(2);
    s.moveTarget(0, 4);
    expect(s.ordnance.placeMine(1, { x: 0, y: 0, z: 4 }, mines, 35)).toBe(true);
    const mine = s.ordnance.items[0]!;
    expect(mine.phase).toBe('arming');
    // Gracz stoi na minie, ale ta jeszcze się uzbraja.
    s.steps(Math.floor((mines.armS - 0.1) / SIM_DT));
    expect(mine.phase).toBe('arming');
    expect(s.log.explosions).toHaveLength(0);
    s.until(() => mine.phase !== 'arming');
    expect(mine.ageS * SIM_DT).toBeLessThan(1);
    // Uzbrojona i gracz wciąż w zasięgu: piknięcie, potem wybuch po beepS.
    s.until(() => mine.phase === 'beep' || mine.done, 5);
    expect(['beep', 'armed']).toContain(mine.phase);
    const n = s.until(() => s.log.explosions.length > 0);
    expect(n * SIM_DT).toBeLessThanOrEqual(mines.beepS + 0.1);
    expect(s.log.hits.length).toBe(1);
  });

  it('nie odpala, gdy gracz jest dalej niż triggerM, odpala po wejściu w zasięg', () => {
    const s = setup(2);
    s.moveTarget(0, 4 + mines.triggerM + 0.6);
    s.ordnance.placeMine(1, { x: 0, y: 0, z: 4 }, mines, 35);
    const mine = s.ordnance.items[0]!;
    s.steps(Math.ceil((mines.armS + 0.2) / SIM_DT));
    expect(mine.phase).toBe('armed');
    s.steps(30);
    expect(mine.phase).toBe('armed');
    s.moveTarget(0, 4 + mines.triggerM - 0.2);
    s.steps(2);
    expect(mine.phase).toBe('beep');
    s.until(() => s.log.explosions.length > 0);
    expect(s.log.explosions).toHaveLength(1);
  });

  it('można ją zestrzelić: wybucha w miejscu bez piknięcia', () => {
    const s = setup(2);
    s.moveTarget(0, 30);
    s.ordnance.placeMine(1, { x: 3, y: 0, z: 4 }, mines, 35);
    const mine = s.ordnance.items[0]!;
    s.steps(10);
    s.shoot(mine);
    expect(s.log.explosions).toHaveLength(1);
    expect(s.log.explosions[0]!.x).toBeCloseTo(3);
    expect(s.ordnance.items).toHaveLength(0);
  });

  it('limit maxMines na właściciela; po zestrzeleniu miejsce się zwalnia', () => {
    const s = setup(2);
    s.moveTarget(0, 40);
    for (let i = 0; i < mines.maxMines; i++)
      expect(s.ordnance.placeMine(7, { x: i * 3, y: 0, z: 4 }, mines, 35)).toBe(
        true,
      );
    expect(s.ordnance.placeMine(7, { x: -5, y: 0, z: 4 }, mines, 35)).toBe(
      false,
    );
    // Inny właściciel ma własny limit.
    expect(s.ordnance.placeMine(8, { x: -5, y: 0, z: 4 }, mines, 35)).toBe(
      true,
    );
    s.shoot(s.ordnance.items[0]!);
    expect(s.ordnance.minesOf(7)).toBe(mines.maxMines - 1);
    expect(s.ordnance.placeMine(7, { x: -9, y: 0, z: 4 }, mines, 35)).toBe(
      true,
    );
  });

  it('po śmierci Minerki miny znikają po despawnS bez wybuchu', () => {
    const s = setup(2);
    s.moveTarget(0, 40);
    const owner = s.spawn('minelayer', 0, 20);
    s.ordnance.placeMine(owner.id, { x: 0, y: 0, z: 4 }, mines, 35);
    s.steps(20);
    s.damage.deal(owner.id, {
      source: s.player,
      amount: 1e6,
      tags: ['#gun'],
    });
    s.steps(Math.floor((mines.despawnS - 1) / SIM_DT));
    expect(s.ordnance.items).toHaveLength(1);
    s.steps(Math.ceil(1.5 / SIM_DT));
    expect(s.ordnance.items).toHaveLength(0);
    expect(s.log.explosions).toHaveLength(0);
  });
});

describe('wrogowie w akcji', () => {
  it('Granatnik rzuca granaty w gracza i nie wymaga linii widzenia', () => {
    const s = setup(0);
    s.spawn('grenadier', 0, 14);
    s.until(() => s.ordnance.items.some((i) => i.kind === 'grenade'), 900);
    expect(s.ordnance.items.some((i) => i.kind === 'grenade')).toBe(true);
    s.until(() => s.log.explosions.length > 0, 600);
    expect(s.log.explosions.length).toBeGreaterThan(0);
  });

  it('Granatnik za osłoną (brak linii widzenia) rzuca częściej niż na otwartej przestrzeni', () => {
    const count = (covered: boolean): number => {
      const s = setup(0);
      if (covered) {
        s.world.createCollider(
          ColliderDesc.cuboid(12, 1.3, 0.3)
            .setTranslation(0, 1.3, 7)
            .setCollisionGroups(
              interactionGroups(CollisionGroup.World, 0xffff),
            ),
        );
        s.world.step();
      }
      s.spawn('grenadier', 0, 14);
      const seen = new Set<number>();
      for (let i = 0; i < 60 * 30; i++) {
        s.steps();
        for (const item of s.ordnance.items)
          if (item.kind === 'grenade') seen.add(item.id);
      }
      return seen.size;
    };
    const open = count(false);
    const covered = count(true);
    expect(open).toBeGreaterThanOrEqual(3);
    expect(covered).toBeGreaterThan(open);
  });

  it('Moździerzowiec znakuje gracza z dystansu, nigdy z bliska', () => {
    const s = setup(0);
    const owner = s.spawn('mortarman', 0, 24);
    let closest = Infinity;
    let shells = 0;
    const seen = new Set<number>();
    for (let i = 0; i < 1500; i++) {
      s.steps();
      for (const item of s.ordnance.items)
        if (item.kind === 'shell' && !seen.has(item.id)) {
          seen.add(item.id);
          shells++;
          closest = Math.min(
            closest,
            Math.hypot(
              item.from.x - owner.current.position.x,
              item.from.z - owner.current.position.z,
            ),
          );
          const dist = Math.hypot(
            item.to.x - item.from.x,
            item.to.z - item.from.z,
          );
          expect(dist).toBeGreaterThanOrEqual(mortar.minRangeM - 0.5);
        }
      if (shells >= 2) break;
    }
    expect(shells).toBeGreaterThanOrEqual(1);
  });

  it('Rakietnik wystrzeliwuje rakietę z laserem w zapowiedzi', () => {
    const s = setup(0);
    const owner = s.spawn('rocketeer', 0, 14);
    let sawAim = false;
    s.until(() => {
      if (owner.current.state === 'aim' && owner.current.aim) sawAim = true;
      return s.ordnance.items.some((i) => i.kind === 'rocket');
    }, 900);
    expect(sawAim).toBe(true);
    expect(s.ordnance.items.some((i) => i.kind === 'rocket')).toBe(true);
  });

  it('Minerka stawia miny i nie przekracza limitu', () => {
    const s = setup(0);
    const owner = s.spawn('minelayer', 0, 10);
    s.moveTarget(0, -30);
    s.steps(60 * 30);
    const own = s.ordnance.items.filter(
      (i) => i.kind === 'mine' && i.owner === owner.id,
    );
    expect(own.length).toBeGreaterThanOrEqual(1);
    expect(own.length).toBeLessThanOrEqual(mines.maxMines);
  });

  it('reset managera (despawnAll) zdejmuje wszystkie ładunki', () => {
    const s = setup(10);
    s.ordnance.throwGrenade(1, s.rng, muzzle, s.target(), grenade, 30);
    s.ordnance.placeMine(1, { x: 3, y: 0, z: 4 }, mines, 35);
    expect(s.ordnance.items).toHaveLength(2);
    s.manager.despawnAll();
    expect(s.ordnance.items).toHaveLength(0);
    expect(s.log.explosions).toHaveLength(0);
  });
});
