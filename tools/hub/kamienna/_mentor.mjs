// Czerpnia Seweryna: dawny szyb powietrza za ścianą zaginionych, wejście przez kotarę (docs/maps/hideout.md, „Czerpnia”).
// Lewitujące drobiazgi i nieruchomy deszcz rysuje `src/scenes/hubMentorView.ts`.
import {
  C,
  PI,
  Q,
  R,
  box,
  decal,
  decor,
  furn,
  fx,
  glow,
  hangLamp,
  light,
  neonText,
  panel,
  pt,
  slab,
  wallX,
  wallZ,
} from './_kit.mjs';
import { CELL, CELL_DOOR } from './_shell.mjs';

const DARK = 'kz_block_wall';
const up = { ceiling: true };
const r = CELL;
const H = 3.3;
/** Szyb nad kręgiem do ćwiczeń: środek, bok i wysokość kraty. */
export const WELL = { x: -28.4, z: 17.5, side: 2.8, top: 8.6 };
const BENCH = { x: -28.4, z: 20.42 };
export const PIANO_SEAT = { x: -30.72, z: 19.2 };
export const TEA = { x: -25.15, z: 20.25 };
/** Skrzynka dla gracza przy herbacie. */
const GUEST = { x: -25.2, z: 18.95 };

export function buildMentor(L) {
  shell(L);
  well(L);
  entrance(L);
  bench(L);
  corners(L);
  traces(L);
}

function shell(L) {
  slab(L, r, -0.4, 0, 'kz_wet_floor');
  const { z0, z1, top } = CELL_DOOR;
  box(L, r.x1, r.x1 + 0.6, -0.4, 0, z0, z1, DARK);
  wallX(L, r.x0 - 0.4, r.x1, r.z0 - 0.4, r.z0, 0, H, DARK);
  wallX(L, r.x0 - 0.4, r.x1 + 0.2, r.z1, r.z1 + 0.4, 0, H, DARK);
  wallZ(L, r.z0, r.z1, r.x0 - 0.4, r.x0, 0, H, DARK);
  // Własne lico: ściana sali zaginionych znika razem z jej wnętrzem (`HubRoomView`).
  wallZ(L, r.z0, r.z1, r.x1, r.x1 + 0.2, 0, H, DARK, [{ a: z0, b: z1, top }]);
  // Futryna z desek po stronie izby.
  for (const z of [z0 - 0.1, z1])
    box(L, r.x1 - 0.06, r.x1, 0, top + 0.1, z, z + 0.1, 'wood');
  box(L, r.x1 - 0.06, r.x1, top, top + 0.1, z0, z1, 'wood');
}

function well(L) {
  const { x, z, side, top } = WELL;
  const a = side / 2;
  const hole = R(x - a, x + a, z - a, z + a);
  // Strop z otworem i ściany szybu ponad nim.
  slab(L, R(r.x0, r.x1, r.z0, hole.z0), H, H + 0.3, DARK, up);
  slab(L, R(r.x0, r.x1, hole.z1, r.z1), H, H + 0.3, DARK, up);
  slab(L, R(r.x0, hole.x0, hole.z0, hole.z1), H, H + 0.3, DARK, up);
  slab(L, R(hole.x1, r.x1, hole.z0, hole.z1), H, H + 0.3, DARK, up);
  const wall = (x0, x1, z0, z1) =>
    box(L, x0, x1, H + 0.3, top + 0.4, z0, z1, 'kz_patch_plate', up);
  wall(hole.x0 - 0.3, hole.x1 + 0.3, hole.z0 - 0.3, hole.z0);
  wall(hole.x0 - 0.3, hole.x1 + 0.3, hole.z1, hole.z1 + 0.3);
  wall(hole.x0 - 0.3, hole.x0, hole.z0, hole.z1);
  wall(hole.x1, hole.x1 + 0.3, hole.z0, hole.z1);
  // Obręcz z kątownika trzyma krawędź otworu.
  for (const s of [-1, 1]) {
    box(
      L,
      hole.x0,
      hole.x1,
      H - 0.08,
      H + 0.32,
      z + s * a - 0.05,
      z + s * a + 0.05,
      'rust',
      up,
    );
    box(
      L,
      x + s * a - 0.05,
      x + s * a + 0.05,
      H - 0.08,
      H + 0.32,
      hole.z0,
      hole.z1,
      'rust',
      up,
    );
  }
  slab(
    L,
    R(hole.x0 - 0.3, hole.x1 + 0.3, hole.z0 - 0.3, hole.z1 + 0.3),
    top + 0.4,
    top + 0.6,
    DARK,
    up,
  );
  decor(L, 'kz_skylight', x, top - 0.12, z, 0, { scale: 0.8 });
  L.setPieces.push({
    kind: 'lightShaft',
    position: { x, y: top - 0.15, z },
    size: { x: 2.3, y: top - 0.2, z: 2.3 },
    color: C.blue,
    intensity: 0.5,
  });
  light(L, x, 4.9, z, C.blue, 20, 8.5, { groundGlow: false });
  // Widelec z dzwonnicy wisi na długiej linie, ramionami tuż nad głową.
  decor(L, 'kz_mentor_fork', x, 2.65, z, 0.5);
  box(L, x - 0.012, x + 0.012, 5.2, top, z - 0.012, z + 0.012, 'rubber');
  decal(L, 'kz_chalk_ring', x, 0.012, z, 2.7, 2.7, 0, 'floor');
}

function entrance(L) {
  const mid = (CELL_DOOR.z0 + CELL_DOOR.z1) / 2;
  const x = r.x1 + 0.6;
  decor(L, 'kz_mentor_curtain', x, 0, mid, Q);
  neonText(L, 'STROICIEL', x + 0.03, 2.86, mid, 1.5, 0.3, Q, C.violet);
  // Z peronu widać tylko skromną strzałkę przy wejściu do sali.
  neonText(L, '← STROICIEL', -23.72, 2.12, 12.97, 1.15, 0.22, PI, C.violet);
  glow(L, 'radial', x + 0.02, 2.1, mid, 2.6, 2.8, Q, C.violet, 0.2);
}

function bench(L) {
  furn(L, 'kz_mentor_bench', BENCH.x, 0, BENCH.z, PI, { h: 0.9, inset: 0.03 });
  // Jasny akcent interakcji: mosiężna listwa przy krawędzi blatu.
  box(
    L,
    BENCH.x - 0.3,
    BENCH.x + 0.3,
    0.9,
    0.925,
    BENCH.z - 0.4,
    BENCH.z - 0.3,
    'metal',
    {
      interactive: true,
    },
  );
  L.stations.push({
    id: 'mentor',
    focus: {
      position: { x: BENCH.x, y: 1.1, z: BENCH.z },
      size: { x: 2.4, y: 2, z: 1.3 },
    },
    position: pt(BENCH.x, 18.75),
    radius: 1.1,
    label: 'REZONANS',
    sign: {
      position: { x: BENCH.x, y: 2.62, z: r.z1 - 0.03 },
      size: { w: 1.9, h: 0.36 },
      yaw: 3.1416,
      color: C.violet,
    },
  });
  glow(L, 'soft', BENCH.x, 1.5, r.z1 - 0.02, 3.4, 2.2, PI, C.violet, 0.24);
  light(L, BENCH.x, 1.75, BENCH.z - 0.55, C.violet, 8, 6);
}

function corners(L) {
  // Posłanie pod północną ścianą, obok półka i latarnia.
  furn(L, 'kz_field_cot', -30.95, 0, 14.86, 0, { h: 0.5 });
  furn(L, 'kz_bookcase', -28.45, 0, 14.6, 0);
  decor(L, 'kz_lantern_amber', -28.9, 1.55, 14.6, 0.3, { scale: 0.42 });
  furn(L, 'kz_side_table', -29.68, 0, 14.75, 0.3, { scale: 0.62, h: 0.62 });
  decor(L, 'kz_coat_rack', -26.6, 0, r.z0 + 0.01, 0);
  decor(L, 'kz_boots', -26.2, 0, r.z0 + 0.3, 0.15, { scale: 0.8 });
  decor(L, 'kz_rug', -30.35, 0.006, 16.9, Q, { scale: 0.5 });
  // Pianino, które stroi od czterech lat, i skrzynka zamiast taboretu.
  furn(L, 'kz_mentor_piano', r.x0 + 0.3, 0, PIANO_SEAT.z, Q, { h: 1.3 });
  furn(L, 'kz_crate_seat', PIANO_SEAT.x, 0, PIANO_SEAT.z, 0.2, {
    h: 0.48,
    inset: 0.04,
  });
  // Kąt herbaciany pod strunami.
  furn(L, 'kz_mentor_strings', r.x1 - 0.01, 0.95, 18.62, -Q, { solid: false });
  // Lustro, które wciąż wierzy, że dół jest gdzie indziej.
  decor(L, 'run28_wall_mirror', r.x1 - 0.01, 0.95, 16.95, -Q, { scale: 0.29 });
  furn(L, 'kz_mentor_tea', TEA.x, 0, TEA.z, -Q, { h: 0.43 });
  furn(L, 'kz_crate_seat', GUEST.x, 0, GUEST.z, 0.4, { h: 0.48, inset: 0.05 });
  glow(L, 'soft', r.x1 - 0.02, 1.1, 19.6, 2.6, 2.2, -Q, C.amber, 0.4);
  decor(L, 'kz_lantern_amber', r.x1 - 0.42, 1.72, 20.42, 0, { scale: 0.5 });
  box(L, r.x1 - 0.43, r.x1 - 0.41, 2.19, H, 20.41, 20.43, 'rubber');
  light(L, r.x1 - 0.8, 1.75, 20.0, C.amber, 7, 5.5, {
    priority: 2,
    flicker: { pattern: 'pulse', strength: 0.14, periodS: 2.6 },
  });
  L.props.push({
    id: 'seat_mentor',
    kind: 'seat',
    label: 'Usiądź',
    focus: {
      position: { x: GUEST.x, y: 0.4, z: GUEST.z },
      size: { x: 0.7, y: 0.7, z: 0.7 },
    },
    sit: { position: { x: GUEST.x, y: 1.15, z: GUEST.z }, yawDeg: 62 },
  });
  // Dawna wentylacja: stojący wiatrak i rura pod stropem.
  decor(L, 'kz_wall_fan', -30.75, 1.1, r.z1 - 0.01, PI, { scale: 0.85 });
  decor(L, 'kz_pipe_run', -30, 2.75, r.z0 + 0.2, 0);
  hangLamp(L, -30.4, 2.35, 15.3, 'amber', H, 0.8);
  fx(L, 'steam', TEA.x - 0.05, 1.25, TEA.z, 0.35);
}

function traces(L) {
  // Na wprost wejścia: znak zamalowany i zdrapany, ale ściana pamięta.
  decal(L, 'kz_echo_scar', r.x0 + 0.012, 1.72, 16.35, 2.5, 2.5, Q, 'wall');
  glow(L, 'radial', r.x0 + 0.02, 1.7, 16.35, 3.6, 3.4, Q, C.violet, 0.3);
  decal(L, 'kz_chalk_forks', -30.95, 1.85, r.z0 + 0.012, 1.6, 1.6, 0, 'wall');
  const look = (id, label, x, y, z, sx, sy, sz) =>
    L.props.push({
      id,
      kind: 'look',
      label,
      focus: { position: { x, y, z }, size: { x: sx, y: sy, z: sz } },
    });
  look(
    'look_scar',
    'Obejrzyj ślad na ścianie',
    r.x0 + 0.1,
    1.7,
    16.35,
    0.4,
    2.2,
    2.2,
  );
  look(
    'look_rain',
    'Dotknij kropli',
    WELL.x,
    1.75,
    WELL.z - 0.2,
    0.9,
    0.9,
    0.9,
  );
  look('look_strings', 'Trąć strunę', r.x1 - 0.1, 1.75, 18.3, 0.4, 1.3, 1.6);
  look('look_marks', 'Policz kreski', -30.95, 1.75, r.z0 + 0.1, 1.6, 1.4, 0.4);
}
