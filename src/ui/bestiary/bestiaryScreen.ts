import text from '../../data/ui/bestiary.pl.json';
import type { PadFrame } from '../../core/input/gamepad';
import { bestiaryRules, bestiaryState } from '../../progression/bestiary';
import type { BestiaryState, BestiaryTally } from '../../progression/bestiary';
import {
  bestiaryEntries,
  bestiaryLabels,
  bestiaryName,
  bestiaryNumbers,
  bestiaryRank,
  bestiaryTraits,
} from '../../progression/bestiaryCatalog';
import type { BestiaryEntry } from '../../progression/bestiarySchema';
import { createActionBar } from '../components/actionBar';
import { el } from '../components/dom';
import { bindUiFeedback } from '../components/feedback';
import { createScreen } from '../components/screen';
import { uiLayers } from '../layers';
import { motionReduced } from '../theme/applySettings';
import { PAD_MENU_INPUT } from '../padNavigation';
import { BestiaryPreview, canCreateBestiaryPreview } from './bestiaryPreview';
import type { BestiaryPreviewLike } from './bestiaryPreview';
import './bestiary.css';

const SEEN_KEY = 'neoryder.bestiary.seen';
const LEVELS: readonly BestiaryState[] = [
  'unknown',
  'met',
  'identified',
  'studied',
];
const COLUMNS = 2;
/** Obrót na klatkę przy pełnym wychyleniu prawej gałki (rad) i przewijanie karty (px). */
const STICK_ROTATE = 0.06;
const STICK_SCROLL = 16;
const STICK_DEADZONE = 0.2;

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ''));

const known = (tally: BestiaryTally | undefined): number =>
  bestiaryEntries.filter((entry) => tally?.[entry.id] !== undefined).length;

/** „Poznani 12/62” dla przycisków prowadzących do albumu. */
export function bestiaryProgress(tally: BestiaryTally | undefined): string {
  return fill(text.progress, {
    done: known(tally),
    total: bestiaryEntries.length,
  });
}

/** Liczniki rodzin w kolejności albumu. */
export function bestiaryFamilyCounts(tally: BestiaryTally | undefined) {
  return bestiaryLabels.families.map(({ id, label }) => {
    const entries = bestiaryEntries.filter((entry) => entry.family === id);
    const done = entries.filter((e) => tally?.[e.id] !== undefined).length;
    return { id, label, done, total: entries.length };
  });
}

function loadSeen(storage: Storage | undefined): Record<string, number> {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(SEEN_KEY) ?? '{}');
    return raw && typeof raw === 'object'
      ? { ...(raw as Record<string, number>) }
      : {};
  } catch {
    return {};
  }
}

function pips(level: number): HTMLSpanElement {
  const node = el('span', 'bestiary-pips');
  node.setAttribute('aria-hidden', 'true');
  for (let i = 1; i < LEVELS.length; i++) {
    const pip = el('i');
    if (i <= level) pip.className = 'is-on';
    node.append(pip);
  }
  return node;
}

export interface BestiaryScreenOptions {
  tally: BestiaryTally | undefined;
  /** Ścieżka nad tytułem. */
  path: string;
  parent?: HTMLElement;
  onClose?: () => void;
  /** Podgląd 3D (testy podstawiają atrapę); null = bez podglądu. */
  preview?: () => BestiaryPreviewLike | null;
  storage?: Storage;
}

/**
 * Album wrogów: po lewej rodziny z kafelkami, pośrodku obracany model, po prawej karta. Okno modalne;
 * zamknięcie zwalnia renderer i usuwa je z dokumentu.
 */
export class BestiaryScreen {
  readonly root: HTMLDialogElement;
  private readonly tally: BestiaryTally;
  private readonly seen: Record<string, number>;
  private readonly storage: Storage | undefined;
  private readonly tiles = new Map<string, HTMLButtonElement>();
  /** Wiersze kafelków (po dwa w rodzinie) dla strzałek. */
  private readonly rows: string[][] = [];
  private readonly preview: BestiaryPreviewLike | null;
  private readonly stageName = el('p', 'bestiary__nameplate');
  private readonly card = el('article', 'bestiary__card ui-panel');
  private readonly cardBody = el('div', 'bestiary__card-body ui-scroll');
  private selected = '';
  private removeLayer: (() => void) | null = null;
  private closed = false;

  constructor(private readonly options: BestiaryScreenOptions) {
    this.tally = { ...options.tally };
    this.storage =
      options.storage ??
      (typeof localStorage === 'undefined' ? undefined : localStorage);
    this.seen = loadSeen(this.storage);
    const bar = createActionBar([
      { keys: '{navigate}', label: text.pick, decorative: true },
      { keys: '{tabs}', label: text.family, decorative: true },
      {
        keys: '{back}',
        label: text.close,
        onClick: () => this.close(),
        end: true,
        id: 'close',
      },
    ]);
    const screen = createScreen({
      element: 'dialog',
      className: 'bestiary',
      title: text.title,
      path: options.path,
      actionBar: bar,
    });
    this.root = screen.root;
    const progress = el(
      'p',
      'bestiary__progress',
      bestiaryProgress(this.tally),
    );
    progress.setAttribute('role', 'status');
    screen.header.append(progress);

    const list = this.buildList();
    const stage = el('figure', 'bestiary__stage');
    const factory =
      options.preview ??
      (() =>
        canCreateBestiaryPreview()
          ? new BestiaryPreview(motionReduced())
          : null);
    let preview: BestiaryPreviewLike | null = null;
    try {
      preview = factory();
    } catch (error) {
      console.warn('Nie można utworzyć podglądu 3D.', error);
    }
    this.preview = preview;
    const caption = el('figcaption', 'bestiary__caption');
    caption.append(
      el('span', undefined, text.preview.scale),
      el('span', undefined, text.preview.rotate),
    );
    if (preview) {
      preview.element.classList.add('bestiary__canvas');
      preview.element.setAttribute('role', 'img');
      stage.append(preview.element, this.stageName, caption);
    } else
      stage.append(
        el('p', 'bestiary__unavailable', text.preview.unavailable),
        this.stageName,
      );
    this.card.setAttribute('aria-live', 'polite');
    this.card.append(this.cardBody);
    const layout = el('div', 'bestiary__layout');
    layout.append(list, stage, this.card);
    screen.body.append(layout);

    this.root.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.root.addEventListener('keydown', (event) => {
      // Scena pod spodem (kryjówka, menu) nie reaguje na klawisze albumu.
      event.stopPropagation();
      this.hotkeys(event);
    });
    this.root.addEventListener(PAD_MENU_INPUT, (event) =>
      this.pad((event as CustomEvent<PadFrame>).detail),
    );

    (options.parent ?? document.body).append(this.root);
    if (this.root.showModal) this.root.showModal();
    else this.root.setAttribute('open', '');
    this.removeLayer = uiLayers.push(this.root, () => this.close());
    const ids = [...this.tiles.keys()];
    const first =
      ids.find((id) => this.isNew(id)) ??
      ids.find((id) => this.tally[id] !== undefined) ??
      ids[0];
    if (first) this.select(first, true);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.preview?.dispose();
    if (this.root.open) this.root.close?.();
    this.root.remove();
    // Po usunięciu okna: fokus wraca na przycisk, który je otworzył.
    this.removeLayer?.();
    this.removeLayer = null;
    this.options.onClose?.();
  }

  private level(id: string): number {
    return LEVELS.indexOf(bestiaryState(this.tally[id], bestiaryRank(id)));
  }

  private isNew(id: string): boolean {
    const level = this.level(id);
    return level > 0 && level > (this.seen[id] ?? 0);
  }

  private markSeen(id: string): void {
    if (!this.isNew(id)) return;
    this.seen[id] = this.level(id);
    try {
      this.storage?.setItem(SEEN_KEY, JSON.stringify(this.seen));
    } catch {
      // Brak miejsca w localStorage: znacznik „nowe” wróci przy następnym otwarciu.
    }
    this.tiles.get(id)?.querySelector('.bestiary-tile__new')?.remove();
  }

  private buildList(): HTMLElement {
    const list = el('nav', 'bestiary__list ui-scroll');
    list.setAttribute('aria-label', text.title);
    for (const family of bestiaryFamilyCounts(this.tally)) {
      const section = el('section', 'bestiary-family');
      section.dataset.family = family.id;
      const head = el('h2', 'bestiary-family__head');
      head.append(
        el('span', 'ui-heading', family.label),
        el('span', 'bestiary-family__count', fill(text.familyCount, family)),
      );
      const grid = el('div', 'bestiary-family__grid');
      const entries = bestiaryEntries.filter((e) => e.family === family.id);
      entries.forEach((entry, index) => {
        if (index % COLUMNS === 0) this.rows.push([]);
        this.rows.at(-1)!.push(entry.id);
        grid.append(this.tile(entry, family.label));
      });
      section.append(head, grid);
      list.append(section);
    }
    return list;
  }

  private tile(entry: BestiaryEntry, family: string): HTMLButtonElement {
    const state = bestiaryState(this.tally[entry.id], bestiaryRank(entry.id));
    const name = state === 'unknown' ? text.unknown : bestiaryName(entry);
    const tile = el('button', 'bestiary-tile ui-interactive');
    tile.type = 'button';
    tile.tabIndex = -1;
    tile.dataset.id = entry.id;
    tile.dataset.state = state;
    tile.dataset.rank = bestiaryRank(entry.id);
    tile.setAttribute(
      'aria-label',
      [name, family, text.states[state], this.isNew(entry.id) && text.new]
        .filter(Boolean)
        .join(', '),
    );
    const foot = el('span', 'bestiary-tile__foot');
    foot.append(pips(this.level(entry.id)));
    if (this.isNew(entry.id))
      foot.append(el('span', 'bestiary-tile__new', text.new));
    tile.append(el('span', 'bestiary-tile__name', name), foot);
    tile.addEventListener('click', () => this.select(entry.id));
    tile.addEventListener('focus', () => this.select(entry.id));
    bindUiFeedback(tile);
    this.tiles.set(entry.id, tile);
    return tile;
  }

  private select(id: string, focus = false): void {
    const tile = this.tiles.get(id);
    if (!tile) return;
    if (focus) tile.focus();
    if (this.selected === id) return;
    const previous = this.tiles.get(this.selected);
    previous?.setAttribute('aria-pressed', 'false');
    if (previous) previous.tabIndex = -1;
    this.selected = id;
    tile.setAttribute('aria-pressed', 'true');
    tile.tabIndex = 0;
    tile.scrollIntoView?.({ block: 'nearest' });
    this.markSeen(id);
    this.renderCard(id);
  }

  private renderCard(id: string): void {
    const entry = bestiaryEntries.find((e) => e.id === id)!;
    const rank = bestiaryRank(id);
    const kills = this.tally[id];
    const state = bestiaryState(kills, rank);
    const unknown = state === 'unknown';
    const name = unknown ? text.unknown : bestiaryName(entry);
    const family = bestiaryLabels.families.find((f) => f.id === entry.family);
    const faction = bestiaryLabels.factions.find((f) => f.id === entry.faction);

    this.stageName.textContent = name;
    this.stageName.dataset.state = state;
    this.preview?.show(id, unknown);
    this.preview?.element.setAttribute(
      'aria-label',
      unknown ? text.preview.unknownLabel : fill(text.preview.label, { name }),
    );

    this.card.dataset.id = id;
    this.card.dataset.state = state;
    const kicker = el(
      'p',
      'ui-kicker',
      [!unknown && faction?.label, family?.label].filter(Boolean).join(' · '),
    );
    const title = el('h2', 'bestiary__name', name);
    const status = el('p', 'bestiary__state');
    status.append(
      pips(this.level(id)),
      el('span', undefined, text.states[state]),
    );
    if (text.ranks[rank])
      status.append(el('span', 'bestiary__rank', text.ranks[rank]));
    const nodes: HTMLElement[] = [kicker, title, status];
    if (state === 'unknown') {
      nodes.push(el('p', 'bestiary__line', text.unknownLine));
      this.cardBody.replaceChildren(...nodes);
      return;
    }
    const studied = bestiaryRules.studied[rank];
    const identified = bestiaryRules.identified[rank];
    nodes.push(
      el(
        'p',
        'bestiary__next',
        fill(text.next[state], {
          kills: kills!,
          left: (state === 'met' ? identified : studied) - kills!,
        }),
      ),
      this.section('line', text.sections.line, el('p', undefined, entry.line)),
    );
    if (state === 'met')
      nodes.push(
        this.locked(fill(text.locked.counter, { target: identified })),
        this.locked(fill(text.locked.lore, { target: studied })),
      );
    else {
      nodes.push(
        this.section(
          'counter',
          text.sections.counter,
          el('p', undefined, entry.counter),
        ),
        this.traits(id),
      );
      if (state === 'identified')
        nodes.push(this.locked(fill(text.locked.lore, { target: studied })));
      else
        nodes.push(
          this.numbers(id),
          this.section(
            'lore',
            text.sections.lore,
            el('p', undefined, entry.lore),
          ),
        );
    }
    this.cardBody.replaceChildren(...nodes);
    this.cardBody.scrollTop = 0;
  }

  private section(
    id: string,
    heading: string,
    ...content: HTMLElement[]
  ): HTMLElement {
    const node = el('section', 'bestiary-section');
    node.dataset.section = id;
    node.append(el('h3', 'ui-heading', heading), ...content);
    return node;
  }

  private locked(message: string): HTMLElement {
    return el('p', 'bestiary__locked', message);
  }

  private traits(id: string): HTMLElement {
    const node = el('div', 'bestiary-traits');
    const traits = bestiaryTraits(id);
    for (const kind of ['weak', 'resist'] as const) {
      const chips = el('ul', 'bestiary-chips');
      for (const trait of traits.filter((t) => t.kind === kind))
        chips.append(
          el(
            'li',
            undefined,
            trait.value === undefined
              ? text.traits[trait.key]
              : `${text.traits[trait.key]} ×${trait.value.toLocaleString(document.documentElement.lang || 'pl')}`,
          ),
        );
      if (!chips.childElementCount)
        chips.append(el('li', 'is-none', text.none));
      const section = this.section(kind, text.sections[kind], chips);
      node.append(section);
    }
    return node;
  }

  private numbers(id: string): HTMLElement {
    const values = bestiaryNumbers(id);
    const list = el('dl', 'bestiary-numbers');
    const rows = [
      [text.numbers.health, String(values.health)],
      [text.numbers.damage, values.damage ? String(values.damage) : text.none],
      [
        text.numbers.speed,
        fill(text.numbers.speedValue, {
          value: values.speed.toLocaleString(
            document.documentElement.lang || 'pl',
          ),
        }),
      ],
    ] as const;
    for (const [label, value] of rows) {
      const cell = el('div');
      cell.append(el('dt', undefined, label), el('dd', undefined, value));
      list.append(cell);
    }
    return this.section('numbers', text.sections.numbers, list);
  }

  /** Następny kafelek dla strzałki; pion idzie wierszami przez granice rodzin. */
  private neighbour(id: string, key: string): string | undefined {
    const ids = [...this.tiles.keys()];
    const index = ids.indexOf(id);
    if (key === 'ArrowLeft') return ids[index - 1];
    if (key === 'ArrowRight') return ids[index + 1];
    if (key === 'Home') return ids[0];
    if (key === 'End') return ids.at(-1);
    const row = this.rows.findIndex((r) => r.includes(id));
    const next = this.rows[row + (key === 'ArrowDown' ? 1 : -1)];
    return next?.[Math.min(this.rows[row]!.indexOf(id), next.length - 1)];
  }

  private jumpFamily(direction: 1 | -1): void {
    const families = bestiaryLabels.families.map((f) => f.id);
    const current = bestiaryEntries.find((e) => e.id === this.selected)?.family;
    const next =
      families[
        (families.indexOf(current ?? '') + direction + families.length) %
          families.length
      ];
    const first = bestiaryEntries.find((e) => e.family === next);
    if (first) this.select(first.id, true);
  }

  private hotkeys(event: KeyboardEvent): void {
    if (event.code === 'KeyQ' || event.code === 'KeyE') {
      this.jumpFamily(event.code === 'KeyQ' ? -1 : 1);
      return;
    }
    if (event.code === 'KeyA' || event.code === 'KeyD') {
      this.preview?.rotate(event.code === 'KeyA' ? -0.25 : 0.25);
      return;
    }
    if (event.key === 'PageDown' || event.key === 'PageUp') {
      event.preventDefault();
      this.cardBody.scrollBy?.({
        top:
          (event.key === 'PageDown' ? 0.8 : -0.8) * this.cardBody.clientHeight,
      });
      return;
    }
    if (
      ![
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Home',
        'End',
      ].includes(event.key)
    )
      return;
    const tile = (event.target as HTMLElement).closest<HTMLElement>(
      '.bestiary-tile',
    );
    if (!tile) return;
    event.preventDefault();
    const next = this.neighbour(tile.dataset.id!, event.key);
    if (next) this.select(next, true);
  }

  private pad(frame: PadFrame): void {
    if (frame.pressed.has(4)) this.jumpFamily(-1);
    else if (frame.pressed.has(5)) this.jumpFamily(1);
    const { x, y } = frame.look;
    if (Math.abs(x) > STICK_DEADZONE) this.preview?.rotate(x * STICK_ROTATE);
    if (Math.abs(y) > STICK_DEADZONE)
      this.cardBody.scrollTop += y * STICK_SCROLL;
  }
}
