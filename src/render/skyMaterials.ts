import {
  AdditiveBlending,
  Color,
  DoubleSide,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import { SKY_PALETTE } from './skyline';

/**
 * Materiały nieba i panoramy (tylko tło, bez świateł punktowych).
 * Wszystko jest nieoświetlone i proceduralne; mgłę dalekich brył dokłada
 * kompozycja (`outline.ts`) z bufora głębi. Gradient nieba jest tłem przebiegu
 * koloru, więc elementy bez zapisu głębi (chmury, łuna, światła, hologramy)
 * mieszają się z nim wprost; są addytywne, bo to źródła światła.
 */
export interface SkyUniforms {
  time: { value: number };
  floorY: { value: number };
  roomFloorY: { value: number };
  elevated: { value: number };
  palette: { value: Color[] };
  wall: { value: Color };
  uplight: { value: Color };
  glowLow: { value: Color };
  glowHigh: { value: Color };
  skyHazeColor: { value: Color };
  glowStrength: { value: number };
  cloudStrength: { value: number };
  cloudSpeed: { value: number };
  windowGrid: { value: Vector3 };
  windowEmission: { value: number };
  beaconBrightness: { value: number };
  windowCycleHz: { value: number };
  windowAnimatedShare: { value: number };
  windowFadeShare: { value: number };
  hazeNearM: { value: number };
  hazeFarM: { value: number };
  canyonGlowDepthM: { value: number };
  canyonGlowStrength: { value: number };
  flybyPeriodS: { value: number };
  flybySpeedMps: { value: number };
  flybySize: { value: Vector2 };
  [key: string]: { value: unknown };
}

export function createSkyUniforms(): SkyUniforms {
  return {
    time: { value: 0 },
    floorY: { value: 0 },
    roomFloorY: { value: 0 },
    elevated: { value: 0 },
    palette: { value: SKY_PALETTE.map((c) => new Color(c)) },
    wall: { value: new Color('#1c2333') },
    uplight: { value: new Color('#ffae1a') },
    glowLow: { value: new Color('#ffae1a') },
    glowHigh: { value: new Color('#8a5cff') },
    skyHazeColor: { value: new Color('#161528') },
    glowStrength: { value: 1 },
    cloudStrength: { value: 1 },
    cloudSpeed: { value: 0.004 },
    windowGrid: { value: new Vector3(1, 1, 1) },
    windowEmission: { value: 1 },
    beaconBrightness: { value: 1 },
    windowCycleHz: { value: 0.18 },
    windowAnimatedShare: { value: 0.28 },
    windowFadeShare: { value: 0.22 },
    hazeNearM: { value: 90 },
    hazeFarM: { value: 220 },
    canyonGlowDepthM: { value: 40 },
    canyonGlowStrength: { value: 0.045 },
    flybyPeriodS: { value: 11 },
    flybySpeedMps: { value: 40 },
    flybySize: { value: new Vector2(9, 1.4) },
  };
}

const paletteGlsl = /* glsl */ `
  uniform vec3 palette[5];
  vec3 paletteColor(float index) {
    int i = int(index + 0.5);
    if (i == 0) return palette[0];
    if (i == 1) return palette[1];
    if (i == 2) return palette[2];
    if (i == 3) return palette[3];
    return palette[4];
  }
  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  // Addytywne źródło światła (premultipliedAlpha: ONE, ONE). Alfa = luminancja: w masce
  // bloomu kompozycja kładzie poświatę „over” z tą alfą; pełna alfa zastępowałaby
  // ostry punkt rozmytą (ciemniejszą) wersją, a halo przyciemniałoby niebo.
  vec4 glowOut(vec3 rgb) {
    return vec4(rgb, clamp(max(rgb.r, max(rgb.g, rgb.b)) * 0.3, 0.0, 1.0));
  }
`;

// --- Wieżowce ---------------------------------------------------------------

const buildingVertex = /* glsl */ `
  attribute vec4 params;   // seed, kind, windowColor, lit
  attribute vec4 params2;  // accent, tone, -, -
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec3 vNormalL;
  varying vec3 vSize;
  varying vec4 vParams;
  varying vec4 vParams2;
  void main() {
    vec4 p = vec4(position, 1.0);
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
      vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
    #else
      vSize = vec3(1.0);
    #endif
    vWorld = (m * p).xyz;
    vLocal = position * vSize;
    vNormalL = normal;
    vParams = params;
    vParams2 = params2;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

/** Wspólny kod okien: maska, oświetlenie i kolor (rytm pięter, nie szum). */
const buildingCommon = /* glsl */ `
  ${paletteGlsl}
  uniform float floorY;
  uniform float time;
  uniform float windowEmission;
  uniform float elevated;
  uniform vec3 windowGrid;
  uniform float windowCycleHz;
  uniform float windowAnimatedShare;
  uniform float windowFadeShare;
  varying vec3 vWorld;
  varying vec3 vLocal;
  varying vec3 vNormalL;
  varying vec3 vSize;
  varying vec4 vParams;
  varying vec4 vParams2;
  const vec2 basePitch = vec2(2.6, 3.4);
  float windowMask;
  float windowLit;
  vec3 windowTint;
  float accentMask;
  vec3 accentTint;
  float floorPitchY;
  void computeWindows() {
    windowMask = 0.0; windowLit = 0.0; accentMask = 0.0;
    floorPitchY = basePitch.y;
    windowTint = paletteColor(vParams.z);
    accentTint = paletteColor(max(vParams2.x, 0.0));
    bool side = abs(vNormalL.x) > 0.5;
    bool roof = abs(vNormalL.y) > 0.5;
    float halfW = side ? vSize.z * 0.5 : vSize.x * 0.5;
    float u = side ? vLocal.z : vLocal.x;
    float v = vWorld.y - floorY;           // wysokość nad ulicą
    float topY = vLocal.y + vSize.y * 0.5; // wysokość od podstawy bryły
    float fromTop = vSize.y - topY;
    if (vParams.y > 0.5 || roof) return;  // maszt, dach
    float seed = vParams.x * 97.0;
    // 4 archetypy elewacji na budynek (deterministycznie z ziarna):
    // 0 = zróżnicowana siatka biurowa, 1 = ciągłe pasma okien z pilastrami,
    // 2 = pionowe żebra kurtynowe (wysokie szczeliny), 3 = asymetryczne moduły (szerokie + wąskie).
    float archRoll = hash12(vec2(seed, 4.13));
    int arch = archRoll < 0.30 ? 0 : (archRoll < 0.58 ? 1 : (archRoll < 0.80 ? 2 : 3));
    vec2 bPitch = vec2(
      mix(2.2, 3.3, hash12(vec2(seed, 1.7))),
      mix(3.0, 4.0, hash12(vec2(seed, 2.9)))
    );
    if (arch == 1) bPitch = vec2(mix(2.6, 3.6, hash12(vec2(seed, 5.1))), mix(3.2, 3.9, hash12(vec2(seed, 6.3))));
    if (arch == 2) bPitch = vec2(mix(1.75, 2.35, hash12(vec2(seed, 7.3))), mix(3.4, 4.4, hash12(vec2(seed, 8.7))));
    if (arch == 3) bPitch = vec2(mix(2.9, 3.8, hash12(vec2(seed, 9.1))), mix(3.1, 3.8, hash12(vec2(seed, 10.3))));
    floorPitchY = bPitch.y;
    // Neonowy wieniec pod dachem i krawędzie narożników (tylko wybrane wieże).
    if (vParams2.x >= 0.0) {
      float band = step(1.2, fromTop) * step(fromTop, 1.9);
      float edge = step(halfW - 0.3, abs(u)) * step(fromTop, vSize.y * 0.6) * step(3.5, vParams2.z);
      accentMask = max(band, edge * 0.7);
    }
    // Siatka okien w metrach od środka ściany; parzyste rozmieszczenie kolumn.
    vec2 coord = vec2(u / bPitch.x + 0.5, v / bPitch.y);
    vec2 cell = floor(coord);
    vec2 f = fract(coord);
    float marginW = arch == 1 ? 1.1 : 1.6;
    float cols = floor((halfW * 2.0 - marginW) / bPitch.x);
    float inside = step(abs(cell.x) - 0.5, cols * 0.5 - 0.5) * step(1.0, cell.y) * step(2.6, fromTop);

    // Piętra techniczne (ciemne pasy wentylacji co 9–14 pięter) rozbijają monotonię wieżowca.
    float mechPeriod = 9.0 + floor(hash12(vec2(seed, 14.2)) * 6.0);
    float mechOffset = floor(hash12(vec2(seed, 15.8)) * mechPeriod);
    float isMechFloor = step(mechPeriod - 0.5, mod(cell.y + mechOffset, mechPeriod)) * step(18.0, vSize.y);
    // Podwójnej wysokości świetliste sky-lobby w połowie wysokich wież.
    float lobbyFloor = floor(vSize.y / bPitch.y * mix(0.42, 0.58, hash12(vec2(seed, 18.4))));
    float isLobby = step(abs(cell.y - lobbyFloor), 0.5) * step(34.0, vSize.y) * (1.0 - isMechFloor);

    // Kształt okna w zależności od archetypu elewacji.
    vec2 lo = vec2(0.24, 0.24);
    vec2 hi = vec2(0.76, 0.76);
    float pierCut = 1.0;
    if (arch == 0) {
      float wHalf = mix(0.18, 0.32, hash12(vec2(seed, 21.1)));
      float hBot = mix(0.22, 0.32, hash12(vec2(seed, 22.7)));
      float hTop = mix(0.68, 0.80, hash12(vec2(seed, 23.3)));
      lo = vec2(0.5 - wHalf, hBot);
      hi = vec2(0.5 + wHalf, hTop);
    } else if (arch == 1) {
      // Ciągły horyzontalny pas okien przerwany co kilka modułów betonowym pilastrem.
      lo = vec2(0.04, 0.30);
      hi = vec2(0.96, 0.74);
      float pierStep = 3.0 + floor(hash12(vec2(seed, 25.4)) * 3.0);
      if (mod(abs(cell.x), pierStep) < 0.5) {
        lo.x = 0.24;
        hi.x = 0.76;
      }
    } else if (arch == 2) {
      // Pionowe smukłe szczeliny kurtynowe sięgające prawie stropu.
      lo = vec2(0.30, 0.12);
      hi = vec2(0.70, 0.88);
    } else {
      // Asymetryczne moduły: naprzemiennie szerokie panoramy i wąskie okna + uskoki co piętro.
      float pair = mod(cell.x + floor(cell.y * 0.5), 3.0);
      if (pair < 0.5) {
        lo = vec2(0.10, 0.24);
        hi = vec2(0.90, 0.74);
      } else if (pair < 1.5) {
        lo = vec2(0.28, 0.22);
        hi = vec2(0.72, 0.78);
      } else {
        lo = vec2(0.18, 0.34);
        hi = vec2(0.82, 0.70);
      }
    }
    if (isLobby > 0.5) {
      lo = vec2(0.08, 0.14);
      hi = vec2(0.92, 0.86);
    }
    if (isMechFloor > 0.5) {
      // Wąskie żaluzje techniczne z pojedynczym punktem serwisowym.
      lo = vec2(0.15, 0.42);
      hi = vec2(0.85, 0.56);
    }

    vec2 fw = fwidth(coord);
    vec2 aa = max(fw, vec2(1e-4));
    vec2 box = smoothstep(lo - aa, lo + aa, f) * (1.0 - smoothstep(hi - aa, hi + aa, f));
    float sharp = box.x * box.y * pierCut;
    float area = (hi.x - lo.x) * (hi.y - lo.y);
    // Daleko komórka mieści się w pikselu: średnie pokrycie zamiast migotania.
    float far = smoothstep(0.35, 0.9, max(fw.x, fw.y));
    windowMask = mix(sharp, area, far) * inside;

    // Rytm: całe piętra zgaszone, oświetlone ciągi 2–6 okien (apartamenty / biura).
    float row = hash12(vec2(seed, cell.y));
    float runLen = 2.0 + floor(hash12(vec2(cell.y, seed + 3.1)) * (arch == 1 ? 5.0 : 4.0));
    float run = floor((cell.x + 40.0) / runLen);
    float runHash = hash12(vec2(run + seed, cell.y * 1.7 + 11.0));
    float rowOn = step(0.18, row);
    float baseLit = rowOn * step(runHash, vParams.w);
    if (elevated > 0.5) {
      float animPick = hash12(vec2(run * 2.3 + seed, cell.y * 3.1 + 29.0));
      if (animPick < windowAnimatedShare) {
        float phase = hash12(vec2(cell.y * 5.7 + seed, run * 1.9 + 7.0));
        float cycle = time * windowCycleHz + phase * 12.0;
        float slot = floor(cycle);
        float fracT = fract(cycle);
        float prevOn = step(hash12(vec2(run + seed, cell.y * 1.7 + slot * 13.7 + 3.0)), vParams.w);
        float nextOn = step(hash12(vec2(run + seed, cell.y * 1.7 + (slot + 1.0) * 13.7 + 3.0)), vParams.w);
        float fadeW = clamp(windowFadeShare, 0.02, 0.5);
        float blend = smoothstep(1.0 - fadeW, 1.0, fracT);
        baseLit = rowOn * mix(prevOn, nextOn, blend);
      }
    }
    if (isLobby > 0.5) baseLit = max(baseLit, 0.85);
    if (isMechFloor > 0.5) {
      // Na piętrze technicznym świecą tylko nieliczne lampki serwisowe.
      baseLit = step(0.88, hash12(cell + seed * 1.3)) * 0.45;
    }
    windowLit = baseLit;

    // Różnorodność barw całych stref/pięter (wyłącznie paleta otoczenia ADR 0006, bez czerwieni/cyanu/magenty).
    float suiteTint = hash12(vec2(run + seed * 0.7, cell.y * 2.3 + 5.0));
    if (suiteTint > 0.86) {
      windowTint = paletteColor(suiteTint > 0.96 ? 4.0 : (suiteTint > 0.91 ? 3.0 : 2.0));
    } else if (suiteTint < 0.14) {
      windowTint = paletteColor(0.0);
    }
    if (isLobby > 0.5 && vParams2.x >= 0.0) {
      windowTint = mix(windowTint, accentTint, 0.55);
    }
    if (isMechFloor > 0.5) windowTint = paletteColor(0.0);
    float odd = hash12(cell + seed);
    if (odd > 0.93) windowTint = paletteColor(odd > 0.975 ? 2.0 : 0.0);
    float grid = vParams2.z < 1.0 ? windowGrid.x : (vParams2.z < 2.0 ? windowGrid.y : windowGrid.z);
    if (grid < 1.0) {
      float battery = step(hash12(cell * 2.37 + seed), 0.10);
      windowLit *= mix(grid, 1.0, battery);
      windowTint = mix(windowTint, vec3(1.0, 0.78, 0.48), battery * (1.0 - grid));
    }
    // Wewnętrzny gradient oświetlenia pokoju (jaśniejszy sufit z oprawą, cieplejszy/ciemniejszy parapet) + żaluzje.
    float winRelY = clamp((f.y - lo.y) / max(hi.y - lo.y, 1e-3), 0.0, 1.0);
    float blind = mix(1.0, 0.55 + 0.45 * step(hash12(cell * 3.1 + seed) * 0.65, winRelY), 1.0 - far);
    float interiorGrad = mix(1.0, mix(0.68, 1.18, winRelY) * blind, 1.0 - far);
    windowTint *= (0.42 + 0.58 * hash12(cell * 1.3 + seed)) * interiorGrad;
  }
`;

const buildingFragment = /* glsl */ `
  ${buildingCommon}
  uniform vec3 wall;
  uniform vec3 uplight;
  uniform vec3 glowHigh;
  uniform float roomFloorY;
  uniform vec3 skyHazeColor;
  uniform float hazeNearM;
  uniform float hazeFarM;
  uniform float canyonGlowDepthM;
  uniform float canyonGlowStrength;
  void main() {
    computeWindows();
    float tone = vParams2.y;
    vec3 n = vNormalL;
    // Ściana frontowa (do pokoju) jaśniejsza od bocznych: czytelna bryła bez świateł.
    float face = abs(n.z) > 0.5 ? 1.0 : 0.72;
    if (abs(n.y) > 0.5) face = 0.45;
    float v = vWorld.y - floorY;
    vec3 col = wall * tone * face;
    // Łuna miasta od dołu: ciepłe podświetlenie dolnych pięter.
    col += uplight * 0.06 * exp(-max(v, 0.0) / 22.0) * tone;
    // Delikatne pasy stropów (poziomy rytm zgodny z wysokością pięter budynku).
    col *= 1.0 - 0.18 * step(0.92, fract(v / floorPitchY)) * step(0.5, 1.0 - abs(n.y));
    col = mix(col, vec3(0.006, 0.008, 0.014), windowMask * (1.0 - windowLit));
    float haze = 0.0;
    if (elevated > 0.5) {
      float dist = length(vWorld - cameraPosition);
      haze = smoothstep(hazeNearM, max(hazeFarM, hazeNearM + 1.0), dist);
      float canyonDepth = max(roomFloorY - vWorld.y - canyonGlowDepthM, 0.0);
      float canyonFactor = 1.0 - exp(-canyonDepth / 65.0);
      col += mix(glowHigh, uplight, 0.45) * canyonGlowStrength * canyonFactor * tone;
      col = mix(col, skyHazeColor, haze * 0.42);
    }
    col += windowTint * windowLit * windowMask * windowEmission * (1.0 - haze * 0.35);
    col += accentTint * accentMask * 0.6 * (1.0 - haze * 0.25);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Wersja do maski bloomu i odbić: tylko światło okien i neonowe wieńce. */
const buildingGlowFragment = /* glsl */ `
  ${buildingCommon}
  void main() {
    computeWindows();
    float w = windowLit * windowMask;
    vec3 rgb = windowTint * w * 0.6 + accentTint * accentMask * 0.7;
    gl_FragColor = vec4(rgb, clamp(w * 0.16 + accentMask * 0.55, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`;

export function createBuildingMaterial(uniforms: SkyUniforms): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'sky_buildings',
    uniforms,
    vertexShader: buildingVertex,
    fragmentShader: buildingFragment,
    toneMapped: false,
  });
  const glow = new ShaderMaterial({
    name: 'sky_buildings_glow',
    uniforms,
    vertexShader: buildingVertex,
    fragmentShader: buildingGlowFragment,
    toneMapped: false,
  });
  material.userData.bloom = true;
  material.userData.bloomMaterial = glow;
  material.addEventListener('dispose', () => glow.dispose());
  return material;
}

// --- Światła ostrzegawcze i pojazdy (billboardy) ----------------------------

const billboard = /* glsl */ `
  vec3 cameraRight() { return vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); }
  vec3 cameraUp() { return vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); }
  vec4 billboardClip(vec3 center, vec2 corner, float size, float minAngle) {
    float dist = length(center - cameraPosition);
    // Minimalny rozmiar kątowy: dalekie światło nadal ma kilka pikseli.
    float s = max(size, dist * minAngle);
    // Przesunięcie ku kamerze: światło na maszcie/dachu nie chowa się w bryle, na której stoi.
    vec3 world = center + normalize(cameraPosition - center) * s * 0.6
      + (cameraRight() * corner.x + cameraUp() * corner.y) * s;
    return projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const beaconVertex = /* glsl */ `
  attribute vec4 beacon; // size, period, phase, color
  uniform float time;
  varying vec2 vUv;
  varying float vOn;
  varying float vColor;
  ${billboard}
  void main() {
    vUv = uv * 2.0 - 1.0;
    vec3 center = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float t = beacon.y > 0.0 ? fract((time + beacon.z) / beacon.y) : 0.0;
    // Krótki błysk z miękkim wygaszeniem (światło przeszkodowe), poza nim słaba poświata.
    vOn = beacon.y > 0.0 ? 0.45 + 0.55 * (smoothstep(0.0, 0.04, t) * (1.0 - smoothstep(0.12, 0.34, t))) : 1.0;
    vColor = beacon.w;
    gl_Position = billboardClip(center, position.xy, beacon.x, 0.032);
  }
`;

const beaconFragment = /* glsl */ `
  ${paletteGlsl}
  uniform float beaconBrightness;
  varying vec2 vUv;
  varying float vOn;
  varying float vColor;
  void main() {
    float r = length(vUv);
    float core = 1.0 - smoothstep(0.1, 0.22, r);
    float halo = pow(max(1.0 - r, 0.0), 3.0) * 0.6;
    vec3 c = paletteColor(vColor);
    vec3 rgb = (c * halo + mix(c, vec3(1.0, 0.95, 0.85), 0.3) * core * 2.5) * vOn * beaconBrightness;
    gl_FragColor = glowOut(rgb);
    #include <colorspace_fragment>
  }
`;

export function createBeaconMaterial(uniforms: SkyUniforms): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'sky_beacons',
    uniforms,
    vertexShader: beaconVertex,
    fragmentShader: beaconFragment,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  });
  material.userData.bloom = true;
  return material;
}

const trafficVertex = /* glsl */ `
  attribute vec4 lane;  // radius, height, speed, phase
  attribute vec2 light; // przesunięcie wzdłuż toru [m], kolor (0 bursztyn, 1 ciepła biel)
  uniform float time;
  varying vec2 vUv;
  varying float vColor;
  varying float vFade;
  ${billboard}
  void main() {
    vUv = uv * 2.0 - 1.0;
    float a = lane.w + lane.z * time + light.x / lane.x;
    vec3 center = modelMatrix[3].xyz + vec3(sin(a) * lane.x, lane.y + sin(time * 0.6 + lane.w * 3.0) * 0.8, cos(a) * lane.x);
    vColor = light.y;
    // Pojazd przelatuje odcinek łuku i gaśnie (znika za zabudową, nie krąży bez końca).
    float cycle = fract((lane.z * time + lane.w) * 0.35);
    vFade = smoothstep(0.0, 0.08, cycle) * (1.0 - smoothstep(0.55, 0.65, cycle));
    gl_Position = billboardClip(center, position.xy, 0.55, 0.02);
  }
`;

const trafficFragment = /* glsl */ `
  ${paletteGlsl}
  varying vec2 vUv;
  varying float vColor;
  varying float vFade;
  void main() {
    float r = length(vUv);
    float core = 1.0 - smoothstep(0.1, 0.25, r);
    float halo = pow(max(1.0 - r, 0.0), 3.0) * 0.4;
    vec3 c = vColor > 0.5 ? palette[1] : palette[0];
    gl_FragColor = glowOut(c * (core * 1.8 + halo) * vFade);
    #include <colorspace_fragment>
  }
`;

export function createTrafficMaterial(uniforms: SkyUniforms): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'sky_traffic',
    uniforms,
    vertexShader: trafficVertex,
    fragmentShader: trafficFragment,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  });
  material.userData.bloom = true;
  return material;
}

// --- Bliski przelot pojazdu tuż za szybą (1 draw call, InstancedMesh) -------

const flybyVertex = /* glsl */ `
  attribute vec4 flyOrigin; // startX, height, startZ, phaseFrac
  attribute vec4 flyDir;    // dirX, dirZ, spanM, -
  uniform float time;
  uniform float flybyPeriodS;
  uniform float flybySpeedMps;
  uniform vec2 flybySize;
  varying vec2 vUv;
  varying float vFade;
  void main() {
    vUv = uv;
    float period = max(flybyPeriodS, 0.5);
    float speed = max(flybySpeedMps, 1.0);
    float span = max(flyDir.z, 1.0);
    float localT = mod(time + flyOrigin.w * period, period);
    float dist = localT * speed;
    float progress = dist / span;
    if (progress > 1.0) {
      vFade = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vFade = smoothstep(0.0, 0.08, progress) * (1.0 - smoothstep(0.92, 1.0, progress));
    vec3 dir = vec3(flyDir.x, 0.0, flyDir.y);
    vec3 center = modelMatrix[3].xyz
      + vec3(flyOrigin.x, flyOrigin.y + sin(time * 2.1 + flyOrigin.w * 6.28318) * 0.25, flyOrigin.z)
      + dir * dist;
    vec3 toCam = normalize(cameraPosition - center);
    vec3 side = cross(dir, toCam);
    float sideLen = length(side);
    vec3 upVec = sideLen > 1e-4 ? side / sideLen : vec3(0.0, 1.0, 0.0);
    vec3 world = center + dir * (position.x * flybySize.x) + upVec * (position.y * flybySize.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

const flybyFragment = /* glsl */ `
  ${paletteGlsl}
  varying vec2 vUv;
  varying float vFade;
  void main() {
    if (vFade <= 0.001) discard;
    float dy = abs(vUv.y - 0.5) * 2.0;
    // Przednie światło (#fff1d6 ciepła biel) i tylne światło + smuga (#ffae1a bursztyn), zero czerwieni.
    float dFront = length(vec2((vUv.x - 0.88) * 3.8, dy));
    float frontCore = (1.0 - smoothstep(0.12, 0.32, dFront)) * 2.8;
    float frontHalo = pow(max(1.0 - dFront, 0.0), 2.5) * 0.9;
    float dRear = length(vec2((vUv.x - 0.56) * 3.4, dy));
    float rearCore = (1.0 - smoothstep(0.14, 0.36, dRear)) * 2.2;
    float rearHalo = pow(max(1.0 - dRear, 0.0), 2.4) * 0.85;
    float trailX = smoothstep(0.0, 0.56, vUv.x) * (1.0 - smoothstep(0.56, 0.84, vUv.x));
    float trailY = pow(max(1.0 - dy, 0.0), 3.0);
    float streak = trailX * trailY * 0.75;
    vec3 rgb = (palette[1] * (frontCore + frontHalo) + palette[0] * (rearCore + rearHalo + streak)) * vFade;
    gl_FragColor = glowOut(rgb);
    #include <colorspace_fragment>
  }
`;

export function createFlybyMaterial(uniforms: SkyUniforms): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'sky_flyby',
    uniforms,
    vertexShader: flybyVertex,
    fragmentShader: flybyFragment,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  });
  material.userData.bloom = true;
  return material;
}

// --- Hologramy reklam -------------------------------------------------------

const holoVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const holoFragment = /* glsl */ `
  ${paletteGlsl}
  uniform float time;
  uniform vec3 tint;
  uniform float style;
  uniform float seed;
  uniform vec2 size;
  varying vec2 vUv;
  float glyphs(vec2 uv, vec2 grid) {
    vec2 cell = floor(uv * grid);
    vec2 f = fract(uv * grid);
    // Znak = 3x3 kreski w komórce; wybór losowy, zmiana co kilka sekund (rotacja reklam).
    float page = floor(time / 4.0 + seed);
    vec2 sub = floor(f * vec2(3.0, 3.0));
    float on = step(0.45, hash12(cell * 7.1 + sub * 1.3 + page + seed));
    vec2 inner = fract(f * 3.0);
    float stroke = step(0.15, inner.x) * step(inner.x, 0.85) * step(0.15, inner.y) * step(inner.y, 0.85);
    float margin = step(0.12, f.x) * step(f.x, 0.88) * step(0.1, f.y) * step(f.y, 0.9);
    return on * stroke * margin;
  }
  void main() {
    vec2 uv = vUv;
    float edge = smoothstep(0.0, 0.03, uv.x) * smoothstep(0.0, 0.03, 1.0 - uv.x) * smoothstep(0.0, 0.03, uv.y) * smoothstep(0.0, 0.03, 1.0 - uv.y);
    float frame = 1.0 - step(0.025, uv.x) * step(uv.x, 0.975) * step(0.02, uv.y) * step(uv.y, 0.98);
    float content = 0.0;
    if (style < 0.5) {
      // Pionowy pas znaków (jak neon na wieżowcu).
      float rows = floor(size.y / size.x * 1.0 + 0.5);
      content = glyphs(vec2(0.5, uv.y), vec2(1.0, max(rows, 3.0))) * step(0.2, uv.x) * step(uv.x, 0.8);
      content = max(content, glyphs(vec2((uv.x - 0.2) / 0.6, uv.y), vec2(1.0, max(rows, 3.0))) * step(0.2, uv.x) * step(uv.x, 0.8));
    } else if (style < 1.5) {
      // Szeroki baner: linia znaków i przesuwające się pasy.
      content = glyphs(vec2(fract(uv.x + time * 0.03), uv.y), vec2(7.0, 1.0)) * step(0.3, uv.y) * step(uv.y, 0.85);
      content = max(content, step(0.12, uv.y) * step(uv.y, 0.2) * step(0.5, fract(uv.x * 14.0 - time * 1.5)) * 0.6);
    } else {
      // Znak: pierścień z pionową kreską (abstrakcyjne logo), pod nim napis.
      vec2 c = (uv - vec2(0.5, 0.62)) * vec2(size.x / size.y, 1.0);
      float r = length(c);
      content = smoothstep(0.24, 0.22, r) * smoothstep(0.17, 0.19, r);
      content = max(content, step(abs(c.x), 0.03) * step(r, 0.22));
      content = max(content, glyphs(vec2(uv.x, (uv.y - 0.12) / 0.2), vec2(5.0, 1.0)) * step(0.12, uv.y) * step(uv.y, 0.32));
    }
    float scan = 0.72 + 0.28 * step(0.45, fract(uv.y * size.y * 1.5 - time * 0.8));
    float flicker = 0.85 + 0.15 * step(0.08, fract(sin(floor(time * 9.0) + seed) * 43758.5453));
    // Rzadki zanik całego panelu (zakłócenie projektora).
    float glitch = 1.0 - 0.7 * step(0.985, hash12(vec2(floor(time * 3.0), seed)));
    float body = 0.08 + content * 0.9 + frame * 0.55;
    vec3 rgb = tint * body * scan * flicker * glitch * edge;
    gl_FragColor = glowOut(rgb);
    #include <colorspace_fragment>
  }
`;

export function createAdMaterial(
  uniforms: SkyUniforms,
  color: number,
  style: number,
  seed: number,
  width: number,
  height: number,
): ShaderMaterial {
  const tint = new Color(SKY_PALETTE[color] ?? SKY_PALETTE[0]).multiplyScalar(
    1.4,
  );
  const material = new ShaderMaterial({
    name: 'sky_ad',
    uniforms: {
      ...uniforms,
      tint: { value: tint },
      style: { value: style },
      seed: { value: seed },
      size: { value: new Vector2(width, height) },
    },
    vertexShader: holoVertex,
    fragmentShader: holoFragment,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    premultipliedAlpha: true,
  });
  material.userData.bloom = true;
  return material;
}

// --- Dno miasta pod mapą na wysokości: siatka ulic rozpływająca się we mgle -----

const cityGroundVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

const cityGroundFragment = /* glsl */ `
  ${paletteGlsl}
  uniform vec3 groundColor;
  uniform vec2 center;
  uniform vec2 fadeRange;
  uniform float streetPitchM;
  uniform float lightStrength;
  varying vec3 vWorld;
  // Linia o stałej jasności: poniżej piksela rozlewa się zamiast migotać.
  float street(float coord, float pitch, float halfWidth) {
    float d = abs(fract(coord / pitch + 0.5) - 0.5) * pitch;
    float w = max(halfWidth, fwidth(coord));
    return (1.0 - smoothstep(w * 0.4, w, d)) * halfWidth / w;
  }
  void main() {
    vec2 p = vWorld.xz - center;
    float fade = 1.0 - smoothstep(fadeRange.x, fadeRange.y, length(p));
    // Ulice lekko skręcone względem mapy, żeby siatka nie biegła równo z oknami.
    vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * p;
    float avenues = max(street(q.x, streetPitchM * 3.0, 5.0), street(q.y, streetPitchM * 3.0, 5.0));
    float lanes = max(street(q.x, streetPitchM, 2.0), street(q.y, streetPitchM, 2.0));
    vec2 block = floor(q / streetPitchM);
    float district = hash12(floor(block / 3.0) + 11.0);
    vec3 col = groundColor * (0.6 + 0.5 * hash12(block));
    col += palette[0] * (avenues * 0.5 + lanes * 0.16 * (0.4 + district)) * lightStrength;
    // Dachy kwartałów: pojedyncze światła, wygaszane, gdy są drobniejsze od piksela.
    vec2 roof = q / (streetPitchM / 7.0);
    vec2 roofId = floor(roof);
    float dotFade = 1.0 - smoothstep(0.35, 0.9, max(fwidth(roof.x), fwidth(roof.y)));
    float lamp = step(0.86, hash12(roofId)) * (1.0 - smoothstep(0.1, 0.24, length(fract(roof) - 0.5)));
    float tint = hash12(roofId + 5.0);
    vec3 lampColor = tint < 0.55 ? palette[1] : (tint < 0.8 ? palette[0] : (tint < 0.92 ? palette[2] : palette[4]));
    col += lampColor * lamp * dotFade * lightStrength;
    gl_FragColor = vec4(col, fade);
    #include <colorspace_fragment>
  }
`;

/** Miasto w dole dla map na wysokości: bez zapisu głębi, brzeg przechodzi w niebo (żadnej prostej krawędzi). */
export function createCityGroundMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    name: 'city_ground',
    uniforms: {
      palette: { value: SKY_PALETTE.map((c) => new Color(c)) },
      groundColor: { value: new Color() },
      center: { value: new Vector2() },
      fadeRange: { value: new Vector2(0, 1) },
      streetPitchM: { value: 1 },
      lightStrength: { value: 0 },
    },
    vertexShader: cityGroundVertex,
    fragmentShader: cityGroundFragment,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
  });
}

// --- Niebo: łuna miasta i chmury podświetlone od dołu -----------------------

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 clip = projectionMatrix * viewMatrix * vec4(cameraPosition + position * length(modelMatrix[0].xyz), 1.0);
    // Zawsze za całą geometrią sceny (bez zapisu głębi: kompozycja traktuje to jako niebo).
    clip.z = clip.w * 0.99999;
    gl_Position = clip;
  }
`;

const skyFragment = /* glsl */ `
  uniform float time;
  uniform vec3 glowLow;
  uniform vec3 glowHigh;
  uniform float glowStrength;
  uniform float cloudStrength;
  uniform float cloudSpeed;
  varying vec3 vDir;
  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
    return s;
  }
  void main() {
    vec3 d = normalize(vDir);
    float el = d.y;
    float az = atan(d.x, d.z);
    // Łuna: najjaśniejsza tuż nad horyzontem, nierówna w azymucie (dzielnice).
    float hot = 0.6 + 0.4 * (0.5 + 0.5 * sin(az * 2.0 + 2.6)) * (0.6 + 0.4 * sin(az * 5.0 - 0.7));
    float pos = max(el, 0.0);
    float band = exp(-pos * 7.0) * smoothstep(-0.12, 0.0, el);
    vec3 glow = mix(glowHigh * 0.05, glowLow * 0.085, exp(-pos * 16.0)) * band * hot * glowStrength;
    // Pokład chmur/smogu: rzut płaski, dryf w czasie.
    float h = max(el, 0.0) + 0.22;
    vec2 uv = d.xz / h * 1.1 + vec2(time * cloudSpeed, time * cloudSpeed * 0.37) * 6.0;
    float n = fbm(uv);
    float n2 = fbm(uv * 2.7 + 4.0);
    float cloud = smoothstep(0.42, 0.72, n * 0.75 + n2 * 0.25);
    // Spód chmur oświetlony od dołu przez miasto: ciepło przy horyzoncie, fiolet wyżej.
    float under = exp(-pos * 1.4);
    vec3 lit = mix(glowHigh * 0.07, glowLow * 0.13, exp(-pos * 5.0));
    vec3 clouds = lit * cloud * (0.25 + 0.75 * under) * cloudStrength * hot;
    // Przy samym horyzoncie rzut się ściska: wygaszamy, zostaje gładka łuna.
    clouds *= smoothstep(0.01, 0.12, el);
    gl_FragColor = vec4(glow + clouds, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createSkyMaterial(uniforms: SkyUniforms): ShaderMaterial {
  const material = new ShaderMaterial({
    name: 'sky_dome',
    uniforms,
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    toneMapped: false,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
  });
  material.userData.bloom = false;
  return material;
}
