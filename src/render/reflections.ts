import { Matrix4, Mesh, MeshNormalMaterial, Plane, Vector3 } from 'three';
import type {
  DepthTexture,
  Material,
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { BloomPass } from './bloom';
import { drawKind, eachVisible, oneMaterial } from './frameScene';
import { renderWithViewmodel } from './viewmodelLayer';
import type { PassLists } from './viewmodelLayer';
import { frameProfiler } from './frameProfiler';

const isDrawable = (object: Object3D): boolean =>
  'isMesh' in object ||
  'isPoints' in object ||
  'isLine' in object ||
  'isSprite' in object;

/**
 * Podmienia materiały na normalne; ten sam pass geometrii. RGB = normalna, A = podatność materiału
 * na odbicie. Rodzaje geometrii mają osobne materiały, żeby renderer nie szukał programu co obiekt.
 */
export class WetNormals {
  private readonly plain = new Map<number, MeshNormalMaterial>();
  private readonly materials = new Map<string, MeshNormalMaterial>();
  private readonly swappedMeshes: Mesh[] = [];
  private readonly swappedMaterials: (Material | Material[])[] = [];
  private material(
    source: Material,
    kind: number,
    wet: boolean,
  ): MeshNormalMaterial {
    if (!wet) {
      let plain = this.plain.get(kind);
      if (!plain) {
        plain = new MeshNormalMaterial({ toneMapped: false });
        this.plain.set(kind, plain);
      }
      return plain;
    }
    if (source.userData.normalMaterial instanceof MeshNormalMaterial)
      return source.userData.normalMaterial;
    const wetness =
      typeof source.userData.wetness === 'number' ? source.userData.wetness : 0;
    const key = `${wetness}:${kind}`;
    let material = this.materials.get(key);
    if (!material) {
      material = new MeshNormalMaterial({ toneMapped: false });
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          'gl_FragColor.a = 1.0;',
          `gl_FragColor.a = ${wetness.toFixed(4)};`,
        );
      };
      material.customProgramCacheKey = () => `wetNormal:${wetness}`;
      this.materials.set(key, material);
    }
    return material;
  }
  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    viewmodelDepth?: DepthTexture,
    lists?: PassLists,
    wet = true,
  ): void {
    const swappedMeshes = this.swappedMeshes;
    const swappedMaterials = this.swappedMaterials;
    const override = scene.overrideMaterial;
    try {
      scene.overrideMaterial = null;
      eachVisible(lists?.objects ?? scene.children, (object) => {
        // Bez odbić normalne obejmują też linie, punkty i sprite'y, z odbiciami tylko siatki.
        if (!(wet ? object instanceof Mesh : isDrawable(object))) return;
        const mesh = object as Mesh;
        const kind = drawKind(mesh);
        swappedMeshes.push(mesh);
        swappedMaterials.push(mesh.material);
        mesh.material = Array.isArray(mesh.material)
          ? oneMaterial(mesh.material.map((m) => this.material(m, kind, wet)))
          : this.material(mesh.material, kind, wet);
      });
      renderWithViewmodel(renderer, scene, camera, viewmodelDepth, lists);
    } finally {
      for (let i = 0; i < swappedMeshes.length; i++)
        swappedMeshes[i]!.material = swappedMaterials[i]!;
      swappedMeshes.length = 0;
      swappedMaterials.length = 0;
      scene.overrideMaterial = override;
    }
  }
  dispose(): void {
    for (const material of this.materials.values()) material.dispose();
    for (const material of this.plain.values()) material.dispose();
  }
}

/** Odbita kamera, tylko emisja i zasłanianie, bez warstwy dłoni. 3 passy w 1/2. */
export class ReflectionPass {
  readonly projection = new Matrix4();
  private readonly bloom: BloomPass;
  private mirror?: PerspectiveCamera;
  private readonly position = new Vector3();
  private readonly direction = new Vector3();
  private readonly up = new Vector3();
  private readonly target = new Vector3();
  private readonly clipping: Plane[] = [];
  private readonly plane = new Plane(new Vector3(0, 1, 0));
  constructor(width: number, height: number) {
    this.bloom = new BloomPass(width, height, true);
  }
  setSize(width: number, height: number): void {
    this.bloom.setSize(width, height);
  }
  get texture() {
    return this.bloom.texture;
  }
  render(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    floorY: number,
    lists?: PassLists,
  ): void {
    frameProfiler?.begin('reflections');
    try {
      this.renderReflection(renderer, scene, camera, floorY, lists);
    } finally {
      frameProfiler?.end();
    }
  }

  private renderReflection(
    renderer: WebGLRenderer,
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    floorY: number,
    lists?: PassLists,
  ): void {
    camera.updateMatrixWorld();
    const source = camera as PerspectiveCamera;
    const mirror = (this.mirror ??= source.clone());
    mirror.copy(source, false);
    const position = camera.getWorldPosition(this.position);
    const direction = camera.getWorldDirection(this.direction);
    const up = this.up.set(0, 1, 0).transformDirection(camera.matrixWorld);
    position.y = 2 * floorY - position.y;
    direction.y *= -1;
    up.y *= -1;
    mirror.position.copy(position);
    mirror.up.copy(up);
    mirror.lookAt(this.target.copy(position).add(direction));
    mirror.layers.set(0);
    mirror.updateMatrixWorld();
    this.projection.multiplyMatrices(
      mirror.projectionMatrix,
      mirror.matrixWorldInverse,
    );
    const clipping = renderer.clippingPlanes;
    const target = renderer.getRenderTarget();
    this.plane.constant = -floorY - 0.001;
    try {
      this.clipping.length = 0;
      if (clipping) for (const p of clipping) this.clipping.push(p);
      this.clipping.push(this.plane);
      renderer.clippingPlanes = this.clipping;
      this.bloom.render(renderer, scene, mirror, undefined, undefined, lists);
    } finally {
      renderer.clippingPlanes = clipping;
      renderer.setRenderTarget(target);
    }
  }
  dispose(): void {
    this.bloom.dispose();
  }
}
