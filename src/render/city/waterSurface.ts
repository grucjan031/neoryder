import {
  CubeCamera,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector2,
  WebGLCubeRenderTarget,
} from 'three';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { tuning } from '../../core/tuning';
import { disposeCityGroup } from './resources';

export class WaterSurface {
  readonly root = new Group();
  private readonly material = new MeshStandardMaterial({
    color: 0x121e27,
    metalness: 0.45,
  });
  private readonly clock = { value: 0 };
  private readonly speed = { value: 0 };
  private readonly strength = { value: 0 };
  private readonly period = { value: 1 };
  private probe?: WebGLCubeRenderTarget;

  constructor(def: Extract<SetPieceDefinition, { kind: 'waterSurface' }>) {
    this.root.name = def.kind;
    this.root.position.copy(def.position);
    const drips = (def.drips ?? []).map(
      (p) => new Vector2(p.x - def.position.x, p.z - def.position.z),
    );
    const count = drips.length;
    this.material.customProgramCacheKey = () => 'metro-water-' + count;
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        waterTime: this.clock,
        waveSpeed: this.speed,
        waveStrength: this.strength,
        dripPeriod: this.period,
        dripPoints: { value: drips },
      });
      shader.vertexShader =
        'varying vec2 waterXZ;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n waterXZ = position.xz;',
        );
      shader.fragmentShader =
        `
        varying vec2 waterXZ;
        uniform float waterTime, waveSpeed, waveStrength, dripPeriod;
        ${count ? `uniform vec2 dripPoints[${count}];` : ''}
      ` +
        shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        float t = waterTime * waveSpeed;
        vec2 slope = vec2(sin(waterXZ.x * 2.4 + waterXZ.y * .7 + t),
                          cos(waterXZ.y * 3.1 - waterXZ.x * 1.3 - t * .83)) * waveStrength;
        ${
          count
            ? `for (int i = 0; i < ${count}; i++) {
          vec2 delta = waterXZ - dripPoints[i];
          float r = length(delta);
          float age = mod(waterTime + float(i) * .37, dripPeriod);
          float front = r - age;
          float envelope = exp(-36. * front * front - 2. * age) * smoothstep(0., .08, age)
            * (1. - smoothstep(.8 * dripPeriod, dripPeriod, age));
          slope += delta / max(.001, r) * sin(front * 33.) * envelope * .4;
        }`
            : ''
        }
        normal = normalize(normal + mat3(viewMatrix) * vec3(slope.x, 0., slope.y));
      `,
        );
    };
    const mesh = new Mesh(
      new PlaneGeometry(def.size.x, def.size.z).rotateX(-Math.PI / 2),
      this.material,
    );
    // Raz, w przebiegu koloru, zapamiętaj rzeczywiste sklepienie i światła nad wodą.
    mesh.onBeforeRender = (renderer, scene, camera, _geometry, material) => {
      if (
        material !== this.material ||
        camera.parent instanceof CubeCamera ||
        scene.overrideMaterial
      )
        return;
      mesh.onBeforeRender = () => {};
      if (scene.environment) return;
      this.probe = new WebGLCubeRenderTarget(64);
      const capture = new CubeCamera(0.1, tuning.render.fogFar, this.probe);
      mesh.getWorldPosition(capture.position);
      capture.position.y += 0.05;
      mesh.visible = false;
      try {
        capture.update(renderer, scene);
      } finally {
        mesh.visible = true;
      }
      this.material.envMap = this.probe.texture;
      this.material.needsUpdate = true;
    };
    this.root.add(mesh);
    this.update(0);
  }

  update(time: number): void {
    const t = tuning.setPieces;
    this.clock.value = time;
    this.speed.value = t.waveSpeed;
    this.strength.value = t.waveStrength;
    this.period.value = Math.max(0.1, t.dripPeriodS);
    this.material.roughness = t.waterRoughness;
  }

  dispose(): void {
    this.probe?.dispose();
    disposeCityGroup(this.root);
  }
}
