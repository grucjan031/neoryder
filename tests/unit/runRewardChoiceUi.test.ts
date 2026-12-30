// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import type { RewardCard } from '../../src/core/metaTypes';
import { showRunRewardChoice } from '../../src/ui/runRewardChoice';
import type { RewardChoiceHandle } from '../../src/ui/runRewardChoice';

const cards: RewardCard[] = [
  { id: 'weapon:svd30', kind: 'weapon', weaponId: 'svd30' },
  { id: 'module:holo', kind: 'module', moduleId: 'holo', fits: ['blaster'] },
  { id: 'xp:stock0', kind: 'xp', amount: 120 },
];
let handle: RewardChoiceHandle | undefined;

afterEach(() => {
  handle?.dispose();
  handle = undefined;
  document.body.replaceChildren();
});

const key = (code: string) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));

it('pokazuje trzy karty z nazwami, rodzajami i opisem pasującej broni', () => {
  handle = showRunRewardChoice({ cards, claim: async () => {} });
  const buttons = [
    ...document.querySelectorAll<HTMLElement>('[data-testid=reward-card]'),
  ];
  expect(buttons.map((b) => b.dataset.kind)).toEqual([
    'weapon',
    'module',
    'xp',
  ]);
  expect(buttons[0]!.textContent).toContain('SVD-30');
  expect(buttons[1]!.textContent).toContain('Pasuje do');
  expect(buttons[2]!.textContent).toContain('+120');
  expect(
    document.querySelector('[role=dialog]')?.getAttribute('aria-modal'),
  ).toBe('true');
});

it('klawisze 1/2/3 wybierają kartę, Enter ją odbiera', async () => {
  const claim = vi.fn(async () => {});
  handle = showRunRewardChoice({ cards, claim });
  key('Digit2');
  expect(document.activeElement?.getAttribute('data-card-id')).toBe(
    'module:holo',
  );
  (document.activeElement as HTMLElement).blur();
  key('Enter');
  await Promise.resolve();
  expect(claim).toHaveBeenCalledTimes(1);
  expect(claim).toHaveBeenCalledWith(cards[1]);
});

it('klik odbiera kartę raz i zamyka nakładkę', async () => {
  const claim = vi.fn(async () => {});
  handle = showRunRewardChoice({ cards, claim });
  const first = document.querySelector<HTMLButtonElement>(
    '[data-card-id="weapon:svd30"]',
  )!;
  first.click();
  first.click();
  await vi.waitFor(() =>
    expect(document.querySelector('.reward-choice')).toBeNull(),
  );
  expect(claim).toHaveBeenCalledTimes(1);
});

it('błąd zapisu zostawia nakładkę i pozwala wybrać ponownie', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const claim = vi
    .fn<(card: RewardCard) => Promise<void>>()
    .mockRejectedValueOnce(new Error('dysk'))
    .mockResolvedValueOnce(undefined);
  handle = showRunRewardChoice({ cards, claim });
  document
    .querySelector<HTMLButtonElement>('[data-card-id="xp:stock0"]')!
    .click();
  await vi.waitFor(() =>
    expect(
      document.querySelector('.reward-choice__status')?.textContent,
    ).toContain('Nie udało się'),
  );
  expect(document.querySelector('.reward-choice')).not.toBeNull();
  document
    .querySelector<HTMLButtonElement>('[data-card-id="xp:stock0"]')!
    .click();
  await vi.waitFor(() =>
    expect(document.querySelector('.reward-choice')).toBeNull(),
  );
  expect(claim).toHaveBeenCalledTimes(2);
});

it('karta ekwipunku pokazuje ikonę przedmiotu w kolorze poziomu i nazwę zestawu', () => {
  handle = showRunRewardChoice({
    cards: [
      {
        id: 'gear:fang_core',
        kind: 'gear',
        item: { defId: 'fang_core', rarity: 4, affixes: [] },
      },
    ],
    claim: async () => {},
  });
  const card = document.querySelector<HTMLElement>('[data-kind=gear]')!;
  expect(card.dataset.rarity).toBe('4');
  expect(
    card.querySelector('.reward-card__art > .gear-icon[data-rarity="4"]'),
  ).not.toBeNull();
  expect(card.querySelector('.reward-card__glyph')).toBeNull();
  expect(card.textContent).toContain('Zestaw Kieł Kurogane');
});

it('trudny run: nagłówek pokazuje stopień łupu i numer wyboru', () => {
  handle = showRunRewardChoice({
    cards,
    stage: 3,
    round: 1,
    rounds: 2,
    claim: async () => {},
  });
  expect(document.querySelector('.ui-kicker')?.textContent).toContain(
    'Świetny łup',
  );
  expect(document.querySelectorAll('.reward-choice__pip--on')).toHaveLength(3);
  expect(
    document.querySelector('[data-testid=reward-round]')?.textContent,
  ).toContain('Wybór 1 z 2');
});
