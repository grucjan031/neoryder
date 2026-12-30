// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import text from '../../src/data/ui/rematch.pl.json';
import { showRematchSummary } from '../../src/ui/rematchSummary';

const actions = { retry: vi.fn(), back: vi.fn(), save: vi.fn() };
const view = { tier: 1, s: 300, bosses: 6, completed: true };

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
});
afterEach(() => {
  document.body.replaceChildren();
  vi.clearAllMocks();
});

it('po błędzie zapisu Enter ratuje wynik zamiast zaczynać od nowa', () => {
  showRematchSummary({ ...view, status: 'error' }, actions);
  const focused = document.activeElement as HTMLButtonElement;
  expect(focused.textContent).toBe(text.saveRetry);
  focused.click();
  expect(actions.save).toHaveBeenCalledTimes(1);
  expect(actions.retry).not.toHaveBeenCalled();
});

it('po udanym zapisie główny jest „Jeszcze raz”, a ponowienia zapisu nie ma', () => {
  showRematchSummary({ ...view, status: 'saved' }, actions);
  expect(document.activeElement?.textContent).toBe(text.retry);
  expect(document.body.textContent).not.toContain(text.saveRetry);
});
