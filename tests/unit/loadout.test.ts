import { describe, expect, it } from 'vitest';
import {
  loadLoadout,
  loadLoadoutDefinitions,
  loadoutDefinitions,
  savedLoadoutSchema,
  startWeaponIndex,
} from '../../src/progression/loadout';

const classic = {
  id: 'classic',
  cores: {},
  name: 'Klasyczny',
  blade: 'plasmaBlade',
  startHeld: 'blade',
  weapons: ['blaster'],
  powers: ['push'],
  tags: [],
};

describe('Loadout', () => {
  it('loads the seven presets (F2-17 hybrids) and preserves the F1 default', () => {
    expect([...loadoutDefinitions.keys()].sort()).toEqual([
      'blade',
      'bladeDancer',
      'classic',
      'gunner',
      'resonance',
      'resonancePistolero',
      'stormGunner',
    ]);
    expect(loadoutDefinitions.get('classic')).toEqual(classic);
    expect(loadoutDefinitions.get('blade')).toMatchObject({
      name: 'Ostrze',
      weapons: ['pistol'],
      powers: ['push'],
      tags: ['#build_blade'],
    });
    expect(loadoutDefinitions.get('resonance')).toMatchObject({
      name: 'Moc',
      weapons: ['blaster'],
      powers: ['chain', 'push'],
      tags: ['#build_resonance'],
    });
    expect(loadoutDefinitions.get('gunner')).toMatchObject({
      name: 'Strzelec',
      weapons: ['rifle', 'scatter'],
      powers: ['push'],
      tags: ['#build_gunner'],
    });
  });

  it('wybiera slot 3 Pistolero i domyślny slot 2 Strzelca po odczycie zapisu', () => {
    const pistolero = savedLoadoutSchema.parse(
      loadoutDefinitions.get('resonancePistolero'),
    );
    expect(pistolero.weapons).toEqual(['scatter', 'pistol']);
    expect(startWeaponIndex(pistolero)).toBe(1);
    expect(startWeaponIndex({ ...pistolero, startHeld: 'blade' })).toBe(0);
    const gunner = savedLoadoutSchema.parse(loadoutDefinitions.get('gunner'));
    expect(startWeaponIndex(gunner)).toBe(0);
  });

  it('odrzuca broń startową spoza zestawu', () => {
    expect(() =>
      loadLoadout({ ...classic, startHeld: 'gun', startWeapon: 'pistol' }),
    ).toThrow('Broń startowa musi należeć do listy weapons');
  });

  it.each([
    { cores: { power: 'slashWave' } },
    { cores: { blade: 'missing' } },
    { weapons: ['missing'] },
    { powers: ['missing'] },
    { blade: 'missing' },
    { weapons: ['blaster', 'blaster'] },
    { powers: ['push', 'push'] },
    { weapons: [] },
    { powers: [] },
    { weapons: ['pistol', 'rifle', 'scatter', 'sniper'] },
    { weapons: ['rifle', 'scatter', 'sniper', 'beam'] },
    { powers: ['push', 'shockwave', 'push'] },
    { id: '' },
    { name: '' },
    { tags: ['build_blade'] },
  ])('rejects invalid data: %j', (override) => {
    expect(() => loadLoadout({ ...classic, ...override })).toThrow();
  });

  it('accepts boundary slot counts, all known firearms and powers from data', () => {
    expect(loadLoadout(classic)).toEqual(classic);
    expect(
      loadLoadout({
        ...classic,
        weapons: ['pistol', 'beam'],
        powers: ['push', 'shockwave'],
      }).weapons,
    ).toEqual(['beam', 'pistol']);
    // Zapis runu sprzed slotów 1/2/3: trzy bronie przycina do głównej i podręcznej.
    expect(
      loadLoadout({ ...classic, weapons: ['rifle', 'sniper', 'pistol'] })
        .weapons,
    ).toEqual(['rifle', 'pistol']);
    expect(
      loadLoadout({ ...classic, weapons: ['beam', 'emp', 'sniper'] }).weapons,
    ).toEqual(['beam', 'emp']);
  });

  it('odczytuje zapis runu sprzed wprowadzenia rdzeni', () => {
    expect(loadLoadout({ ...classic, cores: undefined })).toEqual(classic);
  });

  it('rejects repeated loadout ids instead of overwriting data', () => {
    expect(() => loadLoadoutDefinitions([classic, classic])).toThrow(
      'Powtórzone id ekwipunku: classic',
    );
  });
});
