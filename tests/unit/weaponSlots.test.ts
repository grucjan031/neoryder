import { describe, expect, it } from 'vitest';
import {
  weaponCategoryOf,
  weaponDefinitions,
} from '../../src/combat/weapons/weaponSchema';
import {
  equipWeaponInSlot,
  gunSlotsOf,
  normalizeWeaponOrder,
  repairWeaponLoadout,
  weaponCategories,
  weaponKeyTarget,
  weaponLoadoutIssue,
} from '../../src/combat/weapons/weaponSlots';

const cat = weaponCategoryOf;

describe('sloty broni 1/2/3', () => {
  it('każda broń ma znaną kategorię, a każda kategoria ma broń', () => {
    const used = new Set(
      [...weaponDefinitions.values()].map((w) => w.category),
    );
    for (const { id } of weaponCategories) expect(used.has(id), id).toBe(true);
    expect(cat('rifle')).toBe('rifle');
    expect(cat('blaster')).toBe('pistol');
  });

  it('reguły zestawu: jedna podręczna, druga główna tylko z perkiem', () => {
    expect(weaponLoadoutIssue([], cat, false)).toBe('empty');
    expect(weaponLoadoutIssue(['blaster', 'pistol'], cat, true)).toBe(
      'twoSidearms',
    );
    expect(weaponLoadoutIssue(['rifle', 'sniper'], cat, false)).toBe(
      'twoPrimaries',
    );
    expect(weaponLoadoutIssue(['rifle', 'sniper'], cat, true)).toBeNull();
    expect(weaponLoadoutIssue(['rifle', 'sniper', 'pistol'], cat, true)).toBe(
      'tooMany',
    );
    expect(normalizeWeaponOrder(['pistol', 'rifle'], cat)).toEqual([
      'rifle',
      'pistol',
    ]);
    expect(
      repairWeaponLoadout(['pistol', 'rifle', 'sniper'], cat, true),
    ).toEqual(['rifle', 'pistol']);
    expect(repairWeaponLoadout(['rifle', 'sniper'], cat, false)).toEqual([
      'rifle',
    ]);
  });

  it('klawisze: 1 — ostrze, 2 — główna, 3 — podręczna albo druga główna', () => {
    expect(weaponKeyTarget('weapon1', ['blaster'], cat)).toBe('blade');
    expect(weaponKeyTarget('weapon2', ['blaster'], cat)).toBeNull();
    expect(weaponKeyTarget('weapon3', ['blaster'], cat)).toBe(0);
    expect(weaponKeyTarget('weapon2', ['rifle', 'pistol'], cat)).toBe(0);
    expect(weaponKeyTarget('weapon3', ['rifle', 'pistol'], cat)).toBe(1);
    expect(weaponKeyTarget('weapon3', ['rifle'], cat)).toBeNull();
    expect(gunSlotsOf(['sniper', 'rifle'], cat)).toEqual({
      primary: 'sniper',
      secondary: 'rifle',
    });
  });

  it('włożenie do slotu wypiera jego zawartość i przenosi broń między slotami', () => {
    expect(
      equipWeaponInSlot(['blaster'], 'rifle', 'primary', cat, false),
    ).toEqual(['rifle', 'blaster']);
    expect(
      equipWeaponInSlot(
        ['rifle', 'blaster'],
        'pistol',
        'secondary',
        cat,
        false,
      ),
    ).toEqual(['rifle', 'pistol']);
    expect(
      equipWeaponInSlot(
        ['rifle', 'blaster'],
        'sniper',
        'secondary',
        cat,
        false,
      ),
    ).toBeNull();
    expect(
      equipWeaponInSlot(['rifle', 'blaster'], 'sniper', 'secondary', cat, true),
    ).toEqual(['rifle', 'sniper']);
    // Ta sama broń przechodzi ze slotu 3 do 2.
    expect(
      equipWeaponInSlot(['rifle', 'sniper'], 'sniper', 'primary', cat, true),
    ).toEqual(['sniper']);
  });
});
