import type { horizonParameters } from './horizon';
import {
  Color,
  DepthTexture,
  HalfFloatType,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  ShaderMaterial,
  SkinnedMesh,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type {
  Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  Texture,
  WebGLRenderer,
} from 'three';
import type { EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { loadSettings } from '../core/save';
import {
  AmbientOcclusionPass,
  aoCompositeShader,
  aoStrength,
} from './ambientOcclusion';
import { BloomPass } from './bloom';
import { getBladeGlowState } from './bladeGlowState';
import { colorGradingGlsl } from './colorGrading';
import { FrameScene } from './frameScene';
import { FxaaPass } from './fxaa';
import { getQuality, getResolutionScale } from './quality';
import { ReflectionPass, WetNormals } from './reflections';
import { DrawRuns } from './drawRuns';
import { surfaceTexture, texturesSettled } from './surfaceTextures';
import { FullscreenPass, fullscreenVertex } from './fullscreen';
import {
  KEY_LIGHT_DIRECTION,
  KeyShadowPass,
  keyShadowShader,
  keyShadowStrength,
} from './keyShadows';
import { syncLightShaping } from './lightShaping';
import { syncMaterials } from './materials';
import { hasFoliage, hideNoOutline } from './noOutline';
import { PostFxPass, PostFxState } from './postFx';
import {
  hasViewmodel,
  renderWithViewmodel,
  viewmodelNear,
} from './viewmodelLayer';
import { frameProfiler } from './frameProfiler';

/** Ustawienia konturu zależnego od odległości (pola z `tuning.render`). */
export interface OutlineFade {
  outlineFadeNear: number;
  outlineFadeFar: number;
  outlineFarNormal: number;
  outlineFarOuter: number;
}

/**
 * Odpowiednik shadera kompozycji (TS, do testów i strojenia): mnożniki linii w odległości `depth` m.
 * `normal` — siła linii wewnątrz bryły; `depthInside` — siła obrysu sylwetki po stronie obiektu
 * (po stronie tła obrys zostaje zawsze pełny).
 */
export function outlineFadeAt(
  depth: number,
  fade: OutlineFade,
): { far: number; normal: number; depthInside: number } {
  const far = smoothstep(
    fade.outlineFadeNear,
    Math.max(fade.outlineFadeFar, fade.outlineFadeNear + 1e-3),
    depth,
  );
  return {
    far,
    normal: 1 - far * (1 - fade.outlineFarNormal),
    depthInside: 1 - far * fade.outlineFarOuter,
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

type InkParameters = Pick<
  typeof tuning.render,
  | 'inkWidth'
  | 'inkRefDistanceM'
  | 'inkMinScale'
  | 'inkNearScale'
  | 'inkDilationMinPx'
  | 'inkFadeNearM'
  | 'inkFadeFarM'
  | 'inkNormalScale'
  | 'inkNormalFadeNearM'
  | 'inkNormalFadeFarM'
>;

/** Odpowiednik formuł tuszu świata w shaderze; promienie w px, głębia w metrach. */
export function inkAt(depth: number, ink: InkParameters) {
  const radius =
    ink.inkWidth *
    Math.min(
      ink.inkNearScale,
      Math.max(ink.inkMinScale, ink.inkRefDistanceM / Math.max(depth, 1e-3)),
    );
  const normalRadius = radius * ink.inkNormalScale;
  const opacity =
    1 -
    smoothstep(
      ink.inkFadeNearM,
      Math.max(ink.inkFadeFarM, ink.inkFadeNearM + 1e-3),
      depth,
    );
  return {
    radius,
    normalRadius,
    dilation: radius < ink.inkDilationMinPx ? 0 : radius,
    normalDilation: normalRadius < ink.inkDilationMinPx ? 0 : normalRadius,
    opacity,
    normalOpacity:
      opacity *
      (1 -
        smoothstep(
          ink.inkNormalFadeNearM,
          Math.max(ink.inkNormalFadeFarM, ink.inkNormalFadeNearM + 1e-3),
          depth,
        )),
  };
}

/** Bok kafla mapy tuszu i jego zakładka (px): najdalsza próbka tuszu musi mieścić się w zakładce. */
export const INK_TILE_PX = 4;
export const INK_TILE_MARGIN_PX = 3;

/** Najdalszy piksel (Czebyszew), który kompozycja czyta przy szukaniu i pogrubianiu tuszu. */
export function inkReachPx(ink: {
  inkWidth: number;
  inkViewmodelWidth: number;
  inkNearScale: number;
  outlineThickness: number;
}): number {
  const radius =
    Math.max(ink.inkWidth, ink.inkViewmodelWidth) *
    Math.max(1, ink.inkNearScale);
  return Math.floor(0.5 + Math.max(radius, ink.outlineThickness));
}

const inkShader = /* glsl */ `
  uniform float inkWidth;
  uniform float inkNearScale;
  uniform float inkRefDistanceM;
  uniform float inkMinScale;
  uniform float inkDilationMinPx;
  uniform float inkFadeNearM;
  uniform float inkFadeFarM;
  uniform float inkNormalScale;
  uniform float inkNormalFadeNearM;
  uniform float inkNormalFadeFarM;
  uniform float inkViewmodelWidth;
  uniform float inkViewmodelMaxRadiusPx;

  float inkRadiusAt(float depth) {
    return inkWidth * clamp(inkRefDistanceM / max(depth, 1e-3), inkMinScale, inkNearScale);
  }
  vec2 inkOpacityAt(float depth) {
    float outer = 1.0 - smoothstep(inkFadeNearM, max(inkFadeFarM, inkFadeNearM + 1e-3), depth);
    float inner = 1.0 - smoothstep(inkNormalFadeNearM, max(inkNormalFadeFarM, inkNormalFadeNearM + 1e-3), depth);
    return vec2(outer, outer * inner);
  }
`;

const layerDepthShader = /* glsl */ `
  uniform sampler2D depthMap;
  uniform sampler2D viewmodelNormalDepthMap;
  uniform sampler2D viewmodelColorDepthMap;
  uniform bool viewmodelActive;
  uniform sampler2D colorDepthMap;
  uniform bool foliageActive;
  uniform float cameraNear;
  uniform float cameraFar;
  uniform float viewmodelNear;
  uniform bool perspective;

  float layerDepth(vec2 uv) {
    // Ujemna wartość identyfikuje piksel viewmodelu niezależnie od głębi świata.
    if (viewmodelActive) {
      float depth = textureLod(viewmodelNormalDepthMap, uv, 0.0).x;
      if (depth < 1.0) return depth - 1.0;
    }
    return textureLod(depthMap, uv, 0.0).x;
  }

  // Piksel viewmodelu w kolorze (głębia koloru < 1), także z obiektów bez konturu.
  bool viewmodelColorAt(vec2 uv) {
    return viewmodelActive && texture2D(viewmodelColorDepthMap, uv).x < 1.0;
  }

  // Obiekt viewmodelu bez konturu (rdzeń ostrza, błysk) zasłania bryłę z konturem lub świat:
  // jego głębia koloru jest wyraźnie bliżej niż głębia bufora normalnych. Tam nie ma linii.
  bool inkSuppressedAt(vec2 uv) {
    if (!viewmodelColorAt(uv)) return false;
    return texture2D(viewmodelColorDepthMap, uv).x <
      texture2D(viewmodelNormalDepthMap, uv).x - 5e-4;
  }

  // Listowie nie trafia do bufora normalnych: gdzie zasłania bryłę, tam jej tusz znika.
  bool foliageCovers(vec2 uv, float depth) {
    return foliageActive && depth >= 0.0 && texture2D(colorDepthMap, uv).x < depth - 2e-6;
  }

  float metricDepth(float depth) {
    float near = depth < 0.0 ? viewmodelNear : cameraNear;
    float raw = depth < 0.0 ? depth + 1.0 : depth;
    return -(perspective
      ? perspectiveDepthToViewZ(raw, near, cameraFar)
      : orthographicDepthToViewZ(raw, near, cameraFar));
  }
`;

/**
 * Poprawka na płaszczyznę: o ile względnie zmienia się głębia (z_s / z_c - 1) w innym piksełu, jeśli
 * obie próbki leżą na płaszczyźnie o normalnej `n` (przestrzeń widoku) przechodzącej przez piksel
 * środkowy. Promień widoku r = (u, v, -1), z = d / (n · r). Bez tego posadzka widziana pod bardzo
 * małym kątem (oko tuż nad jej poziomem) ma duży względny skok głębi między pikselami i cały pas
 * przy horyzoncie dostaje kontur. Zwraca 0, gdy płaszczyzny nie da się przewidzieć.
 */
export function planeDepthDelta(
  normal: readonly [number, number, number],
  rayCenter: readonly [number, number, number],
  raySample: readonly [number, number, number],
  limit: number,
): number {
  const center =
    normal[0] * rayCenter[0] +
    normal[1] * rayCenter[1] +
    normal[2] * rayCenter[2];
  const sample =
    normal[0] * raySample[0] +
    normal[1] * raySample[1] +
    normal[2] * raySample[2];
  if (center * sample <= 1e-8) return 0;
  return Math.min(Math.max(center / sample - 1, -limit), limit);
}

const planeShader = /* glsl */ `
  uniform mat4 inverseProjection;
  uniform float planeDeltaLimit;
  vec3 viewRayAt(vec2 uv) {
    return vec3((uv * 2.0 - 1.0) * vec2(inverseProjection[0][0], inverseProjection[1][1]), -1.0);
  }
  // Lustro planeDepthDelta (TS, testy).
  float planeDepthDelta(vec3 n, vec3 rayCenter, vec2 uv) {
    float center = dot(n, rayCenter);
    float sampleCos = dot(n, viewRayAt(uv));
    if (center * sampleCos <= 1e-8) return 0.0;
    return clamp(center / sampleCos - 1.0, -planeDeltaLimit, planeDeltaLimit);
  }
`;

const fragmentShader = /* glsl */ `
  #include <packing>
  ${inkShader}
  ${layerDepthShader}
  uniform sampler2D colorMap;
  uniform sampler2D normalMap;
  uniform vec2 texelSize;
  uniform float thickness;
  uniform float depthThreshold;
  uniform float normalThreshold;
  uniform float outlineFadeNear;
  uniform float outlineFadeFar;
  uniform float outlineFarNormal;
  uniform float outlineFarOuter;
  uniform vec3 outlineColor;
  uniform sampler2D bloomMap;
  uniform float bloomStrength;
  uniform mat3 cameraRotation;
  uniform float fogStrength;
  uniform float skyFlash;
  uniform vec3 skyFlashColor;
  uniform float skyFlashFogScale;
  uniform float skyFlashFogNearM;
  uniform float skyFlashFogFarM;
  uniform float fogNear;
  uniform float fogFar;
  uniform vec3 fogColor;
  uniform mat4 cameraWorld;
  uniform vec3 eyePosition;
  uniform float floorY;
  uniform float heightFogDensity;
  uniform float heightFogFalloff;
  uniform sampler2D reflectionMap;
  uniform mat4 reflectionProjection;
  uniform float reflectionStrength;
  uniform float reflectionDistortion;
  uniform float reflectionPuddles;
  uniform float floorTolerance;
  uniform sampler2D puddleMap;
  uniform float puddleReady;
  uniform float puddleEdgeLow;
  uniform float puddleEdgeHigh;
  uniform float puddleDryReflect;
  uniform float puddleReflectBoost;
  uniform float puddleDarken;
  uniform float puddleRippleDistortion;
  uniform float puddleRippleHighlight;
  uniform float puddleRippleScale;
  uniform float puddleRippleSpeed;
  uniform vec3 skySheenColor;
  uniform float skySheenDry;
  uniform float rainRippleAmount;
  uniform float inkEdgeSoftness;
  uniform float inkDilationSoftPx;
  uniform float normalRibSuppress;
  uniform float normalRibThreshold;
  uniform vec3 enemyInkColor;
  uniform vec3 enemyInkDarkBgColor;
  uniform float enemyInkStrength;
  uniform vec2 enemyInkRange;
  uniform vec3 bladeLightPos;
  uniform vec3 bladeLightColor;
  uniform float bladeLightStrength;
  uniform float bladeLightRange;
  uniform float renderTime;
  uniform float aspect;
  uniform float vignetteStrength;
  uniform float vignetteRadius;
  uniform float vignetteSoftness;
  uniform sampler2D edgeMap;
  uniform sampler2D inkTileMap;
  uniform bool inkTilesActive;
  #define INK_TILE_PX ${INK_TILE_PX}
  uniform float celBands;
  uniform float celStrength;
  uniform float celSoftness;
  uniform float celSoftLow;
  uniform float celSoftHigh;
  uniform float hatchStrength;
  uniform float hatchThreshold;
  uniform float hatchSpacing;
  uniform float paintStrength;
  varying vec2 vUv;
  ${aoCompositeShader}
  ${keyShadowShader}
  ${colorGradingGlsl}

  vec3 normalAt(vec2 uv) {
    return textureLod(normalMap, uv, 0.0).xyz * 2.0 - 1.0;
  }
  ${planeShader}

  // Głębia źródła maski, nie tła, ogranicza grubość dylatacji dalekiej sylwetki.
  vec2 inkSample(vec2 uv, float distancePx) {
    vec4 sampleEdge = textureLod(edgeMap, uv, 0.0);
    vec2 radius = inkRadiusAt(abs(sampleEdge.a)) * vec2(1.0, inkNormalScale);
    if (inkDilationSoftPx > 0.0) {
      float s = inkDilationSoftPx;
      vec2 enabled = smoothstep(vec2(inkDilationMinPx - s * 0.5), vec2(inkDilationMinPx + s * 0.5), radius);
      vec2 reach = smoothstep(vec2(distancePx - s), vec2(distancePx + s), radius + 1e-3);
      return sampleEdge.rg * enabled * reach;
    }
    return sampleEdge.rg * step(vec2(inkDilationMinPx), radius) * step(vec2(distancePx), radius + 1e-3);
  }

  /** Tusz świata: maska 1 px pogrubiona osobno dla sylwetki i detalu; kanał bez linii w kaflu jest pusty. */
  float worldInk(float nearest, vec2 lines) {
    vec2 radius = inkRadiusAt(nearest) * vec2(1.0, inkNormalScale);
    vec2 core = textureLod(edgeMap, vUv, 0.0).rg;
    vec2 ink = core;
    vec2 hits = vec2(0.0);
    bool outline = lines.r > 0.0 && radius.x >= inkDilationMinPx;
    bool detail = lines.g > 0.0 && radius.y >= inkDilationMinPx;
    if (outline || detail) {
      for (int i = 0; i < 12; i++) {
        float a = float(i) * 0.5235988;
        vec2 dir = vec2(cos(a), sin(a)) * texelSize;
        vec2 outer = vec2(0.0);
        vec2 inner = vec2(0.0);
        if (outline) {
          outer.x = inkSample(vUv + dir * radius.x, radius.x).r;
          inner.x = inkSample(vUv + dir * radius.x * 0.5, radius.x * 0.5).r;
        }
        if (detail) {
          outer.y = inkSample(vUv + dir * radius.y, radius.y).g;
          inner.y = inkSample(vUv + dir * radius.y * 0.5, radius.y * 0.5).g;
        }
        ink = max(ink, max(outer, inner));
        hits += outer + inner;
      }
    }
    // Gęste detale zachowują samą maskę 1 px; każdy kanał ma własny promień i krycie.
    ink = max(core, ink * (1.0 - smoothstep(vec2(0.5), vec2(0.8), hits / 24.0)));
    return max(ink.r, ink.g);
  }

  // Bez rąk w kaflu: głębia rośnie z odległością, więc wystarczy najmniejsza surowa próbka świata.
  float nearestWorldDepth(float center) {
    float inkReach = max(inkWidth, inkViewmodelWidth) * inkNearScale;
    float nearest = center;
    for (int y = -1; y <= 1; y++)
      for (int x = -1; x <= 1; x++) {
        if (x == 0 && y == 0) continue;
        vec2 at = vec2(float(x), float(y)) * texelSize;
        nearest = min(nearest, textureLod(depthMap, vUv + at * thickness, 0.0).x);
        nearest = min(nearest, textureLod(depthMap, vUv + at * inkReach, 0.0).x);
      }
    return nearest;
  }

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }
  /** Dwie obrócone warstwy kręgów od kropel deszczu w kałuży: xy = odkształcenie UV, z = błysk grzbietu. */
  vec3 rainRipplesLayer(vec2 p, float t) {
    vec2 cell = floor(p);
    vec2 local = fract(p) - 0.5;
    vec2 h = hash22(cell);
    float age = fract(t + h.x);
    vec2 center = (h - 0.5) * 0.54;
    vec2 delta = local - center;
    float dist = length(delta);
    float radius = age * 0.44;
    float d = dist - radius;
    float env = exp(-d * d * 210.0) * (1.0 - age) * smoothstep(0.0, 0.07, age);
    vec2 dir = dist > 1e-4 ? delta / dist : vec2(0.0);
    float wave = sin(d * 46.0) * env;
    float crest = max(0.0, cos(d * 46.0)) * env;
    return vec3(dir * wave, crest);
  }
  vec3 rainRipples(vec2 xz, float t) {
    vec2 p1 = xz * puddleRippleScale;
    vec2 p2 = mat2(0.8, -0.6, 0.6, 0.8) * (xz * puddleRippleScale * 1.57 + vec2(3.7, 1.9));
    return rainRipplesLayer(p1, t) * 0.65 + rainRipplesLayer(p2, t * 1.19 + 0.37) * 0.55;
  }
  /** Wykrywa zarezerwowaną czerwień wrogów (ADR 0006); odrzuca bursztyn i ciepłe powierzchnie (g >> b). */
  float enemyRedMask(vec3 c) {
    float hiGB = max(c.g, c.b);
    float redness = 1.0 - hiGB / max(c.r, 1e-4);
    float notAmber = smoothstep(0.18, 0.55, c.b / max(c.g, 1e-4));
    return smoothstep(0.03, 0.1, c.r) * smoothstep(0.86, 0.94, redness) * notAmber;
  }
  float valueNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x),
                   mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x),
                   mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }

  void main() {
    float rawDepth = layerDepth(vUv);
    float centerDepth = max(metricDepth(rawDepth), 1e-4);
    float edge = 0.0;
    bool viewmodelInk = false;
    bool viewmodelColor = viewmodelColorAt(vUv);
    // Kafel wie, czy w zasięgu tuszu jest linia sylwetki, linia detalu i ręce. Czego nie ma, dałoby
    // dokładnie zero, więc pełny koszt (~100 odczytów na piksel) zostaje tylko przy dłoniach.
    vec3 lines = inkTilesActive
      ? texelFetch(inkTileMap, ivec2(vUv / texelSize) / INK_TILE_PX, 0).rgb
      : vec3(1.0);
    if (lines.b <= 0.0) {
      if (max(lines.r, lines.g) > 0.0) edge = worldInk(metricDepth(nearestWorldDepth(rawDepth)), lines.rg);
    } else {
      vec2 offset = texelSize * thickness;
      float dx = 0.0;
      float dy = 0.0;
      vec3 nx = vec3(0.0);
      vec3 ny = vec3(0.0);
      vec3 nL = vec3(0.0);
      vec3 nR = vec3(0.0);
      vec3 nT = vec3(0.0);
      vec3 nB = vec3(0.0);
      float nearest = centerDepth;
      // Najbliższa próbka po odjęciu płaszczyzny środka (względem środka, <= 0).
      float closest = 0.0;
      bool planar = perspective && rawDepth >= 0.0 && rawDepth < 1.0;
      vec3 centerNormal = planar ? normalAt(vUv) : vec3(0.0);
      vec3 centerRay = viewRayAt(vUv);
      viewmodelInk = rawDepth < 0.0;
      bool layerEdge = false;
      float inkReach = max(inkWidth, inkViewmodelWidth) * inkNearScale;
      for (int y = -1; y <= 1; y++) {
        for (int x = -1; x <= 1; x++) {
          if (x == 0 && y == 0) continue;
          vec2 uv = vUv + vec2(float(x), float(y)) * offset;
          float wx = float(x) * (y == 0 ? 2.0 : 1.0);
          float wy = float(y) * (x == 0 ? 2.0 : 1.0);
          // Różnica względem środka ogranicza utratę precyzji daleko od kamery.
          float sampleRawDepth = layerDepth(uv);
          layerEdge = layerEdge || ((rawDepth < 0.0) != (sampleRawDepth < 0.0));
          float sampleDepth = metricDepth(sampleRawDepth);
          nearest = min(nearest, sampleDepth);
          float depth = (sampleDepth - centerDepth) / centerDepth;
          if (planar && sampleRawDepth >= 0.0 && sampleRawDepth < 1.0)
            depth -= planeDepthDelta(centerNormal, centerRay, uv);
          closest = min(closest, depth);
          dx += depth * wx;
          dy += depth * wy;
          vec3 sampleNormal = normalAt(uv);
          if (y == 0 && x == -1) nL = sampleNormal;
          if (y == 0 && x == 1) nR = sampleNormal;
          if (x == 0 && y == 1) nT = sampleNormal;
          if (x == 0 && y == -1) nB = sampleNormal;
          nx += sampleNormal * wx;
          ny += sampleNormal * wy;
          if (inkWidth > 0.0) {
            // Szukamy głębi obiektu również po zewnętrznej stronie grubego obrysu.
            vec2 probe = vUv + vec2(float(x), float(y)) * texelSize * inkReach;
            float probeDepth = layerDepth(probe);
            nearest = min(nearest, metricDepth(probeDepth));
            float probeRel = (metricDepth(probeDepth) - centerDepth) / centerDepth;
            if (planar && probeDepth >= 0.0 && probeDepth < 1.0)
              probeRel -= planeDepthDelta(centerNormal, centerRay, probe);
            closest = min(closest, probeRel);
            viewmodelInk = viewmodelInk || probeDepth < 0.0 || sampleRawDepth < 0.0;
          }
        }
      }
      float depthEdge = length(vec2(dx, dy)) / 8.0;
      float normalEdge = sqrt(dot(nx, nx) + dot(ny, ny)) / 8.0;
      float ribKeep = 1.0;
      if (normalRibSuppress > 0.0 && rawDepth >= 0.0 && normalEdge > normalThreshold * 0.5) {
        vec3 nC = planar ? centerNormal : normalAt(vUv);
        vec3 nL2 = normalAt(vUv + vec2(-2.0, 0.0) * offset);
        vec3 nR2 = normalAt(vUv + vec2(2.0, 0.0) * offset);
        vec3 nT2 = normalAt(vUv + vec2(0.0, 2.0) * offset);
        vec3 nB2 = normalAt(vUv + vec2(0.0, -2.0) * offset);
        float dL1 = length(nC - nL); float dR1 = length(nC - nR);
        float dL2 = length(nL - nL2); float dR2 = length(nR - nR2);
        float ribX = max(min(dL1, dR1), max(min(dL1, dR2), min(dR1, dL2)));
        float dT1 = length(nC - nT); float dB1 = length(nC - nB);
        float dT2 = length(nT - nT2); float dB2 = length(nB - nB2);
        float ribY = max(min(dT1, dB1), max(min(dT1, dB2), min(dB1, dT2)));
        ribKeep = 1.0 - normalRibSuppress * smoothstep(normalRibThreshold, normalRibThreshold + 0.45, max(ribX, ribY));
      }
      // Z odległością linie wewnątrz bryły (normalne) gasną, a obrys sylwetki (głębia) przechodzi
      // na stronę tła: cienkie kończyny dalekich wrogów zostają w swoim kolorze zamiast w kolorze linii.
      float far = smoothstep(outlineFadeNear, max(outlineFadeFar, outlineFadeNear + 1e-3), centerDepth);
      float behind = inkEdgeSoftness > 0.0
        ? smoothstep(depthThreshold * (1.0 - inkEdgeSoftness), depthThreshold * (1.0 + inkEdgeSoftness), -closest)
        : step(depthThreshold, -closest);
      float depthMask = inkEdgeSoftness > 0.0
        ? smoothstep(depthThreshold * (1.0 - inkEdgeSoftness), depthThreshold * (1.0 + inkEdgeSoftness), depthEdge)
        : step(depthThreshold, depthEdge);
      float normalMask = inkEdgeSoftness > 0.0
        ? smoothstep(normalThreshold * (1.0 - inkEdgeSoftness), normalThreshold * (1.0 + inkEdgeSoftness), normalEdge)
        : step(normalThreshold, normalEdge);
      float depthLine = layerEdge ? 1.0 : depthMask * mix(1.0, behind, far * outlineFarOuter);
      float normalLine = normalMask * (1.0 - far * (1.0 - outlineFarNormal)) * ribKeep;
      edge = max(depthLine, normalLine);
      if (thickness <= 0.0) edge = 0.0;
      if (inkWidth > 0.0 && thickness > 0.0) {
        if (viewmodelInk) {
          // Dotychczasowy tusz FPP, także po stronie tła: bez skalowania i nowego wygaszania.
          // Odległość strony viewmodelu: po stronie tła głębia środka byłaby głębią świata za ręką.
          float inkNear = 1.0 - smoothstep(outlineFadeNear * 0.5, max(outlineFadeFar, outlineFadeNear * 0.5 + 1e-3), nearest);
          float radius = inkViewmodelWidth * mix(1.0, inkNearScale, inkNear);
          if (rawDepth < 0.0) radius = min(radius, inkViewmodelMaxRadiusPx);
          float ink = edge;
          float hits = 0.0;
          for (int i = 0; i < 12; i++) {
            float a = float(i) * 0.5235988;
            vec2 dir = vec2(cos(a), sin(a)) * texelSize;
            float outer = textureLod(edgeMap, vUv + dir * radius, 0.0).b;
            float inner = textureLod(edgeMap, vUv + dir * radius * 0.5, 0.0).b;
            ink = max(ink, max(outer, inner));
            hits += outer + inner;
          }
          edge = max(edge, ink * (1.0 - smoothstep(0.5, 0.8, hits / 24.0)));
        } else {
          edge = worldInk(nearest, lines.rg);
        }
      }
    }
    if (viewmodelColor && inkSuppressedAt(vUv)) edge = 0.0;
    // Powierzchnia koloru leży na głębi normalnych: listowie i obiekty bez konturu nie mają cienia.
    bool aoSurface = rawDepth >= 0.0 && rawDepth < 1.0 && !viewmodelColor &&
      metricDepth(texture2D(colorDepthMap, vUv).x) > centerDepth * 0.995 - 0.01;
    if (!viewmodelColor && foliageCovers(vUv, rawDepth)) {
      edge = 0.0;
      rawDepth = texture2D(colorDepthMap, vUv).x;
      centerDepth = max(metricDepth(rawDepth), 1e-4);
    }
    vec4 color = texture2D(colorMap, vUv);
    vec3 rgb = color.rgb;
    vec3 line = outlineColor;
    bool worldSurface = rawDepth >= 0.0 && rawDepth < 1.0 && !viewmodelColor;
    vec3 worldPoint = vec3(0.0);
    if (worldSurface) {
      vec4 viewPoint = inverseProjection * vec4(vUv*2.0-1.0, rawDepth*2.0-1.0, 1.0);
      worldPoint = (cameraWorld * vec4(viewPoint.xyz / viewPoint.w,1.0)).xyz;
    }
    if (reflectionStrength > 0.0 && worldSurface) {
      float wet = texture2D(normalMap, vUv).a;
      vec3 worldNormal = cameraRotation * normalAt(vUv);
      float floorMask = step(0.9, worldNormal.y) * (1.0 - smoothstep(floorTolerance * 0.5, floorTolerance, abs(worldPoint.y - floorY)));
      if (wet * floorMask > 0.001) {
        vec4 projected = reflectionProjection * vec4(worldPoint, 1.0);
        vec2 reflectionUv = (projected.w > 1e-4 ? projected.xy / projected.w : vec2(-1.0)) * 0.5 + 0.5;
        float puddleRaw = smoothstep(-0.5, 0.6, sin(worldPoint.x * 1.8 + sin(worldPoint.z * 0.9)) * cos(worldPoint.z * 1.1));
        if (puddleReady > 0.5) {
          float pMain = texture2D(puddleMap, worldPoint.xz * 0.14).r;
          float pBreak = texture2D(puddleMap, worldPoint.xz * 0.31 + vec2(0.37, 0.61)).r;
          puddleRaw = clamp(pMain * 0.78 + pBreak * 0.32 - 0.06, 0.0, 1.0);
        }
        float puddleShape = smoothstep(puddleEdgeLow, max(puddleEdgeHigh, puddleEdgeLow + 1e-3), puddleRaw);
        float puddleArea = puddleShape * wet * floorMask * reflectionPuddles;
        // Ciemniejsza mokra tafla kałuży odcina się wyraźnie od wilgotnego asfaltu wokół.
        rgb *= mix(1.0, 1.0 - puddleDarken, puddleArea);
        vec2 wave = vec2(sin(worldPoint.z * 19.0 + renderTime * 2.3), sin(worldPoint.x * 23.0 - renderTime * 1.7));
        reflectionUv += wave * reflectionDistortion * mix(0.35, 0.14, puddleShape);
        vec3 ripple = vec3(0.0);
        if (rainRippleAmount > 0.001 && puddleShape > 0.05) {
          ripple = rainRipples(worldPoint.xz, renderTime * puddleRippleSpeed);
          reflectionUv += ripple.xy * puddleRippleDistortion * puddleShape * rainRippleAmount;
        }
        float inside = step(0.0, reflectionUv.x) * step(reflectionUv.x, 1.0) * step(0.0, reflectionUv.y) * step(reflectionUv.y, 1.0) * step(0.0, projected.w);
        float puddle = mix(1.0, mix(puddleDryReflect, puddleReflectBoost, puddleShape), reflectionPuddles);
        float fresnel = 0.22 + 0.78 * pow(1.0 - abs(normalize(eyePosition - worldPoint).y), 2.8);
        vec3 reflected = texture2D(reflectionMap, reflectionUv).rgb;
        rgb += reflected * reflectionStrength * wet * floorMask * puddle * fresnel * inside;
        // Mokra ziemia odbija niebo: duże place bez lamp mają kształt zamiast czarnej plamy.
        rgb += skySheenColor * rainRippleAmount * wet * floorMask * fresnel
          * mix(skySheenDry * (0.55 + 0.9 * puddleRaw), 1.0, puddleShape);
        if (ripple.z > 0.0) {
          // Kręgi od kropel deszczu łapią poświatę nieba i odbitych neonów.
          vec3 ringTint = mix(vec3(0.22, 0.32, 0.52), reflected * 1.65 + vec3(0.18, 0.26, 0.42), inside);
          rgb += ringTint * ripple.z * puddleRippleHighlight * rainRippleAmount * puddleArea * (0.35 + 0.65 * fresnel);
        }
      }
    }
    if ((celStrength > 0.0 || hatchStrength > 0.0 || paintStrength > 0.0) &&
        worldSurface) {
      float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
      float hi = max(max(rgb.r, rgb.g), rgb.b);
      float lo = min(min(rgb.r, rgb.g), rgb.b);
      float saturation = hi > 1e-3 ? (hi - lo) / hi : 0.0;
      // Wrogowie, neony i efekty (nasycone lub jasne) zostają czyste.
      float plain = (1.0 - smoothstep(0.45, 0.7, saturation)) * (1.0 - smoothstep(0.75, 0.95, luma));
      if (celStrength > 0.0 && celBands > 0.0 && luma > 1e-3) {
        // Pasma tylko przyciemniają (dół pasma): cienie robią się płaskie i ciemne, nie mgliste.
        // Tylko cienie i półcienie — jasne gradienty świateł (lampy, plamy światła) zostają
        // miękkie, inaczej robią się z nich koncentryczne pierścienie.
        float shadowOnly = 1.0 - smoothstep(0.38, 0.55, luma);
        // Krótkie, miękkie przejście między pasmami (a nie skok o 1 px) i łagodniejszy dół:
        // płaskie plamy na bryłach, bez twardych pierścieni na gradientach światła.
        float bandT = luma * celBands;
        float bandStep = floor(bandT) + smoothstep(0.78, 1.0, fract(bandT));
        float banded = max(bandStep / celBands, luma * 0.6);
        float hardCel = mix(1.0, min(banded / luma, 1.0), shadowOnly);
        // Skok pasma podwajał jasność na granicy 1/celBands: plamy lamp dostawały twardy brzeg
        // poszarpany fakturą ściany. Łagodna krzywa: ten sam ciemny dół (0,6), bez skoku.
        float softCel = mix(0.6, 1.0, smoothstep(celSoftLow, max(celSoftHigh, celSoftLow + 1e-3), luma));
        rgb *= mix(1.0, mix(hardCel, softCel, celSoftness), celStrength * plain);
      }
      if (paintStrength > 0.0) {
        float blot = valueNoise(worldPoint * 1.7) * 0.6 + valueNoise(worldPoint * 6.0) * 0.4;
        rgb *= 1.0 + (blot - 0.5) * paintStrength * plain;
      }
      if (hatchStrength > 0.0) {
        // Kreski tuszem tylko w półcieniach (nie w czerni i nie w świetle), rzadkie i grube.
        float mid = smoothstep(hatchThreshold * 0.25, hatchThreshold * 0.6, luma)
          * (1.0 - smoothstep(hatchThreshold * 0.8, hatchThreshold * 1.4, luma));
        vec2 px = gl_FragCoord.xy / max(hatchSpacing, 1.0);
        float stroke = abs(fract(px.x * 0.7 + px.y) - 0.5) * 2.0;
        float wobble = valueNoise(vec3(gl_FragCoord.xy * 0.02, 0.0));
        float hatch = (1.0 - smoothstep(0.18, 0.32, stroke)) * mid * step(0.35, wobble);
        rgb = mix(rgb, outlineColor, hatch * hatchStrength * plain);
      }
    }
    // Cień otoczenia po pasmach (gradient zostaje gładki), a przed mgłą, tuszem i bloomem.
    if (aoAmount > 0.0 && aoSurface) rgb = applyAo(rgb, color.rgb, centerDepth);
    if (keyShadowAmount > 0.0 && aoSurface) {
      float shade = keyShade(worldPoint, normalize(cameraRotation * normalAt(vUv))) * keyShadowAmount;
      if (shade > 0.0) {
        // Świecące powierzchnie i środki jasnych plam lamp nie zależą od światła kluczowego.
        float hot = max(color.r, max(color.g, color.b));
        shade *= 1.0 - smoothstep(aoEmissiveRange.x * 0.7, aoEmissiveRange.y, hot) * (1.0 - enemyRedMask(color.rgb));
        if (emissionMaskActive) shade *= 1.0 - clamp(texture2D(emissionMask, vUv).a, 0.0, 1.0);
        rgb *= mix(vec3(1.0), keyShadowColor, shade);
      }
    }
    // Delikatna cyjanowa poświata ostrza plazmowego na pobliskich ścianach i posadzce (bez dodatkowego PointLight).
    if (bladeLightStrength > 0.0 && worldSurface) {
      vec3 toBlade = bladeLightPos - worldPoint;
      float bDist = length(toBlade);
      if (bDist < bladeLightRange) {
        vec3 bDir = toBlade / max(bDist, 1e-4);
        vec3 bNorm = normalize(cameraRotation * normalAt(vUv));
        float bNdl = max(dot(bNorm, bDir), 0.0);
        float bFall = 1.0 - bDist / bladeLightRange;
        float bAtten = (bFall * bFall) / (1.0 + bDist * bDist * 0.45);
        vec3 bSurf = max(color.rgb, vec3(0.07));
        rgb += bladeLightColor * bSurf * (bNdl * 0.82 + 0.18) * bAtten * bladeLightStrength;
      }
    }
    // Brak geometrii w buforze głębi koloru = niebo. Gradient nieba jest już w buforze koloru
    // (tło rysowane w przebiegu koloru przed obiektami przezroczystymi, skyBackgroundFragment),
    // więc hologramy, deszcz i viewmodel na niebie mają poprawne krycie; tu tylko błysk burzy
    // i brak mgły. Głębia koloru, nie normalnych: obiekty bez konturu (rdzeń ostrza, błysk)
    // nie trafiają do bufora normalnych i bez tego znikały na tle nieba.
    if (!viewmodelColor && texture2D(colorDepthMap, vUv).x >= 1.0) {
      rgb += skyFlashColor * skyFlash;
    } else if ((fogStrength > 0.0 || heightFogDensity > 0.0) && worldSurface && !viewmodelColor) {
      // Mgła ku bieli ściąga też kontury, więc dalekie obiekty odcinają się od bliskich.
      float fog = smoothstep(fogNear, fogFar, centerDepth) * fogStrength;
      // Ca?ka g?sto?ci wzd?u? promienia: stabilna tak?e dla poziomego spojrzenia.
      if (heightFogDensity > 0.0) {
        float eyeHeight = max(eyePosition.y-floorY,0.0);
        float pointHeight = max(worldPoint.y-floorY,0.0);
        float heightDelta = (pointHeight-eyeHeight)*heightFogFalloff;
        float integratedDensity = abs(heightDelta)<0.001 ? exp(-eyeHeight*heightFogFalloff)
          : (exp(-eyeHeight*heightFogFalloff)-exp(-pointHeight*heightFogFalloff))/heightDelta;
        float heightFog = 1.0-exp(-heightFogDensity*length(worldPoint-eyePosition)*integratedDensity);
        fog = 1.0-(1.0-fog)*(1.0-heightFog);
      }
      float farFlash = smoothstep(skyFlashFogNearM, max(skyFlashFogFarM, skyFlashFogNearM + 1.0), centerDepth);
      vec3 flashedFog = fogColor + skyFlashColor * (skyFlash * skyFlashFogScale * farFlash);
      rgb = mix(rgb, flashedFog, fog);
      // Zewnętrzny obrys rąk leży na tle, ale należy do viewmodelu: nie blednie we mgle tła.
      if (!viewmodelInk) line = mix(line, flashedFog, fog);
    }
    if (enemyInkStrength > 0.0 && edge > 0.01 && !viewmodelInk) {
      // Karmazynowy tusz sylwetek wrogów: na ciemnym tle mocniejszy, żeby sylwetka nie znikała.
      vec2 stepE = texelSize * 2.0;
      vec3 cL = textureLod(colorMap, vUv + vec2(-stepE.x, 0.0), 0.0).rgb;
      vec3 cR = textureLod(colorMap, vUv + vec2(stepE.x, 0.0), 0.0).rgb;
      vec3 cT = textureLod(colorMap, vUv + vec2(0.0, stepE.y), 0.0).rgb;
      vec3 cB = textureLod(colorMap, vUv + vec2(0.0, -stepE.y), 0.0).rgb;
      float eHit = max(enemyRedMask(color.rgb), max(max(enemyRedMask(cL), enemyRedMask(cR)), max(enemyRedMask(cT), enemyRedMask(cB))));
      if (eHit > 0.01) {
        float bgLuma = min(
          min(dot(cL, vec3(0.299, 0.587, 0.114)), dot(cR, vec3(0.299, 0.587, 0.114))),
          min(dot(cT, vec3(0.299, 0.587, 0.114)), dot(cB, vec3(0.299, 0.587, 0.114)))
        );
        float darkBg = 1.0 - smoothstep(0.025, 0.2, bgLuma);
        vec3 crimson = mix(enemyInkColor, enemyInkDarkBgColor, darkBg);
        // Z bliska prawie czarny: rysuje pancerz zamiast otaczać go czerwoną kreską.
        crimson = mix(enemyInkColor * 0.25, crimson, smoothstep(enemyInkRange.x, enemyInkRange.y, centerDepth));
        line = mix(line, crimson, eHit * enemyInkStrength);
      }
    }
    if (inkWidth > 0.0) {
      // Świecące (neony, ostrze, efekty) zostają czyste: tusz ich nie zalewa. Tylko jasne
      // i nasycone — białe ściany i jasne niebo dostają normalny czarny tusz (inaczej
      // pogrubiony tusz na jasnym tle robi się bladoszarą aureolą).
      float glowMax = max(color.r, max(color.g, color.b));
      float glowMin = min(color.r, min(color.g, color.b));
      float glowSat = glowMax > 1e-3 ? (glowMax - glowMin) / glowMax : 0.0;
      edge *= 1.0 - smoothstep(0.7, 0.95, glowMax) * smoothstep(0.25, 0.5, glowSat);
    }
    rgb = mix(rgb, line, edge);
    if (bloomStrength > 0.0) {
      // Halo nakładane "over": widoczne także na bieli, która sama się nie rozmywa.
      vec4 glow = texture2D(bloomMap, vUv);
      rgb = rgb * (1.0 - clamp(glow.a * bloomStrength, 0.0, 1.0)) + glow.rgb * bloomStrength;
    }
    if (vignetteStrength > 0.0) {
      vec2 c = (vUv - 0.5) * vec2(aspect, 1.0);
      float radius = length(c) / length(vec2(aspect, 1.0)) * 2.0;
      rgb *= 1.0 - vignetteStrength * smoothstep(vignetteRadius, vignetteRadius + max(vignetteSoftness, 1e-3), radius);
    }
    rgb = nrColorGrade(rgb);
    gl_FragColor = vec4(rgb, color.a);
    #include <colorspace_fragment>
  }
`;

/**
 * Tło nieba w przebiegu koloru: pełnoekranowy quad na dalekiej płaszczyźnie (głębia NDC 1),
 * bez zapisu głębi. Test LEQUAL przepuszcza go tylko tam, gdzie nie ma geometrii
 * nieprzezroczystej; najniższy `renderOrder` stawia go przed wszystkimi obiektami
 * przezroczystymi, które mieszają się już z gradientem (nie z płaskim kolorem tła).
 * Alfa = `skyGradient`: przy 0 zostaje kolor tła sceny, jak wcześniej w kompozycji.
 */
export const SKY_BACKGROUND_ORDER = -1e9;
const skyBackgroundVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 1.0, 1.0);
  }
`;

/**
 * Mapa kafli tuszu: R sylwetka, G detal, B ręce w kaflu lub w zakładce wokół niego. Dwa przebiegi
 * (poziomy, potem pionowy) kosztują ok. 2 odczyty na piksel ekranu.
 */
const inkTileShader = (vertical: boolean): string => /* glsl */ `
  uniform sampler2D source;
  void main() {
    ivec2 size = textureSize(source, 0);
    ivec2 tile = ivec2(gl_FragCoord.xy);
    vec3 busy = vec3(0.0);
    for (int i = -${INK_TILE_MARGIN_PX}; i < ${INK_TILE_PX + INK_TILE_MARGIN_PX}; i++) {
      ivec2 at = ${vertical ? `ivec2(tile.x, tile.y * ${INK_TILE_PX} + i)` : `ivec2(tile.x * ${INK_TILE_PX} + i, tile.y)`};
      if (${vertical ? 'at.y < 0 || at.y >= size.y' : 'at.x < 0 || at.x >= size.x'}) continue;
      vec4 texel = texelFetch(source, at, 0);
      busy = max(busy, ${vertical ? 'texel.rgb' : 'vec3(greaterThan(vec3(texel.rg, texel.a < 0.0 ? 1.0 : texel.b), vec3(0.0)))'});
    }
    gl_FragColor = vec4(busy, 1.0);
  }
`;

/** Maska krawędzi (1 px) dla tuszu komiksowego; wygładzona przez smoothstep i pogrubiana w kompozycji. */
const edgeFragmentShader = /* glsl */ `
  #include <packing>
  ${inkShader}
  ${layerDepthShader}
  uniform sampler2D normalMap;
  uniform vec2 texelSize;
  uniform float depthThreshold;
  uniform float normalThreshold;
  uniform float outlineFadeNear;
  uniform float outlineFadeFar;
  uniform float outlineFarNormal;
  uniform float outlineFarOuter;
  uniform float inkEdgeSoftness;
  uniform float normalRibSuppress;
  uniform float normalRibThreshold;
  varying vec2 vUv;
  vec3 normalAt(vec2 uv) { return textureLod(normalMap, uv, 0.0).xyz * 2.0 - 1.0; }
  ${planeShader}

  // Kolejność próbek: pierwsza czwórka to boki (L, P, G, D), druga to rogi (LD, PD, LG, PG).
  const vec4 SIDE_X = vec4(-1.0, 1.0, 0.0, 0.0);
  const vec4 SIDE_Y = vec4(0.0, 0.0, 1.0, -1.0);
  const vec4 CORNER_X = vec4(-1.0, 1.0, -1.0, 1.0);
  const vec4 CORNER_Y = vec4(-1.0, -1.0, 1.0, 1.0);
  #define EDGE_SIDES(map) vec4( \\
    textureLodOffset(map, vUv, 0.0, ivec2(-1, 0)).x, textureLodOffset(map, vUv, 0.0, ivec2(1, 0)).x, \\
    textureLodOffset(map, vUv, 0.0, ivec2(0, 1)).x, textureLodOffset(map, vUv, 0.0, ivec2(0, -1)).x)
  #define EDGE_CORNERS(map) vec4( \\
    textureLodOffset(map, vUv, 0.0, ivec2(-1, -1)).x, textureLodOffset(map, vUv, 0.0, ivec2(1, -1)).x, \\
    textureLodOffset(map, vUv, 0.0, ivec2(-1, 1)).x, textureLodOffset(map, vUv, 0.0, ivec2(1, 1)).x)
  #define EDGE_NORMAL(x, y) (textureLodOffset(normalMap, vUv, 0.0, ivec2(x, y)).xyz * 2.0 - 1.0)

  /** metricDepth dla czterech próbek naraz. */
  vec4 metricDepth4(vec4 depth) {
    vec4 hand = vec4(lessThan(depth, vec4(0.0)));
    vec4 near = mix(vec4(cameraNear), vec4(viewmodelNear), hand);
    vec4 raw = depth + hand;
    return perspective
      ? near * cameraFar / (cameraFar - (cameraFar - near) * raw)
      : near + raw * (cameraFar - near);
  }

  /** planeDepthDelta czterech próbek; tylko dla próbek świata (reszta 0). */
  vec4 planeDelta4(float center, vec4 sampleCos, vec4 raw) {
    vec4 valid = vec4(greaterThan(center * sampleCos, vec4(1e-8))) *
      vec4(greaterThanEqual(raw, vec4(0.0))) * vec4(lessThan(raw, vec4(1.0)));
    vec4 delta = center / mix(vec4(1.0), sampleCos, valid) - 1.0;
    return clamp(delta, -planeDeltaLimit, planeDeltaLimit) * valid;
  }

  void main() {
    float rawDepth = layerDepth(vUv);
    float centerDepth = max(metricDepth(rawDepth), 1e-4);
    vec4 sides = EDGE_SIDES(depthMap);
    vec4 corners = EDGE_CORNERS(depthMap);
    if (viewmodelActive) {
      vec4 hand = EDGE_SIDES(viewmodelNormalDepthMap);
      sides = mix(sides, hand - 1.0, vec4(lessThan(hand, vec4(1.0))));
      hand = EDGE_CORNERS(viewmodelNormalDepthMap);
      corners = mix(corners, hand - 1.0, vec4(lessThan(hand, vec4(1.0))));
    }
    vec4 sideDepth = metricDepth4(sides);
    vec4 cornerDepth = metricDepth4(corners);
    vec4 near4 = min(sideDepth, cornerDepth);
    float nearest = min(centerDepth, min(min(near4.x, near4.y), min(near4.z, near4.w)));
    vec4 sideRel = (sideDepth - centerDepth) / centerDepth;
    vec4 cornerRel = (cornerDepth - centerDepth) / centerDepth;
    bool planar = perspective && rawDepth >= 0.0 && rawDepth < 1.0;
    vec3 centerNormal = planar ? normalAt(vUv) : vec3(0.0);
    if (planar) {
      // Cosinus wzdłuż płaszczyzny zmienia się liniowo z pikselem, więc wystarcza jeden iloczyn.
      float centerCos = dot(centerNormal, viewRayAt(vUv));
      vec2 stepCos = centerNormal.xy * 2.0 * texelSize *
        vec2(inverseProjection[0][0], inverseProjection[1][1]);
      sideRel -= planeDelta4(centerCos, centerCos + SIDE_X * stepCos.x + SIDE_Y * stepCos.y, sides);
      cornerRel -= planeDelta4(centerCos, centerCos + CORNER_X * stepCos.x + CORNER_Y * stepCos.y, corners);
    }
    vec4 rel4 = min(sideRel, cornerRel);
    float closest = min(0.0, min(min(rel4.x, rel4.y), min(rel4.z, rel4.w)));
    vec2 slope = vec2(
      2.0 * dot(sideRel, SIDE_X) + dot(cornerRel, CORNER_X),
      2.0 * dot(sideRel, SIDE_Y) + dot(cornerRel, CORNER_Y));
    float depthEdge = length(slope) / 8.0;
    vec3 nL = EDGE_NORMAL(-1, 0); vec3 nR = EDGE_NORMAL(1, 0);
    vec3 nT = EDGE_NORMAL(0, 1); vec3 nB = EDGE_NORMAL(0, -1);
    vec3 nLB = EDGE_NORMAL(-1, -1); vec3 nRB = EDGE_NORMAL(1, -1);
    vec3 nLT = EDGE_NORMAL(-1, 1); vec3 nRT = EDGE_NORMAL(1, 1);
    vec3 nx = 2.0 * (nR - nL) + (nRB - nLB) + (nRT - nLT);
    vec3 ny = 2.0 * (nT - nB) + (nLT - nLB) + (nRT - nRB);
    float normalEdge = sqrt(dot(nx, nx) + dot(ny, ny)) / 8.0;
    bool handCenter = rawDepth < 0.0;
    bool layerEdge = viewmodelActive && (handCenter
      ? any(greaterThanEqual(sides, vec4(0.0))) || any(greaterThanEqual(corners, vec4(0.0)))
      : any(lessThan(sides, vec4(0.0))) || any(lessThan(corners, vec4(0.0))));
    // Większość ekranu to gładkie płaszczyzny: poniżej obu progów linia ma dokładnie zero.
    float soft = 1.0 - inkEdgeSoftness;
    if (!layerEdge && depthEdge < depthThreshold * soft && normalEdge < normalThreshold * soft) {
      gl_FragColor = vec4(0.0, 0.0, 0.0, handCenter ? -nearest : nearest);
      return;
    }
    bool suppressed = inkSuppressedAt(vUv) || foliageCovers(vUv, rawDepth);
    float ribKeep = 1.0;
    if (normalRibSuppress > 0.0 && rawDepth >= 0.0 && normalEdge > normalThreshold * 0.5) {
      vec3 nC = planar ? centerNormal : normalAt(vUv);
      vec3 nL2 = normalAt(vUv + vec2(-2.0, 0.0) * texelSize);
      vec3 nR2 = normalAt(vUv + vec2(2.0, 0.0) * texelSize);
      vec3 nT2 = normalAt(vUv + vec2(0.0, 2.0) * texelSize);
      vec3 nB2 = normalAt(vUv + vec2(0.0, -2.0) * texelSize);
      float dL1 = length(nC - nL); float dR1 = length(nC - nR);
      float dL2 = length(nL - nL2); float dR2 = length(nR - nR2);
      float ribX = max(min(dL1, dR1), max(min(dL1, dR2), min(dR1, dL2)));
      float dT1 = length(nC - nT); float dB1 = length(nC - nB);
      float dT2 = length(nT - nT2); float dB2 = length(nB - nB2);
      float ribY = max(min(dT1, dB1), max(min(dT1, dB2), min(dB1, dT2)));
      ribKeep = 1.0 - normalRibSuppress * smoothstep(normalRibThreshold, normalRibThreshold + 0.45, max(ribX, ribY));
    }
    float far = smoothstep(outlineFadeNear, max(outlineFadeFar, outlineFadeNear + 1e-3), centerDepth);
    float behind = inkEdgeSoftness > 0.0
      ? smoothstep(depthThreshold * (1.0 - inkEdgeSoftness), depthThreshold * (1.0 + inkEdgeSoftness), -closest)
      : step(depthThreshold, -closest);
    float depthMask = inkEdgeSoftness > 0.0
      ? smoothstep(depthThreshold * (1.0 - inkEdgeSoftness), depthThreshold * (1.0 + inkEdgeSoftness), depthEdge)
      : step(depthThreshold, depthEdge);
    float normalMask = inkEdgeSoftness > 0.0
      ? smoothstep(normalThreshold * (1.0 - inkEdgeSoftness), normalThreshold * (1.0 + inkEdgeSoftness), normalEdge)
      : step(normalThreshold, normalEdge);
    float depthLine = layerEdge ? 1.0 : depthMask * mix(1.0, behind, far * outlineFarOuter);
    float normalLine = normalMask * (1.0 - far * (1.0 - outlineFarNormal)) * ribKeep;
    // R/G: sylwetka i detal osobno; B: dawny tusz FPP; A: metryczna głębia źródła.
    // Obrys na tle dziedziczy odległość najbliższej bryły zamiast odległości tła.
    // B (tusz viewmodelu) zawiera tylko linie po stronie viewmodelu: dalekie krawędzie tła
    // nie są pogrubiane wokół rąk. Piksele zasłonięte obiektem bez konturu nie mają linii.
    vec2 opacity = inkOpacityAt(nearest);
    float viewmodelLine = (rawDepth < 0.0 || layerEdge) ? max(depthLine, normalLine) : 0.0;
    // Ujemna głębia w A: piksel rąk (dla mapy kafli); promień tuszu bierze wartość bezwzględną.
    if (rawDepth < 0.0) nearest = -nearest;
    if (suppressed) gl_FragColor = vec4(0.0, 0.0, 0.0, nearest);
    else gl_FragColor = vec4(depthLine * opacity.r, normalLine * opacity.g,
      viewmodelLine, nearest);
  }
`;

/**
 * Tusz bez kropek: krawędź na progu czułości zostawia w masce pojedyncze piksele, a dylatacja robi
 * z nich rząd krzyżyków (fałdy i paski ubrań z bliska). Zostaje tylko to, co jest linią.
 */
const inkCleanShader = /* glsl */ `
  uniform sampler2D source;
  void main() {
    ivec2 at = ivec2(gl_FragCoord.xy);
    vec4 ink = texelFetch(source, at, 0);
    if (max(ink.r, ink.g) > 0.0) {
      ivec2 last = textureSize(source, 0) - 1;
      float near = 0.0;
      for (int i = 0; i < 9; i++) {
        if (i == 4) continue;
        vec2 side = texelFetch(source, clamp(at + ivec2(i % 3, i / 3) - 1, ivec2(0), last), 0).rg;
        near += step(0.06, max(side.r, side.g));
      }
      // Grupka do 4 px z pustym pierścieniem wokół to też kropka: tak wygląda próg cieńszy od piksela.
      float around = 0.0;
      if (near >= 2.0)
        for (int i = 0; i < 32 && around == 0.0; i++) {
          int k = i % 8 - 4;
          ivec2 ring = i < 8 ? ivec2(k, -4) : i < 16 ? ivec2(4, k) : i < 24 ? ivec2(-k, 4) : ivec2(-4, -k);
          vec2 side = texelFetch(source, clamp(at + ring, ivec2(0), last), 0).rg;
          around = step(0.06, max(side.r, side.g));
        }
      if (near < 2.0 || around == 0.0) ink.rg = vec2(0.0);
    }
    gl_FragColor = ink;
  }
`;

export const skyBackgroundFragment = /* glsl */ `
  uniform float skyGradient;
  uniform float skyHeight;
  uniform vec3 skyTop;
  uniform vec3 skyHorizon;
  uniform mat4 inverseProjection;
  uniform mat3 cameraRotation;
  varying vec2 vUv;
  void main() {
    vec4 view = inverseProjection * vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
    float up = (cameraRotation * normalize(view.xyz / view.w)).y;
    vec3 sky = mix(skyHorizon, skyTop, smoothstep(0.0, skyHeight, up));
    gl_FragColor = vec4(sky, skyGradient);
    #include <colorspace_fragment>
  }
`;

/**
 * Na czas jednego synchronicznego przebiegu rozgrzewki wyłącza odrzucanie poza kadrem, żeby
 * programy i tekstury obiektów poza polem widzenia kamery też trafiły na GPU. Zwraca funkcję
 * przywracającą poprzednie flagi (obiekty z własnym `frustumCulled = false` zostają bez zmian).
 */
function disableCulling(scene: Scene): () => void {
  const culled: Object3D[] = [];
  scene.traverse((object) => {
    if (object.frustumCulled) {
      object.frustumCulled = false;
      culled.push(object);
    }
  });
  return () => {
    for (const object of culled) object.frustumCulled = true;
  };
}

/** Ukryte obiekty, które rozgrzewka ma raz pokazać: modele wrogów i pule efektów. */
function warmUpSamples(scene: Scene): Object3D[] {
  const samples: Object3D[] = [];
  scene.traverse((object) => {
    if (object.userData.warmUpOnly === true) samples.push(object);
  });
  return samples;
}

/** Na czas rozgrzewki próbek: rysują się tylko one i światła, reszta sceny traci warstwy. */
function showOnly(scene: Scene, samples: readonly Object3D[]): () => void {
  const shown = new Set(samples);
  const hidden = new Map<Object3D, number>();
  const visit = (object: Object3D): void => {
    if (shown.has(object)) return;
    if (!('isLight' in object)) {
      hidden.set(object, object.layers.mask);
      object.layers.mask = 0;
    }
    for (const child of object.children) visit(child);
  };
  visit(scene);
  for (const sample of samples) sample.visible = true;
  return () => {
    for (const [object, mask] of hidden) object.layers.mask = mask;
    for (const sample of samples) sample.visible = false;
  };
}

const AQUARIUM_RESCAN_FRAMES = 60;

const inkTileTarget = (): WebGLRenderTarget =>
  new WebGLRenderTarget(1, 1, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });

/**
 * Pipeline stylu: kolor + normalne/głębia (obrys Sobela, niebo, mgła), opcjonalnie bloom
 * selektywny, opcjonalnie końcowy pass kompozycji (winieta, impulsy obrażeń i Skupienia).
 */
export class StylePipeline {
  private readonly colorTarget = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
  });
  private readonly normalTarget = new WebGLRenderTarget(1, 1, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthTexture: new DepthTexture(1, 1, UnsignedIntType),
  });
  private readonly viewmodelColorDepth = new DepthTexture(
    1,
    1,
    UnsignedIntType,
  );
  private readonly viewmodelNormalDepth = new DepthTexture(
    1,
    1,
    UnsignedIntType,
  );
  private readonly frame = new FrameScene();
  /** Rozgrzewka kompiluje też ukryte obiekty, więc potrzebuje całego drzewa zamiast list klatki. */
  private warming = false;
  private readonly uniforms = {
    colorMap: { value: this.colorTarget.texture },
    colorDepthMap: { value: this.colorTarget.depthTexture as Texture },
    normalMap: { value: this.normalTarget.texture },
    depthMap: { value: this.normalTarget.depthTexture },
    viewmodelColorDepthMap: { value: this.colorTarget.depthTexture },
    viewmodelNormalDepthMap: { value: this.normalTarget.depthTexture },
    viewmodelActive: { value: false },
    foliageActive: { value: false },
    texelSize: { value: new Vector2(1, 1) },
    thickness: { value: 1 },
    depthThreshold: { value: 0 },
    normalThreshold: { value: 0 },
    outlineFadeNear: { value: 0 },
    outlineFadeFar: { value: 1 },
    outlineFarNormal: { value: 1 },
    outlineFarOuter: { value: 0 },
    outlineColor: { value: new Color() },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 100 },
    viewmodelNear: { value: tuning.camera.viewmodelNearM },
    perspective: { value: true },
    bloomMap: { value: this.colorTarget.texture as Texture },
    bloomStrength: { value: 0 },
    skyGradient: { value: 0 },
    skyHeight: { value: 0.5 },
    skyTop: { value: new Color() },
    skyHorizon: { value: new Color() },
    inverseProjection: { value: new Matrix4() },
    planeDeltaLimit: { value: 0 },
    cameraRotation: { value: new Matrix3() },
    fogStrength: { value: 0 },
    skyFlash: { value: 0 },
    skyFlashColor: { value: new Color() },
    skyFlashFogScale: { value: 1 },
    skyFlashFogNearM: { value: 0 },
    skyFlashFogFarM: { value: 1 },
    fogNear: { value: 0 },
    fogFar: { value: 1 },
    fogColor: { value: new Color() },
    cameraWorld: { value: new Matrix4() },
    eyePosition: { value: new Vector3() },
    floorY: { value: 0 },
    heightFogDensity: { value: 0 },
    heightFogFalloff: { value: 0 },
    reflectionMap: { value: this.colorTarget.texture as Texture },
    reflectionProjection: { value: new Matrix4() },
    reflectionStrength: { value: 0 },
    reflectionDistortion: { value: 0 },
    reflectionPuddles: { value: 0 },
    floorTolerance: { value: 0.08 },
    puddleMap: { value: null as Texture | null },
    puddleReady: { value: 0 },
    puddleEdgeLow: { value: 0.36 },
    puddleEdgeHigh: { value: 0.58 },
    puddleDryReflect: { value: 0.06 },
    puddleReflectBoost: { value: 1.48 },
    puddleDarken: { value: 0 },
    puddleRippleDistortion: { value: 0.011 },
    puddleRippleHighlight: { value: 0.16 },
    puddleRippleScale: { value: 1.45 },
    puddleRippleSpeed: { value: 1.35 },
    skySheenColor: { value: new Color() },
    skySheenDry: { value: 0 },
    rainRippleAmount: { value: 0 },
    inkEdgeSoftness: { value: 0 },
    inkDilationSoftPx: { value: 0 },
    normalRibSuppress: { value: 0 },
    normalRibThreshold: { value: 0.35 },
    enemyInkColor: { value: new Color('#7a0c1c') },
    enemyInkDarkBgColor: { value: new Color('#c8162c') },
    enemyInkStrength: { value: 0 },
    enemyInkRange: { value: new Vector2(5, 16) },
    bladeLightPos: { value: new Vector3() },
    bladeLightColor: { value: new Color('#00e5ff') },
    bladeLightStrength: { value: 0 },
    bladeLightRange: { value: 3.4 },
    tonemapMode: { value: 0 },
    tonemapStrength: { value: 0 },
    tonemapExposure: { value: 1 },
    gradingSaturation: { value: 1 },
    saturatedKeep: { value: 0 },
    splitShadowColor: { value: new Color('#1b3159') },
    splitShadowStrength: { value: 0 },
    splitHighlightColor: { value: new Color('#ffe4bc') },
    splitHighlightStrength: { value: 0 },
    splitBalance: { value: 0.24 },
    renderTime: { value: 0 },
    aspect: { value: 1 },
    vignetteStrength: { value: 0 },
    vignetteRadius: { value: 0.55 },
    vignetteSoftness: { value: 0.6 },
    inkNearScale: { value: 1 },
    inkWidth: { value: 0 },
    inkRefDistanceM: { value: tuning.render.inkRefDistanceM },
    inkMinScale: { value: tuning.render.inkMinScale },
    inkDilationMinPx: { value: tuning.render.inkDilationMinPx },
    inkFadeNearM: { value: tuning.render.inkFadeNearM },
    inkFadeFarM: { value: tuning.render.inkFadeFarM },
    inkNormalScale: { value: tuning.render.inkNormalScale },
    inkNormalFadeNearM: { value: tuning.render.inkNormalFadeNearM },
    inkNormalFadeFarM: { value: tuning.render.inkNormalFadeFarM },
    inkViewmodelWidth: { value: tuning.render.inkViewmodelWidth },
    inkViewmodelMaxRadiusPx: { value: tuning.render.inkViewmodelMaxRadiusPx },
    edgeMap: { value: null as Texture | null },
    inkTileMap: { value: null as Texture | null },
    inkTilesActive: { value: false },
    celBands: { value: 0 },
    celStrength: { value: 0 },
    celSoftness: { value: 0 },
    celSoftLow: { value: 0 },
    celSoftHigh: { value: 1 },
    hatchStrength: { value: 0 },
    hatchThreshold: { value: 0.22 },
    hatchSpacing: { value: 5 },
    paintStrength: { value: 0 },
    aoMap: { value: null as Texture | null },
    aoAmount: { value: 0 },
    aoCurve: { value: 1 },
    aoColor: { value: new Color() },
    aoEmissiveRange: { value: new Vector2(1, 2) },
    aoEnemy: { value: 1 },
    emissionMask: { value: null as Texture | null },
    emissionMaskActive: { value: false },
    keyShadowMap: { value: null as Texture | null },
    keyShadowMatrix: { value: new Matrix4() },
    keyShadowAmount: { value: 0 },
    keyShadowColor: { value: new Color() },
    keyLightDir: { value: KEY_LIGHT_DIRECTION },
    keyShadowBias: { value: new Vector4() },
  };
  private readonly composite = new FullscreenPass(
    new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: fullscreenVertex,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private readonly edgeTarget = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });
  private readonly edgePass = new FullscreenPass(
    new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: fullscreenVertex,
      fragmentShader: edgeFragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  /** Maska po usunięciu pojedynczych pikseli; z niej czytają kafle i kompozycja. */
  private readonly inkTarget = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthBuffer: false,
  });
  private readonly inkCleanPass = new FullscreenPass(
    new ShaderMaterial({
      uniforms: { source: { value: this.edgeTarget.texture } },
      vertexShader: fullscreenVertex,
      fragmentShader: inkCleanShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private readonly inkTileRows = inkTileTarget();
  private readonly inkTiles = inkTileTarget();
  private readonly inkTilePasses = [false, true].map(
    (vertical) =>
      new FullscreenPass(
        new ShaderMaterial({
          uniforms: {
            source: {
              value: vertical
                ? this.inkTileRows.texture
                : this.inkTarget.texture,
            },
          },
          vertexShader: fullscreenVertex,
          fragmentShader: inkTileShader(vertical),
          depthTest: false,
          depthWrite: false,
          toneMapped: false,
        }),
      ),
  );
  /** Dodawane do sceny tylko na czas przebiegu koloru (nie trafia do normalnych, bloomu, odbić). */
  readonly skyBackground = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      name: 'sky_background',
      uniforms: this.uniforms,
      vertexShader: skyBackgroundVertex,
      fragmentShader: skyBackgroundFragment,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  private readonly drawingSize = new Vector2();
  private readonly clearColor = new Color();
  /** Tworzone przy pierwszym użyciu: wyłączone przełączniki nie kosztują pamięci. */
  private bloom: BloomPass | undefined;
  private ao: AmbientOcclusionPass | undefined;
  private shadows: KeyShadowPass | undefined;
  private reflections: ReflectionPass | undefined;
  private wetNormals: WetNormals | undefined;
  private postFx: PostFxPass | undefined;
  private fxaa: FxaaPass | undefined;
  private debugCopy: FullscreenPass | undefined;
  private readonly postFxState = new PostFxState();
  private lastRenderMs = 0;
  private aquariumScan: { scene: Scene; calls: number; found: boolean } | null =
    null;
  private offEvents: (() => void) | undefined;
  private readonly detachRuns: () => void;

  constructor(private readonly renderer: WebGLRenderer) {
    this.detachRuns = new DrawRuns().attach(renderer);
    const size = renderer.getSize(new Vector2());
    this.setSize(size.x, size.y);
    this.skyBackground.name = 'sky-background';
    this.skyBackground.frustumCulled = false;
    this.skyBackground.renderOrder = SKY_BACKGROUND_ORDER;
    this.skyBackground.userData.noOutline = true;
    this.skyBackground.userData.bloom = false;
    this.skyBackground.userData.viewmodelScan = false;
  }

  /** Stan impulsów kompozycji (obrażenia, Skupienie); testy i debug mogą go ustawiać wprost. */
  get fxState(): PostFxState {
    return this.postFxState;
  }

  /** Podpina zdarzenia: spadek HP gracza i `focus`. Odpina `dispose()`. */
  bindEvents(bus: EventBus): void {
    this.offEvents?.();
    this.postFxState.reset();
    this.offEvents = this.postFxState.bind(bus);
  }

  /** Rozmiar CSS; cele uwzględniają aktualne devicePixelRatio renderera. */
  setSize(width: number, height: number): void {
    const ratio = this.renderer.getPixelRatio();
    const w = Math.max(1, Math.floor(width * ratio));
    const h = Math.max(1, Math.floor(height * ratio));
    if (w !== this.colorTarget.width || h !== this.colorTarget.height) {
      for (const depth of [
        this.viewmodelColorDepth,
        this.viewmodelNormalDepth,
      ]) {
        depth.dispose();
        depth.image.width = w;
        depth.image.height = h;
      }
    }
    this.colorTarget.setSize(w, h);
    this.normalTarget.setSize(w, h);
    this.edgeTarget.setSize(w, h);
    this.inkTarget.setSize(w, h);
    this.inkTileRows.setSize(Math.ceil(w / INK_TILE_PX), h);
    this.inkTiles.setSize(
      Math.ceil(w / INK_TILE_PX),
      Math.ceil(h / INK_TILE_PX),
    );
    this.uniforms.texelSize.value.set(1 / w, 1 / h);
    this.uniforms.aspect.value = w / h;
    this.bloom?.setSize(w, h);
    this.ao?.setSize(w, h);
    this.reflections?.setSize(w, h);
    this.postFx?.setSize(w, h);
    this.fxaa?.setSize(w, h);
  }

  /**
   * `dt` to czas rzeczywisty klatki w s (impulsy kompozycji); bez niego liczony z zegara.
   * `outline = 0` omija cały pipeline stylu: zwykły render bez mgły, bloomu i postFx.
   */
  render(
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    dt?: number,
  ): void {
    syncMaterials();
    syncLightShaping();
    const now = performance.now();
    const frameDt =
      dt ?? (this.lastRenderMs > 0 ? (now - this.lastRenderMs) / 1000 : 0);
    this.lastRenderMs = now;
    this.postFxState.update(Math.min(frameDt, 0.25));
    const quality = getQuality();
    if (tuning.render.outline === 0 || quality.outline === 0) {
      const matrixAuto = scene.matrixWorldAutoUpdate;
      frameProfiler?.begin('color');
      try {
        camera.updateMatrixWorld();
        this.frame.begin(scene, camera, !this.warming);
        scene.matrixWorldAutoUpdate = false;
        renderWithViewmodel(
          this.renderer,
          scene,
          camera,
          undefined,
          this.frame.color,
          true,
        );
      } finally {
        scene.matrixWorldAutoUpdate = matrixAuto;
        this.frame.end();
        frameProfiler?.end();
      }
      return;
    }
    // Zmiana DPR nie musi wywołać zdarzenia resize.
    this.renderer.getDrawingBufferSize(this.drawingSize);
    if (
      this.colorTarget.width !== this.drawingSize.x ||
      this.colorTarget.height !== this.drawingSize.y
    ) {
      const size = this.renderer.getSize(new Vector2());
      this.setSize(size.x, size.y);
    }
    const t = tuning.render;
    camera.updateMatrixWorld();
    const uniforms = this.uniforms;
    uniforms.thickness.value = t.outlineThickness;
    uniforms.depthThreshold.value = t.outlineDepthThreshold;
    uniforms.normalThreshold.value = t.outlineNormalThreshold;
    uniforms.outlineFadeNear.value = t.outlineFadeNear;
    uniforms.outlineFadeFar.value = t.outlineFadeFar;
    uniforms.outlineFarNormal.value = t.outlineFarNormal;
    uniforms.outlineFarOuter.value = t.outlineFarOuter;
    uniforms.outlineColor.value.set(t.outlineColor);
    uniforms.cameraNear.value = camera.near;
    uniforms.cameraFar.value = camera.far;
    const viewmodelActive = hasViewmodel();
    uniforms.viewmodelActive.value = viewmodelActive;
    uniforms.viewmodelNear.value = viewmodelNear(camera);
    uniforms.viewmodelColorDepthMap.value = viewmodelActive
      ? this.viewmodelColorDepth
      : this.colorTarget.depthTexture;
    uniforms.viewmodelNormalDepthMap.value = viewmodelActive
      ? this.viewmodelNormalDepth
      : this.normalTarget.depthTexture;
    uniforms.perspective.value = 'isPerspectiveCamera' in camera;
    uniforms.skyGradient.value = t.skyGradient;
    uniforms.skyHeight.value = Math.max(t.skyGradientHeight, 1e-3);
    uniforms.skyTop.value.set(t.skyTop);
    uniforms.skyHorizon.value.set(t.skyHorizon);
    uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
    uniforms.planeDeltaLimit.value = t.outlinePlaneDeltaLimit;
    uniforms.cameraRotation.value.setFromMatrix4(camera.matrixWorld);
    uniforms.cameraWorld.value.copy(camera.matrixWorld);
    uniforms.eyePosition.value.setFromMatrixPosition(camera.matrixWorld);
    uniforms.heightFogDensity.value = t.heightFogDensity * quality.heightFog;
    uniforms.heightFogFalloff.value = t.heightFogFalloff;
    uniforms.floorY.value =
      typeof scene.userData.reflectionFloorY === 'number'
        ? scene.userData.reflectionFloorY
        : 0;
    uniforms.renderTime.value += Math.min(frameDt, 0.25);
    uniforms.reflectionStrength.value =
      t.reflectionStrength * quality.reflections;
    uniforms.reflectionDistortion.value = t.reflectionDistortion;
    uniforms.reflectionPuddles.value = t.reflectionPuddles;
    uniforms.floorTolerance.value = Math.max(t.reflectionFloorTolerance, 0.001);
    const horizon = scene.userData.horizon as
      ReturnType<typeof horizonParameters> | undefined;
    uniforms.fogStrength.value = scene.userData.debugWeatherOff
      ? 0
      : horizon
        ? 1
        : t.fogStrength;
    uniforms.skyFlash.value = loadSettings().flashes ? t.skyFlash : 0;
    const neon = t.citySurfaceDetail > 0;
    const g = tuning.grading;
    const pd = tuning.puddles;
    // W motywach Neon Noir błysk burzy jest chłodny i nie zalewa bliskiej mgły szarością.
    if (neon) {
      uniforms.skyFlashColor.value.set(g.skyFlashColor);
      uniforms.skyFlashFogScale.value = Math.max(g.skyFlashFogScale, 0);
      uniforms.skyFlashFogNearM.value = Math.max(g.skyFlashFogNearM, 0);
      uniforms.skyFlashFogFarM.value = Math.max(
        g.skyFlashFogFarM,
        g.skyFlashFogNearM + 1,
      );
    } else {
      if (tuning.weather.skyFlashColor === '#9eadef')
        uniforms.skyFlashColor.value.setRGB(0.62, 0.68, 0.95);
      else uniforms.skyFlashColor.value.set(tuning.weather.skyFlashColor);
      uniforms.skyFlashFogScale.value = 1;
      uniforms.skyFlashFogNearM.value = 0;
      uniforms.skyFlashFogFarM.value = 0.001;
    }
    uniforms.puddleEdgeLow.value = pd.edgeLow;
    uniforms.puddleEdgeHigh.value = pd.edgeHigh;
    uniforms.puddleDryReflect.value = pd.dryReflect;
    uniforms.puddleReflectBoost.value = pd.reflectBoost;
    uniforms.puddleDarken.value = neon
      ? Math.min(Math.max(pd.darken, 0), 0.7)
      : 0;
    uniforms.puddleRippleDistortion.value = pd.rippleDistortion;
    uniforms.puddleRippleHighlight.value = pd.rippleHighlight;
    uniforms.puddleRippleScale.value = Math.max(pd.rippleScale, 0.1);
    uniforms.puddleRippleSpeed.value = Math.max(pd.rippleSpeed, 0);
    uniforms.skySheenColor.value
      .set(pd.skySheenColor)
      .multiplyScalar(Math.max(pd.skySheen, 0));
    uniforms.skySheenDry.value = Math.min(Math.max(pd.skySheenDry, 0), 1);
    uniforms.rainRippleAmount.value =
      neon && typeof scene.userData.rainRippleAmount === 'number'
        ? Math.min(Math.max(scene.userData.rainRippleAmount, 0), 1)
        : 0;
    uniforms.inkEdgeSoftness.value = neon
      ? Math.min(Math.max(g.inkEdgeSoftness, 0), 0.9)
      : 0;
    uniforms.inkDilationSoftPx.value = neon
      ? Math.max(g.inkDilationSoftPx, 0) * getResolutionScale()
      : 0;
    uniforms.normalRibSuppress.value = neon
      ? Math.min(Math.max(g.normalRibSuppress, 0), 1)
      : 0;
    uniforms.normalRibThreshold.value = Math.max(g.normalRibThreshold, 0.05);
    uniforms.enemyInkColor.value.set(g.enemyInkColor);
    uniforms.enemyInkDarkBgColor.value.set(g.enemyInkDarkBgColor);
    uniforms.enemyInkRange.value.set(
      g.enemyInkNearM,
      Math.max(g.enemyInkFarM, g.enemyInkNearM + 0.01),
    );
    uniforms.enemyInkStrength.value = neon
      ? Math.min(Math.max(g.enemyInkStrength, 0), 1)
      : 0;
    const bladeGlow = getBladeGlowState();
    uniforms.bladeLightPos.value.copy(bladeGlow.worldPosition);
    uniforms.bladeLightColor.value.copy(bladeGlow.color);
    uniforms.bladeLightStrength.value =
      neon && bladeGlow.active
        ? Math.max(tuning.vfx.bladeWallGlowStrength, 0) *
          bladeGlow.intensityScale
        : 0;
    uniforms.bladeLightRange.value = Math.max(
      tuning.vfx.bladeWallGlowRangeM,
      0.1,
    );
    uniforms.tonemapMode.value = neon ? g.tonemapMode : 0;
    uniforms.tonemapStrength.value = neon
      ? Math.min(Math.max(g.tonemapStrength, 0), 1)
      : 0;
    uniforms.tonemapExposure.value = Math.max(g.tonemapExposure, 0.05);
    uniforms.gradingSaturation.value = Math.max(g.saturation, 0);
    uniforms.saturatedKeep.value = Math.min(Math.max(g.saturatedKeep, 0), 1);
    uniforms.splitShadowColor.value.set(g.splitShadowColor);
    uniforms.splitShadowStrength.value = neon
      ? Math.min(Math.max(g.splitShadowStrength, 0), 1)
      : 0;
    uniforms.splitHighlightColor.value.set(g.splitHighlightColor);
    uniforms.splitHighlightStrength.value = neon
      ? Math.min(Math.max(g.splitHighlightStrength, 0), 1)
      : 0;
    uniforms.splitBalance.value = g.splitBalance;
    uniforms.fogNear.value = horizon?.fogNear ?? t.fogNear;
    uniforms.fogFar.value = Math.max(
      horizon?.fogFar ?? t.fogFar,
      uniforms.fogNear.value + 1e-3,
    );
    uniforms.fogColor.value.set(t.fogColor);
    const bloomOn = quality.bloom > 0 && t.bloom > 0 && t.bloomStrength > 0;
    const postFxOn = t.postFx > 0;
    uniforms.vignetteStrength.value = postFxOn ? t.vignetteStrength : 0;
    uniforms.vignetteRadius.value = t.vignetteRadius;
    uniforms.vignetteSoftness.value = t.vignetteSoftness;
    uniforms.inkNearScale.value = t.inkNearScale;
    // Szerokości w pikselach idą za skalą rozdzielczości, żeby kreska na ekranie nie grubiała.
    const pixels = getResolutionScale();
    uniforms.inkWidth.value = t.inkWidth * pixels;
    uniforms.inkRefDistanceM.value = t.inkRefDistanceM;
    uniforms.inkMinScale.value = t.inkMinScale;
    uniforms.inkDilationMinPx.value = t.inkDilationMinPx;
    uniforms.inkFadeNearM.value = t.inkFadeNearM;
    uniforms.inkFadeFarM.value = t.inkFadeFarM;
    uniforms.inkNormalScale.value = t.inkNormalScale;
    uniforms.inkNormalFadeNearM.value = t.inkNormalFadeNearM;
    uniforms.inkNormalFadeFarM.value = t.inkNormalFadeFarM;
    uniforms.inkViewmodelWidth.value = t.inkViewmodelWidth * pixels;
    uniforms.inkViewmodelMaxRadiusPx.value = t.inkViewmodelMaxRadiusPx * pixels;
    uniforms.celBands.value = t.celBands;
    uniforms.celStrength.value = t.celStrength;
    uniforms.celSoftness.value = t.celSoftness;
    uniforms.celSoftLow.value = t.celSoftLow;
    uniforms.celSoftHigh.value = t.celSoftHigh;
    uniforms.hatchStrength.value = t.hatchStrength;
    uniforms.hatchThreshold.value = t.hatchThreshold;
    uniforms.hatchSpacing.value = t.hatchSpacing * pixels;
    uniforms.paintStrength.value = t.paintStrength;
    const aoAmount = aoStrength(uniforms.perspective.value);
    uniforms.aoAmount.value = aoAmount;
    uniforms.aoCurve.value = Math.max(tuning.ao.curve, 0.05);
    uniforms.aoColor.value.set(tuning.ao.color);
    uniforms.aoEnemy.value = Math.min(Math.max(tuning.ao.enemyShare, 0), 1);
    uniforms.aoEmissiveRange.value.set(
      tuning.ao.emissiveStart,
      Math.max(tuning.ao.emissiveEnd, tuning.ao.emissiveStart + 1e-3),
    );
    // Rozgrzewka kompiluje oba warianty kompozycji: pierwsze trafienie gracza włącza `postFx`.
    const impulse = postFxOn && (this.postFxState.active || this.warming);

    const renderer = this.renderer;
    const target = renderer.getRenderTarget();
    const override = scene.overrideMaterial;
    const background = scene.background;
    const autoClear = renderer.autoClear;
    const matrixAuto = scene.matrixWorldAutoUpdate;
    renderer.getClearColor(this.clearColor);
    const clearAlpha = renderer.getClearAlpha();
    let restoreHidden: (() => void) | null = null;
    try {
      renderer.autoClear = true;
      const { color, view, mirror } = this.frame;
      const sky = t.skyGradient > 0;
      frameProfiler?.begin('color');
      try {
        this.frame.begin(scene, camera, !this.warming);
        // Stan sceny jest ten sam do końca klatki: wszystkie przebiegi biorą gotowe macierze.
        scene.matrixWorldAutoUpdate = false;
        renderer.setRenderTarget(this.colorTarget);
        // Gradient nieba jako tło przebiegu koloru (tylko ten przebieg, tylko warstwa świata).
        if (sky) color.world.push(this.skyBackground);
        renderWithViewmodel(
          renderer,
          scene,
          camera,
          this.viewmodelColorDepth,
          color,
          true,
        );
      } finally {
        if (sky) color.world.pop();
        frameProfiler?.end();
      }
      frameProfiler?.begin('normals');
      try {
        scene.background = null;
        renderer.setClearColor(0x000000, 0);
        renderer.setRenderTarget(this.normalTarget);
        uniforms.foliageActive.value = hasFoliage(mirror.objects);
        restoreHidden = hideNoOutline(scene, view.objects);
        this.wetNormals ??= new WetNormals();
        this.wetNormals.render(
          renderer,
          scene,
          camera,
          this.viewmodelNormalDepth,
          view,
          uniforms.reflectionStrength.value > 0 || this.hasAquariums(scene),
        );
        restoreHidden();
        restoreHidden = null;
        scene.userData.captureRenderTarget?.('normals');
      } finally {
        frameProfiler?.end();
      }
      if (aoAmount > 0) {
        if (!this.ao) {
          this.ao = new AmbientOcclusionPass(uniforms);
          this.ao.setSize(this.colorTarget.width, this.colorTarget.height);
        }
        this.ao.render(renderer);
        uniforms.aoMap.value = this.ao.texture;
      }
      const shadowAmount = keyShadowStrength(uniforms.perspective.value);
      uniforms.keyShadowAmount.value = shadowAmount;
      if (shadowAmount > 0) {
        const k = tuning.keyShadow;
        this.shadows ??= new KeyShadowPass();
        frameProfiler?.begin('shadow');
        try {
          this.shadows.render(
            renderer,
            scene,
            camera as PerspectiveCamera,
            color.world,
            Math.min(frameDt, 0.25),
          );
        } finally {
          frameProfiler?.end();
        }
        uniforms.keyShadowMap.value = this.shadows.texture;
        uniforms.keyShadowMatrix.value.copy(this.shadows.matrix);
        uniforms.keyShadowColor.value.set(k.color);
        uniforms.keyShadowBias.value.set(
          k.normalBiasM,
          k.depthBias,
          k.softnessTexels,
          this.shadows.texel,
        );
      }
      // Pod płaszczyzną odbić (dolna hala, kanał) posadzki od góry nie widać, więc nie ma czego odbijać.
      if (uniforms.eyePosition.value.y < uniforms.floorY.value)
        uniforms.reflectionStrength.value = 0;
      if (uniforms.reflectionStrength.value > 0) {
        this.reflections ??= new ReflectionPass(
          this.colorTarget.width,
          this.colorTarget.height,
        );
        this.reflections.render(
          renderer,
          scene,
          camera,
          uniforms.floorY.value,
          mirror,
        );
        uniforms.reflectionMap.value = this.reflections.texture;
        uniforms.reflectionProjection.value.copy(this.reflections.projection);
        const puddle = surfaceTexture('asphalt_puddles');
        uniforms.puddleMap.value = puddle.map.value;
        uniforms.puddleReady.value = puddle.ready.value;
      }
      if (bloomOn) {
        this.bloom ??= new BloomPass(
          this.colorTarget.width,
          this.colorTarget.height,
        );
        this.bloom.setSize(this.colorTarget.width, this.colorTarget.height);
        this.bloom.render(
          renderer,
          scene,
          camera,
          this.colorTarget,
          viewmodelActive ? this.viewmodelColorDepth : undefined,
          view,
        );
      }
      uniforms.bloomMap.value = bloomOn
        ? this.bloom!.texture
        : this.colorTarget.texture;
      uniforms.bloomStrength.value = bloomOn ? t.bloomStrength : 0;
      uniforms.emissionMaskActive.value = bloomOn;
      uniforms.emissionMask.value = bloomOn ? this.bloom!.maskTexture : null;
      scene.overrideMaterial = override;
      scene.background = background;
      renderer.setClearColor(this.clearColor, clearAlpha);
      if (scene.userData.debugCompositeOff) {
        this.debugCopy ??= new FullscreenPass(
          new ShaderMaterial({
            uniforms: { colorMap: { value: this.colorTarget.texture } },
            vertexShader: fullscreenVertex,
            fragmentShader:
              'varying vec2 vUv; uniform sampler2D colorMap; void main(){ gl_FragColor = texture2D(colorMap,vUv); }',
            depthTest: false,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        this.debugCopy.render(renderer, target, 'composite');
        return;
      }
      uniforms.inkTilesActive.value = false;
      if (t.inkWidth > 0) {
        this.edgePass.render(renderer, this.edgeTarget, 'composite');
        this.inkCleanPass.render(renderer, this.inkTarget, 'composite');
        uniforms.edgeMap.value = this.inkTarget.texture;
        uniforms.inkTileMap.value = this.inkTiles.texture;
        uniforms.inkTilesActive.value = inkReachPx(t) <= INK_TILE_MARGIN_PX;
        if (uniforms.inkTilesActive.value) {
          const [rows, tiles] = this.inkTilePasses;
          rows!.render(renderer, this.inkTileRows, 'composite');
          tiles!.render(renderer, this.inkTiles, 'composite');
        }
      }
      const fxaaOn = loadSettings().smoothEdges !== false || g.fxaa > 0;
      if (fxaaOn && !this.fxaa) {
        this.fxaa = new FxaaPass();
        this.fxaa.setSize(this.colorTarget.width, this.colorTarget.height);
      }
      const finalTarget = fxaaOn ? this.fxaa!.input : target;
      if (impulse) {
        if (!this.postFx) {
          this.postFx = new PostFxPass(this.postFxState);
          this.postFx.setSize(this.colorTarget.width, this.colorTarget.height);
        }
        this.composite.render(renderer, this.postFx.input, 'composite');
        this.postFx.render(renderer, finalTarget);
      }
      if (!impulse || this.warming) {
        this.composite.render(renderer, finalTarget, 'composite');
      }
      if (fxaaOn) {
        this.fxaa!.render(renderer, target);
      }
    } finally {
      (restoreHidden as (() => void) | null)?.();
      this.frame.end();
      scene.overrideMaterial = override;
      scene.background = background;
      renderer.setClearColor(this.clearColor, clearAlpha);
      renderer.autoClear = autoClear;
      scene.matrixWorldAutoUpdate = matrixAuto;
      renderer.setRenderTarget(target);
    }
  }

  /** Akwaria mają własne normalne wody, a tłum kryjówki skórowanie instancji; całe drzewo przeszukiwane co pewien czas, nie co klatkę. */
  private hasAquariums(scene: Scene): boolean {
    const scan = this.aquariumScan;
    if (scan?.scene !== scene || ++scan.calls >= AQUARIUM_RESCAN_FRAMES)
      this.aquariumScan = {
        scene,
        calls: 0,
        found: ['living-aquariums', 'hub-crowd'].some(
          (name) => scene.getObjectByName(name) !== undefined,
        ),
      };
    return this.aquariumScan!.found;
  }

  /**
   * Rozgrzewka przed pierwszą klatką gry. Faza 1: pełny przebieg pipeline'u w trybie kompilacji —
   * `renderer.render` jest na ten czas podmieniony na `compileAsync` z tymi samymi celami, warstwami
   * i materiałami nadpisanymi co w prawdziwym przebiegu (kolor, normalne, maski bloomu i odbić,
   * kompozycja), więc wszystkie programy kompilują się równolegle (`KHR_parallel_shader_compile`)
   * i trafiają do cache pod tymi samymi kluczami co później. Faza 2: jeden prawdziwy przebieg bez
   * odrzucania poza kadrem (tekstury, bufory, uniformy) — programy są już gotowe, więc trwa krótko.
   * Obraz zostaje pod nakładką ładowania; stan sceny nie jest zmieniany.
   */
  async warmUp(
    scene: Scene,
    camera: PerspectiveCamera | OrthographicCamera,
    cancelled: () => boolean = () => false,
  ): Promise<void> {
    const renderer = this.renderer;
    if (typeof renderer.compileAsync === 'function') {
      const pending: Promise<unknown>[] = [];
      const draw = renderer.render;
      renderer.render = (target, viewCamera) => {
        pending.push(renderer.compileAsync(target, viewCamera));
      };
      const restoreScene = disableCulling(scene);
      // Kompilacja niczego nie rysuje, a maski i przebieg normalnych pomijają ukryte obiekty.
      const samples = warmUpSamples(scene);
      for (const sample of samples) sample.visible = true;
      this.warming = true;
      try {
        this.render(scene, camera, 0);
      } finally {
        this.warming = false;
        renderer.render = draw;
        for (const sample of samples) sample.visible = false;
        restoreScene();
      }
      await Promise.all(pending);
    }
    await texturesSettled();
    if (cancelled()) return;
    const samples = warmUpSamples(scene);
    const restoreScene = disableCulling(scene);
    try {
      this.render(scene, camera, 0);
      if (!samples.length) return;
      // Dopiero teraz: woda i lustra w pierwszym przebiegu robią zdjęcie otoczenia, bez próbek.
      const restoreLayers = showOnly(scene, samples);
      try {
        this.render(scene, camera, 0);
      } finally {
        restoreLayers();
      }
    } finally {
      for (const sample of samples) {
        delete sample.userData.warmUpOnly;
        // Pozy kości na karcie są tylko dla żywych postaci; użyta próbka policzy je od nowa.
        sample.traverse((node) => {
          if (node instanceof SkinnedMesh) node.skeleton.dispose();
        });
      }
      restoreScene();
    }
  }

  dispose(): void {
    this.offEvents?.();
    this.offEvents = undefined;
    this.detachRuns();
    this.colorTarget.depthTexture?.dispose();
    this.colorTarget.dispose();
    this.normalTarget.depthTexture?.dispose();
    this.normalTarget.dispose();
    this.viewmodelColorDepth.dispose();
    this.viewmodelNormalDepth.dispose();
    this.skyBackground.geometry.dispose();
    this.skyBackground.material.dispose();
    this.composite.dispose();
    this.edgePass.dispose();
    this.debugCopy?.dispose();
    this.edgeTarget.dispose();
    this.inkCleanPass.dispose();
    this.inkTarget.dispose();
    for (const pass of this.inkTilePasses) pass.dispose();
    this.inkTileRows.dispose();
    this.inkTiles.dispose();
    this.postFx?.dispose();
    this.fxaa?.dispose();
    this.bloom?.dispose();
    this.ao?.dispose();
    this.shadows?.dispose();
    this.reflections?.dispose();
    this.wetNormals?.dispose();
  }
}

export function createRenderPipeline(renderer: WebGLRenderer): StylePipeline {
  return new StylePipeline(renderer);
}
