import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { MetaManager } from '../../src/progression/meta';
import { powerAtLevel } from '../../src/progression/patches';
import { loadPowerShop, powerShop } from '../../src/progression/powerShop';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import raw from '../../src/data/meta/powerShop.json';
import { RunManager } from '../../src/world/run';
import { generateSectorMap } from '../../src/world/sectorMap';
import { kuroganeSector } from '../../src/world/sectors';

const rich = () => {
  const meta = new MetaManager(createStarterMetaState());
  meta.debugAddData(20_000);
  meta.debugAddXp(1_000_000);
  return meta;
};

describe('cennik i poziomy spelli', () => {
  it('kupuje i ulepsza do 3 poziomu, pobierając ceny z danych', () => {
    const meta = rich();
    for (const [id, entry] of powerShop) {
      if (entry.price > 0) {
        expect(meta.powerLevel(id)).toBe(0);
        expect(() => meta.upgradePower(id)).toThrow();
        const before = meta.state.data;
        meta.buyPower(id);
        expect(before - meta.state.data).toBe(entry.price);
      }
      expect(meta.powerLevel(id)).toBe(1);
      expect(() => meta.buyPower(id)).toThrow();
      for (const [i, step] of entry.upgrades.entries()) {
        const before = meta.state.data;
        expect(meta.upgradePower(id)).toBe(i + 2);
        expect(before - meta.state.data).toBe(step.price);
        expect(meta.powerLevel(id)).toBe(i + 2);
      }
      const spent = meta.state.data;
      expect(() => meta.upgradePower(id)).toThrow();
      expect(meta.state.data).toBe(spent);
    }
  });

  it('odmawia bez NOX, bez poziomu gracza i dla nieznanej mocy, niczego nie zmieniając', () => {
    const poor = new MetaManager(createStarterMetaState());
    poor.debugAddXp(1_000_000);
    const broke = poor.state;
    expect(() => poor.buyPower('fireball')).toThrow();
    expect(poor.state).toEqual(broke);
    const novice = new MetaManager(createStarterMetaState());
    novice.debugAddData(20_000);
    const low = novice.state;
    expect(() => novice.buyPower('quantumAllies')).toThrow();
    expect(() => novice.buyPower('nie-ma')).toThrow();
    expect(novice.state).toEqual(low);
  });

  it('emituje zakup i ulepszenie', () => {
    const bus = new EventBus();
    const bought = vi.fn();
    const upgraded = vi.fn();
    bus.on('unlock_purchased', bought);
    bus.on('power_upgraded', upgraded);
    const meta = new MetaManager(rich().state, bus);
    meta.buyPower('stun');
    meta.upgradePower('stun');
    expect(bought).toHaveBeenCalledWith({ id: 'power:stun' });
    expect(upgraded).toHaveBeenCalledWith({ power: 'stun', level: 2 });
  });

  it('dwa sloty od początku, trzeci dopiero z perka thirdPower', () => {
    const meta = rich();
    for (const id of ['grab', 'stun']) meta.buyPower(id);
    expect(meta.powerSlots).toBe(2);
    const loadout = { ...meta.state.loadout, powers: ['push', 'grab', 'stun'] };
    expect(() => meta.setLoadout(loadout)).toThrow();
    const perks = vi
      .spyOn(meta, 'hasPerk')
      .mockImplementation((id) => id === 'thirdPower');
    expect(meta.powerSlots).toBe(3);
    meta.setLoadout(loadout);
    expect(meta.state.loadout.powers).toHaveLength(3);
    perks.mockRestore();
  });

  it('schemat cennika odrzuca brakującą moc, cenę ujemną i dwa ulepszenia mniej', () => {
    const { push, ...rest } = raw;
    expect(() => loadPowerShop(rest)).toThrow();
    expect(() =>
      loadPowerShop({ ...raw, push: { ...push, price: -1 } }),
    ).toThrow();
    expect(() =>
      loadPowerShop({
        ...raw,
        push: { ...push, upgrades: push.upgrades.slice(0, 1) },
      }),
    ).toThrow();
  });

  it('poziomy zamrożone w runie: późniejsze ulepszenie nie zmienia trwającego runu', () => {
    const meta = rich();
    meta.buyPower('grab');
    meta.upgradePower('grab');
    const manager = new RunManager(new EventBus(), {
      generateMap: (seed) => generateSectorMap(kuroganeSector, seed),
    });
    try {
      manager.newRun('spelle', 'custom', {
        loadout: { ...meta.loadout(), powers: ['push', 'grab'] },
        powerLevels: { push: 1, grab: meta.powerLevel('grab') as 2 },
        baseMaxHealth: 100,
      });
      const frozen = manager.serialize();
      expect(frozen.powerLevels).toMatchObject({ grab: 2 });
      meta.upgradePower('grab');
      expect(manager.serialize().powerLevels).toEqual(frozen.powerLevels);
      expect(meta.powerLevel('grab')).toBe(3);
      manager.restore(frozen);
      expect(manager.serialize().powerLevels).toMatchObject({ grab: 2 });
    } finally {
      manager.dispose();
    }
  });

  it('poziom nakłada się na kopię: definicja bazowa zostaje nietknięta', () => {
    const before = structuredClone(powerAtLevel('push', 1));
    powerAtLevel('push', 3);
    expect(powerAtLevel('push', 1)).toEqual(before);
  });
});
