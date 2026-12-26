import { expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { EntityRegistry } from '../../src/core/entities';
import { DamageSystem, Health } from '../../src/combat/damage';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { GEAR_SLOTS, type GearRarity } from '../../src/core/metaTypes';
import {
  gearConfig,
  gearDefinitions,
  gearModifiers,
  gearTrigger,
  itemPower,
  resolveGear,
  rollGear,
} from '../../src/progression/gear';
import {
  describeGearModifier,
  describeGearTrigger,
  gearSetInfo,
} from '../../src/progression/gearText';
import { SynergySystem } from '../../src/progression/synergies';

function suit(set: string, rarity: GearRarity) {
  return GEAR_SLOTS.map((slot, i) => ({
    ...rollGear(set + '_' + slot, rarity, new Rng(i)),
    uid: 'g' + (i + 1),
    locked: false,
  }));
}
const sets = Object.keys(gearConfig.sets);
it.each([1, 5] as const)(
  'różne premie, atak i obrona na poziomie %i',
  (rarity) => {
    const fours = new Set<string>(),
      cores = new Set<string>();
    const bonuses = new Set<string>(),
      attacks = new Set<number>(),
      defenses = new Set<number>();
    for (const set of sets) {
      const items = suit(set, rarity);
      const stats = new Stats({
        damage: 1,
        attackSpeed: 1,
        maxHealth: 1,
        damageTaken: 1,
      });
      for (const m of resolveGear(items).modifiers) stats.add(m);
      const attack = stats.get('damage') * stats.get('attackSpeed'),
        defense = stats.get('maxHealth') / stats.get('damageTaken');
      attacks.add(attack);
      defenses.add(defense);
      fours.add(JSON.stringify(gearConfig.sets[set]!.four));
      cores.add(JSON.stringify(gearDefinitions.get(set + '_core')!.trigger));
      bonuses.add(JSON.stringify(gearConfig.sets[set]!.two));
      for (const item of items) {
        expect(itemPower(item)).toBeGreaterThanOrEqual(rarity === 1 ? 10 : 100);
        expect(itemPower(item)).toBeLessThanOrEqual(rarity === 1 ? 20 : 150);
      }
    }
    expect(bonuses.size).toBe(8);
    expect(fours.size).toBe(8);
    expect(cores.size).toBe(8);
    expect(attacks.size).toBe(8);
    expect(defenses.size).toBe(8);
  },
);
it.each(['pl', 'en'])(
  'opisuje wszystkie efekty i przedmioty (%s)',
  async (lang) => {
    vi.resetModules();
    const i18n = await import('../../src/core/i18n');
    i18n.setLanguageForTests(lang as 'pl' | 'en');
    const texts = await import('../../src/progression/gearText');
    for (const affix of gearConfig.affixes) {
      expect(
        texts.describeGearModifier({ ...affix, value: affix.max }),
      ).not.toMatch(/undefined|[{}#_]|[a-z][A-Z]/);
    }
    const names = new Set<string>();
    const defs = (await import('../../src/progression/gear')).gearDefinitions;
    for (const def of defs.values()) {
      names.add(def.name);
      const info = texts.gearSetInfo(def.set);
      expect(info.name).not.toContain('·');
      for (const rarity of [4, 5] as const) {
        const item = rollGear(def.id, rarity, new Rng(2));
        const trigger = gearTrigger(item);
        const lines = [
          ...Object.values(info),
          ...gearModifiers(item, '').map(texts.describeGearModifier),
          ...(trigger ? [texts.describeGearTrigger(trigger)] : []),
        ];
        for (const line of lines) {
          expect(line).toBeTruthy();
          expect(line).not.toMatch(/undefined|[{}#_]|[a-z][A-Z]/);
        }
      }
    }
    expect(names.size).toBe(32);
    expect(texts.gearSetInfo('ghost').name).toBe(
      lang === 'pl' ? 'Widmo Helixy' : 'Helixa Phantom',
    );
    i18n.setLanguageForTests('pl');
    vi.resetModules();
  },
);
it('pokazuje znak i przecinek', () => {
  expect(gearSetInfo('ghost').two).toBe('Odnowienie uniku −8%');
  expect(
    describeGearTrigger(gearDefinitions.get('ghost_core')!.trigger!),
  ).toContain('1,5\u00a0s');
  expect(
    describeGearModifier({ stat: 'damageTaken', type: 'mult', value: 0.8 }),
  ).toContain('−20%');
});
for (const rarity of [4, 5] as const)
  it.each(sets)('wyzwalacze %s na poziomie ' + rarity, (set) => {
    const bus = new EventBus(),
      registry = new EntityRegistry(bus),
      damage = new DamageSystem(bus, registry);
    const user = registry.create('player', 'player'),
      target = registry.create('dummy', 'enemy'),
      other = registry.create('dummy', 'enemy');
    const hp = new Health(() => 100),
      near = new Health(() => 100);
    hp.set(50);
    const stats = new Stats({
      attackSpeed: 1,
      moveSpeed: 1,
      damage: 1,
      damageTaken: 1,
    });
    damage.register(user, hp, { stats });
    damage.register(target, new Health(() => 1000));
    damage.register(other, near);
    let heat = 100,
      energy = 0;
    const point = { x: 0, y: 0, z: 0 };
    const applyStatus = vi.fn(() => true);
    const system = new SynergySystem(
      bus,
      {
        user,
        stats,
        damage,
        heal: (n) => hp.heal(n),
        addEnergy: (n) => (energy += n),
        coolWeapon: (n) => (heat = n === 'full' ? 0 : heat - n),
        targets: () => [target, other],
        position: (id) => ({ ...point, x: id === other ? 2 : 1 }),
        userPosition: () => point,
        applyStatus,
      },
      [],
    );
    system.setImplantTriggers(
      resolveGear(suit(set, rarity)).triggers.map(({ sourceId, trigger }) => ({
        implantId: sourceId,
        trigger,
      })),
    );
    const hit = (tag: string) =>
      damage.deal(target, { amount: 10, source: user, tags: [tag] });
    const kill = (tag: string) =>
      bus.emit('enemy_killed', { id: target, killer: user, tags: [tag] });
    const execute = () =>
      bus.emit('execute_performed', { attacker: user, target, point });
    const high = rarity === 5;
    switch (set) {
      case 'fang':
        bus.emit('parry_success', {
          defender: user,
          attacker: target,
          projectile: null,
        });
        expect(hit('#gun')).toBe(10);
        expect(hit('#melee')).toBeCloseTo(12.5);
        execute();
        execute();
        expect(hp.current).toBe(high ? 60 : 56);
        break;
      case 'edge':
        kill('#melee');
        expect(stats.get('moveSpeed')).toBeCloseTo(1.18);
        expect(hit('#melee')).toBeCloseTo(11.5);
        expect(applyStatus).toHaveBeenCalledWith(
          target,
          expect.objectContaining({ id: 'bleeding', durationS: high ? 5 : 3 }),
        );
        break;
      case 'echo':
        bus.emit('power_used', { user, power: 'push' });
        expect(hit('#power')).toBeCloseTo(high ? 11.8 : 11.2);
        kill('#power');
        expect(energy).toBe(15);
        break;
      case 'pulse':
        hit('#power');
        expect(near.current).toBe(96);
        kill('#power');
        expect(near.current).toBe(high ? 68 : 78);
        break;
      case 'scope':
        for (let i = 0; i < 5; i++) expect(hit('#gun')).toBe(10);
        expect(hit('#gun')).toBe(16);
        kill('#gun');
        expect(heat).toBe(high ? 65 : 80);
        break;
      case 'salvo':
        bus.emit('heat_changed', {
          id: user,
          max: 100,
          current: 100,
          overheated: true,
        });
        expect(near.current).toBe(75);
        expect(heat).toBe(0);
        kill('#gun');
        expect(stats.get('attackSpeed')).toBeCloseTo(high ? 1.18 : 1.12);
        break;
      case 'spark':
        damage.deal(user, { amount: 10, source: target, tags: [] });
        expect(
          damage.deal(user, { amount: 10, source: target, tags: [] }),
        ).toBeCloseTo(8);
        execute();
        expect(energy).toBe(high ? 14 : 8);
        expect(hp.current).toBe(high ? 37 : 35);
        break;
      case 'ghost':
        bus.emit('dash_used', { user, dir: point });
        expect(stats.get('damage')).toBeCloseTo(1.2);
        expect(applyStatus).toHaveBeenCalledWith(
          other,
          expect.objectContaining({
            id: 'slowed',
            durationS: high ? 2.5 : 1.5,
          }),
        );
        break;
      default:
        throw new Error(set);
    }
    system.dispose();
  });
