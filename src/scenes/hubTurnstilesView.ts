import {
  CanvasTexture,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import type { BufferGeometry } from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { batchStaticGeometry } from '../render/staticBatch';
import type { HubTurnstiles } from '../world/hubTurnstiles';
import type { HubPropTexts } from '../world/hubProps';

/** Tafla licznika na bramie `kz_entry_gantry`: płaszczyzny ±X, wysokość środka i rozmiar (m). */
const BOARD = { x: 0.206, y: 2.9, w: 2.6, h: 0.62 };
const CANVAS = { w: 1040, h: 248 };
/** Oś trójnogu `kz_entry_rotor` nad jego spodem i głowica słupka `kz_entry_pedestal`. */
const ROTOR = { hubY: 0.437, y: 0.86, z: 0.17 };

export interface TurnstileCounts {
  out: number;
  back: number;
}

/** Trójnogi bramek i tablica nad nimi: kto wyszedł, kto wrócił, ile przejść od wejścia. */
export class HubTurnstilesView {
  readonly root = new Group();
  private readonly rotors: Group[] = [];
  private readonly boards: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private readonly canvas: HTMLCanvasElement | null = null;
  private readonly texture: CanvasTexture | null = null;
  private readonly geometries = new Set<BufferGeometry>();
  private drawn = -1;

  constructor(
    private readonly sim: HubTurnstiles,
    gantry: { x: number; y: number; z: number },
    private readonly counts: TurnstileCounts,
    private readonly texts: HubPropTexts['turnstiles'],
    private readonly t: Tuning['hub'],
  ) {
    this.root.name = 'hub-turnstiles';
    for (const { x, y, z } of sim.gates) {
      const rotor = new Group();
      rotor.position.set(x, y + ROTOR.y, z + ROTOR.z);
      this.rotors.push(rotor);
      this.root.add(rotor);
    }
    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = CANVAS.w;
      this.canvas.height = CANVAS.h;
      this.texture = new CanvasTexture(this.canvas);
      this.texture.colorSpace = SRGBColorSpace;
      this.texture.anisotropy = 4;
    }
    const material = new MeshBasicMaterial({
      map: this.texture,
      toneMapped: false,
    });
    for (const side of [-1, 1]) {
      const board = new Mesh(new PlaneGeometry(BOARD.w, BOARD.h), material);
      board.position.set(
        gantry.x + side * BOARD.x,
        gantry.y + BOARD.y,
        gantry.z,
      );
      board.rotation.y = (side * Math.PI) / 2;
      board.userData.noOutline = true;
      this.boards.push(board);
      this.root.add(board);
    }
    this.update(1);
  }

  async load(): Promise<void> {
    const models = await Promise.all(
      this.rotors.map(() => cloneCityModel('kz_entry_rotor')),
    );
    models.forEach((model, i) => {
      if (!model) return;
      model.position.y = -ROTOR.hubY;
      batchStaticGeometry(model, this.geometries);
      this.rotors[i]!.add(model);
    });
  }

  update(alpha: number): void {
    const { sim } = this;
    this.rotors.forEach((rotor, i) => {
      rotor.rotation.z = MathUtils.lerp(
        sim.previousAngle[i]!,
        sim.angle[i]!,
        alpha,
      );
    });
    if (this.drawn === sim.passes) return;
    this.drawn = sim.passes;
    this.draw();
  }

  /** Cyfry na osobnych klapkach, jak na dworcowej tablicy. */
  private draw(): void {
    const c = this.canvas?.getContext('2d');
    if (!c || !this.texture) return;
    const { texts, counts, sim } = this;
    c.fillStyle = '#070a14';
    c.fillRect(0, 0, CANVAS.w, CANVAS.h);
    c.textBaseline = 'middle';
    const column = CANVAS.w / 3;
    const cells = [
      [texts.out, counts.out, this.t.turnstileColors.out],
      [texts.back, counts.back, this.t.turnstileColors.back],
      [texts.passes, sim.passes, this.t.turnstileColors.passes],
    ] as const;
    cells.forEach(([label, value, color], i) => {
      const center = column * (i + 0.5);
      c.textAlign = 'center';
      c.font = '700 40px Rajdhani, "Segoe UI", sans-serif';
      c.fillStyle = color;
      c.fillText(label, center, 44, column - 30);
      const digits = String(value).padStart(3, '0');
      const w = Math.min(84, (column - 40) / digits.length);
      const left = center - (w * digits.length) / 2;
      [...digits].forEach((digit, k) => {
        const x = left + k * w;
        c.fillStyle = '#161c33';
        c.fillRect(x + 4, 80, w - 8, 140);
        c.font = '700 128px "Share Tech Mono", Consolas, monospace';
        c.fillStyle = '#fff1d6';
        c.fillText(digit, x + w / 2, 156, w - 10);
        c.fillStyle = '#070a14';
        c.fillRect(x + 4, 148, w - 8, 4);
      });
    });
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture?.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const board of this.boards) board.geometry.dispose();
    this.boards[0]?.material.dispose();
  }
}
