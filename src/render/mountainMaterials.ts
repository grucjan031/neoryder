import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  FrontSide,
  LinearFilter,
  MeshStandardMaterial,
  NormalBlending,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import { tuning } from '../core/tuning';
import { assetTexture } from './surfaceTextures';
import type { TextureEntry } from './surfaceTextures';

/** Wspólne uniformy panoramy górskiej (boss5). Tekstury ładowane leniwie; w testach brak żądań. */
export function createMountainUniforms(floorY: number) {
  const tex = (folder: 'surfaces' | 'summit', id: string): TextureEntry =>
    typeof window === 'undefined'
      ? { map: { value: null }, ready: { value: 0 } }
      : assetTexture(folder, id);
  const grass = tex('surfaces', 'sum_grass'),
    scree = tex('surfaces', 'sum_scree'),
    granite = tex('surfaces', 'sum_granite'),
    snow = tex('surfaces', 'sum_snow'),
    sky = tex('summit', 'sky'),
    cloud = tex('summit', 'cloud'),
    cloudSea = tex('summit', 'cloud_sea'),
    city = tex('summit', 'city'),
    cityAlpha = tex('summit', 'city_alpha'),
    cityFar = tex('summit', 'city_far'),
    cityFarAlpha = tex('summit', 'city_far_alpha');
  return {
    time: { value: 0 },
    floorY: { value: floorY },
    moonDir: { value: new Vector3(0, 1, 0) },
    moonColor: { value: new Color() },
    mistColor: { value: new Color() },
    fogColor: { value: new Color() },
    /** x, y: bliska mgła sceny (jak post-proces), z: jej siła; w: — */
    sceneFog: { value: new Vector3() },
    /** Daleka mgła panoramy: bliski i daleki zasięg. */
    haze: { value: new Vector2() },
    cloudY: { value: 0 },
    cloudBand: { value: 1 },
    cloudTop: { value: new Color() },
    cloudShadow: { value: new Color() },
    rockColor: { value: new Color() },
    grassColor: { value: new Color() },
    snowColor: { value: new Color() },
    townDir: { value: new Vector2(0, -1) },
    townColor: { value: new Color() },
    townStrength: { value: 0 },
    cloudSeaScale: { value: 1 },
    cloudSeaSpeed: { value: 0 },
    cloudSeaFade: { value: new Vector2(1, 2) },
    horizonHaze: { value: new Vector2(1, 0) },
    cloudOpacity: { value: 0 },
    cloudDrift: { value: 0 },
    sky: { value: new Vector3(0.5, 0, 1) },
    skyYaw: { value: 0 },
    skyBrightness: { value: 1 },
    /** x: gęstość gwiazd, y: ich jasność, z: cos promienia księżyca, w: halo. */
    stars: { value: new Vector4() },
    grassMap: grass.map,
    grassReady: grass.ready,
    screeMap: scree.map,
    screeReady: scree.ready,
    graniteMap: granite.map,
    graniteReady: granite.ready,
    snowMap: snow.map,
    snowReady: snow.ready,
    skyMap: sky.map,
    skyReady: sky.ready,
    cloudMap: cloud.map,
    cloudReady: cloud.ready,
    cloudSeaMap: cloudSea.map,
    cloudSeaReady: cloudSea.ready,
    cityMap: city.map,
    cityReady: city.ready,
    cityAlphaMap: cityAlpha.map,
    cityAlphaReady: cityAlpha.ready,
    cityFarMap: cityFar.map,
    cityFarReady: cityFar.ready,
    cityFarAlphaMap: cityFarAlpha.map,
    cityFarAlphaReady: cityFarAlpha.ready,
    cityGlow: { value: 0 },
    cityBaseRow: { value: 0.7 },
    grassWind: { value: 0 },
  };
}
export type MountainUniforms = ReturnType<typeof createMountainUniforms>;

/** Przepisuje tuning do uniformów (co klatkę: panel lil-gui działa na żywo). */
export function syncMountainUniforms(u: MountainUniforms, dt: number): void {
  const t = tuning.mountain,
    r = tuning.render;
  u.time.value += dt;
  const az = (t.skyMoonU - t.skyYawDeg / 360) * Math.PI * 2;
  const el =
    ((t.skyHorizonDeg + (t.skyHorizonV - t.skyMoonV) * t.skySpanDeg) *
      Math.PI) /
    180;
  u.moonDir.value.set(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    -Math.cos(az) * Math.cos(el),
  );
  u.moonColor.value.set(t.moon);
  u.mistColor.value.set(t.mist);
  u.fogColor.value.set(r.fogColor);
  u.sceneFog.value.set(
    r.fogNear,
    Math.max(r.fogFar, r.fogNear + 1),
    r.fogStrength,
  );
  u.haze.value.set(t.hazeNearM, t.hazeFarM);
  u.cloudY.value = u.floorY.value + t.cloudSeaY;
  u.cloudBand.value = t.cloudSeaBandM;
  u.cloudTop.value.set(t.cloudTop);
  u.cloudShadow.value.set(t.cloudShadow);
  u.rockColor.value.set(t.rock);
  u.grassColor.value.set(t.grass);
  u.snowColor.value.set(t.snow);
  const town = (t.cityYawDeg * Math.PI) / 180;
  u.townDir.value.set(Math.sin(town), -Math.cos(town));
  u.townColor.value.set(t.townGlow);
  u.townStrength.value = t.townGlowStrength;
  u.cityGlow.value = t.cityGlow;
  u.cityBaseRow.value = t.cityBaseRow;
  u.grassWind.value = t.grassWind;
  u.cloudSeaScale.value = t.cloudSeaScaleM;
  u.cloudSeaSpeed.value = t.cloudSeaSpeed;
  u.cloudSeaFade.value.set(t.cloudSeaFadeStartM, t.cloudSeaRadiusM);
  u.horizonHaze.value.set(t.horizonHazeDeg, t.horizonHaze);
  u.cloudOpacity.value = t.cloudOpacity;
  u.cloudDrift.value = t.cloudDriftMps;
  u.sky.value.set(t.skyHorizonV, t.skyHorizonDeg, t.skySpanDeg);
  u.skyYaw.value = t.skyYawDeg / 360;
  u.skyBrightness.value = t.skyBrightness;
  u.stars.value.set(
    t.starDensity,
    t.starBrightness,
    Math.cos((t.moonRadiusDeg * Math.PI) / 180),
    t.moonHalo,
  );
  // Niebo jest zawsze powiększone: bez mipmap nie ma szwu na zawinięciu azymutu.
  const skyMap = u.skyMap.value;
  if (skyMap && skyMap.minFilter !== LinearFilter) {
    skyMap.minFilter = LinearFilter;
    skyMap.generateMipmaps = false;
    skyMap.needsUpdate = true;
  }
}

const common = /* glsl */ `
  uniform float time, floorY, cloudY, cloudBand;
  uniform vec3 moonDir, moonColor, mistColor, fogColor, sceneFog;
  uniform vec2 haze;
  uniform vec3 cloudTop, cloudShadow, townColor;
  uniform vec2 horizonHaze;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
               mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += noise(p) * a; p *= 2.03; a *= 0.5; }
    return s;
  }
  /** Pas mgły na linii horyzontu, wspólny dla nieba i morza chmur; ku miastu rzednie i ciepleje. */
  vec3 horizonMist(vec3 col, float pitch, float towards) {
    float x = pitch / max(horizonHaze.x, 0.01);
    float town = pow(max(towards, 0.0), 24.0);
    vec3 mist = mix(mix(mistColor, cloudTop, 0.4), townColor * 0.45, town * 0.35);
    return mix(col, mist, exp(-x * x) * horizonHaze.y * (1.0 - 0.55 * town));
  }
  /** Mgła: bliska jak post-proces sceny, dalej własna mgiełka panoramy ku barwie chmur. */
  vec3 applyHaze(vec3 col, vec3 world) {
    float dist = distance(world, cameraPosition);
    float near = smoothstep(sceneFog.x, sceneFog.y, dist) * sceneFog.z;
    col = mix(col, fogColor, near);
    float far = smoothstep(haze.x, haze.y, dist);
    // Im niżej (bliżej morza chmur), tym gęściej.
    float low = 1.0 - smoothstep(cloudY, floorY + 10.0, world.y);
    return mix(col, mistColor, clamp(far * 0.85 + low * 0.35 * smoothstep(40.0, 260.0, dist), 0.0, 0.92));
  }
`;

const solidVertex = /* glsl */ `
  attribute vec4 mountainData;
  varying vec3 vWorld, vNormalW;
  varying vec4 vData;
  void main() {
    vData = mountainData;
    vec4 p = instanceMatrix * vec4(position, 1.0);
    vWorld = (modelMatrix * p).xyz;
    mat3 im = mat3(instanceMatrix);
    vec3 invScale = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
    vNormalW = normalize(mat3(modelMatrix) * im * (normal / invScale));
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }
`;

/**
 * `terrain` — zbocze (murawa, piarg, granit, płaty śniegu), `ridge` — dalekie granie,
 * `solid` — liny, podpory, gondola (kolor `tint`), `glow` — światła ostrzegawcze.
 */
export function createMountainMaterial(
  u: MountainUniforms,
  mode: 'terrain' | 'ridge' | 'solid' | 'glow',
  tint = '#ffffff',
) {
  const material = new ShaderMaterial({
    name: `mountain_${mode}`,
    uniforms: { ...u, tint: { value: new Color(tint) } },
    vertexShader: solidVertex,
    fragmentShader: /* glsl */ `
      ${common}
      uniform vec3 tint, rockColor, grassColor, snowColor;
      uniform sampler2D grassMap, screeMap, graniteMap, snowMap;
      uniform float grassReady, screeReady, graniteReady, snowReady;
      varying vec3 vWorld, vNormalW;
      varying vec4 vData;
      vec3 tri(sampler2D map, float ready, vec3 fallback, vec3 w, vec3 n, float scale) {
        if (ready < 0.5) return fallback;
        vec3 b = pow(abs(n), vec3(4.0));
        b /= (b.x + b.y + b.z);
        return (texture2D(map, w.zy * scale).rgb * b.x + texture2D(map, w.xz * scale).rgb * b.y
          + texture2D(map, w.xy * scale).rgb * b.z);
      }
      void main() {
        ${
          mode === 'glow'
            ? /* glsl */ `
        {
        float blink = vData.w > 0.0 ? smoothstep(0.0, 0.15, sin(time * 6.2831 / vData.w + vData.x)) : 1.0;
        vec3 col = tint * (0.25 + 2.2 * blink);
        float dist = distance(vWorld, cameraPosition);
        col = mix(col, mistColor, smoothstep(haze.x, haze.y * 1.4, dist) * 0.6);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
        return;
        }`
            : ''
        }
        ${mode === 'terrain' || mode === 'ridge' ? 'if (vWorld.y < cloudY - 6.0) discard;' : ''}
        vec3 n = normalize(vNormalW);
        float slope = 1.0 - clamp(n.y, 0.0, 1.0);
        vec3 col = tint;
        ${
          mode === 'terrain'
            ? /* glsl */ `
        float big = fbm(vWorld.xz * 0.018);
        float rockAmt = smoothstep(0.22, 0.5, slope + (big - 0.5) * 0.35);
        float screeAmt = smoothstep(0.35, 0.65, fbm(vWorld.xz * 0.045 + 3.1)) * (1.0 - rockAmt);
        vec3 g = tri(grassMap, grassReady, grassColor, vWorld, n, 0.2) * grassColor * 2.2;
        vec3 s = tri(screeMap, screeReady, rockColor, vWorld, n, 0.12) * rockColor * 1.7;
        vec3 r = tri(graniteMap, graniteReady, rockColor, vWorld, n, 0.05) * rockColor * 1.6;
        col = mix(mix(g, s, screeAmt), r, rockAmt);
        float snowAmt = smoothstep(0.58, 0.72, fbm(vWorld.xz * 0.03 - 7.0) + n.y * 0.18 - 0.06);
        snowAmt *= smoothstep(0.15, 0.55, n.y);
        vec3 sn = tri(snowMap, snowReady, snowColor, vWorld, n, 0.08) * snowColor * 1.15;
        col = mix(col, sn, snowAmt);
        // Szron i stary śnieg na samym progu szczytu (miękkie przejście z płaskowyżu).
        col = mix(col, sn, smoothstep(floorY - 10.0, floorY - 1.0, vWorld.y) * 0.55);`
            : mode === 'ridge'
              ? /* glsl */ `
        vec3 r = tri(graniteMap, graniteReady, rockColor, vWorld, n, 0.012) * rockColor * 1.4;
        float snowAmt = smoothstep(0.45, 0.8, n.y + (fbm(vWorld.xz * 0.02 + vData.x) - 0.5) * 0.7);
        snowAmt *= smoothstep(cloudY + 10.0, cloudY + 70.0, vWorld.y);
        col = mix(r, snowColor * 0.95, snowAmt);`
              : ''
        }
        float lambert = max(dot(n, moonDir), 0.0);
        vec3 lit = col * (mistColor * (0.95 + 0.35 * n.y) + moonColor * lambert * 0.75);
        ${
          mode === 'terrain' || mode === 'ridge'
            ? /* glsl */ `
        // Podnóże tonie w chmurach: pas mgły nad morzem chmur.
        float sink = 1.0 - smoothstep(cloudY - 2.0, cloudY + cloudBand, vWorld.y);
        lit = mix(lit, mix(cloudShadow, cloudTop, 0.45), sink * 0.9);`
            : ''
        }
        gl_FragColor = vec4(applyHaze(lit, vWorld), 1.0);
        #include <colorspace_fragment>
      }
    `,
    toneMapped: false,
    side: mode === 'terrain' ? DoubleSide : FrontSide,
  });
  material.userData.bloom = mode === 'glow';
  return material;
}

/** Morze chmur z góry: dwie warstwy kafla `cloud_sea` w ruchu, łuna miasteczka, zanik ku horyzontowi. */
export function createCloudSeaMaterial(u: MountainUniforms) {
  return new ShaderMaterial({
    name: 'mountain_cloud_sea',
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D cloudSeaMap;
      uniform float cloudSeaReady, cloudSeaScale, cloudSeaSpeed, townStrength;
      uniform vec2 cloudSeaFade, townDir;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz / cloudSeaScale;
        vec2 drift = vec2(0.8, 0.35) * time * cloudSeaSpeed;
        float a = cloudSeaReady > 0.5 ? dot(texture2D(cloudSeaMap, p + drift).rgb, vec3(0.333)) : fbm(p * 6.0);
        float b = cloudSeaReady > 0.5 ? dot(texture2D(cloudSeaMap, p * 2.7 - drift * 1.7 + 0.37).rgb, vec3(0.333)) : fbm(p * 13.0 + 2.0);
        float billow = clamp(a * 0.7 + b * 0.45, 0.0, 1.2);
        vec3 col = mix(cloudShadow, cloudTop, smoothstep(0.08, 0.75, billow));
        col *= 0.75 + 0.35 * moonDir.y;
        vec2 rel = vWorld.xz - cameraPosition.xz;
        float dist = length(rel);
        float towards = max(dot(normalize(rel), townDir), 0.0);
        float glow = pow(towards, 40.0) * (0.35 + 0.65 * smoothstep(0.1, 0.6, 1.0 - billow));
        glow *= smoothstep(900.0, 3000.0, dist);
        col += townColor * glow * townStrength;
        float far = smoothstep(haze.x, haze.y * 1.6, dist);
        col = mix(col, mistColor * 1.15, far * 0.55);
        col = horizonMist(col, degrees(asin((vWorld.y - cameraPosition.y) / distance(vWorld, cameraPosition))), towards);
        float alpha = 1.0 - smoothstep(cloudSeaFade.x, cloudSeaFade.y, length(vWorld.xz));
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: NormalBlending,
  });
}

/**
 * Pasma mgły: pionowe billboardy (`summit/cloud`) obracające się wokół szczytu.
 * Dane instancji: x = faza, y = krycie, z = odbicie U, w = prędkość względna.
 */
export function createCloudMaterial(u: MountainUniforms) {
  return new ShaderMaterial({
    name: 'mountain_clouds',
    uniforms: u,
    vertexShader: /* glsl */ `
      attribute vec4 mountainData;
      uniform float time, cloudDrift;
      varying vec2 vUv;
      varying vec4 vData;
      varying vec3 vWorld;
      void main() {
        vData = mountainData;
        vUv = vec2(mountainData.z > 0.5 ? 1.0 - uv.x : uv.x, 1.0 - uv.y);
        vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float r = max(length(c.xz), 1.0);
        float a = time * cloudDrift * mountainData.w / r;
        c.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * c.xz;
        vec3 sx = vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]);
        vec3 sy = vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]);
        vec3 toCam = cameraPosition - c;
        vec3 right = normalize(vec3(toCam.z, 0.0, -toCam.x) + vec3(1e-4, 0.0, 0.0));
        vWorld = c + right * position.x * length(sx) + vec3(0.0, 1.0, 0.0) * position.y * length(sy);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D cloudMap;
      uniform float cloudReady, cloudOpacity;
      varying vec2 vUv;
      varying vec4 vData;
      varying vec3 vWorld;
      void main() {
        vec4 tex = cloudReady > 0.5 ? texture2D(cloudMap, vUv) : vec4(1.0, 1.0, 1.0,
          smoothstep(0.5, 0.0, length((vUv - 0.5) * vec2(1.0, 2.0))));
        float dist = distance(vWorld, cameraPosition);
        // Blisko kamery mgła znika (nie zasłania walki); daleko zlewa się z mgiełką.
        float fade = smoothstep(6.0, 22.0, dist);
        float lum = dot(tex.rgb, vec3(0.333));
        vec3 col = mix(cloudShadow, cloudTop, 0.35 + 0.65 * lum) * (0.8 + 0.3 * moonDir.y);
        col = mix(col, mistColor, smoothstep(haze.x, haze.y, dist) * 0.5);
        float alpha = tex.a * cloudOpacity * vData.y * fade;
        gl_FragColor = vec4(col, alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
  });
}

/**
 * Kopuła nieba z panoramą `summit/sky` (360° × `skySpanDeg`), kierunek liczony na piksel (bez rozciągania UV
 * sfery), powyżej obrazu przejście w czerń z gwiazdami; ostra tarcza księżyca w miejscu księżyca z obrazu.
 */
export function createMountainSky(u: MountainUniforms) {
  return new ShaderMaterial({
    name: 'mountain_sky',
    uniforms: u,
    side: BackSide,
    depthWrite: false,
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * viewMatrix * vec4(cameraPosition + position * length(modelMatrix[0].xyz), 1.0);
        p.z = p.w * 0.99999;
        gl_Position = p;
      }
    `,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D skyMap;
      uniform float skyReady, skyBrightness, skyYaw;
      uniform vec3 sky;
      uniform vec2 townDir;
      uniform vec4 stars;
      varying vec3 vDir;
      float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      void main() {
        vec3 d = normalize(vDir);
        float az = atan(d.x, -d.z) / 6.2831853;
        float pitch = degrees(asin(clamp(d.y, -1.0, 1.0)));
        float v = sky.x - (pitch - sky.y) / sky.z;
        vec3 col = skyReady > 0.5
          ? texture2D(skyMap, vec2(fract(az + skyYaw), clamp(v, 0.001, 0.999))).rgb * skyBrightness
          : mix(mistColor, vec3(0.004, 0.008, 0.022), clamp(pitch / 40.0, 0.0, 1.0));
        // Powyżej obrazu: ciemny zenit.
        col = mix(col, vec3(0.010, 0.013, 0.024), smoothstep(0.08, -0.3, v));
        col = horizonMist(col, pitch, dot(normalize(d.xz + 1e-5), townDir));
        // Gwiazdy: punkty w komórkach kierunku, tylko na ciemnym, czystym niebie.
        vec3 g = d * 420.0;
        vec3 cell = floor(g);
        float h = hash3(cell);
        if (h < stars.x) {
          vec3 c = cell + 0.5 + (vec3(hash3(cell + 1.3), hash3(cell + 2.7), hash3(cell + 5.1)) - 0.5) * 0.6;
          float r = length(g - c);
          float lum = dot(col, vec3(0.333));
          float tw = 0.75 + 0.25 * sin(time * (1.5 + h * 400.0) + h * 900.0);
          float mag = pow(hash3(cell + 9.1), 3.0);
          col += vec3(0.85, 0.9, 1.0) * smoothstep(0.32, 0.0, r) * stars.y * (0.35 + mag) * tw
            * smoothstep(0.22, 0.1, lum) * smoothstep(3.0, 12.0, pitch);
        }
        // Księżyc: ostra tarcza z lekkim cieniowaniem i wąskie halo nad obrazem.
        float md = dot(d, moonDir);
        float disc = smoothstep(stars.z - 0.000004, stars.z + 0.000004, md);
        col = mix(col, moonColor * 1.35, disc);
        col += moonColor * pow(max(md, 0.0), 3000.0) * stars.w + moonColor * pow(max(md, 0.0), 220.0) * stars.w * 0.25;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Paleta neonów miasta (ADR 0006): bursztyn, ciepła biel, błękit, zieleń. */
const cityPalette = /* glsl */ `
  vec3 cityColor(float i) {
    return i < 0.5 ? vec3(1.0, 0.68, 0.1) : i < 1.5 ? vec3(1.0, 0.94, 0.84) : i < 2.5 ? vec3(0.24, 0.48, 1.0) : vec3(0.43, 1.0, 0.29);
  }
`;

/** Łuna i światła ponad miastem: addytywne billboardy (x = faza, y = siła, z = kolor palety, w = okres migania). */
export function createGlowMaterial(u: MountainUniforms) {
  return new ShaderMaterial({
    name: 'mountain_glow',
    uniforms: u,
    vertexShader: /* glsl */ `
      attribute vec4 mountainData;
      varying vec2 vUv;
      varying vec4 vData;
      void main() {
        vData = mountainData;
        vUv = uv - 0.5;
        vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vec3 sx = vec3(instanceMatrix[0][0], instanceMatrix[0][1], instanceMatrix[0][2]);
        vec3 sy = vec3(instanceMatrix[1][0], instanceMatrix[1][1], instanceMatrix[1][2]);
        vec4 view = viewMatrix * vec4(c, 1.0);
        view.xy += position.xy * vec2(length(sx), length(sy));
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time;
      ${cityPalette}
      varying vec2 vUv;
      varying vec4 vData;
      void main() {
        float r = length(vUv * 2.0);
        float a = exp(-r * r * 3.2) * (1.0 - smoothstep(0.85, 1.0, r));
        float blink = vData.w > 0.0 ? 0.15 + 0.85 * smoothstep(0.2, 0.6, sin(time * 6.2831 / vData.w + vData.x)) : 1.0;
        gl_FragColor = vec4(cityColor(vData.z) * a * vData.y * blink, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
}

/**
 * Murawa szczytu: materiał PBR (światło księżyca i nieba sceny), kolor mieszany w shaderze z kafli murawy,
 * piargu i śniegu wg szumu, zagłębień (atrybut `relief`) i strony zawietrznej (północne stoki kęp).
 */
export function createGroundMaterial(u: MountainUniforms) {
  const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  material.userData.foliage = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      grassMap: u.grassMap,
      grassReady: u.grassReady,
      screeMap: u.screeMap,
      screeReady: u.screeReady,
      snowMap: u.snowMap,
      snowReady: u.snowReady,
      graniteMap: u.graniteMap,
      graniteReady: u.graniteReady,
      grassColor: u.grassColor,
      rockColor: u.rockColor,
      snowColor: u.snowColor,
    });
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 ground;\nvarying vec3 vGroundW;\nvarying vec3 vGroundN;\nvarying vec2 vGround;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGroundW = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvGroundN = normalize(mat3(modelMatrix) * objectNormal);\nvGround = ground;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D grassMap, screeMap, snowMap, graniteMap;
        uniform float grassReady, screeReady, snowReady, graniteReady;
        uniform vec3 grassColor, rockColor, snowColor;
        varying vec3 vGroundW;
        varying vec3 vGroundN;
        varying vec2 vGround;
        float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 w = f * f * (3.0 - 2.0 * f);
          return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), w.x), mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), w.x), w.y);
        }
        float gFbm(vec2 p) { return gNoise(p) * 0.5 + gNoise(p * 2.1 + 1.7) * 0.3 + gNoise(p * 4.3 - 2.9) * 0.2; }
        vec3 gTex(sampler2D m, float ready, vec2 p, vec3 fallback) { return ready > 0.5 ? texture2D(m, p).rgb : fallback; }`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec2 p = vGroundW.xz;
          float big = gFbm(p * 0.06);
          float mid = gFbm(p * 0.21 + 4.0);
          // Dwie skale kafla murawy z rozjechanym obrotem: brak widocznego powtórzenia.
          vec3 g1 = gTex(grassMap, grassReady, p * 0.23, grassColor);
          vec3 g2 = gTex(grassMap, grassReady, mat2(0.8, -0.6, 0.6, 0.8) * p * 0.09 + 0.37, grassColor);
          vec3 grass = mix(g1, g2, smoothstep(0.35, 0.65, mid)) * grassColor * 2.3;
          grass *= mix(0.62, 1.12, big);
          grass = mix(grass, grass * vec3(1.25, 1.1, 0.75), smoothstep(0.55, 0.8, gFbm(p * 0.13 - 6.0)) * 0.6);
          vec3 scree = gTex(screeMap, screeReady, p * 0.28, rockColor) * rockColor * 1.9;
          float screeAmt = smoothstep(0.6, 0.74, gFbm(p * 0.085 + 11.0)) + smoothstep(0.55, 1.0, vGround.y) * 0.8;
          vec3 col = mix(grass, scree, clamp(screeAmt, 0.0, 1.0));
          // Śnieg: zagłębienia, północne (zawietrzne) stoki kęp i stare płaty.
          vec3 n = normalize(vGroundN);
          float hollow = smoothstep(-0.02, -0.09, vGround.x);
          float lee = smoothstep(-0.04, -0.16, n.z) * smoothstep(0.45, 0.7, mid);
          float patches = smoothstep(0.66, 0.74, gFbm(p * 0.05 - 3.0));
          float snow = clamp(hollow * (0.4 + big) + lee + patches, 0.0, 1.0) * smoothstep(0.2, 0.5, big + 0.25);
          vec3 sn = gTex(snowMap, snowReady, p * 0.25, snowColor) * snowColor * 1.15;
          col = mix(col, sn, snow);
          diffuseColor.rgb = col;
        }`,
      );
  };
  material.customProgramCacheKey = () => 'mountain-ground';
  return material;
}

/** Kępy suchej trawy halnej: kolor z wierzchołków (ciemna podstawa, płowy czubek), kołysanie wiatrem w wierzchołkach. */
export function createGrassMaterial(u: MountainUniforms) {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    side: DoubleSide,
  });
  material.userData.foliage = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = u.time;
    shader.uniforms.grassWind = u.grassWind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float time, grassWind;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
        vec2 root = instanceMatrix[3].xz;
        #else
        vec2 root = vec2(0.0);
        #endif
        float bend = transformed.y * transformed.y;
        float gust = sin(time * 1.3 + root.x * 0.21 + root.y * 0.13) * 0.6 + sin(time * 3.1 + root.x * 1.7) * 0.25;
        transformed.x += bend * grassWind * (1.0 + gust) * 4.0;
        transformed.z += bend * grassWind * gust * 2.0;`,
      );
  };
  material.customProgramCacheKey = () => 'mountain-grass';
  return material;
}

/**
 * Pas megamiasta z tekstury (`summit/city*`, 4:1, alfa w osobnym obrazie) na wycinku walca.
 * Bez tekstur (zanim powstaną) pas jest niewidoczny; dół tonie w chmurach.
 */
export function createCityBandMaterial(
  u: MountainUniforms,
  layer: 'near' | 'far',
) {
  const far = layer === 'far';
  return new ShaderMaterial({
    name: `mountain_city_band_${layer}`,
    uniforms: {
      ...u,
      bandMap: far ? u.cityFarMap : u.cityMap,
      bandReady: far ? u.cityFarReady : u.cityReady,
      bandAlpha: far ? u.cityFarAlphaMap : u.cityAlphaMap,
      bandAlphaReady: far ? u.cityFarAlphaReady : u.cityAlphaReady,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${common}
      uniform sampler2D bandMap, bandAlpha;
      uniform float bandReady, bandAlphaReady, cityGlow, cityBaseRow;
      varying vec2 vUv;
      void main() {
        if (bandReady < 0.5 || bandAlphaReady < 0.5) discard;
        // Mapy mają flipY=false: v = 0 to góra obrazu; u odwrócone, bo walec patrzy do środka.
        vec2 uv = vec2(1.0 - vUv.x, 1.0 - vUv.y);
        vec4 cut = texture2D(bandAlpha, uv);
        vec3 col = max(texture2D(bandMap, uv).rgb, cut.rgb * 0.6);
        float a = cut.a;
        float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
        // Dół pasa (pod linią morza chmur) i podstawa miasta toną w mgle.
        float sink = 1.0 - smoothstep(1.0 - cityBaseRow, 1.0 - cityBaseRow + 0.12, vUv.y);
        vec3 haze = mix(mistColor, cloudTop * 0.7, 0.4);
        col = mix(col * cityGlow * ${far ? '0.75' : '1.0'}, haze, sink * 0.7 + ${far ? '0.25' : '0.1'});
        gl_FragColor = vec4(col, a * edge * (1.0 - sink * 0.6));
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
}
