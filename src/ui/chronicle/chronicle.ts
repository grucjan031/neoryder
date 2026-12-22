import { playUiSound } from '../../audio/uiSounds';
import { format } from '../../core/i18n';
import type { ChronicleEntry } from '../../world/hubChronicle';
import { hubChronicle } from '../../world/hubChronicle';
import { el } from '../components/dom';
import { uiLayers } from '../layers';
import { SKETCH_PATHS } from './sketches';
import './chronicle.css';

const SVG = 'http://www.w3.org/2000/svg';
/** Czas przewracania kartki (ms); zgodny z `chronicle-turn` w CSS. */
const TURN_MS = 420;

export interface ChronicleHandle {
  readonly root: HTMLDialogElement;
  close(): void;
}

function sketch(entry: ChronicleEntry): SVGSVGElement {
  const root = document.createElementNS(SVG, 'svg');
  root.setAttribute('viewBox', '0 0 120 80');
  root.setAttribute('class', 'chronicle__sketch');
  root.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', SKETCH_PATHS[entry.sketch]);
  root.append(path);
  return root;
}

function page(
  entry: ChronicleEntry | undefined,
  number: number,
  side: 'left' | 'right',
): HTMLElement {
  const root = el('article', `chronicle__page chronicle__page--${side}`);
  if (!entry) {
    root.classList.add('is-blank');
    root.setAttribute('aria-label', hubChronicle.ui.blank);
    return root;
  }
  root.dataset.entry = entry.id;
  root.dataset.hand = entry.hand;
  const body = el('div', 'chronicle__body');
  if (entry.title)
    body.append(el('h2', 'chronicle__title chronicle__hand', entry.title));
  body.append(
    el('p', 'chronicle__text chronicle__hand', entry.text),
    el('p', 'chronicle__signature chronicle__hand', entry.signature),
  );
  const margin = el('div', 'chronicle__margin');
  for (const note of entry.notes ?? []) {
    const line = el('p', 'chronicle__note chronicle__hand', note.text);
    line.dataset.hand = note.hand;
    margin.append(line);
  }
  root.append(
    body,
    margin,
    sketch(entry),
    el('span', 'chronicle__number', String(number)),
  );
  return root;
}

/**
 * Kronika stacji: otwarty zeszyt w kratkę, dwie kartki naraz, otwiera się na ostatnim wpisie.
 * Okno `dialog` jak Klaser (Esc, pad przez wspólną nawigację); strzałki i A/D przewracają kartki.
 */
export function openChronicle(options: {
  pages: readonly ChronicleEntry[];
  parent?: HTMLElement;
  onClose?: () => void;
}): ChronicleHandle {
  const { ui } = hubChronicle;
  const { pages } = options;
  const lastSpread = Math.max(0, Math.ceil(pages.length / 2) - 1);
  let spread = lastSpread;
  let closed = false;
  let turnedAt = -Infinity;
  let release: (() => void) | null = null;

  const root = el('dialog', 'chronicle');
  root.dataset.testid = 'chronicle';
  root.setAttribute('aria-label', ui.title);
  root.setAttribute('aria-modal', 'true');
  const stage = el('div', 'chronicle__stage');
  const book = el('div', 'chronicle__book');
  stage.append(book);
  const button = (
    className: string,
    label: string,
    text: string,
  ): HTMLButtonElement => {
    const node = el('button', `chronicle__button ${className}`, text);
    node.type = 'button';
    node.setAttribute('aria-label', label);
    return node;
  };
  const prev = button('chronicle__button--prev', ui.prev, '‹');
  prev.dataset.testid = 'chronicle-prev';
  const next = button('chronicle__button--next', ui.next, '›');
  next.dataset.testid = 'chronicle-next';
  const closeButton = button('chronicle__button--close', ui.close, ui.close);
  closeButton.dataset.testid = 'chronicle-close';
  closeButton.dataset.padBack = '';
  const counter = el('span', 'chronicle__counter');
  counter.setAttribute('role', 'status');
  const bar = el('div', 'chronicle__bar');
  bar.append(prev, counter, next, closeButton);
  root.append(stage, bar, el('p', 'chronicle__keys', ui.keys));

  const render = (turn: -1 | 0 | 1): void => {
    const first = spread * 2;
    book.replaceChildren(
      page(pages[first], first + 1, 'left'),
      page(pages[first + 1], first + 2, 'right'),
    );
    if (turn !== 0) {
      const leaf = el('div', 'chronicle__leaf');
      leaf.dataset.turn = turn > 0 ? 'next' : 'prev';
      leaf.addEventListener('animationend', () => leaf.remove());
      book.append(leaf);
    }
    root.dataset.spread = String(spread);
    prev.disabled = spread === 0;
    next.disabled = spread === lastSpread;
    counter.textContent = format(ui.pageOf, {
      a: first + 1,
      b: Math.min(first + 2, pages.length),
      total: pages.length,
    });
  };

  const turn = (delta: -1 | 1): void => {
    const target = spread + delta;
    const now = performance.now();
    if (
      closed ||
      target < 0 ||
      target > lastSpread ||
      now - turnedAt < TURN_MS * 0.6
    )
      return;
    turnedAt = now;
    spread = target;
    playUiSound('pageFlip');
    render(delta);
  };

  const close = (): void => {
    if (closed) return;
    closed = true;
    window.removeEventListener('keydown', onKey, true);
    release?.();
    release = null;
    if (root.open) root.close();
    root.remove();
    options.onClose?.();
  };

  function onKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const back = event.key === 'ArrowLeft' || event.code === 'KeyA';
    const forward = event.key === 'ArrowRight' || event.code === 'KeyD';
    if (event.key === 'Escape') close();
    else if (back) turn(-1);
    else if (forward) turn(1);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  prev.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  closeButton.addEventListener('click', close);
  root.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  window.addEventListener('keydown', onKey, true);

  render(0);
  (options.parent ?? document.body).append(root);
  document.exitPointerLock?.();
  if (typeof root.showModal === 'function') root.showModal();
  else root.setAttribute('open', '');
  release = uiLayers.push(root, close);
  closeButton.focus({ preventScroll: true });
  playUiSound('bookOpen');
  return { root, close };
}
