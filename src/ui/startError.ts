import './startError.css';
import copy from '../data/ui/gameplay.pl.json';
import { StartBlockedError } from '../core/startBlocked';

/** Adres wyjścia z nieudanego startu: zachowuje tylko tryb debug i lekką grafikę, bez misji i wznowienia. */
export function startErrorHref(search: string, scene?: string): string {
  const from = new URLSearchParams(search);
  const to = new URLSearchParams(scene ? { scene } : {});
  for (const key of ['debug', 'fx']) {
    const value = from.get(key);
    if (value !== null) to.set(key, value);
  }
  return `?${to}`;
}

/** Ekran zamiast sceny, która nie wstała: powód po ludzku i dwa wyjścia. */
export function showStartError(
  error: unknown,
  search: string = location.search,
): HTMLElement {
  const blocked = error instanceof StartBlockedError;
  const root = document.createElement('main');
  root.className = 'scene-error start-error';
  root.setAttribute('role', 'alert');
  const title = document.createElement('h1');
  title.className = 'ui-title';
  title.textContent = blocked ? copy.startBlocked : copy.startFailed;
  const text = document.createElement('p');
  text.textContent = blocked ? error.message : copy.bootFailed;
  const actions = document.createElement('nav');
  actions.className = 'start-error__actions';
  for (const [label, href, look] of [
    [
      copy.startToHub,
      startErrorHref(search, 'hub'),
      'ui-button ui-button--primary',
    ],
    [copy.startToMenu, startErrorHref(search), 'ui-button'],
  ] as const) {
    const link = document.createElement('a');
    link.className = `${look} ui-interactive`;
    link.href = href;
    link.textContent = label;
    actions.append(link);
  }
  root.append(title, text, actions);
  document.body.append(root);
  actions.querySelector('a')?.focus();
  return root;
}
