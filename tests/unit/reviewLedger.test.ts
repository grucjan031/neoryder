import { it, expect } from 'vitest';
const inventoryModule = '../../tools/review/inventory.mjs',
  ledgerModule = '../../tools/review/ledger.mjs';
const { normalize, hash, changedMaps, maps } = await import(inventoryModule);
const { counts, regressions, reviewed } = await import(ledgerModule);
it('normalizacja zachowuje kolejność tablic, ignoruje kolejność kluczy', () => {
  const digest = (v: unknown) => hash(JSON.stringify(normalize(v)));
  expect(digest({ a: [1, 2], b: 3 })).toBe(digest({ b: 3, a: [1, 2] }));
  expect(digest([1, 2])).not.toBe(digest([2, 1]));
});
it('kolejka sortuje punkty, zachowuje kamerę i filtruje statystyki także w pełnym wykazie', async () => {
  const { reviewPoints, reviewScore } = await import(ledgerModule);
  const finding = {
    position: { x: 0, y: 1, z: 2 },
    player: { x: 1, y: 0, z: 2 },
    rule: 'unreachable',
    message: 'Brak dojścia',
    reproduce: { url: '?scene=map-walk', console: 'tp 1 2 90 0 0' },
    count: 2,
  };
  const items = Array.from({ length: 30 }, (_, i) => ({
    ...finding,
    path: String(i),
    score: reviewScore + i / 2,
    severity: 'error',
  }));
  const rows = [
    ...items,
    { ...items[0], score: 1, rule: 'spawnInView' },
    { ...items[0], score: 100, severity: 'info' },
  ];
  const shortlist = reviewPoints(rows);
  expect(shortlist).toHaveLength(20);
  expect(shortlist[0]).toMatchObject({
    path: '29',
    description: finding.message,
    count: 2,
    reproduce: { console: [finding.reproduce.console] },
  });
  const all = reviewPoints(rows, true);
  expect(all).toHaveLength(30);
  expect(all.find((row: { path: string }) => row.path === '0')).toMatchObject({
    rules: ['unreachable', 'spawnInView'],
    score: reviewScore,
    count: 4,
  });
});
it('zmiana hasha wraca na listę, wynik innej reguły jej nie równoważy', () => {
  const rows = Object.fromEntries(
    maps().map((m: { id: string; hash: string }) => [m.id, { hash: m.hash }]),
  );
  expect(changedMaps(rows)).toEqual([]);
  const aliases = { meshWithoutCollision: 'noCollisionLargeProp' };
  expect(
    regressions(
      { noCollisionLargeProp: 2 },
      { meshWithoutCollision: 2 },
      aliases,
    ),
  ).toEqual([]);
  expect(
    regressions(
      { noCollisionLargeProp: 3 },
      { meshWithoutCollision: 2, noCollisionLargeProp: 2 },
      aliases,
    ),
  ).toHaveLength(1);
  rows.run1.hash = 'stary';
  expect(changedMaps(rows)).toEqual(['run1']);
  expect(
    regressions(counts([{ severity: 'error', rule: 'overlap' }]), {
      forbiddenColor: 1,
    }),
  ).toHaveLength(1);
});
it('przegląd dotyczy aktualnej wersji i zachowuje autora oraz liczbę zgłoszeń', () => {
  const item = { hash: 'new' },
    entry = { hash: 'new', status: 'audit-ok', findings: 3 };
  expect(reviewed(item, entry, 'QA', 'sprawdzono', 2)).toMatchObject({
    status: 'shots-reviewed',
    by: 'QA',
    reports: 2,
  });
  expect(() =>
    reviewed(item, { ...entry, hash: 'old' }, 'QA', 'OK', 0),
  ).toThrow();
  expect(() =>
    reviewed(item, { ...entry, status: 'unreviewed' }, 'QA', 'OK', 0),
  ).toThrow();
});
