import {
  R,
  Q,
  PI,
  box,
  deck,
  ceilingSlab,
  segmentedWall,
  spans,
  deco,
  vec,
} from './_run3Kit.mjs';

export const hall = R(-16, 18, 20, 40);
export const gallery = R(-4, 4, -40, 20);
export const classes = [
  ['Wdzięczność korporacyjna', 'amber'],
  ['Pamięć instytucji', 'violet'],
  ['Kartografia opieki', 'green'],
  ['Chór szkolny', 'blue'],
  ['Pokój korekty postaw', 'blue'],
].map(([name, accent], index) => {
  const z = 14 - 12 * index;
  return {
    name,
    accent,
    index,
    z,
    rect: R(4, 18, z - 6, z + 6),
    cold: index === 4,
  };
});

export function addRainShelter(k, rect, h) {
  k.rainShelters.push({
    position: vec(
      (rect.minX + rect.maxX) / 2,
      h / 2,
      (rect.minZ + rect.maxZ) / 2,
    ),
    size: vec(rect.maxX - rect.minX, h + 0.4, rect.maxZ - rect.minZ),
  });
}

/** Cienki dywan wpuszczony na równi z posadzką (przez `slab` z wycięciem) jest obsługiwany w `shell`;
 *  funkcja pomocnicza rysuje wyłącznie płaską naklejkę dywanową lub nieprzeszkodową bordiurę poza trasą. */
export function rug(k, x, z, w, d) {
  void k;
  void x;
  void z;
  void w;
  void d;
}

/** Tablica/plansza ścienna w mosiężno-stalowej ramie z pasem atlasu `textureBand`. */
export function panel(
  k,
  texture,
  row,
  count,
  x,
  y,
  z,
  w,
  h,
  turn = 0,
  frameMat = 'hivis',
) {
  const nx = Math.round(Math.sin(turn * Q)),
    nz = Math.round(Math.cos(turn * Q));
  box(
    k,
    x - nx * 0.085,
    y,
    z - nz * 0.085,
    nx ? 0.15 : w + 0.12,
    h + 0.12,
    nz ? 0.15 : w + 0.12,
    frameMat,
  );
  box(
    k,
    x - nx * 0.042,
    y,
    z - nz * 0.042,
    nx ? 0.075 : w + 0.04,
    h + 0.04,
    nz ? 0.075 : w + 0.04,
    'metal',
  );
  k.decals.push({
    texture,
    textureBand: [row / count, (row + 1) / count],
    surface: 'wall',
    position: vec(x, y, z),
    size: { w, h },
    yaw: turn * Q,
    opacity: 1,
  });
}

/** Płaska naklejka pozioma (na blacie, podeście lub posadzce) z pasem atlasu. */
export function flatSheet(
  k,
  texture,
  row,
  count,
  x,
  y,
  z,
  w,
  h,
  yaw = 0,
  opacity = 1,
) {
  k.decals.push({
    texture,
    textureBand: [row / count, (row + 1) / count],
    surface: 'floor',
    position: vec(x, y, z),
    size: { w, h: Math.min(h, w / (texture === 'ak_lekcje' ? 8 / 3 : 2)) },
    yaw,
    opacity,
  });
}

/** Luksusowa przeszklona fasada z cokołem z czarnego marmuru, mosiężną listwą i szprosami. */
function glazing(k, x, a, b, height, inwardSign) {
  const z = (a + b) / 2,
    length = b - a;
  // Cokół z czarnego marmuru Nero + mosiężny gzyms + pośrednia listwa świetlna (odsunięta od lica, bez z-fightingu).
  box(k, x + inwardSign * 0.08, 0.27, z, 0.44, 0.54, length, 'ak_marble');
  box(k, x + inwardSign * 0.14, 0.56, z, 0.36, 0.035, length, 'hivis');
  box(
    k,
    x + inwardSign * 0.33,
    0.12,
    z,
    0.04,
    0.045,
    length - 0.2,
    'light_panel',
  );
  // Tafla szkła panoramicznego.
  box(k, x, (height + 0.54) / 2, z, 0.1, height - 0.54, length, 'glass_clear');
  // Szprosy z ciemnego metalu i mosiężnymi listwami co ~4 m.
  const bays = Math.ceil(length / 4);
  for (let n = 0; n <= bays; n++) {
    const at = a + (n * length) / bays;
    if (n > 0 && n < bays) {
      box(
        k,
        x + inwardSign * 0.04,
        height / 2,
        at,
        0.26,
        height,
        0.15,
        'metal',
      );
      box(
        k,
        x + inwardSign * 0.18,
        height / 2,
        at,
        0.035,
        height - 0.6,
        0.055,
        'hivis',
      );
    }
  }
  // Belka podstropowa z ciemnego orzecha i mosiądzu.
  box(
    k,
    x + inwardSign * 0.08,
    height - 0.22,
    z,
    0.36,
    0.44,
    length,
    'ak_walnut',
  );
  box(
    k,
    x + inwardSign * 0.27,
    height - 0.38,
    z,
    0.035,
    0.05,
    length - 0.1,
    'hivis',
  );
}

/** Reprezentacyjny portal z czarnego marmuru, mosiądzu i listwy świetlnej. */
function portal(k, axis, at, center, width, height, accent) {
  const part = (offset, y, w, h, d, m) =>
    axis === 'x'
      ? box(k, center + offset, y, at, w, h, d, m)
      : box(k, at, y, center + offset, d, h, w, m);
  for (const side of [-1, 1]) {
    part(
      side * (width / 2 + 0.12),
      height / 2,
      0.22,
      height,
      0.58,
      'ak_marble',
    );
    part(
      side * (width / 2 + 0.25),
      height / 2,
      0.04,
      height + 0.1,
      0.62,
      'hivis',
    );
    part(
      side * (width / 2 + 0.03),
      height / 2,
      0.035,
      height - 0.04,
      0.5,
      accent,
    );
  }
  part(0, height + 0.12, width + 0.5, 0.26, 0.58, 'ak_marble');
  part(0, height + 0.26, width + 0.54, 0.045, 0.62, 'hivis');
  part(0, height + 0.01, width + 0.06, 0.035, 0.52, accent);
}

/** Kasetonowy strop sali lekcyjnej z panelami akustycznymi, orzechem, mosiądzem i światłem pośrednim. */
function classCeiling(k, c) {
  const { rect, z, accent, cold } = c;
  const h = 4.8;
  ceilingSlab(k, rect, h, 'mall_acoustic_ceiling', 0.24);
  addRainShelter(k, rect, h);
  const coveMat = cold ? 'neon_blue' : 'light_panel';
  const accentMat = cold ? 'light_white' : 'neon_' + accent;
  const beamMat = cold ? 'metal' : 'ak_walnut';
  const trimMat = cold ? 'trim' : 'hivis';
  const opts = { ceiling: true, walkable: false };

  // Obwodowy gzyms kasetonowy (szer. 0.52 m, wys. 0.28 m) z ukrytą wnęką świetlną.
  const cx = (rect.minX + rect.maxX) / 2;
  for (const s of [-1, 1]) {
    box(k, cx, h - 0.14, z + s * 5.74, 14, 0.28, 0.52, beamMat, opts);
    box(k, cx, h - 0.29, z + s * 5.49, 13.1, 0.03, 0.05, trimMat, opts);
    box(
      k,
      cx,
      h - 0.06,
      z + s * 5.38,
      12.6,
      0.045,
      0.09,
      s < 0 ? accentMat : coveMat,
      opts,
    );

    box(k, 11 + s * 6.74, h - 0.14, z, 0.52, 0.28, 10.96, beamMat, opts);
    box(k, 11 + s * 6.49, h - 0.29, z, 0.05, 0.03, 10.96, trimMat, opts);
    box(k, 11 + s * 6.38, h - 0.06, z, 0.09, 0.045, 10.4, coveMat, opts);
  }
  // Siatka głębokich kasetonów (3 × 3 pola) z mosiężnym podbiciem i ciepłą poświatą we wnękach.
  for (const bx of [8.5, 13.5]) {
    box(k, bx, h - 0.15, z, 0.28, 0.3, 10.96, beamMat, opts);
    box(k, bx, h - 0.31, z, 0.06, 0.025, 10.92, trimMat, opts);
  }
  for (const bz of [z - 2.0, z + 2.0]) {
    for (const [left, right] of spans(4.52, 17.48, [[8.36, 8.64], [13.36, 13.64]]))
      box(k, (left + right) / 2, h - 0.15, bz, right - left, 0.3, 0.28, beamMat, opts);
    for (const [left, right] of spans(4.54, 17.46, [[8.47, 8.53], [13.47, 13.53]]))
      box(k, (left + right) / 2, h - 0.31, bz, right - left, 0.025, 0.06, trimMat, opts);
  }
  // Pośrednie panele świetlne wewnątrz środkowych kasetonów.
  for (const kx of [6.5, 11, 15.5]) {
    for (const kz of [z - 3.8, z, z + 3.8]) {
      if (cold && kx === 11 && kz === z - 3.8) continue;
      box(k, kx, h - 0.03, kz, 1.8, 0.035, 0.14, coveMat, opts);
    }
  }
}

/** Marmurowa lamperia, mosiężne listwy i tafle ciemnego szkła wewnątrz każdej klasy. */
function classInteriorWalls(k, c) {
  const { z, cold, index } = c;
  const dadoMat = 'ak_marble';
  const trimMat = cold ? 'metal' : 'hivis';
  const displayMat = cold ? 'metal' : 'ak_board';
  // Kreda na tablicach ćwiczeń: zdania pisane za karę i lekcje bez pytań.
  const chalk = (row, x) =>
    k.decals.push({
      texture: `ak_kreda_${row}`,
      surface: 'wall',
      position: vec(x, 2.35, z + 5.8),
      size: { w: 2.9, h: 2.05 },
      yaw: PI,
      opacity: 0.92,
    });
  if (!cold) chalk(index, 7.2);
  if (index === 0) chalk(4, 14.8);
  // Ściana północna (tablicowa, Z = z - 6, lico wewnętrzne z - 5.88).
  box(k, 11, 0.44, z - 5.83, 13.6, 0.88, 0.09, dadoMat);
  box(k, 11, 0.9, z - 5.81, 13.6, 0.04, 0.11, trimMat);
  // Tafle ciemnego szkła po bokach głównej tablicy w mosiężnych ramach.
  for (const gx of [5.85, 16.15]) {
    box(k, gx, 2.45, z - 5.84, 2.5, 2.7, 0.05, displayMat);
    for (const sx of [-1.26, 1.26])
      box(k, gx + sx, 2.45, z - 5.82, 0.045, 2.74, 0.07, trimMat);
  }

  // Ściana południowa wewnątrz klasy (Z = z + 6, lico wewnętrzne z + 5.88).
  box(k, 11, 0.44, z + 5.83, 13.6, 0.88, 0.09, dadoMat);
  box(k, 11, 0.9, z + 5.81, 13.6, 0.04, 0.11, trimMat);
  for (const gx of [7.2, 14.8]) {
    const byDoor = gx > 11 && index >= 1 && index <= 3;
    const center = byDoor ? 14 : gx;
    const width = byDoor ? 1.6 : 3.2;
    box(k, center, 2.35, z + 5.84, width, 2.3, 0.05, displayMat);
    box(k, center, 3.52, z + 5.82, width + 0.08, 0.045, 0.07, trimMat);
  }
  // W salach 02, 03 i 05 środek ściany zajmuje wystawa.
  if (index === 0 || index === 3)
    deco(k, 'off_acoustic_wall_panel', 11, 1.15, z + 5.87, PI);

  // Ściana zachodnia wewnątrz klasy (X = 4, lico wewnętrzne 4.12, poza otworem z+1 .. z+4.6).
  for (const [a, b] of spans(z - 5.8, z + 5.8, [[z + 0.85, z + 4.75]])) {
    const mid = (a + b) / 2,
      len = b - a;
    box(k, 4.17, 0.44, mid, 0.09, 0.88, len, dadoMat);
    box(k, 4.19, 0.9, mid, 0.11, 0.04, len, trimMat);
    if (len > 3.2) {
      box(k, 4.16, 2.35, mid, 0.05, 2.3, len - 0.8, displayMat);
      box(k, 4.18, 3.52, mid, 0.07, 0.045, len - 0.72, trimMat);
    }
  }
}

export function shell(k) {
  const floorInlay = (outerRect, innerRects, baseMat) => {
    k.p.slab({
      rect: outerRect,
      y: 0,
      holes: innerRects.map(([r]) => r),
      material: baseMat,
      thickness: 0.55,
    });
    for (const [i, [rect, material]] of innerRects.entries())
      k.p.slab({ rect, material, y: 0, thickness: 0.55,
        holes: innerRects.slice(i + 1).map(([later]) => later) });
  };

  // 1. Posadzki stref — wszystkie rozłączne z wierzchem dokładnie na Y = 0 (zero z-fightingu i pełna drożność siatki 1 m).
  floorInlay(
    hall,
    [
      [R(-16, -12.2, 20, 40), 'ak_marble'],
      [R(-12.2, -12.12, 20, 40), 'hivis'],
      [R(12.12, 12.2, 20, 40), 'hivis'],
      [R(12.2, 18, 20, 40), 'ak_marble'],
      [R(-14.2, -8.2, 29.6, 36.0), 'ak_carpet'],
      [R(8.2, 14.2, 29.6, 36.0), 'ak_carpet'],
    ],
    'ak_parquet',
  );

  // Galeria klas: marmur po bokach, polerowany granit na osi i mosiężne żyły dylatacyjne.
  for (const [left, right, finish] of [
    [-4, -2.58, 'ak_marble'],
    [-2.58, -2.52, 'hivis'],
    [-2.52, 2.52, 'ak_parquet'],
    [2.52, 2.58, 'hivis'],
    [2.58, 4, 'ak_marble'],
  ]) {
    deck(k, R(left, right, gallery.minZ, gallery.maxZ), 0, finish, 0.55);
  }

  for (const c of classes) {
    const { z, rect, cold } = c;
    if (cold) {
      floorInlay(
        rect,
        [
          [R(4, 5.8, z - 6, z + 6), 'ak_marble'],
          [R(10.1, 12.7, z - 2.5, z + 0.1), 'ak_marble'],
        ],
        'lab_bunker_concrete',
      );
    } else {
      floorInlay(
        rect,
        [
          [R(4, 5.85, z - 6, z + 6), 'ak_marble'],
          [R(5.85, 5.91, z - 6, z + 6), 'hivis'],
          [R(6.8, 16.0, z - 3.6, z + 4.4), 'ak_carpet'],
        ],
        'ak_stone',
      );
    }
  }

  // 2. Strop Auli (Y = 8.6 m): głębokie kasetony z orzecha, mosiądzu i ciepłych wnęk świetlnych.
  ceilingSlab(k, hall, 8.6, 'mall_acoustic_ceiling', 0.3);
  addRainShelter(k, hall, 8.6);
  const hallCeilOpts = { ceiling: true, walkable: false };
  for (const x of [-14.2, -8.5, -3.2, 3.2, 8.5, 14.2]) {
    box(k, x, 8.32, 30, 0.36, 0.56, 19.8, 'ak_walnut', hallCeilOpts);
    box(k, x, 8.03, 30, 0.09, 0.035, 19.6, 'hivis', hallCeilOpts);
    box(
      k,
      x + (x < 0 ? 0.21 : -0.21),
      8.5,
      30,
      0.06,
      0.05,
      19.0,
      'light_panel',
      hallCeilOpts,
    );
  }
  for (const z of [20.3, 25, 30, 35, 39.7]) {
    box(k, 1, 8.36, z, 33.6, 0.48, 0.34, 'ak_walnut', hallCeilOpts);
    box(k, 1, 8.11, z, 33.2, 0.035, 0.08, 'hivis', hallCeilOpts);
  }
  for (const x of [-11.3, -5.8, 0, 5.8, 11.3]) {
    for (const z of [22.6, 27.5, 32.5, 37.4]) {
      box(
        k,
        x,
        8.55,
        z,
        2.4,
        0.04,
        0.22,
        Math.abs(x) < 1 ? 'neon_amber' : 'light_panel',
        hallCeilOpts,
      );
    }
  }

  // 3. Strop Galerii klas (Y = 4.8 m) — jasny kasetonowy sufit z ciepłymi wnękami na całej długości 60 m!
  ceilingSlab(k, gallery, 4.8, 'mall_acoustic_ceiling', 0.24);
  addRainShelter(k, gallery, 4.8);
  const galCeilOpts = { ceiling: true, walkable: false };
  for (const s of [-1, 1]) {
    box(
      k,
      s * 3.35,
      4.62,
      -10,
      1.1,
      0.36,
      59.8,
      'ak_walnut',
      galCeilOpts,
    );
    box(k, s * 2.78, 4.43, -10, 0.06, 0.035, 59.6, 'hivis', galCeilOpts);
    // Ciągła ciepła listwa pośrednia w gzymsie po obu stronach galerii.
    box(k, s * 2.66, 4.71, -10, 0.12, 0.055, 59.2, 'light_panel', galCeilOpts);
  }
  for (let z = -38; z <= 19; z += 3) {
    box(k, 0, 4.65, z, 5.6, 0.3, 0.26, 'ak_walnut', galCeilOpts);
    box(k, 0, 4.49, z, 5.5, 0.03, 0.06, 'hivis', galCeilOpts);
    // Co drugi kaseton ma ciepłe rozświetlenie poprzeczne eliminujące ciemny sufit w perspektywie.
    if ((z + 38) % 6 === 0) {
      box(k, 0, 4.78, z + 1.5, 3.8, 0.04, 0.28, 'light_panel', galCeilOpts);
      box(k, 0, 4.75, z + 1.5, 1.6, 0.02, 0.08, 'neon_amber', galCeilOpts);
    }
  }

  // 4. Stropy i wewnętrzne okładziny 5 klas.
  for (const c of classes) {
    classCeiling(k, c);
    classInteriorWalls(k, c);
  }

  // 5. Główne ściany konstrukcyjne i portale.
  const wall = (axis, at, a, b, h, holes = [], mat = 'ak_slat') =>
    segmentedWall(k, axis, at, a, b, 0, h, mat, holes, 0.24);

  wall('x', 40, -16, 18, 8.6, [[-2, 2, 0, 3]]);
  wall('x', 20, -16, 18, 8.6, [[-3.4, 3.4, 0, 4.15]]);
  wall('x', -40, -4, 18, 4.8, [[-2, 2, 0, 3]]);

  // Marmurowa lamperia i ciemne szkło na ścianach Auli (Z = 40 i Z = 20).
  for (const [zFace, sign] of [
    [39.84, -1],
    [20.16, 1],
  ]) {
    for (const [a, b] of spans(
      -15.7,
      17.7,
      zFace > 30 ? [[-2.5, 2.5]] : [[-3.9, 3.9]],
    )) {
      const mid = (a + b) / 2,
        len = b - a;
      box(k, mid, 0.62, zFace, len, 1.24, 0.09, 'ak_marble');
      box(k, mid, 1.26, zFace + sign * 0.02, len, 0.045, 0.11, 'hivis');
      box(k, mid, 4.28, zFace + sign * 0.02, len, 0.06, 0.1, 'hivis');
      box(
        k,
        mid,
        4.35,
        zFace + sign * 0.03,
        len - 0.2,
        0.04,
        0.06,
        'light_panel',
      );
    }
  }

  portal(k, 'x', 40, 0, 4, 3, 'light_panel');
  portal(k, 'x', 20, 0, 6.8, 4.15, 'neon_amber');
  portal(k, 'x', -40, 0, 4, 3, 'light_panel');

  // Wnęka przejmuje gracza po otwarciu drzwi kontraktowych.
  for (const z of [-40, 40]) {
    const side = Math.sign(z);
    box(k, 0, -0.15, z + side * 0.5, 4.4, 0.3, 1, 'metal', { walkable: true });
    for (const x of [-2.1, 2.1])
      box(k, x, 1.5, z + side * 0.56, 0.2, 3, 0.88, 'metal');
    box(k, 0, 1.5, z + side * 0.95, 4, 3, 0.1, 'metal');
    box(k, 0, 3.1, z + side * 0.5, 4.4, 0.2, 1, 'metal', { ceiling: true });
  }

  // 6. Przeszklone fasady panoramiczne.
  glazing(k, -16, 20, 40, 8.6, 1);
  glazing(k, 18, 20, 40, 8.6, -1);
  glazing(k, -4, -40, 20, 4.8, 1);

  // Bogata architektura lewej (zachodniej) strony korytarza (X = -4): kolumny z marmuru, orzecha i mosiądzu co 6 m.
  for (let z = -37; z <= 17; z += 6) {
    box(k, -3.72, 2.25, z, 0.44, 4.5, 0.54, 'ak_marble');
    box(k, -3.48, 2.25, z, 0.06, 4.35, 0.42, 'ak_walnut');
    box(k, -3.43, 2.25, z, 0.03, 4.2, 0.06, 'hivis');
    box(k, -3.49, 2.25, z + 0.25, 0.035, 3.6, 0.04, 'light_panel');
    box(k, -3.49, 2.25, z - 0.25, 0.035, 3.6, 0.04, 'light_panel');
  }

  // Wschodnia ściana korytarza (X = 4): marmurowy cokół i ciemne szkło od strony galerii + portale klas.
  for (const c of classes) {
    const { z, rect, accent, cold } = c;
    glazing(k, 18, rect.minZ, rect.maxZ, 4.8, -1);
    if (rect.minZ > -40) wall('x', rect.minZ, 4, 18, 4.8);
    wall('z', 4, z - 6, z + 6, 4.8, [[z + 1, z + 4.6, 0, 3.1]]);
    portal(
      k,
      'z',
      4,
      z + 2.8,
      3.6,
      3.1,
      cold ? 'light_white' : 'neon_' + accent,
    );

    // Lamperia z czarnego marmuru i mosiężny gzyms po stronie galerii (X = 3.84).
    for (const [a, b] of spans(z - 5.9, z + 5.9, [
      [z - 3.85, z - 1.55],
      [z + 0.72, z + 4.88],
    ])) {
      const mid = (a + b) / 2,
        len = b - a;
      box(k, 3.84, 0.46, mid, 0.09, 0.92, len, 'ak_marble');
      box(k, 3.82, 0.94, mid, 0.11, 0.04, len, 'hivis');
    }

    // Zamknięte dwuskrzydłowe drzwi z ciemnego szkła i mosiądzu do sal ćwiczeń.
    for (const side of [-1, 1]) {
      box(k, 3.82, 1.42, z - 2.7 + side * 0.54, 0.14, 2.84, 1.04, 'glass');
      box(k, 3.73, 1.35, z - 2.7 + side * 0.11, 0.05, 0.52, 0.045, 'hivis');
    }
    box(k, 3.78, 2.89, z - 2.7, 0.22, 0.12, 2.28, 'ak_marble');
    box(k, 3.74, 2.96, z - 2.7, 0.24, 0.035, 2.32, 'hivis');
    box(
      k,
      3.79,
      1.36,
      z - 4.05,
      0.16,
      0.26,
      0.14,
      cold ? 'neon_blue' : 'neon_amber',
    );
  }
}
