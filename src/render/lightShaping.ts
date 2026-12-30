import { ShaderChunk, ShaderLib } from 'three';
import { tuning } from '../core/tuning';

/**
 * Kształt światła na powierzchniach (wszystkie oświetlane materiały Three.js naraz):
 * - tłumienie świateł punktowych i stożkowych liczone od `minDistanceM`, więc lampa tuż pod
 *   sufitem daje miękką plamę zamiast 1/d² → białego środka,
 * - połysk (odbicie lampy w posadzce, ścianie) zbliża się do `specularLimit` bez płaskiego środka,
 * - miękkie kolano jasności: powyżej `kneeStart` jasność zbliża się do `kneeLimit`,
 *   a proporcje kanałów (barwa lampy) zostają.
 * Jasność to średnia luminancji i najsilniejszego kanału: biel gaśnie mocniej niż barwny neon,
 * więc plama kolorowej lampy zostaje nasycona.
 * Emisja (`totalEmissiveRadiance`, materiały Basic) jest poza tym wzorem.
 */
interface SurfaceLightParameters {
  minDistanceM: number;
  kneeStart: number;
  kneeLimit: number;
  specularLimit: number;
}

/** Spadek światła jak w Three.js, z najmniejszą odległością `minDistance` (lustro GLSL). */
export function softenedFalloff(
  distance: number,
  decay: number,
  minDistance: number,
): number {
  return 1 / Math.max(Math.pow(Math.hypot(distance, minDistance), decay), 0.01);
}

/** Miękkie kolano: do `start` bez zmian, dalej asymptota `limit`; `limit <= 0` wyłącza. */
export function softKnee(value: number, start: number, limit: number): number {
  if (limit <= 0 || value <= start) return value;
  const room = Math.max(limit - start, 1e-3);
  return start + room * (1 - Math.exp(-(value - start) / room));
}

/** Granica połysku: x·l/(l+x), więc odbicie zachowuje szczyt zamiast płaskiej plamy. */
export function specularCap(value: number, limit: number): number {
  return limit > 0 ? (value * limit) / (limit + value) : value;
}

/** Jasność powierzchni (liniowo) do progów kolana; biel = 1, czysty bursztyn i błękit mniej. */
export function surfaceBrightness(r: number, g: number, b: number): number {
  return 0.5 * (Math.max(r, g, b) + 0.299 * r + 0.587 * g + 0.114 * b);
}

// Wspólna tablica: `cloneUniforms` kopiuje tablice typowane przez referencję, więc każdy materiał
// widzi bieżące wartości bez własnej synchronizacji. Zera = wzory Three.js bez zmian.
const shared = new Float32Array(4);

const declaration = /* glsl */ `
// x: najmniejsza odległość tłumienia (m), y: początek kolana, z: granica jasności, w: granica połysku.
uniform vec4 surfaceLight;
float surfaceBrightness( vec3 light ) {
  return 0.5 * ( max( light.r, max( light.g, light.b ) ) + dot( light, vec3( 0.299, 0.587, 0.114 ) ) );
}
`;
const falloff =
  'float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );';
const softened =
  'float distanceFalloff = 1.0 / max( pow( length( vec2( lightDistance, surfaceLight.x ) ), decayExponent ), 0.01 );';
const shaping = /* glsl */ `
if ( surfaceLight.w > 0.0 )
  reflectedLight.directSpecular *= surfaceLight.w / ( surfaceLight.w + surfaceBrightness( reflectedLight.directSpecular ) );
if ( surfaceLight.z > 0.0 ) {
  float surfaceLit = surfaceBrightness( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse
    + reflectedLight.directSpecular + reflectedLight.indirectSpecular );
  if ( surfaceLit > surfaceLight.y ) {
    float surfaceRoom = max( surfaceLight.z - surfaceLight.y, 1e-3 );
    float surfaceScale = ( surfaceLight.y + surfaceRoom * ( 1.0 - exp( ( surfaceLight.y - surfaceLit ) / surfaceRoom ) ) ) / surfaceLit;
    reflectedLight.directDiffuse *= surfaceScale;
    reflectedLight.indirectDiffuse *= surfaceScale;
    reflectedLight.directSpecular *= surfaceScale;
    reflectedLight.indirectSpecular *= surfaceScale;
  }
}
`;

const pointInfo =
  /vec3 lVector = pointLight\.position - geometryPosition;(?=\s+light\.direction)/;
const pointCut = /* glsl */ `
    if ( pointLight.distance > 0.0 && dot( lVector, lVector ) >= pointLight.distance * pointLight.distance ) {
      light.direction = vec3( 0.0, 1.0, 0.0 );
      light.color = vec3( 0.0 );
      light.visible = false;
      return;
    }`;
const direct =
  /RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);/g;

const chunks = ShaderChunk as Record<string, string>;

/** Wpina wzór w chunki Three.js; musi zajść przed kompilacją pierwszego programu. */
export function installLightShaping(): void {
  if (chunks.lights_pars_begin!.includes('surfaceLight')) return;
  if (!chunks.lights_pars_begin!.includes(falloff))
    throw new Error('Three.js zmienił tłumienie świateł: popraw lightShaping.');
  if (
    !pointInfo.test(chunks.lights_pars_begin!) ||
    !chunks.lights_fragment_begin!.match(direct)
  )
    throw new Error('Three.js zmienił pętlę świateł: popraw lightShaping.');
  chunks.lights_pars_begin =
    declaration +
    chunks
      .lights_pars_begin!.replace(falloff, softened)
      .replace(pointInfo, (line) => line + pointCut);
  // Lampa poza zasięgiem albo zgaszona dodaje dokładnie zero, a Three.js i tak liczy dla niej połysk.
  chunks.lights_fragment_begin = chunks.lights_fragment_begin!.replace(
    direct,
    (call) => `if ( directLight.visible ) { ${call} }`,
  );
  chunks.lights_fragment_end += shaping;
  const { lambert, phong, toon, standard, physical } = ShaderLib;
  for (const shader of [lambert, phong, toon, standard, physical])
    shader!.uniforms.surfaceLight = { value: shared };
}

/** Uniformy z `tuning.surfaceLight`. Motywy bez powierzchni miasta (`white`) i z `surfaceShaping` 0 zostają bez zmian. */
export function syncLightShaping(
  p: SurfaceLightParameters = tuning.surfaceLight,
): void {
  const { citySurfaceDetail, surfaceShaping } = tuning.render;
  const on = citySurfaceDetail > 0 && surfaceShaping > 0 ? 1 : 0;
  shared[0] = Math.max(p.minDistanceM, 0) * on;
  shared[1] = Math.max(p.kneeStart, 0) * on;
  shared[2] = Math.max(p.kneeLimit, 0) * on;
  shared[3] = Math.max(p.specularLimit, 0) * on;
}

export const lightShapingValues: Readonly<Float32Array> = shared;

installLightShaping();
