import { Color } from 'three';
import type { Material, WebGLProgramParametersWithUniforms } from 'three';
import { tuning } from '../core/tuning';
import { KEY_LIGHT_DIRECTION } from './keyShadows';

/**
 * Poświata krawędzi wrogów (rim/fresnel w czerwieni wroga) na `mat_enemy` i `mat_enemy_dark`.
 *
 * Z bliska subtelna (siła i wykładnik z motywu: `tuning.render.enemyRim*`), z odległością
 * szersza i mocniejsza, a daleko dochodzi płaskie wypełnienie bryły czerwienią — wróg czyta się
 * jako czerwona sylwetka, nie tylko świecące akcenty. Mgła liczona jest w kompozycji
 * (`outline.ts`, mieszanie z kolorem mgły po materiale), więc emisja jest z góry dzielona przez
 * `1 - mgła`: dodatek do koloru przetrwa wymieszanie z mgłą. Wszystko na wspólnych uniformach,
 * program zależy tylko od stałego mnożnika materiału (`customProgramCacheKey`).
 */
export interface EnemyRimParams {
  /** Siła i wykładnik poświaty z bliska (motyw; 0 = bez poświaty). */
  strength: number;
  power: number;
  /** Odległość [m], od której poświata rośnie, i ta, przy której osiąga wartości dalekie. */
  nearM: number;
  farM: number;
  /** Mnożnik siły z bliska (0..1). */
  nearGain: number;
  /** Mnożnik siły, wykładnik i płaskie wypełnienie bryły na dystansie `farM`. */
  farGain: number;
  farPower: number;
  farFill: number;
  /** Mgła kompozycji (jak w `outline.ts`) i ile z niej kompensować (0..1). */
  fogNear: number;
  fogFar: number;
  fogStrength: number;
  heightFogDensity: number;
  heightFogFalloff: number;
  fogCompensation: number;
}

/** Wysokość oka nad podłogą przyjęta do przybliżenia mgły wysokościowej [m]. */
const EYE_HEIGHT_M = 1.6;
/** Dolna granica `1 - mgła` w kompensacji: bez wybuchu jasności w gęstej mgle. */
const MIN_FOG_KEEP = 0.25;

const uniforms = {
  enemyRimStrength: { value: 0 },
  enemyRimPower: { value: 2.5 },
  enemyRimColor: { value: new Color() },
  enemyRimNear: { value: 6 },
  enemyRimFar: { value: 24 },
  enemyRimNearGain: { value: 1 },
  enemyRimFarGain: { value: 1 },
  enemyRimFarPower: { value: 2.5 },
  enemyRimFarFill: { value: 0 },
  enemyRimFogNear: { value: 14 },
  enemyRimFogFar: { value: 80 },
  enemyRimFogStrength: { value: 0 },
  enemyRimHeightFog: { value: 0 },
  enemyRimFogCompensation: { value: 1 },
  enemyFormShade: { value: 0 },
  enemySurfShade: { value: 0 },
  enemySurfEdge: { value: 0 },
  enemySurfTint: { value: 0 },
  enemySuitInk: { value: 0 },
  enemySuitColor: { value: new Color() },
  enemyPlateDepth: { value: 0 },
  enemyKeyLight: { value: KEY_LIGHT_DIRECTION },
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Gęstość mgły wysokościowej przeliczona na metr promienia na wysokości oka. */
function heightFogPerM(p: EnemyRimParams): number {
  return p.heightFogDensity * Math.exp(-EYE_HEIGHT_M * p.heightFogFalloff);
}

/**
 * Odpowiednik shadera (TS, do testów i strojenia): emisja poświaty w głębi `depth` m dla
 * krawędzi `facing` (0 = powierzchnia na wprost kamery, 1 = krawędź sylwetki), przed mnożnikiem
 * materiału (`rimScale`, kombinezon słabszy od płyt).
 */
export function enemyRimAt(
  depth: number,
  facing: number,
  p: EnemyRimParams,
  rimScale = 1,
): number {
  const far = smoothstep(p.nearM, Math.max(p.farM, p.nearM + 1e-3), depth);
  const power = p.power + (p.farPower - p.power) * far;
  const rim =
    Math.pow(Math.max(0, Math.min(facing, 1)), Math.max(power, 1e-4)) *
    rimScale;
  const strength = p.strength * (p.nearGain + (p.farGain - p.nearGain) * far);
  const fill = p.strength * p.farFill * far;
  const fog =
    1 -
    (1 -
      smoothstep(p.fogNear, Math.max(p.fogFar, p.fogNear + 1e-3), depth) *
        p.fogStrength) *
      Math.exp(-heightFogPerM(p) * depth);
  const keep = Math.max(1 - fog * p.fogCompensation, MIN_FOG_KEEP);
  return (strength * rim + fill) / keep;
}

/**
 * Bieżące parametry z `tuning` (motyw + `tuning.vfx.enemyRim*`). Z bliska poświata jest ściszona
 * (`enemyRimNearGain`), a od ok. 10 m dawna poświata motywu jest dolną granicą: mnożnik daleki ≥ 1, wykładnik daleki ≤ bliskiego (pow z
 * krawędzi ≤ 1 rośnie), wypełnienie ≥ 0, kompensacja mgły w 0..1 (tylko wzmacnia).
 */
export function enemyRimParams(): EnemyRimParams {
  const r = tuning.render;
  const v = tuning.vfx;
  return {
    strength: r.enemyRimStrength,
    power: r.enemyRimPower,
    nearM: v.enemyRimNearM,
    farM: v.enemyRimFarM,
    nearGain: clamp01(v.enemyRimNearGain),
    farGain: Math.max(v.enemyRimFarGain, 1),
    farPower: Math.min(v.enemyRimFarPower, r.enemyRimPower),
    farFill: Math.max(v.enemyRimFarFill, 0),
    fogNear: r.fogNear,
    fogFar: r.fogFar,
    fogStrength: r.fogStrength,
    heightFogDensity: r.heightFogDensity,
    heightFogFalloff: r.heightFogFalloff,
    fogCompensation: Math.min(Math.max(v.enemyRimFogCompensation, 0), 1),
  };
}

/** Przepisuje strojenie do wspólnych uniformów (co klatkę z `syncMaterials`). */
export function syncEnemyRim(): void {
  const p = enemyRimParams();
  uniforms.enemyRimStrength.value = p.strength;
  uniforms.enemyRimPower.value = p.power;
  uniforms.enemyRimColor.value.set(tuning.render.enemy);
  uniforms.enemyRimNear.value = p.nearM;
  uniforms.enemyRimFar.value = Math.max(p.farM, p.nearM + 1e-3);
  uniforms.enemyRimNearGain.value = p.nearGain;
  uniforms.enemyRimFarGain.value = p.farGain;
  uniforms.enemyRimFarPower.value = p.farPower;
  uniforms.enemyRimFarFill.value = p.farFill;
  uniforms.enemyRimFogNear.value = p.fogNear;
  uniforms.enemyRimFogFar.value = Math.max(p.fogFar, p.fogNear + 1e-3);
  uniforms.enemyRimFogStrength.value = p.fogStrength;
  uniforms.enemyRimHeightFog.value = heightFogPerM(p);
  uniforms.enemyRimFogCompensation.value = p.fogCompensation;
  const v = tuning.vfx;
  uniforms.enemyFormShade.value = clamp01(v.enemyFormShade);
  uniforms.enemySurfShade.value = clamp01(v.enemySurfShade);
  uniforms.enemySurfEdge.value = clamp01(v.enemySurfEdge);
  uniforms.enemySurfTint.value = clamp01(v.enemySurfTint);
  // Motyw bez poświaty (biały) zostaje przy czystej czerwieni.
  const noir = p.strength > 0 ? 1 : 0;
  uniforms.enemySuitInk.value = noir * clamp01(v.enemySuitInk);
  uniforms.enemySuitColor.value.set(v.enemySuitColor);
  uniforms.enemyPlateDepth.value = noir * clamp01(v.enemyPlateDepth);
}

const clamp01 = (x: number): number => Math.min(Math.max(x, 0), 1);

const declarations = /* glsl */ `
uniform float enemyRimStrength;
uniform float enemyRimPower;
uniform vec3 enemyRimColor;
uniform float enemyRimNear;
uniform float enemyRimFar;
uniform float enemyRimNearGain;
uniform float enemyRimFarGain;
uniform float enemyRimFarPower;
uniform float enemyRimFarFill;
uniform float enemyRimFogNear;
uniform float enemyRimFogFar;
uniform float enemyRimFogStrength;
uniform float enemyRimHeightFog;
uniform float enemyRimFogCompensation;
uniform float enemyFormShade;
uniform float enemySurfShade;
uniform float enemySurfEdge;
uniform float enemySurfTint;
uniform float enemySuitInk;
uniform vec3 enemySuitColor;
uniform float enemyPlateDepth;
uniform vec3 enemyKeyLight;
varying vec3 vEnemySurf;`;

/**
 * Powierzchnia pancerza z atrybutu `_SURF` modeli v3 (`tools/blender/enemy_kit.py`): x = cień
 * szczelin, y = wypukła krawędź (przetarta farba), z = odcień części. Model bez atrybutu dostaje
 * z WebGL stałe zero, czyli brak zmian. Cieniowanie formy (światło z góry w trzech stopniach)
 * działa na wszystkich wrogach; z odległością słabnie, żeby sylwetka zostawała czerwona.
 */
const surface = (suit: boolean): string => /* glsl */ `
  {
    float surfFar = smoothstep(enemyRimNear, enemyRimFar, vViewPosition.z);
    float surfNear = 1.0 - 0.6 * surfFar;
    ${
      suit
        ? 'diffuseColor.rgb = mix(diffuseColor.rgb, enemySuitColor, enemySuitInk * (1.0 - surfFar));'
        : 'diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.42, 0.5), enemyPlateDepth * (1.0 - surfFar));'
    }
    vec3 surfNormal = inverseTransformDirection(normal, viewMatrix);
    // Strona odwrócona od światła kluczowego schodzi w cień razem ze spodem brył.
    float surfTop = mix(surfNormal.y, dot(surfNormal, enemyKeyLight), 0.6) * 0.5 + 0.5;
    float surfBand = 0.5 * smoothstep(0.30, 0.36, surfTop) + 0.5 * smoothstep(0.60, 0.66, surfTop);
    diffuseColor.rgb *= 1.0 - enemyFormShade * surfNear * (1.0 - surfBand);
    float surfHas = step(1e-4, vEnemySurf.z);
    diffuseColor.rgb *= 1.0 + enemySurfTint * surfHas * (vEnemySurf.z * 2.0 - 1.0);
    diffuseColor.rgb *= 1.0 - enemySurfShade * surfNear * smoothstep(0.12, 0.85, vEnemySurf.x);
    float surfEdge = enemySurfEdge * surfNear * smoothstep(0.35, 0.95, vEnemySurf.y) * (1.0 - vEnemySurf.x);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.5 + vec3(0.10, 0.06, 0.05), surfEdge);
  }`;

function emission(rimScale: string): string {
  return /* glsl */ `
  {
    float rimDepth = vViewPosition.z;
    float rimFarT = smoothstep(enemyRimNear, enemyRimFar, rimDepth);
    float rimFacing = max(0.0, 1.0 - abs(dot(normal, normalize(vViewPosition))));
    float rimEdge = pow(rimFacing, max(mix(enemyRimPower, enemyRimFarPower, rimFarT), 1e-4)) * ${rimScale};
    // Ostra karmazynowa krawędź na skraju sylwetki (wzmacnia czytelność na ciemnym tle, 0 przy enemyRimStrength = 0).
    float rimCrisp = pow(rimFacing, 4.5) * 0.45 * ${rimScale};
    float rimFog = 1.0 - (1.0 - smoothstep(enemyRimFogNear, enemyRimFogFar, rimDepth) * enemyRimFogStrength)
      * exp(-enemyRimHeightFog * rimDepth);
    float rimKeep = max(1.0 - rimFog * enemyRimFogCompensation, ${MIN_FOG_KEEP.toFixed(2)});
    totalEmissiveRadiance += enemyRimColor * enemyRimStrength
      * (mix(enemyRimNearGain, enemyRimFarGain, rimFarT) * (rimEdge + rimCrisp) + enemyRimFarFill * rimFarT) / rimKeep;
  }`;
}

/**
 * Wpina poświatę w materiał toon wroga. `rimScale` — stały mnożnik krawędzi materiału
 * (kombinezon słabszy od płyt); jest częścią klucza programu, więc programów jest tyle,
 * ile różnych mnożników (dziś dwa). `suit` (kombinezon) zostaje w `userData.rimSuit`, a `boost`
 * podmienia siłę poświaty tego jednego materiału (elity z cechami).
 */
export function addEnemyRim(
  material: Material,
  rimScale: number,
  suit = false,
  boost?: { value: number },
): void {
  const scale = rimScale.toFixed(2);
  material.userData.rimSuit = suit;
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    if (boost) shader.uniforms.enemyRimStrength = boost;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 _surf;\nvarying vec3 vEnemySurf;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvEnemySurf = _surf;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${declarations}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>${surface(suit)}${emission(scale)}`,
      );
  };
  material.customProgramCacheKey = () => `enemyRim${scale}`;
}
