import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { tuning } from '../../core/tuning';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { disposeCityGroup } from './resources';

const alphabet = '0123456789ABCDEFGHIJKLMNOPRSTUWYZ';

export class DepartureBoard {
  readonly root = new Group();
  private readonly rows: string[];
  private readonly columns: number;
  private readonly texture?: CanvasTexture;
  private readonly context?: CanvasRenderingContext2D;
  private previousFrame = '';

  constructor(def: Extract<SetPieceDefinition, { kind: 'departureBoard' }>) {
    this.root.name = def.kind;
    this.root.position.copy(def.position);
    this.root.rotation.y = def.yaw ?? 0;
    this.rows = def.rows ?? ['— — —'];
    this.columns = Math.max(...this.rows.map((r) => r.length));
    const canvas =
      typeof document === 'undefined'
        ? undefined
        : document.createElement('canvas');
    if (canvas) {
      canvas.width = Math.min(2048, this.columns * 40);
      canvas.height = Math.min(1024, this.rows.length * 64);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        this.context = ctx;
        this.texture = new CanvasTexture(canvas);
        this.texture.colorSpace = SRGBColorSpace;
      }
    }
    const material = new MeshBasicMaterial({
      map: this.texture ?? null,
      color: this.texture ? 0xffffff : 0x131a20,
    });
    material.userData.bloom = true;
    this.root.add(
      new Mesh(new PlaneGeometry(def.size.w, def.size.h), material),
    );
    this.update(0);
  }

  update(time: number): void {
    const ctx = this.context;
    if (!ctx || !this.texture) return;
    const settings = tuning.setPieces;
    const interval = Math.max(0.1, settings.boardIntervalS);
    const cycle = Math.floor(time / interval);
    const elapsed = time % interval;
    const flip = cycle > 0 && elapsed < settings.boardFlipS;
    const active = flip ? (cycle - 1) % this.rows.length : -1;
    const frame = flip ? Math.floor(elapsed * settings.boardChangesPerS) : -1;
    const key = active + '/' + frame;
    if (key === this.previousFrame) return;
    this.previousFrame = key;
    const w = ctx.canvas.width / this.columns,
      h = ctx.canvas.height / this.rows.length;
    ctx.fillStyle = '#070b10';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.font = 'bold ' + h * 0.78 + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    this.rows.forEach((row, r) => {
      for (let col = 0; col < this.columns; col++) {
        const x = col * w,
          y = r * h;
        ctx.fillStyle = '#182027';
        ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
        ctx.fillStyle = r % 2 ? '#fff1d6' : '#ffae1a';
        const letter =
          r === active
            ? alphabet[(cycle + frame * 7 + col * 13) % alphabet.length]!
            : (row[col] ?? '');
        ctx.fillText(letter, x + w / 2, y + h / 2, w * 0.88);
        ctx.fillStyle = '#0a1016';
        ctx.fillRect(x, y + h / 2, w, Math.max(1, h / 40));
      }
    });
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture?.dispose();
    disposeCityGroup(this.root);
  }
}
