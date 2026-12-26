// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { StartBlockedError } from '../../src/core/startBlocked';
import copy from '../../src/data/ui/gameplay.pl.json';
import status from '../../src/data/ui/missionStatus.pl.json';
import { showStartError, startErrorHref } from '../../src/ui/startError';

afterEach(() => document.body.replaceChildren());

it('zablokowana misja mówi graczowi, dlaczego nie wstała, i daje dwa wyjścia', () => {
  const root = showStartError(
    new StartBlockedError(status.missionLocked),
    '?scene=mission&mission=m08-kwarantanna&continue=1&debug=1&fx=lite',
  );
  expect(root.querySelector('h1')!.textContent).toBe(copy.startBlocked);
  expect(root.textContent).toContain(status.missionLocked);
  const links = [...root.querySelectorAll('a')];
  expect(links.map((a) => a.getAttribute('href'))).toEqual([
    '?scene=hub&debug=1&fx=lite',
    '?debug=1&fx=lite',
  ]);
  expect(document.activeElement).toBe(links[0]);
});

it('nieznany błąd nie pokazuje graczowi technicznej treści', () => {
  const root = showStartError(new Error('Nieznany pokój: run99'), '');
  expect(root.textContent).toContain(copy.startFailed);
  expect(root.textContent).toContain(copy.bootFailed);
  expect(root.textContent).not.toContain('run99');
});

it('wyjście do menu nie niesie sceny ani misji', () => {
  expect(startErrorHref('?scene=mission&mission=m01-maszty')).toBe('?');
});
