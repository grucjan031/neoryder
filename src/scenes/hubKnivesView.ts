import {
  CanvasTexture,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  RingGeometry,
  SRGBColorSpace,
} from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { KNIVES_PER_ROUND } from '../world/hubKnives';
import type { HubKnives, KnifeThrow } from '../world/hubKnives';
import type { HubPropTexts } from '../world/hubProps';

/** Płyta tablicy `kz_knife_chalk` w układzie tarczy: środek i rozmiar pola na napisy. */
const SLATE = { y: 1, z: -0.022, w: 0.88, h: 0.64 };
const CANVAS = { w: 704, h: 512 };
/** Czubek noża wchodzi w deskę na tyle metrów. */
const BITE_M = 0.03;

type BoardTexts = HubPropTexts['knives'];

/** Noże, znacznik celowania i kredowa tablica wyników. Układ lokalny: X w prawo, Z od tarczy do gracza. */
export class HubKnivesView {
  readonly root = new Group();
  private readonly knives: Group[] = [];
  private readonly marker: Mesh;
  private readonly slate: Mesh;
  private readonly canvas: HTMLCanvasElement | null = null;
  private readonly texture: CanvasTexture | null = null;
  private drawn = -1;

  constructor(
    private readonly sim: HubKnives,
    private readonly t: Tuning['hub'],
    private readonly texts: BoardTexts,
  ) {
    this.root.name = 'hub-knives';
    this.root.position.set(sim.center.x, sim.center.y, sim.center.z);
    this.root.rotation.y = Math.PI / 2;
    for (let i = 0; i < KNIVES_PER_ROUND; i++) {
      const knife = new Group();
      knife.visible = false;
      knife.scale.setScalar(t.knifeScale);
      this.knives.push(knife);
      this.root.add(knife);
    }
    this.marker = new Mesh(
      new RingGeometry(0.026, 0.037, 24),
      new MeshBasicMaterial({
        color: t.knifeMarkerColor,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.marker.position.z = 0.012;
    this.marker.userData.noOutline = true;
    if (typeof document !== 'undefined') {
      this.canvas = document.createElement('canvas');
      this.canvas.width = CANVAS.w;
      this.canvas.height = CANVAS.h;
      this.texture = new CanvasTexture(this.canvas);
      this.texture.colorSpace = SRGBColorSpace;
      this.texture.anisotropy = 4;
    }
    this.slate = new Mesh(
      new PlaneGeometry(SLATE.w, SLATE.h),
      new MeshBasicMaterial({
        map: this.texture,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.slate.position.set(0, SLATE.y, SLATE.z);
    this.slate.userData.noOutline = true;
    this.root.add(this.marker, this.slate);
  }

  async load(): Promise<void> {
    const models = await Promise.all(
      this.knives.map(() => cloneCityModel('kz_throw_knife')),
    );
    models.forEach((model, i) => model && this.knives[i]!.add(model));
  }

  /** `aim` = punkt, w który poleciałby nóż; `null` chowa znacznik. */
  update(alpha: number, aim: { u: number; v: number } | null): void {
    this.marker.visible = aim !== null && this.sim.ready;
    if (aim) this.marker.position.set(aim.u, aim.v, this.marker.position.z);
    this.knives.forEach((node, i) => {
      const knife = this.sim.throws[i];
      node.visible = knife !== undefined;
      if (knife) this.place(node, knife, alpha);
    });
    if (this.drawn !== this.sim.revision) {
      this.drawn = this.sim.revision;
      this.draw();
    }
  }

  private place(node: Group, knife: KnifeThrow, alpha: number): void {
    const { t } = this;
    const age = MathUtils.lerp(knife.previousAgeS, knife.ageS, alpha);
    const p = Math.min(1, age / t.knifeFlightS);
    const { from, u, v } = knife;
    node.position.set(
      MathUtils.lerp(from.u, u, p),
      MathUtils.lerp(from.v, v, p) + Math.sin(p * Math.PI) * t.knifeArcM,
      MathUtils.lerp(from.w, -BITE_M, p),
    );
    node.rotation.set(
      t.knifeDroopRad - (1 - p) * Math.PI * 2 * t.knifeTurns,
      0,
      knife.roll,
    );
    if (p < 1 || knife.score) return;
    // Pudło: nóż odbija się od muru i zostaje na podłodze pod filarem.
    const fall = age - t.knifeFlightS;
    const floor = -this.sim.center.y;
    const y = v - 0.5 * t.knifeFallMS2 * fall * fall;
    const landedS = Math.sqrt((2 * Math.max(0, v - floor)) / t.knifeFallMS2);
    const slide = Math.min(fall, landedS);
    node.position.set(u, Math.max(floor, y), 0.1 + slide * t.knifeBounceMS);
    if (y > floor) node.rotation.set(fall * 14, 0, knife.roll);
    else node.rotation.set(0, knife.roll * 6, 0);
  }

  private draw(): void {
    const context = this.canvas?.getContext('2d');
    if (!context || !this.texture) return;
    const { title, rows, you, round } = this.texts;
    const { sim } = this;
    context.clearRect(0, 0, CANVAS.w, CANVAS.h);
    context.textBaseline = 'middle';
    const chalk = (
      text: string,
      x: number,
      y: number,
      px: number,
      color: string,
      align: CanvasTextAlign = 'left',
    ): void => {
      context.font = `700 ${px}px "Segoe Print", "Comic Sans MS", Rajdhani, sans-serif`;
      context.textAlign = align;
      context.fillStyle = color;
      context.fillText(text, x, y);
    };
    chalk(title, CANVAS.w / 2, 46, 54, '#ffcf6b', 'center');
    context.fillStyle = 'rgba(241,232,208,0.5)';
    context.fillRect(40, 84, CANVAS.w - 80, 4);
    // Własny rekord wchodzi na listę na swoje miejsce.
    const list = [...rows.map((row) => ({ ...row, own: false }))];
    if (sim.best > 0) list.push({ name: you, score: sim.best, own: true });
    list.sort((a, b) => b.score - a.score || Number(a.own) - Number(b.own));
    list.slice(0, 5).forEach(({ name, score, own }, i) => {
      const y = 122 + i * 54;
      const color = own ? '#ffcf6b' : '#e9e2cf';
      chalk(`${i + 1}. ${name}`, 52, y, 40, color);
      chalk(String(score), CANVAS.w - 52, y, 40, color, 'right');
    });
    context.fillStyle = 'rgba(241,232,208,0.5)';
    context.fillRect(40, 396, CANVAS.w - 80, 4);
    const marks = Array.from({ length: KNIVES_PER_ROUND }, (_, i) =>
      sim.landed[i] ? String(sim.landed[i].score) : '·',
    );
    chalk(`${round}  ${marks.join('  ')}`, 52, 448, 40, '#cfe0c2');
    chalk(`= ${sim.total}`, CANVAS.w - 52, 448, 44, '#cfe0c2', 'right');
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const mesh of [this.marker, this.slate]) {
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
    }
    this.texture?.dispose();
  }
}
