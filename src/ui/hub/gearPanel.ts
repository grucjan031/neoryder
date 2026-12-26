import { format, getLanguage } from '../../core/i18n';
import type { GearItem, GearRarity, GearSlot } from '../../core/metaTypes';
import text from '../../data/ui/gear.pl.json';
import uiText from '../../data/ui/ui.pl.json';
import {
  gearConfig,
  gearDefinition,
  gearModifiers,
  gearTrigger,
  itemPower,
  resolveGear,
} from '../../progression/gear';
import { autoPick, mergeCost } from '../../progression/gearCrafting';
import {
  describeGearModifier,
  describeGearTrigger,
  gearSetInfo,
} from '../../progression/gearText';
import { playUiSound } from '../../audio/uiSounds';
import { uiButton } from '../components/button';
import { bindUiFeedback } from '../components/feedback';
import { el } from '../components/dom';
import { uiConfirm } from '../components/modal';
import { createTabs } from '../components/tabs';
import { createGearIcon } from '../gearIcon';
import type { HubPanelFactory } from './hubPanel';
import {
  GEAR_SLOTS,
  canMerge,
  equippedBySlot,
  gearTotals,
  mergeOdds,
  mergeable,
  slotOf,
  stash,
  swapEffect,
} from './gearState';
import './gearPanel.css';

const MERGE_RARITIES = [1, 2, 3, 4] as const;
const nameOf = (item: GearItem): string => gearDefinition(item.defId).name;
const rarityName = (rarity: GearRarity): string => text.rarities[rarity - 1]!;

/** Panel „Ekwipunek”: zakładanie przedmiotów, porównanie, rozbiórka i łączenie. */
export const createGearPanel: HubPanelFactory = (ctx) => {
  const { manager } = ctx;
  const root = el('div', 'gear');
  root.dataset.panel = 'equipment';
  const body = el('div', 'gear__body');
  body.id = 'gear-panel';
  body.setAttribute('role', 'tabpanel');
  const status = el('p', 'gear__status');
  status.setAttribute('role', 'status');

  let filter: GearSlot | 'all' = 'all';
  let selected: string | null = null;
  let rarity: GearRarity = 1;
  let picked: string[] = [];
  let created: string | null = null;
  let busy = false;
  let disposed = false;
  /** Zmiana jest w stanie gry, ale zapis się nie powiódł; do ponowienia blokuje kolejne. */
  let unsaved = false;

  const number = (n: number): string =>
    new Intl.NumberFormat(getLanguage()).format(n);
  const percent = (n: number): string =>
    format(text.merge.percent, { n: number(Math.round(n * 100)) });

  /** Zmiana w toku; kliknięcie w trakcie zapisu czeka na jej koniec, zamiast przepaść bez śladu. */
  let current: Promise<void> = Promise.resolve();
  let queued = false;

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

  async function run(change: () => string): Promise<void> {
    if (busy) {
      if (queued) return;
      queued = true;
      await current;
      queued = false;
    }
    if (busy || disposed || unsaved) return;
    busy = true;
    current = apply(change);
    await current;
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

  function refuse(message: string): void {
    status.textContent = message;
    playUiSound('error');
  }

  async function salvage(item: GearItem): Promise<void> {
    if (disposed || unsaved) return;
    const name = nameOf(item);
    const n = number(gearConfig.salvage[item.rarity - 1]!);
    const confirmed = await uiConfirm({
      title: format(text.confirm.title, { name }),
      message: format(text.confirm.message, { n }),
      confirmLabel: text.confirm.ok,
      cancelLabel: text.confirm.cancel,
      destructive: true,
    });
    if (!confirmed || disposed) return;
    await run(() => {
      const order = stash(manager, filter).map(({ uid }) => uid);
      const at = order.indexOf(item.uid);
      manager.salvageGear([item.uid]);
      selected = order[at + 1] ?? order[at - 1] ?? null;
      playUiSound('purchase');
      return format(text.done.salvaged, { name, n });
    });
  }

  function select(uid: string): void {
    if (uid === selected) return;
    selected = uid;
    if (!unsaved) status.textContent = '';
    refresh();
  }

  function itemTile(
    item: GearItem,
    options: { key: string; worn: boolean; pressed: boolean; onClick(): void },
  ): HTMLElement {
    const node = el('button', 'gear__tile ui-interactive');
    node.type = 'button';
    node.dataset.key = options.key;
    node.dataset.uid = item.uid;
    node.dataset.rarity = String(item.rarity);
    node.classList.toggle('is-selected', options.pressed);
    node.setAttribute('aria-pressed', String(options.pressed));
    const slot = slotOf(item);
    node.setAttribute(
      'aria-label',
      [
        format(text.tile, {
          name: nameOf(item),
          rarity: rarityName(item.rarity),
          slot: text.slots[slot],
          n: itemPower(item),
        }),
        ...(options.worn ? [text.tileWorn] : []),
        ...(item.locked ? [text.tileLocked] : []),
      ].join(', '),
    );
    node.title = nameOf(item);
    node.append(
      createGearIcon(slot, gearDefinition(item.defId).set, item.rarity),
      el('span', 'gear__tile-power ui-num', String(itemPower(item))),
      rarityPips(item.rarity),
    );
    if (options.worn) node.append(el('span', 'gear__tile-worn'));
    if (item.locked) node.append(el('span', 'gear__tile-lock'));
    bindUiFeedback(node, 'tab');
    node.addEventListener('click', options.onClick);
    return node;
  }

  function rarityPips(value: GearRarity): HTMLElement {
    const node = el('span', 'gear__pips');
    node.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < value; i++) node.append(el('span'));
    return node;
  }

  /* ---------- Zakładka „Ekwipunek” ---------- */

  function renderWorn(): HTMLElement {
    const box = el('section', 'gear__worn ui-scroll');
    box.setAttribute('aria-label', text.worn);
    box.append(el('h3', 'ui-kicker', text.worn));
    const worn = equippedBySlot(manager);
    const list = el('div', 'gear__slots');
    for (const slot of GEAR_SLOTS) {
      const item = worn[slot];
      const button = el('button', 'gear__slot ui-interactive');
      button.type = 'button';
      button.dataset.key = `slot:${slot}`;
      button.dataset.slot = slot;
      if (item) button.dataset.rarity = String(item.rarity);
      button.classList.toggle('is-selected', !!item && item.uid === selected);
      const info = el('span', 'gear__slot-text');
      info.append(
        el('span', 'gear__slot-label', text.slots[slot]),
        el('span', 'gear__slot-name', item ? nameOf(item) : text.empty),
        el(
          'span',
          'gear__slot-sub',
          item
            ? `${rarityName(item.rarity)} · ${format(text.power, { n: itemPower(item) })}`
            : text.slotHints[slot],
        ),
      );
      button.append(
        createGearIcon(
          slot,
          item && gearDefinition(item.defId).set,
          item?.rarity,
        ),
        info,
      );
      bindUiFeedback(button, 'tab');
      button.addEventListener('click', () => {
        filter = slot;
        selected = item?.uid ?? stash(manager, slot)[0]?.uid ?? selected;
        refresh();
      });
      list.append(button);
    }
    box.append(list, renderTotals(Object.values(worn)));
    return box;
  }

  function renderTotals(items: readonly GearItem[]): HTMLElement {
    const box = el('div', 'gear__totals');
    box.append(el('h3', 'ui-kicker', text.totals));
    const totals = gearTotals(items);
    if (!totals.length) box.append(el('p', 'gear__muted', text.noTotals));
    else {
      const list = el('ul', 'gear__mods');
      for (const mod of totals)
        list.append(el('li', undefined, describeGearModifier(mod)));
      box.append(list);
    }
    box.append(el('h3', 'ui-kicker', text.sets));
    const sets = resolveGear(items).sets.filter(({ pieces }) => pieces > 1);
    if (!sets.length) box.append(el('p', 'gear__muted', text.noSets));
    for (const set of sets) box.append(renderSet(set.setId, set.pieces));
    return box;
  }

  function renderSet(setId: string, pieces: number): HTMLElement {
    const info = gearSetInfo(setId);
    const box = el('div', 'gear__set');
    const head = el('p', 'gear__set-head');
    head.append(
      el('strong', undefined, info.name),
      el('span', 'ui-num', format(text.pieces, { n: pieces })),
    );
    box.append(head);
    for (const [need, label, value] of [
      [2, text.two, info.two],
      [4, text.four, info.four],
    ] as const) {
      const row = el('p', 'gear__set-bonus');
      row.dataset.active = String(pieces >= need);
      row.append(el('span', undefined, label), el('span', undefined, value));
      box.append(row);
    }
    return box;
  }

  function renderStash(worn: ReadonlySet<string>): HTMLElement {
    const box = el('section', 'gear__stash');
    box.setAttribute('aria-label', text.stash);
    const head = el('div', 'gear__stash-head');
    head.append(
      el('h3', 'ui-kicker', text.stash),
      el(
        'span',
        'gear__count ui-num',
        format(text.capacity, {
          n: manager.gearItems().length,
          total: gearConfig.capacity,
        }),
      ),
    );
    const filters = el('div', 'gear__filters');
    filters.setAttribute('role', 'group');
    filters.setAttribute('aria-label', text.filter);
    for (const id of ['all', ...GEAR_SLOTS] as const) {
      const button = el(
        'button',
        'gear__filter ui-interactive',
        id === 'all' ? text.all : text.slots[id],
      );
      button.type = 'button';
      button.dataset.key = `filter:${id}`;
      button.setAttribute('aria-pressed', String(filter === id));
      bindUiFeedback(button, 'tab');
      button.addEventListener('click', () => {
        filter = id;
        refresh();
      });
      filters.append(button);
    }
    const items = stash(manager, filter);
    const grid = el('div', 'gear__grid ui-scroll');
    for (const item of items)
      grid.append(
        itemTile(item, {
          key: `item:${item.uid}`,
          worn: worn.has(item.uid),
          pressed: item.uid === selected,
          onClick: () => select(item.uid),
        }),
      );
    if (!items.length)
      grid.append(
        el(
          'p',
          'gear__muted gear__blank',
          filter === 'all' ? text.stashEmpty : text.filterEmpty,
        ),
      );
    box.append(head, filters, grid);
    return box;
  }

  function renderDetail(item: GearItem, worn: boolean): HTMLElement {
    const def = gearDefinition(item.defId);
    const box = el('section', 'gear__detail ui-scroll');
    box.dataset.rarity = String(item.rarity);
    box.setAttribute('aria-label', def.name);
    const head = el('header', 'gear__detail-head');
    const title = el('div', 'gear__detail-title');
    title.append(
      el(
        'p',
        'gear__rarity',
        `${rarityName(item.rarity)} · ${text.slots[def.slot]}`,
      ),
      el('h2', 'ui-heading', def.name),
      el('p', 'gear__power ui-num', format(text.power, { n: itemPower(item) })),
    );
    head.append(createGearIcon(def.slot, def.set, item.rarity), title);
    box.append(head, el('p', 'gear__muted', def.description));

    const [main, ...extras] = gearModifiers(item, '');
    const mods = el('ul', 'gear__mods');
    mods.append(
      el('li', 'gear__mod-main', describeGearModifier(main!)),
      ...extras.map((mod) => el('li', undefined, describeGearModifier(mod))),
    );
    box.append(mods);
    if (def.trigger) {
      const active = item.rarity >= def.triggerFromRarity!;
      const trigger = el('div', 'gear__trigger');
      trigger.dataset.active = String(active);
      const effect = gearTrigger(item) ?? def.trigger;
      trigger.append(
        el('h3', 'ui-kicker', text.item.trigger),
        el('p', undefined, describeGearTrigger(effect)),
      );
      if (!active)
        trigger.append(el('p', 'gear__muted', text.item.triggerLater));
      box.append(trigger);
    }
    const pieces = resolveGear(manager.runGear()).sets.find(
      ({ setId }) => setId === def.set,
    )?.pieces;
    box.append(renderSet(def.set, pieces ?? 0));

    const change = el('div', 'gear__change');
    if (worn) change.append(el('p', 'gear__muted', text.item.current));
    else {
      change.append(el('h3', 'ui-kicker', text.item.change));
      const effects = swapEffect(manager, item);
      if (!effects.length)
        change.append(el('p', 'gear__muted', text.item.noChange));
      const list = el('ul', 'gear__mods');
      for (const mod of effects) {
        const row = el('li', undefined, describeGearModifier(mod));
        row.dataset.trend = mod.trend;
        list.append(row);
      }
      change.append(list);
    }
    box.append(change, renderActions(item, worn));
    return box;
  }

  function renderActions(item: GearItem, worn: boolean): HTMLElement {
    const name = nameOf(item);
    const row = el('div', 'gear__actions');
    const equip = uiButton({
      label: worn ? text.actions.unequip : text.actions.equip,
      variant: worn ? 'secondary' : 'primary',
      onClick: () =>
        void run(() => {
          if (worn) manager.unequipGear(slotOf(item));
          else manager.equipGear(item.uid);
          return format(worn ? text.done.unequipped : text.done.equipped, {
            name,
          });
        }),
    });
    equip.dataset.key = 'equip';
    const lock = uiButton({
      label: item.locked ? text.actions.unlock : text.actions.lock,
      variant: 'ghost',
      onClick: () =>
        void run(() => {
          manager.lockGear(item.uid, !item.locked);
          return format(item.locked ? text.done.unlocked : text.done.locked, {
            name,
          });
        }),
    });
    lock.dataset.key = 'lock';
    const blocked = worn
      ? text.blocked.worn
      : item.locked
        ? text.blocked.locked
        : null;
    const scrap = uiButton({
      label: text.actions.salvage,
      variant: 'ghost',
      side: format(text.actions.salvageSide, {
        n: number(gearConfig.salvage[item.rarity - 1]!),
      }),
      sound: false,
      onClick: () => (blocked ? refuse(blocked) : void salvage(item)),
    });
    scrap.dataset.key = 'salvage';
    if (blocked) {
      scrap.setAttribute('aria-disabled', 'true');
      scrap.title = blocked;
    }
    row.append(equip, lock, scrap);
    return row;
  }

  function renderStashTab(): HTMLElement[] {
    const items = manager.gearItems();
    const worn = new Set(manager.runGear().map(({ uid }) => uid));
    const visible = stash(manager, filter);
    if (!visible.some(({ uid }) => uid === selected))
      selected =
        visible.find(({ uid }) => worn.has(uid))?.uid ??
        visible[0]?.uid ??
        null;
    const item = items.find(({ uid }) => uid === selected);
    return [
      renderWorn(),
      renderStash(worn),
      ...(item ? [renderDetail(item, worn.has(item.uid))] : []),
    ];
  }

  /* ---------- Zakładka „Łączenie” ---------- */

  function toggle(uid: string): void {
    if (picked.includes(uid)) picked = picked.filter((id) => id !== uid);
    else if (picked.length >= mergeCost(rarity)) {
      refuse(text.merge.full);
      return;
    } else picked = [...picked, uid];
    created = null;
    if (!unsaved) status.textContent = '';
    refresh();
  }

  function merge(): void {
    if (picked.length !== mergeCost(rarity)) return;
    void run(() => {
      const item = manager.mergeGear(picked);
      picked = [];
      created = item.uid;
      playUiSound('purchase');
      return format(text.done.merged, {
        name: nameOf(item),
        rarity: rarityName(item.rarity),
      });
    });
  }

  function renderRarities(): HTMLElement {
    const row = el('div', 'gear__rarities');
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', text.merge.rarity);
    for (const value of MERGE_RARITIES) {
      const cost = mergeCost(value);
      const n = mergeable(manager, value).length;
      const button = el('button', 'gear__rarity-tab ui-interactive');
      button.type = 'button';
      button.dataset.key = `rarity:${value}`;
      button.dataset.rarity = String(value);
      button.dataset.ready = String(canMerge(manager, value));
      button.setAttribute('aria-pressed', String(value === rarity));
      button.setAttribute(
        'aria-label',
        format(text.merge.rarityOption, { name: rarityName(value), n, cost }),
      );
      button.append(
        el('span', 'gear__rarity-name', rarityName(value)),
        el(
          'span',
          'ui-num',
          format(text.merge.recipe, {
            n: cost,
            from: rarityName(value),
            to: rarityName((value + 1) as GearRarity),
          }),
        ),
        el('span', 'gear__rarity-count ui-num', String(n)),
      );
      bindUiFeedback(button, 'tab');
      button.addEventListener('click', () => {
        if (rarity === value) return;
        rarity = value;
        picked = [];
        created = null;
        refresh();
      });
      row.append(button);
    }
    return row;
  }

  function renderOdds(items: readonly GearItem[]): HTMLElement {
    const cost = mergeCost(rarity);
    const box = el('div', 'gear__odds');
    box.append(el('h3', 'ui-kicker', text.merge.result));
    const fresh = created && manager.gearItems().find((i) => i.uid === created);
    if (fresh) {
      box.append(el('p', 'gear__rarity', text.merge.created));
      const card = el('div', 'gear__created');
      card.dataset.rarity = String(fresh.rarity);
      const def = gearDefinition(fresh.defId);
      const info = el('div');
      info.append(
        el('strong', undefined, def.name),
        el(
          'p',
          'gear__muted',
          `${rarityName(fresh.rarity)} · ${text.slots[def.slot]} · ${gearSetInfo(def.set).name}`,
        ),
        el(
          'p',
          undefined,
          gearModifiers(fresh, '').map(describeGearModifier).join(' · '),
        ),
      );
      card.append(createGearIcon(def.slot, def.set, fresh.rarity), info);
      const show = uiButton({
        label: text.merge.show,
        onClick: () => {
          filter = 'all';
          selected = fresh.uid;
          created = null;
          tabs.select('stash', true);
        },
      });
      show.dataset.key = 'show';
      box.append(card, show);
      return box;
    }
    if (items.length < cost) {
      box.append(
        el(
          'p',
          'gear__muted',
          format(text.merge.hintShort, { n: cost - items.length }),
        ),
        el('p', 'gear__muted', text.merge.hint),
      );
      return box;
    }
    const odds = mergeOdds(items);
    const table = (label: string, rows: { name: string; chance: number }[]) => {
      const part = el('div', 'gear__odds-part');
      part.append(el('p', 'gear__odds-label', label));
      for (const { name, chance } of rows) {
        const row = el('p', 'gear__odds-row');
        row.style.setProperty('--chance', String(chance));
        row.append(
          el('span', undefined, name),
          el('span', 'ui-num', percent(chance)),
        );
        part.append(row);
      }
      return part;
    };
    box.append(
      table(
        text.merge.slotOdds,
        odds.slots.map(({ id, chance }) => ({ name: text.slots[id], chance })),
      ),
      table(
        text.merge.setOdds,
        odds.sets.map(({ id, chance }) => ({
          name: gearSetInfo(id).name,
          chance,
        })),
      ),
      el('p', 'gear__muted', text.merge.hint),
    );
    return box;
  }

  function renderMergeTab(): HTMLElement[] {
    const cost = mergeCost(rarity);
    const pool = mergeable(manager, rarity);
    picked = picked.filter((uid) => pool.some((item) => item.uid === uid));
    const chosen = picked.map((uid) => pool.find((item) => item.uid === uid)!);

    const source = el('section', 'gear__stash');
    source.setAttribute('aria-label', text.merge.pick);
    const grid = el('div', 'gear__grid ui-scroll');
    for (const item of pool)
      grid.append(
        itemTile(item, {
          key: `pick:${item.uid}`,
          worn: false,
          pressed: picked.includes(item.uid),
          onClick: () => toggle(item.uid),
        }),
      );
    if (!pool.length)
      grid.append(el('p', 'gear__muted gear__blank', text.merge.none));
    source.append(renderRarities(), grid);

    const bench = el('section', 'gear__bench ui-scroll');
    bench.setAttribute('aria-label', text.tabs.merge);
    const head = el('div', 'gear__stash-head');
    head.append(
      el('h3', 'ui-kicker', text.merge.pick),
      el(
        'span',
        'gear__count ui-num',
        format(text.merge.picked, { n: chosen.length, cost }),
      ),
    );
    const cells = el('div', 'gear__cells');
    for (let i = 0; i < cost; i++) {
      const item = chosen[i];
      if (!item) {
        const cell = el('span', 'gear__cell');
        cell.setAttribute('aria-hidden', 'true');
        cells.append(cell);
        continue;
      }
      const cell = el('button', 'gear__cell ui-interactive');
      cell.type = 'button';
      cell.dataset.key = `cell:${i}`;
      cell.dataset.rarity = String(item.rarity);
      const label = format(text.merge.remove, { name: nameOf(item) });
      cell.setAttribute('aria-label', label);
      cell.title = label;
      cell.append(
        createGearIcon(
          slotOf(item),
          gearDefinition(item.defId).set,
          item.rarity,
        ),
      );
      bindUiFeedback(cell, 'back');
      cell.addEventListener('click', () => toggle(item.uid));
      cells.append(cell);
    }
    const tools = el('div', 'gear__tools');
    const auto = uiButton({
      label: text.merge.auto,
      sound: false,
      onClick: () => {
        const found = autoPick(manager.state.gear ?? EMPTY, rarity);
        if (!found.length) {
          refuse(format(text.merge.tooFew, { n: cost }));
          return;
        }
        picked = found;
        created = null;
        if (!unsaved) status.textContent = '';
        playUiSound('confirm');
        refresh();
      },
    });
    auto.dataset.key = 'auto';
    if (pool.length < cost) auto.setAttribute('aria-disabled', 'true');
    tools.append(auto);
    if (picked.length) {
      const clear = uiButton({
        label: text.merge.clear,
        variant: 'ghost',
        sound: 'back',
        onClick: () => {
          picked = [];
          refresh();
        },
      });
      clear.dataset.key = 'clear';
      tools.append(clear);
    }
    const go = uiButton({
      label: text.merge.go,
      variant: 'primary',
      sound: false,
      onClick: merge,
    });
    go.dataset.key = 'merge';
    go.disabled = picked.length !== cost || unsaved;
    const foot = el('div', 'gear__go');
    foot.append(go);
    bench.append(head, cells, tools, renderOdds(chosen), foot);
    return [source, bench];
  }

  /* ---------- Całość ---------- */

  const EMPTY = { items: [], equipped: {}, nextId: 1, pity: 0 };
  const tabs = createTabs({
    prefix: 'gear',
    label: text.tabs.label,
    tabs: [
      { id: 'stash', label: text.tabs.stash },
      { id: 'merge', label: text.tabs.merge },
    ],
    onSelect: () => {
      if (!unsaved) status.textContent = '';
      refresh();
    },
  });
  const foot = el('div', 'gear__foot');
  root.append(tabs.root, body, foot);

  function refresh(): void {
    if (disposed) return;
    const active = document.activeElement;
    const key =
      active instanceof HTMLElement && root.contains(active)
        ? active.dataset.key
        : undefined;
    const scroll = body.querySelector('.gear__grid')?.scrollTop ?? 0;
    const tab = tabs.selected;
    const same = body.dataset.tab === tab;
    body.dataset.tab = tab;
    body.setAttribute('aria-labelledby', `gear-tab-${tab}`);
    body.replaceChildren(
      ...(tab === 'merge' ? renderMergeTab() : renderStashTab()),
    );
    foot.replaceChildren(status);
    if (unsaved) {
      const again = uiButton({
        label: text.actions.retry,
        variant: 'primary',
        onClick: () => void retry(),
      });
      again.dataset.key = 'retry';
      foot.append(again);
    }
    if (!same) return;
    const grid = body.querySelector('.gear__grid');
    if (grid) grid.scrollTop = scroll;
    if (key && root.isConnected) {
      const find = (wanted: string) => {
        const node = root.querySelector<HTMLButtonElement>(
          `[data-key="${wanted}"]`,
        );
        return node?.disabled ? null : node;
      };
      const next =
        find(key) ??
        (tab === 'merge'
          ? (find('show') ?? find('merge') ?? find(`rarity:${rarity}`))
          : (find(`item:${selected}`) ?? find('filter:all')));
      next?.focus({ preventScroll: true });
    }
  }

  /** Strzałki chodzą po siatce kafli, a nie po kolejności w dokumencie. */
  body.addEventListener('keydown', (event) => {
    const grid = (event.target as HTMLElement).closest('.gear__grid');
    if (!grid) return;
    const tiles = [...grid.querySelectorAll<HTMLElement>('.gear__tile')];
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
    const target = step === undefined ? undefined : tiles[at + step];
    // Na krawędzi siatki prowadzi dalej wspólna nawigacja ekranu.
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    target.focus();
  });

  tabs.select('stash');
  return {
    root,
    refresh,
    actions: [
      { keys: '{tabs}', label: text.hints.cycle, decorative: true },
      { keys: '{confirm}', label: text.hints.select, decorative: true },
      { keys: '{navigate}', label: uiText.navigate, decorative: true },
    ],
    cycleTab: (direction) => tabs.cycle(direction),
    dispose() {
      disposed = true;
      root.replaceChildren();
    },
  };
};
