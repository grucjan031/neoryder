import {
  BufferAttribute,
  BufferGeometry,
  CubeCamera,
  Group,
  HalfFloatType,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  WebGLCubeRenderTarget,
} from 'three';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { tuning } from '../../core/tuning';
import { disposeCityGroup } from './resources';

type Definition = Extract<SetPieceDefinition, { kind: 'mirror' }>;

const PROBE_PX = 256;

/** Tafle jednej grupy w jednej siatce: pozycje i normalne w świecie względem `position`. */
export function mirrorGeometry(def: Definition): BufferGeometry {
  const position: number[] = [],
    normal: number[] = [],
    index: number[] = [];
  for (const pane of def.panes) {
    const sin = Math.sin(pane.yaw),
      cos = Math.cos(pane.yaw),
      base = position.length / 3;
    for (const [u, v] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ] as const) {
      position.push(
        pane.position.x - def.position.x + u * pane.w * cos,
        pane.position.y - def.position.y + v * pane.h,
        pane.position.z - def.position.z - u * pane.w * sin,
      );
      normal.push(sin, 0, cos);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(position), 3),
  );
  geometry.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array(normal), 3),
  );
  geometry.setIndex(index);
  return geometry;
}

/**
 * Krzywe zwierciadła: pionowe tafle ze wspólną sondą odbić wnętrza `reflectBox`.
 * Sonda powstaje raz, gdy kamera podejdzie blisko i lampy zdążą się rozjaśnić, więc postaci w niej nie ma.
 */
export class Mirror {
  readonly root = new Group();
  private readonly material = new MeshStandardMaterial({
    color: 0x10131c,
    metalness: 0,
    roughness: 0.2,
  });
  private probe?: WebGLCubeRenderTarget;
  private waitFrames = tuning.setPieces.mirrorProbeDelayFrames;
  private readonly probeMap: { value: unknown } = { value: null };
  private readonly probeReady = { value: 0 };
  private readonly strength = { value: 0 };
  private readonly warp = { value: 0 };

  constructor(def: Definition) {
    this.root.name = def.kind;
    this.root.position.copy(def.position);
    const probePosition = new Vector3().copy(def.position);
    this.material.customProgramCacheKey = () => 'city-mirror';
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        probeMap: this.probeMap,
        probeReady: this.probeReady,
        mirrorStrength: this.strength,
        mirrorWarp: this.warp,
        probePosition: { value: probePosition },
        boxMin: { value: new Vector3().copy(def.reflectBox.min) },
        boxMax: { value: new Vector3().copy(def.reflectBox.max) },
      });
      shader.vertexShader =
        'varying vec3 mirrorWorld; varying vec3 mirrorNormal;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n mirrorWorld = (modelMatrix * vec4(position, 1.)).xyz; mirrorNormal = mat3(modelMatrix) * normal;',
        );
      shader.fragmentShader =
        `
        varying vec3 mirrorWorld; varying vec3 mirrorNormal;
        uniform samplerCube probeMap;
        uniform float probeReady, mirrorStrength, mirrorWarp;
        uniform vec3 probePosition, boxMin, boxMax;
      ` +
        shader.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        vec3 side = normalize(vec3(mirrorNormal.z, 0., -mirrorNormal.x));
        float along = dot(mirrorWorld, side);
        // Wygięcie tafli: łagodne fale w pionie i w poziomie.
        vec3 bent = normalize(mirrorNormal
          + vec3(0., 1., 0.) * sin(mirrorWorld.y * 3.1 + along) * mirrorWarp
          + side * sin(mirrorWorld.y * 2.3 + along * 1.7) * mirrorWarp);
        vec3 ray = reflect(normalize(mirrorWorld - cameraPosition), bent);
        ray = mix(ray, vec3(1e-4), lessThan(abs(ray), vec3(1e-4)));
        vec3 far = max((boxMax - mirrorWorld) / ray, (boxMin - mirrorWorld) / ray);
        vec3 hit = mirrorWorld + ray * min(min(far.x, far.y), far.z);
        totalEmissiveRadiance += textureCube(probeMap, hit - probePosition).rgb
          * mirrorStrength * probeReady;
      `,
        );
    };
    const mesh = new Mesh(mirrorGeometry(def), this.material);
    mesh.userData.noShadow = true;
    mesh.onBeforeRender = (renderer, scene, camera, _geometry, material) => {
      if (
        material !== this.material ||
        camera.parent instanceof CubeCamera ||
        scene.overrideMaterial
      )
        return;
      if (
        camera.getWorldPosition(new Vector3()).distanceTo(probePosition) >
        tuning.setPieces.mirrorProbeRangeM
      )
        return;
      if (this.waitFrames-- > 0) return;
      mesh.onBeforeRender = () => {};
      this.probe = new WebGLCubeRenderTarget(PROBE_PX, { type: HalfFloatType });
      const capture = new CubeCamera(0.1, tuning.render.fogFar, this.probe);
      capture.position.copy(probePosition);
      mesh.visible = false;
      try {
        capture.update(renderer, scene);
      } finally {
        mesh.visible = true;
      }
      this.probeMap.value = this.probe.texture;
      this.probeReady.value = 1;
    };
    this.root.add(mesh);
    this.update();
  }

  update(): void {
    this.strength.value = tuning.setPieces.mirrorStrength;
    this.warp.value = tuning.setPieces.mirrorWarp;
  }

  dispose(): void {
    this.probe?.dispose();
    disposeCityGroup(this.root);
  }
}
