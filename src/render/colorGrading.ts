/**
 * Filmowy tonemapping (AgX / ACES Filmic), subtelny split-toning Neon Noir oraz
 * wykrywanie gęstych żebrowań (rolety, kraty) do wygaszania `normalEdge` w kompozycji.
 * Funkcje TS są lustrem kodu GLSL w `outline.ts` do testów jednostkowych.
 */

export interface SplitToneParams {
  shadowTint: readonly [number, number, number];
  shadowStrength: number;
  highlightTint: readonly [number, number, number];
  highlightStrength: number;
  balance: number;
}

type Vec3Tuple = [number, number, number];
type Mat3Cols = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

const clamp = (x: number, lo: number, hi: number): number =>
  Math.min(Math.max(x, lo), hi);

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = clamp((x - edge0) / Math.max(edge1 - edge0, 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
};

function mulMat3(m: Mat3Cols, v: readonly [number, number, number]): Vec3Tuple {
  return [
    m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2],
    m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2],
    m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2],
  ];
}

// Macierze zgodne 1:1 z Three.js (`tonemapping_pars_fragment.glsl.js`, Filament AgX Rec.2020).
const SRGB_TO_REC2020: Mat3Cols = [
  [0.6274, 0.0691, 0.0164],
  [0.3293, 0.9195, 0.088],
  [0.0433, 0.0113, 0.8956],
];
const REC2020_TO_SRGB: Mat3Cols = [
  [1.6605, -0.1246, -0.0182],
  [-0.5876, 1.1329, -0.1006],
  [-0.0728, -0.0083, 1.1187],
];
const AGX_INSET: Mat3Cols = [
  [0.856627153315983, 0.137318972929847, 0.11189821299995],
  [0.0951212405381588, 0.761241990602591, 0.0767994186031903],
  [0.0482516061458583, 0.101439036467562, 0.811302368396859],
];
const AGX_OUTSET: Mat3Cols = [
  [1.1271005818144368, -0.1413297634984383, -0.14132976349843826],
  [-0.11060664309660323, 1.157823702216272, -0.11060664309660294],
  [-0.016493938717834573, -0.016493938717834257, 1.2519364065950405],
];
const AGX_MIN_EV = -12.47393;
const AGX_MAX_EV = 4.026069;

function agxContrast(x: number): number {
  const x2 = x * x;
  const x4 = x2 * x2;
  return (
    15.5 * x4 * x2 -
    40.14 * x4 * x +
    31.96 * x4 -
    6.868 * x2 * x +
    0.4298 * x2 +
    0.1191 * x -
    0.00232
  );
}

/** AgX (Filament / Rec.2020): wejście i wyjście w liniowym sRGB. */
export function agxToneMap(
  r: number,
  g: number,
  b: number,
  exposure = 1,
): Vec3Tuple {
  const scaled: Vec3Tuple = [
    Math.max(0, r) * exposure,
    Math.max(0, g) * exposure,
    Math.max(0, b) * exposure,
  ];
  let v = mulMat3(AGX_INSET, mulMat3(SRGB_TO_REC2020, scaled));
  v = [
    agxContrast(
      clamp(
        (Math.log2(Math.max(v[0], 1e-10)) - AGX_MIN_EV) /
          (AGX_MAX_EV - AGX_MIN_EV),
        0,
        1,
      ),
    ),
    agxContrast(
      clamp(
        (Math.log2(Math.max(v[1], 1e-10)) - AGX_MIN_EV) /
          (AGX_MAX_EV - AGX_MIN_EV),
        0,
        1,
      ),
    ),
    agxContrast(
      clamp(
        (Math.log2(Math.max(v[2], 1e-10)) - AGX_MIN_EV) /
          (AGX_MAX_EV - AGX_MIN_EV),
        0,
        1,
      ),
    ),
  ];
  v = mulMat3(AGX_OUTSET, v);
  const lin: Vec3Tuple = [
    Math.pow(Math.max(0, v[0]), 2.2),
    Math.pow(Math.max(0, v[1]), 2.2),
    Math.pow(Math.max(0, v[2]), 2.2),
  ];
  const out = mulMat3(REC2020_TO_SRGB, lin);
  return [clamp(out[0], 0, 1), clamp(out[1], 0, 1), clamp(out[2], 0, 1)];
}

const ACES_IN: Mat3Cols = [
  [0.59719, 0.076, 0.0284],
  [0.35458, 0.90834, 0.13383],
  [0.04823, 0.01566, 0.83777],
];
const ACES_OUT: Mat3Cols = [
  [1.60475, -0.10208, -0.00327],
  [-0.53108, 1.10813, -0.07276],
  [-0.07367, -0.00605, 1.07602],
];

function rrtOdtFit(x: number): number {
  const a = x * (x + 0.0245786) - 0.000090537;
  const b = x * (0.983729 * x + 0.432951) + 0.238081;
  return a / b;
}

/** ACES Filmic (skalibrowane jak w Three.js `ACESFilmicToneMapping`): liniowe sRGB. */
export function acesToneMap(
  r: number,
  g: number,
  b: number,
  exposure = 1,
): Vec3Tuple {
  const scale = exposure / 0.6;
  const c = mulMat3(ACES_IN, [
    Math.max(0, r) * scale,
    Math.max(0, g) * scale,
    Math.max(0, b) * scale,
  ]);
  const fitted: Vec3Tuple = [rrtOdtFit(c[0]), rrtOdtFit(c[1]), rrtOdtFit(c[2])];
  const out = mulMat3(ACES_OUT, fitted);
  return [clamp(out[0], 0, 1), clamp(out[1], 0, 1), clamp(out[2], 0, 1)];
}

/** Siła tonemappingu dla piksela: jasne, nasycone kolory (wrogowie, gracz, neony) w większości go omijają. */
export function toneMapAmount(
  r: number,
  g: number,
  b: number,
  strength: number,
  saturatedKeep: number,
): number {
  const hi = Math.max(r, g, b);
  const lo = Math.max(Math.min(r, g, b), 0);
  const sat = hi > 1e-4 ? (hi - lo) / hi : 0;
  return (
    strength *
    (1 - saturatedKeep * smoothstep(0.55, 0.9, sat) * smoothstep(0.05, 0.3, hi))
  );
}

/** Subtelny split-toning Neon Noir: chłodne cienie, ciepłe światła, z ochroną czystych kolorów walki. */
export function applySplitTone(
  r: number,
  g: number,
  b: number,
  p: SplitToneParams,
): Vec3Tuple {
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const hi = Math.max(r, g, b);
  const lo = Math.min(r, g, b);
  const sat = hi > 1e-4 ? (hi - lo) / hi : 0;
  const keep = 1 - 0.65 * smoothstep(0.65, 0.92, sat);
  const bal = clamp(p.balance, 0.05, 0.85);
  const sw = (1 - smoothstep(0, bal, luma)) * p.shadowStrength * keep;
  const hw = smoothstep(bal, 1, luma) * p.highlightStrength * keep;
  const sMax = Math.max(p.shadowTint[0], p.shadowTint[1], p.shadowTint[2], 0.1);
  const hMax = Math.max(
    p.highlightTint[0],
    p.highlightTint[1],
    p.highlightTint[2],
    0.1,
  );
  const col: Vec3Tuple = [r, g, b];
  for (let i = 0; i < 3; i++) {
    const sNorm = 1 + (p.shadowTint[i]! / sMax - 1) * 0.75;
    const hNorm = 1 + (p.highlightTint[i]! / hMax - 1) * 0.85;
    const shaded = col[i]! * sNorm + p.shadowTint[i]! * (0.04 * luma + 0.003);
    col[i] = col[i]! + (shaded - col[i]!) * sw;
    col[i] = col[i]! + (col[i]! * hNorm - col[i]!) * hw;
    col[i] = Math.max(0, col[i]!);
  }
  return col;
}

const dist3 = (
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/**
 * Mnożnik osłabienia `normalEdge` (0..1, gdzie 1 = pełna linia, 1-strength = stłumione żebrowanie).
 * Wykrywa naprzemienne zmiany normalnych co 1–2 px (rolety, kraty, żaluzje) bez tłumienia
 * czystych narożników brył ani gładkich łuków. Lustro kodu GLSL w `edgeFragmentShader`.
 */
export function normalRibKeep(
  nC: readonly [number, number, number],
  nL2: readonly [number, number, number],
  nL: readonly [number, number, number],
  nR: readonly [number, number, number],
  nR2: readonly [number, number, number],
  nT2: readonly [number, number, number],
  nT: readonly [number, number, number],
  nB: readonly [number, number, number],
  nB2: readonly [number, number, number],
  threshold: number,
  strength: number,
): number {
  if (strength <= 0) return 1;
  const dL1 = dist3(nC, nL);
  const dR1 = dist3(nC, nR);
  const dL2 = dist3(nL, nL2);
  const dR2 = dist3(nR, nR2);
  const ribX = Math.max(
    Math.min(dL1, dR1),
    Math.min(dL1, dR2),
    Math.min(dR1, dL2),
  );
  const dT1 = dist3(nC, nT);
  const dB1 = dist3(nC, nB);
  const dT2 = dist3(nT, nT2);
  const dB2 = dist3(nB, nB2);
  const ribY = Math.max(
    Math.min(dT1, dB1),
    Math.min(dT1, dB2),
    Math.min(dB1, dT2),
  );
  const rib = Math.max(ribX, ribY);
  const t = smoothstep(threshold, threshold + 0.45, rib);
  return 1 - clamp(strength, 0, 1) * t;
}

/**
 * Wykrywa zarezerwowaną czerwień wrogów w liniowym RGB (ADR 0006). Odrzuca neony bursztynowe
 * i ciepłe powierzchnie w bursztynowym świetle (tam `g >> b`, podczas gdy czerwień wroga ma `b >= g`
 * lub zbliżone `g` i `b` przy bardzo wysokim stosunku `r / max(g, b)`). Lustro `enemyRedMask` w `outline.ts`.
 */
export function enemyRedMask(r: number, g: number, b: number): number {
  const hiGB = Math.max(g, b);
  const redness = 1 - hiGB / Math.max(r, 1e-4);
  const notAmber = smoothstep(0.18, 0.55, b / Math.max(g, 1e-4));
  return smoothstep(0.03, 0.1, r) * smoothstep(0.86, 0.94, redness) * notAmber;
}

/** Wspólny GLSL dla filmowego tonemappingu AgX/ACES i split-toningu w `outline.ts`. */
export const colorGradingGlsl = /* glsl */ `
  uniform float tonemapMode;
  uniform float tonemapStrength;
  uniform float tonemapExposure;
  uniform float gradingSaturation;
  uniform float saturatedKeep;
  uniform vec3 splitShadowColor;
  uniform float splitShadowStrength;
  uniform vec3 splitHighlightColor;
  uniform float splitHighlightStrength;
  uniform float splitBalance;

  vec3 nrAgxContrast(vec3 x) {
    vec3 x2 = x * x;
    vec3 x4 = x2 * x2;
    return + 15.5 * x4 * x2
      - 40.14 * x4 * x
      + 31.96 * x4
      - 6.868 * x2 * x
      + 0.4298 * x2
      + 0.1191 * x
      - 0.00232;
  }

  vec3 nrAgxToneMap(vec3 col, float exposure) {
    const mat3 toRec2020 = mat3(
      vec3( 0.6274, 0.0691, 0.0164 ),
      vec3( 0.3293, 0.9195, 0.0880 ),
      vec3( 0.0433, 0.0113, 0.8956 )
    );
    const mat3 toSrgb = mat3(
      vec3(  1.6605, -0.1246, -0.0182 ),
      vec3( -0.5876,  1.1329, -0.1006 ),
      vec3( -0.0728, -0.0083,  1.1187 )
    );
    const mat3 inset = mat3(
      vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
      vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
      vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
    );
    const mat3 outset = mat3(
      vec3(  1.1271005818144368, -0.1413297634984383, -0.14132976349843826 ),
      vec3( -0.11060664309660323, 1.157823702216272,  -0.11060664309660294 ),
      vec3( -0.016493938717834573, -0.016493938717834257, 1.2519364065950405 )
    );
    vec3 v = inset * (toRec2020 * (max(col, vec3(0.0)) * exposure));
    v = clamp((log2(max(v, vec3(1e-10))) + 12.47393) / (4.026069 + 12.47393), 0.0, 1.0);
    v = outset * nrAgxContrast(v);
    v = toSrgb * pow(max(v, vec3(0.0)), vec3(2.2));
    return clamp(v, 0.0, 1.0);
  }

  vec3 nrAcesToneMap(vec3 col, float exposure) {
    const mat3 acesIn = mat3(
      vec3( 0.59719, 0.07600, 0.02840 ),
      vec3( 0.35458, 0.90834, 0.13383 ),
      vec3( 0.04823, 0.01566, 0.83777 )
    );
    const mat3 acesOut = mat3(
      vec3(  1.60475, -0.10208, -0.00327 ),
      vec3( -0.53108,  1.10813, -0.07276 ),
      vec3( -0.07367, -0.00605,  1.07602 )
    );
    vec3 v = acesIn * (max(col, vec3(0.0)) * (exposure / 0.6));
    v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
    return clamp(acesOut * v, 0.0, 1.0);
  }

  vec3 nrColorGrade(vec3 rgb) {
    if (tonemapMode > 0.5 && tonemapStrength > 0.0) {
      vec3 mapped = tonemapMode < 1.5
        ? nrAgxToneMap(rgb, tonemapExposure)
        : nrAcesToneMap(rgb, tonemapExposure);
      float toneHi = max(rgb.r, max(rgb.g, rgb.b));
      float toneLo = max(min(rgb.r, min(rgb.g, rgb.b)), 0.0);
      float toneSat = toneHi > 1e-4 ? (toneHi - toneLo) / toneHi : 0.0;
      float kept = saturatedKeep * smoothstep(0.55, 0.9, toneSat) * smoothstep(0.05, 0.3, toneHi);
      rgb = mix(rgb, mapped, tonemapStrength * (1.0 - kept));
      if (abs(gradingSaturation - 1.0) > 1e-4) {
        float l = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
        rgb = max(mix(vec3(l), rgb, gradingSaturation), vec3(0.0));
      }
    }
    if (splitShadowStrength > 0.0 || splitHighlightStrength > 0.0) {
      float luma = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
      float hi = max(rgb.r, max(rgb.g, rgb.b));
      float lo = min(rgb.r, min(rgb.g, rgb.b));
      float sat = hi > 1e-4 ? (hi - lo) / hi : 0.0;
      float keep = 1.0 - 0.65 * smoothstep(0.65, 0.92, sat);
      float bal = clamp(splitBalance, 0.05, 0.85);
      float sw = (1.0 - smoothstep(0.0, bal, luma)) * splitShadowStrength * keep;
      float hw = smoothstep(bal, 1.0, luma) * splitHighlightStrength * keep;
      float sMax = max(splitShadowColor.r, max(splitShadowColor.g, max(splitShadowColor.b, 0.1)));
      float hMax = max(splitHighlightColor.r, max(splitHighlightColor.g, max(splitHighlightColor.b, 0.1)));
      vec3 sNorm = mix(vec3(1.0), splitShadowColor / sMax, 0.75);
      vec3 hNorm = mix(vec3(1.0), splitHighlightColor / hMax, 0.85);
      rgb = mix(rgb, rgb * sNorm + splitShadowColor * (0.04 * luma + 0.003), sw);
      rgb = mix(rgb, rgb * hNorm, hw);
      rgb = max(rgb, vec3(0.0));
    }
    return rgb;
  }
`;
