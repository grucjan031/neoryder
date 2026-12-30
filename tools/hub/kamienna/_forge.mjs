// Kuźnia: cztery stanowiska wokół pustego środka, śluza z trofeami (kadr od spawnu na wschód).
import {
  C,
  PI,
  Q,
  box,
  collider,
  decor,
  dims,
  furn,
  hangLamp,
  fx,
  glow,
  light,
  panel,
  pt,
} from './_kit.mjs';
import { FORGE, LOCK } from './_shell.mjs';

/** Bramki u wylotu śluzy; między słupkami zostają przejścia po 2,7 m. */
const GATE_X = -27.67;
const GATE_Z = [-2.5, 0.5, 3.5];
/** Model docelowy, a do czasu jego powstania zastępczy. */
function hero(L, model, fallback, x, z, yaw, opts) {
  let id = model;
  try {
    dims(model);
  } catch {
    id = fallback;
  }
  return furn(L, id, x, 0, z, yaw, opts);
}

/** Miejsce Kuriera przy zachodniej bramie (lico na wschód). */
export const NOOK = { x: -49.82, z: -3.78 };
const GALLERY_Y = 4.4;

/** Galerie nad stanowiskami: nikt tam nie wchodzi z ulicy, ale z dołu widać, czyje są. */
function galleries(L) {
  decor(L, 'kz_parts_cabin', -38.9, GALLERY_Y, -8.14, 0);
  glow(L, 'soft', -39.45, 5.9, -7.3, 4.4, 2.6, 0, C.amber, 0.22);
  decor(L, 'kz_scooter_stand', -44.2, GALLERY_Y, -7.9, 0.2);
  decor(L, 'kz_drone_racks', -39.6, GALLERY_Y, 8.1, PI);
  glow(L, 'soft', -39.6, 5.7, 8.7, 5.4, 2.8, PI, C.blue, 0.9);
  decor(L, 'kz_gallery_stores', -45.4, GALLERY_Y, 8.2, PI);
}

export function buildForge(L) {
  hero(L, 'kz_forge_bench', 'met_weapon_bench', -43.2, -6, 0, { h: 1.1 });
  hero(L, 'kz_armor_frame', 'res_armor_display_stand', -37.4, -7.2, 0);
  hero(L, 'kz_talent_ring', 'met_talent_terminal', -37.4, 5, PI, { h: 0.6 });
  hero(L, 'kz_station_model', 'lab_briefing_holotable', -43.2, 5.6, PI, {
    h: 1.0,
  });
  collider(L, -38.01, -36.79, 0.6, 1.22, 4.62, 5.61);
  // Szafki i półki wypełniają wnęki między stanowiskami.
  furn(L, 'kz_tool_wall', -46, 0.75, -8.62, 0);
  furn(L, 'kz_weapon_rack', -40.4, 0, -8.5, 0);
  for (const [x, z, tone] of [
    [-43.2, -5.6, 'amber'],
    [-37.4, -6.4, 'white'],

    [-43.2, 5.4, 'blue'],
  ])
    hangLamp(L, x, 4.6, z, tone, 7.8, 1.4);
  gate(L);
  grate(L);
  stations(L);
  clutter(L);
  trophies(L);
  // Jedno mocne światło na stanowisko; środek zostaje ciemny.
  light(L, -43.2, 2.9, -4.8, C.amber, 20, 8);
  light(L, -37.4, 2.9, -5.2, C.white, 11, 6);
  light(L, -37.6, 3.1, 4.6, C.violet, 24, 8);
  light(L, -43.2, 2.7, 4.6, C.blue, 18, 7);
  fx(L, 'sparks', -43.2, 1.3, -5.8, 0.7);
  for (const z of [-4.6, 4.6]) fx(L, 'steam', -34.8, 0.1, z, 0.6);
}

function gate(L) {
  try {
    dims('kz_blast_gate');
    decor(L, 'kz_blast_gate', FORGE.x1, 0, 0, -Q);
    for (const z of [-4.75, 4.75])
      collider(L, FORGE.x1 - 0.95, FORGE.x1, 0, 5, z - 0.7, z + 0.7);
  } catch {
    for (const s of [-1, 1])
      box(L, -34.6, -34, 0, 5, s > 0 ? 4 : -4.6, s > 0 ? 4.6 : -4, 'hivis');
    box(L, -34.6, -34, 5, 5.6, -4.6, 4.6, 'hivis');
  }
}

/** Kratownica w podłodze: bursztyn prześwituje od spodu. */
function grate(L) {
  decor(L, 'kz_floor_grate', -40, 0, 0);
}

const station = (id, label, x, z, size, at, color, sign) => ({
  id,
  focus: { position: { x, y: 1.1, z }, size },
  position: at,
  radius: 1.1,
  label,
  sign: { ...sign, color },
});

function stations(L) {
  // Jasny akcent interakcji na każdym stanowisku.
  for (const [x0, x1, y, z] of [
    [-42.2, -41.6, 1.02, -5.35],
    [-37.7, -37.1, 0.5, -6.62],
    [-36.2, -35.7, 1.0, 4.9],
    [-43.6, -43.1, 1.02, 4.62],
  ])
    box(L, x0, x1, y, y + 0.03, z - 0.08, z + 0.08, 'metal', {
      interactive: true,
    });
  L.stations.push(
    station(
      'workshop',
      'WARSZTAT',
      -43.2,
      -6,
      { x: 3.6, y: 2.2, z: 1.8 },
      pt(-43.2, -4),
      C.amber,
      {
        position: { x: -43.2, y: 3.75, z: -6.96 },
        size: { w: 2.2, h: 0.42 },
        yaw: 0,
      },
    ),
    station(
      'equipment',
      'EKWIPUNEK',
      -37.4,
      -7.2,
      { x: 2.8, y: 2.6, z: 1.6 },
      pt(-37.4, -4.6),
      C.white,
      {
        position: { x: -37.4, y: 3.75, z: -6.96 },
        size: { w: 2.4, h: 0.42 },
        yaw: 0,
      },
    ),
    station(
      'upgrades',
      'ROZBUDOWA',
      -43.2,
      5.6,
      { x: 3, y: 1.8, z: 1.8 },
      pt(-43.2, 3.6),
      C.blue,
      {
        position: { x: -43.2, y: 3.75, z: 6.96 },
        size: { w: 2.4, h: 0.42 },
        yaw: PI,
      },
    ),
    station(
      'talents',
      'TALENTY',
      -37.4,
      5,
      { x: 3.4, y: 3, z: 3 },
      pt(-37.4, 1.8),
      C.violet,
      {
        position: { x: -37.2, y: 3.75, z: 6.96 },
        size: { w: 2.2, h: 0.42 },
        yaw: PI,
      },
    ),
  );
}

function clutter(L) {
  for (const s of [-1, 1]) {
    for (const x of [-48, -44, -40, -36])
      // Południową ścianę zajmują brama i okna Dolnej: rury idą wyżej, przy suficie galerii.
      if (s < 0) decor(L, 'kz_pipe_run', x, 3.5, s * 8.4, 0);
  }
  for (const z of [-3, 0, 3])
    for (const x of [-46.5, -42.5, -38.5])
      // Środek zostaje pusty: korytko przecinało napisy na zachodniej ścianie.
      if (z) decor(L, 'kz_cable_tray', x, 6.6, z, 0);
  for (const [x, z] of [
    [-47, -4],
    [-39, 0],
    [-40, 5],
  ])
    decor(L, 'kz_cable_span', x, 6.4, z, z ? 0.5 : Q);
  furn(L, 'kz_generator', -34.9, 0, -8.2, 0);
  // Zachodnia brama: tędy wraca się z miasta. Zamknięta, zanim ktokolwiek zdejmie plecak.
  decor(L, 'kz_gate_shutter', -49.72, 0, 0, Q);
  collider(L, -50, -49.4, 0, 5, -2.3, 2.3);
  // Naświetle nad bramą: bez niego wejście z miasta ginie w mroku.
  for (const z of [-1.3, 1.3]) hangLamp(L, -48.6, 5.2, z, 'amber', 6.4, 0.9);
  // Po M17 światło spod bramy przejmuje zapalona latarnia na suwnicy (`_campaign.mjs`), po M20 wraca.
  const visibleFrom = { x0: -50, x1: -36, z0: -9, z1: 9 };
  for (const gate of [
    { until: 'm17-przerwa-w-dostawie' },
    { after: 'm20-cisza' },
  ])
    light(L, -47.9, 3.7, -1.5, C.amber, 16, 7, { visibleFrom, ...gate });
  furn(L, 'kz_switchgear', -49.5, 0, -5.95, Q);
  furn(L, 'kz_coat_rack', -48.6, 0, -8.82, 0, { scale: 0.92 });
  // Gabinet Wolan: biurko i leżanka za makietą stacji.
  furn(L, 'kz_medic_desk', -49.58, 0, 6.9, Q);
  // Fotel Wolan, co noc o kawałek bliżej warsztatu.
  furn(L, 'kz_armchair', -48.5, 0, 4.9, Q, { h: 0.445 });
  collider(L, -48.95, -48.75, 0.445, 1.13, 4.37, 5.43);
  furn(L, 'kz_cot', -39.9, 0, 8.5, 0, { h: 0.5 });
  galleries(L);
  // Miejsce Kuriera: pierwsza rzecz po prawej, kiedy się wraca. Dary na półce dokłada `_campaign.mjs`.
  decor(L, 'kz_kurier_nook', NOOK.x, 0, NOOK.z, Q);
  glow(L, 'radial', -49.7, 1.45, NOOK.z, 3.4, 2.8, Q, C.amber, 0.22);
  collider(L, -50, NOOK.x + 0.48, 0, 0.46, NOOK.z - 1.05, NOOK.z + 1.05);
  // Suwnica pod stropem.
  decor(L, 'kz_gantry_crane', -40.4, 5.9, 0, Q);
}

function trophies(L) {
  const z = LOCK.z0;
  for (const x of [-32.3, -29.75])
    furn(L, 'kz_trophy_case', x, 0, z + 0.44, 0, { scale: 0.95 });
  box(L, -31.12, -30.93, 2.1, 2.16, z + 0.3, z + 0.6, 'metal', {
    interactive: true,
  });
  L.stations.push(
    station(
      'trophies',
      'TROFEA',
      -31,
      z + 0.5,
      { x: 4.6, y: 2.2, z: 0.95 },
      pt(-31, -3),
      C.white,
      {
        position: { x: -31, y: 3, z: z + 0.03 },
        size: { w: 2, h: 0.38 },
        yaw: 0,
      },
    ),
  );
  light(L, -31, 3.4, -2.8, C.white, 15, 6, { cone: true });
  hangLamp(L, -31, 3.45, -3.4, 'white', 5.4, 2.4);
  // Naprzeciw trofeów: ludzie, dla których się je przynosi.
  const s = LOCK.z1 - 0.03;
  panel(L, 'poster', 'mural_spark', -32.3, 2.6, s, 2.4, 1.2, PI, { glow: 0.3 });
  glow(L, 'up', -32.3, 1.8, s - 0.05, 2.6, 3, PI, C.amber, 0.25);
  furn(L, 'kz_signal_lamp', -32.85, 0, 4.6, PI);
  // Pulpit wartownika i dawne bramki biletowe; trójnogi i licznik dokłada `HubTurnstilesView`.
  furn(L, 'kz_entry_desk', -32.2, 0, 3.4, PI, { h: 1.03 });
  for (const z of GATE_Z)
    furn(L, 'kz_entry_pedestal', GATE_X, 0, z, 0, { inset: 0.02 });
  decor(L, 'kz_entry_gantry', GATE_X, 0, 0, 0);
  for (const s of [-1, 1])
    collider(
      L,
      GATE_X - 0.25,
      GATE_X + 0.25,
      0,
      3.3,
      s * 4.65 - 0.17,
      s * 4.65 + 0.17,
    );
  // Żarówki bramy świecą na przejścia.
  for (const z of [-1, 2]) {
    glow(L, 'down', GATE_X, 1.45, z, 2.4, 2.3, Q, C.amber, 0.3);
    glow(L, 'down', GATE_X, 1.45, z, 2.4, 2.3, -Q, C.amber, 0.3);
  }
  furn(L, 'kz_entry_coats', -27.62, 0, 5.95, Q);
  light(L, -31, 2.2, 3.4, C.amber, 7, 5);
  for (const lz of [-2.2, 2.2])
    for (const x of [-32.4, -29.4])
      decor(L, 'kz_cable_tray', x, 4.6, lz, 0, { scale: 0.8 });
}
