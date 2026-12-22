import {
  AdditiveBlending,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  CanvasTexture,
  CylinderGeometry,
} from 'three';
import type { Object3D } from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { NIGHT_TRAIN_TRACK } from '../world/hubNightTrain';
import type { HubNightTrain } from '../world/hubNightTrain';

/** Punkty modelu `kz_draisine`: oś dźwigni i środek klosza latarni. */
const LEVER_Y = 1.12;
const LAMP = { x: -1.34, y: 1.415, z: 0.5 };

export function radialTexture(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  // Spadek z kwadratem odległości, bez widocznego brzegu.
  for (let i = 0; i <= 8; i++)
    gradient.addColorStop(i / 8, `rgba(255,255,255,${0.8 * (1 - i / 8) ** 3})`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}

/** Widok nocnej drezyny. Latarnia to poświata bez źródła światła, więc nie zmienia liczby lamp. */
export class HubNightTrainView {
  readonly root = new Group();
  private lever: Object3D | null = null;
  private readonly flame: MeshBasicMaterial;
  private readonly glow: SpriteMaterial;
  private readonly bulb: Mesh;
  private readonly color: Color;

  constructor(
    private readonly train: HubNightTrain,
    private readonly t: Tuning['hub'],
  ) {
    this.root.name = 'hub-night-train';
    this.root.position.set(0, NIGHT_TRAIN_TRACK.y, NIGHT_TRAIN_TRACK.z);
    this.root.visible = false;
    this.color = new Color(t.nightTrainLanternColor);
    this.flame = new MeshBasicMaterial({ color: 0x000000 });
    this.bulb = new Mesh(
      new CylinderGeometry(0.063, 0.063, 0.15, 12),
      this.flame,
    );
    this.bulb.position.set(LAMP.x, LAMP.y, LAMP.z);
    this.bulb.userData.noOutline = true;
    this.glow = new SpriteMaterial({
      map: radialTexture(),
      color: this.color,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const halo = new Sprite(this.glow);
    halo.position.copy(this.bulb.position);
    halo.scale.setScalar(t.nightTrainGlowM);
    halo.userData.noOutline = true;
    this.root.add(this.bulb, halo);
  }

  async load(): Promise<void> {
    const [body, lever] = await Promise.all([
      cloneCityModel('kz_draisine'),
      cloneCityModel('kz_draisine_lever'),
    ]);
    if (body) this.root.add(body);
    if (lever) {
      lever.position.y = LEVER_Y;
      this.root.add(lever);
      this.lever = lever;
    }
  }

  update(alpha: number): void {
    this.root.visible = this.train.active;
    if (!this.root.visible) return;
    const { x, previousX, lantern } = this.train;
    this.root.position.x = previousX + (x - previousX) * alpha;
    if (this.lever)
      this.lever.rotation.z =
        this.t.nightTrainLeverRad *
        Math.sin(this.root.position.x * this.t.nightTrainLeverRadPerM);
    this.flame.color.copy(this.color).multiplyScalar(lantern);
    this.bulb.visible = lantern > 0;
    this.glow.opacity = lantern;
  }

  dispose(): void {
    this.bulb.geometry.dispose();
    this.flame.dispose();
    this.glow.map?.dispose();
    this.glow.dispose();
  }
}
