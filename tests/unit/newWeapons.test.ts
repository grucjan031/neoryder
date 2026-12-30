import { describe, expect, it, vi } from 'vitest';
import { measure, scenarios } from '../../src/balance/weaponEffective';
import type { ProjectileSpec } from '../../src/combat/weapons/projectiles';
import { Weapon } from '../../src/combat/weapons/weapon';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { achievementDefinitions } from '../../src/progression/achievementsSchema';
import { MetaManager } from '../../src/progression/meta';
import { moddedWeapon } from '../../src/progression/moddedWeapon';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  skinDefinitions,
  skinFitsWeapon,
} from '../../src/progression/skinSchema';
import { unlockDefinitions } from '../../src/progression/unlocksSchema';

describe('nowe bronie w katalogu i progresji', () => {
  it.each([
    { id: 'revolver', model: 'revolver', cost: { data: 160 }, minLevel: 3 },
    { id: 'smg', model: 'smg', cost: { data: 130 }, minLevel: 2 },
    { id: 'pulseBow', model: 'pulse_bow', cost: { data: 360 }, minLevel: 5 },
    { id: 'crossbow', model: 'mag_crossbow', cost: { data: 220 }, minLevel: 5 },
    { id: 'sg8', model: 'sg8', cost: { data: 170 }, minLevel: 6 },
    { id: 'pm45', model: 'pm45', cost: { data: 180 }, minLevel: 7 },
    { id: 'r90', model: 'r90', cost: { data: 200 }, minLevel: 8 },
  ])(
    '$id ma model, odblokowanie i własny skin za mistrzostwo',
    ({ id, model, cost, minLevel }) => {
      expect(weaponDefinitions.get(id)?.model).toBe(model);
      const unlock = unlockDefinitions.get('weapon:' + id);
      expect(unlock?.cost).toEqual(cost);
      expect(unlock?.minLevel).toBe(minLevel);
      expect(unlock?.requiresAchievement).toBe(
        id === 'crossbow' ? 'droga-strzelca' : undefined,
      );
      const mastery = id === 'pulseBow' ? 'mistrz-pulse-bow' : 'mistrz-' + id;
      expect(achievementDefinitions.get(mastery)).toMatchObject({
        kind: 'counter',
        counter: 'kills_' + id,
        target: 150,
        reward: { data: 10, unlocks: ['skin:' + mastery] },
      });
      const skin = skinDefinitions.get(mastery)!;
      expect(skin.weapons).toEqual([id]);
      expect(skinFitsWeapon(skin, id)).toBe(true);
    },
  );
});

function rig(id: string) {
  const bus = new EventBus();
  const spawn = vi.fn<(spec: ProjectileSpec) => number>(() => 1);
  const definition = weaponDefinitions.get(id)!;
  const weapon = new Weapon(
    1,
    { bus, rng: new Rng('nowe'), tuning },
    new Stats({ heatCapacity: 1000, coolingRate: 0 }),
    { projectiles: { spawn } },
    definition,
  );
  const step = (input: Partial<Parameters<Weapon['step']>[1]> = {}) =>
    weapon.step(SIM_DT, {
      triggerHeld: false,
      origin: { x: 0, y: 0, z: 0 },
      dir: { x: 0, y: 0, z: -1 },
      ...input,
    });
  return { weapon, spawn, step };
}

const spreadOf = (
  id: string,
  input: { moving?: boolean; sprinting?: boolean; airborne?: boolean },
) => {
  const { weapon, step } = rig(id);
  step(input);
  return weapon.halfAngleDeg;
};

describe('tożsamość nowych broni', () => {
  it('PM-45 jako jedyna broń palna nie płaci rozrzutem za bieg i ślizg', () => {
    for (const input of [{ moving: true }, { sprinting: true }])
      expect(spreadOf('pm45', input)).toBe(spreadOf('pm45', {}));
    expect(spreadOf('smg', { sprinting: true })).toBeGreaterThan(
      spreadOf('smg', {}),
    );
    expect(
      [...weaponDefinitions.values()]
        .filter((w) => 'sprintSpreadScale' in w && w.sprintSpreadScale === 1)
        .map((w) => w.id),
    ).toEqual(['pm45']);
    // Skok nadal rozrzuca jak w każdej broni.
    expect(spreadOf('pm45', { airborne: true })).toBeGreaterThan(
      spreadOf('pm45', {}),
    );
  });

  it('SG-8 strzela ciągle po sześć śrucin, a jeden strzał jest słabszy niż z Rozpraszacza', () => {
    const { weapon, spawn, step } = rig('sg8');
    for (let i = 0; i < 60; i++) step({ triggerHeld: true });
    expect(weapon.shots).toBeGreaterThanOrEqual(3);
    expect(spawn).toHaveBeenCalledTimes(weapon.shots * 6);
    const single = (id: string) => {
      const def = weaponDefinitions.get(id)!;
      if (def.fireMode !== 'spread') throw new Error('Test wymaga strzelby');
      return def.damage * def.pellets;
    };
    expect(single('sg8')).toBeLessThan(single('scatter'));
  });

  it('R-90 to jeden mocny, kopiący strzał ze spadkiem obrażeń na dystansie', () => {
    const { weapon, spawn, step } = rig('r90');
    for (let i = 0; i < 40; i++) step({ triggerHeld: true });
    expect(weapon.shots).toBe(1);
    expect(spawn.mock.calls[0]![0]).toMatchObject({
      damage: 120,
      damageFalloff: { startM: 12, endM: 30, minScale: 0.45 },
    });
    const gun = weaponDefinitions.get('r90')!;
    const revolver = weaponDefinitions.get('revolver')!;
    if (gun.fireMode !== 'projectile' || revolver.fireMode !== 'projectile')
      throw new Error('Test wymaga pocisków');
    expect(gun.damage).toBeGreaterThan(2 * revolver.damage);
    expect(gun.recoil!.verticalDeg).toBeGreaterThan(2);
  });

  it.each([
    ['sg8', 'foregrip'],
    ['sg8', 'compensator'],
    ['pm45', 'compensator'],
    ['pm45', 'foregrip'],
    ['r90', 'compensator'],
    ['r90', 'collimator'],
  ])('%s przyjmuje dodatek %s i zmienia parametry', (weapon, module) => {
    expect(moddedWeapon(weapon, [module])).not.toEqual(
      weaponDefinitions.get(weapon),
    );
  });
});

describe('porównanie skuteczności z bronią tej samej kategorii', () => {
  type Gun = Parameters<typeof measure>[0];
  const geometric = (id: string, cases: typeof scenarios) => {
    const def = weaponDefinitions.get(id) as Gun;
    const { cells } = measure(def, 256, undefined, cases);
    return Math.exp(
      cells.reduce((sum, c) => sum + Math.log(c.ttk), 0) / cells.length,
    );
  };

  it.each([
    // Strzelby porównujemy w ich zasięgu, R-90 do 20 m (dalej z założenia słabnie).
    { id: 'sg8', reference: 'scatter', reachM: 13 },
    { id: 'pm45', reference: 'smg', reachM: Infinity },
    { id: 'r90', reference: 'revolver', reachM: 20 },
  ])(
    '$id mieści się w ±10% broni $reference',
    ({ id, reference, reachM }) => {
      const cases = scenarios.filter((s) => s.d <= reachM);
      const ratio = geometric(id, cases) / geometric(reference, cases);
      expect(ratio).toBeGreaterThan(0.9);
      expect(ratio).toBeLessThan(1.1);
    },
    60_000,
  );
});

describe('zakup i wyposażenie', () => {
  it.each(['sg8', 'pm45', 'r90'])(
    '%s: poziom blokuje zakup, po kupnie broń trafia do zestawu i przetrwa zapis',
    (id) => {
      const unlock = unlockDefinitions.get('weapon:' + id)!;
      const meta = new MetaManager(createStarterMetaState());
      meta.debugAddData(1000);
      expect(() => meta.buyUnlock(unlock.id)).toThrow();
      meta.debugAddXp(1_000_000);
      const before = meta.state.data;
      meta.buyUnlock(unlock.id);
      expect(meta.state.data).toBe(before - unlock.cost.data);
      meta.setLoadout({ ...meta.state.loadout, weapons: [id] });
      const restored = MetaManager.restore(meta.serialize());
      expect(restored.state.loadout.weapons).toEqual([id]);
    },
  );

  it('zapis sprzed nowych broni wczytuje się bez zmian', () => {
    const legacy = new MetaManager(createStarterMetaState()).serialize();
    expect(MetaManager.restore(legacy).serialize()).toEqual(legacy);
  });
});
