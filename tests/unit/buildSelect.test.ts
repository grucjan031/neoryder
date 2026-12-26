// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import dataEn from '../../src/data/i18n/en/ui/buildSelect.pl.json';
import data from '../../src/data/ui/buildSelect.pl.json';
import { BuildSelect, buildOptions } from '../../src/ui/buildSelect';

afterEach(() => {
  document.body.replaceChildren();
});

it('dane ekranu: trzy czyste buildy i trzy hybrydy, każda z aktywną synergią', () => {
  const { options } = buildOptions(data);
  const clean = options.filter((o) => !o.hybrid);
  const hybrids = options.filter((o) => o.hybrid);
  expect(clean.map((o) => o.id)).toEqual(['blade', 'resonance', 'gunner']);
  expect(hybrids.map((o) => o.id)).toEqual([
    'bladeDancer',
    'resonancePistolero',
    'stormGunner',
  ]);
  for (const option of clean)
    expect(option.synergies).toEqual(
      option.id === 'resonance'
        ? ['Rezonans przeciążenia']
        : option.id === 'blade'
          ? ['Tancerz kaset']
          : [],
    );
  for (const option of hybrids)
    expect(option.synergies.length).toBeGreaterThan(0);
  expect(options.find((o) => o.id === 'bladeDancer')!.synergies).toEqual([
    'Tancerz ostrzy',
    'Tancerz kaset',
    'Rezonans przeciążenia',
    'Rygiel',
    'Iskrowy rozłam',
  ]);
  for (const option of options) {
    expect(option.weapons.length).toBeGreaterThan(0);
    expect(option.powers.length).toBeGreaterThan(0);
  }
});

it('odrzuca nieznany i powtórzony ekwipunek', () => {
  const build = (id: string) => ({ id, description: 'x' });
  expect(() =>
    buildOptions({ ...data, builds: [build('blade'), build('nieMa')] }),
  ).toThrow(/nieznany ekwipunek nieMa/);
  expect(() =>
    buildOptions({ ...data, builds: [build('blade'), build('blade')] }),
  ).toThrow(/powtórzony ekwipunek blade/);
});

it('ekran: pokazanie ustawia fokus na pierwszej karcie, wybór chowa ekran raz', () => {
  const onSelect = vi.fn();
  const screen = new BuildSelect({ onSelect });
  const root = document.querySelector<HTMLElement>('.build-select')!;
  expect(root.hidden).toBe(true);
  screen.show();
  expect(screen.visible).toBe(true);
  const first = document.activeElement as HTMLButtonElement;
  expect(first.dataset.loadout).toBe('blade');
  expect(first.getAttribute('aria-labelledby')).toBe('build-select-blade-name');
  const gunner = document.querySelector<HTMLButtonElement>(
    '[data-loadout="gunner"]',
  )!;
  gunner.click();
  gunner.click();
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('gunner');
  expect(root.hidden).toBe(true);
  screen.dispose();
  expect(document.querySelector('.build-select')).toBeNull();
});

it('rząd „Ostrze:” pokazuje tylko dostępne ostrze i przekazuje jawny wybór', () => {
  const onSelect = vi.fn();
  const screen = new BuildSelect({ onSelect });
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>('[data-blade]'),
  ];
  expect(buttons.map((b) => b.dataset.blade)).toEqual([
    'plasmaBlade',
    'infernoBlade',
    'voltBlade',
  ]);
  expect(buttons[0]?.querySelector('span')?.textContent).toBe('Plazmowe');
  expect(
    document.querySelector('.build-select__blades-label')?.textContent,
  ).toBe('Ostrze:');
  expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
  screen.show();
  buttons[0]!.click();
  document.querySelector<HTMLButtonElement>('[data-loadout="blade"]')!.click();
  expect(onSelect).toHaveBeenCalledExactlyOnceWith('blade', 'plasmaBlade');
  screen.dispose();
});

it('odrzuca nieznane ostrze w danych ekranu', () => {
  expect(() =>
    buildOptions({
      ...data,
      blade: {
        title: 'Ostrze:',
        options: [{ id: 'nieMa', name: 'X', description: 'x' }],
      },
    }),
  ).toThrow();
});

it('nazwy ostrzy nie powtarzają etykiety „Ostrze:” / „Blade:”', () => {
  for (const option of data.blade.options)
    expect(option.name).not.toMatch(/ostrze/i);
  for (const option of dataEn.blade.options)
    expect(option.name).not.toMatch(/blade/i);
});
