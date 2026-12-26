import {
  HalfFloatType,
  NearestFilter,
  RGFormat,
  ShaderMaterial,
  Vector2,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { IUniform, Texture, WebGLRenderer } from 'three';
import { tuning } from '../core/tuning';
import { FullscreenPass, fullscreenVertex } from './fullscreen';
import { getQuality } from './quality';

/** Bufor cienia ma połowę szerokości i wysokości celu normalnych. */
const AO_SCALE = 0.5;
export const AO_MAX_SAMPLES = 16;
/** Wykładnik rozkładu próbek: >1 zagęszcza je przy środku (skala styku). */
const SAMPLE_POWER = 1.6;

/**
 * Siła cienia w kompozycji (0 = przebiegi pominięte). Motywy bez powierzchni miasta (`white`,
 * symulacja) zostają bez cienia, a jakość `low` omija cały pipeline stylu.
 */
export function aoStrength(perspective = true): number {
  const ao = tuning.ao;
  if (!perspective || ao.enabled <= 0) return 0;
  if (getQuality().aoSamples <= 0 || tuning.render.citySurfaceDetail <= 0)
    return 0;
  return Math.min(Math.max(ao.strength * tuning.render.aoScale, 0), 1);
}

/** Zanik okluzji z odległością próbki `d` (m) w zasięgu `radius` (lustro GLSL). */
export function aoFalloff(d: number, radius: number): number {
  const t = d / Math.max(radius, 1e-3);
  return Math.max(1 - t * t, 0);
}

/** Wspólne uniformy bufora normalnych/głębi, po referencji z `StylePipeline`. */
export type AoSharedUniforms = Record<
  | 'normalMap'
  | 'depthMap'
  | 'viewmodelNormalDepthMap'
  | 'viewmodelActive'
  | 'cameraNear'
  | 'cameraFar'
  | 'inverseProjection'
  | 'texelSize',
  IUniform
>;

const common = /* glsl */ `
  #include <packing>
  uniform sampler2D normalMap;
  uniform sampler2D depthMap;
  uniform sampler2D viewmodelNormalDepthMap;
  uniform bool viewmodelActive;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform mat4 inverseProjection;
  uniform vec2 texelSize;
  vec3 viewRayAt(vec2 uv) {
    return vec3((uv * 2.0 - 1.0) * vec2(inverseProjection[0][0], inverseProjection[1][1]), -1.0);
  }
  float metric(float raw) { return -perspectiveDepthToViewZ(raw, cameraNear, cameraFar); }
`;

/**
 * Okluzja z dwóch zasięgów na wspólnym zestawie próbek. Wynik: R = okluzja 0..1, G = głębia (m);
 * G = 0 oznacza piksel bez powierzchni świata (niebo, ręce) i wypada z rozmycia.
 */
const occlusionFragment = /* glsl */ `
  ${common}
  uniform int aoSamples;
  /** x: zasięg styku, y: zasięg kąta (m), z: siła styku, w: siła kąta. */
  uniform vec4 aoScales;
  /** x: próg kąta (cos), y: największy promień (część wysokości), z/w: zanik z odległością (m). */
  uniform vec4 aoLimits;
  float falloff(float d, float radius) { return max(1.0 - d * d / (radius * radius), 0.0); }
  void main() {
    ivec2 cell = ivec2(gl_FragCoord.xy);
    ivec2 texel = cell * 2;
    float raw = texelFetch(depthMap, texel, 0).x;
    if (raw >= 1.0 || (viewmodelActive && texelFetch(viewmodelNormalDepthMap, texel, 0).x < 1.0)) {
      gl_FragColor = vec4(0.0);
      return;
    }
    float depth = metric(raw);
    if (depth > aoLimits.w) { gl_FragColor = vec4(0.0, depth, 0.0, 1.0); return; }
    vec2 uv = (vec2(texel) + 0.5) * texelSize;
    vec3 origin = viewRayAt(uv) * depth;
    vec3 normal = normalize(texelFetch(normalMap, texel, 0).xyz * 2.0 - 1.0);
    // Promień w pikselach pełnego bufora; obcięty przy kamerze razem z zasięgiem w metrach.
    float pxPerM = 0.5 / (texelSize.y * inverseProjection[1][1] * depth);
    float radiusPx = aoScales.y * pxPerM;
    float cutPx = min(radiusPx, aoLimits.y / texelSize.y);
    float room = aoScales.y * cutPx / max(radiusPx, 1e-3);
    float contact = min(aoScales.x, room);
    // Stały wzór 4×4: obrót i przesunięcie promienia; rozmycie o okresie 4 usuwa go w całości.
    int index = (cell.x & 3) + (cell.y & 3) * 4;
    float turn = float((index * 7) & 15) / 16.0;
    float jitter = (float((index * 11 + 5) & 15) + 0.5) / 16.0;
    vec2 sum = vec2(0.0);
    vec2 open = vec2(1e-3);
    for (int i = 0; i < ${AO_MAX_SAMPLES}; i++) {
      if (i >= aoSamples) break;
      float t = pow((float(i) + jitter) / float(aoSamples), ${SAMPLE_POWER.toFixed(2)});
      float angle = (float(i) * 0.61803399 + turn) * 6.2831853;
      vec2 at = uv + vec2(cos(angle), sin(angle)) * max(t * cutPx, 1.5) * texelSize;
      float flatDistance = t * room;
      open += vec2(falloff(flatDistance, contact), falloff(flatDistance, room));
      if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) continue;
      float sampleRaw = texture2D(depthMap, at).x;
      if (sampleRaw >= 1.0) continue;
      vec3 delta = viewRayAt(at) * metric(sampleRaw) - origin;
      float d = max(length(delta), 1e-4);
      // Próg rośnie z głębią: krok kwantyzacji i gładkie normalne niskich siatek nie cieniują same siebie.
      // Nasycenie od ok. 25° nad płaszczyzną: cień schodzi z kąta łagodnie, nie tylko przy samej krawędzi.
      float cosine = clamp((dot(delta, normal) / d - aoLimits.x - 0.002 * depth / d) * 3.0, 0.0, 1.0);
      sum += cosine * vec2(falloff(d, contact), falloff(d, room));
    }
    vec2 occluded = clamp(sum / open * aoScales.zw, 0.0, 1.0);
    float result = 1.0 - (1.0 - occluded.x) * (1.0 - occluded.y);
    result *= 1.0 - smoothstep(aoLimits.z, aoLimits.w, depth);
    gl_FragColor = vec4(result, depth, 0.0, 1.0);
  }
`;

/** Pięć próbek na oś z wagami 0,5/1/1/1/0,5: pełny okres wzoru 4×4, bez mieszania przez krawędzie. */
const blurFragment = /* glsl */ `
  ${common}
  uniform sampler2D map;
  uniform ivec2 direction;
  void main() {
    ivec2 cell = ivec2(gl_FragCoord.xy);
    ivec2 last = textureSize(map, 0) - 1;
    vec2 center = texelFetch(map, cell, 0).xy;
    if (center.y <= 0.0) { gl_FragColor = vec4(0.0); return; }
    vec3 normal = texelFetch(normalMap, cell * 2, 0).xyz * 2.0 - 1.0;
    float plane = dot(normal, viewRayAt((vec2(cell * 2) + 0.5) * texelSize)) * center.y;
    float sum = center.x;
    float weights = 1.0;
    for (int i = -2; i <= 2; i++) {
      if (i == 0) continue;
      ivec2 at = clamp(cell + direction * i, ivec2(0), last);
      vec2 tap = texelFetch(map, at, 0).xy;
      if (tap.y <= 0.0) continue;
      // Głębia, jaką miałaby próbka na płaszczyźnie środka: posadzka pod małym kątem też się rozmywa.
      float slope = dot(normal, viewRayAt((vec2(at * 2) + 0.5) * texelSize));
      float expected = plane * slope > 1e-6 ? plane / slope : center.y;
      float weight = (abs(i) == 2 ? 0.5 : 1.0)
        * (1.0 - smoothstep(0.01, 0.04, abs(tap.y - expected) / center.y));
      sum += tap.x * weight;
      weights += weight;
    }
    gl_FragColor = vec4(sum / weights, center.y, 0.0, 1.0);
  }
`;

/** Fragment kompozycji: odczyt bufora 1/2 z wagą głębi, potem chłodny cień zamiast czerni. */
export const aoCompositeShader = /* glsl */ `
  uniform sampler2D aoMap;
  uniform float aoAmount;
  uniform float aoCurve;
  uniform vec3 aoColor;
  uniform sampler2D emissionMask;
  uniform bool emissionMaskActive;
  /** Jasność (najsilniejszy kanał), od której i przy której piksel uznajemy za świecący. */
  uniform vec2 aoEmissiveRange;
  uniform float aoEnemy;

  float aoAt(float depth) {
    ivec2 pixel = ivec2(gl_FragCoord.xy);
    ivec2 base = pixel / 2;
    vec2 part = vec2(pixel - base * 2) * 0.5;
    ivec2 last = textureSize(aoMap, 0) - 1;
    float sum = 0.0;
    float weights = 1e-5;
    for (int y = 0; y <= 1; y++) {
      for (int x = 0; x <= 1; x++) {
        float w = (x == 0 ? 1.0 - part.x : part.x) * (y == 0 ? 1.0 - part.y : part.y);
        if (w <= 0.0) continue;
        vec2 tap = texelFetch(aoMap, min(base + ivec2(x, y), last), 0).xy;
        if (tap.y <= 0.0) continue;
        w /= 0.002 + abs(tap.y - depth) / depth;
        sum += tap.x * w;
        weights += w;
      }
    }
    return sum / weights;
  }
  vec3 applyAo(vec3 rgb, vec3 source, float depth) {
    float hot = max(source.r, max(source.g, source.b));
    float lit = smoothstep(aoEmissiveRange.x, aoEmissiveRange.y, hot);
    if (emissionMaskActive) lit = max(lit, clamp(texture2D(emissionMask, vUv).a, 0.0, 1.0));
    // Czerwień wrogów (zarezerwowana, poza otoczeniem) dostaje tylko część cienia: sylwetka zostaje czytelna.
    float enemy = smoothstep(0.86, 0.94, 1.0 - max(source.g, source.b) / max(source.r, 1e-4));
    lit = max(lit, enemy * (1.0 - aoEnemy));
    float shade = pow(aoAt(depth), aoCurve) * aoAmount * (1.0 - lit);
    return mix(rgb, aoColor * dot(rgb, vec3(0.299, 0.587, 0.114)), shade);
  }
`;

/** Cień otoczenia w przestrzeni ekranu: okluzja i dwa rozmycia w 1/2 rozdzielczości. */
export class AmbientOcclusionPass {
  private readonly raw = createTarget();
  private readonly blurred = createTarget();
  private readonly uniforms;
  private readonly occlusion: FullscreenPass;
  private readonly blur: FullscreenPass;

  constructor(shared: AoSharedUniforms) {
    this.uniforms = {
      ...shared,
      aoSamples: { value: 0 },
      aoScales: { value: new Vector4() },
      aoLimits: { value: new Vector4() },
      map: { value: this.raw.texture as Texture },
      direction: { value: new Vector2(1, 0) },
    };
    const pass = (fragmentShader: string) =>
      new FullscreenPass(
        new ShaderMaterial({
          uniforms: this.uniforms,
          vertexShader: fullscreenVertex,
          fragmentShader,
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      );
    this.occlusion = pass(occlusionFragment);
    this.blur = pass(blurFragment);
  }

  get texture(): Texture {
    return this.raw.texture;
  }

  /** Rozmiar bufora rysowania w pikselach. */
  setSize(width: number, height: number): void {
    for (const target of [this.raw, this.blurred])
      target.setSize(
        Math.max(1, Math.floor(width * AO_SCALE)),
        Math.max(1, Math.floor(height * AO_SCALE)),
      );
  }

  render(renderer: WebGLRenderer): void {
    const ao = tuning.ao;
    const u = this.uniforms;
    u.aoSamples.value = Math.min(
      Math.round(getQuality().aoSamples),
      AO_MAX_SAMPLES,
    );
    u.aoScales.value.set(
      Math.max(ao.contactRadiusM, 1e-2),
      Math.max(ao.roomRadiusM, 1e-2),
      Math.max(ao.contactGain, 0),
      Math.max(ao.roomGain, 0),
    );
    u.aoLimits.value.set(
      ao.bias,
      Math.max(ao.maxScreenRadius, 1e-3),
      ao.fadeNearM,
      Math.max(ao.fadeFarM, ao.fadeNearM + 1e-3),
    );
    this.occlusion.render(renderer, this.raw, 'ao');
    u.map.value = this.raw.texture;
    u.direction.value.set(1, 0);
    this.blur.render(renderer, this.blurred, 'ao');
    u.map.value = this.blurred.texture;
    u.direction.value.set(0, 1);
    this.blur.render(renderer, this.raw, 'ao');
  }

  dispose(): void {
    this.raw.dispose();
    this.blurred.dispose();
    this.occlusion.dispose();
    this.blur.dispose();
  }
}

function createTarget(): WebGLRenderTarget {
  return new WebGLRenderTarget(1, 1, {
    format: RGFormat,
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });
}
