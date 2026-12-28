import inputText from '../data/ui/input.pl.json';
import type { Action, Input } from '../core/input';
import { tuning } from '../core/tuning';
import './touchControls.css';

type TouchTuning = Pick<
  (typeof tuning)['touch'],
  | 'stickRadiusPx'
  | 'stickDeadzone'
  | 'sprintAt'
  | 'stickFollowAt'
  | 'aimTapS'
  | 'contextS'
>;
type TouchInput = Pick<
  Input,
  'touchPress' | 'touchRelease' | 'setTouchMove' | 'addTouchLook'
>;

type ButtonId =
  | 'attack'
  | 'block'
  | 'jump'
  | 'dash'
  | 'crouch'
  | 'swap'
  | 'bladeThrow'
  | 'use'
  | 'coolWeapon'
  | 'pause'
  | 'map'
  | 'inventory'
  | 'squadCommand';

const actions: Record<Exclude<ButtonId, 'pause'>, Action> = {
  attack: 'attack',
  block: 'block',
  jump: 'jump',
  dash: 'dash',
  crouch: 'crouch',
  swap: 'swap',
  bladeThrow: 'bladeThrow',
  use: 'power2',
  coolWeapon: 'coolWeapon',
  map: 'map',
  inventory: 'inventory',
  squadCommand: 'squadCommand',
};

/** Ikony 24×24 rysowane kreską; `gun` zastępuje obrazek, gdy w ręce jest broń palna. */
const icons: Record<ButtonId, { path: string; gun?: string }> = {
  attack: {
    path: 'M4 20l3-3M6 15l3 3M8 16L19 5l1-1-1 5-9 9M14 21c4-1 7-4 7-8',
    gun: 'M12 3v5M12 16v5M3 12h5M16 12h5M12 11.5v1M6 12a6 6 0 0 1 12 0 6 6 0 0 1-12 0',
  },
  block: {
    path: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
    gun: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 10v4M10 12h4',
  },
  jump: { path: 'M5 13l7-7 7 7M5 20l7-7 7 7' },
  dash: { path: 'M5 5l7 7-7 7M12 5l7 7-7 7' },
  crouch: { path: 'M5 5l7 7 7-7M4 19h16' },
  swap: { path: 'M4 8h14l-4-4M20 16H6l4 4' },
  bladeThrow: { path: 'M4 20L17 7M13 5l7-1-1 7M4 12h4M8 20v-4' },
  use: {
    path: 'M8 12V5a1.6 1.6 0 0 1 3.2 0v5-1a1.6 1.6 0 0 1 3.2 0v2a1.6 1.6 0 0 1 3.2 0v4c0 4-2 6-5.500 6-3 0-4.500-1.500-6-4l-2-3.500a1.500 1.500 0 0 1 2.500-1.500z',
  },
  coolWeapon: {
    path: 'M12 3v18M4 7.500l16 9M20 7.500l-16 9M9 4.500l3 2 3-2M9 19.500l3-2 3 2',
  },
  pause: { path: 'M9 5v14M15 5v14' },
  map: { path: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14' },
  inventory: { path: 'M5 9h14v11H5zM9 9V6a3 3 0 0 1 6 0v3M5 14h14' },
  squadCommand: { path: 'M6 21V4M6 5h12l-3 4 3 4H6' },
};

const primary: readonly ButtonId[] = [
  'attack',
  'block',
  'jump',
  'dash',
  'crouch',
  'swap',
  'bladeThrow',
];
const utility: readonly ButtonId[] = [
  'inventory',
  'map',
  'squadCommand',
  'pause',
];
const contextual: readonly ButtonId[] = ['use', 'coolWeapon'];

interface Pointer {
  kind: 'move' | 'look' | 'button';
  x: number;
  y: number;
  source?: string;
  button?: HTMLElement;
  startedMs: number;
}

const shown = (node: Element): boolean => node.getClientRects().length > 0;

/** Gałka: wychylenie 0–1 z martwą strefą oraz sprint po przeciągnięciu kciuka dalej, do przodu. */
export function stickVector(
  dx: number,
  dy: number,
  t: Pick<TouchTuning, 'stickRadiusPx' | 'stickDeadzone' | 'sprintAt'>,
): { x: number; y: number; sprint: boolean } {
  const distance = Math.hypot(dx, dy) / t.stickRadiusPx;
  if (distance <= t.stickDeadzone) return { x: 0, y: 0, sprint: false };
  const size =
    (Math.min(1, distance) - t.stickDeadzone) / (1 - t.stickDeadzone);
  const length = distance * t.stickRadiusPx;
  const y = dy / length;
  return {
    x: (dx / length) * size,
    y: y * size,
    sprint: distance >= t.sprintAt && y < -0.5,
  };
}

/**
 * Sterowanie na ekranie telefonu. Lewa część ekranu to gałka ruchu, reszta obraca kamerę, a przyciski
 * wysyłają te same akcje co klawiatura. Sloty broni i mocy w HUD-zie są przyciskami same w sobie
 * (`data-touch-action`), więc stan i odnowienie widać dokładnie pod palcem.
 */
export class TouchControls {
  readonly root = document.createElement('div');
  private readonly stick = document.createElement('div');
  private readonly knob = document.createElement('div');
  private readonly buttons = new Map<ButtonId, HTMLButtonElement>();
  private readonly pointers = new Map<number, Pointer>();
  private readonly listeners = new AbortController();
  private active = false;
  private gun = false;
  private aimLatched = false;
  private contextIn = 0;

  constructor(
    private readonly input: TouchInput,
    private readonly onPause: () => void,
    parent: Element = document.querySelector('#app') ?? document.body,
    private readonly t: TouchTuning = tuning.touch,
  ) {
    this.root.className = 'touch-controls';
    this.root.hidden = true;
    this.stick.className = 'touch-stick';
    this.knob.className = 'touch-stick__knob';
    this.stick.append(this.knob);
    this.root.append(this.stick);
    for (const id of [...primary, ...contextual])
      this.root.append(this.createButton(id));
    const bar = document.createElement('div');
    bar.className = 'touch-bar';
    bar.append(...utility.map((id) => this.createButton(id)));
    this.root.append(bar);
    parent.append(this.root);
    const win = window;
    const options = { signal: this.listeners.signal, capture: true };
    win.addEventListener('pointerdown', (event) => this.down(event), options);
    win.addEventListener('pointermove', (event) => this.move(event), options);
    win.addEventListener(
      'pointerup',
      (event) => this.up(event.pointerId, event.timeStamp),
      options,
    );
    win.addEventListener(
      'pointercancel',
      (event) => this.up(event.pointerId, Infinity),
      options,
    );
    // Bez tego przeglądarka dosłałaby po dotknięciu kliknięcie i zaznaczała tekst.
    win.addEventListener(
      'touchstart',
      (event) => {
        if (this.owns(event.target) && event.cancelable) event.preventDefault();
      },
      { ...options, passive: false },
    );
    this.root.addEventListener(
      'contextmenu',
      (event) => event.preventDefault(),
      { signal: this.listeners.signal },
    );
  }

  /** Wołać raz na klatkę; niewidoczne sterowanie puszcza wszystkie palce. */
  update(visible: boolean, dt: number): void {
    if (visible !== this.active) {
      this.active = visible;
      this.root.hidden = !visible;
      document.documentElement.toggleAttribute('data-touch-controls', visible);
      if (!visible) this.releaseAll();
      this.contextIn = 0;
    }
    if (!visible) return;
    this.contextIn -= dt;
    if (this.contextIn > 0) return;
    this.contextIn = this.t.contextS;
    this.refreshContext();
  }

  dispose(): void {
    this.releaseAll();
    this.listeners.abort();
    this.root.remove();
    document.documentElement.removeAttribute('data-touch-controls');
  }

  private createButton(id: ButtonId): HTMLButtonElement {
    const node = document.createElement('button');
    node.type = 'button';
    node.tabIndex = -1;
    node.className = `touch-button touch-button--${id}`;
    node.dataset.touchButton = id;
    const label = document.createElement('span');
    label.className = 'touch-button__label';
    node.append(this.icon(icons[id].path), label);
    this.buttons.set(id, node);
    this.setLabel(id, inputText.touch.buttons[id]);
    return node;
  }

  private icon(path: string): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('d', path);
    svg.append(line);
    return svg;
  }

  private setLabel(id: ButtonId, text: string): void {
    const node = this.buttons.get(id)!;
    node.setAttribute('aria-label', text);
    node.querySelector('.touch-button__label')!.textContent = text;
  }

  /** Przyciski zależą od tego, co HUD i podpowiedzi pokazują graczowi w tej chwili. */
  private refreshContext(): void {
    const combat = document.querySelector('.hud') !== null;
    this.root.toggleAttribute('data-peaceful', !combat);
    const gun =
      combat &&
      document.querySelector(
        '.hud__weapon:not([hidden]):not(.hud__weapon--inactive)',
      ) !== null;
    if (gun !== this.gun) {
      this.gun = gun;
      if (this.aimLatched) this.unlatchAim();
      for (const id of ['attack', 'block'] as const) {
        const { path, gun: gunPath } = icons[id];
        this.buttons
          .get(id)!
          .querySelector('path')!
          .setAttribute('d', gun && gunPath ? gunPath : path);
      }
      this.setLabel('attack', inputText.touch.buttons[gun ? 'fire' : 'attack']);
      this.setLabel('block', inputText.touch.buttons[gun ? 'aim' : 'block']);
      this.root.toggleAttribute('data-gun', gun);
    }
    const hinted = (action: Action): boolean =>
      [...document.querySelectorAll(`kbd[data-input-action="${action}"]`)].some(
        (node) => !node.closest('.hud__power') && shown(node),
      );
    this.show('use', hinted('power2'));
    this.show('coolWeapon', hinted('coolWeapon'));
    this.show(
      'squadCommand',
      [...document.querySelectorAll('.squad-hud__order')].some(shown),
    );
    this.show('map', !combat || hinted('map'));
    this.show(
      'inventory',
      document.documentElement.dataset.runInventory !== undefined,
    );
  }

  private show(id: ButtonId, visible: boolean): void {
    const node = this.buttons.get(id)!;
    if (node.hidden === !visible) return;
    node.hidden = !visible;
    if (visible) return;
    for (const [pointerId, pointer] of this.pointers)
      if (pointer.button === node) this.up(pointerId, Infinity);
  }

  private owns(target: EventTarget | null): boolean {
    return (
      this.active &&
      target instanceof Element &&
      (this.root.contains(target) ||
        target.closest('[data-touch-action]') !== null ||
        target instanceof HTMLCanvasElement)
    );
  }

  private down(event: PointerEvent): void {
    if (!this.owns(event.target) || event.button > 0) return;
    const target = event.target as Element;
    event.preventDefault();
    const base = {
      x: event.clientX,
      y: event.clientY,
      startedMs: event.timeStamp,
    };
    const button = target.closest<HTMLElement>(
      '[data-touch-button], [data-touch-action]',
    );
    if (button) {
      const id = button.dataset.touchButton as ButtonId | undefined;
      if (id === 'pause') {
        this.onPause();
        return;
      }
      const action = id
        ? actions[id]
        : (button.dataset.touchAction as Action | undefined);
      if (!action) return;
      const source = id ?? `slot-${action}`;
      button.classList.add('is-down');
      this.pointers.set(event.pointerId, {
        ...base,
        kind: 'button',
        source,
        button,
      });
      if (source === 'block' && this.aimLatched) return;
      this.input.touchPress(action, source);
      return;
    }
    const left = event.clientX < window.innerWidth * 0.42;
    const moving = [...this.pointers.values()].some((p) => p.kind === 'move');
    if (left && !moving) {
      this.pointers.set(event.pointerId, { ...base, kind: 'move' });
      this.placeStick(event.clientX, event.clientY);
      return;
    }
    this.pointers.set(event.pointerId, { ...base, kind: 'look' });
  }

  private move(event: PointerEvent): void {
    const pointer = this.pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (pointer.kind !== 'move') {
      // Palec na przycisku ataku też obraca kamerę, więc można strzelać i celować jednym kciukiem.
      this.input.addTouchLook(dx, dy);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      return;
    }
    const { x, y, sprint } = stickVector(dx, dy, this.t);
    this.input.setTouchMove(x, y);
    if (sprint) this.input.touchPress('sprint');
    else this.input.touchRelease('sprint');
    this.stick.toggleAttribute('data-sprint', sprint);
    const distance = Math.hypot(dx, dy);
    const reach = this.t.stickRadiusPx * this.t.stickFollowAt;
    if (distance > reach) {
      pointer.x += dx * (1 - reach / distance);
      pointer.y += dy * (1 - reach / distance);
      this.placeStick(pointer.x, pointer.y);
    }
    const clamp = Math.min(1, this.t.stickRadiusPx / Math.max(1, distance));
    this.knob.style.transform = `translate(${dx * clamp}px, ${dy * clamp}px)`;
  }

  private up(pointerId: number, timeMs: number): void {
    const pointer = this.pointers.get(pointerId);
    if (!pointer) return;
    this.pointers.delete(pointerId);
    if (pointer.kind === 'move') {
      this.input.setTouchMove(0, 0);
      this.input.touchRelease('sprint');
      this.restStick();
      return;
    }
    if (pointer.kind !== 'button' || !pointer.source) return;
    pointer.button?.classList.remove('is-down');
    if (pointer.source === 'block' && this.gun) {
      const tap = timeMs - pointer.startedMs < this.t.aimTapS * 1000;
      if (tap && !this.aimLatched) {
        this.aimLatched = true;
        pointer.button?.classList.add('is-latched');
        return;
      }
      this.unlatchAim();
      return;
    }
    this.input.touchRelease(pointer.source);
  }

  private unlatchAim(): void {
    this.aimLatched = false;
    this.buttons.get('block')!.classList.remove('is-latched');
    this.input.touchRelease('block');
  }

  private releaseAll(): void {
    for (const pointerId of [...this.pointers.keys()])
      this.up(pointerId, Infinity);
    this.unlatchAim();
    this.restStick();
  }

  private placeStick(x: number, y: number): void {
    this.stick.toggleAttribute('data-active', true);
    this.stick.style.left = `${x}px`;
    this.stick.style.top = `${y}px`;
  }

  private restStick(): void {
    this.stick.removeAttribute('data-active');
    this.stick.removeAttribute('data-sprint');
    this.stick.style.left = this.stick.style.top = '';
    this.knob.style.transform = '';
  }
}
