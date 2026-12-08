import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ColliderDesc, RigidBodyDesc } from '@dimforge/rapier3d-compat';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { StatusSystem } from '../../src/combat/status/statusSystem';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { Weapon } from '../../src/combat/weapons/weapon';
import type { WeaponInput } from '../../src/combat/weapons/weapon';
import {
  weaponDefinitions,
  loadWeapon,
} from '../../src/combat/weapons/weaponSchema';
import {
  equipGadget,
  gadgetOf,
  gunSlotsOf,
  normalizeWeaponOrder,
  repairWeaponLoadout,
  unequipWeapon,
  weaponKeyTarget,
  weaponLoadoutIssue,
} from '../../src/combat/weapons/weaponSlots';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId, GameEvents } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { distance } from '../../src/core/math';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { EnemyManager } from '../../src/enemies/manager';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { loadLoadout } from '../../src/progression/loadout';
import { moddedWeapon } from '../../src/progression/moddedWeapon';
import {
  moduleDefinitions,
  moduleFitsWeapon,
} from '../../src/progression/moduleSchema';

const weaponCategoryOf = (id: string) => weaponDefinitions.get(id)?.category;

// ----------------------------------------------------------------- stuby

interface Foe {
  id: EntityId;
  kind: string;
  position: Vec3;
}

/** Weapon z prawdziwym DamageSystem i StatusSystem, ale bez fizyki (cele w punktach, ściany jako płaszczyzny z). */
function setup(weaponId: string, modules: string[] = []) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  entities.setKindTags('drone', ['#drone']);
  entities.setKindTags('hacker', ['#drone']);
  const damage = new DamageSystem(bus, entities);
  const owner = entities.create('player', 'player');
  damage.register(owner, new Health(() => 100), {
    stats: new Stats({ maxHealth: 100 }),
  });
  const foes: Foe[] = [];
  const statuses = new StatusSystem(bus, damage, {
    position: (id) => foes.find((f) => f.id === id)?.position ?? null,
    targets: () => foes.map((f) => f.id),
  });
  const walls: number[] = [];
  const spawn = (kind: string, position: Vec3, hp = 1000): EntityId => {
    const id = entities.create(kind, 'enemy');
    damage.register(id, new Health(() => hp), {
      stats: new Stats({ maxHealth: hp }),
    });
    foes.push({ id, kind, position });
    return id;
  };
  const alive = (f: Foe) => !damage.health(f.id)?.dead;
  const wallBetween = (a: Vec3, b: Vec3) =>
    walls.some((z) => (a.z - z) * (b.z - z) < 0);
  const castBeam = (origin: Vec3, dir: Vec3, rangeM: number) => {
    let best: { foe: Foe; t: number } | null = null;
    for (const foe of foes.filter(alive)) {
      const dx = foe.position.x - origin.x,
        dy = foe.position.y - origin.y,
        dz = foe.position.z - origin.z;
      const t = dx * dir.x + dy * dir.y + dz * dir.z;
      if (t <= 0 || t > rangeM) continue;
      const px = dx - dir.x * t,
        py = dy - dir.y * t,
        pz = dz - dir.z * t;
      if (Math.hypot(px, py, pz) > 0.6) continue;
      if (!best || t < best.t) best = { foe, t };
    }
    const d = best?.t ?? rangeM;
    return {
      target: best?.foe.id ?? null,
      distance: d,
      point: {
        x: origin.x + dir.x * d,
        y: origin.y + dir.y * d,
        z: origin.z + dir.z * d,
      },
    };
  };
  const spawnProjectile = vi.fn(() => 1);
  const definition = moddedWeapon(weaponId, modules)!;
  const weapon = new Weapon(
    owner,
    { bus, rng: new Rng('gadget'), tuning },
    new Stats({ heatCapacity: 100, coolingRate: 10 }),
    {
      projectiles: {
        spawn: spawnProjectile,
        wallBetween,
        nearbyTargets: (point, radius) =>
          foes
            .filter(alive)
            .filter((f) => distance(f.position, point) <= radius)
            .map((f) => ({ id: f.id, position: { ...f.position } })),
      },
      damage,
      castBeam,
      gadget: {
        statuses,
        kindOf: (id) => entities.kind(id),
        tagsOf: (id) => entities.tags(id),
      },
    },
    definition,
  );
  const events: { name: string; payload: unknown }[] = [];
  for (const name of [
    'gadget_stun_bolt',
    'gadget_emp_wave',
    'gadget_charge',
    'weapon_fired',
    'damage_dealt',
  ] as const)
    bus.on(name, (payload: GameEvents[typeof name]) =>
      events.push({ name, payload }),
    );
  const input = (triggerHeld: boolean): WeaponInput => ({
    triggerHeld,
    origin: { x: 0, y: 1, z: 0 },
    dir: { x: 0, y: 0, z: -1 },
  });
  const advance = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
      weapon.step(SIM_DT, input(false));
      damage.step(SIM_DT);
      statuses.step(SIM_DT);
    }
  };
  const click = () => {
    weapon.step(SIM_DT, input(true));
    weapon.step(SIM_DT, input(false));
    damage.step(SIM_DT);
  };
  const fired = () => events.filter((e) => e.name === 'weapon_fired').length;
  return {
    bus,
    owner,
    damage,
    statuses,
    weapon,
    walls,
    spawn,
    advance,
    click,
    fired,
    events,
    entities,
    definition,
  };
}

// ------------------------------------------------------------ paralizator

describe('paralizator PZ-10', () => {
  it('ma jeden ładunek: strzał, odnowienie 10 s, gotowość i zdarzenia HUD', () => {
    const h = setup('stunner');
    const target = h.spawn('assaulter', { x: 0, y: 1, z: -8 });
    expect(h.weapon.chargeRemainingS).toBe(0);
    h.click();
    expect(h.fired()).toBe(1);
    expect(h.weapon.chargeRemainingS).toBeCloseTo(10, 1);
    expect(h.statuses.remaining(target, 'stunned')).toBeGreaterThan(2.9);
    h.click();
    h.advance(4);
    h.click();
    expect(h.fired()).toBe(1);
    expect(h.weapon.chargeRemainingS).toBeCloseTo(10 - 4 - 2 * SIM_DT, 0);
    h.advance(6.1);
    expect(h.weapon.chargeRemainingS).toBe(0);
    const charges = h.events
      .filter((e) => e.name === 'gadget_charge')
      .map((e) => e.payload as GameEvents['gadget_charge']);
    expect(charges[0]).toMatchObject({ remainingS: 10, totalS: 10 });
    expect(charges.at(-1)).toMatchObject({ remainingS: 0, totalS: 10 });
    h.click();
    expect(h.fired()).toBe(2);
  });

  it('trafiony wróg dostaje 5 obrażeń i paraliż 3 s; spudłowanie nie nakłada nic, a ładunek się zużywa', () => {
    const h = setup('stunner');
    const hit = h.spawn('assaulter', { x: 0, y: 1, z: -10 });
    const side = h.spawn('assaulter', { x: 6, y: 1, z: -10 });
    h.click();
    expect(h.damage.health(hit)?.current).toBe(995);
    expect(h.statuses.remaining(hit, 'stunned')).toBeCloseTo(3, 1);
    expect(h.statuses.has(side, 'stunned')).toBe(false);
    const bolt = h.events.find((e) => e.name === 'gadget_stun_bolt')!
      .payload as GameEvents['gadget_stun_bolt'];
    expect(bolt.segments).toHaveLength(1);
    h.advance(3.1);
    expect(h.statuses.has(hit, 'stunned')).toBe(false);
    const miss = setup('stunner');
    miss.spawn('assaulter', { x: 5, y: 1, z: -10 });
    miss.click();
    expect(miss.fired()).toBe(1);
    expect(miss.weapon.chargeRemainingS).toBeGreaterThan(9);
  });

  it('zasięg 18 m: dalszy cel nie jest rażony', () => {
    const h = setup('stunner');
    const far = h.spawn('assaulter', { x: 0, y: 1, z: -19 });
    h.click();
    expect(h.statuses.has(far, 'stunned')).toBe(false);
    expect(h.damage.health(far)?.current).toBe(1000);
  });

  it('bossowie: paraliż 0,8 s i najwyżej raz na 12 s', () => {
    const h = setup('stunner', ['stunnerCapacitor']);
    const boss = h.spawn('boss', { x: 0, y: 1, z: -8 });
    h.click();
    expect(h.statuses.remaining(boss, 'stunned')).toBeCloseTo(0.8, 1);
    h.advance(6.1);
    expect(h.weapon.chargeRemainingS).toBe(0);
    h.click();
    expect(h.fired()).toBe(2);
    expect(h.statuses.has(boss, 'stunned')).toBe(false);
    h.advance(6.2);
    h.click();
    expect(h.statuses.remaining(boss, 'stunned')).toBeCloseTo(0.8, 1);
  });

  it('dodatki: szybki kondensator 10 → 6 s, przeciążenie 4,5 s i +20 obrażeń, elektrody 28 m', () => {
    expect(moddedWeapon('stunner', ['stunnerCapacitor'])).toMatchObject({
      chargeCooldownS: 6,
    });
    expect(moddedWeapon('stunner', ['stunnerOverloadCoil'])).toMatchObject({
      damage: 25,
      stun: { durationS: 4.5 },
    });
    expect(moddedWeapon('stunner', ['stunnerLongElectrodes'])).toMatchObject({
      rangeM: 28,
    });
    const fast = setup('stunner', ['stunnerCapacitor']);
    fast.spawn('assaulter', { x: 0, y: 1, z: -5 });
    fast.click();
    expect(fast.weapon.chargeRemainingS).toBeCloseTo(6, 1);
    const heavy = setup('stunner', ['stunnerOverloadCoil']);
    const t = heavy.spawn('assaulter', { x: 0, y: 1, z: -5 });
    heavy.click();
    expect(heavy.damage.health(t)?.current).toBe(975);
    expect(heavy.statuses.remaining(t, 'stunned')).toBeCloseTo(4.5, 1);
    const far = setup('stunner', ['stunnerLongElectrodes']);
    const f = far.spawn('assaulter', { x: 0, y: 1, z: -25 });
    far.click();
    expect(far.statuses.has(f, 'stunned')).toBe(true);
  });

  it('Szybki kondensator i Przeciążenie cewki wykluczają się (to samo gniazdo)', () => {
    const a = moduleDefinitions.get('stunnerCapacitor')!;
    const b = moduleDefinitions.get('stunnerOverloadCoil')!;
    expect(a.slot).toBe(b.slot);
    const both = moddedWeapon('stunner', [
      'stunnerCapacitor',
      'stunnerOverloadCoil',
    ]);
    // Sanityzacja zostawia jedno z dwóch: nie ma sumy obu efektów.
    expect(
      (both?.chargeCooldownS === 6) !==
        (both !== undefined && 'stun' in both && both.stun.durationS === 4.5),
    ).toBe(true);
  });

  it('łańcuch: do 5 pobliskich wrogów w 6 m, kolejni krócej o 15%, nie przez ścianę', () => {
    const h = setup('stunner', ['stunnerChainCoil']);
    const main = h.spawn('assaulter', { x: 0, y: 1, z: -10 });
    const near = Array.from({ length: 6 }, (_, i) =>
      h.spawn('assaulter', { x: 1 + i * 0.6, y: 1, z: -10 }),
    );
    h.click();
    expect(h.statuses.remaining(main, 'stunned')).toBeCloseTo(3, 1);
    const chained = near.filter((id) => h.statuses.has(id, 'stunned'));
    expect(chained).toHaveLength(5);
    expect(h.statuses.has(near[5]!, 'stunned')).toBe(false);
    expect(h.statuses.remaining(near[0]!, 'stunned')).toBeCloseTo(3 * 0.85, 1);
    expect(h.statuses.remaining(near[1]!, 'stunned')).toBeCloseTo(
      3 * 0.85 ** 2,
      1,
    );
    const bolt = h.events.find((e) => e.name === 'gadget_stun_bolt')!
      .payload as GameEvents['gadget_stun_bolt'];
    expect(bolt.segments).toHaveLength(6);

    const walled = setup('stunner', ['stunnerChainCoil']);
    const first = walled.spawn('assaulter', { x: 0, y: 1, z: -10 });
    const behind = walled.spawn('assaulter', { x: 3, y: 1, z: -13 });
    const beside = walled.spawn('assaulter', { x: 2, y: 1, z: -10 });
    walled.walls.push(-11.5);
    walled.click();
    expect(walled.statuses.has(first, 'stunned')).toBe(true);
    expect(walled.statuses.has(beside, 'stunned')).toBe(true);
    expect(walled.statuses.has(behind, 'stunned')).toBe(false);
    const far = setup('stunner', ['stunnerChainCoil']);
    far.spawn('assaulter', { x: 0, y: 1, z: -10 });
    const outside = far.spawn('assaulter', { x: 7, y: 1, z: -10 });
    far.click();
    expect(far.statuses.has(outside, 'stunned')).toBe(false);
  });

  it('paraliż: wróg nie strzela (wieżyczka bez obrażeń gracza)', () => {
    // Pełna weryfikacja zachowania wroga jest w sekcji „reakcje wrogów” poniżej.
    expect(weaponDefinitions.get('stunner')?.fireMode).toBe('stun');
  });
});

// -------------------------------------------------------------------- EMP

describe('pistolet anty-dronowy ER-7', () => {
  it('dron i haker giną, piechota nie dostaje obrażeń, wieżyczka jest zagłuszona 4 s', () => {
    const h = setup('empPistol');
    const drone = h.spawn('drone', { x: 0, y: 2.6, z: -5 }, 18);
    const hacker = h.spawn('hacker', { x: 1, y: 2.6, z: -6 }, 24);
    const trooper = h.spawn('assaulter', { x: 0, y: 1, z: -4 });
    const turret = h.spawn('turret', { x: -1, y: 1, z: -7 }, 70);
    h.click();
    expect(h.damage.health(drone)?.dead).toBe(true);
    expect(h.damage.health(hacker)?.dead).toBe(true);
    expect(h.damage.health(trooper)?.current).toBe(1000);
    expect(h.damage.health(turret)?.current).toBe(70);
    expect(h.statuses.remaining(turret, 'jammed')).toBeCloseTo(4, 1);
    expect(h.statuses.has(trooper, 'jammed')).toBe(false);
    const wave = h.events.find((e) => e.name === 'gadget_emp_wave')!
      .payload as GameEvents['gadget_emp_wave'];
    expect(wave).toMatchObject({ radiusM: 9, coneDeg: 70 });
    expect(h.weapon.chargeRemainingS).toBeCloseTo(8, 1);
    h.click();
    expect(h.fired()).toBe(1);
  });

  it('stożek 70° i promień 9 m: cele poza nimi nie są rażone', () => {
    const h = setup('empPistol');
    const outsideCone = h.spawn('drone', { x: 6, y: 1, z: -3 }, 18);
    const tooFar = h.spawn('drone', { x: 0, y: 1, z: -10 }, 18);
    const inside = h.spawn('drone', { x: 2, y: 1, z: -6 }, 18);
    h.click();
    expect(h.damage.health(outsideCone)?.dead).toBe(false);
    expect(h.damage.health(tooFar)?.dead).toBe(false);
    expect(h.damage.health(inside)?.dead).toBe(true);
  });

  it('fala nie przechodzi przez ścianę', () => {
    const h = setup('empPistol');
    const behind = h.spawn('drone', { x: 0, y: 1, z: -6 }, 18);
    const turret = h.spawn('turret', { x: 1, y: 1, z: -6 }, 70);
    h.walls.push(-3);
    h.click();
    expect(h.damage.health(behind)?.dead).toBe(false);
    expect(h.statuses.has(turret, 'jammed')).toBe(false);
  });

  it('dodatki zmieniają liczby: promień, odnowienie, soczewka, zakłócacz', () => {
    expect(moddedWeapon('empPistol', ['empFieldAmplifier'])).toMatchObject({
      radiusM: 13,
    });
    expect(moddedWeapon('empPistol', ['empFastCharge'])).toMatchObject({
      chargeCooldownS: 5,
    });
    expect(moddedWeapon('empPistol', ['empLens'])).toMatchObject({
      coneDeg: 30,
      radiusM: 20,
    });
    expect(moddedWeapon('empPistol', ['empJammer'])).toMatchObject({
      jam: { durationS: 6, kinds: ['turret', 'hacker'], slowS: 4 },
    });
    const wide = setup('empPistol', ['empFieldAmplifier']);
    const d = wide.spawn('drone', { x: 0, y: 1, z: -12 }, 18);
    wide.click();
    expect(wide.damage.health(d)?.dead).toBe(true);
    const lens = setup('empPistol', ['empLens']);
    const narrow = lens.spawn('drone', { x: 4, y: 1, z: -8 }, 18);
    const far = lens.spawn('drone', { x: 0, y: 1, z: -19 }, 18);
    lens.click();
    expect(lens.damage.health(narrow)?.dead).toBe(false);
    expect(lens.damage.health(far)?.dead).toBe(true);
    const fast = setup('empPistol', ['empFastCharge']);
    fast.spawn('drone', { x: 0, y: 1, z: -4 }, 18);
    fast.click();
    expect(fast.weapon.chargeRemainingS).toBeCloseTo(5, 1);
  });

  it('Zakłócacz: wieżyczki i hakerzy 6 s, drony poza strefą obrażeń (do 1,3 promienia) są spowolnione', () => {
    const h = setup('empPistol', ['empJammer']);
    const turret = h.spawn('turret', { x: 0, y: 1, z: -5 }, 70);
    const slowDrone = h.spawn('drone', { x: 0, y: 1, z: -11 }, 18);
    const faraway = h.spawn('drone', { x: 0, y: 1, z: -12.5 }, 18);
    h.click();
    expect(h.statuses.remaining(turret, 'jammed')).toBeCloseTo(6, 1);
    expect(h.damage.health(slowDrone)?.dead).toBe(false);
    expect(h.statuses.has(slowDrone, 'slowed')).toBe(true);
    expect(h.statuses.has(faraway, 'slowed')).toBe(false);
    const plain = setup('empPistol');
    const d = plain.spawn('drone', { x: 0, y: 1, z: -11 }, 18);
    plain.click();
    expect(plain.statuses.has(d, 'slowed')).toBe(false);
  });

  it('Wzmacniacz pola i Szybkie ładowanie dzielą gniazdo', () => {
    expect(moduleDefinitions.get('empFieldAmplifier')!.slot).toBe(
      moduleDefinitions.get('empFastCharge')!.slot,
    );
  });
});

// ------------------------------------------------------------ slot 4, dane

describe('slot 4 — gadżet', () => {
  it('kategoria gadget i dopasowanie dodatków tylko do gadżetów', () => {
    expect(weaponCategoryOf('stunner')).toBe('gadget');
    expect(weaponCategoryOf('empPistol')).toBe('gadget');
    for (const id of ['stunnerCapacitor', 'stunnerChainCoil'])
      expect(moduleFitsWeapon(moduleDefinitions.get(id)!, 'stunner')).toBe(
        true,
      );
    expect(moduleFitsWeapon(moduleDefinitions.get('empLens')!, 'stunner')).toBe(
      false,
    );
    // Dodatki bez `weaponKinds` (np. podpalenie) nie pasują do gadżetów.
    expect(
      moduleFitsWeapon(moduleDefinitions.get('incendiary')!, 'stunner'),
    ).toBe(false);
    expect(
      moduleFitsWeapon(moduleDefinitions.get('incendiary')!, 'rifle'),
    ).toBe(true);
  });

  it('schemat wymaga ładunku gadżetu i odrzuca błędne pola', () => {
    const base = weaponDefinitions.get('stunner')!;
    expect(loadWeapon(base)).toEqual(base);
    expect(() => loadWeapon({ ...base, chargeCooldownS: 0 })).toThrow();
    expect(() => loadWeapon({ ...base, automatic: true })).toThrow();
    expect(() => loadWeapon({ ...base, chain: { count: -1 } })).toThrow();
    const emp = weaponDefinitions.get('empPistol')!;
    expect(() => loadWeapon({ ...emp, coneDeg: 0 })).toThrow();
    expect(() => loadWeapon({ ...emp, tagDamage: { drone: 5 } })).toThrow();
  });

  it('zestaw: gadżet jest ostatni, sam nie wystarcza, jest jeden', () => {
    const cat = weaponCategoryOf;
    expect(weaponLoadoutIssue(['rifle', 'pistol', 'stunner'], cat, false)).toBe(
      null,
    );
    expect(weaponLoadoutIssue(['stunner'], cat, false)).toBe('empty');
    expect(
      weaponLoadoutIssue(['rifle', 'stunner', 'empPistol'], cat, false),
    ).toBe('twoGadgets');
    expect(
      weaponLoadoutIssue(['rifle', 'pistol', 'sniper', 'stunner'], cat, true),
    ).toBe('tooMany');
    expect(normalizeWeaponOrder(['stunner', 'pistol', 'rifle'], cat)).toEqual([
      'rifle',
      'pistol',
      'stunner',
    ]);
    expect(gadgetOf(['rifle', 'empPistol'], cat)).toBe('empPistol');
    expect(gadgetOf(['rifle'], cat)).toBeNull();
    expect(gunSlotsOf(['rifle', 'stunner'], cat)).toEqual({
      primary: 'rifle',
      secondary: null,
    });
  });

  it('naprawa zapisu: stary zestaw bez gadżetu bez zmian, gadżet zostaje z bronią palną, sam znika', () => {
    const cat = weaponCategoryOf;
    expect(repairWeaponLoadout(['rifle', 'pistol'], cat, false)).toEqual([
      'rifle',
      'pistol',
    ]);
    expect(
      repairWeaponLoadout(
        ['stunner', 'pistol', 'rifle', 'empPistol'],
        cat,
        false,
      ),
    ).toEqual(['rifle', 'pistol', 'stunner']);
    expect(repairWeaponLoadout(['stunner'], cat, true)).toEqual([]);
    expect(repairWeaponLoadout(['empPistol', 'pistol'], cat, false)).toEqual([
      'pistol',
      'empPistol',
    ]);
  });

  it('klawisz 4 wskazuje gadżet, pusty slot daje null; klawisze 2 i 3 nie zmieniły się', () => {
    const cat = weaponCategoryOf;
    const set = ['rifle', 'pistol', 'stunner'];
    expect(weaponKeyTarget('weapon4', set, cat)).toBe(2);
    expect(weaponKeyTarget('weapon4', ['rifle', 'pistol'], cat)).toBeNull();
    expect(weaponKeyTarget('weapon2', set, cat)).toBe(0);
    expect(weaponKeyTarget('weapon3', set, cat)).toBe(1);
    expect(weaponKeyTarget('weapon3', ['rifle', 'stunner'], cat)).toBeNull();
  });

  it('equipGadget i unequipWeapon: gadżet można zdjąć, ostatniej broni palnej nie', () => {
    const cat = weaponCategoryOf;
    expect(equipGadget(['rifle', 'pistol'], 'stunner', cat)).toEqual([
      'rifle',
      'pistol',
      'stunner',
    ]);
    expect(equipGadget(['rifle', 'stunner'], 'empPistol', cat)).toEqual([
      'rifle',
      'empPistol',
    ]);
    expect(equipGadget(['rifle'], 'pistol', cat)).toBeNull();
    expect(unequipWeapon(['rifle', 'stunner'], 'stunner', cat)).toEqual([
      'rifle',
    ]);
    expect(unequipWeapon(['rifle', 'stunner'], 'rifle', cat)).toBeNull();
  });

  it('loadLoadout normalizuje zapis: stary bez gadżetu działa, nowy z gadżetem zachowuje go na końcu', () => {
    const make = (weapons: string[], modules = {}) =>
      loadLoadout({
        id: 'x',
        name: 'x',
        blade: 'plasmaBlade',
        weapons,
        powers: ['push'],
        tags: [],
        modules,
      });
    expect(make(['rifle', 'pistol']).weapons).toEqual(['rifle', 'pistol']);
    const withGadget = make(['stunner', 'rifle'], {
      stunner: ['stunnerChainCoil', 'empLens'],
    });
    expect(withGadget.weapons).toEqual(['rifle', 'stunner']);
    expect(withGadget.modules).toEqual({ stunner: ['stunnerChainCoil'] });
    expect(() => make(['stunner'])).not.toThrow();
  });
});

// ------------------------------------------------------- reakcje wrogów

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0).reverse()) dispose();
});

function arena(kind: string) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const world = new rapier.World({ x: 0, y: -20, z: 0 });
  const player = entities.create('player', 'player');
  damage.register(player, new Health(() => 10000), {
    stats: new Stats({ maxHealth: 10000 }),
  });
  const body = world.createRigidBody(
    RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0),
  );
  const collider = world.createCollider(
    ColliderDesc.capsule(0.55, 0.35).setCollisionGroups(
      interactionGroups(CollisionGroup.Player, 0xffff),
    ),
    body,
  );
  entities.bindCollider(player, collider.handle);
  hurtboxes.add(player, collider);
  const target = { x: 0, y: 1, z: 0 };
  const statuses = new StatusSystem(bus, damage, {
    position: () => target,
    targets: () => [player],
  });
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const manager = new EnemyManager(
    { bus, rng: new Rng('gadgets'), tuning },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      statuses,
      getTarget: () => ({ id: player, position: target }),
    },
  );
  const enemy = manager.spawn(kind, { x: 0, y: 0, z: -9 });
  world.step();
  cleanup.push(() => {
    manager.dispose();
    projectiles.dispose();
    statuses.dispose();
    world.free();
  });
  const step = (count = 1) => {
    for (let i = 0; i < count; i++) {
      damage.step(SIM_DT);
      statuses.step(SIM_DT);
      manager.step(SIM_DT);
      world.step();
      projectiles.step(SIM_DT);
    }
  };
  const health = () => damage.health(player)!.current;
  return { statuses, enemy, step, player, health, damage };
}

describe('reakcje wrogów na paraliż i zagłuszenie', () => {
  it.each(['turret', 'hacker'])(
    '%s: bez statusu atakuje (kontrola), ze statusem stunned nie atakuje przez cały paraliż',
    (kind) => {
      const control = arena(kind);
      let hurtAt = -1;
      for (let i = 0; i < 60 * 12 && hurtAt < 0; i++) {
        control.step();
        if (
          control.health() < 10000 ||
          control.statuses.has(control.player, 'jammed')
        )
          hurtAt = i;
      }
      // Kontrola musi trafić w gracza przed końcem okna paraliżu, inaczej test byłby pusty.
      expect(hurtAt).toBeGreaterThanOrEqual(0);
      expect(hurtAt).toBeLessThan(60 * 3);
      const c = arena(kind);
      c.statuses.apply(c.enemy.id, { id: 'stunned', durationS: 3 }, c.player);
      for (let i = 0; i < 60 * 3; i++) {
        c.step();
        expect(c.health()).toBe(10000);
        expect(c.statuses.has(c.player, 'jammed')).toBe(false);
      }
    },
  );

  it.each(['turret', 'hacker'])(
    '%s: zagłuszony (jammed) przestaje strzelać i hakować, po wygaśnięciu wraca do ataku',
    (kind) => {
      const c = arena(kind);
      c.statuses.apply(c.enemy.id, { id: 'jammed', durationS: 4 }, c.player);
      for (let i = 0; i < 60 * 4 - 2; i++) {
        c.step();
        expect(c.health()).toBe(10000);
        expect(c.statuses.has(c.player, 'jammed')).toBe(false);
      }
      let hurt = false;
      for (let i = 0; i < 60 * 12 && !hurt; i++) {
        c.step();
        hurt = c.health() < 10000 || c.statuses.has(c.player, 'jammed');
      }
      expect(hurt).toBe(true);
    },
  );
});
