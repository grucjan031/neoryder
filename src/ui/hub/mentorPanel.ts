import { format, getLanguage } from '../../core/i18n';
import text from '../../data/ui/mentor.pl.json';
import npcTexts from '../../data/hub/npcs.pl.json';
import uiText from '../../data/ui/ui.pl.json';
import { powerDefinitions } from '../../combat/powers/definitions';
import type { PowerLevel } from '../../combat/powers/powerSchema';
import { playUiSound } from '../../audio/uiSounds';
import { mentorComment, mentorStage, mentorTexts } from '../../world/hubMentor';
import type { MentorMoment } from '../../world/hubMentor';
import { uiButton } from '../components/button';
import { bindUiFeedback } from '../components/feedback';
import { el, uniqueId } from '../components/dom';
import { uiConfirm } from '../components/modal';
import { createPowerIcon } from '../powerIcon';
import type { HubPanelFactory } from './hubPanel';
import {
  highlightNumbers,
  slotAction,
  slotLoadout,
  spellLevels,
  spellTile,
  spellTiles,
} from './mentorState';
import type { SpellLevelCard, SpellTile } from './mentorState';
import './mentorPanel.css';

const ROMAN = ['I', 'II', 'III'] as const;
const roman = (level: number): string => ROMAN[level - 1] ?? String(level);

function pips(owned: number): HTMLElement {
  const node = el('span', 'mentor__pips');
  node.setAttribute('aria-hidden', 'true');
  for (let i = 1; i <= ROMAN.length; i++)
    node.append(el('span', i <= owned ? 'is-filled' : undefined));
  return node;
}

/** Nauka u Seweryna: zakup i ulepszanie spelli, sloty ekwipunku, próba na strzelnicy. */
export const createMentorPanel: HubPanelFactory = (ctx) => {
  const { manager } = ctx;
  const root = el('div', 'mentor');
  root.dataset.panel = 'mentor';
  const list = el('section', 'mentor__list');
  list.setAttribute('aria-label', text.listLabel);
  const detail = el('section', 'mentor__detail ui-scroll');
  root.append(list, detail);
  const status = el('p', 'mentor__status');
  status.setAttribute('role', 'status');
  const quote = el('blockquote', 'mentor__quote');

  const number = (n: number): string =>
    new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 1 }).format(
      n,
    );
  const nox = (n: number): string =>
    n === 0 ? text.free : format(text.card.price, { n: number(n) });

  let selected =
    manager.state.loadout.powers[0] ?? spellTiles(manager)[0]?.id ?? 'push';
  let busy = false;
  /** Trwająca zmiana z zapisem; zakup kliknięty w tym czasie czeka na nią, zamiast przepaść. */
  let current: Promise<void> = Promise.resolve();
  let queued = false;
  let disposed = false;
  /** Zmiana jest w stanie gry, ale zapis się nie powiódł; do ponowienia blokuje kolejne zakupy. */
  let unsaved = false;
  let flash: { id: string; level: number } | null = null;
  let picks = 0;
  const pick = (count: number): number => picks++ % count;
  let said = mentorComment({ kind: 'idle' }, manager.level, pick);

  const say = (moment: MentorMoment): void => {
    said = mentorComment(moment, manager.level, pick);
  };

  async function store(): Promise<boolean> {
    try {
      await ctx.save();
      unsaved = false;
      return true;
    } catch {
      unsaved = true;
      status.textContent = text.saveError;
      playUiSound('error');
      return false;
    }
  }

  /** Zmiana w `MetaManager`, a potem zapis; komunikat dopiero po udanym zapisie. */
  function run(change: () => string): Promise<void> {
    if (busy || disposed || unsaved) return Promise.resolve();
    busy = true;
    return (current = apply(change));
  }

  async function apply(change: () => string): Promise<void> {
    try {
      const done = change();
      refresh();
      if (await store()) status.textContent = done;
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : text.error;
      playUiSound('error');
    } finally {
      busy = false;
      if (!disposed) refresh();
    }
  }

  async function retry(): Promise<void> {
    if (busy || disposed) return;
    busy = true;
    if (await store()) status.textContent = '';
    busy = false;
    if (!disposed) refresh();
  }

  function refuse(tile: SpellTile): void {
    if (busy || unsaved || !tile.next) return;
    const locked = tile.state === 'locked';
    status.textContent = locked
      ? format(text.card.lockLevel, { n: tile.next.minLevel })
      : format(text.card.lockNox, {
          n: number(tile.next.price - manager.state.data),
        });
    say({ kind: locked ? 'low' : 'poor' });
    playUiSound('error');
    refresh();
  }

  async function learn(id: string): Promise<void> {
    if (busy) {
      if (queued) return;
      queued = true;
      await current;
      queued = false;
    }
    const tile = spellTile(manager, id);
    const { name, next, owned } = tile;
    if (busy || disposed || unsaved || !next) return;
    if (tile.state !== 'available') {
      refuse(tile);
      return;
    }
    const level = (owned + 1) as PowerLevel;
    const confirmed = await uiConfirm({
      title: format(owned ? text.confirm.upgradeTitle : text.confirm.buyTitle, {
        name,
        n: roman(level),
      }),
      message: format(text.confirm.message, {
        cost: nox(next.price),
        left: number(manager.state.data - next.price),
      }),
      confirmLabel: owned ? text.confirm.upgrade : text.confirm.buy,
      cancelLabel: text.confirm.cancel,
    });
    if (!confirmed || disposed) return;
    await run(() => {
      let done = format(text.upgraded, { name, n: roman(level) });
      if (owned) manager.upgradePower(id);
      else {
        manager.buyPower(id);
        const { loadout } = manager.state;
        done = format(text.bought, { name });
        if (loadout.powers.length < manager.powerSlots) {
          const powers = [...loadout.powers, id];
          manager.setLoadout({ ...loadout, powers });
          done = format(text.boughtSlot, { name, n: powers.length });
        }
      }
      say({ kind: 'learned', power: id, level });
      flash = { id, level };
      playUiSound('purchase');
      return done;
    });
  }

  function useSlot(id: string, slot: number): void {
    const { name } = spellTile(manager, id);
    const next = slotLoadout(manager, id, slot);
    if (!next) {
      const action = slotAction(manager, id, slot);
      status.textContent =
        action === 'last' ? text.slots.last : text.slots.notOwned;
      playUiSound('error');
      return;
    }
    void run(() => {
      manager.setLoadout(next);
      const at = next.powers.indexOf(id);
      return at < 0
        ? format(text.slots.removed, { name })
        : format(text.slots.placed, { name, n: at + 1 });
    });
  }

  async function tryOut(id: string, level: PowerLevel): Promise<void> {
    if (busy || disposed) return;
    const confirmed = await uiConfirm({
      title: text.confirm.tryTitle,
      message: format(text.confirm.tryMessage, {
        name: powerDefinitions.get(id)!.name,
        n: roman(level),
      }),
      confirmLabel: text.confirm.try,
      cancelLabel: text.confirm.cancel,
    });
    if (!confirmed || disposed) return;
    ctx.navigate(
      `?${new URLSearchParams({ scene: 'spell-test', trial: '1', spell: id, level: String(level) })}`,
    );
  }

  function select(id: string): void {
    if (id === selected) return;
    selected = id;
    if (!unsaved) status.textContent = '';
    detail.scrollTop = 0;
    refresh();
  }

  function renderTile(tile: SpellTile): HTMLElement {
    const node = el('button', 'mentor__tile ui-interactive');
    node.type = 'button';
    node.dataset.key = `tile:${tile.id}`;
    node.dataset.power = tile.id;
    node.dataset.state = tile.state;
    node.dataset.owned = String(tile.owned);
    const active = tile.id === selected;
    node.classList.toggle('is-selected', active);
    node.setAttribute('aria-pressed', String(active));
    const badge =
      tile.state === 'maxed'
        ? text.state.maxed
        : tile.owned
          ? format(text.state.owned, { n: tile.owned })
          : tile.state === 'locked'
            ? format(text.state.locked, { n: tile.next!.minLevel })
            : format(text.state.available, { n: number(tile.next!.price) });
    node.setAttribute(
      'aria-label',
      format(text.tile, {
        name: tile.name,
        state:
          tile.state === 'poor' && !tile.owned
            ? `${badge}, ${text.state.poor}`
            : badge,
      }),
    );
    const art = createPowerIcon(tile.id, 'mentor__tile-art');
    node.append(art, el('span', 'mentor__tile-name', tile.name));
    node.append(
      tile.owned ? pips(tile.owned) : el('span', 'mentor__tile-badge', badge),
    );
    if (tile.slot)
      node.append(el('span', 'mentor__tile-slot ui-num', String(tile.slot)));
    if (flash?.id === tile.id) node.classList.add('mentor__flash');
    bindUiFeedback(node, 'tab');
    node.addEventListener('click', () => select(tile.id));
    return node;
  }

  function renderSlots(tile: SpellTile): HTMLElement {
    const box = el('div', 'mentor__slots');
    box.append(el('h3', 'ui-kicker', text.slots.title));
    const row = el('div', 'mentor__slot-row');
    const { powers } = manager.state.loadout;
    for (let i = 0; i < 3; i++) {
      const n = i + 1;
      if (i >= manager.powerSlots) {
        const closed = el('p', 'mentor__slot-closed');
        closed.append(
          el('span', 'ui-num', String(n)),
          el('span', undefined, text.slots.locked),
        );
        row.append(closed);
        continue;
      }
      const held = powers[i];
      const heldName = held && powerDefinitions.get(held)?.name;
      const action = slotAction(manager, tile.id, i);
      const button = el('button', 'mentor__slot ui-interactive');
      button.type = 'button';
      button.dataset.key = `slot:${i}`;
      button.dataset.slot = String(n);
      button.classList.toggle('is-current', held === tile.id);
      const blocked =
        action === 'notOwned' || action === 'last' || action === 'held';
      button.setAttribute('aria-disabled', String(blocked || busy || unsaved));
      const label = blocked
        ? `${format(text.slots.name, { n })}: ${heldName ?? text.slots.empty}`
        : format(text.slots[action], {
            n,
            name: tile.name,
            old: heldName ?? '',
          });
      button.setAttribute('aria-label', label);
      button.title = label;
      button.append(
        held ? createPowerIcon(held) : el('span', 'mentor__slot-empty'),
        el('span', 'mentor__slot-name', heldName ?? text.slots.empty),
        el('span', 'mentor__slot-number ui-num', String(n)),
      );
      bindUiFeedback(button, false);
      button.addEventListener('click', () => {
        if (!busy && !unsaved && action !== 'held') useSlot(tile.id, i);
      });
      row.append(button);
    }
    box.append(row);
    return box;
  }

  function fact(
    label: string,
    value: number,
    before: number | null,
    unit: (n: string) => string,
  ): HTMLElement {
    const row = el('div', 'mentor__fact');
    row.append(el('dt', undefined, label));
    const now = unit(number(value));
    const dd = el(
      'dd',
      'ui-num',
      before === null
        ? now
        : format(text.change, { before: number(before), after: now }),
    );
    if (before !== null) dd.dataset.trend = value < before ? 'better' : 'worse';
    row.append(dd);
    return row;
  }

  function renderLevel(tile: SpellTile, card: SpellLevelCard): HTMLElement {
    const node = el('article', 'mentor__level');
    node.dataset.level = String(card.level);
    node.dataset.step = card.step;
    if (flash?.id === tile.id && flash.level === card.level)
      node.classList.add('mentor__flash');
    const n = roman(card.level);
    const head = el('header', 'mentor__level-head');
    head.append(
      el('h3', 'ui-heading', format(text.card.title, { n })),
      el(
        'span',
        'mentor__step',
        card.step === 'later'
          ? format(text.card.later, { n: roman(card.level - 1) })
          : text.card[card.step],
      ),
    );
    const body = el('p', 'mentor__level-text');
    for (const part of highlightNumbers(card.description))
      body.append(part.strong ? el('strong', undefined, part.text) : part.text);
    const facts = el('dl', 'mentor__facts');
    facts.append(
      fact(text.energy, card.cost, card.costBefore, (v) => v),
      fact(text.cooldown, card.cooldownS, card.cooldownBefore, (v) =>
        format(text.seconds, { n: v }),
      ),
    );
    const foot = el('footer', 'mentor__level-foot');
    if (card.step === 'next' || card.step === 'later') {
      const price = el('p', 'mentor__price');
      const cost = el('strong', 'ui-num', nox(card.offer.price));
      cost.dataset.ok = String(manager.state.data >= card.offer.price);
      const need = el(
        'span',
        undefined,
        format(text.card.minLevel, { n: card.offer.minLevel }),
      );
      need.dataset.ok = String(manager.level >= card.offer.minLevel);
      price.append(cost, need);
      foot.append(price);
    }
    if (card.step === 'next') {
      const reason = el(
        'p',
        'mentor__lock',
        tile.state === 'locked'
          ? format(text.card.lockLevel, { n: card.offer.minLevel })
          : tile.state === 'poor'
            ? format(text.card.lockNox, {
                n: number(card.offer.price - manager.state.data),
              })
            : '',
      );
      reason.id = uniqueId('mentor-lock');
      const buy = uiButton({
        label:
          card.level === 1
            ? text.card.buy
            : format(text.card.upgrade, { n: roman(card.level) }),
        variant: 'primary',
        sound: false,
        onClick: () => void learn(tile.id),
      });
      buy.dataset.key = 'buy';
      buy.dataset.action = 'buy';
      buy.setAttribute(
        'aria-disabled',
        String(unsaved || tile.state !== 'available'),
      );
      buy.setAttribute('aria-describedby', reason.id);
      foot.append(reason, buy);
    }
    const attempt = uiButton({
      label: text.card.try,
      variant: 'quiet',
      onClick: () => void tryOut(tile.id, card.level),
    });
    attempt.setAttribute(
      'aria-label',
      format(text.card.tryLabel, { name: tile.name, n }),
    );
    attempt.dataset.key = `try:${card.level}`;
    attempt.dataset.action = 'try';
    foot.append(attempt);
    node.append(head, body, facts, foot);
    return node;
  }

  function renderDetail(tile: SpellTile): void {
    const hero = el('header', 'mentor__hero');
    const art = el('div', 'mentor__art');
    art.dataset.owned = String(tile.owned > 0);
    art.append(createPowerIcon(tile.id, 'mentor__art-image'));
    if (flash?.id === tile.id) art.classList.add('mentor__burst');
    const info = el('div', 'mentor__info');
    const title = el('h2', 'mentor__name ui-heading', tile.name);
    info.append(
      title,
      el('p', 'mentor__summary', powerDefinitions.get(tile.id)!.summary ?? ''),
      renderSlots(tile),
    );
    const levels = el('div', 'mentor__levels');
    levels.append(
      ...spellLevels(manager, tile.id).map((card) => renderLevel(tile, card)),
    );
    const mentor = npcTexts.npcs.find((npc) => npc.id === mentorTexts.npc);
    const by = el('footer');
    by.append(
      el('cite', undefined, mentor?.name ?? ''),
      el('span', undefined, mentorStage(manager.level).title),
    );
    quote.replaceChildren(el('p', undefined, said), by);
    const foot = el('div', 'mentor__foot');
    foot.append(quote, status);
    if (unsaved) {
      const again = uiButton({
        label: text.retry,
        variant: 'primary',
        onClick: () => void retry(),
      });
      again.dataset.key = 'retry';
      again.dataset.action = 'retry';
      foot.append(again);
    }
    // Kwestia stoi przy obrazku spella, więc poziomy dochodzą do dołu ekranu.
    info.append(foot);
    hero.append(art, info);
    detail.replaceChildren(hero, levels);
  }

  function refresh(): void {
    if (disposed) return;
    const active = document.activeElement;
    const key =
      active instanceof HTMLElement && root.contains(active)
        ? active.dataset.key
        : undefined;
    const tiles = spellTiles(manager);
    const grid = el('div', 'mentor__grid');
    grid.append(...tiles.map(renderTile));
    const known = tiles.filter(({ owned }) => owned > 0).length;
    list.replaceChildren(
      el(
        'p',
        'ui-kicker mentor__known',
        format(text.known, { n: known, total: tiles.length }),
      ),
      grid,
    );
    renderDetail(tiles.find(({ id }) => id === selected)!);
    if (key && root.isConnected) {
      const find = (wanted: string) =>
        root.querySelector<HTMLElement>(`[data-key="${wanted}"]`);
      // Po opanowaniu spella znika przycisk zakupu; fokus wraca wtedy na jego kafel.
      (find(key) ?? find(`tile:${selected}`))?.focus({ preventScroll: true });
    }
    // Rozbłysk trwa do końca zapisu, żeby drugie odświeżenie go nie ucięło.
    if (!busy) flash = null;
  }

  /** Strzałki poruszają się po siatce kafli, a nie po kolejności w dokumencie. */
  list.addEventListener('keydown', (event) => {
    const tiles = [...list.querySelectorAll<HTMLElement>('.mentor__tile')];
    const at = tiles.indexOf(event.target as HTMLElement);
    if (at < 0) return;
    const columns = Math.max(
      1,
      tiles.filter((tile) => tile.offsetTop === tiles[0]!.offsetTop).length,
    );
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
    }[event.key];
    if (step === undefined) return;
    // Krawędź siatki: zostawiamy strzałkę nawigacji ekranu, która przejdzie do szczegółów.
    if (step === 1 && (at + 1) % columns === 0) {
      event.preventDefault();
      event.stopPropagation();
      detail.querySelector<HTMLElement>('[data-key]')?.focus();
      return;
    }
    // Ostatni kafel zajmuje cały wiersz: w dół trafia się na niego z każdej kolumny.
    const last = tiles.length - 1;
    const target =
      tiles[at + step] ??
      (step === columns && tiles[at]!.offsetTop < tiles[last]!.offsetTop
        ? tiles[last]
        : undefined);
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    target.focus();
  });

  refresh();
  return {
    root,
    refresh,
    actions: [
      { keys: '{tabs}', label: text.cycle, decorative: true },
      { keys: '{confirm}', label: text.select, decorative: true },
      { keys: '{navigate}', label: uiText.navigate, decorative: true },
    ],
    cycleTab(direction) {
      const tiles = spellTiles(manager);
      const at = tiles.findIndex(({ id }) => id === selected);
      const next = tiles[(at + direction + tiles.length) % tiles.length]!;
      playUiSound('hover');
      select(next.id);
    },
    dispose() {
      disposed = true;
      root.replaceChildren();
    },
  };
};
