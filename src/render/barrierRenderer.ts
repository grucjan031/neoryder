import { Group, Mesh, SphereGeometry } from 'three';
import type { ShaderMaterial, Vector3, Vector4 } from 'three';
import type { BarrierPower } from '../combat/powers/barrier';
import { loadSettings } from '../core/save';
import type { Tuning } from '../core/tuning';
import type { CameraPose } from '../player/fpsCamera';
import { frameStep } from './frameClock';
import { getLiteFx } from './fxMode';
import { WarmShow } from './warmShow';
import { DOME_RIPPLES, domeMaterial } from './spells/spellMaterials';

const GROW_S = 0.35;
const FADE_S = 0.22;
/** Tyle przed końcem kopuła zaczyna migać. */
const ENDING_S = 0.9;

/** Kopuła Bariery wokół gracza; faluje tam, gdzie zatrzymała pocisk. */
export class BarrierRenderer {
  readonly root = new Group();
  private readonly material: ShaderMaterial = domeMaterial();
  private readonly mesh = new Mesh(
    new SphereGeometry(1, 64, 40),
    this.material,
  );
  private readonly warm = new WarmShow();
  private time = 0;
  private age = 0;
  private fade = 0;
  private lastStep = 0;

  constructor(private readonly tuning: Tuning) {
    this.mesh.name = 'barrier-dome';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noOutline = true;
    this.mesh.userData.vfxPool = true;
    this.mesh.renderOrder = 1;
    this.root.add(this.mesh);
    this.root.visible = false;
  }

  /** Odsłania kopułę na czas rozgrzewki shaderów; tylko gdy gracz ma Barierę. */
  prepare(): void {
    this.warm.show(this.root);
  }

  /** Zegar animacji: czas klatki (s), nie zegar ścienny. */
  advance(frameDt: number): void {
    this.lastStep = frameStep(frameDt);
    this.time += this.lastStep;
  }

  render(power: BarrierPower, pose: CameraPose): void {
    if (this.warm.active) {
      if (this.lastStep <= 0) return;
      this.warm.hide();
    }
    if (power.active) {
      if (this.fade <= 0) this.age = 0;
      this.age += this.lastStep;
      this.fade = 1;
    } else this.fade = Math.max(0, this.fade - this.lastStep / FADE_S);
    this.lastStep = 0;
    this.root.visible = this.fade > 0;
    if (!this.root.visible) return;
    const { eyeHeight, capsuleHeight } = this.tuning.player;
    const { x, y, z } = pose.position;
    this.root.position.set(x, y - eyeHeight + capsuleHeight / 2, z);
    // Gasnąca kopuła jeszcze się rozszerza, zamiast znikać w miejscu.
    this.mesh.scale.setScalar(power.def.radiusM * (1 + (1 - this.fade) * 0.12));
    const u = this.material.uniforms;
    u.uTime!.value = this.time;
    u.uGrow!.value = Math.min(1, this.age / GROW_S);
    u.uRadius!.value = power.def.radiusM;
    u.uCells!.value = this.tuning.vfx.barrierLatticeCells;
    u.uReflect!.value = power.def.reflect ? 1 : 0;
    u.uEnding!.value =
      power.active && power.remaining < ENDING_S && loadSettings().flashes
        ? 1
        : 0;
    // Po rozłożeniu siatka blednie, żeby nie przesłaniać walki; uderzenia nadal ją rozjaśniają.
    const settled = 1 - 0.45 * Math.min(1, Math.max(0, this.age - 0.5) / 0.5);
    u.uOpacity!.value =
      settled *
      this.tuning.vfx.barrierLatticeOpacity *
      this.fade *
      (getLiteFx() ? 0.7 : 1);
    u.uCos!.value =
      power.def.arcDeg >= 360
        ? -1
        : Math.cos((power.def.arcDeg * Math.PI) / 360);
    (u.uDir!.value as Vector3).set(
      -Math.sin(pose.yaw) * Math.cos(pose.pitch),
      Math.sin(pose.pitch),
      -Math.cos(pose.yaw) * Math.cos(pose.pitch),
    );
    const ripples = u.uRipples!.value as Vector4[];
    for (let i = 0; i < DOME_RIPPLES; i++) {
      const ripple = power.ripples[i];
      if (ripple)
        ripples[i]!.set(
          ripple.dir.x,
          ripple.dir.y,
          ripple.dir.z,
          Math.max(0, 1 - ripple.ageS / 0.5),
        );
      else ripples[i]!.w = 0;
    }
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
