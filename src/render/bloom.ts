import {
  Color,
  Material,
  HalfFloatType,
  MeshBasicMaterial,
  NoBlending,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
} from 'three';
import type {
  Mesh,
  Object3D,
  PerspectiveCamera,
  OrthographicCamera,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';
import { tuning } from '../core/tuning';
import { getQuality, getResolutionScale } from './quality';
import { FullscreenPass, fullscreenVertex } from './fullscreen';
import { drawKind, eachVisible, oneMaterial } from './frameScene';
import { renderWithViewmodel, VIEWMODEL_LAYER } from './viewmodelLayer';
import type { PassLists } from './viewmodelLayer';
import { frameProfiler } from './frameProfiler';
import type { FrameStage } from './frameProfiler';

/** Maska w 1/2 rozdzielczości bufora, rozmycie w 1/4. */
const MASK_SCALE = 0.5;
const BLUR_SCALE = 0.25;

type Unlit = Material & { color?: Color };

function isEmissiveOne(material: Material): boolean {
  // Jawna flaga ma pierwszeństwo (materiały neonów z rejestru i ich klony).
  const flag: unknown = material.userData.bloom;
  if (typeof flag === 'boolean') return flag;
  const unlit = material as Unlit;
  const unlitKind =
    'isMeshBasicMaterial' in material ||
    'isLineBasicMaterial' in material ||
    'isSpriteMaterial' in material ||
    'isPointsMaterial' in material;
  if (!unlitKind || !unlit.color) return false;
  const { r, g, b } = unlit.color;
  // Nasycony materiał unlit to neon; biel, szarość i czerń nie świecą.
  return Math.max(r, g, b) - Math.min(r, g, b) > 0.5;
}

export function isEmissive(material: Material | Material[]): boolean {
  return Array.isArray(material)
    ? material.some(isEmissiveOne)
    : isEmissiveOne(material);
}

/** Pozycja listy rysowania renderera (Three.js nie eksportuje tego typu). */
interface DrawItem {
  id: number;
  groupOrder: number;
  renderOrder: number;
  material: Material;
  z: number;
}

export function emissionOf(source: Material): Material | null {
  const emission: unknown = source.userData.bloomMaterial;
  if (emission instanceof Material) return emission;
  return isEmissiveOne(source) ? source : null;
}

/** Przezroczysty lub niezapisujący głębi, nieemisyjny: nie może zasłaniać neonów w masce. */
export function isSeeThrough(material: Material): boolean {
  if (material.userData.bloomMaterial instanceof Material) return false;
  if (isEmissiveOne(material)) return false;
  return material.transparent || !material.depthWrite;
}

const blurFragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec2 stepSize;
  varying vec2 vUv;
  void main() {
    vec4 sum = texture2D(map, vUv) * 0.2270270270;
    sum += (texture2D(map, vUv + stepSize * 1.3846153846) + texture2D(map, vUv - stepSize * 1.3846153846)) * 0.3162162162;
    sum += (texture2D(map, vUv + stepSize * 3.2307692308) + texture2D(map, vUv - stepSize * 3.2307692308)) * 0.0702702703;
    gl_FragColor = sum;
  }
`;

type Renderable = Object3D & { material?: Material | Material[] };

// Wspólne pozycje próbek dla modelu TS i generowanego GLSL.
const depthOffsets: readonly (readonly [number, number])[] = [
  [-0.25, -0.25],
  [0.25, -0.25],
  [-0.25, 0.25],
  [0.25, 0.25],
];
const depthTolerance = 2 / 16777215;

/** Model porównania GLSL; sampleDepth to odczyt najbliższego teksela głębi. */
export function bloomDepthVisible(
  fragment: readonly [number, number],
  depth: number,
  gradient: readonly [number, number],
  maskSize: readonly [number, number],
  colorSize: readonly [number, number],
  sampleDepth: (u: number, v: number) => number,
  sampleViewmodelDepth?: (u: number, v: number) => number,
): boolean {
  for (const offset of depthOffsets) {
    const u =
      (Math.min(
        colorSize[0] - 1,
        Math.max(
          0,
          Math.floor(((fragment[0] + offset[0]) / maskSize[0]) * colorSize[0]),
        ),
      ) +
        0.5) /
      colorSize[0];
    const v =
      (Math.min(
        colorSize[1] - 1,
        Math.max(
          0,
          Math.floor(((fragment[1] + offset[1]) / maskSize[1]) * colorSize[1]),
        ),
      ) +
        0.5) /
      colorSize[1];
    const projected =
      depth +
      gradient[0] * (u * maskSize[0] - fragment[0]) +
      gradient[1] * (v * maskSize[1] - fragment[1]);
    const sceneDepth = sampleDepth(u, v);
    if (
      projected <= sceneDepth + depthTolerance &&
      (sampleViewmodelDepth?.(u, v) ?? 1) >= 1
    )
      return true;
  }
  return false;
}

const depthDeclarations = /* glsl */ `
  uniform sampler2D bloomColorDepth;
  uniform sampler2D bloomViewmodelDepth;
  uniform bool bloomViewmodelActive;
  uniform vec2 bloomColorSize;
  uniform vec2 bloomMaskSize;
`;
const depthComparison = /* glsl */ `
  vec2 bloomUv = gl_FragCoord.xy / bloomMaskSize;
  vec2 bloomGradient = vec2(dFdx(gl_FragCoord.z), dFdy(gl_FragCoord.z));
  bool bloomVisible = false;
  ${depthOffsets
    .map(
      ([x, y]) => /* glsl */ `if (!bloomVisible) {
    vec2 bloomSampleUv = (clamp(floor((bloomUv + vec2(${x}, ${y}) / bloomMaskSize) * bloomColorSize), vec2(0.0), bloomColorSize - 1.0) + 0.5) / bloomColorSize;
    vec2 bloomDelta = bloomSampleUv * bloomMaskSize - gl_FragCoord.xy;
    float bloomDepth = gl_FragCoord.z + dot(bloomGradient, bloomDelta);
    float bloomSceneDepth = texture2D(bloomColorDepth, bloomSampleUv).r;
    bloomVisible = bloomVisible || (bloomDepth <= bloomSceneDepth + ${depthTolerance} &&
      (!bloomViewmodelActive || texture2D(bloomViewmodelDepth, bloomSampleUv).r >= 1.0));
  }`,
    )
    .join('\n')}
  if (!bloomVisible) discard;
`;

// Wariant ma własną tożsamość/program, ale na bieżąco czyta stan źródła.
const variantOwnProperties = new Set([
  'id',
  'uuid',
  'version',
  '_listeners',
  'onBeforeCompile',
  'customProgramCacheKey',
]);

/**
 * Bloom świata rysuje tylko emisję, porównując głębię z teksturą koloru.
 * Odbicia, viewmodel i wywołania bez głębi koloru zachowują własne zasłony.
 * Maska jest
 * rozmywana w niskiej rozdzielczości; kompozycja nakłada ją "over", więc halo jest
 * widoczne także na białym świecie, który nigdy się nie rozmywa.
 */
export class BloomPass {
  private readonly mask = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  private readonly blurA = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthBuffer: false,
  });
  private readonly blurB = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthBuffer: false,
  });
  // Zerowa alfa i kolor usuwają także emisję narysowaną przed bliższą zasłoną.
  // Sam colorWrite=false pozostawiał kolor dalekiego neonu w masce.
  private readonly occluders = new Map<number, MeshBasicMaterial>();
  private readonly sourceIds = new WeakMap<Material, number>();
  private readonly blurUniforms = {
    map: { value: this.mask.texture as Texture },
    stepSize: { value: new Vector2() },
  };
  private readonly blur = new FullscreenPass(
    new ShaderMaterial({
      uniforms: this.blurUniforms,
      vertexShader: fullscreenVertex,
      fragmentShader: blurFragment,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private readonly swappedMeshes: Mesh[] = [];
  private readonly swappedMaterials: (Material | Material[])[] = [];
  private readonly hidden: Object3D[] = [];
  private readonly clearColor = new Color();
  private readonly omitted = new MeshBasicMaterial({ visible: false });
  private readonly variants = new Map<
    Material,
    { material: Material; version: number; pass: number; release: () => void }
  >();
  private maskPass = 0;
  private readonly materialArrays = new WeakMap<Object3D, Material[]>();
  private readonly depthUniforms = {
    bloomColorDepth: { value: null as Texture | null },
    bloomViewmodelDepth: { value: null as Texture | null },
    bloomViewmodelActive: { value: false },
    bloomColorSize: { value: new Vector2() },
    bloomMaskSize: { value: new Vector2() },
  };

  constructor(
    width: number,
    height: number,
    private readonly reflection = false,
  ) {
    this.setSize(width, height);
    this.occluder(0);
  }

  /** Rozmiar w pikselach bufora rysowania. */
  setSize(width: number, height: number): void {
    const resolution = this.reflection ? 1 : getQuality().bloomResolution;
    const scaled = (scale: number, value: number): number =>
      Math.max(1, Math.floor(value * scale * resolution));
    this.mask.setSize(scaled(MASK_SCALE, width), scaled(MASK_SCALE, height));
    for (const target of [this.blurA, this.blurB])
      target.setSize(
        scaled(this.reflection ? MASK_SCALE : BLUR_SCALE, width),
        scaled(this.reflection ? MASK_SCALE : BLUR_SCALE, height),
      );
  }

  /** Wynik: rgb premultiplikowane, alfa = pokrycie. */
  get texture(): Texture {
    return this.blurB.texture;
  }

  /** Maska przed rozmyciem: alfa = pokrycie emisją (cień otoczenia ją omija). */
  get maskTexture(): Texture {
    return this.mask.texture;
  }

  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    colorTarget?: WebGLRenderTarget,
    viewmodelColorDepth?: Texture,
    lists?: PassLists,
  ): void {
    this.depthUniforms.bloomColorDepth.value =
      !this.reflection && colorTarget ? colorTarget.depthTexture : null;
    this.depthUniforms.bloomViewmodelDepth.value =
      viewmodelColorDepth ?? this.depthUniforms.bloomColorDepth.value;
    this.depthUniforms.bloomViewmodelActive.value =
      viewmodelColorDepth !== undefined;
    if (colorTarget)
      this.depthUniforms.bloomColorSize.value.set(
        colorTarget.width,
        colorTarget.height,
      );
    this.depthUniforms.bloomMaskSize.value.set(
      this.mask.width,
      this.mask.height,
    );
    if (!this.reflection) frameProfiler?.begin('bloom');
    try {
      this.renderPasses(renderer, scene, camera, lists);
    } finally {
      if (!this.reflection) frameProfiler?.end();
    }
  }

  private renderPasses(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    lists?: PassLists,
  ): void {
    frameProfiler?.begin(this.reflection ? 'reflectionMask' : 'bloomMask');
    try {
      this.renderMask(renderer, scene, camera, lists);
      if (!this.reflection) scene.userData.captureRenderTarget?.('mask');
    } finally {
      frameProfiler?.end();
    }
    // Poświata na ekranie ma stałą szerokość także przy obniżonej rozdzielczości.
    const radius = tuning.render.bloomRadius * getResolutionScale();
    const texel = (
      target: WebGLRenderTarget,
      scale: number,
      horizontal: boolean,
    ) =>
      this.blurUniforms.stepSize.value.set(
        horizontal ? (scale * radius) / target.width : 0,
        horizontal ? 0 : (scale * radius) / target.height,
      );
    const run = (
      source: Texture,
      target: WebGLRenderTarget,
      scale: number,
      horizontal: boolean,
      stage: FrameStage,
    ): void => {
      this.blurUniforms.map.value = source;
      texel(target, scale, horizontal);
      this.blur.render(renderer, target, stage);
    };
    run(
      this.mask.texture,
      this.blurA,
      1,
      true,
      this.reflection ? 'reflectionBlurX' : 'bloomBlurX1',
    );
    run(
      this.blurA.texture,
      this.blurB,
      1,
      false,
      this.reflection ? 'reflectionBlurY' : 'bloomBlurY1',
    );
    if (!this.reflection) {
      run(this.blurB.texture, this.blurA, 2.5, true, 'bloomBlurX2');
      run(this.blurA.texture, this.blurB, 2.5, false, 'bloomBlurY2');
    }
  }

  /**
   * Przy równej głębi wygrywa obiekt rysowany później, a renderer układa je według `material.id`.
   * Kopie mają numery z kolejności powstania, więc sortuje je numer źródła, a zasłony numer pierwszej z nich.
   */
  private readonly sourceOrder = (a: DrawItem, b: DrawItem): number =>
    a.groupOrder - b.groupOrder ||
    a.renderOrder - b.renderOrder ||
    this.sourceId(a.material) - this.sourceId(b.material) ||
    a.material.id - b.material.id ||
    a.z - b.z ||
    a.id - b.id;

  private sourceId(material: Material): number {
    return this.sourceIds.get(material) ?? material.id;
  }

  private occluder(kind: number): MeshBasicMaterial {
    let material = this.occluders.get(kind);
    if (!material) {
      material = new MeshBasicMaterial({
        color: 0x000000,
        opacity: 0,
        // NormalBlending przy transparent=false wymusza w Three.js alfę 1 (OPAQUE).
        blending: NoBlending,
        transparent: false,
        fog: false,
        toneMapped: false,
        depthTest: true,
        depthWrite: true,
      });
      this.occluders.set(kind, material);
      this.sourceIds.set(material, this.occluder(0).id);
    }
    return material;
  }

  private maskMaterial(source: Material, kind: number): Material {
    const emission = emissionOf(source);
    if (!emission) return this.occluder(kind);
    // Płaszczyzna odcięcia odbić zmienia program: wspólny materiał kompilowałby klucz dwa razy na klatkę.
    return this.reflection ? this.variantOf(emission) : emission;
  }

  private selectiveMaterial(source: Material): Material {
    const emission = emissionOf(source);
    if (!source.visible || !emission) return this.omitted;
    const variant = this.variantOf(emission);
    variant.depthTest = true;
    variant.depthWrite = false;
    return variant;
  }

  /** Bliźniak materiału emisji dla tej maski; co klatkę czyta stan źródła. */
  private variantOf(emission: Material): Material {
    let cached = this.variants.get(emission);
    if (!cached) {
      const variant = emission.clone();
      this.sourceIds.set(variant, emission.id);
      variant.onBeforeCompile = (shader, renderer) => {
        emission.onBeforeCompile.call(variant, shader, renderer);
        if (this.reflection) return;
        shader.uniforms = { ...shader.uniforms, ...this.depthUniforms };
        shader.fragmentShader =
          depthDeclarations +
          shader.fragmentShader.replace(
            /void\s+main\s*\(\s*\)\s*\{/,
            (main) => main + depthComparison,
          );
      };
      variant.customProgramCacheKey = () =>
        emission.customProgramCacheKey() +
        (this.reflection ? '' : ':colorDepthBloom');
      const release = (): void => {
        variant.dispose();
        this.variants.delete(emission);
        emission.removeEventListener('dispose', release);
      };
      emission.addEventListener('dispose', release);
      cached = {
        material: variant,
        version: emission.version,
        pass: -1,
        release,
      };
      this.variants.set(emission, cached);
    }
    const variant = cached.material;
    if (cached.pass === this.maskPass) return variant;
    cached.pass = this.maskPass;
    // Bez Material.copy(): ShaderMaterial.copy klonuje uniformy, a Material.copy
    // serializuje userData. Referencje zachowują też animowane uniformy i kolory.
    const from = emission as unknown as Record<string, unknown>;
    const to = variant as unknown as Record<string, unknown>;
    for (const key in emission)
      if (!variantOwnProperties.has(key)) to[key] = from[key];
    if (cached.version !== emission.version) {
      variant.needsUpdate = true;
      cached.version = emission.version;
    }
    return variant;
  }

  private renderMask(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    lists?: PassLists,
  ): void {
    const override = scene.overrideMaterial;
    const background = scene.background;
    const children = scene.children;
    renderer.getClearColor(this.clearColor);
    const clearAlpha = renderer.getClearAlpha();
    this.maskPass++;
    try {
      eachVisible(lists?.objects ?? scene.children, (object) => {
        const { material } = object as Renderable;
        if (!material) return;
        if (
          this.depthUniforms.bloomColorDepth.value &&
          !object.layers.isEnabled(VIEWMODEL_LAYER)
        ) {
          let replacement: Material | Material[];
          if (Array.isArray(material)) {
            let selected = this.materialArrays.get(object);
            if (!selected) {
              selected = [];
              this.materialArrays.set(object, selected);
            }
            selected.length = material.length;
            for (let i = 0; i < material.length; i++)
              selected[i] = this.selectiveMaterial(material[i]!);
            replacement = oneMaterial(selected);
          } else {
            replacement = this.selectiveMaterial(material);
          }
          if (
            !object.children.length &&
            (Array.isArray(replacement)
              ? replacement.every((m) => m === this.omitted)
              : replacement === this.omitted)
          ) {
            this.hidden.push(object);
            object.visible = false;
            return;
          }
          this.swappedMeshes.push(object as Mesh);
          this.swappedMaterials.push(material);
          (object as Renderable).material = replacement;
          return;
        }
        if ('isMesh' in object) {
          const kind = drawKind(object);
          const sources = Array.isArray(material) ? material : [material];
          if (sources.every(isSeeThrough)) {
            this.hidden.push(object);
            object.visible = false;
            return;
          }
          this.swappedMeshes.push(object as Mesh);
          this.swappedMaterials.push(material);
          (object as Mesh).material = Array.isArray(material)
            ? oneMaterial(
                material.map((source) => this.maskMaterial(source, kind)),
              )
            : this.maskMaterial(material, kind);
        } else if (!isEmissive(material)) {
          this.hidden.push(object);
          object.visible = false;
        }
      });
      scene.overrideMaterial = null;
      scene.background = null;
      renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(this.mask);
      if (this.reflection) {
        if (lists) scene.children = lists.world;
        renderer.setOpaqueSort(this.sourceOrder);
        renderer.render(scene, camera);
      } else renderWithViewmodel(renderer, scene, camera, undefined, lists);
    } finally {
      if (this.reflection) renderer.setOpaqueSort(null);
      scene.children = children;
      for (let i = 0; i < this.swappedMeshes.length; i++)
        this.swappedMeshes[i]!.material = this.swappedMaterials[i]!;
      for (const object of this.hidden) object.visible = true;
      this.swappedMeshes.length = 0;
      this.swappedMaterials.length = 0;
      this.hidden.length = 0;
      scene.overrideMaterial = override;
      scene.background = background;
      renderer.setClearColor(this.clearColor, clearAlpha);
    }
  }

  dispose(): void {
    this.mask.dispose();
    this.blurA.dispose();
    this.blurB.dispose();
    for (const material of this.occluders.values()) material.dispose();
    this.omitted.dispose();
    for (const variant of this.variants.values()) variant.release();
    this.variants.clear();
    this.blur.dispose();
  }
}
