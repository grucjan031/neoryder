// Kamienna Dolna: druga stacja pod Kuźnią (docs/maps/hideout.md, „Kamienna Dolna”). Hala, taras, tunel i trzy sale.
// Meble dolnego poziomu układa się przy podłodze y = 0, a `sink` opuszcza całość o DEPTH.
import {
  C,
  PI,
  Q,
  R,
  box,
  cord,
  ceiling,
  collider,
  decal,
  decor,
  fireBarrel,
  furn,
  fx,
  glow,
  hangLamp,
  hangLantern,
  light,
  neonText,
  panel,
  railBars,
  ramp,
  slab,
  slopeBox,
  wallX,
  wallZ,
  createLayout,
} from './_kit.mjs';
import { readFileSync } from 'node:fs';
import { DOLNA_GATE, DOLNA_SHAFT, DOLNA_WINDOWS, LOCK } from './_shell.mjs';

export const FLOOR = -4.8;
const PIT = -6.4;
/** Hala; oś x = −47,2 to oś bramy, schodów i mapy. */
export const DOL = R(-60.2, -34.2, 9.8, 63.8);
export const AXIS = DOLNA_GATE.x;
export const TERRACE_Z = 13.8;
export const STAIRS = { x0: AXIS - 2.7, x1: AXIS + 2.7, z0: 13.8, z1: 22.2 };
/** Niecka toru: skład pancerny stoi wzdłuż zachodniej ściany. */
export const TRACK = { x: -57.95, edge: -56.2, z0: 22 };
export const HOSPITAL = R(-33.8, -21, 25, 37);
export const PRESS = R(-33.8, -22.4, 39, 49);
export const ARMORY = R(-33.8, -22.4, 51, 62);
const DOORS = {
  shaft: { a: 13.6, b: 15.4, h: 2.5 },
  hospital: { a: 33.2, b: 35.6, h: 2.7 },
  press: { a: 42.9, b: 45.3, h: 2.7 },
  armory: { a: 55.3, b: 57.7, h: 2.7 },
};
/** Podest sztabu. */
export const DAIS = { ...R(-54.8, -38, 52.8, 63.8), h: 0.4 };
/** Schody kurierów: z hali pod śluzę i w górę, wprost do przejścia na perony. */
const SHAFT = { ...DOLNA_SHAFT, bottom: 13.5, end: 15.5 };
const VAULT_Y = 1;
/** Elipsa sklepienia `dol_vault` (połowa rozpiętości i wysokość, jak w skrypcie modelu). */
const VAULT = { span: 13, rise: 7.9 };
const BAYS = Array.from({ length: 9 }, (_, i) => DOL.z0 + 3 + i * 6);
const WALL = 'mtr_concrete';
const LOW = 'kz_block_wall';
const HALL_FLOOR = 'dol_hall_paver';
const up = { ceiling: true };

const MAP = JSON.parse(
  readFileSync(
    new URL('../../textures/dolna-map.json', import.meta.url),
    'utf8',
  ),
);

/** Kamera w Dolnej albo przy oknach Kuźni. */
const SEEN = { x0: DOL.x0, x1: DOL.x1, z0: 5, z1: DOL.z1 };
/** Wewnątrz sal bocznych: z sali i z hali przed drzwiami. */
const seenIn = (r) => ({ x0: r.x0 - 9, x1: r.x1, z0: r.z0, z1: r.z1 });

/** Buduje przy podłodze y = 0 i opuszcza wszystko na dolny poziom. */
export function sink(L, build, depth = FLOOR) {
  const T = { ...createLayout(), screens: [], flyers: [], sounds: [] };
  build(T);
  const drop = (p) => {
    p.y = Math.round((p.y + depth) * 1000) / 1000;
  };
  for (const key of [
    'blocks',
    'decor',
    'lights',
    'signs',
    'panels',
    'decals',
    'neonTexts',
    'ambientFx',
    'setPieces',
    'fires',
    'screens',
    'sounds',
  ])
    for (const e of T[key]) {
      drop(e.position);
      L[key]?.push(e);
    }
  for (const f of T.flyers) {
    drop(f.center);
    L.flyers.push(f);
  }
  for (const p of T.props) {
    drop(p.focus.position);
    if (p.sit) drop(p.sit.position);
    L.props.push(p);
  }
  for (const n of T.npcs) {
    n.position.y = Math.round(((n.position.y ?? 0) + depth) * 1000) / 1000;
    for (const p of n.route?.points ?? [])
      p.y = Math.round(((p.y ?? 0) + depth) * 1000) / 1000;
    L.npcs.push(n);
  }
}

/** Światło hali: liczy się tylko dla oka w Dolnej (albo w oknach Kuźni). */
const lamp = (L, x, y, z, color, power, range, opts = {}) =>
  light(L, x, y, z, color, power, range, {
    floorY: FLOOR,
    visibleFrom: SEEN,
    ...opts,
  });

export function buildDolnaShell(L) {
  hall(L);
  terrace(L);
  stairs(L);
  shaft(L);
  for (const [r, door, floor, wall] of [
    [HOSPITAL, DOORS.hospital, 'kz_clinic_floor', 'run9_tile_moss'],
    [PRESS, DOORS.press, 'ech_boards', 'run1_wall_sheet'],
    [ARMORY, DOORS.armory, 'brk_parade_floor', 'lab_bunker_concrete'],
  ])
    cellar(L, r, door, floor, wall);
}

function hall(L) {
  const { x0, x1, z0, z1 } = DOL;
  // Posadzka: od krawędzi peronu na wschód cała, przed torem do kozła oporowego.
  slab(L, R(TRACK.edge, x1, z0, z1), FLOOR - 0.4, FLOOR, HALL_FLOOR, {
    walkable: true,
  });
  slab(L, R(x0, TRACK.edge, z0, TRACK.z0), FLOOR - 0.4, FLOOR, HALL_FLOOR, {
    walkable: true,
  });
  slab(L, R(x0, TRACK.edge, TRACK.z0, z1), PIT - 0.4, PIT, 'met_ballast');
  box(L, TRACK.edge, TRACK.edge + 0.4, PIT, FLOOR - 0.4, TRACK.z0, z1, LOW);
  box(L, x0, TRACK.edge, PIT, FLOOR - 0.4, TRACK.z0 - 0.4, TRACK.z0, LOW);
  // Północ: mur pod tarasem i wyżej ściana z bramą i oknami w linii Kuźni.
  // 2 cm pod posadzką progu, bo lica w jednej płaszczyźnie migotałyby w bramie.
  box(L, x0 - 0.4, x1 + 0.4, FLOOR - 0.4, -0.02, z0 - 0.4, z0, LOW);
  const g = DOLNA_GATE;
  wallX(L, x0 - 0.4, x1 + 0.4, z0 - 0.4, z0, 0, 9.3, WALL, [
    { a: g.x - g.half, b: g.x + g.half, top: g.top },
    ...DOLNA_WINDOWS.x.map((x) => ({
      a: x - DOLNA_WINDOWS.w / 2,
      b: x + DOLNA_WINDOWS.w / 2,
      top: DOLNA_WINDOWS.y1,
    })),
  ]);
  for (const x of DOLNA_WINDOWS.x) {
    const [a, b] = [x - DOLNA_WINDOWS.w / 2, x + DOLNA_WINDOWS.w / 2];
    box(L, a, b, 0, DOLNA_WINDOWS.y0, z0 - 0.4, z0, WALL);
  }
  wallX(L, x0 - 0.4, x1 + 0.4, z1, z1 + 0.4, PIT - 0.4, 9.3, LOW);
  box(L, x0 - 0.4, x0, PIT - 0.4, VAULT_Y + 0.4, z0, z1, LOW);
  wallZ(
    L,
    z0,
    z1,
    x1,
    x1 + 0.4,
    FLOOR - 0.4,
    VAULT_Y + 0.4,
    LOW,
    Object.values(DOORS).map(({ a, b, h }) => ({ a, b, top: FLOOR + h })),
  );
  for (const { a, b } of Object.values(DOORS))
    box(L, x1, x1 + 0.4, FLOOR - 0.4, FLOOR, a, b, HALL_FLOOR, {
      walkable: true,
    });
  vaultColliders(L);
  for (const z of BAYS) {
    decor(L, 'dol_vault', AXIS, VAULT_Y, z, 0, { ceiling: true });
    // Filar pod żebrem i opaska świetlna: rytm, po którym widać długość hali.
    for (const s of [-1, 1]) {
      const x = s < 0 ? x0 + 0.22 : x1 - 0.22;
      const onDoor = Object.values(DOORS).some(
        ({ a, b }) => s > 0 && z > a - 0.4 && z < b + 0.4,
      );
      if (onDoor) continue;
      const base = s < 0 && z > TRACK.z0 ? PIT : FLOOR;
      box(
        L,
        x - 0.22,
        x + 0.22,
        base,
        VAULT_Y + 0.4,
        z - 0.3,
        z + 0.3,
        'metal',
      );
    }
  }
  dado(L);
  // Tor i skład.
  for (let z = TRACK.z0 + 2; z < z1 - 1; z += 4)
    decor(L, 'kz_track', TRACK.x, PIT, z, Q);
  furn(L, 'kz_track_buffer', TRACK.x, PIT + 0.1, TRACK.z0 + 1.2, 0, { fit: true });
  const rail = PIT + 0.3;
  for (const z of [32.2, 45.75]) {
    decor(L, 'kz_wagon', TRACK.x, rail, z, Q);
    collider(
      L,
      TRACK.x - 1.75,
      TRACK.x + (z === 32.2 ? 1.82 : 1.4),
      rail,
      rail + 4.2,
      z - 6.75,
      z + 6.75,
    );
  }
  decor(L, 'dol_armor', TRACK.x, rail, 32.2, Q);
  collider(L, TRACK.x - 1.3, TRACK.x + 1.3, rail + 4.2, rail + 5.2, 26, 38.4);
  decor(L, 'kz_wagon_cab', TRACK.x, rail, 53.3, 0);
  // Do samej ściany: w szczelinie za kabiną dałoby się utknąć.
  collider(L, x0 + 0.05, TRACK.x + 1.39, rail, rail + 3.6, 52.5, 54.28);
  decor(L, 'dol_ram', TRACK.x, rail, 54.1, 0);
  collider(L, TRACK.x - 1.5, TRACK.x + 1.5, rail + 0.12, rail + 1.3, 54.28, 55.25);
  collider(L, TRACK.x - 1.4, TRACK.x + 1.4, rail + 1.3, rail + 2.3, 54.28, 54.7);
  // Czoło tunelu w południowej ścianie.
  box(L, x0 + 0.3, TRACK.edge - 0.5, PIT, -1.6, z1 - 0.06, z1 - 0.02, 'rubber');
  for (const x of [x0 + 0.2, TRACK.edge - 0.4])
    box(L, x - 0.15, x + 0.15, PIT, -1.3, z1 - 0.35, z1, 'hivis');
  box(L, x0 + 0.05, TRACK.edge - 0.25, -1.6, -1.2, z1 - 0.35, z1, 'hivis');
  // Krawędź peronu.
  box(
    L,
    TRACK.edge,
    TRACK.edge + 0.55,
    FLOOR,
    FLOOR + 0.02,
    TRACK.z0,
    z1,
    'hazard_stripes_worn',
  );
  L.rooms.push(
    {
      id: 'dolna',
      rect: R(x0 - 0.8, x1 + 0.45, 9.45, z1 + 1),
      parent: 'forge',
      door: { ...R(g.x - g.half - 0.1, -34, 8.9, 9.9), y1: 4.3 },
      openings: [
        { a: g.x - g.half, b: g.x + g.half, y0: 0, y1: g.top },
        ...DOLNA_WINDOWS.x.map((x) => ({
          a: x - DOLNA_WINDOWS.w / 2,
          b: x + DOLNA_WINDOWS.w / 2,
          y0: DOLNA_WINDOWS.y0,
          y1: DOLNA_WINDOWS.y1,
        })),
      ].map(({ a, b, y0, y1 }) => ({
        ...R(a - 0.05, b + 0.05, z0 - 0.4, z0),
        y0: y0 - 0.05,
        y1: y1 + 0.05,
      })),
      links: [
        {
          room: 'dolna_shaft',
          door: {
            ...R(x1 - 0.1, x1 + 0.6, DOORS.shaft.a - 0.1, DOORS.shaft.b + 0.1),
            y1: FLOOR + 2.8,
          },
        },
      ],
    },
    {
      id: 'dolna_shaft',
      parent: 'forge',
      rect: R(x1 + 0.4, SHAFT.x1 + 0.25, LOCK.z1 + 0.35, SHAFT.end + 0.25),
      door: {
        ...R(SHAFT.x0 - 0.1, SHAFT.x1 + 0.1, LOCK.z1 - 0.1, LOCK.z1 + 0.5),
        y1: 2.8,
      },
    },
  );
  L.zones.push(
    {
      id: 'dolna',
      label: 'Kamienna Dolna',
      rect: R(x0, x1, z0, z1),
      color: 'amber',
    },
    {
      id: 'dolna_hq',
      label: 'Sztab',
      rect: R(DAIS.x0, DAIS.x1, DAIS.z0, DAIS.z1),
      color: 'blue',
    },
    {
      id: 'dolna_camp',
      label: 'Obóz',
      rect: R(-44.4, x1, 24.4, 40),
      color: 'green',
    },
    {
      id: 'dolna_drill',
      label: 'Plac ćwiczeń',
      rect: R(-55, -40.4, 40.6, 51.6),
      color: 'white',
    },
    {
      id: 'dolna_train',
      label: 'Skład pancerny',
      rect: R(x0, TRACK.edge, TRACK.z0, z1),
      color: 'violet',
    },
    {
      id: 'dolna_shaft',
      label: 'Schody kurierów',
      rect: R(SHAFT.x0, SHAFT.x1, LOCK.z1, SHAFT.end),
      color: 'green',
    },
    {
      id: 'dolna_hospital',
      label: 'Szpital polowy',
      rect: HOSPITAL,
      color: 'white',
    },
    {
      id: 'dolna_press',
      label: 'Drukarnia i nadajnik',
      rect: PRESS,
      color: 'violet',
    },
    { id: 'dolna_armory', label: 'Zbrojownia', rect: ARMORY, color: 'blue' },
  );
}

/** Lamperia z zielonych kafli starej stacji: mur przestaje być jedną szarą płaszczyzną. */
function dado(L) {
  const { x0, x1, z0, z1 } = DOL;
  const h = FLOOR + 1.72;
  const strip = (a, b, face) => {
    const [xa, xb] = face < 0 ? [x0, x0 + 0.02] : [x1 - 0.02, x1];
    const [ca, cb] = face < 0 ? [x0, x0 + 0.05] : [x1 - 0.05, x1];
    box(L, xa, xb, FLOOR, h, a, b, 'met_wall_tile_green');
    box(L, ca, cb, h, h + 0.07, a, b, 'run9_tile_ochre');
  };
  strip(z0, z1, -1);
  let from = z0;
  for (const { a, b } of [...Object.values(DOORS), { a: z1, b: z1 }]) {
    if (a - 0.2 > from) strip(from, a - 0.2, 1);
    from = b + 0.2;
  }
  box(L, x0, x1, FLOOR, h, z0, z0 + 0.02, 'met_wall_tile_green');
  box(L, x0, x1, h, h + 0.07, z0, z0 + 0.05, 'run9_tile_ochre');
}

function terrace(L) {
  const { x0, x1, z0 } = DOL;
  slab(L, R(x0, x1, z0, TERRACE_Z), -0.3, 0, 'ech_boards', {
    walkable: true,
  });
  slab(L, R(AXIS - 2.1, AXIS + 2.1, z0 - 0.8, z0), -0.4, 0, 'kz_forge_floor', {
    walkable: true,
  });
  box(L, x0, x1, -0.62, -0.3, TERRACE_Z - 0.3, TERRACE_Z, 'metal');
  box(L, x0, STAIRS.x0, -0.5, -0.38, TERRACE_Z, TERRACE_Z + 0.03, 'neon_amber');
  box(L, STAIRS.x1, x1, -0.5, -0.38, TERRACE_Z, TERRACE_Z + 0.03, 'neon_amber');
  for (const x of [-55.2, -50.5, -43.9, -39])
    box(L, x - 0.16, x + 0.16, FLOOR, -0.3, 13.2, 13.52, 'metal');
  for (const x of [-57.5, -53, -41.5, -36.6])
    box(L, x - 0.1, x + 0.1, -0.55, -0.3, z0, TERRACE_Z - 0.3, 'rust');
  railBars(L, 'x', x0, STAIRS.x0, 0, TERRACE_Z - 0.1);
  railBars(L, 'x', STAIRS.x1, x1, 0, TERRACE_Z - 0.1);
  decor(L, 'dol_gate', AXIS, 0, z0, 0);
  for (const x of [AXIS - 2.2, AXIS + 2.2])
    collider(L, x - 0.21, x + 0.21, 0, 4.2, z0, z0 + 0.6);
  // Odsunięte skrzydła zajmują pas przy ścianie na zachód od bramy.
  collider(L, AXIS - 5.05, AXIS - 2.45, 0, 4, z0 + 0.6, z0 + 1.2);
  for (const x of DOLNA_WINDOWS.x) {
    decor(L, 'dol_window', x, DOLNA_WINDOWS.y0, z0 - 0.4, 0);
    // Szyby nie przepuszczają ani ludzi, ani kul.
    collider(
      L,
      x - DOLNA_WINDOWS.w / 2,
      x + DOLNA_WINDOWS.w / 2,
      DOLNA_WINDOWS.y0,
      DOLNA_WINDOWS.y1,
      z0 - 0.45,
      z0 - 0.35,
    );
  }
}

function stairs(L) {
  const { x0, x1, z0, z1 } = STAIRS;
  const zc = (z0 + z1) / 2;
  // Model rośnie ku +Z, więc na schody w dół staje obrócony.
  decor(L, 'dol_stairs', AXIS, FLOOR, zc, PI);
  ramp(L, 'z', z0, 0, z1, FLOOR, AXIS, x1 - x0 - 0.4, {
    visible: false,
    thickness: 0.2,
  });
  for (const x of [x0 + 0.1, x1 - 0.1])
    slopeBox(L, x - 0.1, x + 0.1, z0, 0.35, z1, FLOOR + 0.35, 1.4, 'metal', {
      visible: false,
    });
  slopeBox(
    L,
    AXIS - 0.04,
    AXIS + 0.04,
    z0 + 0.2,
    0.5,
    z1 - 0.2,
    FLOOR + 0.6,
    0.9,
    'metal',
    { visible: false },
  );
  // Pod biegiem jest skład; niski koniec zamyka blacha, cofnięta za policzki schodów.
  for (const [x, inner] of [
    [x0 + 0.15, x0 + 0.1],
    [x1 - 0.15, x1 - 0.1],
  ]) {
    // Skośny pas pod policzkiem domyka trójkąty między stopniami blachy a biegiem.
    const y = (z) => ((z1 - z) / (z1 - z0)) * -FLOOR + FLOOR - 0.55;
    const [za, zb] = [z0 + 3.5, z1 - 0.82];
    slopeBox(
      L,
      inner - 0.02,
      inner + 0.02,
      za,
      y(za),
      zb,
      y(zb),
      0.95,
      'kz_patch_plate',
    );
    for (let i = 0; i < 8; i++) {
      const a = z0 + 3.8 + i * 0.575;
      const h = y(a) - FLOOR - 0.06;
      if (h > 0.25)
        box(
          L,
          x - 0.02,
          x + 0.02,
          FLOOR,
          FLOOR + h,
          a,
          a + 0.575,
          'kz_patch_plate',
        );
    }
  }
  box(
    L,
    x0 + 0.06,
    x1 - 0.06,
    FLOOR,
    FLOOR + 2.1,
    z0 + 3.8,
    z0 + 3.9,
    'kz_patch_plate',
  );
  collider(L, x0 + 0.06, x1 - 0.06, FLOOR, FLOOR + 1.6, z0 + 3.9, z1 - 3.2);
  collider(L, x0 + 0.06, x1 - 0.06, FLOOR, FLOOR + 0.8, z1 - 3.2, z1 - 1.8);
}

function shaft(L) {
  const { x0, x1, bottom, end } = SHAFT;
  const W = LOW;
  const west = DOL.x1 + 0.4;
  const top = LOCK.z1 + 0.4;
  // Podest przy śluzie, bieg w dół na południe, korytarz na zachód do hali.
  slab(L, R(x0, x1, LOCK.z1, top + 1), -0.4, 0, 'kz_floor_mesh', {
    walkable: true,
  });
  ramp(L, 'z', top + 1, 0, bottom, FLOOR, (x0 + x1) / 2, x1 - x0, {
    material: 'brk_tread',
  });
  slab(L, R(west, x1, bottom, end), FLOOR - 0.4, FLOOR, 'kz_floor_mesh', {
    walkable: true,
  });
  box(L, x0 - 0.2, x0, FLOOR - 0.4, 2.8, top, bottom, W);
  box(L, west, x0 - 0.2, FLOOR - 0.4, FLOOR + 2.9, bottom - 0.2, bottom, W);
  box(L, west, x1 + 0.2, FLOOR - 0.4, FLOOR + 2.9, end, end + 0.2, W);
  // Strop schodzi za biegiem trzema stopniami.
  const steps = [
    [top, 9, 2.6],
    [9, 12.2, 0.3],
    [12.2, end, FLOOR + 2.7],
  ];
  for (const [a, b, y] of steps) {
    slab(L, R(x0, x1, a, b), y, y + 0.2, W, up);
    box(L, x1, x1 + 0.2, FLOOR - 0.4, y + 0.2, a, b, W);
  }
  slab(L, R(west, x0, bottom, end), FLOOR + 2.7, FLOOR + 2.9, W, up);
  for (const [i, z] of [
    [0, 9],
    [1, 12.2],
  ])
    box(L, x0, x1, steps[i + 1][2], steps[i][2] + 0.2, z, z + 0.12, W, up);
  for (const x of [x0 + 0.06, x1 - 0.06])
    slopeBox(
      L,
      x - 0.03,
      x + 0.03,
      top + 1,
      0.95,
      bottom,
      FLOOR + 0.95,
      0.07,
      'kz_patch_plate',
    );
}

/** Sklepienie dla ciała gracza: z tarasu i rekwizytów da się skoczyć ponad wezgłowie. */
function vaultColliders(L) {
  const { x0, x1, z0, z1 } = DOL;
  const step = 0.9;
  for (let h = 0.4; h < VAULT.rise; h += step) {
    const reach = VAULT.span * Math.sqrt(1 - (h / VAULT.rise) ** 2) - 0.12;
    const [y0, y1] = [VAULT_Y + h, VAULT_Y + h + step];
    const solid = { ceiling: true, bullets: false };
    collider(L, x0 - 0.4, AXIS - reach, y0, y1, z0, z1, solid);
    collider(L, AXIS + reach, x1 + 0.4, y0, y1, z0, z1, solid);
  }
  collider(L, x0, x1, VAULT_Y + VAULT.rise, 9.3, z0, z1, {
    ceiling: true,
    bullets: false,
  });
}

/** Maszt z głośnikami: ciało zatrzymuje tylko cokół ze słupem, głośniki są nad głową. */
function mast(L, x, z) {
  decor(L, 'dol_mast', x, 0, z, 0, { scale: 0.98 });
  collider(L, x - 0.4, x + 0.4, 0, 5.2, z - 0.4, z + 0.4);
}

/** Sala boczna: podłoga na dolnym poziomie, drzwi w ścianie hali. */
function cellar(L, r, door, floor, wall) {
  const h = 3.7;
  const id =
    r === HOSPITAL
      ? 'dolna_hospital'
      : r === PRESS
        ? 'dolna_press'
        : 'dolna_armory';
  sink(L, (T) => {
    slab(T, r, -0.4, 0, floor, { walkable: true });
    wallX(T, r.x0, r.x1 + 0.4, r.z0 - 0.4, r.z0, 0, h, wall);
    wallX(T, r.x0, r.x1 + 0.4, r.z1, r.z1 + 0.4, 0, h, wall);
    wallZ(T, r.z0, r.z1, r.x1, r.x1 + 0.4, 0, h, wall);
    // Lico od strony hali: cienka okładzina z tym samym otworem.
    wallZ(T, r.z0, r.z1, r.x0, r.x0 + 0.08, 0, h, wall, [
      { a: door.a, b: door.b, top: door.h },
    ]);
    ceiling(T, r, h, 'dol_night_paint', {
      strip: null,
    });
    // Ościeże widoczne z drugiego końca hali.
    const x = DOL.x1 - 0.06;
    for (const z of [door.a - 0.1, door.b + 0.1])
      box(T, x - 0.06, x + 0.06, 0, door.h + 0.2, z - 0.1, z + 0.1, 'hivis');
    box(T, x - 0.06, x + 0.06, door.h, door.h + 0.2, door.a, door.b, 'hivis');
  });
  L.rooms.push({
    id,
    parent: 'dolna',
    rect: R(r.x0 - 0.02, r.x1 + 0.8, r.z0 - 0.45, r.z1 + 0.45),
    door: {
      ...R(DOL.x1 - 0.2, r.x0 + 0.15, door.a - 0.1, door.b + 0.1),
      y1: FLOOR + door.h + 0.2,
    },
  });
}

export function furnishDolna(L) {
  lights(L);
  banners(L);
  murals(L);
  mapWall(L);
  sink(L, (T) => {
    kitchen(T);
    laundry(T);
    fallen(T);
    camp(T);
    loading(T);
    drill(T);
    headquarters(T);
    hospital(T);
    press(T);
    armory(T);
    curtains(T);
    traces(T);
    people(T);
  });
  shaftLife(L);
  terraceLife(L);
}

/** Barwy hali: bursztyn przy ludziach, błękit w głębi, biel na mapie. */
function lights(L) {
  lamp(L, AXIS, 4.6, 11.6, C.amber, 34, 14, { floorY: 0 });
  lamp(L, -55.4, -1.4, 15.4, C.amber, 34, 12);
  lamp(L, -39.4, -1.2, 17, C.violet, 24, 10);
  lamp(L, AXIS, 3.4, 25, C.white, 66, 26, { priority: 1.5 });
  lamp(L, -39.6, -1.6, 29, C.amber, 56, 14);
  lamp(L, -54.6, -0.6, 34, C.blue, 60, 16);
  lamp(L, AXIS, 3.4, 43, C.white, 56, 25, { priority: 1.4 });
  lamp(L, -38.6, -1.2, 45.6, C.violet, 46, 14);
  lamp(L, AXIS, 0.6, 57, C.amber, 74, 17, { priority: 1.6 });
  for (const [r, color, power] of [
    [HOSPITAL, C.white, 30],
    [PRESS, C.amber, 26],
    [ARMORY, C.white, 26],
  ]) {
    const x = (r.x0 + r.x1) / 2,
      z = (r.z0 + r.z1) / 2;
    const seen = { visibleFrom: seenIn(r), floorY: FLOOR };
    // Nisko, żeby nie wypalało plamy na stropie nad kloszem.
    light(L, x - 2, FLOOR + 1.95, z, color, power * 0.62, 11, {
      ...seen,
      priority: 1.6,
    });
    light(
      L,
      x + 3.4,
      FLOOR + 2.1,
      z + 2.4,
      r === PRESS ? C.violet : r === ARMORY ? C.blue : C.green,
      r === HOSPITAL ? 4 : 11,
      7,
      seen,
    );
  }
  const inShaft = R(DOL.x1 - 6, SHAFT.x1, 2, SHAFT.end);
  light(L, -31.6, FLOOR + 1.7, 14.5, C.amber, 5, 7, {
    visibleFrom: inShaft,
    floorY: FLOOR,
  });
  light(L, -30.1, 2.2, 6.6, C.amber, 9, 6, {
    visibleFrom: { ...inShaft, z0: 0 },
    floorY: 0,
  });
}

const BANNERS = ['niecka', 'huty', 'bulwar', 'taras', 'korona'];
/** Sztandary dzielnic wiszą pod żebrami po obu stronach osi, przodem do schodów i do sztabu. */
function banners(L) {
  const hang = (name, x, z, h = 4.8) => {
    const w = h / 3;
    const y = 6.4 - h / 2;
    for (const s of [-1, 1])
      panel(
        L,
        'poster',
        `dol_banner_${name}`,
        x,
        y,
        z + s * 0.03,
        w,
        h,
        s > 0 ? 0 : PI,
        { glow: 0.28 },
      );
    box(
      L,
      x - w / 2 - 0.12,
      x + w / 2 + 0.12,
      6.4,
      6.46,
      z - 0.04,
      z + 0.04,
      'metal',
    );
    for (const s of [-1, 1])
      box(
        L,
        x + s * (w / 2) - 0.012,
        x + s * (w / 2) + 0.012,
        6.46,
        7.4,
        z - 0.012,
        z + 0.012,
        'rubber',
      );
  };
  BANNERS.forEach((name, i) =>
    hang(name, AXIS + (i % 2 ? 7 : -7), 18.8 + i * 6 + (i % 2 ? 0 : 0.01)),
  );
  hang('iskra', AXIS + 7, 18.8, 5.4);
  hang('iskra', AXIS - 7, 48.8, 5.4);
}

/** Murale między filarami, nad lamperią: każdy przy swoim kawałku hali. */
function murals(L) {
  const west = DOL.x0 + 0.03;
  const east = DOL.x1 - 0.03;
  for (const [name, x, y, z, w, h, yaw] of [
    ['bread', west, -1.35, 15.8, 5.2, 2.72, Q],
    ['train', west, -1.5, 21.8, 5.2, 2.17, Q],
    ['city', east, -0.9, 27.8, 5.2, 2.17, -Q],
    ['lamps', east, -1.05, 39.8, 5.2, 2.17, -Q],
  ])
    panel(L, 'poster', `dol_mural_${name}`, x, y, z, w, h, yaw, {
      glow: 0.3,
    });
}

/** Mapa miasta na końcu hali. Każda ukończona misja zapala swój znak na zielono. */
function mapWall(L) {
  const y = -3.4;
  const z = DOL.z1;
  decor(L, 'dol_mapwall', AXIS, y, z, PI);
  collider(L, AXIS - 9.2, AXIS + 9.2, y, 5.4, z - 0.45, z);
  const [w, h] = [15.9, 6.95];
  const cy = y + 1.2 + 3.5;
  const face = z - 0.43;
  panel(L, 'screen', 'screen_dolna_map', AXIS, cy, face, w, h, PI);
  const at = ([px, py]) => ({
    // Patrząc na południe, lewa strona obrazu leży na wschodzie.
    x: AXIS + w / 2 - (px / MAP.size[0]) * w,
    y: cy + h / 2 - (py / MAP.size[1]) * h,
  });
  for (const [mission, mark] of Object.entries(MAP.marks)) {
    const p = at(mark);
    panel(L, 'poster', 'dol_mark_open', p.x, p.y, face - 0.02, 0.44, 0.44, PI, {
      glow: 0.75,
      until: mission,
    });
    panel(L, 'poster', 'dol_mark_ok', p.x, p.y, face - 0.02, 0.56, 0.56, PI, {
      glow: 1,
      after: mission,
    });
    panel(L, 'glow', 'radial', p.x, p.y, face - 0.05, 1.7, 1.7, PI, {
      tint: C.green,
      glow: 0.4,
      after: mission,
    });
  }
  glow(L, 'soft', AXIS, cy, face - 0.3, 24, 13, PI, C.blue, 0.2);
}

/** Nad drzwiami, na posadzce i nad schodami: każdy cel widać z miejsca, w którym trzeba skręcić. */
export function dolnaSigns(L) {
  const east = DOL.x1 - 0.12;
  for (const [text, door, color, w] of [
    ['ŚLUZA I PERONY ↑', DOORS.shaft, C.green, 2.6],
    ['SZPITAL', DOORS.hospital, C.white, 2.4],
    ['DRUKARNIA', DOORS.press, C.violet, 2.8],
    ['ZBROJOWNIA', DOORS.armory, C.blue, 2.9],
  ])
    neonText(
      L,
      text,
      east,
      FLOOR + door.h + 0.56,
      (door.a + door.b) / 2,
      w,
      0.46,
      -Q,
      color,
    );
  neonText(
    L,
    'KAMIENNA DOLNA',
    AXIS,
    5.35,
    DOL.z0 + 0.06,
    5.4,
    0.72,
    0,
    C.amber,
  );
  // Ta sama wysokość i lico galerii co szyldy ROZBUDOWA i TALENTY: widać go od razu ze startu.
  neonText(L, 'KAMIENNA DOLNA', AXIS, 3.75, 6.96, 3.2, 0.42, PI, C.amber);
  neonText(L, 'KUŹNIA ↑', AXIS, -0.16, TERRACE_Z + 0.06, 1.9, 0.34, 0, C.amber);
  neonText(L, 'KUCHNIA', -55, -0.95, TERRACE_Z - 0.24, 2.2, 0.46, 0, C.amber);
  neonText(L, 'PRALNIA', -39.2, -0.95, TERRACE_Z - 0.24, 2, 0.42, 0, C.violet);
  neonText(
    L,
    'SZTAB',
    DAIS.x0 + 1.6,
    FLOOR + 3.05,
    DAIS.z0 + 0.1,
    1.8,
    0.5,
    PI,
    C.amber,
  );
  // Stelaż szyldu: dwa słupki od podestu i poprzeczka.
  for (const s of [-1, 1])
    box(
      L,
      DAIS.x0 + 1.6 + s * 0.98 - 0.04,
      DAIS.x0 + 1.6 + s * 0.98 + 0.04,
      FLOOR + DAIS.h,
      FLOOR + 3.42,
      DAIS.z0 + 0.12,
      DAIS.z0 + 0.2,
      'metal',
    );
  box(
    L,
    DAIS.x0 + 0.58,
    DAIS.x0 + 2.62,
    FLOOR + 3.34,
    FLOOR + 3.42,
    DAIS.z0 + 0.12,
    DAIS.z0 + 0.2,
    'metal',
  );
  neonText(
    L,
    'NA ANTENIE',
    // Na wolnej ścianie: budka obok ma własny szyld „NA ŻYWO”.
    -31.4,
    FLOOR + 2.7,
    PRESS.z1 - 0.06,
    2.2,
    0.4,
    PI,
    C.amber,
  );
  neonText(
    L,
    'KAMIENNA DOLNA',
    (SHAFT.x0 + SHAFT.x1) / 2,
    2.98,
    LOCK.z1 - 0.04,
    2.3,
    0.34,
    PI,
    C.amber,
  );
  neonText(
    L,
    'ODDAJ CZYSTĄ',
    -30,
    FLOOR + 2.75,
    ARMORY.z0 + 0.06,
    2.6,
    0.4,
    0,
    C.blue,
  );
  neonText(
    L,
    'WYJŚCIE NA AKCJE',
    (EXIT.a + EXIT.b) / 2,
    FLOOR + EXIT.h + 0.62,
    DOL.z1 - 0.1,
    3.4,
    0.36,
    PI,
    C.green,
  );
  neonText(
    L,
    'SALA OPERACYJNA',
    HOSPITAL.x1 - 0.1,
    FLOOR + 2.8,
    34.5,
    2.5,
    0.28,
    -Q,
    C.amber,
  );
  const floor = (texture, x, z, w, yaw) =>
    decal(L, texture, x, FLOOR + 0.02, z, w, w / 2, yaw, 'floor', {
      opacity: 0.8,
      lit: true,
    });
  floor('dol_floor_hq', AXIS, 25, 2.6, PI);
  floor('dol_floor_hq', AXIS, 38.6, 2.6, PI);
  floor('dol_floor_exit', AXIS + 1.6, 23.4, 1.9, 0);
  floor('dol_floor_kitchen', AXIS - 1.7, 23.4, 1.9, PI);
  floor('dol_floor_med', -45, 34.4, 2.3, PI);
  floor('dol_floor_press', -39.6, 44.1, 2.3, PI);
  floor('dol_floor_arms', -36.1, 53.4, 2.1, PI);
}

function kitchen(L) {
  furn(L, 'brk_field_kitchen', -57.6, 0, 11, 0, { fit: true });
  furn(L, 'kz_canteen_range', -53.4, 0, 10.3, 0, { scale: 0.9 });
  furn(L, 'kz_canteen_counter', -54, 0, 13, PI, { scale: 0.92 });
  furn(L, 'brk_prep_table', -50.2, 0, 10.6, 0, { scale: 0.72 });
  panel(L, 'poster', 'dol_menu', -51, 2.1, DOL.z0 + 0.03, 1, 1.5, 0, {
    glow: 0.3,
  });
  hangLamp(L, -54, 2.75, 12.2, 'amber', 4.2, 2.4);
  hangLamp(L, -57.6, 2.9, 12.6, 'amber', 4.2, 1.2);
  fx(L, 'steam', -57.6, 2.3, 11.2, 1.2);
  fx(L, 'steam', -53.4, 1.6, 10.6, 0.9);
  glow(L, 'soft', -54.6, 2, DOL.z0 + 0.05, 9, 3.6, 0, C.amber, 0.24);
  for (const [x, z] of [
    [-53.7, 17.6],
    [-53.7, 20.1],
  ])
    messTable(L, x, 0, z);
}

function messTable(L, x, y, z) {
  decor(L, 'met_canteen_table', x, y, z);
  collider(L, x - 1.5, x + 1.5, y, y + 1, z - 0.45, z + 0.45);
  for (const s of [-1, 1]) furn(L, 'met_canteen_bench', x, y, z + s * 0.78);
}

function laundry(L) {
  for (const x of [-43, -42.1, -41.2]) furn(L, 'brk_washer', x, 0, 10.4, 0);
  furn(L, 'brk_uniform_shelf', -39, 0, 10.2, 0);
  furn(L, 'brk_uniform_shelf', -36.4, 0, 10.2, 0);
  furn(L, 'brk_laundry_cart', -39.8, 0, 12.2, 0.0);
  furn(L, 'kz_clothes_line', -36.6, 0, 12.6, 0, { inset: 0.05 });
  furn(L, 'kz_clothes_line', -41.8, 0, 12.95, 0, { inset: 0.05 });
  hangLamp(L, -40, 2.9, 11.8, 'violet', 4.2, 1.4);
  fx(L, 'steam', -42.1, 1.8, 10.8, 0.6);
  for (const x of [-46.2, -48.4]) furn(L, 'brk_ammo_3', x, 0, 10.4, 0);
}

/** Ściana poległych przy zejściu ze schodów: pierwsza rzecz, którą mija każdy. */
function fallen(L) {
  const x = DOL.x1 - 0.05;
  panel(L, 'poster', 'dol_fallen', x, 2.35, 21.8, 5, 2.5, -Q, { glow: 0.42 });
  for (const z of [19.24, 24.36])
    box(L, x - 0.12, x, 0.8, 3.9, z - 0.08, z + 0.08, 'metal');
  furn(L, 'kz_memorial_altar', x - 0.5, 0, 21.8, -Q, { scale: 0.74 });
  for (const z of [20.2, 23.4])
    furn(L, 'kz_shrine', x - 1.25, 0, z, -Q, { scale: 0.8 });
  glow(L, 'up', x - 0.06, 1.7, 21.8, 5.6, 3.6, -Q, C.amber, 0.34);
}

function tent(L, model, x, y, z, yaw) {
  decor(L, model, x, y, z, yaw);
  // Wszystkie namioty stoją kalenicą wzdłuż X. Przekroje płótna zwężają się ku górze.
  for (const [bottom, top, half] of [[0, 0.72, 1.97], [0.72, 1.22, 1.58], [1.22, 1.74, 1.06], [1.74, 2.38, 0.52]])
    collider(L, x - 1.94, x + 1.94, y + bottom, y + top, z - half, z + half);
}

function camp(L) {
  // Dwa rzędy namiotów, wejściami do siebie; między nimi pralka sznurów i dzieci.
  for (const [x, z, yaw, model] of [
    [-36.8, 27, -Q, 'dol_tent_a'],
    [-42.6, 27, Q, 'dol_tent_b'],
  ])
    tent(L, model, x, 0, z, yaw);
  fireBarrel(L, -39.7, 0, 36.6);
  L.fires.push({ position: { x: -39.7, y: 0.95, z: 36.6 }, size: 0.8 });
  for (const [x, z] of [
    [-41.3, 36.4],
    [-38.4, 37.8],
    [-40.6, 38.2],
  ])
    furn(L, 'kz_crate_seat', x, 0, z, 0, { h: 0.48 });
  for (const z of [38.4, 40.6]) furn(L, 'kz_bunk', -34.8, 0, z, -Q);
  decor(L, 'kz_rug', -39.7, 0.005, 28.9, Q, { scale: 0.62 });
  decor(L, 'kz_garland', -39.7, 2.5, 24.8, 0, { scale: 0.9 });
  // Dwie tyczki trzymają końce girlandy.
  for (const x of [-42.84, -36.56])
    box(L, x - 0.035, x + 0.035, 0, 3.95, 24.765, 24.835, 'metal');
  furn(L, 'kz_clothes_line', -42.3, 0, 33.3, 0, { inset: 0.05 });
  furn(L, 'kz_toy_chest', -44.2, 0, 34.9, 0);
  mast(L, -44.7, 39.6);
}

function loading(L) {
  // Przeładunek przy składzie: zostaje pas 1,2 m przy krawędzi i przejście na oś hali.
  for (const [model, x, z, yaw] of [
    ['trm_pallet_wrapped', -53.6, 26, 0],
    ['brk_ammo_3', -53.6, 27.6, Q],
    ['trm_crate_secure', -53.5, 30.4, Q],
    ['cave_case_stack', -53.4, 33.2, Q],
    ['trm_crate_long', -53.6, 36.6, Q],
  ])
    furn(L, model, x, 0, z, yaw);
  mast(L, -52.2, 24.4);
  furn(L, 'trm_agv_lift', -53.4, 0, 39.2, Q);
  // Słupki stoją za skrzyniami, od strony toru.
  decor(L, 'kz_departure_board', -54.28, 2.7, 28.8, Q, { scale: 0.62 });
  for (const z of [26.8, 30.8])
    box(L, -54.36, -54.28, 0, 2.75, z - 0.04, z + 0.04, 'metal');
  panel(L, 'poster', 'dol_routes', -52.9, 1.75, 34.9, 1.9, 1.42, Q, {
    glow: 0.4,
  });
  box(L, -53.04, -52.93, 0, 2.6, 33.9, 35.9, 'metal');
}

function drill(L) {
  // Maty z rozebranej siłowni, ułożone w plac; żółta taśma trzyma odstęp dla patrolu.
  for (let i = 0; i < 5; i++)
    for (const z of [43.9, 47.95])
      decor(L, 'brk_mat', -51.35 + i * 2.05, 0.02, z, i % 2 ? PI : 0);
  for (const x of [-52.6, -41.92])
    box(L, x - 0.04, x + 0.04, 0, 0.012, 41.8, 50.05, 'hivis');
  for (const z of [41.8, 50.05])
    box(L, -52.6, -41.92, 0, 0.012, z - 0.04, z + 0.04, 'hivis');
  furn(L, 'brk_climb_wall', DOL.x1 - 0.27, 0, 51.9, -Q);
  furn(L, 'dol_podium', AXIS, 0, 51.3, PI, {
    h: 0.5,
    block: { walkable: true },
  });
  furn(L, 'kz_training_dummy', -39, 0, 47.6, -Q);
  furn(L, 'kz_training_dummy', -39, 0, 49.4, -Q);
  furn(L, 'brk_rifle_rack', -35, 0, 48.4, -Q);
  panel(L, 'poster', 'dol_drill', DOL.x1 - 0.03, 2, 46.6, 1.1, 1.65, -Q, {
    glow: 0.35,
  });
}

function headquarters(L) {
  const d = DAIS;
  slab(L, d, 0, d.h, 'cmd_floor_graphite', { walkable: true });
  box(L, d.x0, d.x1, 0, d.h / 2, d.z0 - 0.45, d.z0, 'metal', {
    walkable: true,
  });
  box(L, d.x1, d.x1 + 0.45, 0, d.h / 2, d.z0, d.z1 - 0.7, 'metal', {
    walkable: true,
  });
  box(L, d.x0, d.x1, d.h - 0.06, d.h, d.z0 - 0.02, d.z0, 'neon_amber');
  box(L, d.x1, d.x1 + 0.02, d.h - 0.06, d.h, d.z0, d.z1 - 0.7, 'neon_amber');
  const y = d.h;
  const put = (model, x, z, yaw, opts) => furn(L, model, x, y, z, yaw, opts);
  put('dol_relief', AXIS, 57.2, PI, { h: 1.32 });
  // Tablica wzdłuż południowej krawędzi makiety.
  collider(L, AXIS - 2.2, AXIS + 2.2, y + 1.32, y + 2.16, 58.19, 58.49);
  put('met_dispatch_desk', -53.6, 58.4, Q, { scale: 0.86, fit: true });
  put('kz_radio_rack', -40.2, 61.2, -Q + Q, {});
  put('kz_radio_rack', -42.4, 61.6, PI);
  put('cave_desk_rig', -41, 55, -Q, { fit: true });
  put('cave_desk_rig', -41, 57.9, -Q, { fit: true });
  put('kz_case_board', -51.4, 61.6, PI);
  panel(L, 'poster', 'dol_ops', -44.6, y + 1.9, 53.5, 2.7, 1.8, 0, {
    glow: 0.4,
  });
  panel(L, 'poster', 'dol_ops', -44.6, y + 1.9, 53.38, 2.7, 1.8, PI, {
    glow: 0.4,
  });
  box(L, -46, -43.2, y + 0.9, y + 2.9, 53.41, 53.47, 'metal');
  for (const x of [-45.9, -43.3])
    box(L, x - 0.05, x + 0.05, y, y + 0.9, 53.39, 53.49, 'metal');
  hangLamp(L, AXIS, 3.4, 57.2, 'white', 6.2, 3);
}

function clinicBed(L, x, y) {
  furn(L, 'kz_clinic_bed', x, y, HOSPITAL.z0 + 1.25, 0, { h: 0.55 });
}

function hospital(L) {
  const r = HOSPITAL;
  for (const x of [-31.6, -26]) clinicBed(L, x, 0);
  for (const x of [-30.2, -27.4, -24.6])
    furn(L, 'kz_clinic_curtain', x, 0, r.z0 + 1.3, Q, { solid: false });
  // Pole opatrunkowe: taśma, parawan i wózek; wszystko pod ręką lekarki.
  for (const x of [-30.05, -26.75])
    box(L, x - 0.03, x + 0.03, 0, 0.012, 29.7, 33.5, 'hivis');
  for (const z of [29.7, 33.5])
    box(L, -30.05, -26.75, 0, 0.012, z - 0.03, z + 0.03, 'hivis');
  furn(L, 'kz_clinic_curtain', -26.55, 0, 31.7, Q, { h: 2.2 });
  furn(L, 'kz_tool_cart', -27.1, 0, 32.55, Q);
  furn(L, 'met_field_cot', -26, 0, r.z1 - 0.7, 0);
  furn(L, 'kz_clinic_desk', -31.2, 0, r.z1 - 0.65, PI);
  furn(L, 'kz_clinic_bench', -29, 0, r.z1 - 0.4, PI);
  furn(L, 'kz_clinic_wheelchair', -22, 0, 33, -0.6);
  decor(L, 'kz_clinic_growth', -32.9, 0, r.z1 - 0.06, PI);
  furn(L, 'kz_clinic_skeleton', -21.55, 0, 27.4, -Q);
  furn(L, 'kz_clinic_table', -28.4, 0, 31.6, Q);
  decor(L, 'kz_clinic_lamp', -28.4, 2, 31.6, 0);
  furn(L, 'kz_clinic_cabinet', -21.4, 0, 29, -Q);
  furn(L, 'kz_clinic_sink', -21.5, 0, 31.6, -Q);
  furn(L, 'brk_med_cabinet', -33.2, 0, 29.2, Q);
  furn(L, 'kz_clinic_gurney', -32.6, 0, 31.2, 0, { h: 0.85 });
  panel(L, 'poster', 'dol_triage', -29, 1.9, r.z1 - 0.03, 1.1, 1.65, PI, {
    glow: 0.4,
  });
  for (const x of [-30.4, -25.2]) hangLamp(L, x, 2.45, 28.6, 'white', 3.7, 1.6);
  hangLamp(L, -28.4, 2.7, 34.2, 'white', 3.7, 1.4);
  glow(L, 'soft', -27.4, 1.9, r.z0 + 0.05, 12, 3, 0, C.white, 0.16);
  panel(
    L,
    'poster',
    'dol_mural_medic',
    -24.6,
    2.25,
    r.z1 - 0.03,
    2.3,
    2.3,
    PI,
    {
      glow: 0.32,
    },
  );
}

function press(L) {
  const r = PRESS;
  furn(L, 'dol_press', -27.6, 0, 42, 0, { fit: true });
  furn(L, 'dol_transmitter', -23.6, 0, 47.9, PI, { h: 2.1, scale: 0.98 });
  furn(L, 'met_radio_booth', -27.4, 0, 47.5, PI, { fit: true });
  furn(L, 'brk_prep_table', -31.9, 0, 40, 0);
  furn(L, 'trm_parcel_shelf', -29.6, 0, r.z0 + 0.35, 0);
  furn(L, 'trm_pallet_wrapped_b', -23.02, 0, 39.52, 0);
  furn(L, 'trm_pallet_wrapped_b', -23.5, 0, 41.8, Q);
  decor(L, 'kz_garland', -29.4, 2.58, 45.4, 0, { scale: 0.7 });
  // Świeże ulotki schną na sznurach w poprzek sali.
  for (const z of [44.4]) {
    box(L, r.x0 + 2.6, r.x1, 2.62, 2.64, z - 0.01, z + 0.01, 'rubber');
    for (let i = 0; i < 10; i++)
      for (const s of [-1, 1])
        panel(
          L,
          'poster',
          'dol_leaflet',
          r.x0 + 3.4 + i * 0.78,
          2.28,
          z + s * 0.012,
          0.48,
          0.64,
          s > 0 ? 0 : PI,
          { glow: 0.12 },
        );
  }
  for (let i = 0; i < 3; i++)
    panel(
      L,
      'poster',
      'dol_leaflet',
      r.x1 - 0.03,
      1.8,
      43.2 + i * 1.1,
      0.9,
      1.2,
      -Q,
      { glow: 0.2 },
    );
  hangLamp(L, -27.6, 2.7, 43.2, 'amber', 3.7, 2.6);
  hangLamp(L, -31.8, 2.7, 41.2, 'amber', 3.7, 1.2);
  glow(L, 'soft', -23.6, 1.7, r.z1 - 0.05, 4.4, 3, PI, C.violet, 0.4);
}

function armory(L) {
  const r = ARMORY;
  for (const x of [-31.4, -28.6])
    furn(L, 'brk_rifle_rack', x, 0, r.z0 + 0.32, 0);
  furn(L, 'kz_weapon_rack', -25.6, 0, r.z0 + 0.48, 0);
  furn(L, 'brk_kit_wall', -30.6, 0, r.z1 - 0.24, PI);
  furn(L, 'kz_forge_bench', -26, 0, r.z1 - 0.9, PI, {
    scale: 0.86,
    fit: true,
  });
  furn(L, 'brk_ammo_3', -23.1, 0, 53.4, -Q);
  furn(L, 'brk_ammo_2', -23.1, 0, 54.9, -Q);
  furn(L, 'pr_drone', -28.2, 1.2, 56.4, 0.5, { solid: false });
  furn(L, 'kz_drafting_table', -23.6, 0, 57.6, -Q);
  box(L, -29.6, -26.8, 0.8, 0.92, 55.7, 57.1, 'metal');
  for (const x of [-29.4, -27])
    for (const z of [55.9, 56.9])
      box(L, x - 0.06, x + 0.06, 0, 0.8, z - 0.06, z + 0.06, 'metal');
  panel(
    L,
    'poster',
    'ech_kurogane_target',
    r.x1 - 0.03,
    1.9,
    59.8,
    1.2,
    1.2,
    -Q,
    { glow: 0.3 },
  );
  for (const z of [53.35, 60.78])
    furn(L, 'kz_lockers', r.x0 + 0.5, 0, z, Q, { scale: 0.92 });
  furn(L, 'brk_ammo_3', -24.35, 0, 56.1, 0);
  furn(L, 'kz_tool_cart', -29.3, 0, 59.6, 0.4);
  for (const x of [-30.35, -26.05])
    box(L, x - 0.03, x + 0.03, 0, 0.012, 55.2, 57.6, 'hivis');
  for (const z of [55.2, 57.6])
    box(L, -30.35, -26.05, 0, 0.012, z - 0.03, z + 0.03, 'hivis');
  hangLamp(L, -28.2, 2.6, 56.4, 'white', 3.7, 1.8);
  hangLamp(L, -30, 2.7, 53.6, 'blue', 3.7, 2.4);
  glow(L, 'soft', -29, 1.8, r.z0 + 0.05, 9, 3, 0, C.blue, 0.3);
}

function shaftLife(L) {
  const { x0, x1 } = SHAFT;
  for (const [z, y] of [
    [7.4, 1.6],
    [10.6, -1],
  ])
    decor(L, 'kz_lamp_amber', x1 - 0.02, y, z, -Q, { scale: 0.65 });
  decor(L, 'kz_lamp_amber', -32, FLOOR + 2.1, SHAFT.end - 0.02, PI, {
    scale: 0.65,
  });
  // Świetlna listwa pod poręczą prowadzi w dół, graffiti robią goście z góry.
  const top = LOCK.z1 + 1.4;
  for (const x of [x0 + 0.02, x1 - 0.02])
    slopeBox(
      L,
      x - 0.02,
      x + 0.02,
      top,
      0.42,
      SHAFT.bottom,
      FLOOR + 0.42,
      0.06,
      'neon_amber',
    );
  for (const [texture, y, z] of [
    ['pst_graffiti_a', 1.5, 7.9],
    ['blm_iskra_lives', -1.15, 11],
  ])
    panel(L, 'poster', texture, x1 - 0.02, y, z, 2.2, 1.1, -Q, { glow: 0.2 });
  panel(
    L,
    'poster',
    'pst_graffiti_c',
    -32.5,
    FLOOR + 1.5,
    SHAFT.bottom + 0.02,
    2,
    1,
    0,
    {
      glow: 0.24,
    },
  );
  // Goście z góry czytają po drodze plakaty, a gońcy sprawdzają zmiany tras na ścianie.
  const south = SHAFT.end - 0.03;
  panel(L, 'poster', 'dol_routes', -31.9, FLOOR + 1.55, south, 1.5, 1.12, PI, {
    glow: 0.4,
  });
  panel(L, 'poster', 'dol_leaflet', -30.2, FLOOR + 1.6, south, 0.66, 0.88, PI, {
    glow: 0.3,
  });
  panel(
    L,
    'poster',
    'dol_banner_iskra',
    -33.2,
    FLOOR + 1.35,
    south,
    0.74,
    2.2,
    PI,
    { glow: 0.32 },
  );
  for (const [z, y] of [
    [8.4, 0.5],
    [9.9, -1],
    [11.4, -2.5],
  ])
    panel(L, 'poster', 'dol_leaflet', x0 + 0.02, y + 0.85, z, 0.54, 0.72, Q, {
      glow: 0.22,
    });
  panel(L, 'poster', 'dol_routes', x0 + 0.02, 1.55, 6.05, 0.92, 0.69, Q, {
    glow: 0.35,
  });
}

function terraceLife(L) {
  const { x0, x1, z0 } = DOL;
  furn(L, 'kz_sandbags', -51.9, 0, TERRACE_Z - 0.65, PI, { scale: 0.9 });
  furn(L, 'kz_sandbags', -42.6, 0, TERRACE_Z - 0.65, PI, { scale: 0.9 });
  furn(L, 'brk_ammo_2', -59.3, 0, 10.8, Q);
  furn(L, 'cave_case_stack', -57.2, 0, 10.6, 0);
  furn(L, 'met_bench_station', -37.4, 0, z0 + 0.6, 0);
  furn(L, 'met_bench_station', -41, 0, z0 + 0.6, 0);
  panel(L, 'poster', 'dol_banner_iskra', x0 + 0.03, 3.1, 11.8, 1.5, 4.5, Q, {
    glow: 0.3,
  });
  panel(L, 'poster', 'dol_banner_iskra', x1 - 0.03, 3.1, 11.8, 1.5, 4.5, -Q, {
    glow: 0.3,
  });
}

/** Wyjście na miasto i sala operacyjna: ruch znika za kotarą, a nie w pustym murze. */
export const EXIT = { a: -38, b: -34.95, h: 3.1 };
function curtains(L) {
  const { a, b, h } = EXIT;
  const z = DOL.z1 - 0.16;
  // Pasy grubej gumy zachodzą na siebie, co drugi bliżej: między nimi przechodzą nosze.
  const n = 8;
  const w = (b - a) / n;
  for (let i = 0; i < n; i++)
    box(
      L,
      a + i * w + 0.01,
      a + (i + 1) * w + 0.05,
      0.05 + (i % 3) * 0.03,
      h,
      z - 0.03 - (i % 2) * 0.05,
      z - (i % 2) * 0.05,
      i % 2 ? 'rubber' : 'kz_patch_plate',
    );
  box(L, a - 0.1, b + 0.15, h, h + 0.24, z - 0.22, DOL.z1, 'hivis');
  for (const x of [a - 0.1, b + 0.1])
    box(L, x - 0.12, x + 0.12, 0, h + 0.24, z - 0.22, DOL.z1, 'hivis');
  furn(L, 'kz_clinic_curtain', HOSPITAL.x1 - 0.14, 0, 34.5, Q, {
    solid: false,
  });
  collider(L, HOSPITAL.x1 - 0.2, HOSPITAL.x1, 0, 2.4, 33.35, 35.65);
}

/** Ślady do obejrzenia: id, polecenie, środek i rozmiar pola wskazania (teksty: `looks.pl.json`). */
const TRACES = [
  ['look_present', 'Przeczytaj blaszki', -34.7, 2.0, 21.8, 0.6, 2.2, 4.4],
  ['look_ops', 'Przejrzyj meldunki', -44.6, 2.3, 53.4, 2.7, 1.8, 0.4],
  ['look_model', 'Pochyl się nad makietą', -47.2, 1.4, 57.2, 5, 0.9, 3],
  ['look_armor', 'Obejrzyj pancerz', -56.25, 1.6, 31, 0.5, 1.6, 3],
  ['look_toys', 'Zajrzyj do skrzyni', -44.2, 0.4, 34.9, 1, 0.8, 0.7],
  ['look_leaflet', 'Przeczytaj ulotkę', -28.8, 2.25, 44.4, 3, 0.8, 0.3],
  ['look_issue', 'Zajrzyj do książki wydań', -28.2, 1, 56.4, 1.8, 0.6, 1.4],
  ['look_menu', 'Przeczytaj jadłospis', -51, 2.1, 9.9, 1.1, 1.5, 0.4],
  ['look_bulbs', 'Obejrzyj mural', -34.3, 3.7, 39.8, 0.4, 2.1, 5],
  ['look_triage', 'Przeczytaj kolejność', -29, 1.9, 36.9, 1.1, 1.7, 0.3],
];
function traces(L) {
  for (const [id, label, x, y, z, sx, sy, sz] of TRACES)
    L.props.push({
      id,
      kind: 'look',
      label,
      focus: { position: { x, y, z }, size: { x: sx, y: sy, z: sz } },
    });
}

/** Dwanaście osób z imieniem: każda prowadzi swój kawałek Kamiennej Dolnej. */
const CASTS = JSON.parse(
  readFileSync(new URL('./crowdCasts.json', import.meta.url), 'utf8'),
);
const TALK = 'Idle_Talking_Loop';
const WORK = 'Interact';
export const LEADERS = [
  ['halszka', 'blue', 4, AXIS - 0.35, 54.75, 8, TALK, DAIS.h],
  ['zubr', 'green', 5, AXIS, 51.62, 180, TALK, 0.5],
  ['kminek', 'blue', 3, -55, 11.95, 0, WORK],
  ['zdzisia', 'violet', 2, -42.3, 11.55, 180, WORK],
  ['wrobel', 'blue', 1, -36.7, 20.35, 80, 'Idle_Loop'],
  ['heban', 'white', 9, -51.8, 31.9, -110, TALK],
  ['pliszka', 'white', 2, -45.75, 39.45, 195, TALK],
  ['dyszel', 'amber', 3, -55.5, 41.4, -90, WORK],
  ['lipa', 'green', 3, -27.3, 28.7, 205, TALK],
  ['bednarz', 'amber', 5, -28.6, 43.5, 180, WORK],
  ['malwa', 'violet', 8, -27.4, 45.95, 180, TALK],
  ['kania', 'amber', 7, -27.7, 54.75, 0, WORK],
];
function people(L) {
  for (const [
    id,
    accent,
    shade,
    x,
    z,
    rotationDeg,
    animation,
    y = 0,
  ] of LEADERS)
    L.npcs.push({
      id,
      position: { x, y, z },
      rotationDeg,
      animation,
      accent,
      look: { shade, ...CASTS[id].look },
    });
}

/**
 * Hala rośnie z ruchem: `strength` to stan osobowy (docs/systems/hub.md). Zdobycze i sprzęt
 * wiszą albo stoją poza przejściami, więc żaden etap nie zmienia tras.
 */
export const DOLNA_STAGES = {
  1: (L) => {
    bulbs(L, 0, 5);
    // Tablica stanu osobowego: pierwsza rzecz na wprost bramy.
    const z = 30;
    neonText(
      L,
      'JEST NAS {people}',
      AXIS,
      5.6,
      z - 0.08,
      5.4,
      1.15,
      PI,
      C.amber,
    );
    box(L, AXIS - 2.8, AXIS + 2.8, 4.94, 6.26, z - 0.05, z + 0.05, 'rubber');
    for (const x of [AXIS - 2.3, AXIS + 2.3])
      box(L, x - 0.03, x + 0.03, 6.26, vaultAt(x), z - 0.03, z + 0.03, 'metal');
  },
  100: (L) => {
    bulbs(L, 5, 8);
    tent(L, 'dol_tent_b', -36.8, FLOOR, 31, -Q);
    tent(L, 'dol_tent_a', -42.6, FLOOR, 31, Q);
    hungDrone(L, AXIS - 4.2, 3.1, 22, 0.5);
    hungDrone(L, AXIS + 4.4, 2.7, 34, -0.7);
    furn(L, 'brk_ammo_3', -34.75, FLOOR, 42.25, -Q);
    furn(L, 'trm_crate_secure', -59.2, FLOOR, 21, 0);
  },
  160: (L) => {
    bulbs(L, 8, 13);
    messTable(L, -57.6, FLOOR, 16.4);
    messTable(L, -57.6, FLOOR, 18.9);
    clinicBed(L, -28.8, FLOOR);
    for (const [i, z] of [28.6, 40.6].entries()) {
      const y = 2.6 - i * 0.2;
      decor(L, 'kz_garland', AXIS, y, z, 0, { scale: 1.15 });
      for (const s of [-1, 1])
        cord(L, AXIS + s * 3.96, y + 1.78, z, vaultAt(AXIS + s * 3.96));
    }
    trophy(L, 26.8);
    trophy(L, 38.8);
  },
  230: (L) => {
    bulbs(L, 13, 19);
    clinicBed(L, -23.2, FLOOR);
    hungDrone(L, AXIS - 3.6, 3.3, 46, 2.2);
    hungDrone(L, AXIS + 3.4, 3.1, 40.4, 1.1);
    trophy(L, 32.8);
    trophy(L, 44.8);
    for (const s of [-1, 1])
      panel(
        L,
        'poster',
        'dol_banner_iskra',
        AXIS + s * 10.4,
        2.1,
        DOL.z1 - 0.04,
        1.9,
        5.7,
        PI,
        { glow: 0.34 },
      );
  },
  310: (L) => {
    bulbs(L, 19, 26);
    furn(L, 'met_field_cot', -23.2, FLOOR, HOSPITAL.z1 - 0.7, 0);
    // Napis nad mapą i lampiony pod żebrami: halę widać z bramy po sam koniec.
    neonText(
      L,
      'KAMIENNA STOI',
      AXIS,
      6.45,
      DOL.z1 - 0.1,
      6.2,
      1.25,
      PI,
      C.amber,
    );
    for (const z of [24.6, 36.6, 48.6])
      for (const s of [-1, 1])
        hangLantern(L, 'amber', AXIS + s * 5.6, 4.4, z, vaultAt(AXIS + 5.6));
    trophy(L, 50.8);
    hungDrone(L, AXIS, 4.2, 52.4, 0.2);
  },
};
/** `lift` ponad posadzkę: na placu farba leży na matach. */
const spot = (L, name, x, z, w, h, yaw, lift = 0.02) =>
  decal(L, `dol_spot_${name}`, x, FLOOR + lift, z, w, h, yaw, 'floor', {
    opacity: 0.85,
    lit: true,
  });
/** Miejsca przygotowane na ludzi, którzy dopiero przyjdą: znikają, gdy staje tam prawdziwy sprzęt. */
export const DOLNA_WAITING = {
  100: (L) => {
    spot(L, 'tent_a', -36.7, 31, 3.4, 3.8, -Q);
    spot(L, 'tent_b', -42.6, 31, 3.4, 3.8, Q);
    furn(L, 'dol_tent_roll', -35.7, FLOOR, 32.2, 0.2);
    furn(L, 'dol_tent_roll', -43.4, FLOOR, 30, Q + 0.15);
    spot(L, 'row', AXIS, 45, 5.2, 1.62, PI, 0.045);
    for (const x of [-49.3, -47.2, -45.1])
      spot(L, 'feet', x, 46.8, 0.62, 0.62, PI, 0.045);
  },
  160: (L) => {
    for (const z of [16.4, 18.9]) spot(L, 'table', -57.6, z, 3.4, 1.9, 0);
    // Ławy już są, stoły jeszcze nie: stoją w stosie pod muralem.
    for (let i = 0; i < 3; i++)
      furn(
        L,
        'met_canteen_bench',
        DOL.x0 + 0.62 + i * 0.03,
        FLOOR + i * 0.5,
        21.3,
        Q,
      );
    spot(L, 'bed', -28.8, HOSPITAL.z0 + 1.35, 1.1, 2.2, 0);
  },
  230: (L) => {
    spot(L, 'bed', -23.2, HOSPITAL.z0 + 1.35, 1.1, 2.2, 0);
  },
};
/**
 * Sznury żarówek pod sklepieniem, po dwanaście: jedna na osobę. `DOLNA_STAGES` wiesza ich tyle,
 * ile dwunastek liczy ruch; idą od bramy w głąb, w każdym przęśle po kolei.
 */
function bulbs(L, from, to) {
  for (let i = from; i < to; i++) {
    const shift = [1.3, -2.3, 2.3, -1.3][Math.floor(i / BAYS.length)];
    decor(
      L,
      'dol_bulbs',
      AXIS,
      VAULT_Y,
      BAYS[i % BAYS.length] + shift,
      i % 2 ? PI : 0,
      {
        ceiling: true,
      },
    );
  }
}
/** Wysokość sklepienia nad punktem `x`. */
const vaultAt = (x) =>
  VAULT_Y + VAULT.rise * Math.sqrt(1 - ((x - AXIS) / VAULT.span) ** 2);
/** Zestrzelony dron Kurogane na łańcuchach, z bursztynową zawieszką magazyniera. */
function hungDrone(L, x, y, z, yaw) {
  decor(L, 'pr_drone', x, y, z, yaw, { scale: 1.3 });
  const c = Math.cos(yaw) * 0.8,
    s = Math.sin(yaw) * 0.8;
  for (const k of [-1, 1])
    box(
      L,
      x + k * c - 0.015,
      x + k * c + 0.015,
      y + 0.3,
      vaultAt(x + k * c),
      z - k * s - 0.015,
      z - k * s + 0.015,
      'metal',
    );
}
/** Pancerze i tarcze zdarte z patroli: nad składem, widoczne z całej hali. */
function trophy(L, z) {
  decor(L, 'run7_wall_armor', DOL.x0 + 0.1, -2.7, z, Q);
}
