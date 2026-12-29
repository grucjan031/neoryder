import { expect, it } from 'vitest';
import {
  guns,
  measure,
  rifleIds,
  violations,
  zone,
} from '../../src/balance/weaponEffective';

it('rozróżnia strefy po obu stronach punktu celowania', () => {
  expect(zone(0, 0, false)).toBe('body');
  expect(zone(0, 0.47, false)).toBe('head');
  expect(zone(0, -0.47, true)).toBe('body');
  expect(zone(0.13, 0, true)).toBe('miss');
  expect(zone(0.24, 0.34, false)).toBe('miss');
});

it('uwzględnia trafienia echa niezależnie od naciśnięć spustu', () => {
  const g = guns.find((gun) => gun.id === 'parallax')!;
  const withEcho = measure(g, 4);
  const single = measure({ ...g, echo: undefined }, 4);
  expect(withEcho.cells[0]!.ttk).toBeLessThan(single.cells[0]!.ttk);
  expect(withEcho.cells[0]!.hit).toBeLessThanOrEqual(1);
});

it('R28-B na dziesięciu karabinach z danych gry', () => {
  const rows = guns
    .filter((g) => rifleIds.includes(g.id))
    .map((g) => measure(g, 128));
  expect(rows).toHaveLength(10);
  expect(violations(rows)).toEqual([]);
  const broken = rows.map((r) =>
    r.g.id === 'rifle'
      ? { ...r, cells: r.cells.map((c) => ({ ...c, ttk: 100 })) }
      : r,
  );
  expect(violations(broken)).toContain('M417N poza 20%');
}, 30000);

it('powtarza strumień i uwzględnia kompensację odrzutu', () => {
  const g = guns.find((g) => g.id === 'm260')!;
  const first = measure(g, 8);
  expect(measure(g, 8)).toEqual(first);
  expect(measure(g, 8, 0).cells.at(-1)!.hit).toBeLessThan(
    first.cells.at(-1)!.hit,
  );
});
