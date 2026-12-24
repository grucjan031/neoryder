import {
  AdditiveBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { Color, Matrix4 } from 'three';
import { tuning } from '../../core/tuning';
import { signGlowFragment } from './resources';

/**
 * Miękkie plamy (pod lampami, wokół szyldów) jako jedna siatka instancji. Mieszanie jest addytywne
 * i bez zapisu głębi, więc kolejność rysowania nie zmienia obrazu, a plam bywa ponad sto na kadr.
 */
export class GlowQuads extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  /** Kolor (rgb) i krycie (a) plamy. */
  private readonly glow: InstancedBufferAttribute;

  constructor(name: string, colors: readonly Color[]) {
    const geometry = new PlaneGeometry(1, 1);
    const glow = new InstancedBufferAttribute(
      new Float32Array(Math.max(1, colors.length) * 4),
      4,
    );
    colors.forEach((color, i) => color.toArray(glow.array, i * 4));
    glow.setUsage(DynamicDrawUsage);
    geometry.setAttribute('glow', glow);
    const material = new ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec4 glow;
        varying vec2 vUv;
        varying vec4 vGlow;
        void main() {
          vUv = uv;
          vGlow = glow;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: signGlowFragment
        .replace(
          'uniform vec3 tint;',
          'varying vec4 vGlow;\n#define tint vGlow.rgb',
        )
        .replace('uniform float opacity;', '#define opacity vGlow.a'),
      uniforms: { power: { value: 1 }, edgeFade: { value: 0 } },
      transparent: true,
      blending: AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      // Plama leżąca dokładnie na podłodze: macierz instancji zaokrągla głębię inaczej niż podłoga.
      polygonOffset: true,
      polygonOffsetFactor: 0,
      polygonOffsetUnits: tuning.city.glowDepthUnits,
      toneMapped: false,
    });
    material.userData.bloom = false;
    super(geometry, material, colors.length);
    this.name = name;
    this.glow = glow;
    this.userData.noOutline = true;
    this.renderOrder = tuning.city.glowRenderOrder;
  }

  place(index: number, matrix: Matrix4): void {
    this.setMatrixAt(index, matrix);
    this.instanceMatrix.needsUpdate = true;
    this.boundingSphere = null;
  }

  setOpacity(index: number, opacity: number): void {
    const value = Math.fround(opacity);
    if (this.glow.getW(index) === value) return;
    this.glow.setW(index, value);
    this.glow.needsUpdate = true;
  }

  opacityAt(index: number): number {
    return this.glow.getW(index);
  }

  setProfile(power: number, edgeFade = 0): void {
    this.material.uniforms.power!.value = power;
    this.material.uniforms.edgeFade!.value = edgeFade;
  }
}
