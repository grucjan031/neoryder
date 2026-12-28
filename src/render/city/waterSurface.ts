import {
  CircleGeometry,
  CubeCamera,
  Group,
  HalfFloatType,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  Vector3,
  WebGLCubeRenderTarget,
} from 'three';
import type { SetPieceDefinition } from '../../world/dressingSchema';
import { tuning } from '../../core/tuning';
import { disposeCityGroup } from './resources';

/** Rozdzielczość ścian sondy odbić z perspektywą wnętrza (`reflectBox`). */
const BOX_PROBE_PX = 256;
const PROBE_HEIGHT_M = 2.2;

/** Kałuża: obwód prostokąta cofnięty do środka falą sinusów (stały kształt, bez losowania). */
function shoreGeometry(width: number, depth: number, shore: number) {
  const steps = Math.max(24, Math.round((width + depth) * 3));
  const points: Vector2[] = [];
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    // Superelipsa: prawie prostokąt, ale bez kątów prostych.
    const c = Math.cos(a),
      s = Math.sin(a);
    const x = Math.sign(c) * Math.abs(c) ** 0.45 * (width / 2);
    const z = Math.sign(s) * Math.abs(s) ** 0.45 * (depth / 2);
    const wave =
      0.5 +
      0.25 * Math.sin(x * 1.1 + z * 2.3) +
      0.15 * Math.sin(x * 2.7 - z * 1.7 + 1.3) +
      0.1 * Math.sin(x * 5.3 + z * 4.1);
    const inset = shore * wave;
    points.push(
      new Vector2(
        x - Math.sign(x) * Math.min(Math.abs(x), inset),
        z - Math.sign(z) * Math.min(Math.abs(z), inset),
      ),
    );
  }
  return new ShapeGeometry(new Shape(points));
}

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
  private readonly probeMap: { value: unknown } = { value: null };
  private readonly probeReady = { value: 0 };
  private readonly probePosition = { value: new Vector3() };
  private readonly reflect = { value: 0 };

  constructor(def: Extract<SetPieceDefinition, { kind: 'waterSurface' }>) {
    this.root.name = def.kind;
    this.root.position.copy(def.position);
    const drips = (def.drips ?? []).map(
      (p) => new Vector2(p.x - def.position.x, p.z - def.position.z),
    );
    const count = drips.length;
    const box = def.reflectBox;
    if (box) {
      this.material.color.set(0x0b1a20);
      this.material.metalness = 0;
    }
    if (def.tint) {
      this.material.color.set(def.tint).multiplyScalar(0.35);
      this.material.emissive.set(def.tint);
      this.material.metalness = 0;
    }
    this.material.customProgramCacheKey = () =>
      `metro-water-${count}-${box ? 'box' : 'env'}`;
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        waterTime: this.clock,
        waveSpeed: this.speed,
        waveStrength: this.strength,
        dripPeriod: this.period,
        dripPoints: { value: drips },
        ...(box && {
          probeMap: this.probeMap,
          probeReady: this.probeReady,
          probePosition: this.probePosition,
          boxMin: { value: new Vector3().copy(box.min) },
          boxMax: { value: new Vector3().copy(box.max) },
          reflectStrength: this.reflect,
        }),
      });
      shader.vertexShader =
        'varying vec2 waterXZ; varying vec3 waterWorld;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n waterXZ = position.xz; waterWorld = (modelMatrix * vec4(position, 1.)).xyz;',
        );
      shader.fragmentShader =
        `
        varying vec2 waterXZ; varying vec3 waterWorld;
        ${
          box
            ? `uniform samplerCube probeMap; uniform float probeReady, reflectStrength;
        uniform vec3 probePosition, boxMin, boxMax;`
            : ''
        }
        uniform float waterTime, waveSpeed, waveStrength, dripPeriod;
        ${count ? `uniform vec2 dripPoints[${count}];` : ''}
      ` +
        shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `
        #include <normal_fragment_maps>
        float t = waterTime * waveSpeed;
        ${
          box
            ? `// Drobne zmarszczki; dalej od kamery gładsze, żeby odbicia lamp nie migotały.
        vec2 q = waterXZ;
        vec2 slope = vec2(
          sin(q.x * 6.1 + q.y * 2.3 + t) + .6 * sin(q.x * 11.7 - q.y * 7.9 - t * 1.7),
          cos(q.y * 5.3 - q.x * 1.9 - t * .8) + .6 * sin(q.y * 13.1 + q.x * 4.7 + t * 1.4))
          * waveStrength * .22 / (1. + .1 * distance(waterWorld, cameraPosition));`
            : `vec2 slope = vec2(sin(waterXZ.x * 2.4 + waterXZ.y * .7 + t),
                          cos(waterXZ.y * 3.1 - waterXZ.x * 1.3 - t * .83)) * waveStrength;`
        }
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
        ${
          box
            ? `vec3 toWater = normalize(waterWorld - cameraPosition);
        vec3 waterN = normalize(vec3(slope.x, 1., slope.y));
        vec3 ray = reflect(toWater, waterN);
        ray.y = max(abs(ray.y), .02);
        vec3 far = max((boxMax - waterWorld) / ray, (boxMin - waterWorld) / ray);
        vec3 hit = waterWorld + ray * min(min(far.x, far.y), far.z);
        float facing = 1. - max(dot(-toWater, waterN), 0.);
        totalEmissiveRadiance += textureCube(probeMap, hit - probePosition).rgb
          * (.12 + .88 * facing * facing * facing) * reflectStrength * probeReady;`
            : ''
        }
      `,
        );
    };
    const shape = def.shoreM
      ? shoreGeometry(def.size.x, def.size.z, def.shoreM)
      : def.round
        ? new CircleGeometry(0.5, 48).scale(def.size.x, def.size.z, 1)
        : new PlaneGeometry(def.size.x, def.size.z);
    const mesh = new Mesh(shape.rotateX(-Math.PI / 2), this.material);
    // Raz, w przebiegu koloru, zapamiętaj rzeczywiste sklepienie i światła nad wodą.
    mesh.userData.noShadow = true;
    mesh.onBeforeRender = (renderer, scene, camera, _geometry, material) => {
      if (
        material !== this.material ||
        camera.parent instanceof CubeCamera ||
        scene.overrideMaterial
      )
        return;
      mesh.onBeforeRender = () => {};
      if (scene.environment && !box) return;
      this.probe = box
        ? new WebGLCubeRenderTarget(BOX_PROBE_PX, { type: HalfFloatType })
        : new WebGLCubeRenderTarget(64);
      const capture = new CubeCamera(0.1, tuning.render.fogFar, this.probe);
      mesh.getWorldPosition(capture.position);
      // Sonda nad krawędzią peronu widzi całą halę, a nie tylko ściany niecki.
      capture.position.y += box ? PROBE_HEIGHT_M : 0.05;
      mesh.visible = false;
      try {
        capture.update(renderer, scene);
      } finally {
        mesh.visible = true;
      }
      if (box) {
        this.probePosition.value.copy(capture.position);
        this.probeMap.value = this.probe.texture;
        this.probeReady.value = 1;
        return;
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
    this.reflect.value = t.waterReflectStrength;
    this.material.roughness = t.waterRoughness;
    this.material.emissiveIntensity = t.waterTintGlow;
  }

  dispose(): void {
    this.probe?.dispose();
    disposeCityGroup(this.root);
  }
}
