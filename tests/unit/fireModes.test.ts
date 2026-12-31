import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { World } from '@dimforge/rapier3d-compat';
import { ImplantSystem } from '../../src/progression/implants';
import { EventBus } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import {
  initPhysics,
  CollisionGroup,
  interactionGroups,
} from '../../src/physics';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import type { ProjectileSpec } from '../../src/combat/weapons/projectiles';
import { moddedWeapon } from '../../src/progression/moddedWeapon';
import { Weapon } from '../../src/combat/weapons/weapon';
import {
  loadWeapon,
  loadWeaponDefinitions,
  weaponDefinitions,
} from '../../src/combat/weapons/weaponSchema';
import type { WeaponDefinition } from '../../src/combat/weapons/weaponSchema';

function definition(id: string): WeaponDefinition {
  return weaponDefinitions.get(id)!;
}

const input = {
  triggerHeld: true,
  origin: { x: 0, y: 0, z: 0 },
  dir: { x: 0, y: 0, z: -1 },
};

function setupWeapon(
  id: string,
  seed = 'fire-modes',
  overrides: Partial<WeaponDefinition> = {},
) {
  const bus = new EventBus();
  const rng = new Rng(seed);
  const spawn = vi.fn<(spec: ProjectileSpec) => number>(() => 1);
  const stats = new Stats({ heatCapacity: 1000, coolingRate: 0 });
  const weapon = new Weapon(
    1,
    { bus, rng, tuning },
    stats,
    { projectiles: { spawn } },
    loadWeapon({ ...definition(id), ...overrides }),
  );
  return {
    weapon: weapon as Weapon & {
      readonly definition: Exclude<
        WeaponDefinition,
        { fireMode: 'beam' | 'arc' | 'stun' | 'emp' }
      >;
    },
    bus,
    rng,
    spawn,
    stats,
  };
}

describe('Pędnik i Paralaksa', () => {
  it('ładuje wyłącznie poziomy dystans i wydaje energię raz na salwę', () => {
    const { weapon, spawn, bus } = setupWeapon('kineticScatter');
    const cycle = vi.fn();
    bus.on('weapon_cycle', cycle);
    const move = (x: number, fire = false) =>
      weapon.step(SIM_DT, {
        ...input,
        origin: { x, y: x ? 12 : 0, z: 0 },
        triggerHeld: fire,
      });
    move(0);
    move(100);
    expect(cycle).not.toHaveBeenCalled();
    for (let i = 1; i <= 20; i++) move(100 + i / 4);
    expect(cycle).toHaveBeenLastCalledWith(
      expect.objectContaining({ progress: 1 }),
    );
    move(105, true);
    expect(weapon.halfAngleDeg).toBeCloseTo(2.7);
    expect(spawn).toHaveBeenCalledTimes(6);
    for (const [spec] of spawn.mock.calls)
      expect(spec.damage).toBeCloseTo(24.2);
    expect(cycle).toHaveBeenLastCalledWith(
      expect.objectContaining({ progress: 0 }),
    );
    for (let i = 0; i < 50; i++) move(105);
    move(105, true);
    expect(weapon.halfAngleDeg).toBe(6);
    expect(spawn.mock.lastCall![0].damage).toBe(11);
  });

  it('echo po uniku wraca do zapamiętanego punktu, mimo zmiany kierunku patrzenia', () => {
    const bus = new EventBus();
    const spawn = vi.fn<(spec: ProjectileSpec) => number>(() => 1);
    const consume = vi.fn();
    const fired = vi.fn();
    const echo = vi.fn();
    bus.on('weapon_fired', fired);
    bus.on('weapon_echo', echo);
    const point = { x: 0, y: 0, z: -4 };
    const weapon = new Weapon(
      1,
      { bus, rng: new Rng('echo'), tuning },
      new Stats({ heatCapacity: 100, coolingRate: 0 }),
      {
        projectiles: { spawn },
        ammo: { available: () => true, consume },
        castBeam: () => ({ target: 2, distance: 4, point }),
      },
      definition('parallax'),
    );
    weapon.step(SIM_DT, input);
    point.x = 9;
    const moved = {
      ...input,
      origin: { x: 3, y: 0, z: 0 },
      dir: { x: 1, y: 0, z: 0 },
    };
    for (let i = 0; i < 22; i++) weapon.step(SIM_DT, moved);
    expect(spawn).toHaveBeenCalledTimes(1);
    weapon.step(SIM_DT, moved);
    expect(spawn).toHaveBeenCalledTimes(2);
    const pulse = spawn.mock.lastCall![0];
    expect(pulse.origin).toEqual(moved.origin);
    expect(pulse.dir.x).toBeCloseTo(-0.6);
    expect(pulse.dir.z).toBeCloseTo(-0.8);
    expect(pulse.damage).toBeCloseTo(51.2);
    expect(consume).toHaveBeenCalledTimes(1);
    expect(fired).toHaveBeenCalledTimes(1);
    expect(echo).toHaveBeenCalledTimes(1);
    expect(weapon.heat.current).toBe(19);
  });

  it.each(['cool', 'reset', 'swap'])('anuluje echo po %s', (mode) => {
    const { weapon, spawn } = setupWeapon('parallax');
    weapon.step(SIM_DT, input);
    if (mode === 'cool') weapon.cool(0);
    else if (mode === 'reset') weapon.reset();
    else weapon.step(SIM_DT, { ...input, cancelDraw: true });
    for (let i = 0; i < 40; i++)
      weapon.step(SIM_DT, { ...input, triggerHeld: false });
    expect(spawn).toHaveBeenCalledTimes(1);
  });
});

describe('fire mode data', () => {
  it('loads all firearm JSON definitions and excludes the blade', () => {
    expect([...weaponDefinitions.keys()].sort()).toEqual([
      'acrX',
      'ak94',
      'ar19',
      'arcCaster',
      'augA9',
      'beam',
      'blaster',
      'clusterLauncher',
      'crossbow',
      'emp',
      'empPistol',
      'famasF3',
      'grawiton',
      'halny',
      'kineticScatter',
      'loom',
      'm260',
      'parallax',
      'pistol',
      'pm45',
      'pulseBow',
      'qbz195',
      'r90',
      'revolver',
      'rifle',
      'scarX',
      'scatter',
      'sg8',
      'smg',
      'sniper',
      'stunner',
      'svd30',
    ]);
    for (const def of weaponDefinitions.values()) {
      expect(loadWeapon(def)).toEqual(def);
      expect(def.tags).toContain('#gun');
      expect(def.name.length).toBeGreaterThan(0);
    }
  });

  it('rejects duplicate ids, unknown and future modes, invalid mode fields and statuses', () => {
    expect(() =>
      loadWeaponDefinitions([definition('pistol'), definition('pistol')]),
    ).toThrow('Powtórzone id broni: pistol');
    for (const raw of [
      { ...definition('pistol'), fireMode: 'unknown' },
      { ...definition('pistol'), fireMode: 'beam' },
      { ...definition('pistol'), fireMode: 'lob' },
      { ...definition('pistol'), automatic: undefined },
      { ...definition('pistol'), name: '' },
      { ...definition('pistol'), statuses: [{ id: 'burning', durationS: 0 }] },
      {
        ...definition('pistol'),
        statuses: [{ id: 'burning', durationS: 1, stacks: 0 }],
      },
      ...[1, 2.5].map((pellets) => ({ ...definition('scatter'), pellets })),
      ...[0, 1.5].map((pierceCount) => ({
        ...definition('sniper'),
        pierceCount,
      })),
      ...[-0.1, 1.1].map((pierceFalloff) => ({
        ...definition('sniper'),
        pierceFalloff,
      })),
    ])
      expect(() => loadWeapon(raw)).toThrow('Nieprawidłowe dane broni');
  });
});

describe('Łuk impulsowy', () => {
  const loose = { ...input, triggerHeld: false };

  it.each([
    [1, 0.18 + 0.82 / (42 * 42)],
    [21, 0.385],
    [42, 1.2],
    [55, 1.2],
    [56, 1],
    [600, 1],
  ])(
    'zwolnienie po %i krokach daje zależny od naciągu impuls',
    (ticks, scale) => {
      const { weapon, spawn, bus } = setupWeapon('pulseBow');
      const draw = vi.fn();
      bus.on('weapon_draw', draw);
      for (let i = 0; i < ticks; i++) weapon.step(SIM_DT, input);
      expect(spawn).not.toHaveBeenCalled();
      const progress = Math.min(ticks / 42, 1);
      expect(weapon.drawProgress).toBeCloseTo(progress);
      expect(draw.mock.lastCall![0].perfect).toBe(scale > 1);
      weapon.step(SIM_DT, loose);
      weapon.step(SIM_DT, loose);
      expect(spawn).toHaveBeenCalledTimes(1);
      const pulse = spawn.mock.calls[0]![0];
      expect(pulse.damage).toBeCloseTo(60 * scale);
      expect(pulse.explode?.damage).toBeCloseTo(40 * scale);
      expect(pulse.explode?.radiusM).toBeCloseTo(2.6 * (0.4 + 0.6 * progress));
      expect(pulse.speed).toBeCloseTo(105 * (0.45 + 0.55 * progress));
      expect(weapon.drawProgress).toBe(0);
      expect(weapon.heat.current).toBe(0);
      expect(weapon.shotHeat).toBe(0);
      weapon.overheat();
      expect(weapon.overheated).toBe(false);
    },
  );

  it('rdzeń jonowy nakłada przeciążenie tylko po pełnym naciągu', () => {
    const { weapon, spawn } = setupWeapon(
      'pulseBow',
      'ion',
      moddedWeapon('pulseBow', ['bowIon'])!,
    );
    for (const seconds of [0.1, 0.7]) {
      weapon.step(seconds, input);
      weapon.step(SIM_DT, loose);
      weapon.step(0.4, loose);
    }
    expect(spawn.mock.calls[0]![0].explode?.statuses).toBeUndefined();
    expect(spawn.mock.calls[1]![0].explode?.statuses).toMatchObject([
      { id: 'overload', durationS: 3 },
    ]);
  });

  it('przerwanie, schowanie i reset nie zwalniają impulsu, a kolejny wymaga odnowienia', () => {
    const { weapon, spawn } = setupWeapon('pulseBow');
    for (const cancel of [
      () => weapon.cool(SIM_DT),
      () => weapon.reset(),
      () => weapon.step(SIM_DT, { ...loose, cancelDraw: true }),
    ]) {
      weapon.step(0.7, input);
      cancel();
      weapon.step(SIM_DT, loose);
      expect(weapon.drawProgress).toBe(0);
      expect(spawn).not.toHaveBeenCalled();
    }
    for (let i = 0; i < 10; i++) {
      weapon.step(0.7, input);
      weapon.step(SIM_DT, loose);
      weapon.step(SIM_DT, input);
      weapon.step(SIM_DT, loose);
      expect(spawn).toHaveBeenCalledTimes(i + 1);
      expect(weapon.heat.current).toBe(0);
      weapon.step(0.4, loose);
    }
  });
});

describe('Weapon', () => {
  it.each(['pistol', 'rifle', 'scatter', 'sniper'])(
    '%s spawns the mode payload and adds heat once per shot',
    (id) => {
      const { weapon, spawn, bus } = setupWeapon(id);
      const fired = vi.fn();
      bus.on('weapon_fired', fired);
      weapon.step(SIM_DT, input);
      const def = weapon.definition;
      expect(spawn).toHaveBeenCalledTimes(
        def.fireMode === 'spread' ? def.pellets : 1,
      );
      for (const [spec] of spawn.mock.calls) {
        expect(spec.damage).toBe(def.damage);
        expect(spec.speed).toBe(def.projectileSpeed);
        expect(spec.lifetimeS).toBe(def.projectileLifetimeS);
        expect(spec.pierce).toEqual(
          def.fireMode === 'pierce'
            ? { count: def.pierceCount, falloff: def.pierceFalloff }
            : undefined,
        );
      }
      expect(weapon.heat.current).toBe(def.heatPerShot);
      expect(weapon.shots).toBe(1);
      expect(fired).toHaveBeenCalledExactlyOnceWith({ owner: 1, weapon: id });
    },
  );

  it('semi fires only on press edges, discards presses during cooldown and ignores held trigger after cooling', () => {
    const { weapon, spawn } = setupWeapon('pistol');
    weapon.step(0, input);
    weapon.step(SIM_DT, input);
    weapon.step(SIM_DT, { ...input, triggerHeld: false });
    weapon.step(SIM_DT, input);
    for (let i = 0; i < 60; i++) weapon.step(SIM_DT, input);
    expect(spawn).toHaveBeenCalledTimes(1);
    weapon.step(SIM_DT, { ...input, triggerHeld: false });
    weapon.step(SIM_DT, input);
    expect(spawn).toHaveBeenCalledTimes(2);
  });

  it('auto fires at fireRateHz and does not accumulate shots while released', () => {
    const { weapon, spawn } = setupWeapon('rifle');
    for (let i = 0; i < 60; i++) weapon.step(SIM_DT, input);
    expect(spawn).toHaveBeenCalledTimes(10);
    for (let i = 0; i < 120; i++)
      weapon.step(SIM_DT, { ...input, triggerHeld: false });
    weapon.step(SIM_DT, input);
    expect(spawn).toHaveBeenCalledTimes(11);
  });

  it('locks at heat capacity; semi requires another press after lock expiry', () => {
    const { weapon, stats } = setupWeapon('scatter');
    stats.setBase('heatCapacity', weapon.definition.heatPerShot);
    stats.setBase('coolingRate', 100);
    weapon.step(SIM_DT, input);
    expect(weapon.overheated).toBe(true);
    weapon.step(0, { ...input, triggerHeld: false });
    expect(weapon.overheated).toBe(true);
    for (let i = 0; i < 120; i++) weapon.step(SIM_DT, input);
    expect(weapon.overheated).toBe(false);
    expect(weapon.heat.current).toBe(0);
    expect(weapon.shots).toBe(1);
    weapon.step(SIM_DT, { ...input, triggerHeld: false });
    weapon.step(SIM_DT, input);
    expect(weapon.shots).toBe(2);
  });

  it.each([
    { x: 0, y: 0, z: -1 },
    { x: 0, y: 1, z: 0 },
    { x: 0.6, y: 0, z: -0.8 },
  ])('spread stays in a deterministic normalized cone around %j', (dir) => {
    const a = setupWeapon('scatter', 'same');
    const b = setupWeapon('scatter', 'same');
    const c = setupWeapon('scatter', 'different');
    const state = a.rng.getState();
    for (const instance of [a, b, c])
      instance.weapon.step(SIM_DT, { ...input, dir });
    expect(a.spawn.mock.calls).toEqual(b.spawn.mock.calls);
    expect(a.spawn.mock.calls).not.toEqual(c.spawn.mock.calls);
    expect(a.rng.getState()).toBe(state);
    for (const [spec] of a.spawn.mock.calls) {
      const d = spec.dir;
      expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1);
      expect(d.x * dir.x + d.y * dir.y + d.z * dir.z).toBeGreaterThanOrEqual(
        Math.cos((a.weapon.definition.spreadDeg * Math.PI) / 180),
      );
    }
    a.weapon.reset();
    a.weapon.step(SIM_DT, { ...input, dir });
    expect(a.spawn.mock.calls.slice(0, 8)).toEqual(a.spawn.mock.calls.slice(8));
  });
});

let rapier: Awaited<ReturnType<typeof initPhysics>>;
const worlds: World[] = [];
beforeAll(async () => {
  rapier = await initPhysics();
});
afterEach(() => {
  for (const world of worlds.splice(0)) world.free();
});

function setupProjectiles(capacity = 16) {
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  worlds.push(world);
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const hurtboxes = new Hurtboxes();
  const damage = new DamageSystem(bus, entities);
  const settings = structuredClone(tuning);
  settings.weapons.maxProjectiles = capacity;
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const owner = entities.create('player', 'player');
  function target(
    z: number,
    team: 'player' | 'enemy' = 'enemy',
    existing?: number,
  ) {
    const id = existing ?? entities.create('dummy', team);
    const health = new Health(() => 1000);
    if (!existing) damage.register(id, health);
    const collider = world.createCollider(
      rapier.ColliderDesc.ball(0.5)
        .setTranslation(0, 0, z)
        .setCollisionGroups(
          interactionGroups(
            team === 'enemy' ? CollisionGroup.Enemy : CollisionGroup.Player,
            0xffff,
          ),
        ),
    );
    entities.bindCollider(id, collider.handle);
    hurtboxes.add(id, collider);
    world.step();
    return { id, health, collider };
  }
  const spec: ProjectileSpec = {
    ...input,
    owner,
    team: 'player',
    speed: 60,
    damage: 80,
    tags: ['#gun'],
    pierce: { count: 3, falloff: 0.25 },
  };
  return {
    world,
    bus,
    entities,
    damage,
    hurtboxes,
    projectiles,
    owner,
    target,
    spec,
  };
}

describe('Arsenał drugiej generacji w świecie Rapier', () => {
  function prepare(id: string, mods: string[] = [], seed = 'arsenal') {
    const env = setupProjectiles();
    const first = env.target(-2);
    const weapon = new Weapon(
      env.owner,
      { bus: env.bus, rng: new Rng(seed), tuning },
      new Stats({ heatCapacity: 100, coolingRate: 0 }),
      {
        projectiles: env.projectiles,
        damage: env.damage,
        ownerPosition: () => input.origin,
        castBeam: () => ({
          target: first.id,
          point: { x: 0, y: 0, z: -2 },
          distance: 2,
        }),
      },
      moddedWeapon(id, mods)!,
    );
    return { ...env, weapon, first };
  }

  function trapRange() {
    const env = prepare('loom');
    const { world, weapon, projectiles } = env;
    function wall(x: number, z: number) {
      world.createCollider(
        rapier.ColliderDesc.cuboid(0.1, 2, 4)
          .setTranslation(x, 0, z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
      world.step();
    }
    wall(-3, -2);
    wall(3, -2);
    function shoot(side: number, z = -2) {
      weapon.step(SIM_DT, {
        ...input,
        origin: { x: side, y: 0, z },
        dir: { x: side, y: 0, z: 0 },
      });
      for (let i = 0; i < 23; i++) {
        weapon.step(SIM_DT, { ...input, triggerHeld: false });
        projectiles.step(SIM_DT);
      }
    }
    return { ...env, wall, shoot };
  }

  it('Krosno spina dwa punkty i razi raz na cel, także po zmianie broni', () => {
    const { shoot, owner, projectiles, first, target, weapon, bus } =
      trapRange();
    const link = vi.fn();
    bus.on('weapon_link', link);
    shoot(-1);
    expect(projectiles.pendingPin(owner)).toBe(true);
    expect(first.health.current).toBe(1000);
    shoot(1);
    expect(projectiles.pendingPin(owner)).toBe(false);
    expect(link).toHaveBeenCalledOnce();
    expect(first.health.current).toBe(909);
    weapon.cool(0);
    const second = target(-2);
    target(-2, 'enemy', second.id);
    const friend = target(-2, 'player');
    for (let i = 0; i < 120; i++) projectiles.step(SIM_DT);
    expect(first.health.current).toBe(909);
    expect(second.health.current).toBe(909);
    expect(friend.health.current).toBe(1000);
    for (let i = 0; i < 540; i++) projectiles.step(SIM_DT);
    expect(projectiles.tripwires).toHaveLength(0);
  });

  it('Krosno nie przewodzi przez ściany, za krótka nić przenosi zaczep', () => {
    const { wall, shoot, owner, projectiles, first } = trapRange();
    shoot(-1);
    shoot(-1, -2.5);
    expect(projectiles.pendingPin(owner)).toBe(true);
    expect(projectiles.tripwires[0]!.from.z).toBeCloseTo(-2.5, 1);
    wall(0.72, -2);
    shoot(1);
    expect(projectiles.pendingPin(owner)).toBe(true);
    expect(first.health.current).toBe(1000);
    projectiles.dispose();
    expect(projectiles.tripwires).toHaveLength(0);
  });

  it('Krosno zastępuje najstarszą nić czwartą parą', () => {
    const { shoot, projectiles, weapon } = trapRange();
    for (const z of [-4, -3, -2, -1]) {
      weapon.vent('full');
      shoot(-1, z);
      shoot(1, z);
    }
    expect(projectiles.tripwires.map((w) => Math.round(w.from.z))).toEqual([
      -3, -2, -1,
    ]);
  });

  it('łuk odwiedza tylko trzy kolejne cele, rozstrzyga remis po ID i zatrzymuje się na ścianie', () => {
    function run(wall: boolean) {
      const { weapon, first, target, world, bus } = prepare('arcCaster');
      const others = [-4, -6, -8, -10].map((z) => target(z));
      target(-3, 'enemy', first.id);
      if (wall)
        world.createCollider(
          rapier.ColliderDesc.cuboid(2, 2, 0.05)
            .setTranslation(0, 0, -5)
            .setCollisionGroups(
              interactionGroups(CollisionGroup.World, 0xffff),
            ),
        );
      world.step();
      const hits: { target: number; amount: number }[] = [];
      bus.on('damage_dealt', (e) =>
        hits.push({ target: e.target, amount: e.amount }),
      );
      weapon.step(SIM_DT, input);
      const def = weapon.definition;
      if (def.fireMode !== 'arc') throw Error('Oczekiwano łuku');
      const ids = [first, ...others].slice(0, wall ? 2 : 4).map((t) => t.id);
      expect(hits).toEqual(
        ids.map((target, i) => ({
          target,
          amount: def.damage * (1 - def.chainFalloff) ** i,
        })),
      );
      return hits;
    }
    expect(run(false)).toEqual(run(false));
    run(true);
  });

  it('przy jednakowej odległości łuk wybiera niższe ID spośród żywych wrogów', () => {
    const { weapon, target, bus } = prepare('arcCaster');
    const closerId = target(-4);
    target(0);
    const hits = vi.fn();
    bus.on('damage_dealt', hits);
    weapon.step(SIM_DT, input);
    expect(hits.mock.calls[1]![0].target).toBe(closerId.id);
  });

  it('impuls trafia bezpośrednio i eksploduje raz, osłona zatrzymuje falę', () => {
    const { weapon, first, target, world, projectiles, bus } =
      prepare('pulseBow');
    const close = target(-3);
    const covered = target(-4);
    world.createCollider(
      rapier.ColliderDesc.cuboid(2, 2, 0.03)
        .setTranslation(0, 0, -3.5)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    world.step();
    const events = vi.fn();
    bus.on('explosion', events);
    for (let i = 0; i < 42; i++) weapon.step(SIM_DT, input);
    weapon.step(SIM_DT, { ...input, triggerHeld: false });
    projectiles.step(0.05);
    expect(events).toHaveBeenCalledTimes(1);
    expect(first.health.current).toBeCloseTo(880);
    expect(close.health.current).toBeCloseTo(952);
    expect(covered.health.current).toBe(1000);
  });

  it('kaseta rozrzuca dokładną liczbę opóźnionych ładunków i chroni drużynę właściciela', () => {
    const { weapon, bus, projectiles, first, target, owner, damage } =
      prepare('clusterLauncher');
    const dealt = vi.fn();
    bus.on('damage_dealt', dealt);
    const player = target(0, 'player', owner);
    damage.register(owner, player.health);
    const friend = target(-1, 'player');
    const second = target(-3);
    const events = vi.fn();
    bus.on('explosion', events);
    weapon.step(SIM_DT, input);
    projectiles.step(0.16);
    expect(events).toHaveBeenCalledTimes(1);
    expect(projectiles.activeCount).toBe(4);
    for (let i = 0; i < 17; i++) projectiles.step(SIM_DT);
    expect(events).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 21; i++) projectiles.step(SIM_DT);
    expect(events).toHaveBeenCalledTimes(5);
    for (const [hit] of dealt.mock.calls)
      expect(hit.tags.includes('#explosion')).toBe(hit.amount !== 15);
    expect(first.health.current).toBe(1000 - 15 - 30 - 4 * 10);
    expect(second.health.current).toBe(1000 - 30 - 4 * 10);
    expect(friend.health.current).toBe(1000);
    expect(player.health.current).toBe(1000);
    expect(
      dealt.mock.calls.every(([hit]) => hit.weaponId === 'clusterLauncher'),
    ).toBe(true);
  });

  it('fala EMP ma tag wybuchu, a kontakt go nie ma', () => {
    const { weapon, bus, projectiles } = prepare('emp');
    const hits = vi.fn();
    bus.on('damage_dealt', hits);
    weapon.step(SIM_DT, input);
    for (let i = 0; i < 130; i++) projectiles.step(SIM_DT);
    expect(
      hits.mock.calls.map(([hit]) => [
        hit.amount,
        hit.tags.includes('#explosion'),
      ]),
    ).toEqual([
      [2, false],
      [8, true],
    ]);
  });

  it.each([false, true])(
    'fizyczny zasięg i zdarzenie wybuchu czytają promień właściciela (Plus %s)',
    (plus) => {
      const h = setupProjectiles();
      const stats = new Stats({});
      const implants = new ImplantSystem(stats);
      implants.add('helixDetonator');
      if (plus)
        stats.add({
          stat: 'explosionRadius',
          type: 'percent',
          value: 0.1,
          source: 'test',
        });
      h.damage.register(h.owner, new Health(() => 100), { stats });
      const edge = h.target(-4.7);
      const blasts = vi.fn();
      h.bus.on('explosion', blasts);
      h.projectiles.spawn({
        ...h.spec,
        origin: { x: 0, y: 0, z: 0 },
        speed: 0,
        timed: true,
        lifetimeS: 0.01,
        explode: { damage: 10, radiusM: 4, tags: [] },
      });
      h.projectiles.step(0.02);
      expect(edge.health.current).toBe(plus ? 990 : 1000);
      expect(blasts.mock.calls[0]![0].radiusM).toBeCloseTo(plus ? 4.4 : 4);
    },
  );

  it('zaczep śledzi ruch trafionego celu do końca zapalnika', () => {
    const { weapon, first, world, bus, projectiles } = prepare(
      'clusterLauncher',
      ['stickyCharge'],
    );
    const events = vi.fn();
    bus.on('explosion', events);
    weapon.step(SIM_DT, input);
    projectiles.step(0.16);
    expect(events).not.toHaveBeenCalled();
    first.collider.setTranslation({ x: 4, y: 0, z: -2 });
    world.step();
    projectiles.step(1.85);
    expect(events).toHaveBeenCalledTimes(1);
    expect(events.mock.calls[0]![0].point.x).toBeCloseTo(4);
    expect(first.health.current).toBe(1000 - 15 - 30);
  });

  it('rozszczepiacz rozbija pocisk tylko po zabiciu, a odłamki nie dziedziczą modułu', () => {
    const { weapon, first, projectiles, bus } = prepare('pistol', ['splitter']);
    weapon.step(SIM_DT, input);
    projectiles.step(0.2);
    expect(projectiles.activeCount).toBe(0);
    expect(first.health.current).toBeLessThan(1000);
    weapon.reset();
    first.health.set(1);
    const spawn = vi.spyOn(projectiles, 'spawn');
    const killed = vi.fn();
    bus.on('enemy_killed', killed);
    weapon.step(SIM_DT, input);
    projectiles.step(0.2);
    expect(killed).toHaveBeenCalledTimes(1);
    expect(spawn).toHaveBeenCalledTimes(4);
    const parent = spawn.mock.calls[0]![0];
    for (const [fragment] of spawn.mock.calls.slice(1)) {
      expect(fragment.damage).toBeCloseTo(parent.damage * 0.35);
      expect(fragment.split).toBeUndefined();
      expect(fragment.ignoreTarget).toBe(first.id);
      const cos =
        fragment.dir.x * parent.dir.x +
        fragment.dir.y * parent.dir.y +
        fragment.dir.z * parent.dir.z;
      expect(cos).toBeGreaterThanOrEqual(Math.cos(Math.PI / 9));
    }
  });

  it('kondensator wyzwala pojedynczy impuls z odrzutem przy wejściu w przegrzanie', () => {
    const { weapon, first, target, bus } = prepare('arcCaster', [
      'overloadCapacitor',
    ]);
    const outside = target(-7);
    const events = vi.fn();
    bus.on('damage_dealt', events);
    weapon.heat.set(weapon.heat.max);
    weapon.step(SIM_DT, input);
    weapon.step(SIM_DT, input);
    weapon.overheat();
    expect(events).toHaveBeenCalledTimes(1);
    expect(events.mock.calls[0]![0]).toMatchObject({
      target: first.id,
      amount: 6,
      knockback: 4,
    });
    expect(outside.health.current).toBe(1000);
  });
});

describe('piercing sweeps with real Rapier', () => {
  it('rykoszet odbija lustrzanie od ściany raz, zużywa resztę kroku i ginie na następnej ścianie', () => {
    const { world, projectiles, spec, entities } = setupProjectiles();
    for (const z of [-4, 4])
      world.createCollider(
        rapier.ColliderDesc.cuboid(100, 2, 0.05)
          .setTranslation(0, 0, z)
          .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
      );
    world.step();
    const id = projectiles.spawn({
      ...spec,
      dir: { x: 1, y: 0, z: -1 },
      ricochets: 1,
    });
    projectiles.step(0.1);
    const inspect = vi.fn();
    projectiles.forEachActive(inspect);
    const [, pos, dir] = inspect.mock.calls[0]!;
    expect(dir.x).toBeCloseTo(Math.SQRT1_2);
    expect(dir.z).toBeCloseTo(Math.SQRT1_2);
    expect(dir.y).toBe(0);
    expect(pos.x).toBeCloseTo(6 * Math.SQRT1_2, 3);
    expect(pos.z).toBeCloseTo(6 * Math.SQRT1_2 - 7.9, 3);
    expect(entities.alive(id)).toBe(true);
    projectiles.step(0.3);
    expect(projectiles.activeCount).toBe(0);
    expect(entities.alive(id)).toBe(false);
  });

  it('rykoszet nie odbija się od wroga i nie odnawia czasu życia ani licznika po użyciu puli', () => {
    const { world, projectiles, spec, target } = setupProjectiles(1);
    const enemy = target(-2);
    projectiles.spawn({ ...spec, pierce: undefined, ricochets: 1 });
    projectiles.step(0.1);
    expect(enemy.health.current).toBe(920);
    expect(projectiles.activeCount).toBe(0);
    world.removeCollider(enemy.collider, true);
    world.createCollider(
      rapier.ColliderDesc.cuboid(10, 2, 0.05)
        .setTranslation(0, 0, -1)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    world.step();
    projectiles.spawn({ ...spec, ricochets: 1, lifetimeS: 0.05 });
    projectiles.step(0.05);
    expect(projectiles.activeCount).toBe(0);
    projectiles.spawn({ ...spec, ricochets: 1 });
    projectiles.step(0.05);
    expect(projectiles.activeCount).toBe(1);
    projectiles.spawn(spec);
    projectiles.step(0.05);
    expect(projectiles.activeCount).toBe(0);
  });
  it('hits count distinct entities in one sweep, skips all hurtboxes of a hit entity and applies multiplicative falloff', () => {
    const { target, projectiles, spec, bus, entities } = setupProjectiles();
    const targets = [-2, -4, -6, -8].map((z) => target(z));
    target(-3, 'enemy', targets[0]!.id);
    const dealt = vi.fn();
    bus.on('damage_dealt', dealt);
    const id = projectiles.spawn(spec);
    projectiles.step(0.2);
    expect(
      dealt.mock.calls.map(([event]) => [event.target, event.amount]),
    ).toEqual(targets.slice(0, 3).map((t, i) => [t.id, 80 * 0.75 ** i]));
    expect(targets.map((t) => t.health.current)).toEqual([920, 940, 955, 1000]);
    expect(projectiles.activeCount).toBe(0);
    expect(entities.alive(id)).toBe(false);
  });

  it('does not hit the same target across steps, expires while penetrating and resets pooled hit state', () => {
    const { target, projectiles, spec } = setupProjectiles(1);
    const a = target(-2);
    target(-2.2, 'enemy', a.id);
    const b = target(-4);
    projectiles.spawn({ ...spec, speed: 1, lifetimeS: 2 });
    for (let i = 0; i < 150; i++) projectiles.step(SIM_DT);
    expect(a.health.current).toBe(920);
    expect(b.health.current).toBe(1000);
    expect(projectiles.activeCount).toBe(0);
    projectiles.spawn({ ...spec, pierce: undefined });
    projectiles.step(0.2);
    expect(a.health.current).toBe(840);
    expect(b.health.current).toBe(1000);
    expect(projectiles.activeCount).toBe(0);
  });

  it('a wall stops a piercing projectile before the next target', () => {
    const { target, projectiles, spec, world } = setupProjectiles();
    const a = target(-2);
    const b = target(-6);
    world.createCollider(
      rapier.ColliderDesc.cuboid(2, 2, 0.05)
        .setTranslation(0, 0, -4)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    world.step();
    projectiles.spawn(spec);
    projectiles.step(0.2);
    expect(a.health.current).toBe(920);
    expect(b.health.current).toBe(1000);
    expect(projectiles.activeCount).toBe(0);
  });

  it.each([0, 1])('supports falloff boundary %s and count one', (falloff) => {
    const { target, projectiles, spec } = setupProjectiles();
    const a = target(-2);
    const b = target(-4);
    projectiles.spawn({ ...spec, pierce: { count: 2, falloff } });
    projectiles.step(0.2);
    expect(a.health.current).toBe(920);
    expect(b.health.current).toBe(1000 - 80 * (1 - falloff));
    projectiles.spawn({ ...spec, pierce: { count: 1, falloff } });
    projectiles.step(0.2);
    expect(a.health.current).toBe(840);
    expect(b.health.current).toBe(1000 - 80 * (1 - falloff));
  });

  it('carries weapon statuses through ProjectileSpec to DamageInfo and damage events, clears them on reuse', () => {
    const { target, projectiles, damage, bus, owner } = setupProjectiles(1);
    target(-2);
    const statuses = [{ id: 'overload', durationS: 2, stacks: 2 }];
    const def = loadWeapon({ ...definition('pistol'), spreadDeg: 0, statuses });
    const weapon = new Weapon(
      owner,
      { bus, rng: new Rng('status'), tuning },
      new Stats({ heatCapacity: 100 }),
      { projectiles },
      def,
    );
    const deal = vi.spyOn(damage, 'deal');
    const event = vi.fn();
    bus.on('damage_dealt', event);
    weapon.step(SIM_DT, input);
    projectiles.step(0.1);
    expect(deal.mock.calls[0]?.[1].statuses).toEqual(statuses);
    expect(event.mock.calls[0]?.[0].statuses).toEqual(statuses);
    const plain = new Weapon(
      owner,
      { bus, rng: new Rng('status'), tuning },
      new Stats({ heatCapacity: 100 }),
      { projectiles },
      loadWeapon({ ...def, statuses: undefined }),
    );
    plain.step(SIM_DT, input);
    projectiles.step(0.1);
    expect(deal.mock.calls[1]?.[1]).not.toHaveProperty('statuses');
  });

  it('interception preserves the piercing budget and reflection clears hit history while keeping damage falloff', () => {
    const { target, projectiles, spec, owner } = setupProjectiles();
    const a = target(-2);
    const b = target(-4);
    const c = target(0, 'player');
    const off = projectiles.addInterceptor((hit) => {
      if (hit.target !== b.id) return false;
      projectiles.reflect(hit.projectile, b.id, 'enemy', { x: 0, y: 0, z: 1 });
      return true;
    });
    projectiles.spawn(spec);
    projectiles.step(0.2);
    expect(a.health.current).toBe(920);
    expect(b.health.current).toBe(1000);
    expect(projectiles.activeCount).toBe(1);
    projectiles.step(0.2);
    expect(c.health.current).toBe(940);
    expect(projectiles.activeCount).toBe(1);
    let id = 0;
    projectiles.forEachActive((active) => {
      id = active;
    });
    projectiles.reflect(id, owner, 'player', { x: 0, y: 0, z: -1 });
    off();
    projectiles.step(0.4);
    expect(a.health.current).toBe(875);
    expect(b.health.current).toBe(1000);
    expect(projectiles.activeCount).toBe(0);
  });

  it('does not continue the old sweep when a damage handler recycles its slot', () => {
    const { target, projectiles, spec, bus } = setupProjectiles(1);
    const a = target(-2);
    const b = target(-4);
    bus.once('damage_dealt', () =>
      projectiles.spawn({
        ...spec,
        pierce: undefined,
        dir: { x: 1, y: 0, z: 0 },
      }),
    );
    projectiles.spawn(spec);
    projectiles.step(0.2);
    expect(a.health.current).toBe(920);
    expect(b.health.current).toBe(1000);
    expect(projectiles.activeCount).toBe(1);
  });
});
