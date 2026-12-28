import { format } from '../../core/i18n';
import workshopCopy from '../../data/ui/workshop.pl.json';
import { droneModules, droneBase } from '../../allies/drone/droneSchema';
import { dronePreview } from '../../render/allyDroneView';
import copy from '../../data/ui/workshopComparison.pl.json';
import type { Cosmetic } from '../../progression/cosmetics';
import type { LoadoutChoice } from '../../core/metaTypes';
import {
  allyOutfits,
  bladeSkins,
  weaponNeons,
} from '../../progression/cosmetics';
import { equipSkin, skinSource } from '../../progression/meta';
import { achievementDefinitions } from '../../progression/achievementsSchema';
import { skinDefinitions, skinFitsWeapon } from '../../progression/skinSchema';
import { playUiSound } from '../../audio/uiSounds';
import klaserText from '../../data/ui/klaser.pl.json';
import { klaserLegends, openKlaser } from '../klaser/klaser';
import { bindUiFeedback } from '../components/feedback';
import { uiConfirm } from '../components/modal';
import { createTabs } from '../components/tabs';
import type { UiTabs } from '../components/tabs';
import { createSelect, uiBadge } from '../components/controls';
import { uiButton } from '../components/button';
import uiText from '../../data/ui/ui.pl.json';
import type { HubPanel, HubPanelContext, HubPanelFactory } from './hubPanel';
import {
  ARSENAL_SECTIONS,
  categoryLabelInSection,
  categoryName,
  equipmentState,
  equipWeaponLoadout,
  compareBuilds,
  groupRows,
  loadoutSlots,
  nextLoadout,
  itemName,
  unequipWeaponLoadout,
  nextModuleLoadout,
  rifleRatings,
  shopCard,
  shopPreview,
  shopRows,
  squadCards,
  splitId,
  toggleModuleLoadout,
  unlockRows,
  workshopText as text,
} from './workshopState';
import type {
  ArsenalSection,
  ChoiceOption,
  LoadoutPart,
  ShopBlock,
  ShopCard,
  ShopPreview,
  ShopRow,
  ShopTab,
  StatLine,
  UnlockRow,
} from './workshopState';

type Category =
  | ShopTab
  | 'equipment'
  | 'unlocks'
  | 'extraction'
  | 'builds'
  | 'squad'
  | 'drone'
  | 'klaser';
import squadText from '../../data/ui/squad.pl.json';
import { achievementText } from '../achievementText';
import { createPowerIcon } from '../powerIcon';
import { itemImage } from '../itemImage';
import type { ItemImageKind } from '../itemImage';
import { createLockIcon } from '../achievementIcons';
import {
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  WeaponPreview,
  canCreateWeaponPreview,
} from '../../render/weaponPreview';
import './workshopPanel.css';

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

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

function costLabel(row: Pick<UnlockRow, 'cost'>): string {
  return row.cost.data > 0 ? `${row.cost.data} ${text.currency.data}` : '';
}

const TREND_MARK = {
  better: '▲',
  worse: '▼',
  changed: '◆',
} as const;

function statRows(lines: StatLine[], compared: boolean) {
  const body = el('tbody');
  for (const line of lines) {
    const tr = el('tr');
    tr.dataset.stat = line.key;
    tr.dataset.trend = line.trend;
    const label = el('th', undefined, line.label);
    label.scope = 'row';
    tr.append(label);
    if (compared) {
      const before = el(
        'td',
        'workshop__stats-before ui-num',
        line.before ?? '',
      );
      if (line.beforeHint) before.title = line.beforeHint;
      tr.append(before);
    }
    const after = el('td', 'workshop__stats-after ui-num', line.after);
    if (line.afterHint) after.title = line.afterHint;
    if (line.trend !== 'same') {
      const trend = el('span', 'workshop__trend');
      trend.dataset.trend = line.trend;
      trend.append(
        el('span', 'workshop__trend-mark', TREND_MARK[line.trend]),
        el('span', 'workshop__trend-text', text.shop.trend[line.trend]),
      );
      after.append(trend);
    }
    tr.append(after);
    body.append(tr);
  }
  return body;
}

export const createWorkshopPanel: HubPanelFactory = (
  ctx: HubPanelContext,
): HubPanel => {
  const root = el('div', 'workshop');
  root.dataset.panel = 'workshop';
  let status = '';
  let releaseDronePreview: (() => void) | undefined;
  const droneCanvas = el('canvas', 'workshop__preview-canvas');
  droneCanvas.width = PREVIEW_WIDTH;
  droneCanvas.height = PREVIEW_HEIGHT;
  droneCanvas.setAttribute('role', 'img');
  droneCanvas.setAttribute('aria-label', workshopCopy.drone.title);
  let buildSlot = 1;
  let disposed = false;
  let busy = false;
  let extractionNeedsSave = false;
  let wantedPreview: string | undefined;
  let shownPreview = '';
  let fitting: { weapon: string; skin: string | null } | undefined;
  const previewSkin = (weapon: string) =>
    fitting?.weapon === weapon
      ? (fitting.skin ?? undefined)
      : ctx.manager.state.loadout.skins[weapon];
  let tab: Category = ctx.manager.state.pendingExtractions.length
    ? 'extraction'
    : 'weapon';
  /** Wybrany przedmiot każdej zakładki (id odblokowania); brak = pozycja domyślna. */
  const selected: Partial<Record<ShopTab, string>> = {};

  // Kontener podglądu żyje między odświeżeniami (canvas i kontekst WebGL powstają raz).
  const previewBox = el('div', 'workshop__preview');
  previewBox.dataset.testid = 'weapon-preview';
  const previewCanvas = el('canvas', 'workshop__preview-canvas');
  previewCanvas.width = PREVIEW_WIDTH;
  previewCanvas.height = PREVIEW_HEIGHT;
  previewCanvas.setAttribute('role', 'img');
  previewCanvas.setAttribute('aria-label', text.preview.title);
  const previewNote = el(
    'p',
    'workshop__preview-note',
    text.preview.unavailable,
  );
  previewNote.hidden = true;
  previewBox.append(previewCanvas, previewNote);
  let preview: WeaponPreview | null = null;
  if (canCreateWeaponPreview()) {
    try {
      preview = new WeaponPreview(previewCanvas);
    } catch {
      preview = null;
    }
  }
  previewCanvas.hidden = preview === null;
  previewNote.hidden = preview !== null;

  const message = (error: unknown): string =>
    error instanceof Error ? error.message : text.errors.generic;

  /** Wykonuje zmianę meta, zapisuje i odświeża; błąd trafia do linii statusu. */
  const run = async (
    change: () => void,
    okMessage?: string,
  ): Promise<boolean> => {
    if (disposed) return false;
    if (busy) {
      refresh();
      return false;
    }
    busy = true;
    let ok = false;
    try {
      change();
      await ctx.save();
      status = okMessage ?? (extractionNeedsSave ? text.extraction.saved : '');
      extractionNeedsSave = false;
      ok = true;
    } catch (error) {
      status = message(error);
      playUiSound('error');
    } finally {
      busy = false;
    }
    if (!disposed) refresh();
    return ok;
  };

  /** Powód, dla którego przedmiotu nie da się kupić; `null` dla posiadanych i dostępnych. */
  const purchaseLabel = (row: UnlockRow): string | null => {
    switch (row.status) {
      case 'drop':
        return text.arsenal.drop;
      case 'achievement':
        return fill(achievementText.workshop.requires, {
          title: row.requires?.title ?? '',
        });
      case 'level':
        return fill(text.unlocks.requiredLevel, { level: row.minLevel ?? 1 });
      case 'data':
        return text.unlocks.notEnough.data;
      case 'owned':
      case 'buyable':
        return null;
    }
  };

  /** Zakup z potwierdzeniem w oknie modalnym; dźwięk zakupu albo braku środków. */
  const buy = async (id: string): Promise<void> => {
    const row = unlockRows(ctx.manager).find(
      (candidate) => candidate.id === id,
    );
    if (!row || busy || disposed) return;
    if (row.status !== 'buyable') {
      status = purchaseLabel(row) ?? '';
      playUiSound('error');
      refresh();
      return;
    }
    await purchase(row, () => ctx.manager.buyUnlock(id));
  };

  const purchase = async (
    row: Pick<UnlockRow, 'name' | 'cost'>,
    change: () => void,
  ): Promise<void> => {
    if (busy || disposed) return;
    const left = `${ctx.manager.state.data - row.cost.data} ${text.currency.data}`;
    const confirmed = await uiConfirm({
      title: fill(text.shop.confirm.title, { name: row.name }),
      message: fill(text.shop.confirm.message, {
        cost: costLabel(row) || text.shop.priceFree,
        left,
      }),
      confirmLabel: text.shop.confirm.confirm,
      cancelLabel: text.shop.confirm.cancel,
    });
    if (!confirmed || disposed) return;
    const ok = await run(change, fill(text.shop.purchased, { name: row.name }));
    if (ok) playUiSound('purchase');
  };

  const setChoice = (choice: LoadoutChoice): Promise<boolean> =>
    run(() => ctx.manager.setLoadout(choice));

  const renderExtractions = (): HTMLElement => {
    const offers = ctx.manager.state.pendingExtractions;
    const section = el('section', 'workshop__section');
    section.dataset.section = 'extraction';
    section.append(el('h2', 'ui-heading', text.extraction.title));
    for (const { runId, moduleIds } of offers) {
      const seed = runId.slice(0, runId.lastIndexOf(':'));
      section.append(
        el('p', 'workshop__note', fill(text.extraction.choose, { seed })),
      );
      const list = el('div', 'workshop__stack');
      for (const id of moduleIds) {
        const button = uiButton({
          label: fill(text.extraction.claim, { name: itemName('module', id) }),
          variant: 'primary',
          onClick: () =>
            void run(() => {
              ctx.manager.extractModule(runId, id);
              extractionNeedsSave = true;
            }),
        });
        button.disabled = busy;
        button.dataset.key = `extract:${runId}:${id}`;
        list.append(button);
      }
      section.append(list);
    }
    if (extractionNeedsSave && !busy) {
      section.append(
        uiButton({
          label: text.extraction.retry,
          onClick: () => void run(() => {}),
        }),
      );
    }
    return section;
  };

  /** Stan zasobów: NOX i poziom (odczyt przy zakupach). */
  const renderStats = (): HTMLElement => {
    const { data } = ctx.manager.state;
    const box = el('div', 'workshop__stats-box');
    const stat = (label: string, value: number, key: string) => {
      const item = el('span', 'workshop__stat');
      item.dataset.stat = key;
      item.append(el('span', 'workshop__stat-label', label));
      item.append(el('strong', 'ui-num', String(value)));
      return item;
    };
    box.append(
      stat(text.header.data, data, 'data'),
      stat(text.header.level, ctx.manager.level, 'level'),
    );
    return box;
  };

  /** Tytuł wiersza z powodem blokady (poziom, środki, naszywka). */
  const renderRowMain = (row: UnlockRow): HTMLElement => {
    const main = el('div', 'workshop__row-main');
    main.append(el('span', 'ui-list-item__title workshop__name', row.name));
    if (row.gen === 2) main.append(uiBadge('GEN II'));
    if (row.description)
      main.append(el('span', 'workshop__module-description', row.description));
    const reason = row.status === 'owned' ? null : purchaseLabel(row);
    if (reason !== null) {
      const state = el('span', 'workshop__state is-blocked', reason);
      if (row.status === 'level') state.classList.add('ui-lock');
      if (row.status === 'achievement') {
        state.classList.add('is-locked');
        state.dataset.lock = row.requires?.id ?? '';
        state.prepend(createLockIcon());
      }
      main.append(state);
    }
    return main;
  };

  /** Wiersz listy odblokowań z własnym przyciskiem zakupu (moce, ostrza, sloty). */
  const renderRow = (row: UnlockRow, ownedLabel: string): HTMLLIElement => {
    const item = el('li', 'workshop__row ui-list-item ui-list-item--no-icon');
    item.dataset.unlock = row.id;
    item.dataset.status = row.status;
    item.append(renderRowMain(row));
    const side = el('div', 'workshop__row-side');
    if (row.status === 'owned') side.append(uiBadge(ownedLabel, 'success'));
    else {
      side.append(el('span', 'workshop__cost ui-num', costLabel(row)));
      const button = uiButton({
        label: text.unlocks.buy,
        variant: row.status === 'buyable' ? 'primary' : 'secondary',
        sound: false,
        onClick: () => void buy(row.id),
      });
      button.dataset.action = 'buy';
      button.dataset.key = `buy:${row.id}`;
      button.setAttribute('aria-disabled', String(row.status !== 'buyable'));
      bindUiFeedback(button, row.status === 'buyable' ? false : 'error');
      side.append(button);
    }
    item.append(side);
    return item;
  };

  const select = (id: string): void => {
    const { kind, key } = splitId(id);
    if (kind !== 'weapon' && kind !== 'module' && kind !== 'blade') return;
    const pane: ShopTab = kind === 'module' ? 'module' : 'weapon';
    selected[pane] = id;
    if (kind === 'weapon' && ctx.manager.state.loadout.weapons.includes(key))
      wantedPreview = key;
    if (tab !== pane) tabs.select(pane);
    else refresh();
  };

  /** Miniatura przedmiotu (`weapon:blaster`) z modeli gry. */
  const thumb = (id: string): HTMLElement => {
    const { kind, key } = splitId(id);
    const image = el('span', 'workshop__thumb');
    image.style.backgroundImage = itemImage(kind as ItemImageKind, key);
    return image;
  };

  /** Karta sklepu: cała karta wybiera przedmiot do karty i podglądu. */
  const renderShopRow = (row: ShopRow, current: boolean): HTMLLIElement => {
    const item = el(
      'li',
      'workshop__row workshop__item workshop__tile ui-interactive',
    );
    item.dataset.unlock = row.id;
    item.dataset.status = row.status;
    item.dataset.equipped = String(row.equipped);
    item.dataset.key = `row:${row.id}`;
    item.tabIndex = 0;
    if (current) item.setAttribute('aria-current', 'true');
    item.append(thumb(row.id), renderRowMain(row));
    const side = el('div', 'workshop__row-side');
    if (row.status === 'owned')
      side.append(
        uiBadge(
          row.inSlot
            ? fill(text.arsenal.inSlot, { n: row.inSlot })
            : row.equipped
              ? text.shop.state.equipped
              : text.unlocks.owned,
          row.equipped ? 'accent' : 'success',
        ),
      );
    else side.append(el('span', 'workshop__cost ui-num', costLabel(row)));
    item.append(side);
    item.addEventListener('click', () => select(row.id));
    item.addEventListener('keydown', (event) => {
      if (event.target !== item) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      select(row.id);
    });
    bindUiFeedback(item, 'confirm');
    return item;
  };

  const renderCatalog = (
    kind: ShopTab,
    rows: ShopRow[],
    current: string | undefined,
  ): HTMLElement => {
    const pane = el('div', 'workshop__pane ui-scroll');
    pane.dataset.pane = kind;
    pane.id = `workshop-pane-${kind}`;
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-label', text.shop.listLabel[kind]);
    pane.hidden = kind !== tab;
    if (kind === 'weapon') {
      renderArsenal(pane, rows, current);
      return pane;
    }
    let list: HTMLUListElement | null = null;
    let slot: string | undefined;
    for (const row of rows) {
      if (!list || row.slot !== slot) {
        slot = row.slot;
        if (row.slot)
          pane.append(
            el(
              'h3',
              'ui-heading workshop__group-title',
              text.equipment.moduleSlots[row.slot],
            ),
          );
        list = el('ul', 'workshop__list workshop__list--tiles ui-list');
        pane.append(list);
      }
      list.append(renderShopRow(row, kind === tab && row.id === current));
    }
    return pane;
  };

  /** Pasek slotów 1/2/3 nad arsenałem i ekwipunkiem; kafelek wybiera przedmiot ze slotu. */
  const renderStrip = (): HTMLElement => {
    const strip = el('div', 'workshop__strip');
    strip.setAttribute('role', 'group');
    strip.setAttribute('aria-label', text.arsenal.stripLabel);
    for (const slot of loadoutSlots(ctx.manager)) {
      const tile = el('button', 'workshop__strip-slot ui-interactive');
      tile.type = 'button';
      tile.dataset.slot = slot.slot;
      tile.dataset.key = `strip:${slot.slot}`;
      tile.dataset.empty = String(slot.itemId === null);
      tile.append(
        el('span', 'workshop__strip-key ui-num', String(slot.key)),
        el('span', 'workshop__strip-label', slot.label),
        el('span', 'workshop__strip-name', slot.name ?? text.arsenal.emptySlot),
      );
      if (slot.itemId) tile.append(thumb(slot.itemId));
      if (slot.category)
        tile.append(el('span', 'workshop__strip-category', slot.category));
      tile.setAttribute(
        'aria-label',
        `${slot.key} · ${slot.label}: ${slot.name ?? text.arsenal.emptySlot}`,
      );
      tile.addEventListener('click', () => {
        if (slot.itemId) {
          select(slot.itemId);
          return;
        }
        // Pusty slot: pierwsza broń z pasującej sekcji arsenału.
        const section: ArsenalSection =
          slot.slot === 'primary'
            ? 'primary'
            : slot.slot === 'gadget'
              ? 'gadget'
              : 'sidearm';
        const first = shopRows(ctx.manager, 'weapon').find(
          (row) => row.section === section,
        );
        if (first) select(first.id);
      });
      bindUiFeedback(tile, 'tab');
      strip.append(tile);
    }
    return strip;
  };

  /** Arsenał: sekcje slotów (1 ostrza, 2 główne, 3 podręczne), w sekcji grupy kategorii. */
  const renderArsenal = (
    pane: HTMLElement,
    rows: readonly ShopRow[],
    current: string | undefined,
  ): void => {
    pane.append(renderStrip());
    const dual = ctx.manager.dualPrimary;
    const keyOf: Record<ArsenalSection, number> = {
      melee: 1,
      primary: 2,
      sidearm: 3,
      gadget: 4,
    };
    for (const section of ARSENAL_SECTIONS) {
      const sectionRows = rows.filter((row) => row.section === section);
      if (sectionRows.length === 0) continue;
      const block = el('section', 'workshop__arsenal-section');
      block.dataset.section = section;
      const head = el('header', 'workshop__arsenal-head');
      const title = el('h3', 'ui-heading workshop__arsenal-title');
      title.append(
        el('span', 'workshop__strip-key ui-num', String(keyOf[section])),
        el('span', undefined, text.arsenal.sections[section]),
      );
      head.append(
        title,
        el(
          'p',
          'workshop__arsenal-hint',
          section === 'sidearm' && dual
            ? text.arsenal.sectionHints.sidearmDual
            : text.arsenal.sectionHints[section],
        ),
      );
      block.append(head);
      let list: HTMLUListElement | null = null;
      let category: string | undefined;
      for (const row of sectionRows) {
        if (!list || row.category !== category) {
          category = row.category;
          if (row.category) {
            const label = el(
              'h4',
              'workshop__category-title',
              categoryName(row.category),
            );
            label.dataset.category = row.category;
            block.append(label);
          }
          list = el('ul', 'workshop__list workshop__list--tiles ui-list');
          if (row.category) list.dataset.category = row.category;
          block.append(list);
        }
        list.append(renderShopRow(row, row.id === current));
      }
      pane.append(block);
    }
  };

  function cosmeticPicker(
    title: string,
    key: string,
    items: Iterable<Cosmetic>,
    selected: string | undefined,
    equip: (id: string) => void,
    blocked = false,
  ) {
    const section = el('section', 'workshop__skins');
    section.append(el('h3', 'ui-heading', title));
    const grid = el('div', 'workshop__skin-grid');
    for (const item of [null, ...items]) {
      const id = item?.id ?? '';
      const active = id === (selected ?? '');
      const locked = item && !ctx.manager.hasAchievement(item.achievement);
      const tile = el('div', 'workshop__skin');
      const button = el(
        'button',
        'workshop__swatch',
        item?.name ?? text.skins.factory,
      );
      button.type = 'button';
      button.dataset.key = key + ':' + (id || 'factory');
      button.setAttribute('aria-pressed', String(active));
      button.disabled = busy || blocked || Boolean(locked) || active;
      button.onclick = () => equip(id);
      if (item) {
        const colors =
          'hilt' in item
            ? [item.hilt, item.trim, item.glow]
            : 'outerColor' in item
              ? [item.outerColor, item.pantsColor, item.accentColor]
              : [item.color, item.color, item.color];
        ['--armor', '--trim', '--accent'].forEach((name, i) =>
          button.style.setProperty(name, colors[i]!),
        );
      }
      tile.append(button);
      if (locked)
        tile.append(
          el(
            'small',
            'workshop__skin-note',
            fill(text.skins.achievement, {
              title: achievementDefinitions.get(item.achievement)!.title,
            }),
          ),
        );
      grid.append(tile);
    }
    section.append(grid);
    return section;
  }

  const renderSkins = (weapon: string): HTMLElement => {
    const state = ctx.manager.state;
    const equipped = state.loadout.skins[weapon] ?? null;
    const section = el('section', 'workshop__skins');
    section.append(el('h3', 'ui-heading', text.skins.title));
    const selectedSkin = previewSkin(weapon) ?? null;
    const grid = el('div', 'workshop__skin-grid');
    const rows = unlockRows(ctx.manager);
    // Kolejność: posiadane, do kupienia od najtańszych, za naszywki, mistrzowskie na końcu.
    const owned = new Set(state.unlocks);
    const rank = (id: string): [number, number] => {
      const skin = skinDefinitions.get(id)!;
      if (owned.has('skin:' + id)) return [0, 0];
      const source = skinSource(id);
      if (source.kind === 'shop') return [1, source.unlock.cost.data];
      return [skin.rarity === 'mistrzowski' ? 3 : 2, 0];
    };
    const ordered = [...skinDefinitions.values()]
      .filter((s) => skinFitsWeapon(s, weapon))
      .sort((a, b) => {
        const [ga, ca] = rank(a.id);
        const [gb, cb] = rank(b.id);
        return ga - gb || ca - cb || a.name.localeCompare(b.name, 'pl');
      });
    for (const skin of [null, ...ordered]) {
      const id = skin?.id ?? null;
      const name = skin?.name ?? text.skins.factory;
      const tile = el('div', 'workshop__skin');
      tile.dataset.skin = id ?? 'factory';
      tile.dataset.rarity = skin?.rarity ?? 'standard';
      const swatch = el('button', 'workshop__swatch', name);
      swatch.type = 'button';
      swatch.dataset.key = 'skin-preview:' + tile.dataset.skin;
      swatch.setAttribute('aria-label', fill(text.skins.preview, { name }));
      swatch.setAttribute('aria-pressed', String(selectedSkin === id));
      if (skin) {
        swatch.style.setProperty('--armor', skin.colors.armor);
        swatch.style.setProperty('--trim', skin.colors.trim);
        swatch.style.setProperty('--accent', skin.colors.accent);
        swatch.append(el('small', '', text.skins.rarity[skin.rarity]));
      }
      tile.onclick = (event) => {
        if (
          event.target instanceof Element &&
          event.target.closest('button') === action
        )
          return;
        fitting = { weapon, skin: id };
        refresh();
      };
      tile.append(swatch);
      const action = el(
        'button',
        'ui-button',
        equipped === id ? text.skins.equipped : text.skins.equip,
      );
      action.type = 'button';
      action.dataset.key = 'skin-action:' + tile.dataset.skin;
      action.disabled = equipped === id;
      let hint = skin?.description ?? '';
      if (!id || state.unlocks.includes('skin:' + id)) {
        action.onclick = () => {
          fitting = { weapon, skin: id };
          void setChoice(equipSkin(ctx.manager.state, weapon, id));
        };
      } else {
        const source = skinSource(id);
        const row = rows.find((row) => row.id === 'skin:' + id);
        action.disabled = true;
        if (source.kind === 'shop' && row) {
          action.textContent = fill(text.skins.buyData, { n: row.cost.data });
          action.disabled = row.status !== 'buyable';
          hint = purchaseLabel(row) ?? hint;
          action.onclick = () => void buy(row.id);
        } else if (source.kind === 'achievement') {
          const badge = achievementDefinitions.get(source.achievementId)!;
          action.textContent = fill(text.skins.achievement, {
            title: badge.title,
          });
          hint = badge.hint;
        }
      }
      if (hint) tile.append(el('small', 'workshop__skin-note', hint));
      tile.append(action);
      grid.append(tile);
    }
    section.append(grid);
    return section;
  };

  /** Podgląd 3D: przełącznik broni z ekwipunku, trwały canvas i gniazda dodatków. */
  const renderPreview = (shown: ShopPreview | null): HTMLElement => {
    const block = el('div', 'workshop__preview-block');
    block.dataset.group = 'preview';
    const weapons = ctx.manager.state.loadout.weapons;
    if (weapons.length > 1) {
      const switcher = el('div', 'workshop__preview-switch');
      switcher.setAttribute('role', 'group');
      switcher.setAttribute('aria-label', text.preview.switchLabel);
      const slotKeys = new Map(
        loadoutSlots(ctx.manager).map((slot) => [slot.itemId, slot.key]),
      );
      for (const id of weapons) {
        const key = slotKeys.get(`weapon:${id}`);
        const button = el(
          'button',
          'workshop__choice workshop__chip ui-interactive',
          key ? `${key} · ${itemName('weapon', id)}` : itemName('weapon', id),
        );
        button.type = 'button';
        button.dataset.action = 'preview';
        button.dataset.item = id;
        button.dataset.key = `preview:${id}`;
        button.setAttribute('aria-pressed', String(id === shown?.weaponId));
        button.addEventListener('click', () => {
          wantedPreview = id;
          if (tab === 'weapon') selected.weapon = `weapon:${id}`;
          refresh();
        });
        bindUiFeedback(button, 'tab');
        switcher.append(button);
      }
      block.append(switcher);
    }
    previewBox.hidden = shown === null;
    if (shown) {
      previewBox.dataset.weapon = shown.weaponId;
      previewBox.dataset.modules = shown.moduleIds.join(',');
      previewBox.dataset.tryOn = shown.tryOn ?? '';
      previewBox.dataset.highlight = shown.highlight ?? '';
      const skin =
        tab === 'weapon'
          ? previewSkin(shown.weaponId)
          : ctx.manager.state.loadout.skins[shown.weaponId];
      previewBox.dataset.skin = skin ?? '';
      const neon = ctx.manager.state.loadout.weaponNeon;
      const key = JSON.stringify([shown.weaponId, shown.moduleIds, skin, neon]);
      if (preview && key !== shownPreview) {
        shownPreview = key;
        const loading = neon
          ? preview.show(shown.weaponId, shown.moduleIds, skin, neon)
          : skin
            ? preview.show(shown.weaponId, shown.moduleIds, skin)
            : preview.show(shown.weaponId, shown.moduleIds);
        loading.catch(() => {});
      }
      preview?.highlight(shown.highlight);
    }
    block.append(previewBox);
    if (shown?.tryOn)
      block.append(
        el(
          'p',
          'workshop__try-on',
          fill(text.shop.tryOn, { name: itemName('module', shown.tryOn) }),
        ),
      );
    if (shown && shown.slots.length > 0) {
      const slots = el('div', 'workshop__slots');
      slots.setAttribute('role', 'group');
      slots.setAttribute(
        'aria-label',
        fill(text.shop.slotsLabel, {
          weapon: itemName('weapon', shown.weaponId),
        }),
      );
      for (const slot of shown.slots) {
        const button = el('button', 'workshop__slot ui-interactive');
        button.type = 'button';
        button.dataset.action = 'slot';
        button.dataset.slot = slot.slot;
        button.dataset.module = slot.moduleId ?? '';
        button.dataset.key = `slot:${slot.slot}`;
        button.setAttribute(
          'aria-pressed',
          String(shown.highlight === slot.slot),
        );
        button.append(
          el(
            'span',
            'workshop__slot-label',
            text.equipment.moduleSlots[slot.slot],
          ),
          el(
            'span',
            slot.name ? 'workshop__slot-name' : 'workshop__slot-name is-empty',
            slot.name ?? text.shop.emptySlot,
          ),
        );
        button.addEventListener('click', () => {
          const rows = shopRows(ctx.manager, 'module', shown.weaponId);
          const pick =
            rows.find((row) => row.key === slot.moduleId) ??
            rows.find((row) => row.slot === slot.slot);
          if (pick) select(pick.id);
        });
        bindUiFeedback(button, 'tab');
        slots.append(button);
      }
      block.append(slots);
    }
    return block;
  };

  const blockedLabel = (card: ShopCard, block: ShopBlock): string => {
    switch (block) {
      case 'drop':
        return text.arsenal.drop;
      case 'achievement':
      case 'level':
      case 'data':
        return purchaseLabel(card.row) ?? '';
      case 'slots':
        return fill(text.shop.blocked.slots, {
          n: ctx.manager.moduleSlotsPerWeapon,
        });
      case 'melee':
        return text.shop.blocked.melee;
      case 'unfit':
      case 'full':
      case 'last':
      case 'noWeapon':
        return fill(text.shop.blocked[block], {
          weapon: card.weaponId ? itemName('weapon', card.weaponId) : '',
        });
    }
  };

  const cardAction = (card: ShopCard, slot = card.targets[0]?.slot): void => {
    const { row } = card;
    if (card.blocked) {
      status = blockedLabel(card, card.blocked);
      playUiSound('error');
      refresh();
      return;
    }
    if (card.action === 'buy') {
      void buy(row.id);
      return;
    }
    if (row.kind === 'blade') {
      void setChoice({ ...ctx.manager.state.loadout, blade: row.key });
      return;
    }
    if (row.kind === 'weapon') {
      const choice =
        card.action === 'unequip'
          ? unequipWeaponLoadout(ctx.manager, row.key)
          : slot
            ? equipWeaponLoadout(ctx.manager, row.key, slot)
            : null;
      if (choice) void setChoice(choice);
      return;
    }
    const weaponId = card.weaponId;
    if (!weaponId) return;
    void run(() =>
      ctx.manager.setLoadout(
        toggleModuleLoadout(
          ctx.manager,
          weaponId,
          row.key,
          card.action === 'equip',
        ),
      ),
    );
  };

  /** Karta wybranego przedmiotu: stan, opis, statystyki przed/po (▲▼) i główna akcja. */
  const renderCard = (card: ShopCard): HTMLElement => {
    const { row } = card;
    const node = el('article', 'workshop__card');
    node.dataset.card = row.id;
    node.dataset.status = row.status;
    node.dataset.equipped = String(row.equipped);
    const head = el('div', 'workshop__card-head');
    head.append(el('h3', 'workshop__card-name', row.name));
    if (row.gen === 2) head.append(uiBadge('GEN II'));
    head.append(
      el(
        'span',
        'workshop__card-kind',
        row.slot
          ? `${text.shop.slot}: ${text.equipment.moduleSlots[row.slot]}`
          : row.section
            ? [
                text.arsenal.sections[row.section],
                row.category ? categoryLabelInSection(row.category) : null,
              ]
                .filter(Boolean)
                .join(' · ')
            : text.shop.tabs.weapon,
      ),
    );
    node.append(head);
    const rifle = row.kind === 'weapon' ? rifleRatings(row.key) : undefined;
    const dropOnly =
      rifle?.definition.source === 'drop' && row.status !== 'owned';
    if (rifle) {
      if (rifle.definition.role)
        node.append(el('p', 'workshop__card-text', rifle.definition.role));
      const peers = shopRows(ctx.manager, 'weapon')
        .map((entry) => rifleRatings(entry.key))
        .filter((entry) => !!entry);
      for (const key of Object.keys(
        rifle.values,
      ) as (keyof typeof rifle.values)[]) {
        const label = el(
          'label',
          'workshop__rating',
          text.arsenal.ratings[key],
        );
        const meter = el('meter');
        meter.max = Math.max(...peers.map((entry) => entry.values[key]));
        meter.value = rifle.values[key];
        label.append(meter);
        node.append(label);
      }
    }
    if (card.description)
      node.append(el('p', 'workshop__card-text', card.description));
    if (card.fits.length > 0)
      node.append(
        el(
          'p',
          'workshop__card-note',
          fill(text.shop.fits, { weapons: card.fits.join(', ') }),
        ),
      );

    const weaponName = card.weaponId ? itemName('weapon', card.weaponId) : '';
    if (card.lines.length > 0) {
      const compared = card.lines.some((line) => line.before !== null);
      const table = el('table', 'workshop__stats');
      table.append(
        el(
          'caption',
          undefined,
          row.kind === 'module'
            ? fill(text.shop.compareModule, { weapon: weaponName })
            : card.baseline
              ? fill(text.shop.compareWeapon, { baseline: card.baseline })
              : text.shop.statsOnly,
        ),
      );
      if (compared) {
        const header = el('tr');
        // Bronie porównujemy nazwami, dodatek — stanem przed i po założeniu.
        for (const column of [
          text.shop.columns.stat,
          card.baseline ?? text.shop.columns.before,
          card.baseline ? row.name : text.shop.columns.after,
        ]) {
          const cell = el('th', undefined, column);
          cell.scope = 'col';
          header.append(cell);
        }
        const thead = el('thead');
        thead.append(header);
        table.append(thead);
      }
      table.append(statRows(card.lines, compared));
      node.append(table);
      if (
        row.kind === 'module' &&
        card.lines.every((line) => line.trend === 'same')
      )
        node.append(el('p', 'workshop__card-note', text.shop.noChange));
    }

    const foot = el('div', 'workshop__card-foot');
    const state = el('span', 'workshop__card-state');
    state.dataset.state =
      row.status !== 'owned'
        ? card.blocked
          ? 'locked'
          : 'available'
        : row.equipped
          ? 'equipped'
          : 'owned';
    state.textContent =
      row.status !== 'owned'
        ? `${text.shop.price}: ${costLabel(row)}`
        : row.inSlot
          ? row.kind === 'blade'
            ? text.arsenal.equippedBlade
            : fill(text.arsenal.inSlot, { n: row.inSlot })
          : row.equipped
            ? text.shop.state.equipped
            : text.shop.state.owned;
    if (dropOnly) {
      state.textContent = text.arsenal.drop;
      foot.append(state);
      node.append(foot);
      return node;
    }
    foot.append(state);
    const labels = {
      buy: text.unlocks.buy,
      equip:
        row.kind === 'blade'
          ? text.arsenal.chooseBlade
          : row.kind === 'weapon'
            ? text.shop.equipWeapon
            : text.shop.equip,
      unequip:
        row.kind === 'weapon' ? text.shop.unequipWeapon : text.shop.unequip,
    };
    const actionButton = (
      label: string,
      variant: 'primary' | 'secondary',
      onClick: () => void,
      key: string,
    ): HTMLButtonElement => {
      const button = uiButton({ label, variant, sound: false, onClick });
      button.classList.add('workshop__action');
      button.dataset.action = 'card';
      button.dataset.cardAction = card.action;
      button.dataset.key = key;
      // Zablokowana akcja zostaje klikalna: kliknięcie tłumaczy powód i gra dźwięk braku środków.
      button.setAttribute('aria-disabled', String(card.blocked !== null));
      button.disabled = busy;
      bindUiFeedback(
        button,
        card.blocked ? 'error' : card.action === 'buy' ? false : 'confirm',
      );
      return button;
    };
    // Broń posiadana: osobny przycisk dla każdego slotu, do którego pasuje (slot 3 tylko z perkiem dla broni głównej).
    if (card.action === 'equip' && card.targets.length > 0)
      card.targets.forEach((target, index) => {
        const button = actionButton(
          fill(text.arsenal.equipIn, { n: target.key }),
          index === 0 ? 'primary' : 'secondary',
          () => cardAction(card, target.slot),
          index === 0 ? `card:${row.id}` : `card:${row.id}:${target.slot}`,
        );
        button.dataset.slot = target.slot;
        foot.append(button);
      });
    else if (!(row.kind === 'blade' && row.equipped))
      foot.append(
        actionButton(
          labels[card.action],
          card.action === 'unequip' ? 'secondary' : 'primary',
          () => cardAction(card),
          `card:${row.id}`,
        ),
      );
    node.append(foot);
    for (const target of card.targets)
      if (target.replaces)
        node.append(
          el(
            'p',
            'workshop__card-note',
            `${fill(text.arsenal.inSlot, { n: target.key })} — ${fill(
              text.arsenal.replaces,
              { name: target.replaces },
            )}`,
          ),
        );
    if (card.blocked && card.blocked !== 'melee') {
      const reason = el(
        'p',
        'workshop__card-blocked',
        blockedLabel(card, card.blocked),
      );
      reason.dataset.blocked = card.blocked;
      if (card.blocked === 'achievement') reason.prepend(createLockIcon());
      node.append(reason);
    } else if (row.kind === 'module' && row.status === 'owned' && weaponName)
      node.append(
        el(
          'p',
          'workshop__card-note',
          fill(text.shop.target, { weapon: weaponName }),
        ),
      );
    return node;
  };

  const renderUnlocks = (): HTMLElement => {
    const groups = groupRows(unlockRows(ctx.manager)).filter(
      (group) =>
        group.kind !== 'weapon' &&
        group.kind !== 'module' &&
        group.kind !== 'blade',
    );
    const section = el('section', 'workshop__section workshop__pane ui-scroll');
    section.dataset.section = 'unlocks';
    section.dataset.pane = 'unlocks';
    section.id = 'workshop-pane-unlocks';
    section.setAttribute('role', 'tabpanel');
    section.hidden = tab !== 'unlocks';
    for (const group of groups) {
      section.append(
        el(
          'h3',
          'ui-heading workshop__group-title',
          text.unlocks.groups[group.kind],
        ),
      );
      const list = el('ul', 'workshop__list ui-list');
      for (const row of group.rows)
        list.append(renderRow(row, text.unlocks.owned));
      section.append(list);
    }
    return section;
  };

  /** Przycisk przełączny (wybrane ostrze, broń, moc) w stylu wiersza listy. */
  const toggleButton = (name: string, order?: number | null): HTMLElement => {
    const button = el(
      'button',
      'workshop__choice ui-list-item ui-list-item--no-icon ui-interactive',
    );
    button.type = 'button';
    button.append(el('span', 'ui-list-item__title', name));
    if (order !== null && order !== undefined)
      button.append(
        el(
          'span',
          'workshop__order ui-list-item__value',
          fill(text.equipment.slotOrder, { n: order }),
        ),
      );
    button.setAttribute('aria-label', name);
    bindUiFeedback(button, 'confirm');
    return button;
  };

  const renderChoices = (
    part: LoadoutPart,
    label: string,
    options: readonly ChoiceOption[],
    used: number,
    slots: number,
  ): HTMLElement => {
    const group = el('div', 'workshop__group');
    group.dataset.group = part;
    const counter = el(
      'h3',
      'workshop__counter ui-heading workshop__group-title',
      fill(text.equipment.counter, { label, used, slots }),
    );
    counter.dataset.counter = part;
    group.append(counter);
    const list = el('ul', 'workshop__list ui-list');
    for (const option of options) {
      const item = el('li', 'workshop__row workshop__row--choice');
      const button = toggleButton(option.name, option.order);
      button.classList.add('workshop__choice--power');
      const info = el('span', 'workshop__power-info');
      info.append(
        button.firstElementChild!,
        el(
          'span',
          'workshop__power-level',
          fill(text.equipment.powerLevel, { n: option.level }),
        ),
        el('span', 'workshop__power-summary', option.description),
      );
      button.prepend(createPowerIcon(option.key), info);
      button.dataset.action = 'toggle';
      button.dataset.part = part;
      button.dataset.item = option.key;
      button.dataset.key = `${part}:${option.key}`;
      button.setAttribute('aria-pressed', String(option.selected));
      if (option.blocked) {
        button.setAttribute('aria-disabled', 'true');
        button.title =
          option.blocked === 'full'
            ? text.equipment.fullHint
            : text.equipment.lastHint;
      }
      button.addEventListener('click', () => {
        if (option.blocked) {
          status = button.title;
          refresh();
          return;
        }
        const choice = nextLoadout(ctx.manager, part, option.key);
        if (choice) void setChoice(choice);
      });
      item.append(button);
      list.append(item);
    }
    group.append(list);
    return group;
  };

  const renderEquipment = (): HTMLElement => {
    const equipment = equipmentState(ctx.manager);
    const section = el('section', 'workshop__section workshop__pane ui-scroll');
    section.dataset.section = 'equipment';
    section.dataset.pane = 'equipment';
    section.id = 'workshop-pane-equipment';
    section.setAttribute('role', 'tabpanel');
    section.hidden = tab !== 'equipment';

    const slotTitle = (key: number, label: string): HTMLElement => {
      const title = el(
        'h3',
        'ui-heading workshop__group-title workshop__slot-title',
      );
      title.append(
        el('span', 'workshop__strip-key ui-num', String(key)),
        el('span', undefined, label),
      );
      return title;
    };
    section.append(renderStrip());
    const blades = el('div', 'workshop__group');
    blades.dataset.group = 'blade';
    blades.append(slotTitle(1, text.arsenal.slots.melee));
    const bladeList = el('ul', 'workshop__list ui-list');
    for (const blade of equipment.blades) {
      const item = el('li', 'workshop__row workshop__row--choice');
      const button = toggleButton(blade.name);
      button.classList.add('workshop__choice--thumb');
      button.prepend(thumb(`blade:${blade.key}`));
      button.dataset.action = 'blade';
      button.dataset.item = blade.key;
      button.dataset.key = `blade:${blade.key}`;
      button.setAttribute('aria-pressed', String(blade.selected));
      button.addEventListener('click', () => {
        if (blade.selected) return;
        void setChoice({ ...ctx.manager.state.loadout, blade: blade.key });
      });
      item.append(button);
      bladeList.append(item);
    }
    blades.append(
      bladeList,
      cosmeticPicker(
        text.cosmetics.blade,
        'bladeSkin',
        bladeSkins.values(),
        ctx.manager.state.loadout.bladeSkin,
        (bladeSkin) =>
          void setChoice({ ...ctx.manager.state.loadout, bladeSkin }),
      ),
    );

    const weapons = el('div', 'workshop__group');
    weapons.dataset.group = 'weapons';
    for (const gun of equipment.guns) {
      const group = el('div', 'workshop__gun-slot');
      group.dataset.gunSlot = gun.slot;
      const heading = slotTitle(gun.key, gun.label);
      heading.id = `gun-slot-${gun.slot}`;
      const current = ctx.manager.state.loadout.weapons;
      const field = createSelect<string>({
        label: fill(text.arsenal.selectLabel, { n: gun.key }),
        labelledBy: heading.id,
        value: gun.selected,
        options: [
          { value: '', label: text.arsenal.emptySlot },
          ...gun.options.map((option) => ({
            value: option.id,
            label: option.name,
            description: option.category,
          })),
        ],
        onChange: (value) => {
          const choice = value
            ? equipWeaponLoadout(ctx.manager, value, gun.slot)
            : gun.selected
              ? unequipWeaponLoadout(ctx.manager, gun.selected)
              : null;
          if (choice) void setChoice(choice);
          else {
            status = text.shop.blocked.last;
            playUiSound('error');
            refresh();
          }
        },
      });
      field.trigger.dataset.gunSlot = gun.slot;
      field.trigger.dataset.key = `gun:${gun.slot}`;
      // Ostatniej broni palnej nie da się zdjąć (pusta pozycja zablokowana przez setLoadout).
      if (current.length <= 1 && gun.selected)
        field.trigger.title = text.shop.blocked.last;
      group.append(heading, field.root);
      weapons.append(group);
    }
    if (ctx.manager.dualPrimary)
      weapons.append(el('p', 'workshop__card-note', text.arsenal.dualPerk));
    section.append(
      blades,
      weapons,
      renderChoices(
        'powers',
        text.equipment.powers,
        equipment.powers.options,
        equipment.powers.used,
        equipment.powers.slots,
      ),
    );
    for (const slot of equipment.cores) {
      const group = el('div', 'workshop__group');
      const title = text.equipment.coreSlots[slot.path];
      const heading = el('h3', 'ui-heading workshop__group-title', title);
      heading.id = `core-label-${slot.path}`;
      group.append(heading, uiBadge('GEN II'));
      section.append(group);
      if (slot.blocked) {
        group.append(el('p', 'ui-muted', text.equipment.bladeCoreUnavailable));
        continue;
      }
      const field = createSelect<string>({
        label: title,
        labelledBy: heading.id,
        value: slot.selected,
        options: [
          { value: '', label: text.equipment.emptyModule },
          ...slot.options.map(({ id, name, description }) => ({
            value: id,
            label: name,
            description,
          })),
        ],
        onChange: (value) => {
          const choice = ctx.manager.state.loadout;
          const cores = { ...choice.cores };
          if (value) cores[slot.path] = value;
          else delete cores[slot.path];
          void setChoice({ ...choice, cores });
        },
      });
      field.trigger.dataset.corePath = slot.path;
      field.trigger.dataset.key = `core:${slot.path}`;
      group.append(field.root);
    }
    const slotKeys = new Map(
      loadoutSlots(ctx.manager).map((slot) => [slot.itemId, slot.key]),
    );
    for (const weapon of equipment.modules) {
      const group = el('div', 'workshop__modules');
      group.dataset.moduleWeapon = weapon.weaponId;
      const key = slotKeys.get(`weapon:${weapon.weaponId}`);
      group.append(
        el(
          'h3',
          'ui-heading workshop__group-title',
          key
            ? `${fill(text.arsenal.inSlot, { n: key })} · ${weapon.weaponName}`
            : weapon.weaponName,
        ),
      );
      weapon.slots.forEach((slot, index) => {
        const label = el('div', 'workshop__module-slot');
        const slotTitle = el(
          'span',
          'workshop__module-label',
          text.equipment.moduleSlots[slot.slot],
        );
        slotTitle.id = `module-label-${weapon.weaponId}-${slot.slot}-${index}`;
        label.append(slotTitle);
        const hint = slot.blocked
          ? fill(text.equipment.slotLimitHint, {
              n: ctx.manager.moduleSlotsPerWeapon,
            })
          : (slot.options.find((option) => option.id === slot.selected)
              ?.description ?? '');
        const field = createSelect<string>({
          label: text.equipment.moduleSlots[slot.slot],
          labelledBy: slotTitle.id,
          value: slot.selected,
          options: [
            { value: '', label: text.equipment.emptyModule },
            ...slot.options.map((option) => ({
              value: option.id,
              label: option.name,
              description: option.description,
            })),
          ],
          onChange: (value) => {
            void run(() =>
              ctx.manager.setLoadout(
                nextModuleLoadout(ctx.manager, weapon.weaponId, index, value),
              ),
            );
          },
        });
        field.root.classList.add('workshop__module-select');
        const trigger = field.trigger;
        trigger.dataset.weapon = weapon.weaponId;
        trigger.dataset.slot = String(index);
        trigger.dataset.key = `module:${weapon.weaponId}:${index}`;
        field.setDisabled(slot.blocked);
        trigger.title = hint;
        label.append(field.root);
        const description = el('span', 'workshop__module-description', hint);
        description.id = `module-description-${weapon.weaponId}-${slot.slot}`;
        trigger.setAttribute('aria-describedby', description.id);
        label.append(description);
        group.append(label);
      });
      weapons.append(group);
    }
    return section;
  };

  const nav = el('nav', 'workshop__nav');
  const renderBuilds = (): HTMLElement => {
    const pane = el('section', 'workshop__pane ui-scroll');
    pane.id = 'workshop-pane-builds';
    pane.setAttribute('role', 'tabpanel');
    const state = ctx.manager.state;
    for (const slot of [1, 2, 3]) {
      const saved = state.savedBuilds?.find((row) => row.id === slot);
      const label = fill(text.builds.slot, { slot });
      const group = el('div', 'ui-panel workshop__build-slot');
      const name = el('input');
      name.addEventListener('keydown', (event) => {
        if (event.code === 'KeyQ' || event.code === 'KeyE')
          event.stopPropagation();
      });
      name.value = saved?.name ?? label;
      name.setAttribute('aria-label', label);
      name.dataset.key = `build-name-${slot}`;
      const kit = saved?.loadout;
      const summary = kit
        ? [
            ...kit.weapons.map((id) => itemName('weapon', id)),
            itemName('blade', kit.blade),
            ...kit.powers.map((id) => itemName('power', id)),
          ].join(' · ')
        : text.builds.empty;
      const actions = el('div', 'workshop__build-actions');
      group.append(
        el('h3', 'ui-heading', label),
        el('p', 'workshop__card-note', summary),
        name,
        actions,
      );
      const button = (
        action: 'save' | 'apply' | 'remove' | 'compare',
        fn: () => void,
      ) => {
        const b = uiButton({ label: text.builds[action], onClick: fn });
        b.dataset.key = `build-${action}-${slot}`;
        b.disabled = busy || (!saved && action !== 'save');
        actions.append(b);
      };
      button(
        'save',
        () =>
          void run(() => {
            ctx.manager.saveBuild(slot, name.value);
            buildSlot = slot;
          }),
      );
      button(
        'apply',
        () =>
          void run(() => {
            const missing = ctx.manager.applyBuild(slot);
            if (missing.length)
              throw new Error(`${text.builds.missing}: ${missing.join(', ')}`);
          }),
      );
      button('remove', () => void run(() => ctx.manager.deleteBuild(slot)));
      button('compare', () => {
        buildSlot = slot;
        refresh();
      });
      pane.append(group);
    }
    const selectedBuild = state.savedBuilds?.find(
      (row) => row.id === buildSlot,
    );
    if (!selectedBuild) return pane;
    const comparison = compareBuilds(state.loadout, selectedBuild.loadout);
    pane.append(
      el(
        'h3',
        'ui-heading',
        `${text.builds.comparison} · ${selectedBuild.name}`,
      ),
    );
    const sameItems = (a: readonly string[], b: readonly string[]) =>
      a.length === b.length && a.every((id, i) => id === b[i]);
    if (
      comparison.weapons.every(
        (w) =>
          w.before === w.after &&
          sameItems([...w.beforeModules].sort(), [...w.afterModules].sort()),
      ) &&
      comparison.cores.every(({ before, after }) => before === after) &&
      comparison.blade[0] === comparison.blade[1] &&
      sameItems(...comparison.powers)
    ) {
      pane.append(el('h4', 'workshop__card-note', copy.same));
      return pane;
    }
    for (const { path, before, after } of comparison.cores) {
      if (before === after) continue;
      const names = [before, after].map((id) =>
        id ? itemName('core', id) : '—',
      );
      pane.append(
        el('p', '', `${text.equipment.coreSlots[path]}: ${names.join(' → ')}`),
      );
    }
    for (const [index, weapon] of comparison.weapons.entries()) {
      pane.append(
        el(
          'h4',
          '',
          format(copy.weapon, {
            n: index + 1,
            value: [weapon.before, weapon.after]
              .map((id) => (id ? itemName('weapon', id) : '—'))
              .join(' → '),
          }),
        ),
      );
      const table = el('table', 'workshop__stats');
      if (weapon.beforeModules.length || weapon.afterModules.length)
        pane.append(
          el(
            'p',
            'workshop__card-note',
            [weapon.beforeModules, weapon.afterModules]
              .map(
                (ids) =>
                  ids.map((id) => itemName('module', id)).join(', ') || '—',
              )
              .join(' → '),
          ),
        );
      const header = table.createTHead().insertRow();
      for (const title of [
        copy.stat,
        copy.current,
        format(copy.saved, { value: selectedBuild.name }),
      ]) {
        const th = el('th', '', title);
        th.scope = 'col';
        header.append(th);
      }
      table.append(statRows(weapon.lines, true));
      pane.append(table);
    }
    pane.append(
      el(
        'p',
        '',
        format(copy.blade, {
          value: comparison.blade
            .map((id) => itemName('blade', id))
            .join(' → '),
        }),
      ),
      el(
        'p',
        '',
        format(copy.powers, {
          value: comparison.powers
            .map(
              (ids) => ids.map((id) => itemName('power', id)).join(', ') || '—',
            )
            .join(' → '),
        }),
      ),
    );
    return pane;
  };
  const renderSquad = (): HTMLElement => {
    const pane = el('section', 'workshop__pane workshop__squad ui-scroll');
    pane.id = 'workshop-pane-squad';
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-label', squadText.title);
    for (const card of squadCards(ctx.manager.state)) {
      const group = el('article', 'ui-panel workshop__build-slot');
      group.dataset.ally = card.id;
      group.dataset.locked = String(Boolean(card.lockedHint));
      group.append(
        el('h3', 'ui-heading', card.name),
        el('p', 'workshop__card-note', card.role),
      );
      group.append(
        cosmeticPicker(
          text.cosmetics.outfit,
          'outfit:' + card.id,
          [...allyOutfits.values()].filter((o) => o.ally === card.id),
          ctx.manager.state.allies[card.id]?.outfit,
          (id) => void run(() => ctx.manager.equipOutfit(card.id, id)),
          Boolean(card.lockedHint),
        ),
      );
      if (card.lockedHint) group.append(el('p', '', card.lockedHint));
      const level = fill(text.squad.level, { level: card.level });
      const xp =
        card.next === undefined
          ? fill(text.squad.maxLevel, { xp: card.xp })
          : fill(text.squad.xp, { xp: card.xp, next: card.next });
      const bar = el('progress');
      bar.max = card.next === undefined ? 1 : card.next - card.floor;
      bar.value = card.next === undefined ? 1 : card.xp - card.floor;
      bar.setAttribute('aria-label', `${card.name} · ${level} · ${xp}`);
      group.append(el('p', 'ui-num', `${level} · ${xp}`), bar);
      for (const ability of card.abilities) {
        const row = el('div', 'workshop__ability');
        row.dataset.ability = ability.id;
        const mark = el(
          'span',
          'workshop__ability-mark',
          ability.unlocked ? '◆' : '◇',
        );
        mark.setAttribute('aria-hidden', 'true');
        const label = ability.unlocked
          ? text.squad.unlocked
          : fill(text.squad.requires, { level: ability.unlockLevel });
        row.append(
          mark,
          el('strong', '', ability.name),
          el('small', '', label),
          el('p', '', ability.description),
        );
        group.append(row);
      }
      const table = el('table', 'workshop__stats');
      const header = table.createTHead().insertRow();
      for (const title of [
        text.shop.columns.stat,
        text.squad.base,
        text.squad.current,
      ]) {
        const cell = el('th', '', title);
        cell.scope = 'col';
        header.append(cell);
      }
      table.append(statRows(card.lines, true));
      group.append(table, el('h4', 'workshop__group-title', text.squad.gear));
      for (const gear of card.gear) {
        const { item } = gear;
        const row = el('div', 'workshop__gear');
        const details = el('div');
        details.append(
          el('strong', '', item.name),
          el('p', 'workshop__card-note', item.description),
        );
        const action = gear.equipped
          ? text.shop.unequip
          : gear.owned
            ? text.shop.equip
            : text.unlocks.buy;
        const label = gear.owner
          ? fill(text.squad.equippedBy, { name: gear.owner })
          : gear.owned
            ? action
            : `${action} · ${costLabel(item)}`;
        const button = uiButton({
          label,
          onClick: () => {
            if (gear.owned)
              void run(() =>
                ctx.manager.equipAllyGear(
                  card.id,
                  gear.equipped ? null : item.id,
                ),
              );
            else
              void purchase(item, () =>
                ctx.manager.buyAllyGear(card.id, item.id),
              );
          },
        });
        button.dataset.key = `gear:${card.id}:${item.id}`;
        button.setAttribute('aria-label', `${item.name} · ${label}`);
        button.disabled =
          busy ||
          Boolean(card.lockedHint || gear.owner) ||
          (!gear.owned && !gear.affordable);
        row.append(details, button);
        group.append(row);
      }
      pane.append(group);
    }
    return pane;
  };

  /** Zakładka Klaser: postęp każdej legendy i przycisk otwierający księgę. */
  function renderKlaser(): HTMLElement {
    const pane = el('section', 'workshop__pane workshop__klaser ui-scroll');
    pane.id = 'workshop-pane-klaser';
    pane.setAttribute('role', 'tabpanel');
    const hub = klaserText.hub;
    pane.append(
      el('h3', 'ui-heading', klaserText.title),
      el('p', undefined, hub.intro),
    );
    const fragments = ctx.manager.state.legendFragments ?? {};
    const list = el('ul', 'workshop__klaser-list');
    for (const legend of klaserLegends()) {
      const have = fragments[legend.id]?.length ?? 0;
      const line = !legend.available
        ? format(hub.soon, { name: legend.name })
        : have >= legend.fragments
          ? format(hub.done, { name: legend.name })
          : format(hub.progress, {
              name: legend.name,
              n: have,
              total: legend.fragments,
            });
      list.append(el('li', undefined, line));
    }
    const open = uiButton({
      label: hub.open,
      onClick: () =>
        openKlaser({
          state: () => ({ fragments: ctx.manager.state.legendFragments ?? {} }),
        }),
    });
    open.dataset.testid = 'open-klaser';
    pane.append(list, open);
    return pane;
  }

  function renderDrone(): HTMLElement {
    const pane = el('section', 'workshop__pane workshop__drone ui-scroll');
    pane.id = 'workshop-pane-drone';
    pane.setAttribute('role', 'tabpanel');
    pane.append(droneCanvas);
    if (!releaseDronePreview && canCreateWeaponPreview()) {
      try {
        releaseDronePreview = dronePreview(droneCanvas);
      } catch {
        droneCanvas.hidden = true;
      }
    }
    const rows = unlockRows(ctx.manager);
    const owned = ctx.manager.isUnlocked('drone:base');
    const chosen = ctx.manager.state.drone ?? { core: droneBase.defaultCore };
    for (const slot of ['base', 'core', 'weapon', 'utility'] as const) {
      const group = el('section', 'workshop__section');
      group.dataset.slot = slot;
      const title =
        slot === 'base' ? workshopCopy.drone.title : workshopCopy.drone[slot];
      group.append(el('h3', 'ui-heading', title));
      const items =
        slot === 'base'
          ? [{ id: 'base', name: title, description: workshopCopy.drone.buy }]
          : [...droneModules.values()].filter(
              (m) =>
                m.slot === slot &&
                (slot === 'core' || !m.role || m.role === chosen.core),
            );
      for (const item of items) {
        const key = slot === 'base' ? 'drone:base' : 'droneModule:' + item.id;
        const row = rows.find((r) => r.id === key)!;
        const installed =
          slot === 'base' ? owned : owned && chosen[slot] === item.id;
        const label = installed
          ? '✓ ' + item.name
          : row.status === 'owned'
            ? text.shop.equip
            : text.unlocks.buy + ' · ' + costLabel(row);
        const button = uiButton({
          label,
          onClick: () => {
            if (row.status === 'owned')
              void run(() => ctx.manager.equipDroneModule(item.id));
            else
              void purchase({ ...row, name: item.name }, () =>
                ctx.manager.buyUnlock(key),
              );
          },
        });
        button.dataset.key = key;
        button.setAttribute('aria-label', item.name + ' · ' + label);
        button.disabled =
          busy ||
          installed ||
          (slot !== 'base' && !owned) ||
          !['owned', 'buyable'].includes(row.status);
        const entry = el('div', 'workshop__gear');
        const details = el('div');
        details.append(
          el('strong', undefined, item.name),
          el('p', undefined, item.description),
        );
        entry.append(details, button);
        group.append(entry);
      }
      pane.append(group);
    }
    return pane;
  }

  const tabDefs: { id: Category; label: string }[] = [
    { id: 'extraction', label: text.shop.tabs.extraction },
    { id: 'weapon', label: text.shop.tabs.weapon },
    { id: 'module', label: text.shop.tabs.module },
    { id: 'equipment', label: text.shop.tabs.equipment },
    { id: 'unlocks', label: text.shop.tabs.unlocks },
    { id: 'builds', label: text.builds.title },
    { id: 'squad', label: squadText.title },
    { id: 'drone', label: workshopCopy.drone.title },
    { id: 'klaser', label: klaserText.title },
  ];
  const tabs: UiTabs = createTabs({
    prefix: 'workshop',
    label: text.shop.tabsLabel,
    vertical: true,
    tabs: tabDefs,
    onSelect: (id) => {
      tab = id as Category;
      if (!disposed) refresh();
    },
  });
  for (const [id, button] of tabs.buttons) {
    button.dataset.action = 'tab';
    button.dataset.tab = id;
    button.dataset.key = `tab:${id}`;
    button.setAttribute('aria-controls', `workshop-pane-${id}`);
  }
  const navStats = el('div', 'workshop__nav-stats');
  const statusLine = el('p', 'workshop__status');
  statusLine.setAttribute('role', 'status');
  nav.append(tabs.root, navStats, statusLine);
  const main = el('div', 'workshop__main');
  const side = el('aside', 'workshop__side ui-scroll');
  root.append(nav, main, side);

  const extractionPending = (): boolean =>
    ctx.manager.state.pendingExtractions.length > 0 || extractionNeedsSave;

  function refresh(): void {
    if (disposed) return;
    const focusKey = (document.activeElement as HTMLElement | null)?.dataset
      ?.key;
    const hadFocus = root.contains(document.activeElement);
    const pending = extractionPending();
    const extractionTab = tabs.buttons.get('extraction');
    if (extractionTab) extractionTab.hidden = !pending;
    if (!pending && tab === 'extraction') tab = 'weapon';
    for (const [id, button] of tabs.buttons) {
      button.setAttribute('aria-selected', String(id === tab));
      button.tabIndex = id === tab ? 0 : -1;
    }
    const manager = ctx.manager;
    const firstWeapon = manager.state.loadout.weapons[0];
    const weaponRows = shopRows(manager, 'weapon');
    const pickWeapon = weaponRows.some((row) => row.id === selected.weapon)
      ? selected.weapon
      : firstWeapon === undefined
        ? weaponRows[0]?.id
        : `weapon:${firstWeapon}`;
    // Na zakładce dodatków podgląd pokazuje broń z ekwipunku, a wybrany dodatek jest przymierzany.
    const target = shopPreview(manager, undefined, wantedPreview);
    const moduleRows = shopRows(manager, 'module', target?.weaponId);
    const pickModule = moduleRows.some((row) => row.id === selected.module)
      ? selected.module
      : moduleRows[0]?.id;
    const current =
      tab === 'weapon' ? pickWeapon : tab === 'module' ? pickModule : undefined;
    const shown = shopPreview(manager, current, wantedPreview);
    const card = current ? shopCard(manager, current, shown?.weaponId) : null;

    statusLine.textContent = status;
    navStats.replaceChildren(renderStats());
    const panes: HTMLElement[] = [
      renderCatalog('weapon', weaponRows, pickWeapon),
      renderCatalog('module', moduleRows, pickModule),
      renderEquipment(),
      renderUnlocks(),
    ];
    if (pending) {
      const extraction = renderExtractions();
      extraction.classList.add('workshop__pane', 'ui-scroll');
      extraction.hidden = tab !== 'extraction';
      extraction.setAttribute('role', 'tabpanel');
      extraction.id = 'workshop-pane-extraction';
      panes.unshift(extraction);
    }
    main.replaceChildren(...panes);
    root.dataset.tab = tab;
    side.hidden = tab === 'squad' || tab === 'drone' || tab === 'klaser';
    if (tab === 'drone') main.append(renderDrone());
    if (tab === 'squad') main.append(renderSquad());
    if (tab === 'builds') main.append(renderBuilds());
    if (tab === 'klaser') main.append(renderKlaser());
    side.replaceChildren(
      // Ostrze nie ma podglądu 3D: nagłówek tylko nad bronią.
      ...(shown ? [el('h2', 'ui-heading', text.preview.title)] : []),
      renderPreview(shown),
      ...(card ? [renderCard(card)] : []),
      ...(card?.row.kind === 'blade'
        ? [
            cosmeticPicker(
              text.cosmetics.blade,
              'bladeSkin',
              bladeSkins.values(),
              ctx.manager.state.loadout.bladeSkin,
              (bladeSkin) =>
                void setChoice({ ...ctx.manager.state.loadout, bladeSkin }),
            ),
          ]
        : []),
      ...(shown && tab === 'weapon'
        ? [
            renderSkins(shown.weaponId),
            cosmeticPicker(
              text.cosmetics.neon,
              'weaponNeon',
              weaponNeons.values(),
              ctx.manager.state.loadout.weaponNeon,
              (weaponNeon) =>
                void setChoice({ ...ctx.manager.state.loadout, weaponNeon }),
            ),
          ]
        : []),
    );
    if (focusKey && root.isConnected) {
      const focusTarget = [
        ...root.querySelectorAll<HTMLElement>('[data-key]'),
      ].find((node) => node.dataset.key === focusKey);
      (
        focusTarget ??
        (hadFocus
          ? root.querySelector<HTMLElement>('button:not(:disabled)')
          : null)
      )?.focus();
    }
  }

  tabs.select(tab);
  return {
    root,
    refresh,
    dispose() {
      disposed = true;
      preview?.dispose();
      releaseDronePreview?.();
      preview = null;
      root.replaceChildren();
    },
    actions: [
      { keys: '{navigate}', label: uiText.navigate, decorative: true },
      { keys: '{confirm}', label: uiText.select, decorative: true },
      { keys: '{tabs}', label: text.shop.tabsLabel, decorative: true },
    ],
    cycleTab(direction) {
      const visible = tabDefs
        .map((def) => def.id)
        .filter((id) => !tabs.buttons.get(id)?.hidden);
      const index = visible.indexOf(tab);
      const next =
        visible[(index + direction + visible.length) % visible.length];
      if (next && next !== tab) {
        playUiSound('tab');
        tabs.select(next, true);
      }
    },
  };
};
