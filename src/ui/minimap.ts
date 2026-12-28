import './minimap.css';
import type { Vec3 } from '../core/math';
import { loadSettings } from '../core/save';
import { tuning, type Tuning } from '../core/tuning';
import { placeMark, storey, type MarkPlace } from '../world/minimapGeometry';
import {
  MinimapPlan,
  type PlanFloor,
  type PlanPolygon,
  type PlanSource,
} from '../world/minimapPlan';

export type MinimapMark = 'exit' | 'goal' | 'ally' | 'enemy' | 'elite' | 'boss';
export type AddMark = (kind: MinimapMark, position: Vec3) => void;
export interface MinimapHost {
  layout: PlanSource;
  /** Znaki bieżącej klatki; pozycje stóp (wrogowie, sojusznicy) albo punktu (cel, wyjście). */
  marks(add: AddMark): void;
  /** Zamknięte wrota misji: prostokąt w świecie; po otwarciu znikają z planu. */
  gates?(): Iterable<{ position: Vec3; size: Vec3 }>;
}
export interface MinimapView {
  /** Stopy gracza. */
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** Kolory rzutu: chłodne szarości; czerwień, cyan i bursztyn zostają dla znaków. */
const PLAN = {
  floor: { '-1': '#2c3a47', '0': '#455767', '1': '#5d7285' },
  wall: '#0b1118',
  edge: '#c3d3df',
  cover: '#24313d',
} as const;
const MARK = {
  player: '#00e5ff',
  enemy: '#ff3b41',
  ally: '#7bdc6a',
  goal: '#ffb547',
  exit: '#fff1d6',
  ink: '#05070b',
} as const;
const ORDER: readonly MinimapMark[] = [
  'exit',
  'goal',
  'ally',
  'enemy',
  'elite',
  'boss',
];
const TAU = Math.PI * 2;

function trace(ctx: CanvasRenderingContext2D, shape: PlanPolygon): void {
  ctx.moveTo(shape[0]!, shape[1]!);
  for (let i = 2; i < shape.length; i += 2)
    ctx.lineTo(shape[i]!, shape[i + 1]!);
  ctx.closePath();
}

/** Kształty znaków w pikselach wokół (0, 0); kształt odróżnia rolę bez udziału koloru. */
export function traceMark(
  ctx: CanvasRenderingContext2D,
  kind: MinimapMark,
  r: number,
): void {
  ctx.beginPath();
  if (kind === 'enemy') ctx.arc(0, 0, r * 0.8, 0, TAU);
  else if (kind === 'elite') {
    ctx.moveTo(0, -r * 1.3);
    ctx.lineTo(r * 1.15, 0);
    ctx.lineTo(0, r * 1.3);
    ctx.lineTo(-r * 1.15, 0);
    ctx.closePath();
  } else if (kind === 'boss') {
    // Korona: trzy zęby nad podstawą.
    ctx.moveTo(-r * 1.5, r * 1.1);
    ctx.lineTo(-r * 1.7, -r * 0.9);
    ctx.lineTo(-r * 0.75, 0);
    ctx.lineTo(0, -r * 1.5);
    ctx.lineTo(r * 0.75, 0);
    ctx.lineTo(r * 1.7, -r * 0.9);
    ctx.lineTo(r * 1.5, r * 1.1);
    ctx.closePath();
  } else if (kind === 'ally') ctx.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
  else if (kind === 'goal') {
    ctx.arc(0, 0, r * 1.25, 0, TAU);
    ctx.moveTo(r * 0.7, 0);
    ctx.arc(0, 0, r * 0.7, 0, TAU, true);
  } else {
    // Otwarta brama: słupy i nadproże.
    ctx.moveTo(-r * 1.2, r * 1.2);
    ctx.lineTo(-r * 1.2, -r * 1.2);
    ctx.lineTo(r * 1.2, -r * 1.2);
    ctx.lineTo(r * 1.2, r * 1.2);
    ctx.lineTo(r * 0.5, r * 1.2);
    ctx.lineTo(r * 0.5, -r * 0.5);
    ctx.lineTo(-r * 0.5, -r * 0.5);
    ctx.lineTo(-r * 0.5, r * 1.2);
    ctx.closePath();
  }
}

const colorOf = (kind: MinimapMark): string =>
  kind === 'elite' || kind === 'boss' ? MARK.enemy : MARK[kind];

/** Tarcza w lewym górnym rogu HUD. Rzut piętra powstaje raz, klatka tylko go obraca i stawia znaki. */
export class Minimap {
  private readonly root = document.createElement('div');
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly config: Tuning['ui']['minimap'];
  private plan?: MinimapPlan;
  private readonly rasters = new Map<number, HTMLCanvasElement>();
  /** Obręcz z podziałką i litera północy; rysowane przy zmianie rozmiaru, nie co klatkę. */
  private readonly ring = document.createElement('canvas');
  private readonly north = document.createElement('canvas');
  private rasterScale = 1;
  private level = -1;
  private radiusM: number;
  private sizePx = 0;
  private dpr = 1;
  private shown: boolean | null = null;
  private stale = true;
  private readonly place: MarkPlace = {
    x: 0,
    y: 0,
    outside: false,
    angle: 0,
    distanceM: 0,
  };
  private readonly queue = new Map<MinimapMark, Vec3[]>(
    ORDER.map((kind) => [kind, []]),
  );
  private readonly add: AddMark = (kind, position) =>
    void this.queue.get(kind)!.push(position);

  constructor(
    private readonly host: MinimapHost,
    settings: Tuning = tuning,
  ) {
    this.config = settings.ui.minimap;
    this.radiusM = this.config.radiusM;
    this.root.className = 'minimap';
    this.root.dataset.minimap = '';
    this.root.setAttribute('aria-hidden', 'true');
    this.root.hidden = true;
    this.root.append(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    document.body.append(this.root);
    window.addEventListener('resize', this.markStale);
  }

  private readonly markStale = (): void => {
    this.stale = true;
  };

  render(view: MinimapView, visible: boolean): void {
    const { minimap } = loadSettings();
    const shown = visible && minimap.enabled;
    if (shown !== this.shown) {
      this.shown = shown;
      this.root.hidden = !shown;
      this.stale = true;
      if (!shown) this.releaseSpace();
    }
    if (!shown) return;
    if (this.root.dataset.size !== minimap.size) this.stale = true;
    if (this.stale) this.resize(minimap.size);
    const ctx = this.ctx;
    if (!ctx) return;
    const plan = this.ensurePlan();
    this.level = plan.levelAt(view.y, this.level);
    this.draw(ctx, plan, view, minimap.rotate ? view.yaw : 0);
  }

  private ensurePlan(): MinimapPlan {
    if (this.plan) return this.plan;
    const plan = new MinimapPlan(this.host.layout, this.config.plan);
    const { minX, maxX, minZ, maxZ } = plan.bounds;
    const longest = Math.max(maxX - minX, maxZ - minZ);
    this.radiusM =
      longest >= this.config.largeM
        ? this.config.largeRadiusM
        : this.config.radiusM;
    this.rasterScale = Math.min(
      this.config.rasterPxPerM,
      this.config.rasterMaxPx / longest,
    );
    this.plan = plan;
    // Rysunek pięter i pierwsze przesłanie do GPU przy starcie, nie na schodach w walce.
    for (let level = 0; level < plan.levels.length; level++)
      this.ctx?.drawImage(this.raster(plan, level), 0, 0, 1, 1);
    return plan;
  }

  private resize(size: keyof Tuning['ui']['minimap']['sizePx']): void {
    this.stale = false;
    const { sizePx, lowWindowPx, lowWindowScale, baseWindowPx } = this.config;
    const height = window.innerHeight;
    this.sizePx = Math.round(
      sizePx[size] *
        (document.documentElement.dataset.touch !== undefined
          ? tuning.touch.minimapScale *
            Math.max(1, height / tuning.touch.phoneHeightPx)
          : height < lowWindowPx
            ? lowWindowScale
            : Math.max(1, height / baseWindowPx)),
    );
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.root.dataset.size = size;
    const px = Math.round(this.sizePx * this.dpr);
    // Nadanie szerokości kasuje płótno i kosztuje dziesiątki ms, więc tylko przy zmianie.
    if (this.canvas.width !== px) {
      this.canvas.width = this.canvas.height = px;
      this.paintFrame(this.sizePx / 2 - 5);
    }
    const html = document.documentElement;
    html.dataset.minimap = 'on';
    html.style.setProperty('--minimap-size', `${this.sizePx}px`);
  }

  private raster(plan: MinimapPlan, level: number): HTMLCanvasElement {
    const cached = this.rasters.get(level);
    if (cached) return cached;
    const canvas = document.createElement('canvas');
    const { minX, minZ, maxX, maxZ } = plan.bounds;
    const s = this.rasterScale;
    canvas.width = Math.ceil((maxX - minX) * s);
    canvas.height = Math.ceil((maxZ - minZ) * s);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(s, 0, 0, s, -minX * s, -minZ * s);
      paintFloor(ctx, plan.floor(level));
    }
    this.rasters.set(level, canvas);
    return canvas;
  }

  private draw(
    ctx: CanvasRenderingContext2D,
    plan: MinimapPlan,
    view: MinimapView,
    yaw: number,
  ): void {
    const half = this.sizePx / 2;
    const disc = half - 5;
    const scale = disc / this.radiusM;
    ctx.setTransform(
      this.dpr,
      0,
      0,
      this.dpr,
      half * this.dpr,
      half * this.dpr,
    );
    ctx.clearRect(-half, -half, this.sizePx, this.sizePx);
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, disc, 0, TAU);
    ctx.fillStyle = '#070b11d9';
    ctx.fill();
    ctx.clip();
    ctx.rotate(yaw);
    ctx.scale(scale, scale);
    ctx.translate(-view.x, -view.z);
    const { minX, minZ, maxX, maxZ } = plan.bounds;
    ctx.globalAlpha = 0.92;
    ctx.drawImage(
      this.raster(plan, this.level),
      minX,
      minZ,
      maxX - minX,
      maxZ - minZ,
    );
    ctx.globalAlpha = 1;
    if (this.host.gates) {
      ctx.strokeStyle = MARK.goal;
      ctx.lineWidth = 2 / scale;
      for (const { position: p, size } of this.host.gates()) {
        ctx.beginPath();
        if (size.x >= size.z) {
          ctx.moveTo(p.x - size.x / 2, p.z);
          ctx.lineTo(p.x + size.x / 2, p.z);
        } else {
          ctx.moveTo(p.x, p.z - size.z / 2);
          ctx.lineTo(p.x, p.z + size.z / 2);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.save();
    ctx.rotate(yaw);
    ctx.drawImage(this.ring, -half, -half, this.sizePx, this.sizePx);
    ctx.translate(0, -disc + 1);
    ctx.rotate(-yaw);
    ctx.drawImage(this.north, -8, -8, 16, 16);
    ctx.restore();
    for (const list of this.queue.values()) list.length = 0;
    this.host.marks(this.add);
    const r = Math.max(4, half * 0.05);
    for (const kind of ORDER)
      for (const p of this.queue.get(kind)!) {
        placeMark(
          p.x - view.x,
          p.z - view.z,
          yaw,
          this.radiusM,
          this.config.edge,
          this.place,
        );
        this.mark(
          ctx,
          kind,
          this.place,
          disc,
          r,
          storey(p.y - view.y, this.config.storeyM),
        );
      }
    ctx.save();
    ctx.rotate(yaw - view.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.7);
    ctx.lineTo(r * 1.2, r * 1.3);
    ctx.lineTo(0, r * 0.6);
    ctx.lineTo(-r * 1.2, r * 1.3);
    ctx.closePath();
    this.outline(ctx, MARK.player);
    ctx.restore();
  }

  /**
   * Obręcz wizjera: pierścień, podziałka stron świata i północ. Poza klatką, bo samo `ctx.font`
   * wymusza przeliczenie stylów dokumentu, gdy HUD zmienił się w tej klatce.
   */
  private paintFrame(disc: number): void {
    const sheet = (canvas: HTMLCanvasElement, size: number) => {
      canvas.width = canvas.height = Math.round(size * this.dpr);
      const ctx = canvas.getContext('2d');
      const center = (size / 2) * this.dpr;
      ctx?.setTransform(this.dpr, 0, 0, this.dpr, center, center);
      return ctx;
    };
    const ring = sheet(this.ring, this.sizePx);
    const north = sheet(this.north, 16);
    if (!ring || !north) return;
    ring.strokeStyle = '#c8d6e2b0';
    ring.lineWidth = 1.25;
    ring.beginPath();
    ring.arc(0, 0, disc, 0, TAU);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU,
        inner = disc - (i % 6 ? 3 : 7);
      ring.moveTo(Math.sin(a) * inner, -Math.cos(a) * inner);
      ring.lineTo(Math.sin(a) * disc, -Math.cos(a) * disc);
    }
    ring.stroke();
    north.beginPath();
    north.arc(0, 0, 7, 0, TAU);
    north.fillStyle = MARK.ink;
    north.fill();
    north.fillStyle = MARK.exit;
    north.font = "700 11px Rajdhani, 'Segoe UI', sans-serif";
    north.textAlign = 'center';
    north.textBaseline = 'middle';
    north.fillText('N', 0, 0.5);
  }

  private outline(
    ctx: CanvasRenderingContext2D,
    color: string,
    hollow = false,
  ): void {
    ctx.lineJoin = 'round';
    ctx.strokeStyle = MARK.ink;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = hollow ? MARK.ink : color;
    ctx.fill('evenodd');
    if (!hollow) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  private mark(
    ctx: CanvasRenderingContext2D,
    kind: MinimapMark,
    place: MarkPlace,
    disc: number,
    r: number,
    floor: -1 | 0 | 1,
  ): void {
    const color = colorOf(kind);
    ctx.save();
    ctx.translate(place.x * disc, place.y * disc);
    if (place.outside) {
      // Strzałka na krawędzi; za nią mniejszy znak, więc rola zostaje czytelna.
      ctx.save();
      ctx.rotate(place.angle);
      ctx.beginPath();
      ctx.moveTo(0, -r * 2.1);
      ctx.lineTo(r, -r * 0.7);
      ctx.lineTo(-r, -r * 0.7);
      ctx.closePath();
      this.outline(ctx, color);
      ctx.restore();
      r *= 0.75;
    }
    traceMark(ctx, kind, r);
    this.outline(ctx, color, floor !== 0);
    if (floor && !place.outside) {
      // Daszek nad znakiem: wyżej; pod znakiem: niżej. Na krawędzi zostaje pusty znak i strzałka.
      const y = floor > 0 ? -r * 1.7 : r * 1.7;
      ctx.beginPath();
      ctx.moveTo(-r, y);
      ctx.lineTo(0, y - floor * r);
      ctx.lineTo(r, y);
      ctx.strokeStyle = MARK.ink;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  private releaseSpace(): void {
    delete document.documentElement.dataset.minimap;
  }

  dispose(): void {
    window.removeEventListener('resize', this.markStale);
    this.releaseSpace();
    this.root.remove();
    this.rasters.clear();
  }
}

/** Rysunek piętra: podłogi, osłony i ściany z obrysem złączonej sumy brył. */
export function paintFloor(
  ctx: CanvasRenderingContext2D,
  floor: PlanFloor,
): void {
  // Cienki obrys w kolorze podłogi zamyka szpary między sąsiednimi płytami.
  ctx.lineWidth = 0.12;
  for (const { shape, raise } of floor.floors) {
    ctx.beginPath();
    trace(ctx, shape);
    ctx.fillStyle = ctx.strokeStyle = PLAN.floor[raise];
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = PLAN.cover;
  for (const shape of floor.covers) {
    ctx.beginPath();
    trace(ctx, shape);
    ctx.fill();
  }
  // Najpierw obrys wszystkich, potem wypełnienie: krawędzie wspólne znikają.
  ctx.strokeStyle = PLAN.edge;
  ctx.lineWidth = 0.34;
  ctx.lineJoin = 'round';
  for (const pass of ['stroke', 'fill'] as const) {
    ctx.fillStyle = PLAN.wall;
    for (const shape of floor.walls) {
      ctx.beginPath();
      trace(ctx, shape);
      ctx[pass]();
    }
  }
}
