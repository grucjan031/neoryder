import {
  AdditiveBlending,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import type { Camera, Color } from 'three';
import { tuning } from '../../core/tuning';
import { signGlowFragment } from './resources';

const modelView = new Matrix4();

/**
 * Miękkie plamy (pod lampami, wokół szyldów) jako jedna siatka instancji. Mieszanie jest addytywne
 * i bez zapisu głębi, więc kolejność rysowania nie zmienia obrazu, a plam bywa ponad sto na kadr.
 */
export class GlowQuads extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  /** Kolor (rgb) i krycie (a) plamy. */
  private readonly glow: InstancedBufferAttribute;
  /** Macierze model-widok dla `viewCamera`. */
  private readonly views: InstancedBufferAttribute;
  private viewCamera?: Camera;
  /** Położenia w pełnej precyzji; `instanceMatrix` jest już zaokrąglona do 32 bitów. */
  private readonly placed: Matrix4[] = [];

  constructor(name: string, colors: readonly Color[]) {
    const geometry = new PlaneGeometry(1, 1);
    const glow = new InstancedBufferAttribute(
      new Float32Array(Math.max(1, colors.length) * 4),
      4,
    );
    colors.forEach((color, i) => color.toArray(glow.array, i * 4));
    glow.setUsage(DynamicDrawUsage);
    geometry.setAttribute('glow', glow);
    const views = new InstancedBufferAttribute(
      new Float32Array(Math.max(1, colors.length) * 16),
      16,
    );
    views.setUsage(DynamicDrawUsage);
    geometry.setAttribute('glowView', views);
    const material = new ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute vec4 glow;
        attribute mat4 glowView;
        uniform bool ownView;
        varying vec2 vUv;
        varying vec4 vGlow;
        void main() {
          vUv = uv;
          vGlow = glow;
          mat4 view = ownView ? glowView : modelViewMatrix * instanceMatrix;
          gl_Position = projectionMatrix * view * vec4(position, 1.0);
        }
      `,
      fragmentShader: signGlowFragment
        .replace(
          'uniform vec3 tint;',
          'varying vec4 vGlow;\n#define tint vGlow.rgb',
        )
        .replace('uniform float opacity;', '#define opacity vGlow.a'),
      uniforms: {
        power: { value: 1 },
        edgeFade: { value: 0 },
        ownView: { value: false },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false,
    });
    material.userData.bloom = false;
    super(geometry, material, colors.length);
    this.name = name;
    this.glow = glow;
    this.views = views;
    this.userData.noOutline = true;
    this.renderOrder = tuning.city.glowRenderOrder;
  }

  /**
   * Plama leży często dokładnie w płaszczyźnie podłogi i o jej widoczności decyduje ostatni bit głębi.
   * Mnożenie macierzy na karcie zaokrągla go inaczej (migające pasy), więc liczy je procesor,
   * jak dla osobnych siatek. Woła `FrameScene` z kamerą klatki; inne kamery (sondy) liczą na karcie.
   */
  prepareView(camera: Camera): void {
    this.viewCamera = camera;
    this.placed.forEach((matrix, i) =>
      modelView
        .multiplyMatrices(this.matrixWorld, matrix)
        .premultiply(camera.matrixWorldInverse)
        .toArray(this.views.array, i * 16),
    );
    this.views.needsUpdate = true;
  }

  override onBeforeRender = (
    _renderer: unknown,
    _scene: unknown,
    camera: Camera,
  ): void => {
    const { ownView } = this.material.uniforms;
    const own = camera === this.viewCamera;
    if (ownView!.value === own) return;
    ownView!.value = own;
    this.material.uniformsNeedUpdate = true;
  };

  place(index: number, matrix: Matrix4): void {
    (this.placed[index] ??= new Matrix4()).copy(matrix);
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
