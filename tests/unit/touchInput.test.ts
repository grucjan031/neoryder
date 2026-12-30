// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { defaultGamepadSettings, Input } from '../../src/core/input';
import {
  detectTouchMode,
  type TouchMode,
} from '../../src/core/input/touchDevice';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import { touchPixelRatio } from '../../src/render/quality';
import { continuePrompt } from '../../src/ui/endPrompt';
import { loadSettings } from '../../src/core/save';
import { bindInputGlyphs, inputGlyphLabel } from '../../src/ui/inputGlyphs';
import { stickVector, TouchControls } from '../../src/ui/touchControls';

describe('wykrywanie telefonu', () => {
  const phone = { search: '', maxTouchPoints: 5, coarsePointer: true };
  it.each<[string, Parameters<typeof detectTouchMode>[0], TouchMode]>([
    ['telefon', phone, 'auto'],
    ['laptop z ekranem dotykowym', { ...phone, coarsePointer: false }, 'off'],
    ['komputer', { ...phone, maxTouchPoints: 0, coarsePointer: false }, 'off'],
    ['?touch=0 na telefonie', { ...phone, search: '?touch=0' }, 'off'],
    ['?touch=1', { ...phone, search: '?touch=1', maxTouchPoints: 0 }, 'forced'],
    ['wybór zapamiętany w karcie', { ...phone, stored: '0' }, 'off'],
  ])('%s', (_name, env, expected) => {
    expect(detectTouchMode(env)).toBe(expected);
  });
});

describe('gałka ekranowa', () => {
  const t = { stickRadiusPx: 50, stickDeadzone: 0.1, sprintAt: 1.3 };
  it('ma martwą strefę i pełne wychylenie na promieniu', () => {
    expect(stickVector(3, 0, t)).toEqual({ x: 0, y: 0, sprint: false });
    expect(stickVector(50, 0, t).x).toBeCloseTo(1);
  });
  it('sprintuje tylko do przodu, po przeciągnięciu poza promień', () => {
    expect(stickVector(0, -50, t).sprint).toBe(false);
    expect(stickVector(0, -70, t).sprint).toBe(true);
    expect(stickVector(0, 70, t).sprint).toBe(false);
  });
});

it('bufor obrazu na telefonie mieści się w budżecie i nie przekracza ekranu', () => {
  const screen = { width: 844, height: 390, devicePixelRatio: 3 };
  const ratio = touchPixelRatio('low', screen);
  expect(ratio ** 2 * 844 * 390).toBeCloseTo(tuning.touch.maxPixels.low);
  expect(touchPixelRatio('high', { ...screen, devicePixelRatio: 1 })).toBe(1);
});

it('podpowiedzi mówią o przyciskach na ekranie', () => {
  const touch = { device: 'touch', layout: 'generic' } as const;
  expect(inputGlyphLabel('power2', touch)).toBe('Użyj');
  expect(inputGlyphLabel('moveForward', touch)).toBe('Lewa gałka');
  expect(inputGlyphLabel('advance', touch)).toBe('Dotknij');
});

describe('sterowanie dotykowe', () => {
  let canvas: HTMLCanvasElement;
  let input: Input;
  let bus: EventBus;
  let controls: TouchControls;
  const pause = vi.fn();

  const fire = (
    type: string,
    target: EventTarget,
    id: number,
    x: number,
    y: number,
    timeStamp = 0,
  ): void => {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: y,
    });
    Object.defineProperties(event, {
      pointerId: { value: id },
      pointerType: { value: 'touch' },
      timeStamp: { value: timeStamp },
    });
    target.dispatchEvent(event);
  };
  const button = (id: string): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-touch-button="${id}"]`)!;

  beforeEach(() => {
    canvas = document.createElement('canvas');
    canvas.requestPointerLock = vi.fn();
    document.body.append(canvas);
    bus = new EventBus();
    input = new Input(canvas, undefined, {
      bus,
      settings: defaultGamepadSettings,
      touch: {
        mode: 'auto',
        settings: () => ({ sensitivity: 1, invertY: false }),
      },
    });
    controls = new TouchControls(input, pause, document.body);
    controls.update(true, 1);
  });
  afterEach(() => {
    controls.dispose();
    input.dispose();
    document.body.replaceChildren();
    pause.mockClear();
  });

  it('Dalej reaguje na bind, pad i pojedyncze dotknięcie', () => {
    const off = bindInputGlyphs(bus);
    const settings = loadSettings();
    const previous = settings.bindings;
    try {
      settings.bindings = { power2: 'KeyP' };
      const prompt = continuePrompt();
      expect(prompt.textContent).toBe('[P] Dalej');
      bus.emit('input:deviceChanged', {
        device: 'gamepad',
        layout: 'playstation',
      });
      expect(prompt.textContent).toBe('[L1] Dalej');
      bus.emit('input:deviceChanged', { device: 'touch', layout: 'generic' });
      expect(prompt.textContent).toBe('[Użyj] Dalej');
      const target = prompt.querySelector('kbd')!;
      fire('pointerdown', target, 1, 400, 240);
      expect(input.snapshot().pressed).toEqual(new Set(['power2']));
      expect(input.snapshot().pressed.size).toBe(0);
      fire('pointerup', target, 1, 400, 240);
      expect(input.snapshot().released.has('power2')).toBe(true);
    } finally {
      settings.bindings = previous;
      bus.emit('input:deviceChanged', {
        device: 'keyboardMouse',
        layout: 'generic',
      });
      off();
    }
  });

  it('startuje jako dotyk i nie prosi o przechwycenie myszy', () => {
    expect(input.activeDevice.device).toBe('touch');
    input.requestPointerLock();
    expect(canvas.requestPointerLock).not.toHaveBeenCalled();
  });

  it('łączy ruch, obrót kamery i atak trzema palcami', () => {
    const r = tuning.touch.stickRadiusPx;
    fire('pointerdown', canvas, 1, 100, 300);
    fire('pointermove', canvas, 1, 100, 300 - r);
    fire('pointerdown', canvas, 2, 700, 200);
    fire('pointermove', canvas, 2, 710, 200);
    fire('pointerdown', button('attack'), 3, 750, 300);
    const shot = input.snapshot();
    expect(shot.gamepad?.move.y).toBeCloseTo(-1);
    expect(shot.gamepad!.look.x * SIM_DT).toBeCloseTo(
      10 * tuning.touch.lookRadPerPx,
    );
    expect(shot.pressed.has('attack')).toBe(true);
    // Obrót zużywa się w jednym kroku, ruch i trzymanie zostają.
    const next = input.snapshot();
    expect(next.gamepad?.look.x).toBe(0);
    expect(next.held.has('attack')).toBe(true);
    fire('pointerup', canvas, 1, 100, 250);
    fire('pointerup', button('attack'), 3, 750, 300);
    const end = input.snapshot();
    expect(end.gamepad?.move).toEqual({ x: 0, y: 0 });
    expect(end.released.has('attack')).toBe(true);
  });

  it('ukrycie sterowania puszcza wszystkie palce', () => {
    fire('pointerdown', canvas, 1, 100, 300);
    fire('pointermove', canvas, 1, 100, 200);
    fire('pointerdown', button('attack'), 2, 750, 300);
    expect(input.snapshot().held).toEqual(new Set(['sprint', 'attack']));
    controls.update(false, 0);
    const shot = input.snapshot();
    expect(shot.held.size).toBe(0);
    expect(shot.gamepad?.move).toEqual({ x: 0, y: 0 });
  });

  it('krótkie „Celuj” z bronią palną zatrzaskuje celowanie do następnego dotknięcia', () => {
    const hud = document.createElement('div');
    hud.className = 'hud';
    hud.innerHTML = '<div class="hud__weapon"></div>';
    document.body.append(hud);
    controls.update(true, 1);
    fire('pointerdown', button('block'), 1, 800, 300, 0);
    fire('pointerup', button('block'), 1, 800, 300, 100);
    expect(input.snapshot().held.has('block')).toBe(true);
    fire('pointerdown', button('block'), 1, 800, 300, 1000);
    fire('pointerup', button('block'), 1, 800, 300, 1100);
    expect(input.snapshot().held.has('block')).toBe(false);
  });

  it('slot mocy w HUD-zie jest przyciskiem, a pauza woła aplikację', () => {
    const slot = document.createElement('div');
    slot.dataset.touchAction = 'power';
    document.body.append(slot);
    fire('pointerdown', slot, 1, 800, 200);
    expect(input.snapshot().pressed.has('power')).toBe(true);
    fire('pointerdown', button('pause'), 2, 820, 20);
    expect(pause).toHaveBeenCalledOnce();
  });

  it('pomija mysz udawaną po dotknięciu, prawdziwa przełącza urządzenie', () => {
    fire('pointerup', canvas, 1, 700, 200, 5000);
    const mouse = (timeStamp: number): void => {
      const event = new MouseEvent('mousedown', { bubbles: true });
      Object.defineProperty(event, 'timeStamp', { value: timeStamp });
      canvas.dispatchEvent(event);
    };
    mouse(5100);
    expect(input.activeDevice.device).toBe('touch');
    expect(input.snapshot().pressed.size).toBe(0);
    mouse(5000 + tuning.touch.emulatedMouseMs + 1);
    expect(input.activeDevice.device).toBe('keyboardMouse');
    expect(input.snapshot().gamepad).toBeUndefined();
  });
});
