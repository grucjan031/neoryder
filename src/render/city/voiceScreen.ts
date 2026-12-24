import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';
import { tuning } from '../../core/tuning';
import texts from '../../data/ui/modelVoice.pl.json';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { getPowerLevel } from '../powerLevel';
import { ModelVoice } from './modelVoice';
import { disposeCityGroup } from './resources';

type Definition = Extract<SetPieceDefinition, { kind: 'voiceScreen' }>;
const W = 1024,
  H = 320,
  FONT = 'Rajdhani, "Segoe UI", sans-serif';

/** Podział tokenów na wiersze o szerokości `width`; `measure` mierzy tekst w pikselach. */
export function wrapTokens(
  tokens: readonly string[],
  width: number,
  measure: (text: string) => number,
): string[][] {
  const rows: string[][] = [[]];
  let used = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const row = rows.at(-1)!;
    if (/^\s/.test(token) && row.length) {
      // Nowe słowo: czy zmieści się w całości?
      let word = token;
      for (let j = i + 1; j < tokens.length && !/^\s/.test(tokens[j]!); j++)
        word += tokens[j]!;
      if (used + measure(word) > width) {
        rows.push([token.trimStart()]);
        used = measure(token.trimStart());
        continue;
      }
    }
    row.push(token);
    used += measure(token);
  }
  return rows;
}

/**
 * Wszystkie ekrany mapy, na których mówi model: jedno płótno i jeden materiał,
 * bo model mówi w całym budynku to samo.
 */
export class VoiceScreens {
  readonly root = new Group();
  readonly voice: ModelVoice;
  private readonly texture?: CanvasTexture;
  private readonly context?: CanvasRenderingContext2D;
  private readonly material: MeshBasicMaterial;
  private drawn = -1;
  private waitS = 0;
  private timeS = 0;

  constructor(defs: readonly Definition[], seed: string) {
    this.root.name = 'voice-screens';
    this.voice = new ModelVoice(seed);
    const canvas =
      typeof document === 'undefined'
        ? undefined
        : document.createElement('canvas');
    if (canvas) {
      canvas.width = W;
      canvas.height = H;
      const context = canvas.getContext('2d');
      if (context) {
        this.context = context;
        this.texture = new CanvasTexture(canvas);
        this.texture.colorSpace = SRGBColorSpace;
        this.texture.anisotropy = 4;
      }
    }
    this.material = new MeshBasicMaterial({
      map: this.texture ?? null,
      color: this.texture ? 0xffffff : 0x131a20,
      toneMapped: false,
    });
    this.material.userData.bloom = true;
    for (const def of defs) {
      const mesh = new Mesh(
        new PlaneGeometry(def.size.w, def.size.h),
        this.material,
      );
      mesh.position.copy(def.position);
      mesh.rotation.y = def.yaw ?? 0;
      // Węższy ekran pokazuje cały kadr: proporcje tekstury trzyma generator mapy.
      this.root.add(mesh);
    }
    this.draw();
  }

  update(dt: number): void {
    this.timeS += dt;
    this.voice.update(dt);
    this.material.color.setScalar(getPowerLevel());
    this.waitS -= dt;
    if (this.waitS > 0 || this.drawn === this.voice.revision) return;
    this.waitS = 1 / Math.max(1, tuning.modelVoice.redrawHz);
    this.draw();
  }

  private draw(): void {
    const ctx = this.context;
    this.drawn = this.voice.revision;
    if (!ctx || !this.texture) return;
    ctx.fillStyle = '#080c16';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#3a2f6e';
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `600 34px ${FONT}`;
    ctx.fillStyle = '#8a5cff';
    ctx.fillText(texts.name, 34, 42);
    ctx.fillStyle = '#7a5a22';
    ctx.textAlign = 'right';
    const count = 48_213_990 + Math.floor(this.timeS * 7919);
    ctx.fillText(
      `${texts.status} ${count.toLocaleString('pl-PL')}`,
      W - 34,
      42,
    );
    ctx.textAlign = 'left';
    const { tokens, shown } = this.voice;
    let size = 74;
    let rows: string[][] = [];
    const measure = (text: string) => ctx.measureText(text).width;
    for (; size > 40; size -= 6) {
      ctx.font = `600 ${size}px ${FONT}`;
      rows = wrapTokens(tokens, W - 90, measure);
      if (rows.length * size * 1.08 < H - 90) break;
    }
    let index = 0;
    const top = 74 + (H - 96 - rows.length * size * 1.05) / 2 + size / 2;
    rows.forEach((row, r) => {
      let x = 40;
      const y = top + r * size * 1.05;
      for (const token of row) {
        const width = measure(token);
        if (index < shown) {
          const last = index === shown - 1 && shown < tokens.length;
          if (last) {
            ctx.fillStyle = '#ffae1a';
            ctx.fillRect(x, y - size * 0.44, width, size * 0.88);
          }
          ctx.fillStyle = last ? '#080c16' : '#fff1d6';
          ctx.fillText(token, x, y);
        }
        x += width;
        index++;
      }
    });
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture?.dispose();
    disposeCityGroup(this.root);
  }
}
