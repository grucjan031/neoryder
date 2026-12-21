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
  pt,
} from './_kit.mjs';
import { FORGE, LOCK } from './_shell.mjs';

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

export function buildForge(L) {
  hero(L, 'kz_forge_bench', 'met_weapon_bench', -43.2, -6, 0, { h: 1.1 });
  hero(L, 'kz_armor_frame', 'res_armor_display_stand', -37.4, -7.2, 0);
  hero(L, 'kz_talent_ring', 'met_talent_terminal', -37.4, 5, PI, { h: 0.6 });
  hero(L, 'kz_station_model', 'lab_briefing_holotable', -43.2, 5.6, PI, {
    h: 1.0,
  });
  // Szafki i półki wypełniają wnęki między stanowiskami.
  furn(L, 'res_garage_tool_wall', -46.6, 0, -8.7, 0);
  furn(L, 'lab_prototype_weapon_rack', -40.4, 0, -8.5, 0);
  furn(L, 'city_crates', -40.2, 0, 8.2, 0.2);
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
  } catch {
    for (const s of [-1, 1])
      box(L, -34.6, -34, 0, 5, s > 0 ? 4 : -4.6, s > 0 ? 4.6 : -4, 'hivis');
    box(L, -34.6, -34, 5, 5.6, -4.6, 4.6, 'hivis');
  }
}

/** Kratownica w podłodze: bursztyn prześwituje od spodu. */
function grate(L) {
  box(L, -44, -36, 0.004, 0.012, -2.5, 2.5, 'rubber');
  for (let x = -43.5; x < -36; x += 1)
    box(L, x - 0.07, x + 0.07, 0.012, 0.018, -2.4, 2.4, 'neon_amber');
  for (let i = 0; i <= 16; i++) {
    const x = -44 + i * 0.5;
    box(L, x - 0.05, x + 0.05, 0.02, 0.05, -2.5, 2.5, 'metal');
  }
  for (let z = -2.5; z <= 2.5; z += 0.5)
    box(L, -44, -36, 0.03, 0.06, z - 0.05, z + 0.05, 'metal');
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
      decor(L, 'met_pipe_run_ceiling', x, 3.5, s * 8.4, 0);
  }
  for (const z of [-3, 0, 3])
    decor(L, 'fus_overhead_cable_tray', -41, 6.4, z, 0);
  for (const [x, z] of [
    [-47, -4],
    [-39, 0],
    [-40, 5],
  ])
    decor(L, 'city_cable_span', x, 7.2, z, z ? 0.5 : Q);
  furn(L, 'cave_case_stack', -48.4, 0, 6, 0.4, { solid: false });
  collider(L, -49.6, -47.4, 0, 1.1, 5.2, 6.8);
  furn(L, 'city_generator', -34.9, 0, -8.2, 0);
  decor(L, 'met_cable_bundle_wall', -49.85, 2.2, 0, Q);
  furn(L, 'met_switchgear', -49.5, 0, -1.6, Q);
  furn(L, 'met_switchgear', -49.5, 0, 1.6, Q);
}

function trophies(L) {
  const z = LOCK.z0;
  for (const x of [-32.3, -29.75])
    furn(L, 'res_trophy_case_tall', x, 0, z + 0.44, 0, { scale: 0.95 });
  box(L, -31.5, -30.5, 2.1, 2.16, z + 0.3, z + 0.6, 'metal', {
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
  light(L, -31, 3.4, -2.6, C.white, 5, 5);
  glow(L, 'down', -31, 3.6, z + 0.04, 4, 2.4, 0, C.white, 0.25);
}
