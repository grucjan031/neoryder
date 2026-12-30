import { box, panel } from './_run13Kit.mjs';

function bench(k, x, z, side, length = 3.5) {
  box(k, x, 0.5, z, 1.02, 0.16, length, 'res_dark_walnut');
  box(k, x, 0.59, z, 0.96, 0.03, length - 0.08, 'hivis');
  box(k, x - side * 0.4, 0.84, z, 0.14, 0.62, length - 0.14, 'off_wood_slat_wall');
  for (const dz of [-length * 0.36, length * 0.36])
    box(k, x, 0.24, z + dz, 0.72, 0.48, 0.22, 'res_nero_marble');
  box(k, x + side * 0.5, 0.46, z, 0.035, 0.045, length - 0.18, 'neon_amber');
  box(k, x - side * 0.375, 0.24, z, 0.03, 0.035, length - 0.3, 'light_panel');
}

function receptionCounter(k, x, z, width, depth, row) {
  // Jasny, ciepło wykończony kontuar z orzechowymi lamelami, marmurowym blatem i pasem ciepłej bieli.
  box(k, x, 0.54, z, width, 1.08, depth, 'off_wood_slat_wall');
  box(k, x, 1.13, z, width + 0.18, 0.1, depth + 0.18, 'res_nero_marble');
  box(k, x, 1.19, z, width + 0.2, 0.025, depth + 0.2, 'hivis');
  const front = z + depth / 2;
  // Podświetlany front w ciepłej bieli i bursztynowe listwy (koniec z pustymi czarnymi bryłami)
  box(k, x, 0.56, front + 0.02, width - 0.36, 0.72, 0.04, 'light_panel');
  panel(k, row, x, 0.56, front + 0.161, 1.5, 0.5);
  box(k, x, 1.03, front + 0.06, width + 0.08, 0.045, 0.04, 'neon_amber');
  box(k, x, 0.12, front + 0.05, width - 0.12, 0.05, 0.04, 'neon_amber');
  // Bok kontuaru widoczny od osi wejścia również otrzymuje ciepłą oprawę
  const innerSide = x - Math.sign(x) * (width / 2);
  box(k, innerSide, 0.56, z, 0.05, 0.68, depth - 0.24, 'light_panel');
  box(k, innerSide - Math.sign(x) * 0.03, 1.03, z, 0.03, 0.045, depth + 0.06, 'neon_amber');
  // Ekran kasjera osłania stanowisko posiłków za kontuarem.
  box(k, x, 1.68, z + 0.36, 2.44, 0.96, 0.14, 'machine');
  box(k, x, 1.76, z + 0.44, 1.45, 0.56, 0.025, 'light_panel');
  // Terminale kasowe na blacie
  for (const dx of [-width * 0.28, width * 0.28]) {
    box(k, x + dx, 1.32, z - 0.08, 0.52, 0.3, 0.1, 'machine');
    box(k, x + dx, 1.34, z - 0.018, 0.44, 0.22, 0.025, 'light_panel');
  }
}

function jellyfishColumn(k, x, z) {
  // Przeszklona kolumna-akwarium od posadzki po żebra stropu z ciepłą marmurowo-mosiężną bazą i głowicą.
  const ceiling = { ceiling: true, walkable: false };
  box(k, x, 0.44, z, 2.76, 0.88, 2.76, 'res_nero_marble');
  box(k, x, 0.9, z, 2.84, 0.06, 2.84, 'hivis');
  box(k, x, 0.78, z, 2.82, 0.05, 2.82, 'neon_amber');
  box(k, x, 0.12, z, 2.82, 0.05, 2.82, 'light_panel');

  // Cztery szyby kolumny zamykające żywy zbiornik meduz
  for (const s of [-1, 1]) {
    box(k, x + s * 1.14, 4.42, z, 0.08, 6.96, 2.2, 'glass_clear');
    box(k, x, 4.42, z + s * 1.14, 2.2, 6.96, 0.08, 'glass_clear');
    for (const t of [-1, 1]) {
      box(k, x + s * 1.16, 4.42, z + t * 1.16, 0.14, 7.0, 0.14, 'metal');
      box(k, x + s * 1.21, 4.42, z + t * 1.21, 0.04, 6.9, 0.04, 'hivis');
    }
  }
  box(k, x, 8.36, z, 2.76, 0.88, 2.76, 'res_nero_marble', ceiling);
  box(k, x, 7.94, z, 2.84, 0.06, 2.84, 'neon_amber', ceiling);
  box(k, x, 8.06, z, 2.8, 0.07, 2.8, 'light_panel', ceiling);

  // Wąski pas instalacji zasłania posiłki od strony wejścia, szyba nad nim zostaje wolna.
  box(k, x, 1.4, z - 1.22, 2.18, 0.92, 0.08, 'res_nero_marble');
  box(k, x, 1.89, z - 1.22, 2.18, 0.06, 0.08, 'hivis');
  for (const dx of [-0.76, 0, 0.76])
    box(k, x + dx, 1.45, z - 1.27, 0.58, 0.05, 0.02, 'light_panel');

  // Niski pulpit telemetrii przed kolumną
  box(k, x, 0.52, z + 1.66, 1.35, 1.04, 0.48, 'res_nero_marble');
  box(k, x, 1.06, z + 1.66, 1.44, 0.06, 0.54, 'hivis');
  box(k, x, 1.11, z + 1.66, 0.86, 0.05, 0.28, 'neon_amber');
}

export function furnish(k) {
  // Jasne, odsunięte na boki kontuary kasy i sklepu otwierają widok na środek holu.
  receptionCounter(k, -7.8, 29.2, 4.6, 1.3, 6);
  receptionCounter(k, 7.8, 29.2, 4.6, 1.3, 7);

  // Smukłe bramki wejściowe z ciepłymi listwami, poza dolnymi rogami kadru startowego
  for (const x of [-4.3, 4.3]) {
    box(k, x, 0.52, 30.2, 0.42, 1.04, 1.48, 'res_nero_marble');
    box(k, x, 1.06, 30.2, 0.46, 0.05, 1.54, 'light_panel');
    box(k, x, 0.96, 30.2, 0.48, 0.04, 1.54, 'neon_amber');
  }

  // Dwie wysokie przeszklone kolumny z meduzami flankujące wejście do tunelu
  jellyfishColumn(k, -6.2, 19.2);
  jellyfishColumn(k, 6.2, 19.2);

  // Ławki widokowe pośrodku holu (wokół strefy kaustyk pod wielorybem) oraz wzdłuż panoram i tunelu
  bench(k, -4.4, 24.4, 1, 3.2);
  bench(k, 4.4, 24.4, -1, 3.2);
  for (const side of [-1, 1]) {
    for (const z of [18.5, 25, 31.8]) bench(k, side * 13.2, z, side);
    for (const z of [-32, -16, 0, 8]) bench(k, side * 2.85, z, side);
  }

  // Niskie szafy filtrów z podświetleniem rozbijają długą oś strzału tunelu, zostawiając szerokie obejścia.
  for (const [x, z] of [
    [-1.35, 4],
    [1.6, -10],
    [-1.6, -24],
  ]) {
    box(k, x, 0.64, z, 1.76, 1.28, 1.56, 'res_nero_marble');
    box(k, x, 1.315, z, 1.86, 0.07, 1.66, 'hivis');
    box(k, x, 1.75, z, 1.66, 0.8, 1.2, 'machine');
    box(k, x, 0.76, z + 0.8, 1.42, 0.34, 0.035, 'machine');
    box(k, x, 1.12, z + 0.8, 1.36, 0.05, 0.03, 'neon_amber');
    box(k, x, 0.76, z - 0.8, 1.36, 0.05, 0.03, 'light_panel');
  }

  // Witryna sklepu z pamiątkami pod tablicą darczyńcy (obniżona do 2,35 m, by nie zasłaniała tablicy).
  for (const x of [6.4, 8.9, 11.4]) {
    box(k, x, 1.16, 35.42, 2.1, 2.32, 0.2, 'res_dark_walnut');
    box(k, x, 2.34, 35.38, 2.18, 0.06, 0.58, 'hivis');
    box(k, x, 2.26, 35.16, 1.96, 0.04, 0.06, 'light_panel');
    for (const y of [0.62, 1.28, 1.92]) {
      box(k, x, y, 35.1, 2.02, 0.07, 0.72, 'off_wood_slat_wall');
      for (let i = -1; i <= 1; i++) {
        // Pluszowe ryby: tułów, ogon, płetwa i jasne oko.
        const at = x + i * 0.54,
          tone = ['hivis', 'fabric', 'lacquer'][(i + 4 + Math.round(y * 2)) % 3];
        box(k, at, y + 0.15, 34.88, 0.24, 0.15, 0.16, tone);
        box(k, at + 0.17, y + 0.17, 34.88, 0.1, 0.27, 0.04, tone);
        box(k, at - 0.02, y + 0.255, 34.88, 0.12, 0.07, 0.05, tone);
        box(k, at - 0.08, y + 0.18, 34.792, 0.05, 0.05, 0.02, 'light_panel');
      }
    }
  }

  // Ślady zwiedzających: porzucone bilety, plecak i dziecięcy podest przy szybie.
  box(k, -13.25, 0.785, 31.3, 0.4, 0.36, 0.25, 'res_plush_carpet');
  box(k, 15.15, 0.09, 22, 1.2, 0.18, 1.36, 'res_dark_walnut');
  box(k, 15.4, 0.27, 22, 0.7, 0.18, 1.36, 'res_dark_walnut');
  for (const [x, y] of [[14.59, 0.18], [15.09, 0.36]])
    box(k, x, y, 22, 0.06, 0.012, 1.3, 'hivis');
  for (const [x, z] of [
    [-3.2, 28.5],
    [5.4, 26.2],
    [1.5, -4],
    [-2, -20],
  ])
    box(k, x, 0.006, z, 0.11, 0.008, 0.2, 'plaster');
}
