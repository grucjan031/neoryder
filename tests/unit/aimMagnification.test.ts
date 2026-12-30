import { describe, expect, it } from 'vitest';
import {
  adsFovScale,
  adsMagnification,
  adsSensitivityScale,
} from '../../src/player/fpsCamera';
import { scopeVignetteOpacity } from '../../src/render/scopeVignette';
import { tuning } from '../../src/core/tuning';
import {
  weaponDefinitions,
  weaponSchema,
} from '../../src/combat/weapons/weaponSchema';
import {
  moduleDefinitions,
  moduleFitsWeapon,
} from '../../src/progression/moduleSchema';
import { moddedWeapon } from '../../src/progression/moddedWeapon';
import { weaponSheet } from '../../src/ui/hub/workshopState';

const DEG = Math.PI / 180;
const aim = tuning.player.aim;

describe('powiększenie w celowaniu (B-Z6)', () => {
  it('FOV = 2·atan(tan(bazowy/2) / powiększenie)', () => {
    for (const base of [70, 90, 110]) {
      for (const magnification of [1, 2.5, 4, 8]) {
        const scale = adsFovScale(
          { aimMagnification: magnification },
          base,
          0.72,
        );
        const fov = 2 * Math.atan(Math.tan(base * DEG * 0.5) / magnification);
        expect(base * scale * DEG).toBeCloseTo(fov, 9);
        // Realne powiększenie: tangens połowy FOV maleje dokładnie razy.
        expect(
          Math.tan(base * DEG * 0.5) / Math.tan(base * scale * DEG * 0.5),
        ).toBeCloseTo(magnification, 9);
      }
    }
    expect(adsFovScale({ aimMagnification: 1 }, 90, 0.72)).toBeCloseTo(1, 9);
  });

  it('bez pola zachowanie jak dotąd: aimFovScale broni albo wartość domyślna', () => {
    expect(adsFovScale({}, 90, aim.fovScale)).toBe(aim.fovScale);
    expect(adsFovScale({ aimFovScale: 0.45 }, 90, aim.fovScale)).toBe(0.45);
    // aimMagnification ma pierwszeństwo przed aimFovScale.
    expect(
      adsFovScale({ aimMagnification: 4, aimFovScale: 0.45 }, 90, 0.72),
    ).toBeCloseTo((2 * Math.atan(Math.tan(45 * DEG) / 4)) / (90 * DEG), 9);
  });

  it('czułość w ADS: 1 / powiększenie^0,8, własna wartość broni wygrywa', () => {
    const exp = aim.magnificationSensitivityExp;
    expect(exp).toBe(0.8);
    expect(adsSensitivityScale({}, exp)).toBeUndefined();
    expect(adsSensitivityScale({ aimMagnification: 1 }, exp)).toBeUndefined();
    expect(adsSensitivityScale({ aimMagnification: 4 }, exp)).toBeCloseTo(
      4 ** -0.8,
      9,
    );
    expect(
      adsSensitivityScale(
        { aimMagnification: 8, aimSensitivityScale: 0.5 },
        exp,
      ),
    ).toBe(0.5);
  });

  it('powiększenie w warsztacie: realna wartość (1×, 2,5×, 4×, 8×)', () => {
    expect(adsMagnification({}, 90)).toBe(1);
    expect(adsMagnification({ aimMagnification: 2.5 }, 90)).toBe(2.5);
    // Snajperka ma własny aimFovScale 0,45: pokazuje stosunek tangensów (~2,7×).
    expect(adsMagnification({ aimFovScale: 0.45 }, 90)).toBeCloseTo(2.71, 2);
    const zoom = (weapon: string, ...modules: string[]) =>
      weaponSheet(moddedWeapon(weapon, modules)!).zoom;
    expect(zoom('rifle')).toBe(1);
    expect(zoom('rifle', 'collimator')).toBe(1);
    expect(zoom('rifle', 'holo')).toBe(1);
    expect(zoom('rifle', 'prism')).toBe(2.5);
    expect(zoom('rifle', 'scope')).toBe(4);
    expect(zoom('svd30', 'scope8')).toBe(8);
  });

  it('winieta tylko dla lunet od 4× i narasta z postępem celowania', () => {
    const tune = aim.scopeVignette;
    expect(scopeVignetteOpacity(1, undefined, tune)).toBe(0);
    expect(scopeVignetteOpacity(1, 2.5, tune)).toBe(0);
    expect(scopeVignetteOpacity(0.2, 4, tune)).toBe(0);
    expect(scopeVignetteOpacity(1, 4, tune)).toBeCloseTo(tune.opacity, 9);
    expect(scopeVignetteOpacity(1, 8, tune)).toBeCloseTo(tune.opacity, 9);
    expect(scopeVignetteOpacity(0.7, 4, tune)).toBeGreaterThan(0);
    expect(scopeVignetteOpacity(0.7, 4, tune)).toBeLessThan(tune.opacity);
  });
});

describe('zestaw optyki 1×, 1×, 2,5×, 4×, 8×', () => {
  const rows: [string, number | undefined, number, number][] = [
    ['collimator', undefined, 0.6, 0.6],
    ['holo', undefined, 0.75, 0.45],
    ['prism', 2.5, 1.15, 0.35],
    ['scope', 4, 1.4, 0.25],
    ['scope8', 8, 1.8, 0.15],
  ];
  it.each(rows)(
    '%s: powiększenie, wejście i rozrzut',
    (id, zoom, inScale, spread) => {
      const optic = moduleDefinitions.get(id)!;
      const hosts = [...weaponDefinitions.values()].filter((base) =>
        moduleFitsWeapon(optic, base.id),
      );
      expect(hosts.length).toBeGreaterThan(0);
      for (const base of hosts) {
        const weapon = moddedWeapon(base.id, [id])!;
        expect(weapon.aimMagnification).toBe(zoom);
        expect(weapon.aimInScale).toBeCloseTo(
          (base.aimInScale ?? 1) * inScale,
          8,
        );
        expect(weapon.aimSpreadScale).toBeCloseTo(
          (base.aimSpreadScale ?? 1) * spread,
          8,
        );
        expect(weaponSchema.safeParse(weapon).success).toBe(true);
      }
    },
  );

  it('pole aimMagnification wymaga wartości ≥ 1', () => {
    const base = weaponDefinitions.get('rifle')!;
    for (const value of [0.5, 0, -1, NaN, Infinity])
      expect(
        weaponSchema.safeParse({ ...base, aimMagnification: value }).success,
      ).toBe(false);
    expect(
      weaponSchema.safeParse({ ...base, aimMagnification: 4 }).success,
    ).toBe(true);
  });

  it('luneta 8× tylko na SVD-30 i snajperce; chwyty przednie nie pasują do pistoletów', () => {
    const fits = (module: string) =>
      [...weaponDefinitions.keys()].filter((id) =>
        moduleFitsWeapon(moduleDefinitions.get(module)!, id),
      );
    expect(fits('scope8').sort()).toEqual(['sniper', 'svd30']);
    for (const id of ['foregrip', 'stabilizer'])
      for (const weapon of ['pistol', 'blaster', 'revolver'])
        expect(fits(id), `${id} / ${weapon}`).not.toContain(weapon);
    expect(fits('foregrip')).toContain('rifle');
    expect(fits('laser')).toContain('pistol');
    expect(fits('compensator')).not.toContain('clusterLauncher');
  });
});
