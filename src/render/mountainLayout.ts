import { tuning } from '../core/tuning';

/** Dane świata panoramy górskiej (boss5): czyste funkcje, bez Three.js i symulacji. */

const OCTANT = Math.PI / 4;

/** Promień krawędzi ośmiokątnej podłogi (boki prostopadłe do osi i przekątnych) w kierunku `angle`. */
export function rimRadius(angle: number, apothemM: number): number {
  const local =
    ((((angle + OCTANT / 2) % OCTANT) + OCTANT) % OCTANT) - OCTANT / 2;
  return apothemM / Math.cos(local);
}

function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function valueNoise(x: number, z: number): number {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const fx = x - ix,
    fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx),
    uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz),
    b = hash2(ix + 1, iz),
    c = hash2(ix, iz + 1),
    d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
/** Szum fbm w zakresie ok. −1..1. */
export function mountainNoise(x: number, z: number, octaves = 4): number {
  let sum = 0,
    amp = 0.5,
    freq = 1,
    norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += (valueNoise(x * freq, z * freq) * 2 - 1) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export function ridgeYaws(): number[] {
  return tuning.mountain.ridgeYawsDeg
    .split(',')
    .map((v) => (Number(v) * Math.PI) / 180)
    .filter((v) => Number.isFinite(v));
}

/** Odległość w normie ośmiokąta (apotema ośmiokąta przechodzącego przez punkt). */
export function octagonDistance(x: number, z: number): number {
  const r = Math.hypot(x, z);
  return r / rimRadius(Math.atan2(x, -z), 1);
}

/**
 * Poszarpany skraj szczytu za ścianą areny: garby, skalne zęby i wyrwy, żeby krawędź nie była prostą linią na tle chmur.
 * Rośnie od ściany do krawędzi siatki murawy i gaśnie na zboczu (`outsideM` = odległość za krawędzią).
 */
export function rimRelief(x: number, z: number, outsideM = 0): number {
  const t = tuning.mountain;
  const q = octagonDistance(x, z);
  const f = Math.min(
    1,
    Math.max(0, (q - t.wallApothemM) / (t.rimApothemM - t.wallApothemM)),
  );
  const hump = mountainNoise(x / 6.5 + 3, z / 6.5 - 8, 2);
  const tooth = 1 - Math.abs(mountainNoise(x / 2.1 - 4, z / 2.1 + 6, 2)) * 2.4;
  return (
    t.rimCragM *
    (0.75 * hump + 0.45 * tooth) *
    f *
    f *
    (3 - 2 * f) *
    Math.exp(-outsideM / t.rimCragFadeM)
  );
}

/**
 * Kopuła szczytu bez mikrorzeźby: płasko do `domeStartM`, potem łagodnie do `domeWallDropM` przy ścianie areny
 * i stromiej do `domeRimDropM` na krawędzi siatki (za ścianą). Kolizja zostaje płaska.
 */
export function domeHeight(x: number, z: number): number {
  const t = tuning.mountain;
  const q = octagonDistance(x, z);
  if (q <= t.domeStartM) return 0;
  const toWall = Math.min(
    1,
    (q - t.domeStartM) / (t.wallApothemM - t.domeStartM),
  );
  const inner = -t.domeWallDropM * toWall * toWall * (3 - 2 * toWall);
  if (q <= t.wallApothemM) return inner;
  const f = Math.min(
    1,
    (q - t.wallApothemM) / (t.rimApothemM - t.wallApothemM),
  );
  return (
    inner -
    (t.domeRimDropM - t.domeWallDropM) * Math.pow(f, 1.5) +
    rimRelief(x, z)
  );
}

/** Wysokość murawy szczytu (siatka wizualna): kopuła + kępy i zagłębienia, wygaszane ku krawędzi. */
export function groundHeight(x: number, z: number): number {
  const t = tuning.mountain;
  const q = octagonDistance(x, z);
  const fade =
    1 -
    Math.min(
      1,
      Math.max(0, (q - t.wallApothemM) / (t.rimApothemM - t.wallApothemM)),
    );
  const micro =
    mountainNoise(x / 3.4, z / 3.4, 3) * 0.75 +
    mountainNoise(x / 1.1 + 7, z / 1.1 - 3, 2) * 0.25;
  return domeHeight(x, z) + t.microReliefM * micro * fade;
}

/**
 * Wysokość zbocza względem podłogi (od krawędzi kopuły w dół).
 * Kąt mierzony jak azymut: 0 = −Z (północ), π/2 = +X.
 */
export function summitHeight(
  x: number,
  z: number,
  center = { x: 0, z: 0 },
): number {
  const t = tuning.mountain;
  const dx = x - center.x,
    dz = z - center.z;
  const r = Math.hypot(dx, dz);
  const angle = Math.atan2(dx, -dz);
  const d = Math.max(0, r - rimRadius(angle, t.rimApothemM));
  if (d === 0) return domeHeight(dx, dz);
  let ridge = 0;
  for (const yaw of ridgeYaws()) {
    let diff = Math.abs(angle - yaw) % (Math.PI * 2);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    ridge = Math.max(ridge, Math.exp(-((diff / t.ridgeWidthRad) ** 2)));
  }
  const grade = t.slopeGrade + (t.ridgeGrade - t.slopeGrade) * ridge;
  // Hiperbola: pozioma na krawędzi, potem stały spadek (zaokrąglone ramię szczytu).
  const s = t.shoulderM;
  const shoulder =
    -t.domeRimDropM -
    t.shoulderDropM * (1 - Math.exp(-d / s)) -
    grade * (Math.hypot(d, s) - s);
  const rough =
    t.slopeNoiseM *
    mountainNoise(x / 60, z / 60) *
    Math.min(1, d / 30) *
    (1 + d / 400);
  return Math.max(
    t.cloudSeaY - 140,
    shoulder + rough + rimRelief(dx, dz, d),
  );
}
