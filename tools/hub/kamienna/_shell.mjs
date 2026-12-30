// Bryły kryjówki: Kuźnia, śluza, hala, sale (docs/maps/hideout-noir-plan.md, „Układ”).
import {
  Q,
  PI,
  R,
  Y,
  box,
  collider,
  decor,
  mblock,
  column,
  railBars,
  ramp,
  room,
  slab,
  steelwork,
  wallX,
  wallZ,
} from './_kit.mjs';

/** Sypialnia na antresoli: trzy piętrowe prycze prostopadle do ściany, wezgłowia przy murze. */
/** Przerwa w barierce kładki przy podwieszonym wagonie. */
export const TRAM_GAP = { z0: -3.3, z1: -2 };
export const BUNKS = [17.1, 18.75, 20.4];
export const BUNK_Z = -11.86;
/** Balkon pośrodku kładki, na zachód od niej. */
export const BALCONY = { x0: 1.95, x1: 5, z0: -2.3, z1: 2.3 };
/** Łóżko dzieci pod schodami na galerię (głowy przy murze). */
export const KIDS_BED = { x: 15.6, z: 11.95 };
export const HALL = R(-28, 28, -13, 13);
export const FORGE = R(-50, -34, -9, 9);
export const LOCK = R(-34, -28, -5, 5);
export const BAR = R(-13, 4, -23, -14);
export const SERVER = R(-2, 12, 14, 22);
export const PUMPS = R(18, 27, 14, 22);
export const MEMORIAL = R(-24, -18, 14, 19);
/** Czerpnia Seweryna za ścianą zaginionych: wejście przez jej zachodnią ścianę (`_mentor.mjs`). */
export const CELL = R(-32, -24.6, 14.4, 20.8);
export const CELL_DOOR = { z0: 14.9, z1: 16.3, top: 2.4 };
/** Lecznica Zofii: jedyne drzwi z peronu 2, między straganem Tadka a kasą. */
export const CLINIC = R(-15, -3.2, 14, 21);
export const CLINIC_DOOR = { x0: -6.4, x1: -4.6, top: 2.8 };
/** Magazyn za tablicą misji: jedyne drzwi z peronu 1, tuż przy pomoście od bramy. */
export const STORE = R(-28, -15, -23.6, -14);
export const STORE_DOOR = { x0: -27.7, x1: -25.4, top: 2.6 };
/** Sypialnia za domami z kontenerów, drzwi między ostatnim domem a poligonem. */
export const DORM = R(6.4, 22.4, -22.6, -14);
export const DORM_DOOR = { x0: 17.3, x1: 19.1, top: 2.5 };
export const TRAIN_Z = 4.5;
export const TRAIN_X = [-7.25, 7, 21.25];
/** Pomost nad kanałem przy bramie; dalej na wschód zaczyna się woda. */
export const BRIDGE_X = -25;
export const DECK = { x0: 4, x1: 24, z0: -13, z1: -8 };
export const FOOTBRIDGE = { x0: 5, x1: 7 };
export const GALLERY_S = R(3, 11, 10, 13);
export const HALL_BOX = {
  min: { x: -28, y: -1.6, z: -13 },
  max: { x: 28, y: 14, z: 13 },
};
const DARK = 'kz_block_wall';
/** Brama i okna do Kamiennej Dolnej w południowej ścianie Kuźni (`_dolna.mjs`); ta sama dziura w obu murach. */
// Otwory bram są o 3 mm szersze od ościeżnic: wspólna płaszczyzna migotałaby.
export const DOLNA_GATE = { x: -47.2, half: 2.103, top: 4.103 };
export const DOLNA_WINDOWS = {
  x: [-42.7, -39.25, -35.8],
  w: 3.4,
  y0: 1.2,
  y1: 3.5,
};
/** Schody kurierów z Dolnej wychodzą w południowej ścianie śluzy. */
export const DOLNA_SHAFT = { x0: -31, x1: -29.2, top: 2.6 };
/** Osie filarów nawy (x); arkady co 8 m między nimi. */
export const PIERS_X = [-20, -12, -4, 4, 12, 20];
export const PIER_Z = 6.9;
const TILE_TOP = 2.4;
const up = { ceiling: true };

export function buildShell(L) {
  forge(L);
  lock(L);
  hall(L);
  canal(L);
  train(L);
  mezzanine(L);
  footbridge(L);
  portal(L);
  rooms(L);
}

function forge(L) {
  const r = FORGE;
  slab(L, r, -0.4, 0, 'kz_forge_floor');
  wallX(L, r.x0 - 0.4, r.x1 + 0.4, r.z0 - 0.4, r.z0, 0, 8, DARK);
  const [g, w] = [DOLNA_GATE, DOLNA_WINDOWS];
  wallX(L, r.x0 - 0.4, r.x1 + 0.4, r.z1, r.z1 + 0.4, 0, 8, DARK, [
    { a: g.x - g.half, b: g.x + g.half, top: g.top },
    ...w.x.map((x) => ({ a: x - w.w / 2, b: x + w.w / 2, top: w.y1 })),
  ]);
  for (const x of w.x)
    box(L, x - w.w / 2, x + w.w / 2, 0, w.y0, r.z1, r.z1 + 0.4, DARK);
  wallZ(L, r.z0, r.z1, r.x0 - 0.4, r.x0, 0, 8, DARK);
  wallZ(L, r.z0, r.z1, r.x1, r.x1 + 0.4, 0, 8, DARK, [
    { a: -4.003, b: 4.003, top: 5.003 },
  ]);
  slab(L, r, 8, 8.3, DARK, up);
  for (const x of [-46, -42, -38])
    box(L, x - 0.2, x + 0.2, 7.4, 8, r.z0, r.z1, 'rust', up);
  // Galeria techniczna: tylko widok i niski strop nad stanowiskami.
  for (const s of [-1, 1]) {
    const z = s * 8;
    box(L, r.x0, r.x1, 4.2, 4.4, z - 1, z + 1, 'tread_plate');
    railBars(L, 'x', r.x0, r.x1, 4.4, s * 7.05);
    for (const x of [-49.5, -40.5, -34.4])
      column(L, x, s * 7.1, 4.2, s < 0 ? 0 : PI);
  }
}

function lock(L) {
  const r = LOCK;
  slab(L, R(r.x0, r.x1, r.z0, r.z1), -0.4, 0, 'kz_wet_floor');
  wallX(L, r.x0 + 0.4, r.x1 - 1, r.z0 - 0.4, r.z0, 0, 5.4, DARK);
  const d = DOLNA_SHAFT;
  wallX(L, r.x0 + 0.4, r.x1 - 1, r.z1, r.z1 + 0.4, 0, 5.4, DARK, [
    { a: d.x0, b: d.x1, top: d.top },
  ]);
  slab(L, R(r.x0, r.x1 - 1, r.z0, r.z1), 5.4, 5.7, DARK, up);
}

function hall(L) {
  const { x0, x1 } = HALL;
  // Perony, ich lica i krawędzie.
  for (const s of [-1, 1]) {
    slab(
      L,
      s < 0 ? R(x0, x1, -13, -7) : R(x0, x1, 7, 13),
      Y.pit,
      0,
      'kz_platform_paver',
    );
    box(L, x0, x1, Y.pit, -0.3, s < 0 ? -7 : 6, s < 0 ? -6 : 7, DARK);
    for (let x = x0 + 2, i = 0; x < x1; x += 4, i++)
      // Co czwarty odcinek jest wyszczerbiony, na każdym peronie w innym miejscu.
      mblock(
        L,
        i % 4 === (s < 0 ? 1 : 3)
          ? 'kz_platform_edge_worn'
          : 'kz_platform_edge',
        x,
        -0.3,
        s * 6.5,
        4,
        0.3,
        1,
        {
          yaw: s < 0 ? 0 : PI,
          material: 'met_platform_edge_strip',
          // Mostek dochodzi do tego odcinka: audyt liczy odtąd perony i sale do grywalnej podłogi.
          ...(i === 0 && { walkable: true }),
        },
      );
  }
  const top = 9.4;
  // Dolny pas to stara okładzina stacji, wyżej goły beton.
  const north = [
    { a: -9.5, b: -6.5, top: 3 },
    ...[STORE_DOOR, DORM_DOOR].map((d) => ({ a: d.x0, b: d.x1, top: d.top })),
  ];
  const south = [
    { a: -23, b: -19, top: 3.2 },
    { a: CLINIC_DOOR.x0, b: CLINIC_DOOR.x1, top: CLINIC_DOOR.top },
    { a: 1, b: 4, top: 3 },
    { a: 22, b: 24, top: 2.8 },
  ];
  wallX(L, x0, x1, -14, -13, 0, TILE_TOP, 'met_wall_tile_green', north);
  wallX(L, x0, x1, -14, -13, TILE_TOP, top, DARK, north);
  wallX(L, x0, x1, 13, 14, 0, TILE_TOP, 'kz_clinic_tile', south);
  wallX(L, x0, x1, 13, 14, TILE_TOP, top, DARK, south);
  for (const [a, b, z0, z1] of [
    [-10, -6, -14, -13],
    [-23, -19, 13, 14],
    [CLINIC_DOOR.x0, CLINIC_DOOR.x1, 13, 14],
    [1, 4, 13, 14],
    [22, 24, 13, 14],
    [STORE_DOOR.x0, STORE_DOOR.x1, -14, -13],
    [DORM_DOOR.x0, DORM_DOOR.x1, -14, -13],
  ])
    slab(L, R(a, b, z0, z1), -0.4, 0, DARK);
  wallZ(L, -14, 14, x0 - 1, x0, 0, 15.5, DARK, [
    { a: -4.003, b: 4.003, top: 5.003 },
  ]);
  wallZ(L, -14, 14, x1, x1 + 1, Y.pit, 15.5, DARK, [{ a: -6, b: 6, top: 2.6 }]);
  slab(L, R(x0, x1, -14, 14), 15.2, 15.5, DARK, up);
  // Nawa: filary nad krawędziami peronów, arkady wzdłuż torów i ściany z łukami w poprzek hali.
  for (const x of PIERS_X) {
    mblock(L, 'kz_diaphragm', x, 9, 0, 1.2, 6.12, 26, {
      ...up,
      material: DARK,
    });
    for (const s of [-1, 1]) {
      mblock(L, 'kz_pier', x, 0, s * PIER_Z, 1.1, 9, 1.1, {
        yaw: s < 0 ? PI : 0,
        material: DARK,
      });
      box(
        L,
        x - 0.45,
        x + 0.45,
        0,
        9,
        s < 0 ? -13 : 12.65,
        s < 0 ? -12.65 : 13,
        DARK,
      );
    }
  }
  for (let x = -24; x <= 24; x += 8) {
    mblock(L, 'kz_vault', x, 9, 0, 8, 6.12, 26, { ...up, material: DARK });
    for (const s of [-1, 1])
      mblock(L, 'kz_arcade', x, 9, s * PIER_Z, 8, 5, 1.24, {
        ...up,
        material: DARK,
      });
  }
}

function canal(L) {
  slab(L, R(-29, 34, -6, 6), Y.pit - 0.4, Y.pit, 'met_ballast');
  for (const z of [-3.5, TRAIN_Z])
    for (let x = -22; x <= 32; x += 4) decor(L, 'kz_track', x, Y.pit, z);
  // Pomost od bramy: łączy śluzę z oboma peronami.
  slab(L, R(-28, BRIDGE_X, -6, 6), -0.4, 0, 'tread_plate');
  collider(L, BRIDGE_X - 0.06, BRIDGE_X, 0, 1.1, -5.9, 5.9);
  railBars(L, 'z', -5.9, 5.9, 0, BRIDGE_X - 0.03);
  // Dwa zejścia do wody: wyjście z kanału w kryjówce, a w M15 droga wrogów z tunelu na perony.
  for (const [edge, foot, z] of [
    [23.6, 26.6, -5.2],
    [-20.2, -17.2, 5.2],
  ]) {
    const back = edge - 2;
    const side = z < 0 ? z + 0.75 : z - 0.75;
    slab(L, R(back, edge, z - 0.75, z + 0.75), -0.3, 0, 'tread_plate');
    ramp(L, 'x', edge, 0, foot, Y.pit, z, 1.5);
    railBars(L, 'x', back, edge, 0, side);
    collider(L, back, edge, 0, 1.1, side - 0.03, side + 0.03);
    for (const x of [back + 0.1, edge - 0.1])
      box(L, x - 0.08, x + 0.08, Y.pit, -0.3, side - 0.08, side + 0.08, 'rust');
  }
  for (const z of [-4, 0, 4])
    box(L, -26.8, -26.4, Y.pit, -0.4, z - 0.2, z + 0.2, 'rust');
}

function train(L) {
  // Pierwszy wagon ma wnętrze (`_home.mjs`).
  for (const x of TRAIN_X.slice(1)) {
    decor(L, 'kz_wagon', x, Y.rail, TRAIN_Z, PI);
    collider(L, x - 6.75, x + 6.75, Y.rail, 2.3, TRAIN_Z - 1.4, TRAIN_Z + 1.4);
  }
  decor(L, 'kz_wagon_cab', -14.99, Y.rail, TRAIN_Z, -Q);
  collider(L, -15.98, -14, Y.rail, 2.3, TRAIN_Z - 1.4, TRAIN_Z + 1.4);
}

function mezzanine(L) {
  const { x0, x1, z0, z1 } = DECK;
  const y = Y.gallery;
  box(L, x0, x1, y - 0.25, y, z0, z1, 'kz_floor_mesh', { walkable: true });
  box(L, x0, x1, y - 0.5, y - 0.25, z1 - 0.25, z1, 'rust');
  for (const x of [4.2, 10.5, 16.5]) column(L, x, z1 - 0.2, 5.25);
  // Ostatni słup cofnięty: nie zasłania poligonu ani szyldu.
  column(L, 21.4, -10.4, 5.25);
  // Barierka z przerwą na kładkę.
  for (const [a, b] of [
    [x0, FOOTBRIDGE.x0],
    [FOOTBRIDGE.x1, x1],
  ]) {
    collider(L, a, b, y, y + 1.1, z1 - 0.08, z1);
    railBars(L, 'x', a, b, y, z1 - 0.04);
  }
  collider(L, x1 - 0.08, x1, y, y + 1.1, z0, z1);
  railBars(L, 'z', z0, z1 - 0.3, y, x1 - 0.04);
  collider(L, x0, x0 + 0.08, y, y + 1.1, -10.5, z1);
  railBars(L, 'z', -10.5, z1 - 0.3, y, x0 + 0.04);
  decor(L, 'kz_stairs', x0 - 4.22, 0, -11.5, Q);
  ramp(L, 'x', x0 - 8.7, 0, x0, y, -11.5, 1.8, { visible: false });
  // Kontenery pod pomostem: dwa piętra domów, za nimi magazyn.
  for (const [x, low, high] of [
    [-15.5, 'navy', 'ochre'],
    [7.4, 'navy', 'ochre'],
    [13.8, 'graphite', 'navy'],
  ])
    [low, high].forEach((tone, i) =>
      mblock(L, `kz_container_${tone}`, x, i * 2.6, -11.7, 6.06, 2.59, 2.44, {
        material: 'corrugated',
      }),
    );
}

function footbridge(L) {
  const { x0, x1 } = FOOTBRIDGE;
  const y = Y.gallery;
  box(L, x0, x1, y - 0.25, y, DECK.z1, GALLERY_S.z0, 'kz_floor_mesh', {
    walkable: true,
  });
  // Wschodnia ma przerwę na mostek do wagonu (`_tram.mjs`).
  railBars(L, 'z', DECK.z1, TRAM_GAP.z0, y, x1 - 0.03);
  railBars(L, 'z', TRAM_GAP.z1, GALLERY_S.z0, y, x1 - 0.03);
  // Zachodnia barierka ma przerwę na balkon.
  const b = BALCONY;
  railBars(L, 'z', DECK.z1, b.z0, y, x0 + 0.03);
  railBars(L, 'z', b.z1, GALLERY_S.z0, y, x0 + 0.03);
  box(L, b.x0, x0, y - 0.25, y, b.z0, b.z1, 'kz_floor_mesh', {
    walkable: true,
  });
  for (const z of [b.z0, b.z1 - 0.12])
    box(L, b.x0, x0, y - 0.45, y - 0.25, z, z + 0.12, 'rust');
  box(L, b.x0, b.x0 + 0.12, y - 0.45, y - 0.25, b.z0, b.z1, 'rust');
  for (const z of [-6.6, 6.6])
    for (const x of [x0 + 0.1, x1 - 0.1]) column(L, x, z, 5.25, Q);
  const g = GALLERY_S;
  slab(L, g, y - 0.25, y, 'kz_floor_mesh', { walkable: true });
  for (const [a, b] of [
    [g.x0, x0],
    [x1, g.x1],
  ]) {
    collider(L, a, b, y, y + 1.1, g.z0, g.z0 + 0.08);
    railBars(L, 'x', a, b, y, g.z0 + 0.04);
  }
  collider(L, g.x0, g.x0 + 0.08, y, y + 1.1, g.z0, g.z1);
  railBars(L, 'z', g.z0 + 0.3, g.z1, y, g.x0 + 0.04);
  for (const x of [g.x0 + 0.15, g.x1 - 0.15]) column(L, x, 10.17, 5.25, PI);
  decor(L, 'kz_stairs', g.x1 + 4.22, 0, 11.5, -Q);
  ramp(L, 'x', g.x1, y, g.x1 + 8.7, 0, 11.5, 1.8, { visible: false });
}

function portal(L) {
  for (const z of [-3.5, 3.5])
    decor(L, 'kz_tunnel_portal', 27.5, Y.pit, z, -Q, { scale: 0.75 });
  for (const z of [-0.8, 0.8])
    collider(L, 26.86, 28.14, Y.pit, 2.4, z - 0.32, z + 0.32);
  box(L, 29, 34, Y.pit, 2.8, -6.4, -6, DARK);
  box(L, 29, 34, Y.pit, 2.8, 6, 6.4, DARK);
  box(L, 29, 34, 2.4, 2.8, -6.4, 6.4, DARK);
  box(L, 34, 34.4, Y.pit, 2.8, -6.4, 6.4, DARK);
}

function rooms(L) {
  const common = {
    floor: 'kz_wet_floor',
    wall: DARK,
    ceilMat: DARK,
    strip: false,
  };
  room(L, BAR, {
    ...common,
    floor: 'kz_bar_floor',
    wall: 'kz_wagon_panel',
    h: 3,
    skip: ['s'],
  });
  room(L, SERVER, { ...common, wall: 'kz_patch_plate', h: 3.4, skip: ['n'] });
  room(L, PUMPS, { ...common, floor: 'kz_pump_floor', h: 3.4, skip: ['n'] });
  room(L, MEMORIAL, {
    ...common,
    floor: 'kz_memorial_floor',
    h: 3.4,
    beams: 1,
    skip: ['n'],
    doors: {
      w: [
        {
          at: (CELL_DOOR.z0 + CELL_DOOR.z1) / 2,
          w: CELL_DOOR.z1 - CELL_DOOR.z0,
          h: CELL_DOOR.top,
        },
      ],
    },
  });
  room(L, CLINIC, {
    ...common,
    floor: 'kz_clinic_floor',
    wall: 'kz_clinic_tile',
    h: 3.4,
    skip: ['n'],
  });
  room(L, STORE, {
    ...common,
    floor: 'kz_forge_floor',
    wall: 'kz_patch_plate',
    h: 3.8,
    skip: ['s'],
  });
  room(L, DORM, {
    ...common,
    floor: 'scaffold_planks',
    wall: 'brk_dorm_wall',
    h: 3.3,
    skip: ['s'],
  });
  steelwork(L, BAR, 'n', 3);
  steelwork(L, BAR, 'w', 3);
  steelwork(L, BAR, 'e', 3);
  steelwork(L, BAR, 's', 3, [[-10, -6]]);
  for (const side of ['w', 'e', 's']) {
    steelwork(L, SERVER, side, 3.4);
    steelwork(L, PUMPS, side, 3.4);
  }
  steelwork(L, FORGE, 'n', 4.2);
  steelwork(L, FORGE, 's', 4.2, [[FORGE.x0, FORGE.x1]]);
  steelwork(L, FORGE, 'w', 4.2, [[-2.4, 2.4]]);
  steelwork(L, FORGE, 'e', 4.2, [[-5.8, 5.8]]);
}
