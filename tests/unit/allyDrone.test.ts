import { describe, it, expect } from 'vitest';
import {
  droneModules,
  droneSelectionSchema,
  resolveDrone,
} from '../../src/allies/drone/droneSchema';
import { unlockDefinitions } from '../../src/progression/unlocksSchema';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';

describe('konfiguracja drona', () => {
  it('każda rola ma dwie bronie i dostęp do wspólnych dodatków', () => {
    for (const core of ['hunter', 'gunship', 'medic'] as const) {
      expect(
        [...droneModules.values()].filter(
          (m) => m.slot === 'weapon' && m.role === core,
        ),
      ).toHaveLength(2);
      expect(resolveDrone({ core, utility: 'armor' }).hp).toBe(84);
      expect(resolveDrone({ core, utility: 'sensor' }).rangeM).toBe(20);
      expect(resolveDrone({ core, utility: 'repair' }).respawnS).toBeCloseTo(
        7.2,
      );
    }
    for (const id of droneModules.keys())
      expect(unlockDefinitions.has('droneModule:' + id)).toBe(true);
    expect(
      droneSelectionSchema.safeParse({ core: 'medic', weapon: 'arc' }).success,
    ).toBe(false);
  });
  it('zakup rozlicza Dane, wybór roli zachowuje zamrożony loadout', () => {
    const meta = MetaManager.restore({
      ...createStarterMetaState(),
      xp: 1000,
      data: 1000,
    });
    meta.buyUnlock('drone:base');
    expect(meta.state.data).toBe(700);
    const frozen = meta.loadout();
    meta.buyUnlock('droneModule:arc');
    meta.equipDroneModule('arc');
    meta.buyUnlock('droneModule:medic');
    meta.equipDroneModule('medic');
    expect(frozen.drone).toEqual({ core: 'hunter' });
    expect(meta.loadout().drone).toEqual({ core: 'medic' });
  });
});
