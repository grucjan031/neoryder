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
  railBars,
  ramp,
  room,
  slab,
  steelwork,
  wallX,
  wallZ,
} from './_kit.mjs';

export const HALL = R(-28, 28, -13, 13);
export const FORGE = R(-50, -34, -9, 9);
export const LOCK = R(-34, -28, -5, 5);
export const BAR = R(-13, 4, -23, -14);
export const SERVER = R(-2, 12, 14, 22);
export const PUMPS = R(18, 27, 14, 22);
export const MEMORIAL = R(-24, -18, 14, 19);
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
const DARK = 'met_vault_concrete';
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
  slab(L, r, -0.4, 0, 'kz_wet_floor');
  wallX(L, r.x0 - 0.4, r.x1 + 0.4, r.z0 - 0.4, r.z0, 0, 8, DARK);
  wallX(L, r.x0 - 0.4, r.x1 + 0.4, r.z1, r.z1 + 0.4, 0, 8, DARK);
  wallZ(L, r.z0, r.z1, r.x0 - 0.4, r.x0, 0, 8, DARK);
  wallZ(L, r.z0, r.z1, r.x1, r.x1 + 0.4, 0, 8, DARK, [{ a: -4, b: 4, top: 5 }]);
  slab(L, r, 8, 8.3, DARK, up);
  for (const x of [-46, -42, -38])
    box(L, x - 0.2, x + 0.2, 7.4, 8, r.z0, r.z1, 'rust', up);
  // Galeria techniczna: tylko widok i niski strop nad stanowiskami.
  for (const s of [-1, 1]) {
    const z = s * 8;
    box(L, r.x0, r.x1, 4.2, 4.4, z - 1, z + 1, 'tread_plate');
    railBars(L, 'x', r.x0, r.x1, 4.4, s * 7.05);
    for (const x of [-49.5, -40.5, -34.4])
      box(
        L,
        x - 0.12,
        x + 0.12,
        0,
        4.2,
        s * 7.1 - 0.12,
        s * 7.1 + 0.12,
        'rust',
      );
  }
}

function lock(L) {
  const r = LOCK;
  slab(L, R(r.x0, r.x1, r.z0, r.z1), -0.4, 0, 'kz_wet_floor');
  wallX(L, r.x0 + 0.4, r.x1 - 1, r.z0 - 0.4, r.z0, 0, 5.4, DARK);
  wallX(L, r.x0 + 0.4, r.x1 - 1, r.z1, r.z1 + 0.4, 0, 5.4, DARK);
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
      'met_terrazzo',
    );
    box(L, x0, x1, Y.pit, -0.3, s < 0 ? -7 : 6, s < 0 ? -6 : 7, DARK);
    for (let x = x0 + 2; x < x1; x += 4)
      mblock(L, 'met_platform_edge', x, -0.3, s * 6.5, 4, 0.3, 1, {
        yaw: s < 0 ? 0 : PI,
        material: 'met_platform_edge_strip',
      });
  }
  const top = 9.4;
  wallX(L, x0, x1, -14, -13, 0, top, DARK, [{ a: -9.5, b: -6.5, top: 3 }]);
  wallX(L, x0, x1, 13, 14, 0, top, DARK, [
    { a: -23, b: -19, top: 3.2 },
    { a: 1, b: 4, top: 3 },
    { a: 22, b: 24, top: 2.8 },
  ]);
  for (const [a, b, z0, z1] of [
    [-10, -6, -14, -13],
    [-23, -19, 13, 14],
    [1, 4, 13, 14],
    [22, 24, 13, 14],
  ])
    slab(L, R(a, b, z0, z1), -0.4, 0, DARK);
  wallZ(L, -14, 14, x0 - 1, x0, 0, 15.5, DARK, [{ a: -4, b: 4, top: 5 }]);
  wallZ(L, -14, 14, x1, x1 + 1, Y.pit, 15.5, DARK, [{ a: -6, b: 6, top: 2.6 }]);
  slab(L, R(x0, x1, -14, 14), 15.2, 15.5, DARK, up);
  for (const x of [-27.6, -20, -12, -4, 4, 12, 20, 27.6])
    mblock(L, 'met_vault_rib', x, Y.vaultBase, 0, 0.8, 6.1, 0.8, {
      ...up,
      material: DARK,
    });
  for (let x = -24; x <= 24; x += 8)
    mblock(L, 'met_vault_coffer_bay', x, Y.vaultSpring, 0, 7.2, 0.2, 0.8, {
      ...up,
      material: DARK,
    });
  for (const s of [-1, 1])
    for (const x of [-27.4, -12, -4, 12, 20, 27.4])
      if (!(s < 0 && (x === -4 || x === -12)))
        box(
          L,
          x - 0.4,
          x + 0.4,
          0,
          Y.vaultBase,
          s < 0 ? -13 : 12.4,
          s < 0 ? -12.4 : 13,
          DARK,
        );
}

function canal(L) {
  slab(L, R(-29, 34, -6, 6), Y.pit - 0.4, Y.pit, 'met_ballast');
  for (const z of [-3.5, TRAIN_Z])
    for (let x = -22; x <= 32; x += 4)
      decor(L, 'met_track_segment', x, Y.pit, z);
  // Pomost od bramy: łączy śluzę z oboma peronami.
  slab(L, R(-28, BRIDGE_X, -6, 6), -0.4, 0, 'tread_plate');
  slab(L, R(-29, -28, -4, 4), -0.4, 0, 'tread_plate');
  collider(L, BRIDGE_X - 0.06, BRIDGE_X, 0, 1.1, -5.9, 5.9);
  railBars(L, 'z', -5.9, 5.9, 0, BRIDGE_X - 0.03);
  for (const z of [-4, 0, 4])
    box(L, -26.8, -26.4, Y.pit, -0.4, z - 0.2, z + 0.2, 'rust');
}

function train(L) {
  for (const x of TRAIN_X) {
    decor(L, 'met_train_car', x, Y.rail, TRAIN_Z, PI);
    collider(L, x - 6.75, x + 6.75, Y.rail, 2.3, TRAIN_Z - 1.4, TRAIN_Z + 1.4);
  }
  decor(L, 'met_train_cab', -14.99, Y.rail, TRAIN_Z, -Q);
  collider(L, -15.98, -14, Y.rail, 2.3, TRAIN_Z - 1.4, TRAIN_Z + 1.4);
}

function mezzanine(L) {
  const { x0, x1, z0, z1 } = DECK;
  const y = Y.gallery;
  box(L, x0, x1, y - 0.25, y, z0, z1, 'tread_plate', { walkable: true });
  box(L, x0, x1, y - 0.5, y - 0.25, z1 - 0.25, z1, 'rust');
  for (const x of [4.2, 10.9, 16.9, 23.8])
    box(L, x - 0.14, x + 0.14, 0, y - 0.25, z1 - 0.28, z1, 'rust');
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
  decor(L, 'met_stairs_steel', x0 - 4.22, 0, -11.5, Q);
  ramp(L, 'x', x0 - 8.7, 0, x0, y, -11.5, 1.8, { visible: false });
  // Kontenery pod pomostem: dwa piętra domów, za nimi magazyn.
  for (const [x, low, high] of [
    [-14.9, 'navy', 'ochre'],
    [7.4, 'navy', 'ochre'],
    [13.8, 'graphite', 'navy'],
  ])
    [low, high].forEach((tone, i) =>
      mblock(
        L,
        `port_container_20_${tone}`,
        x,
        i * 2.6,
        -11.7,
        6.06,
        2.59,
        2.44,
        { material: 'corrugated' },
      ),
    );
}

function footbridge(L) {
  const { x0, x1 } = FOOTBRIDGE;
  const y = Y.gallery;
  box(L, x0, x1, y - 0.25, y, DECK.z1, GALLERY_S.z0, 'tread_plate', {
    walkable: true,
  });
  for (const x of [x0, x1 - 0.06]) {
    collider(L, x, x + 0.06, y, y + 1.1, DECK.z1, GALLERY_S.z0);
    railBars(L, 'z', DECK.z1, GALLERY_S.z0, y, x + 0.03);
  }
  for (const z of [-6.6, 6.6])
    for (const x of [x0 + 0.1, x1 - 0.1])
      box(L, x - 0.1, x + 0.1, 0, y - 0.25, z - 0.1, z + 0.1, 'rust');
  const g = GALLERY_S;
  slab(L, g, y - 0.25, y, 'tread_plate', { walkable: true });
  for (const [a, b] of [
    [g.x0, x0],
    [x1, g.x1],
  ]) {
    collider(L, a, b, y, y + 1.1, g.z0, g.z0 + 0.08);
    railBars(L, 'x', a, b, y, g.z0 + 0.04);
  }
  collider(L, g.x0, g.x0 + 0.08, y, y + 1.1, g.z0, g.z1);
  railBars(L, 'z', g.z0 + 0.3, g.z1, y, g.x0 + 0.04);
  for (const x of [g.x0 + 0.15, g.x1 - 0.15])
    box(L, x - 0.12, x + 0.12, 0, y - 0.25, 10.05, 10.29, 'rust');
  decor(L, 'met_stairs_steel', g.x1 + 4.22, 0, 11.5, -Q);
  ramp(L, 'x', g.x1 + 8.7, 0, g.x1, y, 11.5, 1.8, { visible: false });
}

function portal(L) {
  for (const z of [-3.5, 3.5])
    decor(L, 'met_tunnel_portal', 27.5, Y.pit, z, -Q, { scale: 0.75 });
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
  room(L, BAR, { ...common, h: 3, skip: ['s'] });
  room(L, SERVER, { ...common, h: 3.4, skip: ['n'] });
  room(L, PUMPS, { ...common, h: 3.4, skip: ['n'] });
  room(L, MEMORIAL, { ...common, h: 3.4, skip: ['n'] });
  steelwork(L, BAR, 'n', 3);
  steelwork(L, BAR, 'w', 3);
  steelwork(L, BAR, 'e', 3);
  steelwork(L, BAR, 's', 3, [[-10, 4]]);
  for (const side of ['w', 'e', 's']) {
    steelwork(L, SERVER, side, 3.4);
    steelwork(L, PUMPS, side, 3.4);
  }
  steelwork(L, MEMORIAL, 'w', 3.4);
  steelwork(L, MEMORIAL, 'e', 3.4);
  steelwork(L, FORGE, 'n', 4.2);
  steelwork(L, FORGE, 's', 4.2);
  steelwork(L, FORGE, 'w', 8);
  steelwork(L, FORGE, 'e', 8, [[-5.8, 5.8]]);
}
