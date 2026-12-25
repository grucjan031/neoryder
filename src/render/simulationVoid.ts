import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  EdgesGeometry,
  Group,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MeshBasicMaterial,
  RingGeometry,
  Matrix4,
  Mesh,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  Texture,
  SphereGeometry,
  TorusGeometry,
  TorusKnotGeometry,
  Vector3,
  Vector4,
} from 'three';
import type { Camera, Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tuning } from '../core/tuning';
import { getLiteFx } from './fxMode';

export interface SimulationVoidOptions {
  arenaRadiusM: number;
  hexRadiusM: number;
  floorY: number;
  /** Drzwi wejściowe: w pustce zamiast drzwi rysujemy portal. */
  portal?: { x: number; y: number; z: number };
  /** Boss4: zainfekowana symulacja — paleta ognia, własne tekstury i lawa zamiast siatki w otchłani. */
  variant?: 'infected';
  /** Boss4: zarys areny (domyślnie koło). */
  outline?: 'circle' | 'hex';
  /** Boss4: ile wysuwanych heksów rysować naraz (`setRisers`). */
  riserCount?: number;
  /** Boss4: wysunięte heksy podłogi (osłony), środek musi trafiać w środek heksa. */
  columns?: readonly { x: number; z: number; heightM: number }[];
}

type SimTuning = typeof tuning.render.simulation;

const RIPPLES = 6;

/** Deterministyczny, czysto kosmetyczny generator (mulberry32). */
function cosmeticRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Odległość od środka w metryce zarysu areny (dla `hex` równa apotemie na krawędzi). */
export function outlineDistance(
  x: number,
  z: number,
  outline: 'circle' | 'hex' = 'circle',
): number {
  if (outline === 'circle') return Math.hypot(x, z);
  return Math.max(Math.abs(z), Math.abs(x) * 0.8660254 + Math.abs(z) * 0.5);
}

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Wspólne fragmenty GLSL: kolory fazy, skan, zmarszczki, glitch. */
const commonGlsl = /* glsl */ `
  uniform float uTime;
  uniform vec3 uLine;
  uniform vec3 uViolet;
  uniform vec3 uBlue;
  uniform vec3 uAmber;
  uniform vec3 uGreen;
  uniform vec3 uVoid;
  uniform float uPhase;
  uniform float uGlitch;
  uniform float uDerez;
  uniform vec4 uScan;
  uniform vec4 uRipples[${RIPPLES}];
  uniform float uRippleSpeed;
  uniform float uRippleLife;
  uniform float uScanWidth;
  uniform sampler2D uFloorTex;
  uniform sampler2D uSkyTex;
  uniform sampler2D uGlyphTex;
  uniform sampler2D uMonoTex;
  uniform sampler2D uNoiseTex;
  uniform vec4 uTexReady;
  uniform float uNoiseReady;
  float hash11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
  float hash21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
  vec3 accent() {
    vec3 a = mix(uViolet, uAmber, smoothstep(0.0, 1.0, uPhase));
    a = mix(a, uGreen, smoothstep(1.0, 2.0, uPhase));
    return mix(a, uLine, uDerez);
  }
  float scanBand(vec2 xz) {
    if (uScan.w <= 0.0) return 0.0;
    float d = abs(length(xz - uScan.xy) - uScan.z);
    return uScan.w * (smoothstep(uScanWidth, 0.0, d) + 0.35 * smoothstep(uScanWidth * 4.0, 0.0, d));
  }
  float ripples(vec2 xz) {
    float r = 0.0;
    for (int i = 0; i < ${RIPPLES}; i++) {
      vec4 rp = uRipples[i];
      float age = uTime - rp.z;
      if (rp.w <= 0.0 || age < 0.0 || age > uRippleLife) continue;
      float radius = age * uRippleSpeed;
      float d = abs(length(xz - rp.xy) - radius);
      r += rp.w * (1.0 - age / uRippleLife) * smoothstep(1.4, 0.0, d);
    }
    return r;
  }
`;

const floorVertex = /* glsl */ `
  attribute vec2 aTile;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vTile;
  void main() {
    vLocal = position;
    vNormal = normal;
    vTile = aTile;
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const floorFragment = /* glsl */ `
  ${commonGlsl}
  uniform vec3 uGlass;
  uniform float uApothem;
  uniform float uEdgeGlow;
  uniform float uWavePeriod;
  uniform float uWaveSpeed;
  uniform vec3 uBoss;
  uniform float uCharge;
  uniform float uFloorY;
  varying vec3 vLocal;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec2 vTile;
  void main() {
    float seed = vTile.x;
    float rim = vTile.y;
    vec2 xz = vWorld.xz;
    float r = length(xz);
    float hx = abs(vLocal.x);
    float hz = abs(vLocal.z);
    float hexD = max(hx, 0.5 * hx + 0.8660254 * hz);
    float edge = uApothem - hexD;
    vec3 acc = accent();
    vec3 col;
    if (vNormal.y > 0.5) {
      float line = smoothstep(0.07, 0.0, edge);
      float inner = smoothstep(0.035, 0.0, abs(edge - uApothem * 0.42)) * 0.35;
      vec2 g = abs(fract(xz * 2.0) - 0.5);
      float micro = smoothstep(0.03, 0.0, min(g.x, g.y)) * 0.08;
      float wavePhase = fract((uTime * uWaveSpeed - r) / (uWavePeriod * uWaveSpeed));
      float wave = smoothstep(0.08, 0.0, abs(wavePhase - 0.02)) * 0.8;
      float flick = step(0.985 - uGlitch * 0.08, hash21(vec2(seed, floor(uTime * 3.0 + seed * 7.0))));
      float rp = ripples(xz);
      float sc = scanBand(xz);
      float bossD = length(xz - uBoss.xz);
      float bossGlow = smoothstep(7.0, 0.0, bossD) * (0.25 + uCharge * 1.2);
      float energy = wave + rp + sc + flick * 0.6 + bossGlow;
      vec3 lineCol = mix(uLine, acc, 0.35 + 0.3 * hash11(seed * 13.1));
      col = uGlass * (1.0 + 0.6 * hash11(seed * 3.7));
      vec2 tuv = 0.5 + vLocal.xz * (0.444 / (uApothem / 0.8660254));
      vec3 tile = texture2D(uFloorTex, tuv).rgb;
      col = mix(col, tile * 0.85 * (0.9 + 0.3 * hash11(seed * 3.7)), uTexReady.x);
      col += tile * energy * 0.6 * uTexReady.x;
      col += lineCol * line * uEdgeGlow * (0.55 + energy) * (1.0 - 0.55 * uTexReady.x);
      col += acc * inner * (0.4 + energy);
      col += uBlue * micro * (0.6 + energy);
      col += acc * energy * 0.22 * (1.0 - line);
      col += uLine * sc * 0.25;
      col = mix(col, uLine * 0.7, uDerez * 0.35 * (line + 0.2));
    } else {
      float top = smoothstep(-0.12, 0.0, vLocal.y - 0.0);
      col = uGlass * 0.5 + acc * top * 0.35 * uEdgeGlow;
      // Boki wysuniętych heksów: ta sama faktura i żar u podstawy, żeby nie były czarnymi klockami.
      vec2 suv = vec2(atan(vLocal.x, vLocal.z) * 0.477 + seed, (vWorld.y - uFloorY) * 0.42);
      vec3 side = texture2D(uFloorTex, suv).rgb;
      float height = vWorld.y - uFloorY;
      float heat = smoothstep(1.2, 0.0, height) + 0.35 * smoothstep(0.25, 0.0, abs(fract(height * 0.7 - uTime * 0.15) - 0.5));
      col += side * (0.55 + 0.25 * heat) * uTexReady.x * step(0.0, height);
      col += acc * heat * 0.25 * step(0.0, height) * (1.0 + ripples(vWorld.xz) + scanBand(vWorld.xz));
    }
    float drop = clamp((uFloorY - vWorld.y) / 18.0, 0.0, 1.0);
    col = mix(col, uVoid, drop * 0.85 + rim * 0.15);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const gridVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const gridFragment = /* glsl */ `
  ${commonGlsl}
  uniform float uCell;
  uniform float uFade;
  uniform float uBright;
  uniform float uHole;
  varying vec3 vWorld;
  float gridLine(vec2 p, float cell, float width) {
    vec2 c = p / cell;
    vec2 w = fwidth(c) * width;
    vec2 g = abs(fract(c - 0.5) - 0.5) / max(w, vec2(1e-4));
    return 1.0 - min(min(g.x, g.y), 1.0);
  }
  void main() {
    vec2 xz = vWorld.xz;
    float dist = length(xz - cameraPosition.xz);
    float fade = 1.0 - smoothstep(uFade * 0.15, uFade, dist);
    float major = gridLine(xz, uCell * 4.0, 1.4);
    float minor = gridLine(xz, uCell, 1.0) * 0.45;
    float r = length(xz);
    float pulse = smoothstep(3.0, 0.0, abs(fract((r - uTime * 14.0) / 90.0) * 90.0 - 1.5));
    float sc = scanBand(xz);
    vec3 acc = accent();
    vec3 col = mix(uBlue, acc, 0.35) * (major + minor) * uBright;
    col += mix(uLine, acc, 0.5) * major * (pulse * 0.6 + sc * 1.4);
    col *= fade * smoothstep(uHole, uHole + 6.0, r);
    col *= 1.0 + uGlitch * step(0.9, hash21(floor(xz / uCell) + floor(uTime * 12.0)));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const skyVertex = /* glsl */ `
  uniform float uRotation;
  varying vec3 vDir;
  void main() {
    float c = cos(uRotation), s = sin(uRotation);
    vDir = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z);
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = p.xyww;
  }
`;

const skyFragment = /* glsl */ `
  ${commonGlsl}
  varying vec3 vDir;
  float noise3(vec3 p) {
    vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float n = i.x + i.y * 57.0 + i.z * 113.0;
    return mix(mix(mix(hash11(n), hash11(n + 1.0), f.x), mix(hash11(n + 57.0), hash11(n + 58.0), f.x), f.y),
               mix(mix(hash11(n + 113.0), hash11(n + 114.0), f.x), mix(hash11(n + 170.0), hash11(n + 171.0), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise3(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec3 d = normalize(vDir);
    vec3 acc = accent();
    float horizon = exp(-abs(d.y) * 9.0);
    float neb = fbm(d * 2.2 + vec3(0.0, 0.0, uTime * 0.004));
    float neb2 = fbm(d * 5.0 - vec3(uTime * 0.003));
    vec3 col = uVoid;
    col += uViolet * pow(neb, 3.0) * 0.28 * (1.0 - abs(d.y) * 0.5);
    col += uBlue * pow(neb2, 4.0) * 0.2;
    col += mix(uViolet, acc, 0.5) * horizon * 0.18;
    col += uLine * pow(horizon, 6.0) * 0.12;
    vec2 suv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, 0.56 - asin(clamp(d.y, -1.0, 1.0)) / 3.14159265);
    vec3 skyTex = texture2D(uSkyTex, suv).rgb;
    col = mix(col, skyTex * 1.1 + col * 0.25, uTexReady.y * (1.0 - smoothstep(0.38, 0.72, -d.y)));
    vec3 cell = floor(d * 180.0);
    float star = step(0.9965, hash21(cell.xy + cell.z * 17.0));
    float tw = 0.5 + 0.5 * sin(uTime * 2.0 + hash21(cell.yz) * 40.0);
    col += uLine * star * tw * 0.7;
    col = mix(col, uLine * 0.35 + col, uDerez * 0.6);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const streamVertex = /* glsl */ `
  attribute vec4 aStream;
  varying vec2 vUv;
  varying vec4 vStream;
  void main() {
    vUv = uv;
    vStream = aStream;
    vec3 base = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float sx = length(instanceMatrix[0].xyz);
    float sy = length(instanceMatrix[1].xyz);
    vec4 world = modelMatrix * vec4(base, 1.0);
    vec3 toCam = cameraPosition - world.xyz;
    vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x));
    world.xyz += right * position.x * sx + vec3(0.0, position.y * sy, 0.0);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const streamFragment = /* glsl */ `
  ${commonGlsl}
  uniform float uStreamSpeed;
  varying vec2 vUv;
  varying vec4 vStream;
  void main() {
    float rows = vStream.y;
    float cy = vUv.y * rows;
    float row = floor(cy);
    vec2 inCell = vec2(vUv.x, fract(cy));
    float head = fract(vStream.x - uTime * uStreamSpeed * vStream.z);
    float pos = 1.0 - vUv.y;
    float trail = fract(pos - head);
    float bright = smoothstep(0.55, 0.0, trail);
    float lead = smoothstep(0.03, 0.0, trail);
    vec2 g = floor(inCell * vec2(4.0, 5.0));
    float glyphSeed = floor(uTime * (2.0 + vStream.w * 6.0) * step(0.85, hash11(row + vStream.x * 91.0)) + row * 7.0 + vStream.x * 113.0);
    float bit = step(0.45, hash21(g + glyphSeed * 3.17));
    vec2 margin = step(vec2(0.12), inCell) * step(inCell, vec2(0.88));
    float glyph = bit * margin.x * margin.y;
    float gi = floor(hash11(glyphSeed * 0.731) * 64.0);
    vec2 auv = (vec2(mod(gi, 8.0), floor(gi / 8.0)) + vec2(inCell.x, 1.0 - inCell.y) * 0.9 + 0.05) / 8.0;
    glyph = mix(glyph, texture2D(uGlyphTex, auv).r * 1.4, uTexReady.z);
    vec3 acc = accent();
    vec3 col = mix(uBlue, acc, vStream.w) * glyph * bright * 0.9 + uLine * glyph * lead * 1.4;
    col *= 1.0 - uDerez * 0.8;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const monolithVertex = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vSeed;
  attribute float aSeed;
  void main() {
    vLocal = position;
    vNormal = normal;
    vSeed = aSeed;
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const monolithFragment = /* glsl */ `
  ${commonGlsl}
  uniform vec3 uGlass;
  uniform float uDissolve;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vWorld;
  varying float vSeed;
  void main() {
    vec2 p = abs(vNormal.z) > 0.5 ? vLocal.xy : (abs(vNormal.x) > 0.5 ? vLocal.zy : vLocal.xz);
    vec2 cell = floor(p * vec2(2.5, 1.5));
    float h = hash21(cell + vSeed * 17.0);
    vec2 f = fract(p * vec2(2.5, 1.5));
    float traceH = step(0.5, h) * smoothstep(0.05, 0.0, abs(f.y - 0.5));
    float traceV = step(h, 0.3) * smoothstep(0.05, 0.0, abs(f.x - 0.5));
    float node = step(0.82, h) * smoothstep(0.12, 0.05, length(f - 0.5));
    float flow = 0.5 + 0.5 * sin(p.y * 3.0 - uTime * 2.4 + vSeed * 9.0);
    vec3 acc = accent();
    vec3 col = uGlass * 0.7;
    col += mix(uBlue, uViolet, h) * (traceH + traceV) * (0.35 + flow * 0.65);
    col += uAmber * node * 1.2;
    if (abs(vNormal.z) > 0.5) {
      vec2 muv = vec2(vLocal.x / 2.2 + 0.5, fract((0.5 - vLocal.y) * 2.0));
      vec3 panel = texture2D(uMonoTex, muv).rgb;
      col = mix(col, panel * (1.0 + flow * 0.8), uTexReady.w);
    }
    float sc = scanBand(vWorld.xz);
    col += acc * sc * 0.6;
    float cut = mix(hash21(floor(vWorld.xz * 3.0 + vWorld.y * 3.0)),
      texture2D(uNoiseTex, vWorld.xz * 0.11 + vec2(vWorld.y * 0.07, 0.0)).r, uNoiseReady);
    if (cut < uDissolve) discard;
    col += uLine * smoothstep(uDissolve + 0.08, uDissolve, cut) * step(0.001, uDissolve) * 2.0;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const boundaryVertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const boundaryFragment = /* glsl */ `
  ${commonGlsl}
  uniform float uReveal;
  uniform float uRadius;
  uniform float uHeight;
  uniform float uFloorY;
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vec2 p = vec2(vUv.x * 6.2831853 * uRadius, vWorld.y - uFloorY) / 0.9;
    vec2 a = p; vec2 b = p - vec2(0.8660254, 0.5) * 1.0;
    vec2 ga = abs(fract(a / vec2(1.7320508, 1.0)) - 0.5);
    vec2 gb = abs(fract(b / vec2(1.7320508, 1.0)) - 0.5);
    float hexA = max(ga.x * 1.7320508 * 0.5 + ga.y * 0.5, ga.y);
    float hexB = max(gb.x * 1.7320508 * 0.5 + gb.y * 0.5, gb.y);
    float line = smoothstep(0.03, 0.0, abs(min(hexA, hexB) - 0.48)) ;
    float camD = length(vWorld.xz - cameraPosition.xz);
    float near = smoothstep(uReveal, 0.0, camD);
    float h = (vWorld.y - uFloorY) / uHeight;
    float vertical = smoothstep(1.0, 0.2, h) * smoothstep(-0.05, 0.05, h);
    float base = smoothstep(0.35, 0.0, vWorld.y - uFloorY) * 0.5;
    float ripple = 0.5 + 0.5 * sin(camD * 6.0 - uTime * 8.0);
    float sc = scanBand(vWorld.xz);
    vec3 acc = accent();
    vec3 col = mix(uBlue, acc, 0.4) * line * (near * (0.6 + 0.4 * ripple) + sc) * vertical;
    col += mix(uLine, acc, 0.4) * base * (0.5 + 0.5 * sin(vUv.x * 300.0 + uTime * 3.0));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const ringVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ringFragment = /* glsl */ `
  ${commonGlsl}
  uniform float uSeed;
  varying vec2 vUv;
  void main() {
    float u = vUv.x * 240.0 + uSeed * 31.0;
    float seg = floor(u);
    float on = step(0.35, hash11(seg + uSeed));
    float dash = smoothstep(0.0, 0.08, fract(u)) * smoothstep(1.0, 0.85, fract(u));
    float run = 0.5 + 0.5 * sin(vUv.x * 6.2831853 * 3.0 - uTime * (0.6 + uSeed * 0.2));
    vec3 acc = accent();
    vec3 col = mix(uViolet, acc, run) * on * dash * (0.35 + run * 0.9);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const portalFragment = /* glsl */ `
  ${commonGlsl}
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float frame = max(abs(p.x) * 2.0, abs(p.y) * 2.0);
    float border = smoothstep(0.9, 0.98, frame) * smoothstep(1.0, 0.98, frame);
    float lines = step(0.5, fract(vUv.y * 40.0 - uTime * 2.0)) * 0.12 * (1.0 - frame);
    vec3 col = uLine * (border * 1.2 + lines) + uViolet * (1.0 - frame) * 0.2;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const lavaFragment = /* glsl */ `
  ${commonGlsl}
  uniform sampler2D uLavaTex;
  uniform float uLavaReady;
  varying vec3 vWorld;
  float lHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float lNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(lHash(i), lHash(i + vec2(1, 0)), f.x), mix(lHash(i + vec2(0, 1)), lHash(i + vec2(1, 1)), f.x), f.y);
  }
  void main() {
    vec2 xz = vWorld.xz;
    float dist = length(xz - cameraPosition.xz);
    vec2 flow = vec2(uTime * 0.012, uTime * 0.007);
    vec3 tex = texture2D(uLavaTex, xz * 0.035 + flow).rgb;
    vec3 tex2 = texture2D(uLavaTex, xz * 0.013 - flow * 0.6 + 0.37).rgb;
    float n = lNoise(xz * 0.08 + uTime * 0.05) * 0.6 + lNoise(xz * 0.31 - uTime * 0.11) * 0.4;
    vec3 proc = mix(vec3(0.05, 0.012, 0.01), vec3(1.0, 0.38, 0.04), smoothstep(0.45, 0.8, n));
    vec3 col = mix(proc, tex * 0.65 + tex2 * 0.45, uLavaReady);
    float heat = 0.75 + 0.35 * sin(uTime * 0.9 + n * 6.0);
    col *= heat * (1.0 + ripples(xz) * 0.6 + scanBand(xz) * 0.8);
    col = mix(col, uVoid, smoothstep(60.0, 260.0, dist));
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * Pustka symulacji: heksowa podłoga, bezkresna siatka nad i pod areną, niebo, megastruktury,
 * strumienie danych, monolity, rdzeń i granica areny. Tylko render, bez kolizji i DOM.
 * Reaguje na zdarzenia bossa przez `phase`, `ripple`, `charge`, `glitch`, `derez`.
 */
export class SimulationVoid {
  readonly root = new Group();
  private readonly geometries = new Set<BufferGeometry>();
  private readonly materials = new Set<Material>();
  private readonly t: SimTuning;
  private readonly uniforms: Record<string, { value: unknown }>;
  private readonly ripples: Vector4[];
  private rippleNext = 0;
  private timeS = 0;
  private phase = 0;
  private phaseTarget = 0;
  private glitch = 0;
  private charge = 0;
  private derezS = -1;
  private scanAgeS = -1;
  private readonly scanCenter = new Vector3();
  private readonly boss = new Vector3(0, 0, -1000);
  private readonly lastBoss = new Vector3(NaN, NaN, NaN);
  private readonly floor: InstancedMesh;
  private readonly rimTiles: {
    index: number;
    base: Matrix4;
    drop: number;
    spin: Vector3;
    seed: number;
  }[] = [];
  private readonly monoliths: InstancedMesh;
  private readonly monolithSeeds: number[] = [];
  private formationFrom = 0;
  private formation = 0;
  private formationS = 0;
  private readonly monolithMaterial: ShaderMaterial;
  private readonly sky: Mesh;
  private readonly abyss: Mesh;
  private readonly lava?: Mesh;
  private readonly columns?: InstancedMesh;
  private readonly risers?: InstancedMesh;
  private readonly riserWarn?: InstancedMesh;
  private readonly capsids: { mesh: Mesh; spin: Vector3 }[] = [];
  private readonly ceiling: Mesh;
  private readonly megastructures: { obj: Object3D; spin: Vector3 }[] = [];
  private readonly rings: { mesh: Mesh; speed: number }[] = [];
  private readonly core = new Group();
  private readonly coreParts: Object3D[] = [];
  private readonly voxels?: InstancedMesh;
  private readonly voxelData: {
    x: number;
    z: number;
    y: number;
    s: number;
    speed: number;
    spin: number;
  }[] = [];
  private readonly streams?: InstancedMesh;
  private readonly boundaryMaterial: ShaderMaterial;
  private readonly floorMaterial: ShaderMaterial;
  private readonly matrix = new Matrix4();
  private readonly dummy = new Object3D();
  private readonly tmpPos = new Vector3();
  private readonly textures: Texture[] = [];
  private readonly unitScale = new Vector3(1, 1, 1);
  private disposed = false;

  constructor(private readonly opts: SimulationVoidOptions) {
    const base = tuning.render.simulation;
    const t = (this.t =
      opts.variant === 'infected' ? { ...base, ...base.infected } : base);
    const lite = getLiteFx();
    this.root.name = 'simulationVoid';
    this.ripples = Array.from(
      { length: RIPPLES },
      () => new Vector4(0, 0, -99, 0),
    );
    this.uniforms = {
      uTime: { value: 0 },
      uLine: { value: new Color(t.lineColor) },
      uViolet: { value: new Color(t.violetColor) },
      uBlue: { value: new Color(t.blueColor) },
      uAmber: { value: new Color(t.amberColor) },
      uGreen: { value: new Color(t.greenColor) },
      uVoid: { value: new Color(t.voidColor) },
      uGlass: { value: new Color(t.glassColor) },
      uPhase: { value: 0 },
      uGlitch: { value: 0 },
      uDerez: { value: 0 },
      uScan: { value: new Vector4() },
      uScanWidth: { value: t.scanWidthM },
      uRipples: { value: this.ripples },
      uRippleSpeed: { value: t.rippleSpeedMS },
      uRippleLife: { value: t.rippleLifeS },
      uFloorTex: { value: null },
      uSkyTex: { value: null },
      uGlyphTex: { value: null },
      uMonoTex: { value: null },
      uNoiseTex: { value: null },
      uTexReady: { value: new Vector4() },
      uNoiseReady: { value: 0 },
      uLavaTex: { value: null },
      uLavaReady: { value: 0 },
    };
    this.loadTextures();
    const rand = cosmeticRandom(0x51a1);

    // --- niebo (kierunkowe, na płaszczyźnie far)
    this.sky = new Mesh(
      this.geometry(new SphereGeometry(1, 48, 24)),
      this.shader(
        skyVertex,
        skyFragment,
        { uRotation: { value: 0 } },
        {
          side: BackSide,
          depthWrite: false,
        },
      ),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1e8;
    this.sky.userData.noOutline = true;
    (this.sky.material as Material).userData.bloom = false;
    this.root.add(this.sky);

    // --- bezkresna siatka w otchłani i na „suficie”
    const gridGeometry = this.geometry(new PlaneGeometry(1, 1));
    gridGeometry.rotateX(-Math.PI / 2);
    const gridMaterial = (bright: number, hole: number) =>
      this.shader(
        gridVertex,
        gridFragment,
        {
          uCell: { value: t.gridCellM },
          uFade: { value: t.gridFadeM },
          uBright: { value: bright },
          uHole: { value: hole },
        },
        { additive: true, side: DoubleSide },
      );
    this.abyss = new Mesh(gridGeometry, gridMaterial(t.gridBrightness, 0));
    this.abyss.scale.set(t.gridFadeM * 2.2, 1, t.gridFadeM * 2.2);
    this.abyss.position.y = opts.floorY - t.abyssDepthM;
    this.ceiling = new Mesh(
      gridGeometry,
      gridMaterial(t.gridBrightness * 0.45, opts.arenaRadiusM + 8),
    );
    this.ceiling.scale.copy(this.abyss.scale);
    this.ceiling.position.y = opts.floorY + t.ceilingHeightM;
    for (const grid of [this.abyss, this.ceiling]) {
      grid.frustumCulled = false;
      grid.userData.noOutline = true;
      this.root.add(grid);
    }
    if (opts.variant === 'infected') {
      // Otchłań zalana lawą; siatki zostają tylko jako słaby ślad pod sufitem.
      this.abyss.visible = false;
      this.lava = new Mesh(
        gridGeometry,
        this.shader(gridVertex, lavaFragment, {}, { side: DoubleSide }),
      );
      this.lava.scale.set(700, 1, 700);
      this.lava.position.y = opts.floorY - t.abyssDepthM;
      this.lava.frustumCulled = false;
      this.lava.userData.noOutline = true;
      (this.lava.material as Material).userData.bloom = true;
      this.root.add(this.lava);
    }

    // --- heksowa podłoga + rozpadające się obrzeże
    const r = opts.hexRadiusM;
    const tileGeometry = this.geometry(
      new CylinderGeometry(r - t.tileGapM, r - t.tileGapM, t.tileHeightM, 6, 1),
    );
    tileGeometry.translate(0, -t.tileHeightM / 2, 0);
    const placements: { x: number; z: number; rim: number }[] = [];
    const rings =
      Math.ceil((opts.arenaRadiusM + t.rimRingCount * r * 2) / (1.5 * r)) + 2;
    for (let q = -rings * 2; q <= rings * 2; q++)
      for (let row = -rings; row <= rings; row++) {
        const x = Math.sqrt(3) * r * (q + row / 2);
        const z = 1.5 * r * row;
        const d = outlineDistance(x, z, opts.outline);
        if (d <= opts.arenaRadiusM + r * 0.3) placements.push({ x, z, rim: 0 });
        else {
          const rim = (d - opts.arenaRadiusM) / (r * 1.8);
          if (rim < t.rimRingCount && rand() > rim / (t.rimRingCount + 0.5))
            placements.push({ x, z, rim });
        }
      }
    this.floorMaterial = this.shader(floorVertex, floorFragment, {
      uApothem: { value: (r - t.tileGapM) * Math.cos(Math.PI / 6) },
      uEdgeGlow: { value: t.edgeGlow },
      uWavePeriod: { value: t.ambientWavePeriodS },
      uWaveSpeed: { value: t.ambientWaveSpeedMS },
      uBoss: { value: this.boss },
      uCharge: { value: 0 },
      uFloorY: { value: opts.floorY },
    });
    this.floorMaterial.userData.bloom = true;
    this.floor = new InstancedMesh(
      tileGeometry,
      this.floorMaterial,
      placements.length,
    );
    const tileAttr = new Float32Array(placements.length * 2);
    placements.forEach((p, i) => {
      const seed = rand();
      tileAttr[i * 2] = seed * 100;
      tileAttr[i * 2 + 1] = Math.min(1, p.rim / t.rimRingCount);
      const base = new Matrix4().makeTranslation(p.x, opts.floorY, p.z);
      this.floor.setMatrixAt(i, base);
      if (p.rim > 0)
        this.rimTiles.push({
          index: i,
          base,
          drop: Math.pow(p.rim, 1.6) * t.rimDropM * (0.6 + rand() * 0.8),
          spin: new Vector3(
            rand() - 0.5,
            rand() - 0.5,
            rand() - 0.5,
          ).multiplyScalar(0.6 * p.rim),
          seed: rand() * 10,
        });
    });
    tileGeometry.setAttribute(
      'aTile',
      new InstancedBufferAttribute(tileAttr, 2),
    );
    this.floor.frustumCulled = false;
    this.root.add(this.floor);

    // --- wysunięte heksy (osłony): ten sam materiał, wierzch na wysokości kolumny
    if (opts.riserCount) {
      const riserGeometry = this.geometry(
        new CylinderGeometry(r - t.tileGapM, r - t.tileGapM, 1, 6, 1),
      );
      riserGeometry.translate(0, -0.5, 0);
      const data = new Float32Array(opts.riserCount * 2);
      for (let i = 0; i < opts.riserCount; i++) data[i * 2] = rand() * 100;
      riserGeometry.setAttribute(
        'aTile',
        new InstancedBufferAttribute(data, 2),
      );
      this.risers = new InstancedMesh(
        riserGeometry,
        this.floorMaterial,
        opts.riserCount,
      );
      // Zapowiedź: pulsujący obrys heksa nad podłogą (wierzchołki w osi Z jak u płytek).
      const warnGeometry = this.geometry(
        new RingGeometry(r * 0.62, r - t.tileGapM, 6, 1),
      );
      warnGeometry.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
      this.riserWarn = new InstancedMesh(
        warnGeometry,
        this.track(
          new MeshBasicMaterial({
            color: '#ffffff',
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            toneMapped: false,
            side: DoubleSide,
          }),
        ),
        opts.riserCount,
      );
      for (const mesh of [this.risers, this.riserWarn]) {
        mesh.count = 0;
        mesh.frustumCulled = false;
        this.root.add(mesh);
      }
      // Kolory instancji są częścią programu: od początku, żeby skompilowała go rozgrzewka.
      this.riserWarn.setColorAt(0, new Color());
      this.riserWarn.userData.noOutline = true;
    }
    if (opts.columns?.length) {
      const columnGeometry = this.geometry(
        new CylinderGeometry(r - t.tileGapM, r - t.tileGapM, 1, 6, 1),
      );
      columnGeometry.translate(0, -0.5, 0);
      const data = new Float32Array(opts.columns.length * 2);
      this.columns = new InstancedMesh(
        columnGeometry,
        this.floorMaterial,
        opts.columns.length,
      );
      opts.columns.forEach((c, i) => {
        data[i * 2] = rand() * 100;
        this.matrix.compose(
          this.tmpPos.set(c.x, opts.floorY + c.heightM, c.z),
          new Quaternion(),
          new Vector3(1, c.heightM + t.tileHeightM, 1),
        );
        this.columns!.setMatrixAt(i, this.matrix);
      });
      columnGeometry.setAttribute(
        'aTile',
        new InstancedBufferAttribute(data, 2),
      );
      this.columns.frustumCulled = false;
      this.root.add(this.columns);
    }

    // --- granica areny (widoczna z bliska)
    this.boundaryMaterial = this.shader(
      boundaryVertex,
      boundaryFragment,
      {
        uReveal: { value: t.boundaryRevealM },
        uRadius: { value: opts.arenaRadiusM + 0.3 },
        uHeight: { value: t.boundaryHeightM },
        uFloorY: { value: opts.floorY },
      },
      { additive: true, side: DoubleSide },
    );
    const boundaryGeometry = this.geometry(
      new CylinderGeometry(
        opts.arenaRadiusM + 0.3,
        opts.arenaRadiusM + 0.3,
        t.boundaryHeightM,
        opts.outline === 'hex' ? 6 : 128,
        1,
        true,
      ),
    );
    boundaryGeometry.translate(0, t.boundaryHeightM / 2, 0);
    const boundary = new Mesh(boundaryGeometry, this.boundaryMaterial);
    boundary.position.y = opts.floorY;
    if (opts.outline === 'hex') {
      boundary.scale.set(1 / 0.8660254, 1, 1 / 0.8660254);
      boundary.rotation.y = Math.PI / 6;
    }
    boundary.userData.noOutline = true;
    this.root.add(boundary);

    // --- dalekie megastruktury z linii
    const shapes = [
      () => new IcosahedronGeometry(38, 1),
      () => new TorusKnotGeometry(26, 6, 96, 8, 2, 3),
      () => new OctahedronGeometry(30, 0),
      () => new TorusGeometry(44, 10, 8, 32),
      () => new BoxGeometry(18, 120, 18, 2, 8, 2),
      () => new IcosahedronGeometry(22, 0),
    ];
    const lineColors = [
      t.violetColor,
      t.blueColor,
      t.lineColor,
      t.violetColor,
      t.blueColor,
    ];
    const count = lite
      ? Math.min(3, t.megastructureCount)
      : t.megastructureCount;
    for (let i = 0; i < count; i++) {
      const edges = this.geometry(
        new EdgesGeometry(this.geometry(shapes[i % shapes.length]!())),
      );
      const material = this.track(
        new LineBasicMaterial({
          color: lineColors[i % lineColors.length]!,
          transparent: true,
          opacity: 0.4,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      material.userData.bloom = true;
      const obj = new LineSegments(edges, material);
      const angle = (i / count) * Math.PI * 2 + rand() * 0.6;
      const dist = t.megastructureDistanceM * (0.8 + rand() * 0.5);
      obj.position.set(
        Math.sin(angle) * dist,
        opts.floorY + 10 + rand() * 50,
        Math.cos(angle) * dist,
      );
      obj.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      obj.frustumCulled = false;
      this.megastructures.push({
        obj,
        spin: new Vector3(
          rand() - 0.5,
          rand() - 0.5,
          rand() - 0.5,
        ).multiplyScalar(0.05),
      });
      this.root.add(obj);
    }

    // --- orbitalne pierścienie wokół areny
    for (let i = 0; i < t.ringCount; i++) {
      const radius = opts.arenaRadiusM * (2.2 + i * 1.1);
      const mesh = new Mesh(
        this.geometry(new TorusGeometry(radius, 0.18 + i * 0.08, 4, 384)),
        this.shader(
          ringVertex,
          ringFragment,
          { uSeed: { value: i + 1 } },
          { additive: true },
        ),
      );
      mesh.position.y = opts.floorY + 6 + i * 9;
      mesh.rotation.set(
        Math.PI / 2 + (rand() - 0.5) * 0.5,
        0,
        (rand() - 0.5) * 0.5,
      );
      mesh.frustumCulled = false;
      this.rings.push({
        mesh,
        speed: t.ringSpeed * (i % 2 ? -1 : 1) * (1 + i * 0.3),
      });
      this.root.add(mesh);
    }

    // --- rdzeń symulacji nad środkiem areny
    this.core.position.set(0, opts.floorY + t.coreHeightM, 0);
    const coreMaterial = (color: string, opacity: number) => {
      const m = this.track(
        new LineBasicMaterial({
          color,
          transparent: true,
          opacity,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      m.userData.bloom = true;
      return m;
    };
    const shell = new LineSegments(
      this.geometry(
        new EdgesGeometry(
          this.geometry(new OctahedronGeometry(t.coreRadiusM, 0)),
        ),
      ),
      coreMaterial(t.lineColor, 0.9),
    );
    const shell2 = new LineSegments(
      this.geometry(
        new EdgesGeometry(
          this.geometry(new IcosahedronGeometry(t.coreRadiusM * 1.6, 0)),
        ),
      ),
      coreMaterial(t.violetColor, 0.55),
    );
    const heart = new Mesh(
      this.geometry(new IcosahedronGeometry(t.coreRadiusM * 0.35, 1)),
      this.shader(
        ringVertex,
        /* glsl */ `
        ${commonGlsl}
        void main() {
          vec3 col = mix(uLine, accent(), 0.4) * (0.9 + 0.3 * sin(uTime * 3.0));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
        {},
      ),
    );
    (heart.material as Material).userData.bloom = true;
    const beamGeometry = this.geometry(
      new CylinderGeometry(
        0.05,
        0.05,
        t.coreHeightM + t.ceilingHeightM,
        6,
        1,
        true,
      ),
    );
    const beam = new Mesh(
      beamGeometry,
      this.shader(
        ringVertex,
        /* glsl */ `
        ${commonGlsl}
        varying vec2 vUv;
        void main() {
          float flow = step(0.6, fract(vUv.y * 30.0 + uTime * 1.5));
          vec3 col = mix(uViolet, accent(), 0.5) * (0.25 + flow * 0.5);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
        {},
        { additive: true },
      ),
    );
    beam.position.y = (t.ceilingHeightM - t.coreHeightM) / 2;
    this.coreParts.push(shell, shell2, heart);
    this.core.add(shell, shell2, heart, beam);
    this.core.userData.noOutline = true;
    this.root.add(this.core);

    if (opts.variant === 'infected') this.buildInfection(rand);

    // --- monolity
    const monolithCount = t.monolithCount;
    const monolithGeometry = this.geometry(new BoxGeometry(2.2, 1, 0.7));
    const seeds = new Float32Array(monolithCount);
    for (let i = 0; i < monolithCount; i++) {
      seeds[i] = rand() * 10;
      this.monolithSeeds.push(seeds[i]!);
    }
    monolithGeometry.setAttribute(
      'aSeed',
      new InstancedBufferAttribute(seeds, 1),
    );
    this.monolithMaterial = this.shader(monolithVertex, monolithFragment, {
      uDissolve: { value: 0 },
    });
    this.monolithMaterial.userData.bloom = true;
    this.monoliths = new InstancedMesh(
      monolithGeometry,
      this.monolithMaterial,
      monolithCount,
    );
    this.monoliths.frustumCulled = false;
    this.root.add(this.monoliths);
    this.placeMonoliths(0, 0, 1);

    // --- unoszące się woksele
    const voxelCount = lite ? Math.floor(t.voxelCount / 3) : t.voxelCount;
    if (voxelCount > 0) {
      const voxelMaterial = this.shader(
        /* glsl */ `
          attribute float aSeed;
          varying float vSeed;
          varying vec3 vWorld;
          void main() {
            vSeed = aSeed;
            vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
            vWorld = world.xyz;
            gl_Position = projectionMatrix * viewMatrix * world;
          }
        `,
        /* glsl */ `
          ${commonGlsl}
          varying float vSeed;
          varying vec3 vWorld;
          void main() {
            vec3 base = hash11(vSeed) > 0.7 ? uLine : (hash11(vSeed * 3.0) > 0.5 ? uBlue : accent());
            float tw = 0.5 + 0.5 * sin(uTime * (1.0 + hash11(vSeed) * 3.0) + vSeed * 20.0);
            gl_FragColor = vec4(base * (0.35 + tw * 0.9), 1.0);
            #include <colorspace_fragment>
          }
        `,
        {},
        { additive: true },
      );
      const voxelGeometry = this.geometry(new BoxGeometry(1, 1, 1));
      const vseeds = new Float32Array(voxelCount);
      for (let i = 0; i < voxelCount; i++) {
        vseeds[i] = rand() * 100;
        const angle = rand() * Math.PI * 2;
        const dist = opts.arenaRadiusM + 2 + Math.pow(rand(), 1.5) * 40;
        this.voxelData.push({
          x: Math.sin(angle) * dist,
          z: Math.cos(angle) * dist,
          y: opts.floorY - 25 + rand() * 55,
          s: 0.08 + Math.pow(rand(), 3) * 0.5,
          speed: t.voxelRiseMS * (0.4 + rand()),
          spin: (rand() - 0.5) * 2,
        });
      }
      voxelGeometry.setAttribute(
        'aSeed',
        new InstancedBufferAttribute(vseeds, 1),
      );
      this.voxels = new InstancedMesh(voxelGeometry, voxelMaterial, voxelCount);
      this.voxels.frustumCulled = false;
      this.root.add(this.voxels);
    }

    // --- strumienie danych
    const streamCount = lite ? Math.floor(t.streamCount / 3) : t.streamCount;
    if (streamCount > 0) {
      const streamGeometry = this.geometry(new PlaneGeometry(1, 1));
      const data = new Float32Array(streamCount * 4);
      this.streams = new InstancedMesh(
        streamGeometry,
        this.shader(
          streamVertex,
          streamFragment,
          { uStreamSpeed: { value: t.streamSpeed } },
          { additive: true, side: DoubleSide },
        ),
        streamCount,
      );
      for (let i = 0; i < streamCount; i++) {
        const angle = rand() * Math.PI * 2;
        const dist =
          t.streamMinRadiusM +
          rand() * (t.streamMaxRadiusM - t.streamMinRadiusM);
        const height = 18 + rand() * 50;
        const width = 0.5 + rand() * 0.5;
        this.dummy.position.set(
          Math.sin(angle) * dist,
          opts.floorY - 20 + rand() * 50 + height / 2,
          Math.cos(angle) * dist,
        );
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(width, height, 1);
        this.dummy.updateMatrix();
        this.streams.setMatrixAt(i, this.dummy.matrix);
        data[i * 4] = rand();
        data[i * 4 + 1] = Math.round(height / width);
        data[i * 4 + 2] = 0.5 + rand();
        data[i * 4 + 3] = rand();
      }
      streamGeometry.setAttribute(
        'aStream',
        new InstancedBufferAttribute(data, 4),
      );
      this.streams.frustumCulled = false;
      this.streams.userData.noOutline = true;
      this.root.add(this.streams);
    }

    // --- portal wejścia
    if (opts.portal) {
      const portal = new Mesh(
        this.geometry(new PlaneGeometry(2.4, 3.4)),
        this.shader(
          ringVertex,
          portalFragment,
          {},
          { additive: true, side: DoubleSide },
        ),
      );
      portal.position.set(opts.portal.x, opts.floorY + 1.7, opts.portal.z);
      portal.lookAt(0, opts.floorY + 1.7, 0);
      portal.userData.noOutline = true;
      (portal.material as Material).userData.bloom = true;
      this.root.add(portal);
    }
    for (const child of this.root.children)
      if (
        child !== this.floor &&
        child !== this.monoliths &&
        child !== this.columns &&
        child !== this.risers
      )
        child.userData.noOutline = true;
  }

  /**
   * Zainfekowana symulacja: zamiast rdzenia i pierścieni z boss1 wisi nad areną wielki płonący kapsyd
   * wirusa, a w oddali dryfują mniejsze. Linie megastruktur gasną do ledwie widocznych.
   */
  private buildInfection(rand: () => number): void {
    const t = this.t;
    this.core.visible = false;
    for (const ring of this.rings) ring.mesh.visible = false;
    for (const m of this.megastructures)
      ((m.obj as LineSegments).material as LineBasicMaterial).opacity = 0.12;
    const material = this.shader(
      /* glsl */ `
        attribute vec3 aBary;
        varying vec3 vBary;
        varying vec3 vNormalW;
        varying vec3 vWorld;
        void main() {
          vBary = aBary;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      /* glsl */ `
        ${commonGlsl}
        uniform float uCapsidHeat;
        uniform vec3 uGlass;
        varying vec3 vBary;
        varying vec3 vNormalW;
        varying vec3 vWorld;
        void main() {
          float e = min(min(vBary.x, vBary.y), vBary.z);
          float w = fwidth(e);
          float seam = 1.0 - smoothstep(0.0, w * 1.5 + 0.004, e);
          float pulse = 0.65 + 0.35 * sin(uTime * 1.7 + vWorld.y * 0.15);
          float under = smoothstep(0.3, -0.9, vNormalW.y);
          float facet = 0.6 + 0.4 * hash21(floor(vWorld.xz * 0.05) + floor(vNormalW.xy * 4.0));
          vec3 col = vec3(0.035, 0.018, 0.03) * facet;
          col += uViolet * under * 0.12;
          col += uViolet * seam * pulse * 1.3 * uCapsidHeat;
          col = mix(col, uLine * 0.4, uDerez * 0.5);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }
      `,
      { uCapsidHeat: { value: 1 } },
    );
    material.userData.bloom = true;
    const build = (radius: number) => {
      const parts: BufferGeometry[] = [new IcosahedronGeometry(radius, 0)];
      const ico = new IcosahedronGeometry(1, 0).getAttribute('position');
      const seen = new Set<string>();
      for (let i = 0; i < ico.count; i++) {
        const v = new Vector3().fromBufferAttribute(ico, i);
        const key = v
          .toArray()
          .map((n) => n.toFixed(2))
          .join();
        if (seen.has(key)) continue;
        seen.add(key);
        const spike = new CylinderGeometry(
          radius * 0.03,
          radius * 0.09,
          radius * 0.55,
          5,
        ).translate(0, radius * 1.15, 0);
        spike.applyQuaternion(
          new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v),
        );
        parts.push(spike);
      }
      const merged = mergeGeometries(
        parts.map((g) => (g.index ? g.toNonIndexed() : g)),
      );
      const bary = new Float32Array(merged.getAttribute('position').count * 3);
      for (let i = 0; i < bary.length / 3; i++) bary[i * 3 + (i % 3)] = 1;
      merged.setAttribute('aBary', new BufferAttribute(bary, 3));
      return this.geometry(merged);
    };
    const add = (radius: number, x: number, y: number, z: number) => {
      const mesh = new Mesh(build(radius), material);
      mesh.position.set(x, y, z);
      mesh.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      mesh.frustumCulled = false;
      mesh.userData.noOutline = true;
      this.capsids.push({
        mesh,
        spin: new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)
          .multiplyScalar(0.08)
          .addScalar(0.02),
      });
      this.root.add(mesh);
    };
    add(t.coreRadiusM * 2.4, 0, this.opts.floorY + t.coreHeightM + 6, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + rand() * 0.5;
      const d = 95 + rand() * 70;
      add(
        9 + rand() * 14,
        Math.sin(a) * d,
        this.opts.floorY + 15 + rand() * 45,
        Math.cos(a) * d,
      );
    }
  }

  /** Boss4: wysuwane heksy (stan z `RiserField`). */
  setRisers(
    list: readonly {
      x: number;
      z: number;
      heightM: number;
      level: number;
      warn: number;
    }[],
  ): void {
    if (!this.risers || !this.riserWarn) return;
    const q = new Quaternion();
    let up = 0,
      warn = 0;
    const color = new Color();
    for (const r of list) {
      if (r.level > 0.001 && up < this.risers.instanceMatrix.count) {
        const h = r.level * r.heightM;
        this.matrix.compose(
          this.tmpPos.set(r.x, this.opts.floorY + h, r.z),
          q,
          new Vector3(1, h + this.t.tileHeightM, 1),
        );
        this.risers.setMatrixAt(up++, this.matrix);
      }
      if (r.warn > 0 && warn < this.riserWarn.instanceMatrix.count) {
        const pulse = 0.5 + 0.5 * Math.sin(this.timeS * (8 + r.warn * 18));
        this.matrix.compose(
          this.tmpPos.set(r.x, this.opts.floorY + 0.04, r.z),
          q,
          this.unitScale,
        );
        this.riserWarn.setMatrixAt(warn, this.matrix);
        color
          .set(this.t.amberColor)
          .lerp(new Color(this.t.lineColor), r.warn)
          .multiplyScalar(0.4 + 1.4 * r.warn * pulse);
        this.riserWarn.setColorAt(warn++, color);
      }
    }
    this.risers.count = up;
    this.riserWarn.count = warn;
    this.risers.instanceMatrix.needsUpdate = true;
    this.riserWarn.instanceMatrix.needsUpdate = true;
    if (this.riserWarn.instanceColor)
      this.riserWarn.instanceColor.needsUpdate = true;
  }

  /** Fala skanu od punktu (start walki, zmiana fazy, porażka bossa). */
  scan(x: number, z: number): void {
    this.scanCenter.set(x, 0, z);
    this.scanAgeS = 0;
  }

  /** Faza bossa od 0; zmienia paletę, formację monolitów i wypuszcza skan. */
  setPhase(phase: number, x = 0, z = 0): void {
    this.phaseTarget = Math.max(0, Math.min(2, phase));
    if (phase !== this.formation) {
      this.formationFrom = this.formation;
      this.formation = phase;
      this.formationS = 0;
    }
    this.glitch = 1;
    this.scan(x, z);
  }

  /** Zmarszczka na podłodze (uderzenie, teleport); `delayS` przesuwa jej start. */
  ripple(x: number, z: number, strength = 1, delayS = 0): void {
    const slot = this.ripples[this.rippleNext]!;
    slot.set(x, z, this.timeS + delayS, strength);
    this.rippleNext = (this.rippleNext + 1) % RIPPLES;
  }

  /** Zapowiedź ataku bossa: rozjaśnia podłogę wokół niego. */
  setCharge(value: number): void {
    this.charge = Math.max(this.charge, value);
  }

  addGlitch(amount: number): void {
    this.glitch = Math.min(1, this.glitch + amount);
  }

  /** Boss pokonany: świat się wycisza i bieleje. */
  derez(x: number, z: number): void {
    if (this.derezS >= 0) return;
    this.derezS = 0;
    this.glitch = 1;
    this.scan(x, z);
    this.ripple(x, z, 2);
  }

  /** Pozycja bossa (render). Duży skok pozycji = teleport: zmarszczki i glitch. */
  setBoss(position: { x: number; y: number; z: number } | null): void {
    if (!position) {
      this.boss.set(0, 0, -1000);
      return;
    }
    if (
      Number.isFinite(this.lastBoss.x) &&
      Math.hypot(position.x - this.lastBoss.x, position.z - this.lastBoss.z) > 3
    ) {
      this.ripple(this.lastBoss.x, this.lastBoss.z, 1.4);
      this.ripple(position.x, position.z, 1.4);
      this.addGlitch(0.7);
    }
    this.lastBoss.set(position.x, position.y, position.z);
    this.boss.set(position.x, position.y, position.z);
  }

  update(frameDt: number, camera?: Camera): void {
    if (this.disposed) return;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    const t = this.t;
    this.timeS += dt;
    const u = this.uniforms;
    u.uTime!.value = this.timeS;
    this.phase +=
      (this.phaseTarget - this.phase) *
      Math.min(1, (dt / Math.max(0.01, t.phaseBlendS)) * 3);
    u.uPhase!.value = this.phase;
    this.glitch = Math.max(
      0,
      this.glitch - dt / Math.max(0.01, t.glitchDecayS),
    );
    u.uGlitch!.value = this.glitch + (this.phaseTarget >= 2 ? 0.25 : 0);
    this.charge = Math.max(0, this.charge - dt * 1.5);
    this.floorMaterial.uniforms.uCharge!.value = this.charge;
    if (this.derezS >= 0) this.derezS += dt;
    const derez = this.derezS >= 0 ? smooth(this.derezS / t.derezS) : 0;
    u.uDerez!.value = derez;
    const scan = u.uScan!.value as Vector4;
    if (this.scanAgeS >= 0) {
      this.scanAgeS += dt;
      const life = this.scanAgeS / t.scanLifeS;
      scan.set(
        this.scanCenter.x,
        this.scanCenter.z,
        this.scanAgeS * t.scanSpeedMS,
        life >= 1 ? 0 : 1 - life,
      );
      if (life >= 1) this.scanAgeS = -1;
    } else scan.w = 0;

    if (camera) {
      this.abyss.position.x =
        Math.round(camera.position.x / (t.gridCellM * 4)) * t.gridCellM * 4;
      this.abyss.position.z =
        Math.round(camera.position.z / (t.gridCellM * 4)) * t.gridCellM * 4;
      this.ceiling.position.x = this.abyss.position.x;
      this.ceiling.position.z = this.abyss.position.z;
    }
    (this.sky.material as ShaderMaterial).uniforms.uRotation!.value =
      this.timeS * t.skyRotationSpeed;

    // obrzeże: odpadające heksy dryfują w dół i wracają
    const q = new Quaternion();
    const e = this.dummy.rotation;
    for (const tile of this.rimTiles) {
      const bob = Math.sin(this.timeS * 0.6 + tile.seed) * 0.4;
      const glitchJump =
        this.glitch > 0.3 && Math.sin(tile.seed * 50 + this.timeS * 30) > 0.8
          ? 0.6
          : 0;
      e.set(
        tile.spin.x * (1 + Math.sin(this.timeS * 0.3 + tile.seed)),
        tile.spin.y * this.timeS * 0.4,
        tile.spin.z,
      );
      q.setFromEuler(e);
      this.tmpPos.setFromMatrixPosition(tile.base).y +=
        -tile.drop - derez * 6 + bob + glitchJump;
      this.matrix.compose(this.tmpPos, q, this.unitScale);
      this.floor.setMatrixAt(tile.index, this.matrix);
    }
    if (this.rimTiles.length) this.floor.instanceMatrix.needsUpdate = true;

    for (const m of this.megastructures) {
      m.obj.rotation.x += m.spin.x * dt;
      m.obj.rotation.y += m.spin.y * dt;
      m.obj.rotation.z += m.spin.z * dt;
    }
    for (const ring of this.rings)
      ring.mesh.rotation.z += ring.speed * dt * (1 + this.glitch * 3);
    for (const c of this.capsids) {
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
    }

    const corePulse =
      1 + (this.scanAgeS >= 0 ? Math.max(0, 1 - this.scanAgeS) * 0.6 : 0);
    this.core.scale.setScalar(corePulse * (1 - derez * 0.4));
    this.coreParts[0]!.rotation.set(this.timeS * 0.4, this.timeS * 0.7, 0);
    this.coreParts[1]!.rotation.set(
      -this.timeS * 0.2,
      -this.timeS * 0.35,
      this.timeS * 0.1,
    );
    this.core.position.y =
      this.opts.floorY + t.coreHeightM + Math.sin(this.timeS * 0.5) * 0.8;

    this.formationS += dt;
    const k = smooth(this.formationS / t.monolithMoveS);
    this.placeMonoliths(this.formationFrom, this.formation, k);
    const dissolve =
      Math.sin(Math.min(1, this.formationS / t.monolithMoveS) * Math.PI) * 0.55;
    this.monolithMaterial.uniforms.uDissolve!.value = Math.max(
      dissolve,
      derez * 0.9,
    );

    if (this.voxels) {
      this.voxelData.forEach((v, i) => {
        v.y += v.speed * dt * (1 + derez * 3);
        if (v.y > this.opts.floorY + 30) v.y = this.opts.floorY - 25;
        this.dummy.position.set(v.x, v.y, v.z);
        this.dummy.rotation.set(
          this.timeS * v.spin,
          this.timeS * v.spin * 0.7,
          0,
        );
        this.dummy.scale.setScalar(v.s);
        this.dummy.updateMatrix();
        this.voxels!.setMatrixAt(i, this.dummy.matrix);
      });
      this.voxels.instanceMatrix.needsUpdate = true;
    }
  }

  private placeMonoliths(from: number, to: number, k: number): void {
    const a = new Matrix4();
    const b = new Matrix4();
    const pa = new Vector3(),
      pb = new Vector3();
    const qa = new Quaternion(),
      qb = new Quaternion();
    const sa = new Vector3(),
      sb = new Vector3();
    for (let i = 0; i < this.monolithSeeds.length; i++) {
      this.formationMatrix(from, i, a);
      this.formationMatrix(to, i, b);
      a.decompose(pa, qa, sa);
      b.decompose(pb, qb, sb);
      pa.lerp(pb, k);
      qa.slerp(qb, k);
      sa.lerp(sb, k);
      this.matrix.compose(pa, qa, sa);
      this.monoliths.setMatrixAt(i, this.matrix);
    }
    this.monoliths.instanceMatrix.needsUpdate = true;
  }

  /** Formacje: 0 — pierścień pionowych płyt, 1 — przechylone i wyżej, 2 — korona nad areną. */
  private formationMatrix(formation: number, i: number, out: Matrix4): void {
    const n = this.monolithSeeds.length;
    const seed = this.monolithSeeds[i]!;
    const angle = (i / n) * Math.PI * 2 + this.timeS * 0.02;
    const R = this.t.monolithRadiusM;
    const floorY = this.opts.floorY;
    const bob = Math.sin(this.timeS * 0.5 + seed) * 0.6;
    const e = this.dummy.rotation;
    let height = 9 + (seed % 3) * 2;
    let pos: Vector3;
    if (formation <= 0) {
      pos = new Vector3(
        Math.sin(angle) * R,
        floorY + 3 + height / 2 + bob,
        Math.cos(angle) * R,
      );
      e.set(0, angle, 0);
    } else if (formation === 1) {
      const rr = R * (i % 2 ? 0.85 : 1.15);
      pos = new Vector3(
        Math.sin(angle) * rr,
        floorY + 8 + (i % 2) * 6 + height / 2 + bob,
        Math.cos(angle) * rr,
      );
      e.set(0.35 * (i % 2 ? 1 : -1), angle + this.timeS * 0.1, 0.25);
    } else {
      height *= 1.3;
      const rr = R * 0.75;
      pos = new Vector3(
        Math.sin(angle) * rr,
        floorY + 20 + bob,
        Math.cos(angle) * rr,
      );
      e.set(-0.7, angle, 0);
    }
    const q = new Quaternion().setFromEuler(e);
    out.compose(pos, q, new Vector3(1, height, 1));
  }

  private loadTextures(): void {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
    const ready = this.uniforms.uTexReady!.value as Vector4;
    const own = this.opts.variant === 'infected' ? 'inf' : 'sim';
    const slots: [string, string, (v: number) => void][] = [
      [`${own}_floor_tile`, 'uFloorTex', (v) => (ready.x = v)],
      [`${own}_void_sky`, 'uSkyTex', (v) => (ready.y = v)],
      ['sim_glyphs', 'uGlyphTex', (v) => (ready.z = v)],
      [`${own}_monolith_panel`, 'uMonoTex', (v) => (ready.w = v)],
      [
        'sim_dissolve_noise',
        'uNoiseTex',
        (v) => (this.uniforms.uNoiseReady!.value = v),
      ],
    ];
    if (own === 'inf')
      slots.push([
        'inf_lava',
        'uLavaTex',
        (v) => (this.uniforms.uLavaReady!.value = v),
      ]);
    for (const [id, uniform, setReady] of slots) {
      const path = `/assets/textures/sim/${id}.webp`;
      void fetch(path)
        .then(async (response) => {
          if (!response.ok) throw new Error(path);
          const bitmap = await createImageBitmap(await response.blob());
          if (this.disposed) return bitmap.close();
          const texture = new Texture(bitmap);
          texture.flipY = false;
          texture.colorSpace =
            id === 'sim_dissolve_noise' ? NoColorSpace : SRGBColorSpace;
          texture.wrapS = texture.wrapT = RepeatWrapping;
          texture.anisotropy = 4;
          texture.needsUpdate = true;
          this.textures.push(texture);
          this.uniforms[uniform]!.value = texture;
          setReady(1);
        })
        .catch(() =>
          console.warn(`Brak tekstury ${path}; użyto wzoru proceduralnego.`),
        );
    }
  }

  dispose(): void {
    if (this.disposed) return;
    for (const texture of this.textures) texture.dispose();
    this.disposed = true;
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    this.floor.dispose();
    this.monoliths.dispose();
    this.columns?.dispose();
    this.risers?.dispose();
    this.riserWarn?.dispose();
    this.voxels?.dispose();
    this.streams?.dispose();
  }

  private geometry<T extends BufferGeometry>(g: T): T {
    this.geometries.add(g);
    return g;
  }

  private track<T extends Material>(m: T): T {
    this.materials.add(m);
    return m;
  }

  private shader(
    vertexShader: string,
    fragmentShader: string,
    extra: Record<string, { value: unknown }>,
    options: {
      additive?: boolean;
      side?: typeof DoubleSide | typeof BackSide;
      depthWrite?: boolean;
    } = {},
  ): ShaderMaterial {
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...this.uniforms, ...extra },
      toneMapped: false,
      transparent: options.additive === true,
      depthWrite: options.depthWrite ?? options.additive !== true,
    });
    if (options.side !== undefined) material.side = options.side;
    if (options.additive) material.blending = AdditiveBlending;
    material.userData.bloom = false;
    return this.track(material);
  }
}

/** Liczba heksów podłogi (bez obrzeża) dla promienia areny — pomocnicze dla testów. */
export function hexTilesWithin(
  arenaRadiusM: number,
  hexRadiusM: number,
): number {
  let count = 0;
  const rings = Math.ceil(arenaRadiusM / (1.5 * hexRadiusM)) + 2;
  for (let q = -rings * 2; q <= rings * 2; q++)
    for (let row = -rings; row <= rings; row++) {
      const x = Math.sqrt(3) * hexRadiusM * (q + row / 2);
      const z = 1.5 * hexRadiusM * row;
      if (Math.hypot(x, z) <= arenaRadiusM + hexRadiusM * 0.3) count++;
    }
  return count;
}
