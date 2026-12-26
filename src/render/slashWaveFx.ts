import {
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LinearFilter,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SRGBColorSpace,
} from 'three';
import type { BladeView } from '../combat/melee/plasmaBlade';
import type { Tuning } from '../core/tuning';
import bladeGlow from '../data/render/bladeGlow.json';
import { fppGlowMaterial, fppImpactMaterial, markGlow } from './fppMaterials';

const CENTER_HEIGHT_M = 0.35;
const INNER_CURVE_M = 0.07;
const SWING_ROLL_RAD = 0.4;
const START_DEPTH_M = 0.8;
const TRAIL_GAP_M = 0.25;
const LAYER_OPACITIES = [1, 0.5, 0.25, 0.12];
const RANGE_FADE = 0.2;
const IMPACT_INSET_M = 0.04;
const CONTRAST_OPACITY = 0.55;

function crescentGeometry(): BufferGeometry {
  const segments = 48;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const x = u - 0.5;
    const height = 1 - 4 * x * x;
    positions.push(
      x,
      CENTER_HEIGHT_M * height,
      0,
      x,
      INNER_CURVE_M * height,
      0,
    );
    uvs.push(u, 0, u, 1);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function edgeGradient(
  glow = bladeGlow.outer,
  center = bladeGlow.core,
): DataTexture {
  const rows = 128;
  const data = new Uint8Array(rows * 4);
  const cyan = new Color(glow);
  const core = new Color(center);
  const tint = new Color();
  for (let i = 0; i < rows; i++) {
    const v = i / (rows - 1);
    const rgb = tint.lerpColors(core, cyan, MathUtils.smoothstep(v, 0.12, 0.3));
    const hex = rgb.getHex(SRGBColorSpace);
    const j = i * 4;
    data[j] = hex >> 16;
    data[j + 1] = (hex >> 8) & 255;
    data[j + 2] = hex & 255;
    data[j + 3] = Math.round(
      255 *
        MathUtils.smoothstep(v, 0, 0.1) *
        (1 - MathUtils.smoothstep(v, 0.12, 1)),
    );
  }
  const texture = new DataTexture(data, 1, rows);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Jedna fala na gracza. Półksiężyc, smuga i błysk są tworzone przy starcie sceny. */
export class SlashWaveFx {
  readonly root = new Group();
  private readonly arc = new Group();
  private readonly geometry = crescentGeometry();
  private gradient = edgeGradient();
  setColors(glow = bladeGlow.outer, core = bladeGlow.core) {
    this.gradient.dispose();
    this.gradient = edgeGradient(glow, core);
    this.contrast.material.map = this.gradient;
    this.contrast.material.color.set(glow);
    for (const layer of this.layers) layer.material.map = this.gradient;
    this.impact.material.color.set(glow);
  }
  private readonly contrast = new Mesh(
    this.geometry,
    new MeshBasicMaterial({
      color: bladeGlow.outer,
      map: this.gradient,
      side: DoubleSide,
      forceSinglePass: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  private readonly layers = LAYER_OPACITIES.map((_, i) => {
    const material = fppGlowMaterial('#ffffff', 0, this.gradient);
    material.side = DoubleSide;
    material.forceSinglePass = true;
    const mesh = new Mesh(this.geometry, material);
    mesh.name = i === 0 ? 'slashWave' : `slashWaveTrail${i}`;
    mesh.position.z = -i * TRAIL_GAP_M;
    mesh.renderOrder = 6 - i;
    this.arc.add(mesh);
    return mesh;
  });
  private readonly impact = new Sprite(fppImpactMaterial(bladeGlow.outer));

  constructor() {
    this.root.visible = false;
    // Sama emisja traci kolor na jasnym tle strzelnicy.
    this.contrast.renderOrder = 2;
    this.arc.add(this.contrast);
    this.impact.name = 'slashWaveImpact';
    this.impact.renderOrder = 7;
    this.root.add(this.arc, this.impact);
    markGlow(this.root);
  }

  render(wave: BladeView['wave'], alpha: number, tuning: Tuning): void {
    this.root.visible = wave !== undefined;
    if (!wave) return;

    const { previous, position, dir, width, impactAgeS } = wave;
    const atWall = impactAgeS !== null;
    const remaining = atWall
      ? wave.remainingM
      : MathUtils.lerp(wave.previousRemainingM, wave.remainingM, alpha);
    const distance = wave.rangeM - remaining;
    const rangeOpacity = MathUtils.clamp(
      remaining / (wave.rangeM * RANGE_FADE),
      0,
      1,
    );
    const wallOpacity = atWall
      ? MathUtils.clamp(
          1 - impactAgeS / Math.max(tuning.vfx.hitFlashS, Number.EPSILON),
          0,
          1,
        )
      : 1;
    const lead = atWall
      ? -IMPACT_INSET_M
      : Math.max(0, START_DEPTH_M - distance);
    this.arc.position.set(
      (atWall ? position.x : MathUtils.lerp(previous.x, position.x, alpha)) +
        dir.x * lead,
      (atWall ? position.y : MathUtils.lerp(previous.y, position.y, alpha)) +
        dir.y * lead,
      (atWall ? position.z : MathUtils.lerp(previous.z, position.z, alpha)) +
        dir.z * lead,
    );
    const p = this.arc.position;
    this.arc.lookAt(p.x + dir.x, p.y + dir.y, p.z + dir.z);
    this.arc.rotateZ(SWING_ROLL_RAD);
    const headOpacity = rangeOpacity * wallOpacity;
    const showArc = headOpacity > 0 && (!atWall || distance >= START_DEPTH_M);
    this.contrast.visible = showArc;
    this.contrast.scale.x = width;
    this.contrast.material.opacity = headOpacity * CONTRAST_OPACITY;
    for (let i = 0; i < this.layers.length; i++) {
      const mesh = this.layers[i]!;
      const emergence =
        i === 0
          ? 1
          : MathUtils.smoothstep(
              distance - i * TRAIL_GAP_M,
              START_DEPTH_M,
              START_DEPTH_M + TRAIL_GAP_M,
            );
      mesh.material.opacity = headOpacity * LAYER_OPACITIES[i]! * emergence;
      mesh.visible = showArc && mesh.material.opacity > 0;
      mesh.scale.x = width;
    }
    this.impact.visible = atWall && wallOpacity > 0;
    if (this.impact.visible) {
      this.impact.position.copy(p);
      const size = tuning.vfx.hitFlashStarSizeM * (2 - wallOpacity);
      this.impact.scale.set(size, size, 1);
      this.impact.material.opacity = wallOpacity ** 2;
    }
  }

  dispose(): void {
    this.geometry.dispose();
    this.gradient.dispose();
    this.contrast.material.dispose();
    for (const mesh of this.layers) mesh.material.dispose();
    this.impact.material.dispose();
    this.root.removeFromParent();
  }
}
