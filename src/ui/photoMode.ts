import type { Object3D, PerspectiveCamera } from 'three';
import { playUiSound } from '../audio/uiSounds';
import type { PadFrame } from '../core/input/gamepad';
import {
  createPhotoCamera,
  defaultPhotoSettings,
  parsePhotoSettings,
  photoFileName,
  photoFilters,
  photoFilterString,
  photoFrameRect,
  photoPreset,
  stepPhotoCamera,
  type PhotoCamera,
  type PhotoCameraInput,
  type PhotoHost,
  type PhotoRect,
  type PhotoSettings,
} from '../core/photo';
import { loadSettings } from '../core/save';
import type { Tuning } from '../core/tuning';
import text from '../data/ui/photoMode.pl.json';
import type { CameraPose } from '../scenes';
import { uiButton } from './components/button';
import {
  createSlider,
  createStepper,
  createToggle,
} from './components/controls';
import { el } from './components/dom';
import { setInputHint } from './inputGlyphs';
import { navigationCandidates, PAD_MENU_INPUT } from './padNavigation';
import './photoMode.css';

export const PHOTO_SETTINGS_KEY = 'neoryder:photo';
export const PHOTO_ACTIVE_CLASS = 'photo-active';
/** Znaczniki w świecie 3D, które są częścią interfejsu, nie scenografii. */
const WORLD_MARKERS = new Set([
  'enemyOverheadBar',
  'executeMarker',
  'hub-station-markers',
  'allyMarker',
  'allyHpBar',
  'allyDownedRing',
  'squadMoveMarker',
  'squadFocusMarker',
  'perceptionMarker',
  'zoneMarker',
]);
/** Znaczniki rozmówców w kryjówce noszą id postaci po dwukropku. */
const WORLD_MARKER_PREFIX = 'npcMarker:';
const MOVE_KEYS = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyZ',
  'KeyC',
  'ShiftLeft',
  'ShiftRight',
];
/** Klawisze, które przy ukrytym panelu tylko go przywracają. */
const PANEL_KEYS = [
  'Enter',
  'NumpadEnter',
  'Escape',
  'KeyH',
  'Tab',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
];

type SliderKey = 'brightness' | 'contrast' | 'saturation' | 'vignette';

/** Tint, linie kineskopu, winieta i podpis: ten sam rysunek w podglądzie i w pliku. */
export function drawPhotoOverlay(
  ctx: CanvasRenderingContext2D,
  rect: PhotoRect,
  settings: PhotoSettings,
): void {
  const preset = photoPreset(settings.filter);
  const { x, y, width, height } = rect;
  if (preset.tint) {
    ctx.globalAlpha = preset.tint.alpha;
    ctx.fillStyle = preset.tint.color;
    ctx.fillRect(x, y, width, height);
    ctx.globalAlpha = 1;
  }
  if (preset.scanlines > 0) {
    const period = Math.max(3, Math.round(height / 270));
    ctx.fillStyle = `rgba(0,0,0,${preset.scanlines})`;
    for (let line = y; line < y + height; line += period)
      ctx.fillRect(x, line, width, Math.ceil(period / 2));
  }
  const vignette = Math.min(1, settings.vignette / 100 + preset.vignette);
  if (vignette > 0) {
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2);
    ctx.scale(width / 2, height / 2);
    const gradient = ctx.createRadialGradient(0, 0, 0.45, 0, 0, Math.SQRT2);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, `rgba(0,0,0,${vignette})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  if (settings.signature) {
    const size = Math.round(Math.min(width, height) / 30);
    ctx.save();
    ctx.font = `700 ${size}px "Chakra Petch", sans-serif`;
    ctx.letterSpacing = `${Math.round(size * 0.3)}px`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = size / 2;
    ctx.fillStyle = 'rgba(255,241,214,0.92)';
    ctx.fillText(text.signatureMark, x + width - size, y + height - size);
    ctx.restore();
  }
}

export interface PhotoModeOptions {
  canvas: HTMLCanvasElement;
  tuning: Pick<Tuning, 'photo' | 'gamepad'>;
  sceneId: () => string;
  /** Wyjście z trybu (przywraca menu pauzy). */
  onClose(): void;
}

export class PhotoMode {
  private readonly root = el('dialog', 'photo-mode ui-scope');
  private readonly overlay = el('canvas', 'photo-mode__overlay');
  private readonly panel = el('div', 'photo-mode__panel ui-panel');
  private readonly flash = el('div', 'photo-mode__flash');
  private readonly toast = el('p', 'photo-mode__toast');
  private readonly controls = el('div', 'photo-mode__fields');
  private settings = defaultPhotoSettings();
  private host: PhotoHost | null = null;
  private camera!: PhotoCamera;
  private pose: CameraPose | null = null;
  private startFov = 0;
  private readonly held = new Set<string>();
  private readonly hidden: Object3D[] = [];
  private look = { x: 0, y: 0 };
  private fovDelta = 0;
  private drag: { id: number; x: number; y: number } | null = null;
  private pending = false;
  private ignorePad = false;
  private repeatS = 0;
  private drawn = '';
  private toastTimer = 0;
  private flashTimer = 0;

  constructor(private readonly options: PhotoModeOptions) {
    this.root.setAttribute('aria-label', text.title);
    this.root.tabIndex = -1;
    this.overlay.setAttribute('aria-hidden', 'true');
    this.toast.setAttribute('role', 'status');
    this.toast.hidden = true;
    this.flash.hidden = true;
    this.panel.append(this.controls);
    this.root.append(this.overlay, this.flash, this.toast, this.panel);
    this.bind();
    document.body.append(this.root);
  }

  get visible(): boolean {
    return this.host !== null;
  }

  open(host: PhotoHost, camera: PerspectiveCamera): void {
    this.settings = parsePhotoSettings(readStorage());
    this.host = host;
    this.startFov = camera.fov;
    this.resetCamera();
    this.pose = {
      position: camera.position.clone(),
      rotation: camera.rotation.clone(),
    };
    this.held.clear();
    this.ignorePad = true;
    this.drawn = '';
    this.buildControls();
    this.panel.hidden = false;
    this.toast.hidden = true;
    document.body.classList.add(PHOTO_ACTIVE_CLASS);
    this.root.showModal();
    this.apply();
    this.focusShoot();
  }

  close(): void {
    if (!this.host) return;
    this.host = null;
    this.pose = null;
    this.pending = false;
    this.drag = null;
    this.held.clear();
    this.restoreMarkers();
    document.body.classList.remove(PHOTO_ACTIVE_CLASS);
    this.options.canvas.style.filter = '';
    if (this.root.open) this.root.close();
    this.options.onClose();
  }

  dispose(): void {
    this.host = null;
    document.body.classList.remove(PHOTO_ACTIVE_CLASS);
    window.removeEventListener('keyup', this.keyup);
    window.removeEventListener('blur', this.blur);
    window.clearTimeout(this.toastTimer);
    window.clearTimeout(this.flashTimer);
    this.root.remove();
  }

  /** Przed renderem sceny: ruch kamery. Zwraca obcą kamerę albo nic, gdy tryb zamknięty. */
  update(frameDt: number, pad: PadFrame | null): CameraPose | undefined {
    this.restoreMarkers();
    if (!this.host) return undefined;
    const t = this.options.tuning.photo;
    const axis = (plus: string, minus: string): number =>
      Number(this.held.has(plus)) - Number(this.held.has(minus));
    const input: PhotoCameraInput = {
      move: {
        x: axis('KeyD', 'KeyA'),
        y: axis('KeyE', 'KeyQ'),
        z: axis('KeyW', 'KeyS'),
      },
      fast: this.held.has('ShiftLeft') || this.held.has('ShiftRight'),
      look: this.look,
      fovDelta: this.fovDelta,
      roll: axis('KeyC', 'KeyZ'),
    };
    this.look = { x: 0, y: 0 };
    this.fovDelta = 0;
    if (pad) this.applyPad(pad, frameDt, input);
    if (!this.host || !this.pose) return undefined;
    stepPhotoCamera(this.camera, input, frameDt, this.host, t);
    const { position, pitch, yaw, roll } = this.camera;
    this.pose.position.set(position.x, position.y, position.z);
    this.pose.rotation.set(pitch, yaw, roll, 'YXZ');
    return this.pose;
  }

  /** Po renderze sceny: pole widzenia trybu i ukrycie znaczników w świecie. */
  frame(camera: PerspectiveCamera, world: Object3D): void {
    if (!this.host) return;
    if (camera.fov !== this.camera.fov) {
      camera.fov = this.camera.fov;
      camera.updateProjectionMatrix();
    }
    world.traverse((node) => {
      if (
        !node.visible ||
        !(
          WORLD_MARKERS.has(node.name) ||
          node.name.startsWith(WORLD_MARKER_PREFIX)
        )
      )
        return;
      node.visible = false;
      this.hidden.push(node);
    });
  }

  /** Zaraz po `pipeline.render`: bufor WebGL nie jest zachowywany. */
  afterRender(): void {
    if (!this.host) return;
    this.drawPreview();
    if (!this.pending) return;
    this.pending = false;
    this.capture();
  }

  shoot(): void {
    if (this.host) this.pending = true;
  }

  private restoreMarkers(): void {
    for (const node of this.hidden) node.visible = true;
    this.hidden.length = 0;
  }

  private resetCamera(): void {
    if (!this.host) return;
    this.camera = createPhotoCamera(
      this.host.origin,
      this.startFov,
      this.options.tuning.photo,
    );
    this.look = { x: 0, y: 0 };
    this.fovDelta = 0;
  }

  private buildControls(): void {
    const field = (label: string, control: HTMLElement): HTMLElement => {
      const node = el('div', 'photo-mode__field');
      const name = el('span', 'photo-mode__label', label);
      name.setAttribute('aria-hidden', 'true');
      node.append(name, control);
      return node;
    };
    const picker = (
      key: 'filter' | 'frame',
      items: readonly { id: string }[],
      labels: Record<string, string>,
    ): HTMLElement => {
      const stepper = createStepper({
        label: text[key],
        values: items.map((item) => item.id),
        index: items.findIndex((item) => item.id === this.settings[key]),
        format: (id) => labels[id] ?? id,
        onChange: (id) => this.change({ [key]: id }),
      });
      stepper.node.dataset.testid = `photo-${key}`;
      return field(text[key], stepper.node);
    };
    const toggle = (key: 'grid' | 'signature'): HTMLElement =>
      field(
        text[key],
        createToggle({
          label: text[key],
          value: this.settings[key],
          onChange: (value) => this.change({ [key]: value }),
        }).node,
      );
    const slider = (key: SliderKey): HTMLElement => {
      const t = this.options.tuning.photo;
      const [min, max] =
        key === 'vignette'
          ? [0, 100]
          : key === 'saturation'
            ? [0, t.saturationMaxPct]
            : [t.levelMinPct, t.levelMaxPct];
      return field(
        text[key],
        createSlider({
          label: text[key],
          value: this.settings[key],
          min,
          max,
          step: 5,
          format: (value) => `${value}%`,
          onInput: (value) => this.change({ [key]: value }),
        }).root,
      );
    };
    const top = el('div', 'photo-mode__row');
    top.append(
      picker('filter', photoFilters.presets, text.filters),
      picker('frame', photoFilters.frames, text.frames),
      toggle('grid'),
      toggle('signature'),
    );
    const sliders = el('div', 'photo-mode__row');
    sliders.append(
      slider('brightness'),
      slider('contrast'),
      slider('saturation'),
      slider('vignette'),
    );
    const buttons = el('div', 'photo-mode__row photo-mode__buttons');
    const shoot = uiButton({
      label: text.shoot,
      side: 'Enter',
      variant: 'primary',
      sound: false,
      onClick: () => this.shoot(),
    });
    shoot.dataset.photo = 'shoot';
    buttons.append(
      shoot,
      uiButton({
        label: text.hide,
        side: 'H',
        onClick: () => this.setPanelHidden(true),
      }),
      uiButton({
        label: text.reset,
        onClick: () => {
          this.resetCamera();
          this.settings = defaultPhotoSettings();
          this.store();
          this.buildControls();
          this.apply();
          this.focusShoot();
        },
      }),
      uiButton({
        label: text.back,
        side: 'Esc',
        sound: 'back',
        onClick: () => this.close(),
      }),
    );
    const hint = el('p', 'photo-mode__hint');
    setInputHint(hint, text.controls, text.controlsPad);
    this.controls.replaceChildren(top, sliders, buttons, hint);
  }

  private focusShoot(): void {
    this.panel.querySelector<HTMLElement>('[data-photo="shoot"]')?.focus();
  }

  private setPanelHidden(hidden: boolean): void {
    this.panel.hidden = hidden;
    this.drawn = '';
    if (hidden) this.root.focus();
    else this.focusShoot();
  }

  private change(patch: Partial<PhotoSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.store();
    this.apply();
  }

  private store(): void {
    try {
      localStorage.setItem(PHOTO_SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      // Zablokowany zapis: ustawienia działają do końca tej wizyty.
    }
  }

  private apply(): void {
    this.options.canvas.style.filter = photoFilterString(this.settings);
    this.drawn = '';
  }

  private drawPreview(): void {
    const { width, height } = this.options.canvas;
    const state = `${width}x${height}:${this.panel.hidden}`;
    if (state === this.drawn) return;
    this.drawn = state;
    this.overlay.width = width;
    this.overlay.height = height;
    const ctx = this.overlay.getContext('2d');
    if (!ctx) return;
    const rect = photoFrameRect(width, height, this.settings.frame);
    drawPhotoOverlay(ctx, rect, this.settings);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, width, rect.y);
    ctx.fillRect(0, rect.y + rect.height, width, height);
    ctx.fillRect(0, rect.y, rect.x, rect.height);
    ctx.fillRect(rect.x + rect.width, rect.y, width, rect.height);
    if (!this.settings.grid || this.panel.hidden) return;
    const line = Math.max(1, Math.round(height / 720));
    for (const [color, offset] of [
      ['rgba(0,0,0,0.55)', line],
      ['rgba(255,255,255,0.7)', 0],
    ] as const) {
      ctx.fillStyle = color;
      for (const part of [1 / 3, 2 / 3]) {
        ctx.fillRect(
          Math.round(rect.x + rect.width * part) + offset,
          rect.y,
          line,
          rect.height,
        );
        ctx.fillRect(
          rect.x,
          Math.round(rect.y + rect.height * part) + offset,
          rect.width,
          line,
        );
      }
    }
  }

  private capture(): void {
    const source = this.options.canvas;
    const rect = photoFrameRect(
      source.width,
      source.height,
      this.settings.frame,
    );
    const out = document.createElement('canvas');
    out.width = rect.width;
    out.height = rect.height;
    const ctx = out.getContext('2d');
    if (!ctx) return this.say(text.failed, true);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, out.width, out.height);
    const filter = photoFilterString(this.settings);
    const filtered = 'filter' in ctx;
    if (filtered) ctx.filter = filter;
    ctx.drawImage(
      source,
      rect.x,
      rect.y,
      rect.width,
      rect.height,
      0,
      0,
      rect.width,
      rect.height,
    );
    if (filtered) ctx.filter = 'none';
    drawPhotoOverlay(ctx, { ...rect, x: 0, y: 0 }, this.settings);
    const name = photoFileName(this.options.sceneId(), new Date());
    out.toBlob((blob) => {
      if (!blob) return this.say(text.failed, true);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
      this.say(
        filtered || filter === 'none' ? text.saved : text.savedNoFilter,
        false,
      );
    }, 'image/png');
  }

  private say(message: string, failed: boolean): void {
    const t = this.options.tuning.photo;
    playUiSound(failed ? 'error' : 'purchase');
    this.toast.textContent = message;
    this.toast.hidden = false;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(
      () => (this.toast.hidden = true),
      t.toastMs,
    );
    if (failed || !loadSettings().flashes) return;
    this.flash.style.animationDuration = `${t.flashMs}ms`;
    this.flash.hidden = false;
    window.clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(
      () => (this.flash.hidden = true),
      t.flashMs,
    );
  }

  private applyPad(pad: PadFrame, dt: number, input: PhotoCameraInput): void {
    // Przycisk, którym wybrano „Tryb foto”, nie może od razu robić zdjęcia.
    if (this.ignorePad) {
      this.ignorePad = false;
      return;
    }
    const t = this.options.tuning.photo;
    const dpad = [12, 13, 14, 15].some((button) => pad.buttons.has(button));
    input.move.x += pad.move.x;
    input.move.z -= pad.move.y;
    input.move.y += Number(pad.buttons.has(5)) - Number(pad.buttons.has(4));
    input.look = {
      x: input.look.x + pad.look.x * t.padLookRadPerS * dt,
      y: input.look.y + pad.look.y * t.padLookRadPerS * dt,
    };
    const trigger = (index: number): number =>
      pad.pad.buttons[index]?.value ?? 0;
    input.fovDelta += (trigger(7) - trigger(6)) * t.padFovDegPerS * dt;
    if (pad.pressed.has(1)) {
      if (this.panel.hidden) this.setPanelHidden(false);
      else {
        playUiSound('back');
        this.close();
      }
      return;
    }
    if (pad.pressed.has(3)) return this.setPanelHidden(!this.panel.hidden);
    if (pad.pressed.has(0)) {
      const focused = document.activeElement;
      if (
        !this.panel.hidden &&
        focused instanceof HTMLButtonElement &&
        this.panel.contains(focused)
      )
        focused.click();
      else this.shoot();
    }
    if (!dpad) {
      this.repeatS = 0;
      return;
    }
    const fresh = [12, 13, 14, 15].some((button) => pad.pressed.has(button));
    this.repeatS = fresh
      ? this.options.tuning.gamepad.navigationDelayS
      : this.repeatS - dt;
    if (!fresh && this.repeatS > 0) return;
    if (!fresh) this.repeatS = this.options.tuning.gamepad.navigationRepeatS;
    if (this.panel.hidden) return this.setPanelHidden(false);
    this.navigatePanel(
      Number(pad.buttons.has(15)) - Number(pad.buttons.has(14)),
      Number(pad.buttons.has(13)) - Number(pad.buttons.has(12)),
    );
  }

  /** Krzyżak: lewo/prawo zmienia suwak i stepper, reszta przenosi fokus. */
  private navigatePanel(x: number, y: number): void {
    const nodes = navigationCandidates(this.panel);
    const active = document.activeElement;
    if (x && active instanceof HTMLInputElement) {
      if (x > 0) active.stepUp();
      else active.stepDown();
      active.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (x && active instanceof HTMLElement && 'padAdjust' in active.dataset) {
      active.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: x > 0 ? 'ArrowRight' : 'ArrowLeft',
          cancelable: true,
        }),
      );
      return;
    }
    const index = nodes.indexOf(active as HTMLElement);
    nodes[(index + (x || y) + nodes.length) % nodes.length]?.focus();
  }

  private bind(): void {
    this.root.addEventListener('keydown', (event) => this.keydown(event));
    this.root.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.root.addEventListener('close', () => this.close());
    // Pad obsługuje `update`; wspólna nawigacja nie może przenosić fokusu lewą gałką.
    this.root.addEventListener(PAD_MENU_INPUT, (event) =>
      event.preventDefault(),
    );
    window.addEventListener('keyup', this.keyup);
    window.addEventListener('blur', this.blur);
    const stage = (event: Event): boolean =>
      event.target === this.root || event.target === this.overlay;
    this.root.addEventListener('pointerdown', (event) => {
      if (!stage(event) || event.button > 2) return;
      event.preventDefault();
      this.root.focus();
      this.root.setPointerCapture?.(event.pointerId);
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      this.root.dataset.dragging = '';
    });
    this.root.addEventListener('pointermove', (event) => {
      if (this.drag?.id !== event.pointerId) return;
      const speed = this.options.tuning.photo.mouseRadPerPx;
      // Węższy kąt = wolniejszy obrót, żeby zbliżenie dało się ustawić.
      const zoom = this.camera.fov / this.startFov;
      this.look.x += (event.clientX - this.drag.x) * speed * zoom;
      this.look.y += (event.clientY - this.drag.y) * speed * zoom;
      this.drag.x = event.clientX;
      this.drag.y = event.clientY;
    });
    const release = (): void => {
      this.drag = null;
      delete this.root.dataset.dragging;
    };
    this.root.addEventListener('pointerup', release);
    this.root.addEventListener('pointercancel', release);
    this.root.addEventListener('contextmenu', (event) =>
      event.preventDefault(),
    );
    this.root.addEventListener(
      'wheel',
      (event) => {
        if (this.panel.contains(event.target as Node)) return;
        event.preventDefault();
        this.fovDelta +=
          Math.sign(event.deltaY) * this.options.tuning.photo.wheelFovDeg;
      },
      { passive: false },
    );
  }

  private keydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (this.panel.hidden && PANEL_KEYS.includes(event.code || event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (!event.repeat) this.setPanelHidden(false);
      return;
    }
    // Tab i strzałki przechodzą dalej: wspólna nawigacja i natywne suwaki.
    if (event.key === 'Tab' || event.key.startsWith('Arrow')) return;
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      if (event.repeat) return;
      playUiSound('back');
      this.close();
    } else if (event.code === 'KeyH') {
      if (!event.repeat) this.setPanelHidden(true);
    } else if (event.code === 'KeyR') this.resetCamera();
    else if (event.key === 'Enter') {
      // Przycisk z fokusem działa natywnie (także „Zrób zdjęcie”).
      if (event.target instanceof HTMLButtonElement) return;
      event.preventDefault();
      if (!event.repeat) this.shoot();
    } else if (MOVE_KEYS.includes(event.code)) {
      event.preventDefault();
      this.held.add(event.code);
    }
  }

  private readonly keyup = (event: KeyboardEvent): void => {
    this.held.delete(event.code);
  };

  private readonly blur = (): void => {
    this.held.clear();
    this.drag = null;
  };
}

function readStorage(): string | null {
  try {
    return localStorage.getItem(PHOTO_SETTINGS_KEY);
  } catch {
    return null;
  }
}
