import { format, getLanguage, plural } from '../../core/i18n';
import text from '../../data/ui/hideout.pl.json';
import { playUiSound } from '../../audio/uiSounds';
import {
  HIDEOUT_MAX_LEVEL,
  hideoutIncome,
  hideoutLevel,
  hideoutOffer,
  hideoutTier,
  hideoutUpgrades,
} from '../../progression/hideout';
import { uiButton } from '../components/button';
import { el } from '../components/dom';
import type { HubPanelFactory } from './hubPanel';
import './upgradesPanel.css';

const accents = {
  amber: '#ffae1a',
  green: '#6dff4a',
  violet: '#8a5cff',
  blue: '#3d7bff',
  white: '#fff1d6',
};
const icons: Record<string, string> = {
  hackers: 'M3 4h18v12H3z M8 21h8 M12 16v5 M7 8l3 2-3 2 M13 12h4',
  radio:
    'M12 14v7 M8 21h8 M12 11v1 M8 7a6 6 0 0 0 0 8 M16 7a6 6 0 0 1 0 8 M5 4a10 10 0 0 0 0 14 M19 4a10 10 0 0 1 0 14',
  miners:
    'M5 3h14v18H5z M5 9h14 M5 15h14 M8 6h1 M8 12h1 M8 18h1 M13 6h3 M13 12h3 M13 18h3',
  drones:
    'M8 9h8v6H8z M8 9L4 5 M16 9l4-4 M8 15l-4 4 M16 15l4 4 M1 5h6 M17 5h6 M1 19h6 M17 19h6',
  smugglers: 'M3 8l9-5 9 5v10l-9 4-9-4z M3 8l9 5 9-5 M12 13v9 M8 5l9 5',
  intel: 'M3 4h18v16H3z M6 8h4v4H6z M16 8h2 M10 10h6v6H8 M6 16h2',
};

function icon(id: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', icons[id] ?? 'M4 4h16v16H4z');
  svg.append(path);
  return svg;
}

export const createUpgradesPanel: HubPanelFactory = (ctx) => {
  const root = el('div', 'upgrades ui-scroll');
  root.dataset.panel = 'upgrades';
  const status = el('p', 'upgrades__status');
  status.setAttribute('role', 'status');
  let busy = false;
  let disposed = false;
  let flash: string | undefined;
  let flashLevel = false;
  let pendingSave: string | undefined;
  const number = (n: number) =>
    new Intl.NumberFormat(getLanguage(), {
      maximumFractionDigits: 1,
    }).format(n);
  const rate = (n: number) => format(text.panel.perHour, { n: number(n) });

  async function buy(id: string): Promise<void> {
    if (busy || disposed) return;
    busy = true;
    try {
      if (!pendingSave) {
        ctx.manager.buyHideoutUpgrade(id);
        pendingSave = id;
        playUiSound('purchase');
      }
    } catch (error) {
      status.textContent =
        error instanceof Error ? error.message : text.panel.saveError;
      playUiSound('error');
      busy = false;
      refresh();
      return;
    }
    refresh();
    try {
      await ctx.save();
      flash = pendingSave;
      flashLevel = true;
      pendingSave = undefined;
      status.textContent = text.panel.built;
    } catch {
      status.textContent = text.panel.saveError;
      playUiSound('error');
    } finally {
      busy = false;
      if (!disposed) refresh();
    }
  }

  function refresh(): void {
    if (disposed) return;
    const active = document.activeElement;
    const focusId =
      root.contains(active) && active instanceof HTMLElement
        ? active.dataset.facility
        : undefined;
    const state = ctx.manager.state.hideout;
    const level = hideoutLevel(state);
    const income = hideoutIncome(state);
    const head = el('header', 'upgrades__head');
    const progress = el('div', 'upgrades__progress');
    const digit = el('strong', 'upgrades__level ui-num', number(level));
    digit.setAttribute(
      'aria-label',
      format(text.panel.level, { level: number(level) }),
    );
    progress.append(digit, el('h2', 'ui-heading', text.levels[level - 1]));
    const segments = el('div', 'upgrades__segments');
    segments.setAttribute('aria-hidden', 'true');
    for (let i = 1; i <= HIDEOUT_MAX_LEVEL; i++) {
      const segment = el('span', i <= level ? 'is-filled' : '');
      if (flashLevel && i === level) segment.classList.add('upgrades__flash');
      segments.append(segment);
    }
    const bought = hideoutUpgrades.facilities.reduce(
      (sum, facility) => sum + hideoutTier(state, facility),
      0,
    );
    const remaining = 2 * (level - 1) + 1 - bought;
    progress.append(
      segments,
      el(
        'p',
        undefined,
        level === HIDEOUT_MAX_LEVEL
          ? text.panel.levelMax
          : format(text.panel.toNext, {
              level: number(level + 1),
              count: format(plural(remaining, text.panel.purchases), {
                n: number(remaining),
              }),
            }),
      ),
    );
    const summary = el('div', 'upgrades__summary');
    for (const [label, value] of [
      [text.panel.incomePlay, income.play],
      [text.panel.incomeAway, income.away],
    ] as const) {
      const tile = el('div', 'upgrades__income');
      tile.append(
        el('span', undefined, label),
        el('strong', 'ui-num', rate(value)),
      );
      summary.append(tile);
    }
    summary.append(
      el(
        'p',
        undefined,
        format(text.panel.bonus, {
          n: number((level - 1) * hideoutUpgrades.income.levelBonus * 100),
        }),
      ),
      el(
        'p',
        undefined,
        format(text.panel.earned, { n: number(state?.earned ?? 0) }),
      ),
      el(
        'p',
        'upgrades__cap',
        format(text.panel.awayCap, {
          h: number(hideoutUpgrades.income.awayCapH),
        }),
      ),
    );
    head.append(progress, summary);
    const grid = el('div', 'upgrades__grid');
    for (const facility of hideoutUpgrades.facilities) {
      const copy = text.facilities[facility.id as keyof typeof text.facilities];
      const { tier, next, lock } = hideoutOffer(
        state,
        facility,
        ctx.manager.state.data,
      );
      const card = el('article', 'upgrades__card');
      const closed =
        busy ||
        (pendingSave !== facility.id &&
          (Boolean(lock) || Boolean(pendingSave)));
      // Zablokowany przycisk wypada z nawigacji, więc fokus bierze karta: bez niej klawiatura i pad nie przewiną listy.
      if (closed) card.tabIndex = 0;
      card.dataset.facility = facility.id;
      card.style.setProperty('--facility-accent', accents[facility.accent]);
      if (flash === facility.id) card.classList.add('upgrades__flash');
      const title = el('h3', 'ui-heading', copy.name);
      title.id = `hideout-name-${facility.id}`;
      card.setAttribute('aria-labelledby', title.id);
      title.prepend(icon(facility.id));
      const tiers = el('div', 'upgrades__tiers');
      tiers.setAttribute('role', 'img');
      tiers.setAttribute(
        'aria-label',
        format(text.panel.tier, { n: tier, max: facility.tiers.length }),
      );
      for (let i = 0; i < facility.tiers.length; i++)
        tiers.append(el('span', i < tier ? 'is-filled' : ''));
      card.append(
        title,
        el('p', 'upgrades__role', copy.role),
        tiers,
        el('strong', 'ui-num', rate(income.byFacility[facility.id] ?? 0)),
        el(
          'p',
          undefined,
          copy.tiers[tier - 1]?.description ?? copy.description,
        ),
      );
      const offer = el('div', 'upgrades__offer');
      if (next)
        offer.append(
          el('p', 'ui-kicker', text.panel.nextTier),
          el('h4', undefined, copy.tiers[tier]?.name),
          el('p', undefined, copy.tiers[tier]?.description),
          el(
            'strong',
            'ui-num',
            format(text.panel.adds, { n: number(next.income) }),
          ),
        );
      const reason =
        lock === 'level'
          ? format(text.panel.lockLevel, { n: next?.level ?? level })
          : lock === 'cost'
            ? format(text.panel.lockCost, {
                n: number((next?.cost ?? 0) - ctx.manager.state.data),
              })
            : lock === 'max'
              ? text.panel.max
              : '';
      const reasonNode = el('p', 'upgrades__lock', reason);
      reasonNode.id = `hideout-lock-${facility.id}`;
      const retry = pendingSave === facility.id;
      const button = uiButton({
        label: retry
          ? text.panel.retry
          : next
            ? format(text.panel.buy, { n: number(next.cost) })
            : text.panel.max,
        sound: false,
        onClick: () => {
          if (!busy && (retry || (!pendingSave && !lock)))
            void buy(facility.id);
        },
      });
      button.dataset.facility = facility.id;
      button.setAttribute('aria-disabled', String(closed));
      button.setAttribute('aria-describedby', reasonNode.id);
      offer.append(reasonNode, button);
      card.append(offer);
      grid.append(card);
    }
    root.replaceChildren(head, grid, status);
    if (focusId && root.isConnected) {
      const button = root.querySelector<HTMLButtonElement>(
        `button[data-facility="${focusId}"]`,
      );
      (button?.getAttribute('aria-disabled') === 'true'
        ? button.closest<HTMLElement>('article')
        : button
      )?.focus({ preventScroll: true });
    }
    flash = undefined;
    flashLevel = false;
  }
  refresh();
  return {
    root,
    refresh,
    dispose() {
      disposed = true;
      root.replaceChildren();
    },
  };
};
