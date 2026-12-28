import {
  AdditiveBlending,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import type { Camera } from 'three';
import lantern from '../../data/render/lanternString.json';
import { Rng } from '../../core/rng';
import { loadSettings } from '../../core/save';
import { tuning } from '../../core/tuning';
import type {
  CityLightDef,
  DecorDef,
  FlickerDef,
  SignDef,
} from '../../world/dressingSchema';
import { getLiteFx } from '../fxMode';
import { getPowerLevel } from '../powerLevel';
import { getQuality } from '../quality';
import { sourceFlicker } from './flicker';
import { blackoutLightScale, mechanismLightScale } from './lights';
import { cityColor, disposeCityGroup } from './resources';
import { signGlowColor } from './signs';

/** Model latarni z `public/assets/models/city/`; punkt lampy opisuje `tuning.city.lamp*`. */
export const LAMP_MODEL = 'city_street_lamp';

export interface LampFixture {
  /** Punkt świecenia (spód głowicy lampy) w świecie. */
  head: Vector3;
  /** Wysokość podstawy słupa: koniec stożka światła. */
  baseY: number;
}

/** Położenia lamp z dekoracji pokoju (pozycja, obrót i skala modelu). Czysta funkcja. */
export function lampFixtures(
  decor: readonly DecorDef[] | undefined,
): LampFixture[] {
  const out: LampFixture[] = [];
  for (const def of decor ?? []) {
    if (def.model !== LAMP_MODEL) continue;
    const scale = def.scale ?? 1;
    const yaw = def.yaw ?? 0;
    const forward = tuning.city.lampHeadForwardM * scale;
    out.push({
      head: new Vector3(
        def.position.x + Math.sin(yaw) * forward,
        def.position.y + tuning.city.lampHeadHeightM * scale,
        def.position.z + Math.cos(yaw) * forward,
      ),
      baseY: def.position.y,
    });
  }
  return out;
}

/** Krótkie stożki pod kloszami. Współrzędne mocowań czyta też generator GLB. */
export function lanternFixtures(
  decor: readonly DecorDef[] | undefined,
): LampFixture[] {
  const fixtures: LampFixture[] = [];
  for (const def of decor ?? []) {
    if (def.model !== 'city_lantern_string') continue;
    const scale = def.scale ?? 1;
    const yaw = def.yaw ?? 0;
    for (const mount of lantern.mounts) {
      const head = new Vector3(
        def.position.x + Math.cos(yaw) * mount.x * scale,
        def.position.y + (mount.y - lantern.diffuserDropM) * scale,
        def.position.z - Math.sin(yaw) * mount.x * scale,
      );
      fixtures.push({ head, baseY: head.y - lantern.coneLengthM * scale });
    }
  }
  return fixtures;
}

/** Latarnie jako światła punktowe: konkurują o pulę z pozostałymi i dostają plamę pod sobą. */
export function lampLightDefs(
  fixtures: readonly LampFixture[],
): CityLightDef[] {
  return fixtures.map((fixture) => ({
    position: fixture.head.clone().setY(fixture.head.y - 0.25),
    color: tuning.city.lampColor,
    intensity: tuning.city.lampLightIntensity,
    range: tuning.city.lampLightRange,
    floorY: fixture.baseY,
  }));
}

const vertex = /* glsl */ `
  uniform float slope;
  varying float vHeight;
  varying float vFacing;
  varying float vCamDist;
  void main() {
    vHeight = -position.y;
    // Normalna stożka o wierzchołku w zerze, otwartego w dół; instancje nie są obracane.
    vec2 radial = normalize(position.xz + vec2(1e-5));
    vec3 n = normalize(vec3(radial.x, slope, radial.y));
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec3 toCam = cameraPosition - world.xyz;
    vCamDist = length(toCam);
    vFacing = abs(dot(n, toCam / max(vCamDist, 1e-4)));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 tint;
  uniform float opacity, heightPower, edgePower, nearFadeM;
  varying float vHeight;
  varying float vFacing;
  varying float vCamDist;
  void main() {
    // Jasny przy lampie, gaśnie ku ziemi; brzegi sylwetki i wnętrze tuż przy kamerze znikają.
    float nearFade = nearFadeM > 0.0 ? smoothstep(nearFadeM * 0.25, nearFadeM, vCamDist) : 1.0;
    float topSoft = smoothstep(0.0, 0.08, vHeight);
    float a = pow(clamp(1.0 - vHeight, 0.0, 1.0), heightPower) * topSoft
      * pow(clamp(vFacing, 0.0, 1.0), edgePower) * nearFade * opacity;
    gl_FragColor = vec4(tint, a);
    #include <colorspace_fragment>
  }
`;

/** Subtelne stożki światła pod latarniami: jeden InstancedMesh, addytywnie, bez cieni. */
export class LampCones {
  readonly root = new Group();
  private readonly mesh?: InstancedMesh<CylinderGeometry, ShaderMaterial>;
  private readonly matrix = new Matrix4();
  private builtAngle = Number.NaN;
  private disposed = false;

  constructor(
    private readonly fixtures: readonly LampFixture[],
    color = tuning.city.lampColor,
    private readonly opacityScale = 1,
  ) {
    if (!fixtures.length) return;
    const geometry = new CylinderGeometry(0, 1, 1, 28, 1, true);
    geometry.translate(0, -0.5, 0);
    const material = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        tint: { value: cityColor(color) },
        opacity: { value: tuning.city.lampConeOpacity * opacityScale },
        heightPower: { value: tuning.city.lampConePower },
        edgePower: { value: tuning.city.lampConeEdgePower },
        nearFadeM: { value: tuning.city.lampConeNearFadeM },
        slope: { value: 1 },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      // Kamera może wejść do otwartego stożka światła.
      side: DoubleSide,
      toneMapped: false,
    });
    material.userData.bloom = false;
    this.mesh = new InstancedMesh(geometry, material, fixtures.length);
    this.mesh.frustumCulled = false;
    this.mesh.userData.noOutline = true;
    this.mesh.renderOrder = tuning.city.glowRenderOrder;
    this.root.add(this.mesh);
  }

  update(_dtWorldS: number, _dtRealS: number, _camera: Camera): void {
    void _dtWorldS;
    void _dtRealS;
    void _camera;
    const mesh = this.mesh;
    if (this.disposed || !mesh) return;
    const t = tuning.city;
    const u = mesh.material.uniforms;
    u.opacity!.value = t.lampConeOpacity * this.opacityScale * getPowerLevel();
    u.heightPower!.value = t.lampConePower;
    u.edgePower!.value = t.lampConeEdgePower;
    u.nearFadeM!.value = t.lampConeNearFadeM;
    const slope = Math.tan((t.lampConeAngleDeg * Math.PI) / 180);
    u.slope!.value = slope;
    if (slope === this.builtAngle) return;
    this.builtAngle = slope;
    this.fixtures.forEach((fixture, i) => {
      const length = Math.max(0.1, fixture.head.y - fixture.baseY);
      this.matrix
        .makeScale(length * slope, length, length * slope)
        .setPosition(fixture.head);
      mesh.setMatrixAt(i, this.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    disposeCityGroup(this.root);
  }
}

/** Pojedynczy tani stożek mgiełki pod wiszącą lampą lub neonem (wszystkie w 1 InstancedMesh). */
export interface AtmosphericConeDef {
  head: Vector3;
  lengthM: number;
  radiusTopM: number;
  radiusBottomM: number;
  yaw: number;
  tiltRad: number;
  color: string;
  kind: 'explicit' | 'autoLight' | 'sign';
  light?: CityLightDef;
  flicker?: FlickerDef;
}

/**
 * Zbiera tanie addytywne stożki dla świateł (jawne `cone: true` oraz wiszące lampy powyżej
 * `autoLightConeMinHeightM`) i neonów (`kind === 'neon'`). Jedna wspólna pula dla całej mapy.
 */
export function buildAtmosphericConeDefs(
  lights: readonly CityLightDef[],
  lightFloors: readonly number[],
  signs: readonly SignDef[] | undefined,
  floorY: number,
  skipLightCount = 0,
): AtmosphericConeDef[] {
  const t = tuning.city;
  const out: AtmosphericConeDef[] = [];
  const slope = Math.tan((t.lampConeAngleDeg * Math.PI) / 180);
  // Jawne stożki i automatyczne mgiełki pod lampami (pomija światła latarni, które mają własne LampCones).
  for (let i = 0; i < lights.length; i++) {
    if (i >= lights.length - skipLightCount) continue;
    const light = lights[i]!;
    const base = lightFloors[i] ?? floorY;
    const span = light.position.y - base;
    if (span <= 0.2) continue;
    if (light.cone === true) {
      out.push({
        head: new Vector3().copy(light.position),
        lengthM: span,
        radiusTopM: 0.08,
        radiusBottomM: span * slope,
        yaw: 0,
        tiltRad: 0,
        color: light.color,
        kind: 'explicit',
        light,
        flicker: light.flicker,
      });
      continue;
    }
    if (
      light.cone === false ||
      light.groundGlow === false ||
      span < t.autoLightConeMinHeightM ||
      light.intensity < t.autoLightConeMinIntensity
    )
      continue;
    const lengthM = Math.min(span, t.autoLightConeMaxLengthM);
    out.push({
      head: new Vector3().copy(light.position),
      lengthM,
      radiusTopM: 0.16,
      radiusBottomM: Math.min(lengthM * slope * 0.95, light.range * 0.42),
      yaw: 0,
      tiltRad: 0,
      color: light.color,
      kind: 'autoLight',
      light,
      flicker: light.flicker,
    });
  }
  for (const sign of signs ?? []) {
    if (sign.kind !== 'neon') continue;
    const bottomY = sign.position.y - sign.size.h * 0.42;
    const span = bottomY - floorY;
    if (span < t.signConeMinHeightM) continue;
    const lengthM = Math.min(span, t.signConeMaxLengthM);
    const color = signGlowColor(sign, lights, t.signGlowLightRangeM);
    const outDist = 0.18;
    const head = new Vector3(
      sign.position.x + Math.sin(sign.yaw) * outDist,
      bottomY,
      sign.position.z + Math.cos(sign.yaw) * outDist,
    );
    out.push({
      head,
      lengthM,
      radiusTopM: Math.max(sign.size.w * 0.34, 0.25),
      radiusBottomM: Math.max(sign.size.w * 0.72, lengthM * 0.48),
      yaw: sign.yaw,
      tiltRad: t.signConeForwardTilt,
      color,
      kind: 'sign',
      flicker: typeof sign.flicker === 'object' ? sign.flicker : undefined,
    });
  }
  return out;
}

const atmoVertex = /* glsl */ `
  attribute vec4 coneGlow;
  varying float vHeight;
  varying float vFacing;
  varying float vCamDist;
  varying vec4 vGlow;
  void main() {
    vHeight = -position.y;
    vGlow = coneGlow;
    vec3 localN = normalize(vec3(position.x, 0.35, position.z) + vec3(1e-5, 0.0, 0.0));
    mat3 normalM = mat3(modelMatrix) * mat3(instanceMatrix);
    vec3 worldN = normalize(normalM * localN);
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec3 toCam = cameraPosition - world.xyz;
    vCamDist = length(toCam);
    vFacing = abs(dot(worldN, toCam / max(vCamDist, 1e-4)));
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const atmoFragment = /* glsl */ `
  uniform float heightPower, edgePower, nearFadeM;
  varying float vHeight;
  varying float vFacing;
  varying float vCamDist;
  varying vec4 vGlow;
  void main() {
    if (vGlow.a <= 1e-4) discard;
    float nearFade = nearFadeM > 0.0 ? smoothstep(nearFadeM * 0.25, nearFadeM, vCamDist) : 1.0;
    float topSoft = smoothstep(0.0, 0.18, vHeight);
    float a = pow(clamp(1.0 - vHeight, 0.0, 1.0), heightPower) * topSoft
      * pow(clamp(vFacing, 0.0, 1.0), edgePower) * nearFade * vGlow.a;
    gl_FragColor = vec4(vGlow.rgb, a);
    #include <colorspace_fragment>
  }
`;

/**
 * Wszystkie kolorowe stożki świateł i neonów pokoju w jednym wywołaniu (`InstancedMesh`, 1 draw call).
 * Szanuje jakość `low`/tryb `lite` (automatyczne stożki znikają, zostają tylko jawne),
 * migotanie, zaniki zasilania i wyłączanie lamp mechanizmami.
 */
export class AtmosphericCones {
  readonly root = new Group();
  readonly mesh?: InstancedMesh<CylinderGeometry, ShaderMaterial>;
  private readonly glow?: InstancedBufferAttribute;
  private readonly seeds: number[];
  private timeS = 0;
  private disposed = false;

  constructor(
    private readonly defs: readonly AtmosphericConeDef[],
    seed: string | number = 'atmo-cones',
  ) {
    const rng = new Rng(seed);
    this.seeds = defs.map((_, i) => rng.fork(String(i)).getState());
    if (!defs.length) return;
    // Stożek ścięty (góra 0.28, dół 1.0): miękko dopasowuje się do szyldów i opraw sufitowych.
    const geometry = new CylinderGeometry(0.28, 1, 1, 20, 1, true);
    geometry.translate(0, -0.5, 0);
    const glow = new InstancedBufferAttribute(
      new Float32Array(defs.length * 4),
      4,
    );
    glow.setUsage(DynamicDrawUsage);
    defs.forEach((def, i) => {
      const c = cityColor(def.color);
      glow.setXYZW(i, c.r, c.g, c.b, 0);
    });
    geometry.setAttribute('coneGlow', glow);
    const material = new ShaderMaterial({
      vertexShader: atmoVertex,
      fragmentShader: atmoFragment,
      uniforms: {
        tint: { value: cityColor(defs[0]!.color) },
        heightPower: { value: tuning.city.lampConePower },
        edgePower: { value: tuning.city.lampConeEdgePower + 0.65 },
        nearFadeM: { value: tuning.city.lampConeNearFadeM },
      },
      transparent: true,
      blending: AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
    material.userData.bloom = false;
    const mesh = new InstancedMesh(geometry, material, defs.length);
    mesh.name = 'city-atmo-cones';
    mesh.frustumCulled = false;
    mesh.userData.noOutline = true;
    mesh.renderOrder = tuning.city.glowRenderOrder;
    const matrix = new Matrix4();
    const quat = new Quaternion();
    const euler = new Euler();
    const scale = new Vector3();
    defs.forEach((def, i) => {
      euler.set(-def.tiltRad, def.yaw, 0, 'YXZ');
      quat.setFromEuler(euler);
      const radius = Math.max(def.radiusBottomM, def.radiusTopM, 0.2);
      scale.set(radius, Math.max(def.lengthM, 0.2), radius);
      matrix.compose(def.head, quat, scale);
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    this.glow = glow;
    this.mesh = mesh;
    this.root.add(mesh);
  }

  update(_dtWorldS: number, dtRealS: number, _camera: Camera): void {
    void _dtWorldS;
    void _camera;
    const mesh = this.mesh;
    const glow = this.glow;
    if (this.disposed || !mesh || !glow) return;
    this.timeS += Math.max(0, dtRealS);
    const t = tuning.city;
    const u = mesh.material.uniforms;
    u.heightPower!.value = t.lampConePower;
    u.edgePower!.value = t.lampConeEdgePower + 0.65;
    u.nearFadeM!.value = t.lampConeNearFadeM;
    const flashes = loadSettings().flashes;
    const power = getPowerLevel();
    const autoOn = !getLiteFx() && getQuality().outline > 0;
    let dirty = false;
    for (let i = 0; i < this.defs.length; i++) {
      const def = this.defs[i]!;
      let base =
        def.kind === 'explicit'
          ? t.lampConeOpacity
          : def.kind === 'autoLight'
            ? autoOn
              ? t.autoLightConeOpacity
              : 0
            : autoOn
              ? t.signConeOpacity
              : 0;
      if (base > 0 && def.light) {
        base *=
          (blackoutLightScale.get(def.light) ?? 1) *
          (mechanismLightScale.get(def.light) ?? 1);
      }
      const next = Math.fround(
        base *
          power *
          sourceFlicker(def.flicker, this.timeS, this.seeds[i]!, flashes),
      );
      if (glow.getW(i) !== next) {
        glow.setW(i, next);
        dirty = true;
      }
    }
    if (dirty) glow.needsUpdate = true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    disposeCityGroup(this.root);
  }
}
