import {
  AdditiveBlending,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshBasicMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  RingGeometry,
  ShaderMaterial,
} from 'three';
import type { Camera } from 'three';
import { ParticlePool } from '../../vfx/fxPool';
import { tuning } from '../../core/tuning';
import { getQuality } from '../quality';

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    vUv = uv; vColor = instanceColor;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform float opacity;
  varying vec2 vUv;
  varying vec3 vColor;
  void main() {
    float r = length(vUv * 2.0 - 1.0);
    float cloud = pow(max(0.0, 1.0 - r * r), 3.0);
    float wisps = 0.8 + 0.2 * sin(vUv.x * 24.0 + sin(vUv.y * 18.0));
    gl_FragColor = vec4(vColor, cloud * wisps * opacity);
    #include <colorspace_fragment>
  }
`;

const plumeVertex = /* glsl */ `
  attribute float particleAge;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAge;
  varying float vPhase;
  void main() {
    vUv = uv;
    vColor = instanceColor;
    vAge = particleAge;
    vPhase = dot(instanceMatrix[3].xz, vec2(5.31, 8.67));
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const flameFragment = /* glsl */ `
  uniform float opacity;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAge;
  varying float vPhase;
  void main() {
    float y = vUv.y;
    float time = vAge * 14.0 + vPhase;
    float bend = y * (0.18 * sin(time + y * 5.0) + 0.1 * sin(time * 1.8 - y * 10.0));
    float x = 2.0 * vUv.x - 1.0 - bend;
    float tip = 0.84 + 0.13 * sin(time * 1.35);
    float width = mix(0.86, 0.07, clamp(y / tip, 0.0, 1.0));
    float profile = abs(x) / width;
    float body = 1.0 - smoothstep(0.23, 1.0, profile);
    float rim = smoothstep(0.0, 0.16, y) * (1.0 - smoothstep(tip - 0.25, tip, y));
    float envelope = smoothstep(0.0, 0.18, vAge) * (1.0 - smoothstep(0.45, 1.0, vAge));
    float heat = (1.0 - smoothstep(0.0, 0.74, y)) * body;
    gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.87, 0.35), heat),
      opacity * body * rim * envelope);
    #include <colorspace_fragment>
  }
`;

const smokeFragment = /* glsl */ `
  uniform float opacity;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAge;
  varying float vPhase;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float time = vAge * 5.0 + vPhase;
    float wisps = sin(p.x * 6.0 + sin(p.y * 5.0 + time)) *
      cos(p.y * 7.0 - p.x * 3.0 - time);
    float edge = max(0.0, 1.0 - dot(p, p));
    float puff = edge * edge * (0.65 + 0.35 * wisps);
    float envelope = smoothstep(0.0, 0.18, vAge) * (1.0 - smoothstep(0.3, 1.0, vAge));
    gl_FragColor = vec4(vColor, opacity * puff * envelope);
    #include <colorspace_fragment>
  }
`;

/** Jedna geometria, materiał i bufor instancji na pulę; brak alokacji w renderze. */
export class CityParticleBatch {
  readonly pool: ParticlePool;
  readonly mesh: InstancedMesh;
  private readonly dummy = new Object3D();
  private readonly color = new Color();
  private readonly ages?: InstancedBufferAttribute;

  constructor(
    capacity: number,
    readonly kind: 'steam' | 'spark' | 'drop' | 'ring' | 'flame' | 'smoke',
    opacity: number,
  ) {
    this.pool = new ParticlePool(Math.max(1, Math.floor(capacity)));
    const plume = kind === 'flame' || kind === 'smoke';
    const material =
      kind === 'steam' || plume
        ? new ShaderMaterial({
            vertexShader: plume ? plumeVertex : vertex,
            fragmentShader:
              kind === 'flame'
                ? flameFragment
                : kind === 'smoke'
                  ? smokeFragment
                  : fragment,
            uniforms: { opacity: { value: opacity } },
            transparent: true,
            blending: kind === 'smoke' ? NormalBlending : AdditiveBlending,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
          })
        : new MeshBasicMaterial({
            transparent: true,
            opacity,
            blending: AdditiveBlending,
            depthTest: true,
            depthWrite: false,
            toneMapped: false,
          });
    material.userData.bloom = kind === 'spark';
    this.mesh = new InstancedMesh(
      kind === 'ring' ? new RingGeometry(0.72, 1, 16) : new PlaneGeometry(1, 1),
      material,
      this.pool.capacity,
    );
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.userData.particleKind = kind;
    if (plume) {
      this.ages = new InstancedBufferAttribute(
        new Float32Array(this.pool.capacity),
        1,
      ).setUsage(DynamicDrawUsage);
      this.mesh.geometry.setAttribute('particleAge', this.ages);
    }
    this.mesh.renderOrder =
      tuning.city.glowRenderOrder - Number(kind === 'smoke');
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    // Bufor koloru musi istnieć przed pierwszą kompilacją shadera.
    this.mesh.setColorAt(0, this.color);
  }

  /**
   * `nearFade` > 0: cząstka bliżej niż `nearFade × rozmiar` od kamery gaśnie (znika całkiem poniżej połowy tej odległości),
   * żeby płomień i dym z bliska nie zasłaniały ekranu.
   */
  render(
    camera: Camera,
    growth = 0,
    nearFade = 0,
    minAngle = 0,
    densityStep = getQuality().particleDensity,
  ): void {
    let count = 0;
    let density = 0;
    for (const p of this.pool.particles) {
      if (p.life === 0) continue;
      density += densityStep;
      if (density < 1) continue;
      density -= 1;
      const age = p.age / p.life;
      let size = p.size * (1 + age * growth);
      if (nearFade > 0 || minAngle > 0) {
        const d = Math.hypot(
          p.x - camera.position.x,
          p.y - camera.position.y,
          p.z - camera.position.z,
        );
        // Z daleka cząstka nie jest mniejsza niż `minAngle` rad (do 2,2 × rozmiaru), żeby płomienie nie ginęły.
        if (minAngle > 0)
          size = Math.min(size * 2.2, Math.max(size, d * minAngle));
        if (nearFade > 0) {
          const full = nearFade * size;
          const t = Math.min(1, Math.max(0, (d - full * 0.5) / (full * 0.5)));
          size *= t * t * (3 - 2 * t);
        }
      }
      this.dummy.position.set(p.x, p.y, p.z);
      this.dummy.quaternion.copy(camera.quaternion);
      if (this.kind === 'ring') this.dummy.rotation.set(-Math.PI / 2, 0, 0);
      this.dummy.scale.set(
        size,
        size *
          (this.kind === 'drop'
            ? 4
            : this.kind === 'flame'
              ? 2.45
              : this.kind === 'spark'
                ? 2
                : 1),
        1,
      );
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(count, this.dummy.matrix);
      this.ages?.setX(count, age);
      const fade = this.ages
        ? 1
        : this.kind === 'steam'
          ? Math.sin(Math.PI * age)
          : 1 - age;
      this.color.setHex(p.color).multiplyScalar(Math.max(0, fade));
      this.mesh.setColorAt(count++, this.color);
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    if (this.ages) this.ages.needsUpdate = true;
  }

  setOpacity(opacity: number): void {
    const material = this.mesh.material;
    if (material instanceof ShaderMaterial)
      material.uniforms.opacity!.value = opacity;
    else if (!Array.isArray(material)) material.opacity = opacity;
  }
}
