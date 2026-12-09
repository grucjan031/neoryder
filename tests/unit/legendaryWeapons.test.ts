import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { SingularitySystem } from '../../src/combat/weapons/singularity';
import { Weapon } from '../../src/combat/weapons/weapon';
import type { WeaponInput } from '../../src/combat/weapons/weapon';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId, GameEvents } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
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
  for (const dispose of cleanup.splice(0).reverse()) dispose();
});

const FORWARD = { x: 0, y: 0, z: -1 };
const EYE = { x: 0, y: 1.6, z: 0 };

function arena() {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const world = new rapier.World({ x: 0, y: -20, z: 0 });
  const player = entities.create('player', 'player');
  damage.register(player, new Health(() => 1000), {
    stats: new Stats({ maxHealth: 1000 }),
  });
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const events: Partial<{ [K in keyof GameEvents]: GameEvents[K][] }> = {};
  const record = <K extends keyof GameEvents>(name: K) => {
    const list: GameEvents[K][] = [];
    events[name] = list as never;
    bus.on(name, (payload) => list.push(payload));
    return list;
  };
  const dealt = record('damage_dealt');
  const beams = record('head_beam');
  const opened = record('singularity_opened');
  const closed = record('singularity_closed');
  const explosions = record('explosion');
  /** Wróg: korpus (mnożnik 1) i głowa (mnożnik 2, headshot) jako hurtboxy. */
  const foe = (
    x: number,
    z: number,
    hp = 1000,
  ): { id: EntityId; head: { x: number; y: number; z: number } } => {
    const id = entities.create('grunt', 'enemy');
    damage.register(id, new Health(() => hp), {
      stats: new Stats({ maxHealth: hp }),
    });
    const groups = interactionGroups(CollisionGroup.Enemy, 0xffff);
    const body = world.createCollider(
      ColliderDesc.cuboid(0.4, 0.6, 0.4)
        .setTranslation(x, 0.7, z)
        .setCollisionGroups(groups),
    );
    const head = world.createCollider(
      ColliderDesc.cuboid(0.18, 0.18, 0.18)
        .setTranslation(x, 1.6, z)
        .setCollisionGroups(groups),
    );
    hurtboxes.add(id, body, 1);
    hurtboxes.add(id, head, 2, true);
    return { id, head: { x, y: 1.6, z } };
  };
  const solid = (
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    member: number,
    filter: number,
  ) =>
    world.createCollider(
      ColliderDesc.cuboid(hx, hy, hz)
        .setTranslation(x, y, z)
        .setCollisionGroups(interactionGroups(member, filter)),
    );
  const singularities = new SingularitySystem({ bus, projectiles, damage });
  const weapon = (
    id: string,
    extra: Partial<ConstructorParameters<typeof Weapon>[3]> = {},
  ) =>
    new Weapon(
      player,
      { bus, rng: new Rng('legend'), tuning },
      new Stats({ heatCapacity: 100, coolingRate: 10 }),
      {
        projectiles,
        damage,
        ownerPosition: () => ({ ...EYE }),
        singularity: {
          launch: (def, aim) =>
            singularities.launch(def, player, 'player', aim.origin, aim.dir),
          rechargeOverTime: () => false,
        },
        ...extra,
      },
      weaponDefinitions.get(id)!,
    );
  world.step();
  cleanup.push(() => {
    singularities.dispose();
    projectiles.dispose();
    world.free();
  });
  const step = (count = 1) => {
    for (let i = 0; i < count; i++) {
      damage.step(SIM_DT);
      world.step();
      projectiles.step(SIM_DT);
      singularities.step(SIM_DT);
    }
  };
  const hpOf = (id: EntityId) => damage.health(id)!.current;
  return {
    bus,
    entities,
    damage,
    world,
    player,
    projectiles,
    singularities,
    foe,
    solid,
    weapon,
    step,
    hpOf,
    dealt,
    beams,
    opened,
    closed,
    explosions,
    hurtboxes,
  };
}

const fire = (weapon: Weapon, dir = FORWARD): void => {
  const input: WeaponInput = {
    triggerHeld: true,
    origin: { ...EYE },
    dir,
    aim: 1,
  };
  weapon.step(SIM_DT, input);
  weapon.step(SIM_DT, { ...input, triggerHeld: false });
};

/** Czas płynie dla broni i świata (odnowienie ładunku liczy się tylko w `Weapon.step`). */
const wait = (a: ReturnType<typeof arena>, weapon: Weapon, seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    weapon.step(SIM_DT, {
      triggerHeld: false,
      origin: { ...EYE },
      dir: FORWARD,
    });
    a.step();
  }
};

describe('Halny', () => {
  it('jest legendarną bronią karabinową bez przegrzania, z przebiciem i ADS bliskim zeru odrzutu', () => {
    const def = weaponDefinitions.get('halny')!;
    expect(def.source).toBe('legendary');
    expect(def.category).toBe('rifle');
    expect(def.fireMode).toBe('projectile');
    if (def.fireMode !== 'projectile') return;
    expect(def.noOverheat).toBe(true);
    expect(def.pierceCount).toBeGreaterThanOrEqual(50);
    expect(def.pierceFalloff).toBe(0);
    expect(def.recoil!.adsScale).toBeLessThan(0.1);
  });

  it('jeden strzał przebija wszystkich wrogów na linii', () => {
    const a = arena();
    const foes = [-4, -8, -12, -16].map((z) => a.foe(0, z));
    a.world.step();
    fire(a.weapon('halny'));
    a.step(30);
    for (const f of foes) expect(a.hpOf(f.id)).toBeLessThan(1000);
  });

  it('zwykły karabin zatrzymuje się na pierwszym wrogu (kontrola)', () => {
    const a = arena();
    const foes = [-4, -8].map((z) => a.foe(0, z));
    a.world.step();
    fire(a.weapon('rifle'));
    a.step(30);
    expect(a.hpOf(foes[0]!.id)).toBeLessThan(1000);
    expect(a.hpOf(foes[1]!.id)).toBe(1000);
  });

  it('przechodzi przez cienką osłonę (BulletBlocker), ściany świata go zatrzymują', () => {
    const blocked = arena();
    const target = blocked.foe(0, -10);
    blocked.solid(
      0,
      1,
      -5,
      3,
      2,
      0.05,
      CollisionGroup.BulletBlocker,
      CollisionGroup.PlayerProjectile | CollisionGroup.EnemyProjectile,
    );
    blocked.world.step();
    fire(blocked.weapon('halny'));
    blocked.step(30);
    expect(blocked.hpOf(target.id)).toBeLessThan(1000);

    const control = arena();
    const safe = control.foe(0, -10);
    control.solid(
      0,
      1,
      -5,
      3,
      2,
      0.05,
      CollisionGroup.BulletBlocker,
      CollisionGroup.PlayerProjectile | CollisionGroup.EnemyProjectile,
    );
    control.world.step();
    fire(control.weapon('rifle'));
    control.step(30);
    expect(control.hpOf(safe.id)).toBe(1000);

    const wall = arena();
    const behind = wall.foe(0, -10);
    wall.solid(0, 1, -5, 3, 2, 0.05, CollisionGroup.World, 0xffff);
    wall.world.step();
    fire(wall.weapon('halny'));
    wall.step(30);
    expect(wall.hpOf(behind.id)).toBe(1000);
  });

  it('nie przegrzewa się nawet po bardzo długiej serii', () => {
    const a = arena();
    const halny = a.weapon('halny');
    for (let i = 0; i < 600; i++)
      halny.step(SIM_DT, {
        triggerHeld: true,
        origin: { ...EYE },
        dir: FORWARD,
      });
    expect(halny.shots).toBeGreaterThan(50);
    expect(halny.heat.current).toBe(0);
    expect(halny.overheated).toBe(false);
    const rifle = a.weapon('rifle');
    for (let i = 0; i < 600; i++)
      rifle.step(SIM_DT, {
        triggerHeld: true,
        origin: { ...EYE },
        dir: FORWARD,
      });
    expect(rifle.heat.current).toBeGreaterThan(0);
  });

  it('zabójstwo w głowę wysyła wiązkę do głów 3 najbliższych wrogów w zasięgu 25 m z widocznością', () => {
    const a = arena();
    // Cel główny na linii strzału (zabijany jednym trafieniem w głowę), reszta poza linią.
    const main = a.foe(0, -10, 10);
    const near = [a.foe(5, -10), a.foe(-6, -12), a.foe(8, -14)];
    const farther = a.foe(12, -14);
    const tooFar = a.foe(-30, -10);
    const hidden = a.foe(-4, -16);
    a.solid(-2, 1, -13, 0.05, 3, 1, CollisionGroup.World, 0xffff);
    a.world.step();
    fire(a.weapon('halny'), FORWARD);
    a.step(30);
    expect(a.hpOf(main.id)).toBeLessThanOrEqual(0);
    expect(a.beams).toHaveLength(1);
    expect(a.beams[0]!.to).toHaveLength(3);
    for (const f of near) expect(a.hpOf(f.id)).toBeLessThan(1000);
    expect(a.hpOf(farther.id)).toBe(1000);
    expect(a.hpOf(tooFar.id)).toBe(1000);
    expect(a.hpOf(hidden.id)).toBe(1000);
  });

  it('wiązki nie uruchamiają kolejnych wiązek i nie dotykają nikogo bez celów', () => {
    const a = arena();
    a.foe(0, -10, 10);
    a.world.step();
    fire(a.weapon('halny'));
    a.step(30);
    expect(a.beams).toHaveLength(0);
  });
});

describe('Grawiton', () => {
  const FLOOR = (a: ReturnType<typeof arena>) =>
    a.solid(0, -0.5, -8, 30, 0.5, 30, CollisionGroup.World, 0xffff);
  const aimDown = { x: 0, y: -0.18, z: -1 };

  it('jest gadżetem źródła legendarnego z jednym ładunkiem i odnowieniem 90 s', () => {
    const def = weaponDefinitions.get('grawiton')!;
    expect(def.source).toBe('legendary');
    expect(def.category).toBe('gadget');
    expect(def.chargeCooldownS).toBe(90);
    if (def.fireMode !== 'lob') throw new Error('lob');
    expect(def.singularity!.pull.radiusM).toBe(12);
    expect(def.singularity!.pull.durationS).toBe(4);
  });

  it('po zatrzymaniu wciąga wrogów w promieniu 12 m przez 4 s, miażdży ich i wybucha', () => {
    const a = arena();
    FLOOR(a);
    const inside = a.foe(3, -9);
    const edge = a.foe(-8, -12);
    const outside = a.foe(0, -40);
    a.world.step();
    const grawiton = a.weapon('grawiton');
    fire(grawiton, aimDown);
    expect(a.singularities.count).toBe(1);
    let openedAt = -1;
    for (let i = 0; i < 60 * 3 && openedAt < 0; i++) {
      a.step();
      if (a.opened.length > 0) openedAt = i;
    }
    expect(openedAt).toBeGreaterThanOrEqual(0);
    expect(a.opened[0]!.radiusM).toBe(12);
    // Wciąganie: odrzut skierowany ku środkowi i brak wybuchu przed końcem 4 s.
    a.step(60 * 2);
    const pulls = a.dealt.filter((event) => event.knockback > 0);
    expect(pulls.length).toBeGreaterThan(10);
    expect(a.explosions).toHaveLength(0);
    for (const event of pulls) {
      const center = a.opened[0]!.point;
      const to = { x: center.x - event.point!.x, z: center.z - event.point!.z };
      expect(event.dir!.x * to.x + event.dir!.z * to.z).toBeGreaterThan(0);
    }
    a.step(60 * 3);
    expect(a.explosions).toHaveLength(1);
    expect(a.closed).toHaveLength(1);
    expect(a.hpOf(inside.id)).toBeLessThan(1000 - 22 * 3);
    expect(a.hpOf(edge.id)).toBeLessThan(1000);
    expect(a.hpOf(outside.id)).toBe(1000);
  });

  it('ma jeden ładunek na mapę: drugi rzut nie startuje, reset przywraca ładunek', () => {
    const a = arena();
    FLOOR(a);
    a.world.step();
    const grawiton = a.weapon('grawiton');
    fire(grawiton, aimDown);
    fire(grawiton, aimDown);
    expect(a.singularities.count).toBe(1);
    expect(grawiton.chargeIsSpent).toBe(true);
    wait(a, grawiton, 100);
    expect(grawiton.chargeIsSpent).toBe(true);
    fire(grawiton, aimDown);
    expect(a.singularities.count).toBe(0);
    grawiton.reset();
    fire(grawiton, aimDown);
    expect(a.singularities.count).toBe(1);
  });

  it('w misjach fabularnych ładunek odnawia się po 90 s', () => {
    const a = arena();
    FLOOR(a);
    a.world.step();
    const grawiton = a.weapon('grawiton', {
      singularity: {
        launch: (def, aim) =>
          a.singularities.launch(def, a.player, 'player', aim.origin, aim.dir),
        rechargeOverTime: () => true,
      },
    });
    fire(grawiton, aimDown);
    wait(a, grawiton, 89);
    expect(grawiton.chargeIsSpent).toBe(true);
    wait(a, grawiton, 2);
    expect(grawiton.chargeIsSpent).toBe(false);
    expect(grawiton.chargeRemainingS).toBe(0);
  });
});
