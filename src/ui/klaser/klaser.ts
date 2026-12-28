import type { MetaManager } from '../../progression/meta';
import { runRewardsConfig } from '../../progression/runRewardCards';
import { z } from 'zod';
import textData from '../../data/ui/klaser.pl.json';
import { format } from '../../core/i18n';
import { createIndexedDbSaveStore } from '../../core/save';
import type { SaveStore } from '../../core/save';
import { playUiSound } from '../../audio/uiSounds';
import {
  LEGEND_FRAGMENTS,
  legendaryDefinitions,
} from '../../progression/legendarySchema';
import type { LegendaryDefinition } from '../../progression/legendarySchema';
import { el } from '../components/dom';
import { uiLayers } from '../layers';
import { BOARD_HEIGHT, BOARD_WIDTH, legendGeometry } from './fragmentGlyph';
import { piecePath, pieceCell } from './puzzle';
import './klaser.css';

const text = z
  .object({
    exchange: z.object({
      title: z.string(),
      give: z.string(),
      confirm: z.string(),
      cancel: z.string(),
      need: z.string(),
      failed: z.string(),
      error: z.string(),
      success: z.string(),
      none: z.string(),
    }),
    title: z.string(),
    series: z.string(),
    kinds: z.object({
      rifle: z.string(),
      blade: z.string(),
      gadget: z.string(),
    }),
    counter: z.string(),
    soon: z.string(),
    soonHint: z.string(),
    stamp: z.string(),
    unlockedLine: z.string(),
    missingLine: z.string(),
    toArsenal: z.string(),
    close: z.string(),
    prev: z.string(),
    next: z.string(),
    pageOf: z.string(),
    progressLabel: z.string(),
    boardLabel: z.string(),
    placed: z.string(),
    completed: z.string(),
    keys: z.string(),
  })
  .passthrough()
  .parse(textData);
export const klaserText = textData;

const SVG = 'http://www.w3.org/2000/svg';
const LEGEND_ORDER = ['halny', 'cisza', 'grawiton'];
/** Obwiednia planszy z zapasem na wypustki i grubość konturu. */
const PAD = 8;

/** Zebrane fragmenty każdej legendy (indeksy 0–15). */
export interface KlaserState {
  fragments: Readonly<Record<string, readonly number[]>>;
}

export interface KlaserOptions {
  exchange?: {
    manager: MetaManager;
    save: (draft: MetaManager) => Promise<void>;
  };
  /** Stan Klasera albo funkcja go dostarczająca (np. odczyt zapisu po odebraniu karty). */
  state: KlaserState | (() => KlaserState | Promise<KlaserState>);
  /** Legenda do pokazania; z `newIndex` wlatuje i wpasowuje się nowy fragment. */
  focus?: { legendId: string; newIndex?: number };
  parent?: HTMLElement;
  onClose?: () => void;
  /** Jak długo księga stoi zamknięta przed otwarciem (ms); domyślnie 450. */
  closedHoldMs?: number;
}

export interface KlaserHandle {
  readonly root: HTMLDialogElement;
  close(): void;
  /** Spełnia się po otwarciu księgi i animacji nowego fragmentu (albo po zamknięciu). */
  settled(): Promise<void>;
}

/** Odczyt zebranych fragmentów z zapisu meta (po odebraniu karty zapis jest już potwierdzony). */
export async function loadKlaserStateFromSave(
  store: SaveStore = createIndexedDbSaveStore(),
): Promise<KlaserState> {
  const saved = await store.loadMeta().catch(() => null);
  return { fragments: saved?.meta.legendFragments ?? {} };
}

/** Legendy w kolejności stron Klasera. */
export function klaserLegends(): LegendaryDefinition[] {
  const rank = (id: string) => {
    const index = LEGEND_ORDER.indexOf(id);
    return index < 0 ? LEGEND_ORDER.length : index;
  };
  return [...legendaryDefinitions.values()].sort(
    (a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id),
  );
}

function reducedMotion(): boolean {
  if (document.documentElement.dataset.reduceMotion === 'true') return true;
  return (
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  );
}

/** Mnożnik czasu animacji (diagnostyka i nagrania): `?klaserSlow=4` spowalnia czterokrotnie. */
function timeScale(): number {
  const value = Number(
    new URLSearchParams(window.location.search).get('klaserSlow'),
  );
  return Number.isFinite(value) && value >= 1 ? Math.min(value, 10) : 1;
}

function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs))
    node.setAttribute(key, String(value));
  return node;
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

/** Plansza puzzli jednej legendy: 16 fragmentów-ścieżek z obrazem przycinanym do kształtu. */
interface Board {
  readonly root: SVGSVGElement;
  readonly pieces: SVGGElement[];
  setOwned(index: number, owned: boolean): void;
  complete(): void;
  geometryOf(index: number): DOMRect;
}

function buildBoard(
  legend: LegendaryDefinition,
  owned: ReadonlySet<number>,
  scope: string,
): Board {
  const geometry = legendGeometry(legend.id);
  const root = svg('svg', {
    class: 'klaser-board',
    viewBox: `${-PAD} ${-PAD} ${BOARD_WIDTH + PAD * 2} ${BOARD_HEIGHT + PAD * 2}`,
    role: 'img',
    'aria-label': format(text.boardLabel, { name: legend.name }),
  });
  root.dataset.testid = 'klaser-board';
  root.dataset.legend = legend.id;
  const defs = svg('defs');
  const pieces: SVGGElement[] = [];
  const imageHref = `/${legend.splash}`;
  const image = () =>
    svg('image', {
      href: imageHref,
      x: 0,
      y: 0,
      width: BOARD_WIDTH,
      height: BOARD_HEIGHT,
      preserveAspectRatio: 'xMidYMid slice',
    });
  const piecesLayer = svg('g', { class: 'klaser-board__pieces' });
  for (let index = 0; index < LEGEND_FRAGMENTS; index += 1) {
    const { col, row } = pieceCell(index, geometry.cols);
    const d = piecePath(geometry, col, row);
    const clip = svg('clipPath', { id: `${scope}-clip-${index}` });
    clip.append(svg('path', { d }));
    defs.append(clip);
    const group = svg('g', { class: 'klaser-piece' });
    group.dataset.index = String(index);
    group.dataset.state = 'missing';
    const art = svg('g', {
      class: 'klaser-piece__art',
      'clip-path': `url(#${scope}-clip-${index})`,
    });
    art.append(image());
    const outline = svg('path', {
      d,
      class: 'klaser-piece__outline',
      'vector-effect': 'non-scaling-stroke',
    });
    // Brakujący fragment: tylko kontur i ciemne wnętrze — bez obrazu (bez spojlera).
    const fill = svg('path', { d, class: 'klaser-piece__fill' });
    group.append(fill, art, outline);
    piecesLayer.append(group);
    pieces.push(group);
  }
  const whole = svg('image', {
    href: imageHref,
    x: 0,
    y: 0,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    preserveAspectRatio: 'xMidYMid slice',
    class: 'klaser-board__whole',
  });
  root.append(defs, piecesLayer, whole);
  const setOwned = (index: number, value: boolean) => {
    const piece = pieces[index];
    if (!piece) return;
    piece.dataset.state = value ? 'owned' : 'missing';
  };
  for (const index of owned) setOwned(index, true);
  return {
    root,
    pieces,
    setOwned,
    complete() {
      root.classList.add('klaser-board--complete');
    },
    geometryOf(index) {
      return pieces[index]!.getBoundingClientRect();
    },
  };
}

let scopeCounter = 0;

/**
 * Klaser legend: księga z animacją otwarcia, strona każdej legendy z licznikiem i planszą puzzli
 * 4×4 (brakujące fragmenty to same kontury), nowy fragment wlatuje i wpasowuje się w swoje miejsce.
 * Okno `dialog` (focus trap, Esc, pad przez wspólną nawigację); kolory: grafit, ciepła biel, bursztyn.
 */
export function openKlaser(options: KlaserOptions): KlaserHandle {
  const legends = klaserLegends();
  const scope = `klaser${(scopeCounter += 1)}`;
  const reduced = reducedMotion();
  const root = el('dialog', 'klaser');
  root.dataset.testid = 'klaser';
  root.dataset.phase = 'closed';
  root.dataset.reduced = String(reduced);
  const k = reduced ? 1 : timeScale();
  root.style.setProperty('--k', String(k));
  root.setAttribute('aria-label', text.title);
  root.setAttribute('aria-modal', 'true');

  const stage = el('div', 'klaser__stage');
  const book = el('div', 'klaser__book');
  book.dataset.testid = 'klaser-book';
  const spreadRight = el('div', 'klaser__page klaser__page--right');
  const boardHost = el('div', 'klaser__board');
  spreadRight.append(boardHost);
  const spreadLeft = el('div', 'klaser__page klaser__page--left');
  const leftContent = el('div', 'klaser__left');
  spreadLeft.append(leftContent);
  const sheets = [0, 1, 2].map((i) => {
    const sheet = el('div', 'klaser__sheet');
    sheet.style.setProperty('--i', String(i));
    return sheet;
  });
  const cover = el('div', 'klaser__cover');
  const front = el('div', 'klaser__cover-face klaser__cover-front');
  const back = el('div', 'klaser__cover-face klaser__cover-back');
  front.append(coverArt());
  back.append(
    el('span', 'klaser__series', text.series),
    el('span', 'klaser__series-line'),
  );
  cover.append(front, back);
  book.append(spreadLeft, spreadRight, ...sheets, cover);
  stage.append(book);

  const status = el('p', 'klaser__status');
  status.setAttribute('role', 'status');
  const bar = el('div', 'klaser__bar');
  const prev = el('button', 'klaser__nav klaser__nav--prev', '‹');
  prev.type = 'button';
  prev.dataset.testid = 'klaser-prev';
  prev.setAttribute('aria-label', text.prev);
  const next = el('button', 'klaser__nav klaser__nav--next', '›');
  next.type = 'button';
  next.dataset.testid = 'klaser-next';
  next.setAttribute('aria-label', text.next);
  const dots = el('span', 'klaser__dots');
  const closeButton = el('button', 'klaser__close', text.close);
  closeButton.type = 'button';
  closeButton.dataset.testid = 'klaser-close';
  closeButton.dataset.padBack = '';
  bar.append(prev, dots, next, closeButton);
  const hint = el('p', 'klaser__hint', text.keys);
  root.append(stage, status, bar, hint);

  let state: KlaserState = { fragments: {} };
  let page = 0;
  let board: Board | null = null;
  let closed = false;
  let busy = true;
  let release: (() => void) | null = null;
  let settle!: () => void;
  const settledPromise = new Promise<void>((resolve) => (settle = resolve));

  const ownedOf = (legend: LegendaryDefinition): Set<number> =>
    new Set(state.fragments[legend.id] ?? []);

  let exchangeNotice = '';
  function tradePanel(
    target: LegendaryDefinition,
    trade: NonNullable<KlaserOptions['exchange']>,
  ): HTMLElement {
    const box = el('div', 'klaser__trade');
    const t = text.exchange;
    const cost = runRewardsConfig.legendExchangeCost;
    const balance = trade.manager.state.data;
    const sources = legends.filter(
      (l) =>
        l.available &&
        l.id !== target.id &&
        ownedOf(l).size > 0 &&
        ownedOf(l).size < l.fragments,
    );
    const label = el(
      'p',
      'klaser__note',
      format(t.title, { name: target.name, balance }),
    );
    box.append(label);
    if (!sources.length || balance < cost) {
      box.append(
        el(
          'p',
          'klaser__note',
          sources.length ? format(t.need, { cost }) : t.none,
        ),
      );
      return box;
    }
    for (const source of sources) {
      const offer = format(t.give, {
        name: source.name,
        n: ownedOf(source).size,
      });
      const button = el(
        'button',
        'klaser__offer',
        offer + ' · ' + cost + ' NOX',
      );
      button.dataset.from = source.id;
      button.onclick = () => {
        if (busy) return;
        const confirm = el(
          'button',
          'klaser__offer',
          format(t.confirm, { cost }),
        );
        confirm.dataset.testid = 'klaser-confirm';
        const cancel = el('button', 'klaser__offer', t.cancel);
        cancel.onclick = () => {
          box.replaceWith(tradePanel(target, trade));
          leftContent.querySelector('button')?.focus();
        };
        box.replaceChildren(
          label,
          el('p', 'klaser__note', offer),
          confirm,
          cancel,
        );
        cancel.focus();
        confirm.onclick = async () => {
          if (busy || closed) return;
          busy = true;
          confirm.disabled = cancel.disabled = true;
          exchangeNotice = t.failed;
          try {
            const index = await trade.manager.saveLegendExchange(
              source.id,
              target.id,
              trade.save,
            );
            if (index !== null) {
              exchangeNotice = format(t.success, {
                from: source.name,
                to: target.name,
                cost,
              });
              playUiSound('confirm');
            }
          } catch {
            exchangeNotice = t.error;
          }
          state = { fragments: trade.manager.state.legendFragments ?? {} };
          busy = false;
          if (!closed) {
            renderPage();
            leftContent.querySelector('button')?.focus();
          }
        };
      };
      box.append(button);
    }
    return box;
  }

  function renderLeft(legend: LegendaryDefinition, have: number): void {
    const done = legend.available && have >= legend.fragments;
    const name = el('h2', 'klaser__name', legend.name);
    name.dataset.testid = 'klaser-name';
    const kind = el('p', 'klaser__kind', text.kinds[legend.kind]);
    const blurb = el('p', 'klaser__blurb', legend.blurb);
    const nodes: HTMLElement[] = [kind, name, blurb];
    if (!legend.available) {
      const soon = el('p', 'klaser__soon', text.soon);
      soon.dataset.testid = 'klaser-soon';
      nodes.push(soon, el('p', 'klaser__note', text.soonHint));
    } else {
      const counter = el(
        'p',
        'klaser__counter',
        format(text.counter, { n: have, total: legend.fragments }),
      );
      counter.dataset.testid = 'klaser-counter';
      const track = el('div', 'klaser__progress');
      track.setAttribute('role', 'progressbar');
      track.setAttribute(
        'aria-label',
        format(text.progressLabel, { name: legend.name }),
      );
      track.setAttribute('aria-valuemin', '0');
      track.setAttribute('aria-valuemax', String(legend.fragments));
      track.setAttribute('aria-valuenow', String(have));
      const fillBar = el('div', 'klaser__progress-fill');
      fillBar.style.setProperty('--p', String(have / legend.fragments));
      track.append(fillBar);
      nodes.push(
        counter,
        track,
        el(
          'p',
          'klaser__note',
          done
            ? text.unlockedLine
            : format(String(klaserText.missingLine), {
                n: legend.fragments - have,
              }),
        ),
      );
    }
    if (exchangeNotice) {
      const message = el('p', 'klaser__note', exchangeNotice);
      message.setAttribute('role', 'status');
      nodes.push(message);
    }
    if (options.exchange && legend.available && !done)
      nodes.push(tradePanel(legend, options.exchange));
    leftContent.replaceChildren(...nodes);
  }

  function renderDots(): void {
    dots.replaceChildren(
      ...legends.map((legend, index) => {
        const dot = el('span', 'klaser__dot');
        dot.dataset.active = String(index === page);
        dot.title = legend.name;
        return dot;
      }),
    );
    prev.disabled = page <= 0;
    next.disabled = page >= legends.length - 1;
    dots.setAttribute(
      'aria-label',
      format(text.pageOf, { n: page + 1, total: legends.length }),
    );
  }

  /** Strona legendy; `hideIndex` pozostawia ten fragment pusty (wleci za chwilę). */
  function renderPage(hideIndex?: number): void {
    const legend = legends[page];
    if (!legend) return;
    const owned = ownedOf(legend);
    if (hideIndex !== undefined) owned.delete(hideIndex);
    renderLeft(legend, owned.size);
    board = buildBoard(legend, owned, scope);
    boardHost.dataset.legend = legend.id;
    boardHost.dataset.available = String(legend.available);
    boardHost.replaceChildren(board.root);
    if (!legend.available) {
      const veil = el('div', 'klaser__veil', text.soon);
      boardHost.append(veil);
    }
    if (legend.available && owned.size >= legend.fragments) {
      board.complete();
      boardHost.append(stamp(false));
    }
    root.dataset.legend = legend.id;
    renderDots();
  }

  function stamp(withButton: boolean): HTMLElement {
    const wrap = el('div', 'klaser__stamp-wrap');
    const seal = el('div', 'klaser__stamp', text.stamp);
    seal.dataset.testid = 'klaser-stamp';
    wrap.append(seal);
    if (withButton) {
      const go = el('button', 'klaser__arsenal', text.toArsenal);
      go.type = 'button';
      go.dataset.testid = 'klaser-arsenal';
      go.addEventListener('click', () => close());
      wrap.append(go);
    }
    return wrap;
  }

  const changePage = (delta: number): void => {
    if (busy || closed) return;
    const target = page + delta;
    if (target < 0 || target >= legends.length) return;
    page = target;
    exchangeNotice = '';
    playUiSound('tab');
    boardHost.classList.remove('klaser__board--swap');
    void boardHost.offsetWidth;
    renderPage();
    if (!reduced) {
      boardHost.classList.add('klaser__board--swap');
      leftContent.classList.remove('klaser__left--swap');
      void leftContent.offsetWidth;
      leftContent.classList.add('klaser__left--swap');
    }
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      changePage(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      changePage(1);
    }
  };

  function close(): void {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    release?.();
    release = null;
    if (root.open) root.close();
    root.remove();
    options.onClose?.();
    settle();
  }

  prev.addEventListener('click', () => changePage(-1));
  next.addEventListener('click', () => changePage(1));
  closeButton.addEventListener('click', () => close());
  root.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  window.addEventListener('keydown', onKey, true);

  /** Nowy fragment wlatuje jako karta na swoje miejsce i się wpasowuje. */
  async function insertFragment(index: number): Promise<void> {
    const legend = legends[page];
    if (!legend || !board) return;
    const live = board;
    const piece = live.pieces[index]!;
    const total = legend.fragments;
    const have = ownedOf(legend).size;
    const finish = (): void => {
      live.setOwned(index, true);
      status.textContent = format(text.placed, { n: index + 1, have, total });
      renderLeft(legend, have);
      const fill = leftContent.querySelector<HTMLElement>(
        '.klaser__progress-fill',
      );
      if (fill) {
        fill.style.setProperty('--p', String(Math.max(0, have - 1) / total));
        void fill.offsetWidth;
        fill.style.setProperty('--p', String(have / total));
      }
      playUiSound('fragmentClick');
    };
    const complete = async (): Promise<void> => {
      if (have < total || !legend.available) return;
      live.complete();
      root.dataset.phase = 'completing';
      if (!reduced) {
        const sweep = el('div', 'klaser__sweep');
        boardHost.append(sweep);
        await sleep(800 * k);
        sweep.remove();
      }
      boardHost.append(stamp(true));
      playUiSound('purchase');
      status.textContent = format(text.completed, { name: legend.name });
      root.dataset.phase = 'complete';
      boardHost
        .querySelector<HTMLButtonElement>('.klaser__arsenal')
        ?.focus({ preventScroll: true });
    };
    if (reduced || typeof piece.animate !== 'function') {
      finish();
      piece.classList.add('klaser-piece--fade');
      await sleep(200);
      await complete();
      return;
    }
    const target = live.geometryOf(index);
    const card = buildCard(legend, index, target);
    root.append(card);
    const dx = window.innerWidth / 2 - (target.left + target.width / 2);
    const dy = window.innerHeight / 2 - (target.top + target.height / 2);
    const start = `translate(${dx}px, ${dy}px) scale(1.6) rotate(8deg)`;
    const mid = `translate(${dx * 0.4}px, ${dy * 0.4 - window.innerHeight * 0.1}px) scale(1.25) rotate(4deg)`;
    const hold = card.animate([{ transform: start }, { transform: start }], {
      duration: 300 * k,
      fill: 'both',
    });
    await hold.finished.catch(() => undefined);
    const flight = card.animate(
      [
        { transform: start, offset: 0 },
        { transform: mid, offset: 0.5 },
        { transform: 'translate(0, 0) scale(1) rotate(0deg)', offset: 1 },
      ],
      { duration: 700 * k, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' },
    );
    await flight.finished.catch(() => undefined);
    const settleClick = card.animate(
      [
        { transform: 'translate(0, 0) scale(1.06)' },
        { transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: 150 * k, fill: 'both' },
    );
    finish();
    piece.classList.add('klaser-piece--flash');
    for (const other of live.pieces)
      if (other !== piece) other.classList.add('klaser-piece--jitter');
    await settleClick.finished.catch(() => undefined);
    card.remove();
    await sleep(400 * k);
    piece.classList.remove('klaser-piece--flash');
    for (const other of live.pieces)
      other.classList.remove('klaser-piece--jitter');
    await complete();
  }

  function buildCard(
    legend: LegendaryDefinition,
    index: number,
    target: DOMRect,
  ): HTMLElement {
    const geometry = legendGeometry(legend.id);
    const { col, row } = pieceCell(index, geometry.cols);
    const d = piecePath(geometry, col, row);
    const card = el('div', 'klaser__card');
    card.dataset.testid = 'klaser-card';
    card.style.left = `${target.left}px`;
    card.style.top = `${target.top}px`;
    card.style.width = `${target.width}px`;
    card.style.height = `${target.height}px`;
    const sourceBox = board!.pieces[index]!.querySelector('path')!.getBBox();
    const art = svg('svg', {
      viewBox: `${sourceBox.x} ${sourceBox.y} ${sourceBox.width} ${sourceBox.height}`,
      class: 'klaser__card-art',
    });
    const clipId = `${scope}-card-${index}`;
    const clip = svg('clipPath', { id: clipId });
    clip.append(svg('path', { d }));
    const group = svg('g', { 'clip-path': `url(#${clipId})` });
    group.append(
      svg('image', {
        href: `/${legend.splash}`,
        x: 0,
        y: 0,
        width: BOARD_WIDTH,
        height: BOARD_HEIGHT,
        preserveAspectRatio: 'xMidYMid slice',
      }),
    );
    art.append(
      clip,
      svg('path', { d, class: 'klaser-piece__fill' }),
      group,
      svg('path', { d, class: 'klaser__card-outline' }),
    );
    card.append(art);
    return card;
  }

  async function run(): Promise<void> {
    const source = options.state;
    state = typeof source === 'function' ? await source() : source;
    const focusId = options.focus?.legendId;
    const found = focusId ? legends.findIndex((l) => l.id === focusId) : -1;
    page =
      found >= 0
        ? found
        : Math.max(
            0,
            legends.findIndex((l) => l.available && ownedOf(l).size > 0),
          );
    const newIndex = options.focus?.newIndex;
    const incoming =
      found >= 0 &&
      newIndex !== undefined &&
      ownedOf(legends[found]!).has(newIndex)
        ? newIndex
        : undefined;
    renderPage(incoming);
    if (closed) return;
    const hold = reduced ? 0 : (options.closedHoldMs ?? 450) * k;
    await sleep(hold);
    if (closed) return;
    root.dataset.phase = 'opening';
    playUiSound('bookOpen');
    if (!reduced) window.setTimeout(() => playUiSound('pageFlip'), 700 * k);
    await sleep(reduced ? 200 : 1400 * k);
    if (closed) return;
    root.dataset.phase = 'open';
    busy = false;
    if (incoming !== undefined) {
      busy = true;
      root.dataset.phase = 'inserting';
      await insertFragment(incoming);
      if (closed) return;
      busy = false;
      if (root.dataset.phase !== 'complete') root.dataset.phase = 'open';
    }
    settle();
  }

  (options.parent ?? document.body).append(root);
  document.exitPointerLock?.();
  if (typeof root.showModal === 'function') root.showModal();
  else root.setAttribute('open', '');
  release = uiLayers.push(root, close);
  closeButton.focus({ preventScroll: true });
  void run().catch((error: unknown) => {
    console.warn('Nie można otworzyć Klasera.', error);
    close();
  });
  return {
    root,
    close,
    settled: () => settledPromise,
  };
}

/** Okładka: romb z wpisanym okręgiem, napis „KLASER”, bursztynowa ramka, grzbiet z przetłoczeniami. */
function coverArt(): HTMLElement {
  const art = el('div', 'klaser__cover-art');
  const emblem = svg('svg', {
    viewBox: '0 0 100 100',
    class: 'klaser__emblem',
  });
  emblem.append(
    svg('path', {
      d: 'M50 6 L94 50 L50 94 L6 50 Z',
      class: 'klaser__emblem-line',
    }),
    svg('circle', { cx: 50, cy: 50, r: 27, class: 'klaser__emblem-line' }),
  );
  const spine = el('div', 'klaser__spine');
  for (let i = 0; i < 3; i += 1) spine.append(el('i', 'klaser__spine-ridge'));
  art.append(
    spine,
    el('span', 'klaser__frame'),
    emblem,
    el('span', 'klaser__title', text.title),
  );
  return art;
}
