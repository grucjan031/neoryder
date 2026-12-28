import {
  DepthTexture,
  DoubleSide,
  Frustum,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  Object3D,
  OrthographicCamera,
  SkinnedMesh,
  UnsignedIntType,
  Vector3,
  WebGLRenderTarget,
} from 'three';
import type {
  IUniform,
  Material,
  PerspectiveCamera,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';
import { tuning } from '../core/tuning';
import { drawKind, eachVisible } from './frameScene';
import { skipsOutline } from './noOutline';
import { getQuality } from './quality';

/** Kierunek do światła kluczowego sceny (`StyleLights.key`): cień zgadza się z jasnymi stronami brył. */
export const KEY_LIGHT_DIRECTION = new Vector3(6, 10, 4).normalize();
/** Zasięg mapy wzdłuż promienia światła (m) po obu stronach punktu skupienia. */
const DEPTH_RANGE_M = 40;
const NO_CHILDREN: Object3D[] = [];

/**
 * Siła cienia w kompozycji (0 = przebieg pominięty). Motywy bez powierzchni miasta (`white`),
 * kamera ortograficzna i jakość bez mapy cienia zostają bez zmian.
 */
export function keyShadowStrength(perspective = true): number {
  const k = tuning.keyShadow;
  if (!perspective || k.enabled <= 0) return 0;
  if (getQuality().keyShadowSize <= 0 || tuning.render.citySurfaceDetail <= 0)
    return 0;
  return Math.min(Math.max(k.strength, 0), 1);
}

/**
 * Wysokość, powyżej której nic nie rzuca cienia: sufit i wyższe piętra zasłoniłyby całe wnętrze.
 * Poziom trzyma się w miejscu, dopóki oko nie zmieni wysokości o `stepM` (skok, kucnięcie), a potem
 * dochodzi płynnie, żeby cienie ścian nie skakały.
 */
export class ShadowCeiling {
  private anchor = NaN;
  private level = NaN;

  update(eyeY: number, dt: number): number {
    const { aboveEyeM, stepM, followPerS } = tuning.keyShadow;
    if (Number.isNaN(this.anchor) || Math.abs(eyeY - this.anchor) > 8) {
      this.anchor = eyeY;
      this.level = eyeY + aboveEyeM;
    } else if (Math.abs(eyeY - this.anchor) > stepM) this.anchor = eyeY;
    const target = this.anchor + aboveEyeM;
    this.level += (target - this.level) * (1 - Math.exp(-followPerS * dt));
    return this.level;
  }
}

/** Fragment kompozycji: 1 = pełne światło kluczowe, 0 = powierzchnia w cieniu. */
export const keyShadowShader = /* glsl */ `
  uniform highp sampler2DShadow keyShadowMap;
  uniform mat4 keyShadowMatrix;
  uniform float keyShadowAmount;
  uniform vec3 keyShadowColor;
  uniform vec3 keyLightDir;
  /** x: przesunięcie wzdłuż normalnej (m), y: zapas głębi, z: promień rozmycia (teksele), w: bok teksela. */
  uniform vec4 keyShadowBias;

  float keyShade(vec3 world, vec3 normal) {
    float facing = dot(normal, keyLightDir);
    // Ściana odwrócona od światła nie ma czego stracić.
    float lit = smoothstep(0.02, 0.3, facing);
    if (lit <= 0.0) return 0.0;
    vec3 at = (keyShadowMatrix * vec4(world + normal * keyShadowBias.x, 1.0)).xyz;
    vec2 side = abs(at.xy - 0.5) * 2.0;
    float inside = 1.0 - smoothstep(0.82, 0.98, max(side.x, side.y));
    if (inside <= 0.0 || at.z >= 1.0) return 0.0;
    at.z -= keyShadowBias.y;
    float r = keyShadowBias.z * keyShadowBias.w;
    float open = texture(keyShadowMap, at) * 2.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982 + 0.39;
      open += texture(keyShadowMap, vec3(at.xy + vec2(cos(a), sin(a)) * r, at.z));
    }
    return (1.0 - open * 0.1) * lit * inside;
  }
`;

/** Mapa głębi widziana od strony światła kluczowego; jeden przebieg na klatkę wokół gracza. */
export class KeyShadowPass {
  private readonly target = new WebGLRenderTarget(1, 1, {
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
  });
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly frustum = new Frustum();
  private readonly seen = new Frustum();
  private readonly ceiling = new ShadowCeiling();
  private readonly cut: IUniform<number> = { value: 0 };
  private readonly materials = new Map<number, MeshDepthMaterial>();
  private readonly casters: Object3D[] = [];
  private readonly swapped: (Material | Material[])[] = [];
  private readonly nested: Object3D[][] = [];
  private readonly focus = new Vector3();
  private readonly forward = new Vector3();
  private readonly view = new Matrix4();
  readonly matrix = new Matrix4();

  constructor() {
    const depth = this.target.depthTexture!;
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    this.camera.up.set(0, 0, 1);
  }

  get texture(): Texture {
    return this.target.depthTexture!;
  }

  /** Bok teksela mapy w jej własnych współrzędnych (0..1). */
  get texel(): number {
    return 1 / this.target.width;
  }

  private material(kind: number): MeshDepthMaterial {
    let material = this.materials.get(kind);
    if (!material) {
      material = new MeshDepthMaterial({ side: DoubleSide });
      material.colorWrite = false;
      material.onBeforeCompile = (shader) => {
        shader.uniforms.shadowCutY = this.cut;
        shader.vertexShader = shader.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying float vCutY;',
          )
          .replace(
            '#include <project_vertex>',
            `#include <project_vertex>
  vec4 cutPosition = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    cutPosition = instanceMatrix * cutPosition;
  #endif
  vCutY = (modelMatrix * cutPosition).y;`,
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying float vCutY;\nuniform float shadowCutY;',
          )
          .replace(
            '#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nif (vCutY > shadowCutY) discard;',
          );
      };
      material.customProgramCacheKey = () => 'keyShadow';
      this.materials.set(kind, material);
    }
    return material;
  }

  /** Kwadrat mapy przesuwa się o całe teksele: brzegi cieni nie migoczą przy chodzeniu. */
  private place(cameraWorld: Matrix4, size: number): void {
    const { halfSizeM, aheadM } = tuning.keyShadow;
    const { camera, focus, forward } = this;
    forward.setFromMatrixColumn(cameraWorld, 2).negate();
    forward.y = 0;
    if (forward.lengthSq() > 1e-6) forward.normalize();
    focus.setFromMatrixPosition(cameraWorld).addScaledVector(forward, aheadM);
    camera.left = camera.bottom = -halfSizeM;
    camera.right = camera.top = halfSizeM;
    camera.near = 0;
    camera.far = DEPTH_RANGE_M * 2;
    camera.position.copy(KEY_LIGHT_DIRECTION);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    this.view.copy(camera.matrixWorld).setPosition(0, 0, 0);
    const texel = (halfSizeM * 2) / size;
    focus.applyMatrix4(this.view.invert());
    focus.x = Math.round(focus.x / texel) * texel;
    focus.y = Math.round(focus.y / texel) * texel;
    focus.applyMatrix4(this.view.invert());
    camera.position
      .copy(focus)
      .addScaledVector(KEY_LIGHT_DIRECTION, DEPTH_RANGE_M);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    this.matrix
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(
      this.view.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
  }

  render(
    renderer: WebGLRenderer,
    scene: Scene,
    eye: PerspectiveCamera,
    world: readonly Object3D[],
    dt: number,
  ): void {
    const cameraWorld = eye.matrixWorld;
    const size = Math.round(getQuality().keyShadowSize);
    this.target.setSize(size, size);
    this.place(cameraWorld, size);
    this.cut.value = this.ceiling.update(cameraWorld.elements[13]!, dt);
    this.seen.setFromProjectionMatrix(
      this.view.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse),
      eye.coordinateSystem,
      eye.reversedDepth,
    );
    const { casters, swapped, nested } = this;
    eachVisible(world, (object) => {
      if (castsKeyShadow(object, this.frustum, this.seen)) casters.push(object);
    });
    const children = scene.children;
    const override = scene.overrideMaterial;
    const background = scene.background;
    const matrixAuto = scene.matrixWorldAutoUpdate;
    const autoClear = renderer.autoClear;
    try {
      for (const caster of casters) {
        const mesh = caster as Mesh;
        swapped.push(mesh.material);
        mesh.material = this.material(drawKind(mesh));
        // Dzieci są na liście osobno, jeśli same rzucają cień.
        nested.push(mesh.children);
        mesh.children = NO_CHILDREN;
      }
      scene.overrideMaterial = null;
      scene.children = casters;
      scene.background = null;
      scene.matrixWorldAutoUpdate = false;
      renderer.setRenderTarget(this.target);
      renderer.autoClear = true;
      renderer.render(scene, this.camera);
    } finally {
      for (let i = 0; i < nested.length; i++) {
        (casters[i] as Mesh).material = swapped[i]!;
        casters[i]!.children = nested[i]!;
      }
      casters.length = swapped.length = nested.length = 0;
      scene.children = children;
      scene.overrideMaterial = override;
      scene.background = background;
      scene.matrixWorldAutoUpdate = matrixAuto;
      renderer.autoClear = autoClear;
    }
  }

  dispose(): void {
    this.target.dispose();
    for (const material of this.materials.values()) material.dispose();
  }
}

const solid = (material: Material): boolean =>
  !material.transparent && material.depthWrite && material.visible;

/**
 * Cień rzucają nieprzezroczyste siatki w zasięgu mapy. Wypadają efekty, listowie i to, co ma
 * `userData.noShadow` (lustra i woda robią w `onBeforeRender` zdjęcie sceny). Postacie poza kadrem
 * gracza też wypadają: rysowanie budzi ich animację (`NpcSleep`, `EnemyView`).
 */
export function castsKeyShadow(
  object: Object3D,
  frustum: Frustum,
  seen: Frustum = frustum,
): boolean {
  if (!(object instanceof Mesh) || object.userData.noShadow === true)
    return false;
  if (skipsOutline(object)) return false;
  const material = object.material as Material | Material[];
  if (!(Array.isArray(material) ? material.some(solid) : solid(material)))
    return false;
  if (!object.frustumCulled) return true;
  if (object instanceof SkinnedMesh && !object.intersectsFrustum(seen))
    return false;
  return object.intersectsFrustum(frustum);
}
