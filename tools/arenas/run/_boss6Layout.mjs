// Układ jaskini boss6: nacieki, głazy i sprzęt Twina. Wspólny dla modeli (_boss6Models.mjs) i pokoju (boss6.mjs).
// Rzut: +z = południe (tunel wejściowy), −z = północ (baza Twina).

/** Kolumny od dna do sklepienia: [x, z, promień stopy, promień przewężenia]. Zatrzymują szarżę i zasłaniają linię wzroku. */
export const COLUMNS = [
  [-9.2, -1.6, 2.0, 0.95],
  [9.8, 4.6, 1.9, 0.85],
  [-12.6, 11.2, 2.3, 1.15],
  [14.2, -9.4, 2.1, 1.0],
];

/** Stalagmity w polu walki (osłony, kolizja): [x, z, wysokość, promień stopy, pochylenie x, pochylenie z]. */
export const STALAGMITES = [
  [-5.6, 8.6, 2.6, 0.95, 0.12, -0.05],
  [-4.4, 9.6, 1.5, 0.6, 0, 0],
  [6.4, 9.8, 3.1, 1.05, -0.1, 0.08],
  [-13.4, -8.4, 3.4, 1.15, 0.1, 0.05],
  [-12.2, -9.6, 1.8, 0.7, 0, 0],
  [3.6, -11.8, 2.2, 0.85, 0, 0.1],
  [17.2, 1.6, 2.8, 1.0, -0.15, 0],
  [-17.4, 0.6, 2.4, 0.95, 0.12, 0],
  [1.2, 5.2, 1.3, 0.55, 0, 0],
];

/** Niskie głazy (osłona po pas): [x, z, półosie sx, sy, sz, obrót]. */
export const BOULDERS = [
  [8.6, -2.6, 1.3, 0.75, 0.9, 0.6],
  [-2.8, -9.8, 1.1, 0.65, 0.8, 1.9],
  [12.4, 12.8, 1.2, 0.7, 0.9, 0.3],
  [-10.6, 4.6, 1.0, 0.6, 0.75, 2.4],
  [-1.8, 15.6, 0.9, 0.55, 0.7, 0.8],
];

/** Szczelina w sklepieniu z chłodnym światłem (nad kałużą POOLS[0]). */
export const CRACK = { x: 6.6, z: -7.4, length: 6.5, width: 0.6, yaw: 0.4 };

/**
 * Girlandy żarówek (kabel z oprawkami) rozpięte między kolumnami i ścianą: [kotwa A, kotwa B, zwis (m), liczba żarówek].
 * Kotwa: `{ column: i, y }` (wnętrze trzonu kolumny COLUMNS[i]) albo `{ wall: kąt th (rad), y }`.
 */
export const STRINGS = [
  [{ column: 0, y: 4.7 }, { column: 1, y: 4.9 }, 1.3, 11],
  [{ column: 0, y: 4.5 }, { wall: -0.12, y: 5.0 }, 1.0, 9],
  [{ column: 1, y: 4.6 }, { wall: 1.45, y: 4.8 }, 0.8, 6],
  [{ column: 2, y: 4.4 }, { column: 0, y: 4.4 }, 1.0, 8],
];

/** Taśmy LED przybite do skały (świecąca linia po obrysie ściany): [kąt od, kąt do (rad), wysokość, materiał]. */
export const LED_STRIPS = [
  [-0.62, 0.55, 2.9, 'neon_amber'],
  [4.25, 5.05, 2.6, 'neon_white'],
  [1.1, 1.95, 2.7, 'neon_amber'],
];
