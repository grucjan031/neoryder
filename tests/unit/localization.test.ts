import { afterEach, expect, test, vi } from 'vitest';
import {
  format,
  localize,
  plural,
  setLanguageForTests,
} from '../../src/core/i18n';
afterEach(() => setLanguageForTests('pl'));
test('scalanie zachowuje kolejność źródła, liczby i nieznane identyfikatory', () => {
  const source = {
    names: ['a', 'b'],
    items: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'B' },
    ],
    n: 1,
  };
  setLanguageForTests('en');
  expect(
    localize(
      source,
      () => ({
        names: ['First'],
        items: [{ id: 'b', text: 'Second', extra: true }, { id: 'c' }],
        n: 2,
      }),
      'example',
    ),
  ).toEqual({
    names: ['First', 'b'],
    items: [
      { id: 'a', text: 'A' },
      { id: 'b', text: 'Second' },
    ],
    n: 1,
  });
  expect(localize(source, () => undefined, 'example')).toBe(source);
  setLanguageForTests('pl');
  expect(
    localize(
      source,
      () => {
        throw Error();
      },
      'example',
    ),
  ).toBe(source);
});
test('odmiana PL/EN i podstawianie wartości', () => {
  const forms = { one: 'one', few: 'few', many: 'many' };
  expect([1, 2, 12, 22, 0].map((n) => plural(n, forms))).toEqual([
    'one',
    'few',
    'many',
    'few',
    'many',
  ]);
  setLanguageForTests('en');
  expect(plural(1, { one: 'Item', other: 'Items' })).toBe('Item');
  expect(plural(2, { one: 'Item', other: 'Items' })).toBe('Items');
  expect(format('{n} {thing} ({n})', { n: 2, thing: 'Items' })).toBe(
    '2 Items (2)',
  );
});

test.each(['pl', 'en'] as const)(
  'NOX jest nieodmienne w języku %s',
  async (language) => {
    vi.resetModules();
    const i18n = await import('../../src/core/i18n');
    try {
      i18n.setLanguageForTests(language);
      const { rewardLabel } = await import('../../src/ui/achievementText');
      for (const data of [1, 2, 5, 12, 22, 125])
        expect(rewardLabel({ data })).toBe(`${data} NOX`);
      expect(rewardLabel({ data: 0 })).toBe('');
    } finally {
      i18n.setLanguageForTests('pl');
    }
  },
);
test('wtyczka ładuje nakładkę podczas importu JSON', async () => {
  vi.resetModules();
  const i18n = await import('../../src/core/i18n');
  try {
    i18n.setLanguageForTests('en');
    const { default: text } =
      await import('../../src/data/ui/settings.pl.json');
    expect(text.title).toBe('Settings');
  } finally {
    i18n.setLanguageForTests('pl');
  }
});
