import { test, expect } from '@playwright/test';
import { LOAD_TIMEOUT, SIM_TIMEOUT } from './helpers';

const builds = [
  { id: 'blade', name: 'Ostrze', synergies: 1 }, // cassetteDancer
  { id: 'resonance', name: 'Moc', synergies: 1 }, // overloadResonance
  { id: 'gunner', name: 'Strzelec', synergies: 0 },
  // Ostrze i Moc zachowują obie synergie i dodają bladeDancer, parryLock, shockFracture.
  { id: 'bladeDancer', name: 'Tancerz ostrzy', synergies: 5 },
  // Moc ze Strzelcem: overloadResonance, emberRelay, resonancePistolero, resonanceSiphon, stormBringer, stormGunner.
  { id: 'resonancePistolero', name: 'Pistolero Rezonansu', synergies: 6 },
  { id: 'stormGunner', name: 'Burzowy strzelec', synergies: 6 },
];

for (const build of builds)
  test(`ekran wyboru buildu: ${build.name} startuje arenę`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/?scene=arena&debug=1&fx=lite&seed=build-e2e');
    const q = (name: string) =>
      page.evaluate((n) => window.__neoryder?.query(n), name);
    await expect
      .poll(() => q('state'), { timeout: LOAD_TIMEOUT })
      .toBe('select');
    await expect(
      page.getByRole('heading', { name: 'Wybierz zestaw' }),
    ).toBeVisible();
    const card = page.getByRole('button', { name: build.name, exact: true });
    await expect(card).toBeVisible();
    await card.click();
    await expect.poll(() => q('state')).toBe('playing');
    expect(await q('loadout')).toBe(build.id);
    if (build.id === 'resonancePistolero' || build.id === 'gunner') {
      expect(await q('heldItem')).toMatchObject({
        held: 'gun',
        swapping: false,
      });
      expect(await q('weapon')).toBe(
        build.id === 'gunner' ? 'rifle' : 'pistol',
      );
    }
    expect(await q('synergies')).toHaveLength(build.synergies);
    await expect(card).toBeHidden();
    await expect.poll(() => q('wave'), { timeout: SIM_TIMEOUT }).toBe(1);
    await expect
      .poll(() => q('enemies'), { timeout: SIM_TIMEOUT })
      .toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
