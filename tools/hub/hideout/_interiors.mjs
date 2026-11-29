// Wyposażenie pomieszczeń bocznych (runda 8, docs/maps/hideout.md §9.6): kwatery N2, bar S2, radio N3,
// rozdzielnia N4, serwerownia S3, jadłodajnia N1 i Ściana zaginionych S5.
// Bez nowych świateł punktowych: lampki to emisja (`neon_*`, modele z `light_panel`) i poświaty `glow`.
// Drobne rekwizyty na blatach i półkach to małe bloki; tkaniny, zdjęcia i pranie to panele `tiles` (bez colliderów);
// duże modele stoją na niewidocznym koliderze (audyt map: `noCollisionLargeProp`).
import {
  C,
  PI,
  Q,
  box,
  collider,
  decal,
  decor,
  dims,
  glow,
  neonText,
  panel,
  sign,
} from './_kit.mjs';

/** Barwy tkanin (tint tekstury `tarp`): stonowane odcienie palety, bez czerwieni, cyanu i magenty. */
const CLOTH = {
  violet: '#6a5a96',
  green: '#4f6e58',
  navy: '#34437a',
  ochre: '#a8782e',
  cream: '#b9b29c',
  plum: '#5a4c70',
  olive: '#6b6a44',
  sky: '#4a6496',
};

/**
 * Model bez kolizji z niewidocznym koliderem pod obrysem (yaw wielokrotnością 90°).
 * `solidH` ogranicza wysokość kolidera (np. tylko korpus pod blatem).
 */
function prop(L, model, x, y, z, yaw = 0, opts = {}) {
  const { scale = 1, solid = true, solidH, inset = 0.04 } = opts;
  decor(L, model, x, y, z, yaw, scale === 1 ? {} : { scale });
  if (!solid) return;
  const d = dims(model);
  const quarter = Math.round(yaw / Q) % 2 !== 0;
  const sx = (quarter ? d.d : d.w) * scale,
    sz = (quarter ? d.w : d.d) * scale;
  // Modele z osią z tyłu (tablice, panele) mają obrys od 0 do d; tu tylko modele ze środkiem w osi.
  collider(
    L,
    x - sx / 2 + inset,
    x + sx / 2 - inset,
    y,
    y + Math.min(solidH ?? d.h * scale, d.h * scale),
    z - sz / 2 + inset,
    z + sz / 2 - inset,
  );
}

/** Materiał bloku dla barwy tkaniny (`CLOTH`) albo tekstury zasłony. */
const CLOTH_MATERIAL = {
  [CLOTH.violet]: 'fabric',
  [CLOTH.green]: 'paint',
  [CLOTH.navy]: 'lacquer',
  [CLOTH.ochre]: 'hivis',
  [CLOTH.cream]: 'plaster',
  [CLOTH.plum]: 'market_tarp',
  [CLOTH.olive]: 'wood',
  [CLOTH.sky]: 'plastic',
};

/**
 * Tkanina wisząca w powietrzu (pranie, zasłona): cienki blok (widoczny z obu stron). Panele `tiles` muszą leżeć
 * na licu ściany (test okładzin), więc nie nadają się na wolno wiszące tkaniny.
 */
function cloth(L, x, y, z, w, h, tint, texture = 'tarp') {
  const material =
    texture === 'tarp' ? (CLOTH_MATERIAL[tint] ?? 'fabric') : texture;
  box(
    L,
    x - w / 2,
    x + w / 2,
    y - h / 2,
    y + h / 2,
    z - 0.006,
    z + 0.006,
    material,
  );
}

/**
 * Zdjęcie, legitymacja lub kartka przypięta do ściany (naklejka `decal`): panele `tiles` tej wielkości
 * ginęły w cieniu i konturze komiksowym jako ciemne kwadraty.
 */
const PINNED = [
  ['med_card_tymon', 1.4],
  ['note_intern_locker13', 1.8],
  ['note_object_07', 1],
  ['med_note_pin_1234', 1],
  ['targ_ee_origami', 1],
];
function photo(L, x, y, z, yaw, k, h = 0.26) {
  const [texture, aspect] = PINNED[k % PINNED.length];
  decal(L, texture, x, y, z, h * aspect, h, yaw, 'wall');
}

/** Mały przedmiot na blacie (kubek, butelka, popielniczka) — blok ze spodem na `y`. */
function item(L, x, y, z, w, h, d, material, opts = {}) {
  return box(
    L,
    x - w / 2,
    x + w / 2,
    y,
    y + h,
    z - d / 2,
    z + d / 2,
    material,
    opts,
  );
}

export function buildInteriors(L) {
  quarters(L);
  bar(L);
  radio(L);
  power(L);
  server(L);
  canteen(L);
  memorial(L);
}

/**
 * Kwatery N2: każda prycza ma innego lokatora — pościel w innych barwach, poduszki, koc zwisający z krawędzi,
 * skrzynka i buty pod spodem, lampka-klips (emisja) z plamą na ścianie, zdjęcia i rysunki, pranie nad pryczą;
 * w boksach szafki (szafka, szafa, wieszak z ubraniami), zasunięte do połowy zasłony z innych tkanin, chodniki.
 */
function quarters(L) {
  const XS = [-17.6, -12.6, -7.6, -2.6];
  // [dolny koc, górny koc, poszewka, barwa zwisu, lampka, barwa poświaty, kołdra w łaty (dół|góra|brak)]
  const bunks = [
    ['fabric', 'paint', 'hivis', CLOTH.violet, 'neon_amber', C.amber, 'up'],
    ['market_tarp', 'hivis', 'lacquer', CLOTH.plum, 'neon_white', C.white, ''],
    ['paint', 'lacquer', 'fabric', CLOTH.green, 'neon_amber', C.amber, 'low'],
    ['plaster', 'fabric', 'plaster', CLOTH.cream, 'neon_white', C.white, ''],
    [
      'lacquer',
      'market_tarp',
      'paint',
      CLOTH.navy,
      'neon_amber',
      C.amber,
      'low',
    ],
    ['fabric', 'hivis', 'lacquer', CLOTH.ochre, 'neon_white', C.white, 'low'],
    [
      'res_plush_carpet',
      'paint',
      'hivis',
      CLOTH.olive,
      'neon_violet',
      C.violet,
      'low',
    ],
    ['fabric', 'plastic', 'paint', CLOTH.sky, 'neon_amber', C.amber, ''],
  ];
  bunks.forEach(([low, high, case_, drape, lamp, tint, quilt], k) => {
    const i = k % 4,
      xa = XS[i];
    const north = k < 4;
    // Prycza: środek x = xa + 1,3; północne yaw 0 (poduszka na zachodzie), południowe yaw π (poduszka na wschodzie).
    const zc = north ? -31.5 : -20.2;
    const head = north ? xa + 0.58 : xa + 2.02;
    const foot = north ? xa + 2.0 : xa + 0.6;
    const quiltX = north ? xa + 1.55 : xa + 1.05;
    // Lico od strony wejścia (+Z): tam patrzy gracz z korytarza i przejścia.
    const aisle = 1;
    const front = zc + aisle * 0.475;
    const tilt = [0.05, -0.07, 0.03, -0.04, 0.08, -0.05, 0.06, -0.03][k];
    // Koce na obu poziomach (lekko skręcone) i poszewka na poduszce dolnej lub górnej.
    for (const [y0, mat, t] of [
      [0.54, low, tilt],
      [1.57, high, -tilt * 0.8],
    ]) {
      box(
        L,
        quiltX - 0.62,
        quiltX + 0.62,
        y0,
        y0 + 0.08,
        zc - 0.41,
        zc + 0.41,
        mat,
        {
          rotation: { x: 0, y: t, z: 0 },
        },
      );
    }
    const pillowY = k % 2 ? 1.6 : 0.53;
    box(
      L,
      head - 0.2,
      head + 0.2,
      pillowY,
      pillowY + 0.13,
      zc - 0.3,
      zc + 0.3,
      case_,
    );
    // Koc złożony w kostkę w nogach co drugiej pryczy.
    if (k % 2 === 0)
      box(
        L,
        foot - 0.22,
        foot + 0.22,
        1.65,
        1.77,
        zc - 0.36,
        zc + 0.36,
        low === 'fabric' ? 'paint' : 'fabric',
      );
    if (quilt)
      decal(
        L,
        'targ_tarp_pattern',
        quiltX,
        (quilt === 'up' ? 1.65 : 0.62) + 0.006,
        zc,
        1.1,
        0.76,
        tilt,
        'floor',
      );
    // Koc zwisający z krawędzi dolnego posłania.
    panel(
      L,
      'tiles',
      'tarp',
      quiltX,
      0.42,
      front + aisle * 0.012,
      1.1,
      0.3,
      0,
      {
        tint: drape,
        tileM: 1.2,
        roughness: 0.95,
      },
    );
    // Skrzynka pod pryczą i buty przy krawędzi (w obrysie pryczy).
    const crateMat = ['wood', 'rust', 'plastic', 'wood'][i];
    box(L, xa + 0.9, xa + 1.55, 0, 0.27, zc - 0.3, zc + 0.25, crateMat);
    if (k !== 3) {
      const shoe = [
        'rubber',
        'lacquer',
        'hivis',
        'rubber',
        'paint',
        'lacquer',
        'rubber',
      ][k > 3 ? k - 1 : k];
      for (const dx of [0, 0.15])
        box(
          L,
          xa + 1.75 + dx,
          xa + 1.86 + dx,
          0,
          0.09,
          front - 0.3,
          front - 0.05,
          shoe,
        );
    }
    // Lampka-klips na słupku górnej pryczy (emisja) i jej plama na ścianie lub przegrodzie.
    const lampX = xa + 0.32;
    box(L, lampX - 0.05, lampX + 0.05, 1.98, 2.07, zc - 0.05, zc + 0.05, lamp);
    if (north)
      glow(L, 'radial', lampX + 0.2, 2.05, -31.985, 1.7, 1.5, 0, tint, 0.34);
    else
      glow(
        L,
        'radial',
        i === 0 ? -17.59 : xa + 0.075,
        1.95,
        zc,
        1.6,
        1.5,
        Q,
        tint,
        0.32,
      );
    // Pranie nad krawędzią pryczy: linka i rzeczy (koszulka, ręcznik, skarpety). Przy pryczach południowych
    // od strony przejścia środkiem, żeby nie zasłaniało kadru od korytarza.
    if (k !== 3) {
      const lineZ = north ? front + 0.05 : zc - 0.525;
      box(
        L,
        xa + 0.3,
        xa + 2.3,
        2.12,
        2.135,
        lineZ - 0.008,
        lineZ + 0.008,
        'metal',
      );
      const hang = [
        [
          xa + 0.75,
          0.46,
          0.5,
          [CLOTH.ochre, CLOTH.sky, CLOTH.cream, CLOTH.green][k % 4],
        ],
        [
          xa + 1.35,
          0.34,
          0.62,
          [CLOTH.cream, CLOTH.violet, CLOTH.olive, CLOTH.navy][(k + 1) % 4],
        ],
        [
          xa + 1.82,
          0.12,
          0.26,
          [CLOTH.navy, CLOTH.ochre, CLOTH.plum, CLOTH.cream][(k + 2) % 4],
        ],
        [
          xa + 1.98,
          0.12,
          0.26,
          [CLOTH.navy, CLOTH.ochre, CLOTH.plum, CLOTH.cream][(k + 2) % 4],
        ],
      ];
      for (const [x, w, h, t] of hang)
        cloth(L, x, 2.12 - h / 2, lineZ, w, h, t);
    }
  });
  // Lampki do czytania na skrzynkach przy pryczach północnych i na szafkach nocnych przy południowych.
  XS.forEach((xa, i) => {
    decor(L, 'res_table_lamp', xa + 3.4, 0.5, -31.62, 0, { scale: 0.6 });
    glow(L, 'radial', xa + 3.4, 0.95, -31.985, 1.3, 1.1, 0, C.amber, 0.3);
    item(
      L,
      xa + 3.92,
      0.5,
      -31.5,
      0.08,
      0.1,
      0.08,
      ['hivis', 'plastic', 'paint', 'plaster'][i],
    );
    item(
      L,
      xa + 3.72,
      0.5,
      -31.68,
      0.22,
      0.05,
      0.16,
      ['paint', 'lacquer', 'fabric', 'paint'][i],
    );
    prop(L, 'res_nightstand', xa + 2.85, 0, -20.0, PI);
    // Ciepła plama lampki nocnej na przegrodzie po wschodniej stronie boksu (w ostatnim: ściana x 2).
    glow(
      L,
      'radial',
      i < 3 ? xa + 4.925 : 1.99,
      1.0,
      -20.0,
      1.9,
      1.6,
      -Q,
      C.amber,
      0.28,
    );
    decor(L, 'res_table_lamp', xa + 2.76, 0.6, -20.05, 0, { scale: 0.55 });
    item(
      L,
      xa + 2.92,
      0.6,
      -19.9,
      0.08,
      0.1,
      0.08,
      ['plaster', 'hivis', 'lacquer', 'plastic'][i],
    );
  });
  // Szafki przy przegrodach boksów północnych (front na wschód) i wózek sanitariuszki w boksie Zofii.
  prop(L, 'lab_locker_bank', -17.25, 0, -28.4, Q);
  prop(L, 'res_coat_closet', -12.14, 0, -28.4, Q);
  prop(L, 'mall_clothes_rack', -7.08, 0, -28.4, Q);
  prop(L, 'bw_med_cart', -2.08, 0, -30.0, Q);
  decal(L, 'targ_ee_dyplom', -2.53, 1.65, -29.2, 0.7, 0.7, Q, 'wall');
  // Zasłony zasunięte do połowy z innych tkanin niż zasłony z modelu: pręt i zebrana tkanina przy przegrodzie.
  const drapes = ['market_tarp', 'paint', 'res_plush_carpet', 'plaster'];
  XS.forEach((xa, i) => {
    for (const [z, flip] of [
      [-25.52, 0],
      [-22.88, 1],
    ]) {
      box(L, xa + 0.12, xa + 1.45, 2.0, 2.03, z - 0.015, z + 0.015, 'metal');
      box(
        L,
        xa + 0.15,
        xa + 0.93,
        0.1,
        2.0,
        z - 0.03,
        z + 0.03,
        drapes[(i + flip) % 4],
      );
    }
  });
  // Zdjęcia nad pryczami, rysunki i plakaty na przegrodach, chodniki w boksach.
  XS.forEach((xa, i) => {
    for (let n = 0; n < 3; n++)
      photo(
        L,
        xa + 0.95 + n * 0.55,
        2.4 + ((n + i) % 3) * 0.12,
        -31.985,
        0,
        n + i * 2,
      );
    decal(
      L,
      'targ_tarp_pattern',
      xa + 2.6,
      0.012,
      -28.6,
      1.6,
      1.1,
      0.1 * (i - 1.5),
      'floor',
    );
  });
  // Przegroda x −7,6 od strony boksu 1 (prawa ściana w ujęciu z korytarza): plakat, zdjęcia, półka, kurtka.
  decal(
    L,
    'poster_we_are_not_alone',
    -7.67,
    1.55,
    -21.3,
    0.62,
    0.8,
    -Q,
    'wall',
  );
  for (let n = 0; n < 3; n++)
    photo(L, -7.67, 1.35 + n * 0.32, -20.45 + (n % 2) * 0.1, -Q, n + 3);
  box(L, -7.9, -7.66, 1.22, 1.25, -22.4, -21.6, 'wood');
  item(L, -7.78, 1.25, -22.2, 0.08, 0.1, 0.08, 'hivis');
  item(L, -7.78, 1.25, -21.85, 0.14, 0.2, 0.05, 'paint');
  panel(L, 'tiles', 'tarp', -7.68, 1.25, -19.6, 0.5, 0.8, -Q, {
    tint: CLOTH.green,
    tileM: 1.2,
    roughness: 0.95,
  });
  decal(L, 'sticker_cluster', -12.53, 1.5, -21.4, 0.7, 0.6, Q, 'wall');
  decal(L, 'targ_ee_origami', -2.67, 1.6, -21.0, 0.6, 0.6, -Q, 'wall');
  decal(L, 'graffiti_piece', -12.67, 1.75, -29.5, 0.9, 0.5, -Q, 'wall');
  decal(L, 'targ_ee_kot', -7.53, 1.6, -30.2, 0.6, 0.48, Q, 'wall');
}

/**
 * Bar „Ostatni Kurs”: podświetlone regały z butelkami za ladą, listwy świetlne lady, stołki na nodze,
 * stoliki barowe z lampkami i drobiazgami (kubki, karty, popielniczka), lampy wiszące z łuną,
 * szafa grająca z głośnikiem i fioletową łuną, boazeria, rury pod stropem, szyldy i plakaty.
 */
function bar(L) {
  // Regały z butelkami (emisja bursztynowa półek) na ścianie wschodniej i łuna za nimi.
  for (const z of [16.6, 19.85]) {
    decor(L, 'res_wine_rack_wall', 3.675, 0, z, -Q);
    glow(L, 'radial', 3.99, 1.7, z, 3.6, 2.8, -Q, C.amber, 0.36);
  }
  collider(L, 3.4, 3.95, 0, 2.8, 15.05, 21.45);
  // Lada: bursztynowa listwa pod blatem i fioletowa przy posadzce, butelki, kubki i nalewak.
  box(L, 0.87, 0.9, 0.97, 1.03, 15.5, 23.5, 'neon_amber');
  box(L, 0.96, 1.0, 0.04, 0.08, 15.5, 23.5, 'neon_violet');
  glow(L, 'down', 0.86, 0.55, 19.5, 8.0, 1.0, -Q, C.amber, 0.3);
  [
    [16.0, 'glass_clear'],
    [16.15, 'paint'],
    [16.3, 'hivis'],
    [22.6, 'lacquer'],
    [22.78, 'glass_clear'],
  ].forEach(([z, m]) => item(L, 1.68, 1.12, z, 0.08, 0.3, 0.08, m));
  item(L, 1.05, 1.12, 16.5, 0.08, 0.11, 0.08, 'hivis');
  item(L, 1.08, 1.12, 17.7, 0.08, 0.11, 0.08, 'plastic');
  item(L, 1.12, 1.12, 21.5, 0.08, 0.11, 0.08, 'plaster');
  item(L, 1.5, 1.12, 19.2, 0.12, 0.38, 0.4, 'metal');
  // Lampy wiszące nad ladą z łuną w stronę sali.
  for (const z of [16.8, 19.6, 22.4]) {
    decor(L, 'met_lamp_pendant', 1.4, 4.2 - 1.5, z);
    glow(L, 'radial', 1.08, 2.85, z, 1.1, 1.1, -Q, C.amber, 0.35);
    glow(L, 'down', 1.08, 2.0, z, 1.5, 1.7, -Q, C.amber, 0.18);
  }
  // Stoliki barowe (blat 1,07 m) z lampką, kubkami, kartami i popielniczką; nad każdym lampa z łuną.
  const tables = [
    [-4.2, 21.0, 'hivis', 'plastic'],
    [-1.8, 17.4, 'plaster', 'lacquer'],
    [-11.2, 15.8, 'paint', 'hivis'],
  ];
  tables.forEach(([cx, cz, cupA, cupB], i) => {
    box(
      L,
      cx - 0.42,
      cx + 0.42,
      1.02,
      1.07,
      cz - 0.42,
      cz + 0.42,
      'res_dark_walnut',
    );
    box(L, cx - 0.04, cx + 0.04, 0.04, 1.02, cz - 0.04, cz + 0.04, 'metal');
    box(L, cx - 0.25, cx + 0.25, 0, 0.04, cz - 0.25, cz + 0.25, 'metal');
    decor(L, 'res_table_lamp', cx + 0.2, 1.07, cz - 0.18, 0, { scale: 0.62 });
    item(L, cx - 0.2, 1.07, cz + 0.12, 0.08, 0.11, 0.08, cupA);
    item(L, cx + 0.04, 1.07, cz + 0.26, 0.08, 0.11, 0.08, cupB);
    item(L, cx - 0.12, 1.07, cz - 0.16, 0.2, 0.01, 0.13, 'plaster', {
      rotation: { x: 0, y: 0.4 + i * 0.5, z: 0 },
    });
    item(L, cx + 0.24, 1.07, cz + 0.2, 0.13, 0.03, 0.13, 'metal');
    decor(L, 'met_lamp_pendant', cx, 4.2 - 1.5, cz);
    glow(L, 'radial', cx, 2.85, cz - 0.33, 1.1, 1.1, PI, C.amber, 0.35);
    glow(L, 'down', cx, 1.95, cz - 0.34, 1.5, 1.7, PI, C.amber, 0.2);
  });
  // Lampki na stolikach w boksach i ciepła łuna na ścianie nad kanapami.
  for (const x of [-12, -3]) {
    decor(L, 'res_table_lamp', x + 1.65, 0.76, 23.75, 0, { scale: 0.55 });
    item(L, x + 0.9, 0.76, 23.9, 0.08, 0.11, 0.08, 'hivis');
    item(L, x + 1.15, 0.76, 24.1, 0.08, 0.11, 0.08, 'plaster');
    glow(L, 'radial', x + 1.3, 1.55, 25.99, 2.8, 1.9, PI, C.amber, 0.3);
  }
  // Szafa grająca: listwa na górze, fioletowa łuna na ścianie, głośnik obok, plakat NOCNY RYTM.
  box(L, -12.76, -12.72, 1.6, 1.68, 17.6, 18.4, 'neon_amber');
  glow(L, 'radial', -13.59, 1.4, 18.0, 2.8, 2.8, Q, C.violet, 0.42);
  box(L, -13.55, -13.0, 0, 1.25, 16.35, 17.05, 'machine');
  box(L, -13.0, -12.98, 0.22, 0.62, 16.5, 16.9, 'rubber');
  box(L, -13.0, -12.98, 0.78, 1.02, 16.58, 16.82, 'rubber');
  decal(L, 'poster_torn1', -13.59, 2.55, 18.0, 0.9, 1.1, Q, 'wall');
  // Boazeria do 1,2 m z listwą na ścianach zachodniej i południowej (przerwy na drzwi).
  const walnut = { tint: '#7a5a40', tileM: 1.2, roughness: 0.5 };
  for (const [a, b] of [
    [14.05, 18.95],
    [21.05, 25.95],
  ]) {
    panel(
      L,
      'tiles',
      'res_dark_walnut',
      -13.59,
      0.62,
      (a + b) / 2,
      b - a,
      1.15,
      Q,
      walnut,
    );
    box(L, -13.6, -13.56, 1.2, 1.26, a, b, 'wood');
  }
  for (const [a, b] of [
    [-13.55, -9.05],
    [-6.95, 3.95],
  ]) {
    panel(
      L,
      'tiles',
      'res_dark_walnut',
      (a + b) / 2,
      0.62,
      25.99,
      b - a,
      1.15,
      PI,
      walnut,
    );
    box(L, a, b, 1.2, 1.26, 25.96, 26, 'wood');
  }
  // Rury pod stropem wzdłuż ściany zachodniej.
  for (const z of [16, 20, 23.9])
    decor(L, 'met_pipe_run_ceiling', -13.12, 4.2 - 0.681, z, Q);
  // Szyldy i plakaty.
  sign(L, 'cocktail', -13.57, 2.55, 23.4, 1.0, 1.0, Q, { tint: C.violet });
  sign(L, 'beer', -10.7, 2.6, 25.97, 1.0, 1.0, PI, { tint: C.amber });
  decal(L, 'res_ee_vintage_2048_wine', 3.0, 2.3, 25.98, 0.8, 0.8, PI, 'wall');
  decal(L, 'graffiti_resist', -1.0, 2.55, 25.98, 0.9, 0.9, PI, 'wall');
  decal(L, 'targ_ee_pokaz', -13.58, 2.0, 15.2, 0.6, 0.8, Q, 'wall');
}

/**
 * Radio Iskry: ściana monitorów nad konsolą nagraniową z krzesłem, tablica z mapą i notatkami nad Leną,
 * panel wygłuszający przy drzwiach do rozdzielni, szafka na akta, kubki i papiery na pulpicie.
 */
function radio(L) {
  decor(L, 'res_cctv_monitor_wall', 4.13, 1.15, -21.2, Q);
  prop(L, 'res_recording_console', 4.46, 0, -21.2, Q, { solidH: 1.0 });
  prop(L, 'off_office_chair', 5.4, 0, -21.4, -Q, { solidH: 0.5, inset: 0.1 });
  decor(L, 'lab_corkboard_evidence', 4.0, 1.05, -26.6, Q);
  decor(L, 'off_acoustic_wall_panel', 14.0, 0.6, -19.4, -Q);
  glow(L, 'radial', 13.99, 1.8, -19.4, 3.0, 2.8, -Q, C.amber, 0.26);
  glow(L, 'radial', 4.01, 2.4, -21.2, 5.0, 2.2, Q, C.green, 0.2);
  prop(L, 'off_filing_cabinet', 5.4, 0, -17.8, PI);
  item(L, 9.6, 1.0, -27.3, 0.08, 0.1, 0.08, 'hivis');
  item(L, 11.2, 1.0, -27.2, 0.08, 0.1, 0.08, 'plaster');
  item(L, 10.3, 1.0, -27.25, 0.3, 0.03, 0.22, 'plaster', {
    rotation: { x: 0, y: 0.25, z: 0 },
  });
  item(L, 6.9, 1.0, -27.3, 0.26, 0.05, 0.2, 'plaster', {
    rotation: { x: 0, y: -0.2, z: 0 },
  });
  decal(L, 'sticky_code_0451', 13.98, 1.7, -23.6, 0.25, 0.25, -Q, 'wall');
}

/**
 * Rozdzielnia: szyna zbiorcza z fioletowymi wskaźnikami, ściana narzędzi, skrzynka przyłączowa,
 * korytko kablowe pod stropem, napis ostrzegawczy, mata dielektryczna.
 */
function power(L) {
  prop(L, 'fus_wall_power_busbar', 25.77, 0, -25.05, -Q, { inset: 0.02 });
  glow(L, 'radial', 25.99, 2.4, -25.05, 4.6, 3.6, -Q, C.violet, 0.3);
  decor(L, 'res_garage_tool_wall', 14.63, 0.6, -26.3, Q);
  glow(L, 'radial', 14.41, 1.8, -26.3, 3.6, 2.6, Q, C.green, 0.22);
  prop(L, 'fus_junction_box', 14.83, 0, -18.55, Q);
  decor(L, 'fus_overhead_cable_tray', 20.2, 4.18 - 0.85, -26.0);
  neonText(L, 'UWAGA! 15 kV', 20, 2.82, -27.97, 2.4, 0.36, 0, C.amber, {
    flicker: { pattern: 'buzz', strength: 0.12, periodS: 0.5 },
  });
  glow(L, 'up', 20, 3.1, -27.98, 10.0, 1.4, 0, C.amber, 0.22);
  decal(L, 'fus_dielectric_floor_mat', 20, 0.012, -26.6, 6.0, 0.8, 0, 'floor');
}

/** Serwerownia: szafy chłodzone przy ścianie zachodniej z fioletową łuną, korytko kablowe pod stropem. */
function server(L) {
  for (const z of [16.2, 22.6]) {
    prop(L, 'lab_cryo_server_rack', 8.52, 0, z, Q);
    glow(L, 'radial', 8.01, 1.6, z, 2.2, 2.6, Q, C.violet, 0.3);
  }
  // Spód podciągów stropu na 3,68 m (podciągi co 3,5 m w osi X).
  decor(L, 'fus_overhead_cable_tray', 12.5, 3.68 - 0.85, 19.4);
}

/** Jadłodajnia: miski i kubki przed jedzącymi, tablica z menu i kartka z zupą dnia. */
function canteen(L) {
  for (const [x, z] of [
    [-30.6, -24.95],
    [-29.4, -24.25],
    [-24.0, -20.15],
    [-24.8, -19.45],
  ]) {
    item(L, x, 1.0, z, 0.2, 0.07, 0.2, 'plaster');
    item(L, x + 0.28, 1.0, z, 0.08, 0.1, 0.08, 'hivis');
  }
  decal(L, 'targ_menu_board', -33.99, 2.0, -21.5, 1.2, 1.5, Q, 'wall');
  decal(L, 'targ_ee_zupa', -32.6, 1.5, -29.98, 0.8, 1.0, 0, 'wall');
}

/**
 * Ściana zaginionych: dziesiątki zdjęć, znicze także na posadzce, kapliczka w kącie,
 * ciepła łuna świec na ścianie.
 */
function memorial(L) {
  let k = 0;
  for (let n = 0; n < 12; n++) {
    const x = -11.55 + n * 0.62 + (n % 3) * 0.05;
    photo(L, x, 1.0 + (n % 2) * 0.12, 31.985, PI, k++);
    if (n % 3 !== 1) photo(L, x + 0.22, 2.3 + (n % 3) * 0.08, 31.985, PI, k++);
  }
  for (let n = 0; n < 5; n++) {
    photo(L, -11.985, 1.3 + (n % 2) * 0.26, 29.0 + n * 0.5, Q, k++);
    photo(L, -4.015, 1.4 + ((n + 1) % 2) * 0.24, 29.0 + n * 0.5, -Q, k++);
  }
  decor(L, 'met_shrine_candles', -11.0, 0, 30.6);
  decor(L, 'met_shrine_candles', -5.0, 0, 30.6);
  prop(L, 'bw_targ_shrine', -11.5, 0, 28.9, Q);
  glow(L, 'radial', -8, 0.9, 31.99, 7.4, 2.0, PI, C.amber, 0.38);
  glow(L, 'up', -8, 1.9, 31.99, 7.0, 1.4, PI, C.amber, 0.2);
  decal(L, 'note_object_07', -6.2, 0.012, 30.2, 0.4, 0.4, 0.3, 'floor');
  decal(L, 'targ_ee_origami', -10.3, 1.75, 31.98, 0.5, 0.5, PI, 'wall');
  decal(L, 'med_card_tymon', -5.9, 1.75, 31.98, 0.62, 0.42, PI, 'wall');
  decal(L, 'med_scratch_ida', -8.0, 0.75, 31.98, 1.2, 0.24, PI, 'wall');
  decal(L, 'note_intern_locker13', -11.985, 1.85, 30.4, 0.6, 0.32, Q, 'wall');
}
