import { z } from 'zod';
import { playUiSound } from '../../audio/uiSounds';
import { TREE_IDS } from '../../core/metaTypes';
import { talentIndex, talentTrees } from '../../progression/talentSchema';
import type { TalentPlace } from '../../progression/talentSchema';
import { describeTalent } from '../../progression/talents';
import textData from '../../data/ui/talents.pl.json';
import uiText from '../../data/ui/ui.pl.json';
import { achievementText } from '../achievementText';
import { createLockIcon } from '../achievementIcons';
import { uiButton } from '../components/button';
import { uiBadge } from '../components/controls';
import { el } from '../components/dom';
import { bindUiFeedback } from '../components/feedback';
import { uiConfirm } from '../components/modal';
import { createTabs } from '../components/tabs';
import { perkImage } from '../perkHud';
import { createAchievementsPanel } from './achievementsPanel';
import type { HubPanel, HubPanelFactory } from './hubPanel';
import { talentNodeState } from './talentState';
import type { TalentNodeState } from './talentState';
import './talentsPanel.css';

const text = z
  .strictObject({
    freePoints: z.string(),
    spentPoints: z.string(),
    level: z.string(),
    nextLevel: z.string(),
    maxLevel: z.string(),
    treePoints: z.string(),
    pathProgress: z.string(),
    cost: z.string(),
    states: z.strictObject({
      bought: z.string(),
      available: z.string(),
      points: z.string(),
      locked: z.string(),
    }),
    reasons: z.strictObject({ locked: z.string(), points: z.string() }),
    detailsHint: z.string(),
    position: z.string(),
    buy: z.string(),
    owned: z.string(),
    treesLabel: z.string(),
    reset: z.string(),
    resetConfirm: z.strictObject({
      title: z.string(),
      message: z.string(),
      confirm: z.string(),
    }),
    resetDone: z.string(),
    bought: z.string(),
    saveFailed: z.string(),
  })
  .parse(textData);

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

interface Card {
  readonly place: TalentPlace;
  /** Numer ścieżki w zakładce (strzałki góra/dół). */
  readonly row: number;
  readonly button: HTMLButtonElement;
  readonly status: HTMLElement;
  /** Łącznik od poprzedniego perka. */
  readonly link?: HTMLElement;
}

/** Opis z wyróżnionymi liczbami. */
function richDescription(description: string): HTMLElement {
  const node = el('p', 'talents-details__text');
  for (const part of description.split(/([+−]?\d+(?:[.,]\d+)?%?)/))
    if (part)
      node.append(/\d/.test(part) ? el('strong', undefined, part) : part);
  return node;
}

function perkPicture(id: string, className: string): HTMLImageElement {
  const image = el('img', className);
  image.src = perkImage(id);
  image.alt = '';
  image.draggable = false;
  image.decoding = 'async';
  return image;
}

export const createTalentsPanel: HubPanelFactory = (ctx) => {
  const { manager } = ctx;
  const root = el('div', 'talents-panel');
  const trees = TREE_IDS.map((id) => talentTrees.get(id)!);
  const tabs = createTabs({
    prefix: 'talents',
    label: text.treesLabel,
    tabs: [
      ...trees.map(({ tree, name }) => ({ id: tree, label: name })),
      { id: 'achievements', label: achievementText.panel.tabAchievements },
    ],
    onSelect: (id) => showTab(id),
  });
  const tabPoints = new Map<string, HTMLElement>();
  for (const [id, button] of tabs.buttons) {
    button.dataset.tab = id;
    button.dataset.tree = id;
    if (id === 'achievements') continue;
    const points = el('span', 'talents-tab__points');
    tabPoints.set(id, points);
    button.append(points);
  }
  root.append(tabs.root);

  const stage = el('div', 'talents-panel__stage');
  const treesEl = el('div', 'talents-panel__trees ui-scroll');
  const side = el('aside', 'talents-panel__side');

  const freeEl = el('strong', 'talents-panel__free');
  const spentEl = el('span', 'talents-panel__spent');
  const levelEl = el('span', 'talents-panel__level');
  const head = el('div', 'talents-panel__head');
  const summary = el('div', 'talents-panel__summary');
  summary.append(
    el('span', 'talents-panel__free-label', text.freePoints),
    spentEl,
    levelEl,
  );
  head.append(freeEl, summary);

  const statusEl = el('div', 'talents-panel__status');
  statusEl.setAttribute('role', 'status');
  const details = el('div', 'talents-panel__details ui-scroll');
  details.setAttribute('aria-live', 'polite');
  const action = el('div', 'talents-panel__action');
  const resetBtn = uiButton({
    label: text.reset,
    variant: 'quiet',
    onClick: () => void reset(),
  });
  resetBtn.classList.add('talents-panel__reset');
  const foot = el('div', 'talents-panel__foot');
  foot.append(statusEl, resetBtn);
  side.append(head, details, action, foot);
  stage.append(treesEl, side);
  root.append(stage);

  // Zakładka „Naszywki Iskry”: terminal talentów to miejsce trwałej progresji postaci.
  const achievements = createAchievementsPanel(manager);
  const achievementsView = el(
    'section',
    'talents-panel__achievements ui-scroll',
  );
  achievementsView.id = 'talents-view-achievements';
  achievementsView.hidden = true;
  achievementsView.append(achievements.root);
  root.append(achievementsView);

  const cards: Card[] = [];
  const sections = new Map<string, HTMLElement>();
  const progress = new Map<string, HTMLElement>();
  let disposed = false;
  let busy = false;
  /** Trwający zapis; perk kliknięty w tym czasie czeka na niego, zamiast przepaść. */
  let saving: Promise<void> = Promise.resolve();
  let queued = false;
  let selected: Card | undefined;

  const view = () => ({
    talents: manager.state.talents,
    freePoints: manager.freePoints,
  });
  const stateOf = (card: Card): TalentNodeState =>
    talentNodeState(card.place, view());

  const setStatus = (message: string): void => {
    statusEl.textContent = message;
  };

  const save = async (): Promise<void> => {
    try {
      await ctx.save();
    } catch {
      setStatus(text.saveFailed);
    }
  };

  const reasonOf = (card: Card, state: TalentNodeState): string => {
    if (state === 'locked')
      return fill(text.reasons.locked, {
        name: card.place.previous?.name ?? '',
      });
    if (state === 'points')
      return fill(text.reasons.points, {
        n: card.place.node.cost - manager.freePoints,
      });
    return state === 'bought' ? text.owned : '';
  };

  const renderDetails = (): void => {
    details.replaceChildren();
    action.replaceChildren();
    if (!selected) {
      details.append(el('p', 'talents-panel__hint', text.detailsHint));
      return;
    }
    const card = selected;
    const { node, path, index } = card.place;
    const state = stateOf(card);
    const header = el('div', 'talents-details__head');
    header.append(
      el('h3', 'talents-details__name', node.name),
      uiBadge(
        text.states[state],
        state === 'bought'
          ? 'success'
          : state === 'available'
            ? 'accent'
            : 'neutral',
      ),
    );
    const picture = perkPicture(node.id, 'talents-details__picture');
    picture.dataset.state = state;
    details.append(
      picture,
      header,
      el(
        'p',
        'talents-details__meta',
        fill(text.position, {
          path: path.name,
          n: index + 1,
          total: path.perks.length,
        }),
      ),
      richDescription(describeTalent(node)),
    );
    const reason = reasonOf(card, state);
    if (reason) {
      const line = el('p', 'talents-details__reason');
      line.dataset.state = state;
      if (state === 'locked') line.append(createLockIcon());
      line.append(reason);
      details.append(line);
    }
    if (state === 'bought') return;
    const buyBtn = uiButton({
      label: fill(text.buy, { n: node.cost }),
      variant: 'primary',
      sound: false,
      onClick: () => void buy(card),
    });
    buyBtn.classList.add('talents-details__buy');
    buyBtn.dataset.action = 'buy-talent';
    buyBtn.setAttribute('aria-disabled', String(state !== 'available'));
    bindUiFeedback(buyBtn, state === 'available' ? false : 'error');
    action.append(buyBtn);
  };

  const select = (card: Card): void => {
    // Odmowa dotyczyła poprzedniego perku; nieudany zapis zostaje na widoku.
    if (selected !== card && statusEl.textContent !== text.saveFailed)
      setStatus('');
    selected = card;
    side.dataset.tree = card.place.tree.tree;
    for (const other of cards)
      other.button.setAttribute('aria-pressed', String(other === card));
    renderDetails();
  };

  const refresh = (): void => {
    achievements.refresh();
    const { talents, freePoints } = view();
    freeEl.textContent = String(freePoints);
    freeEl.dataset.active = String(freePoints > 0);
    const total = manager.talentPoints;
    spentEl.textContent = fill(text.spentPoints, {
      spent: total - freePoints,
      total,
    });
    levelEl.textContent = `${fill(text.level, { n: manager.level })} · ${
      manager.xpProgress.xpForNext === null
        ? text.maxLevel
        : fill(text.nextLevel, { n: manager.level + 1 })
    }`;
    resetBtn.disabled = talents.length === 0;
    for (const { tree, paths } of trees) {
      tabPoints.get(tree)!.textContent = fill(text.treePoints, {
        n: manager.spentInTree(tree),
      });
      for (const path of paths) {
        const owned = path.perks.filter(({ id }) => talents.includes(id));
        const label = progress.get(path.id)!;
        label.textContent = fill(text.pathProgress, {
          n: owned.length,
          total: path.perks.length,
        });
        label.dataset.full = String(owned.length === path.perks.length);
      }
    }
    for (const card of cards) {
      const state = stateOf(card);
      const { node } = card.place;
      card.button.dataset.state = state;
      card.button.setAttribute(
        'aria-label',
        `${node.name}. ${text.states[state]}, ${fill(text.cost, { n: node.cost })}`,
      );
      card.status.replaceChildren(
        state === 'locked' ? createLockIcon() : '',
        state === 'bought'
          ? text.states.bought
          : fill(text.cost, { n: node.cost }),
      );
      if (card.link)
        card.link.dataset.state =
          state === 'bought'
            ? 'bought'
            : state === 'locked'
              ? 'locked'
              : 'open';
    }
    renderDetails();
  };

  const buy = async (card: Card): Promise<void> => {
    if (busy) {
      if (queued) return;
      queued = true;
      await saving;
      queued = false;
    }
    if (disposed || busy) return;
    const state = stateOf(card);
    if (state !== 'available') {
      setStatus(
        state === 'bought' ? text.states.bought : reasonOf(card, state),
      );
      playUiSound('error');
      return;
    }
    busy = true;
    try {
      manager.buyTalent(card.place.node.id);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
      playUiSound('error');
      busy = false;
      refresh();
      return;
    }
    playUiSound('purchase');
    setStatus(fill(text.bought, { name: card.place.node.name }));
    saving = save();
    await saving;
    busy = false;
    if (disposed) return;
    refresh();
    // W trakcie zapisu gracz mógł już wybrać inny perk: wybór zostaje przy nim.
    if (selected === card) card.button.focus();
    card.button.classList.remove('talents-node--new');
    void card.button.offsetWidth;
    card.button.classList.add('talents-node--new');
  };

  async function reset(): Promise<void> {
    if (disposed || busy) return;
    const ok = await uiConfirm({
      title: text.resetConfirm.title,
      message: text.resetConfirm.message,
      confirmLabel: text.resetConfirm.confirm,
      cancelLabel: uiText.cancel,
      destructive: true,
    });
    if (!ok || disposed) return;
    try {
      manager.resetTalents();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
      refresh();
      return;
    }
    setStatus(text.resetDone);
    await save();
    if (!disposed) refresh();
  }

  /** Strzałki: lewo/prawo po ścieżce, góra/dół między ścieżkami zakładki. */
  const neighbour = (card: Card, dx: number, dy: number): Card | undefined =>
    cards.find(
      (other) =>
        other.place.tree === card.place.tree &&
        other.row === card.row + dy &&
        other.place.index === card.place.index + dx,
    );

  const buildCard = (place: TalentPlace, row: number): Card => {
    const button = el('button', 'talents-node ui-interactive');
    button.type = 'button';
    button.dataset.nodeId = place.node.id;
    button.setAttribute('aria-pressed', 'false');
    const medal = el('span', 'talents-node__medal');
    medal.append(perkPicture(place.node.id, 'talents-node__image'));
    const status = el('span', 'talents-node__status');
    button.append(
      medal,
      el('span', 'talents-node__name', place.node.name),
      status,
    );
    const card: Card = {
      place,
      row,
      button,
      status,
      ...(place.previous ? { link: el('span', 'talents-link') } : {}),
    };
    card.link?.setAttribute('aria-hidden', 'true');
    button.addEventListener('focus', () => select(card));
    button.addEventListener('click', (event) => {
      select(card);
      const state = stateOf(card);
      playUiSound(state === 'locked' || state === 'points' ? 'error' : 'hover');
      // Enter i pad (kliknięcie bez wskaźnika) przechodzą od razu do zakupu.
      if (event.detail === 0 && state === 'available')
        action.querySelector<HTMLButtonElement>('button')?.focus();
    });
    button.addEventListener('keydown', (event) => {
      const step = (
        {
          ArrowLeft: [-1, 0],
          ArrowRight: [1, 0],
          ArrowUp: [0, -1],
          ArrowDown: [0, 1],
        } as Record<string, [number, number]>
      )[event.key];
      if (!step) return;
      const target = neighbour(card, step[0], step[1]);
      if (!target) return;
      event.preventDefault();
      target.button.focus();
    });
    bindUiFeedback(button, false);
    return card;
  };

  for (const tree of trees) {
    const section = el('section', 'talents-tree');
    section.dataset.tree = tree.tree;
    section.hidden = true;
    section.setAttribute('aria-label', tree.name);
    tree.paths.forEach((path, row) => {
      const lane = el('div', 'talents-path');
      lane.dataset.path = path.id;
      lane.setAttribute('role', 'group');
      lane.setAttribute('aria-label', path.name);
      const heading = el('div', 'talents-path__head');
      const label = el('span', 'talents-path__progress');
      progress.set(path.id, label);
      const title = el('h3', 'talents-path__name', path.name);
      heading.append(
        title,
        label,
        el('p', 'talents-path__summary', path.summary),
      );
      const perks = el('div', 'talents-path__perks');
      for (const { id } of path.perks) {
        const card = buildCard(talentIndex.get(id)!, row);
        cards.push(card);
        const cell = el('div', 'talents-path__cell');
        if (card.link) cell.append(card.link);
        cell.append(card.button);
        perks.append(cell);
      }
      lane.append(heading, perks);
      section.append(lane);
    });
    sections.set(tree.tree, section);
    treesEl.append(section);
  }

  function showTab(id: string): void {
    const achievementsTab = id === 'achievements';
    achievementsView.hidden = !achievementsTab;
    stage.hidden = achievementsTab;
    for (const [tree, section] of sections) section.hidden = tree !== id;
    if (achievementsTab) {
      achievements.refresh();
      return;
    }
    if (selected?.place.tree.tree === id) return;
    // Pierwszy perk, który gracz może teraz kupić; inaczej pierwszy w zakładce.
    const own = cards.filter((card) => card.place.tree.tree === id);
    select(own.find((card) => stateOf(card) === 'available') ?? own[0]!);
  }

  tabs.select(TREE_IDS[0]);
  refresh();

  const panel: HubPanel = {
    root,
    refresh,
    dispose(): void {
      disposed = true;
      achievements.dispose();
      root.remove();
    },
    actions: [
      { keys: '{navigate}', label: uiText.navigate, decorative: true },
      { keys: '{confirm}', label: uiText.select, decorative: true },
      { keys: '{tabs}', label: uiText.tabs, decorative: true },
    ],
    cycleTab: (direction) => tabs.cycle(direction),
  };
  return panel;
};
