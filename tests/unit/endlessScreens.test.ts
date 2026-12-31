// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import text from '../../src/data/ui/endless.pl.json';
import { implantDefinitions } from '../../src/progression/implants';
import { EndlessScreens } from '../../src/ui/endlessScreens';
import { bindKeyboardNavigation } from '../../src/ui/padNavigation';

const score = {
  wave: 7,
  elapsedS: 180,
  threatTier: null,
  date: '2026-12-31T00:00:00.000Z',
  seed: 'test',
  build: { weapons: [], powers: [], blade: 'plasmaBlade' },
  squad: [],
  mutators: [],
};
const actions = { retry: vi.fn(), save: vi.fn(), leave: vi.fn() };
let screens: EndlessScreens;

afterEach(() => {
  screens.dispose();
  vi.clearAllMocks();
});
const main = () =>
  [...document.querySelectorAll('.ui-button--primary')].map(
    (button) => button.textContent,
  );

it('po błędzie zapisu główny przycisk i Enter ratują wynik, zamiast zaczynać od nowa', () => {
  screens = new EndlessScreens();
  screens.summary(score, { status: 'saving' }, actions);
  screens.summary(score, { status: 'error' }, actions);
  expect(main()).toEqual([text.saveRetry]);
  (document.activeElement as HTMLButtonElement).click();
  expect(actions.save).toHaveBeenCalledTimes(1);
  expect(actions.retry).not.toHaveBeenCalled();
});

it('po udanym zapisie główny jest „Jeszcze raz”', () => {
  screens = new EndlessScreens();
  screens.summary(score, { status: 'saved' }, actions);
  expect(main()).toEqual([text.retry]);
});

it('Esc nie przepuszcza wyboru implantu, przycisk „pomiń” nadal działa', () => {
  // jsdom nie liczy układu, a nawigacja pomija elementy bez wymiarów.
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
    {},
  ] as unknown as DOMRectList);
  const off = bindKeyboardNavigation(document);
  const choose = vi.fn();
  screens = new EndlessScreens();
  screens.offer([...implantDefinitions.values()].slice(0, 3), choose);
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );
  expect(choose).not.toHaveBeenCalled();
  document.querySelector<HTMLElement>('[data-action="skip"]')!.click();
  expect(choose).toHaveBeenCalledExactlyOnceWith();
  off();
  vi.restoreAllMocks();
});
