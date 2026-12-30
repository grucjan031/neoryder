import {
  CanvasTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Color,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BufferGeometry } from 'three';
import screenText from '../data/ui/hideout.pl.json';
import { getLanguage } from '../core/i18n';
import type { Vec3 } from '../core/math';
import { loadSettings } from '../core/save';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { getPowerLevel } from '../render/powerLevel';
import { hubStock } from '../world/hubExpansion';
import type { HubFlyerDef, HubScreenDef } from '../world/hubExpansion';

const text = screenText.screens;
type Mode = HubScreenDef['mode'];

/** Połowa szerokości sali wzdłuż skrzydła (m). */
const BAY_HALF_M = 3.3;
const W = 384;
const H = 192;
const ROWS = 12;
const ROW_H = H / ROWS;
const FONT = 'Consolas, "Courier New", monospace';
/** Ekrany wierszowe zawijają się w pionie, więc `seed` przesuwa ich treść. */
const SCROLLING: ReadonlySet<Mode> = new Set(['code', 'ledger', 'secret']);
/** Długie tablice: szerokość płótna, wysokość z proporcji ekranu. Pozostałe ekrany mają wspólne 2:1. */
const WIDE: ReadonlySet<Mode> = new Set(['counter', 'stock']);
const WIDE_PX = 1024;
const TOKENS =
  'sudo tunnel kga.vault 0x7F3A >> port 4412 :: hash ok // spoof mac inject ledger.sys && purge log --quiet ACK SYN route -k grep nox dump cert'.split(
    ' ',
  );

/** Liczba 0..1 z numeru: treść ekranów jest powtarzalna i nie dotyka losowości gry. */
const noise = (n: number): number => {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};
const formatNumber = (n: number): string =>
  new Intl.NumberFormat(getLanguage()).format(n);
const pad = (n: number, size: number): string =>
  String(Math.floor(n)).padStart(size, '0');

interface Sheet {
  mode: Mode;
  context: CanvasRenderingContext2D;
  texture: CanvasTexture;
  width: number;
  height: number;
}

export interface WingLedger {
  /** Suma dochodu od początku gry i dochód na godzinę gry. */
  earned: number;
  perHour: number;
  /** Poziom kryjówki: od niego zależą zapasy w magazynie. */
  level: number;
}

/**
 * Żywe ekrany i drony skrzydła. Jeden canvas na rodzaj ekranu: barwę daje materiał, więc ściana
 * monitorów to kilka małych tekstur odświeżanych kilka razy na sekundę.
 */
export class HubExpansionView {
  readonly root = new Group();
  private readonly sheets = new Map<Mode, Sheet>();
  private readonly geometries: BufferGeometry[] = [];
  private readonly materials: {
    material: MeshBasicMaterial;
    tint: Color;
    fresh: boolean;
  }[] = [];
  private readonly flyers: { def: HubFlyerDef; body: Group }[];
  private readonly center = { x: 0, z: 0 };
  private timeS = 0;
  private sinceDrawS = Infinity;
  private disposed = false;

  constructor(
    screens: readonly HubScreenDef[],
    flyers: readonly HubFlyerDef[],
    private readonly t: Tuning['hub'],
    private readonly ledger: () => WingLedger,
    /** Miejsce, z którego gracz ogląda nową salę: jej ekrany dopiero się uruchamiają. */
    private readonly reveal: { x: number; z: number } | null = null,
  ) {
    this.root.name = 'hub-expansion';
    this.addScreens(screens);
    if (screens.length) {
      const sum = (axis: 'x' | 'z'): number =>
        screens.reduce((all, { position }) => all + position[axis], 0);
      this.center.x = sum('x') / screens.length;
      this.center.z = sum('z') / screens.length;
    }
    this.flyers = flyers.map((def) => {
      const body = new Group();
      body.scale.setScalar(t.wingFlyerScale);
      body.position.set(def.center.x, def.center.y, def.center.z);
      this.root.add(body);
      return { def, body };
    });
  }

  async load(): Promise<void> {
    const models = await Promise.all(
      this.flyers.map(() => cloneCityModel('pr_drone')),
    );
    if (this.disposed) return;
    models.forEach((model, i) => model && this.flyers[i]!.body.add(model));
  }

  update(dt: number, camera: Vec3, visible: boolean): void {
    const step = Math.max(0, dt);
    this.timeS += step;
    this.root.visible = visible;
    if (!visible) return;
    for (const { def, body } of this.flyers) {
      const angle = this.timeS * def.speed + def.phase;
      body.position.set(
        def.center.x + Math.cos(angle) * def.radius,
        def.center.y +
          Math.sin(this.timeS * 1.3 + def.phase) * this.t.wingFlyerBobM,
        def.center.z + Math.sin(angle) * def.radius * 0.6,
      );
      body.rotation.set(0, -angle, this.t.wingFlyerBankRad);
    }
    const calm = loadSettings().flashes === false;
    const glow = this.t.wingScreenGlow * getPowerLevel();
    const boot = this.bootLevel(calm);
    for (const { material, tint, fresh } of this.materials)
      material.color.copy(tint).multiplyScalar(glow * (fresh ? boot : 1));
    this.sinceDrawS += step;
    if (
      this.sinceDrawS < 1 / this.t.wingScreenHz ||
      Math.hypot(camera.x - this.center.x, camera.z - this.center.z) >
        this.t.wingScreenRangeM
    )
      return;
    this.sinceDrawS = 0;
    for (const sheet of this.sheets.values()) {
      this.draw(sheet, calm);
      sheet.texture.needsUpdate = true;
    }
  }

  /** Rozruch nowej sali: ekrany łapią zasilanie, przygasają i zapalają się na stałe. */
  private bootLevel(calm: boolean): number {
    const k = Math.min(1, this.timeS / this.t.wingRevealS);
    if (k >= 1) return 1;
    if (calm) return k;
    const spark = noise(Math.floor(this.timeS * 14)) > 0.75 - k * 0.6 ? 1 : 0.1;
    return k < 0.15 ? 0 : spark;
  }

  dispose(): void {
    this.disposed = true;
    this.root.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const { material } of this.materials) material.dispose();
    for (const { texture } of this.sheets.values()) texture.dispose();
    this.sheets.clear();
  }

  /** Ekrany tego samego rodzaju, barwy i sali to jedna siatka. */
  private addScreens(defs: readonly HubScreenDef[]): void {
    const groups = new Map<string, HubScreenDef[]>();
    for (const def of defs) {
      const key = `${def.mode}:${def.tint}:${this.isNew(def)}`;
      const group = groups.get(key);
      if (group) group.push(def);
      else groups.set(key, [def]);
    }
    for (const group of groups.values()) {
      const [first] = group;
      const parts = group.map((def) => this.plane(def));
      const geometry = mergeGeometries(parts);
      for (const part of parts) part.dispose();
      this.geometries.push(geometry);
      const material = new MeshBasicMaterial({
        map: this.sheet(first!)?.texture ?? null,
        toneMapped: false,
      });
      material.userData.bloom = true;
      this.materials.push({
        material,
        tint: new Color(first!.tint),
        fresh: this.isNew(first!),
      });
      const mesh = new Mesh(geometry, material);
      mesh.name = `wingScreen:${first!.mode}`;
      mesh.userData.noOutline = true;
      this.root.add(mesh);
    }
  }

  private isNew({ position }: HubScreenDef): boolean {
    const { reveal } = this;
    return (
      reveal !== null &&
      Math.abs(position.x - reveal.x) < BAY_HALF_M &&
      position.z * reveal.z < 0
    );
  }

  private plane(def: HubScreenDef): PlaneGeometry {
    const geometry = new PlaneGeometry(def.size.w, def.size.h);
    if (def.seed && SCROLLING.has(def.mode)) {
      const uv = geometry.getAttribute('uv');
      const shift = ((def.seed * 5) % ROWS) / ROWS;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) + shift);
    }
    geometry.rotateY(def.yaw);
    geometry.translate(def.position.x, def.position.y, def.position.z);
    return geometry;
  }

  private sheet({ mode, size }: HubScreenDef): Sheet | null {
    const existing = this.sheets.get(mode);
    if (existing) return existing;
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    const wide = WIDE.has(mode);
    canvas.width = wide ? WIDE_PX : W;
    canvas.height = wide ? Math.round((WIDE_PX * size.h) / size.w) : H;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapT = RepeatWrapping;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    const sheet = {
      mode,
      context,
      texture,
      width: canvas.width,
      height: canvas.height,
    };
    this.sheets.set(mode, sheet);
    return sheet;
  }

  /** Biel na ciemnym tle; barwę nakłada materiał. */
  private draw(sheet: Sheet, calm: boolean): void {
    const { context: c, width, height } = sheet;
    c.globalAlpha = 1;
    c.fillStyle = '#0b0d12';
    c.fillRect(0, 0, width, height);
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    DRAW[sheet.mode](c, this.timeS, this.t.wingScreenRowS, calm, this.ledger);
  }
}

type Draw = (
  c: CanvasRenderingContext2D,
  time: number,
  rowS: number,
  calm: boolean,
  ledger: () => WingLedger,
) => void;

const font = (c: CanvasRenderingContext2D, px: number, bold = false): void => {
  c.font = `${bold ? '700 ' : ''}${px}px ${FONT}`;
};
/** Wiersze przewijane w miejscu: nowy zastępuje najstarszy, kursor stoi na bieżącym. */
function rows(
  c: CanvasRenderingContext2D,
  time: number,
  rowS: number,
  row: (n: number, y: number, fresh: number) => void,
): void {
  font(c, 13);
  const at = time / rowS;
  const head = Math.floor(at);
  for (let i = 0; i < ROWS; i++) {
    const n = head - i;
    const slot = ((n % ROWS) + ROWS) % ROWS;
    c.globalAlpha = i === 0 ? 1 : 0.85 - i * 0.05;
    row(n, slot * ROW_H + ROW_H / 2, i === 0 ? at - head : 1);
  }
  c.globalAlpha = 1;
}
const title = (c: CanvasRenderingContext2D, value: string): void => {
  font(c, 18, true);
  c.fillText(value, 12, 18);
  c.globalAlpha = 0.4;
  c.fillRect(12, 32, W - 24, 2);
  c.globalAlpha = 1;
};

/** Węzły na siatce 5×3 z przesunięciem, żeby nigdy się nie zlewały. */
const NODES = Array.from({ length: 15 }, (_, i) => ({
  x: 40 + (i % 5) * 76 + (noise(i + 3) - 0.5) * 40,
  y: 60 + Math.floor(i / 5) * 50 + (noise(i + 41) - 0.5) * 26,
}));

const DRAW: Record<Mode, Draw> = {
  code: (c, time, rowS) =>
    rows(c, time, rowS, (n, y, fresh) => {
      const words = 3 + Math.floor(noise(n) * 5);
      const line = Array.from(
        { length: words },
        (_, i) => TOKENS[Math.floor(noise(n * 9 + i) * TOKENS.length)]!,
      ).join(' ');
      c.fillText(line.slice(0, Math.ceil(line.length * fresh)), 10, y);
    }),
  ledger: (c, time, rowS) =>
    rows(c, time, rowS * 2, (n, y) => {
      c.fillText(`${text.transfer} ${pad(noise(n) * 9999, 4)}`, 10, y);
      c.fillRect(200, y - 4, 20 + noise(n + 5) * 90, 8);
      c.fillText(`-${1 + Math.floor(noise(n + 9) * 3)} NOX`, 322, y);
    }),
  breach: (c, time, _rowS, calm) => {
    title(c, text.target);
    const cycle = (time / 9) % 1;
    const done = Math.min(1, cycle * 1.25);
    font(c, 22, true);
    c.fillText(`${text.breach} ${Math.floor(done * 100)}%`, 12, 62);
    c.strokeRect(12, 84, W - 24, 26);
    c.fillRect(16, 88, (W - 32) * done, 18);
    font(c, 15);
    for (let i = 0; i < 4; i++) {
      const open = done > (i + 1) / 4 - 0.02;
      c.globalAlpha = open ? 1 : 0.35;
      c.fillText(
        `${open ? '[x]' : '[ ]'} kga-fw-${pad(noise(i + Math.floor(time / 9)) * 99, 2)}`,
        12 + (i % 2) * 180,
        134 + Math.floor(i / 2) * 26,
      );
    }
    c.globalAlpha = 1;
    if (done >= 1 && (calm || Math.sin(time * 9) > -0.4)) {
      font(c, 22, true);
      c.textAlign = 'right';
      c.fillText(
        `+${2 + Math.floor(noise(Math.floor(time / 9)) * 4)} NOX`,
        W - 12,
        62,
      );
      c.textAlign = 'left';
    }
  },
  network: (c, time) => {
    title(c, text.target);
    NODES.forEach((a, i) => {
      // Sąsiad w wierszu i w kolumnie: sieć bez krzyżujących się kabli.
      for (const j of [(i + 1) % 5 ? i + 1 : -1, i + 5]) {
        if (!NODES[j]) continue;
        const b = NODES[j]!;
        c.globalAlpha = 0.3;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
        const k = (time * 0.35 + noise(i * 3 + j)) % 1;
        c.globalAlpha = 1;
        c.fillRect(a.x + (b.x - a.x) * k - 2, a.y + (b.y - a.y) * k - 2, 4, 4);
      }
      const owned = noise(i + Math.floor(time / 6)) > 0.45;
      const r = i === 0 ? 11 : 7;
      c.beginPath();
      c.arc(a.x, a.y, r, 0, Math.PI * 2);
      c.fillStyle = owned ? '#ffffff' : '#0b0d12';
      c.fill();
      c.stroke();
      c.fillStyle = '#ffffff';
    });
  },
  wave: (c, time) => {
    title(c, text.onAir);
    c.beginPath();
    for (let x = 12; x < W - 12; x += 3) {
      const loud =
        (0.35 + 0.65 * noise(Math.floor(time * 6))) *
        Math.sin(((x - 12) / (W - 24)) * Math.PI);
      const y =
        112 +
        Math.sin(x * 0.19 + time * 14) * 34 * loud +
        Math.sin(x * 0.053 - time * 6) * 22 * loud;
      if (x === 12) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
  },
  mine: (c, time) => {
    const block = Math.floor(time / 12);
    title(c, `${text.mining} ${pad(4512 + block, 6)}`);
    const filled = Math.floor(((time / 12) % 1) * 96);
    for (let i = 0; i < 96; i++) {
      const x = 14 + (i % 16) * 22.4;
      const y = 44 + Math.floor(i / 16) * 23;
      // Kolejność zapełniania skacze po siatce, ale każde pole trafia się raz.
      const order = (i * 41) % 96;
      c.globalAlpha = order < filled ? 0.55 + noise(i) * 0.45 : 0.14;
      c.fillRect(x, y, 18, 18);
    }
    c.globalAlpha = 1;
  },
  radar: (c, time) => {
    title(c, `${text.flight} ${1 + (Math.floor(time / 8) % 4)}`);
    const [cx, cy, r] = [W / 2, 112, 70];
    c.globalAlpha = 0.35;
    for (const k of [0.33, 0.66, 1]) {
      c.beginPath();
      c.arc(cx, cy, r * k, 0, Math.PI * 2);
      c.stroke();
    }
    c.globalAlpha = 1;
    const sweep = time * 1.4;
    c.beginPath();
    c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(sweep) * r, cy + Math.sin(sweep) * r);
    c.stroke();
    for (let i = 0; i < 5; i++) {
      const a = noise(i + 60) * Math.PI * 2 + time * 0.08 * (i % 2 ? 1 : -1);
      const lag = (((sweep - a) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      c.globalAlpha = Math.max(0.15, 1 - lag / 5);
      const d = r * (0.3 + noise(i + 80) * 0.6);
      c.fillRect(cx + Math.cos(a) * d - 4, cy + Math.sin(a) * d - 4, 8, 8);
    }
    c.globalAlpha = 1;
  },
  cargo: (c, time) => {
    title(c, text.cargo);
    font(c, 15);
    const at = Math.floor(time / 3);
    for (let i = 0; i < 6; i++) {
      const y = 50 + i * 23;
      c.fillText(`KGA-${pad(noise(at + i) * 9999, 4)}`, 14, y);
      c.fillRect(150, y - 5, 20 + noise(at + i + 7) * 130, 10);
      c.globalAlpha = i < 2 ? 0.35 : 1;
      c.fillText(i < 2 ? '...' : 'OK', 330, y);
      c.globalAlpha = 1;
    }
  },
  secret: (c, time, rowS) =>
    rows(c, time, rowS * 3, (n, y) => {
      if (((n % 5) + 5) % 5 === 0) {
        c.fillText(`${text.secret} ${pad(noise(n) * 999, 3)}`, 10, y);
        return;
      }
      let x = 10;
      for (let i = 0; x < W - 60; i++) {
        const w = 18 + noise(n * 7 + i) * 60;
        const kept = noise(n * 3 + i) > 0.7;
        c.globalAlpha *= kept ? 0.5 : 1;
        c.fillRect(x, y - (kept ? 1 : 5), w, kept ? 2 : 10);
        c.globalAlpha /= kept ? 0.5 : 1;
        x += w + 8;
      }
    }),
  stock: (c, time, _rowS, calm, ledger) => {
    const { width, height } = c.canvas;
    const { days, ...stock } = hubStock(ledger().level);
    font(c, 34, true);
    c.fillText(text.stock, 28, height * 0.16);
    c.textAlign = 'right';
    c.fillText(`${days} ${text.stockDays}`, width - 28, height * 0.16);
    c.textAlign = 'left';
    c.globalAlpha = 0.4;
    c.fillRect(28, height * 0.29, width - 56, 3);
    const cells = 12;
    const half = width / 2;
    (['water', 'food', 'ammo', 'parts'] as const).forEach((kind, i) => {
      const x = 28 + (i % 2) * (half - 6);
      const y = height * (i < 2 ? 0.48 : 0.78);
      c.globalAlpha = 1;
      font(c, 30, true);
      c.fillText(text.stockKinds[kind], x, y);
      const filled = Math.round(stock[kind] * cells);
      for (let n = 0; n < cells; n++) {
        // Ostatnia kratka przy małym zapasie miga, ale nie przy wyłączonych błyskach.
        const low = filled < cells / 3 && n === filled - 1;
        const blink = low && !calm && Math.sin(time * 5) < 0;
        c.globalAlpha = n < filled && !blink ? 1 : 0.16;
        c.fillRect(x + 206 + n * 21, y - 17, 15, 34);
      }
    });
    c.globalAlpha = 1;
  },
  counter: (c, _time, _rowS, _calm, ledger) => {
    const { earned, perHour } = ledger();
    const { width, height } = c.canvas;
    font(c, 34, true);
    c.globalAlpha = 0.75;
    c.fillText(text.taken, 28, height * 0.32);
    c.fillText(text.target, 28, height * 0.7);
    c.globalAlpha = 1;
    c.textAlign = 'right';
    font(c, 96, true);
    c.fillText(formatNumber(earned), width - 270, height * 0.54);
    font(c, 40, true);
    c.fillText(
      `+${formatNumber(Math.round(perHour))}`,
      width - 28,
      height * 0.34,
    );
    c.globalAlpha = 0.75;
    font(c, 28, true);
    c.fillText(text.rate, width - 28, height * 0.72);
    c.globalAlpha = 1;
  },
};
