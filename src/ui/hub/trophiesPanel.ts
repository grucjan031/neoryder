import trophyData from '../../data/hub/trophies.json';
import { evaluateTrophies, loadTrophies } from '../../world/hubTrophies';
import type { TrophyCategory, TrophyStatus } from '../../world/hubTrophies';
import type { MetaManager } from '../../progression/meta';
import type { HubPanel } from './hubPanel';
import './trophiesPanel.css';

const data = loadTrophies(trophyData);
const SVG_NS = 'http://www.w3.org/2000/svg';
/** Sylwetki pamiątek (viewBox 24): tarcza, medal i zakładka. */
const SHAPES: Record<TrophyCategory, string> = {
  boss: 'M12 2 21 6v6c0 5-4 8.5-9 10-5-1.5-9-5-9-10V6z',
  medal: 'M12 9a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM8 2h8l-2.5 7h-3z',
  side: 'M5 3h14v18l-7-4-7 4z',
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  content?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function icon(category: TrophyCategory): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'trophy-icon');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', SHAPES[category]);
  path.setAttribute('fill', 'currentColor');
  svg.append(path);
  return svg;
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

/**
 * Panel stacji „Ściana trofeów”: pamiątki po bossach, medalach „Na czas” i zleceniach
 * pobocznych, wyliczane ze stanu meta. Niezdobyte są sylwetkami z „???”.
 */
export function createTrophiesPanel(ctx: {
  manager: Pick<MetaManager, 'state'>;
}): HubPanel {
  const manager = ctx.manager;
  const text = data.text;
  const root = el('div', 'trophy-panel');
  root.dataset.panel = 'trophies';
  let disposed = false;

  const card = (status: TrophyStatus): HTMLLIElement => {
    const { def, earned, medal } = status;
    const item = el('li', 'trophy-card');
    item.dataset.id = def.id;
    item.dataset.state = earned ? 'earned' : 'locked';
    item.dataset.category = def.category;
    if (medal) item.dataset.medal = medal;
    item.tabIndex = -1;
    const medalName = medal ? text.medals[medal] : null;
    item.setAttribute(
      'aria-label',
      earned
        ? [def.title, medalName, def.description].filter(Boolean).join('. ')
        : `${text.locked}. ${text.lockedHint}`,
    );
    const art = el('span', 'trophy-card__icon');
    art.append(icon(def.category));
    const body = el('div', 'trophy-card__body');
    body.append(
      el('h4', 'trophy-card__title', earned ? def.title : text.locked),
    );
    if (medalName) body.append(el('p', 'trophy-card__medal', medalName));
    body.append(
      el('p', 'trophy-card__text', earned ? def.description : text.lockedHint),
    );
    item.append(art, body);
    return item;
  };

  const cards = (): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>('.trophy-card'),
  ];

  root.addEventListener('keydown', (event) => {
    const all = cards();
    const current = (event.target as HTMLElement).closest<HTMLElement>(
      '.trophy-card',
    );
    if (!current) return;
    const index = all.indexOf(current);
    const target =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? all[Math.min(all.length - 1, index + 1)]
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? all[Math.max(0, index - 1)]
          : event.key === 'Home'
            ? all[0]
            : event.key === 'End'
              ? all[all.length - 1]
              : undefined;
    if (!target) return;
    event.preventDefault();
    current.setAttribute('tabindex', '-1');
    target.setAttribute('tabindex', '0');
    target.focus();
  });

  function refresh(): void {
    if (disposed) return;
    const focusId = (document.activeElement as HTMLElement | null)?.dataset?.id;
    const statuses = evaluateTrophies(data.trophies, manager.state);
    const done = statuses.filter((s) => s.earned).length;
    const count = el(
      'p',
      'trophy-panel__count',
      fill(text.count, { done, total: statuses.length }),
    );
    count.setAttribute('role', 'status');
    count.dataset.count = String(done);
    const sections = (['boss', 'medal', 'side'] as const).map((category) => {
      const section = el('section', 'trophy-group');
      section.dataset.category = category;
      section.append(
        el('h3', 'trophy-group__title', text.categories[category]),
      );
      const grid = el('ul', 'trophy-grid');
      for (const status of statuses)
        if (status.def.category === category) grid.append(card(status));
      section.append(grid);
      return section;
    });
    root.replaceChildren(
      el('h2', 'trophy-panel__heading', text.heading),
      count,
      el('p', 'trophy-panel__intro', text.intro),
      ...sections,
    );
    const all = cards();
    const keep = all.find((node) => node.dataset.id === focusId);
    (keep ?? all[0])?.setAttribute('tabindex', '0');
    if (keep && root.isConnected) keep.focus();
  }

  refresh();
  return {
    root,
    refresh,
    dispose(): void {
      disposed = true;
      root.remove();
    },
  };
}
