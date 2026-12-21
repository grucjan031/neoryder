// Bar z kuchnią, serwerownia z radiem, pompy, ściana zaginionych.
import {
  C,
  PI,
  Q,
  box,
  collider,
  decor,
  fireBarrel,
  furn,
  fx,
  hangLamp,
  light,
  neonText,
  panel,
} from './_kit.mjs';

/** Beczka Tomasza w barze. */
export const BAR_FIRE = { x: -8.2, z: -17.6 };

export function buildRooms(L) {
  bar(L);
  server(L);
  pumps(L);
  memorial(L);
}

function bar(L) {
  // Lada wzdłuż wschodniej ściany, okienko Heli w głębi, boksy po zachodniej.
  furn(L, 'met_bar_counter', 1.1, 0, -20.95, -Q);
  furn(L, 'met_bar_counter', 1.1, 0, -17.3, -Q, { scale: 0.8 });
  for (const z of [-15.8, -17.4, -20, -21.4])
    furn(L, 'met_bar_stool', -0.2, 0, z, 0, { h: 0.48 });
  furn(L, 'dc_bottle_shelf', 3.6, 0, -18.9, -Q);
  decor(L, 'met_canteen_counter', -5.5, 0, -20.1, 0);
  collider(L, -8, -3, 0, 1.08, -20.6, -19.6, { material: 'wood' });
  furn(L, 'met_canteen_range', -5.5, 0, -22.55, 0, { h: 1 });
  for (const z of [-15.8, -18.9]) {
    furn(L, 'met_booth_sofa', -12.45, 0, z, Q, { h: 0.45 });
    furn(L, 'met_booth_table', -11, 0, z, Q, { h: 0.76 });
    hangLamp(L, -11, 2.05, z, 'violet', 3, 0.5);
  }
  // Surowy beton nad boazerią z blachy.
  panel(L, 'tiles', 'concrete_raw_cast', -12.99, 1.95, -18.5, 7.6, 0.9, Q);
  furn(L, 'met_jukebox', -12.55, 0, -21.7, Q);
  // Stół z klaserem.
  box(L, -4.35, -2.65, 0.75, 0.82, -15.6, -14.8, 'wood');
  for (const x of [-4.2, -2.8])
    box(L, x - 0.04, x + 0.04, 0, 0.75, -15.55, -14.85, 'wood');
  fireBarrel(L, BAR_FIRE.x, 0, BAR_FIRE.z);
  L.fires.push({ position: { ...BAR_FIRE, y: 0.95 }, size: 0.75 });
  for (const z of [-16.5, -19.5])
    decor(L, 'met_pipe_run_ceiling', -10.6, 2.3, z, 0);
  for (const x of [-6.6, -1.6])
    decor(L, 'fus_overhead_cable_tray', x, 2.15, -16.9, Q);
  for (const z of [-17, -19, -21]) hangLamp(L, 1.1, 2.15, z, 'amber', 3, 0.5);
  hangLamp(L, -5.5, 2.2, -20.1, 'amber', 3, 1.6);
  neonText(L, 'OSTATNI KURS', 3.97, 2.55, -18.9, 3, 0.45, -Q, C.violet);
  neonText(L, 'OSTATNI KURS', -8, 3.35, -12.97, 2.8, 0.42, 0, C.violet);
  light(L, 0.6, 2, -18.9, C.violet, 14, 7);
  light(L, -5.5, 2, -20.4, C.amber, 12, 6);
  light(L, BAR_FIRE.x, 1.9, BAR_FIRE.z, C.amber, 14, 7);
  light(L, -8, 2.6, -13.2, C.violet, 6, 5);
  light(L, -11.4, 1.9, -17.4, C.violet, 9, 5);
  for (const x of [-7, -5.5, -4]) fx(L, 'steam', x, 1.5, -22.4, 0.5);
}

function server(L) {
  panel(L, 'tiles', 'concrete_raw_cast', 11.99, 2.1, 18.6, 5, 1.2, -Q);
  furn(L, 'met_server_core', 3, 0, 18.8, 0, { scale: 0.85 });
  furn(L, 'met_server_rack_row', -1.5, 0, 18.4, Q);
  furn(L, 'met_server_rack_row', 1.6, 0, 21.5, PI);
  furn(L, 'blm_hacker_desk', 7.2, 0, 21.4, PI);
  decor(L, 'cave_monitor_wall', 10.4, 0, 20.9, PI);
  collider(L, 8.9, 12, 0, 2.4, 20.6, 22);
  furn(L, 'blm_crt_stack', 6.2, 0, 14.6, 0);
  // Radio Leny pod wschodnią ścianą.
  furn(L, 'met_radio_rack', 11.5, 0, 17.6, -Q);
  furn(L, 'met_canteen_table', 11.2, 0, 15.2, Q, { scale: 0.7, h: 0.7 });
  box(L, 11, 11.5, 0.7, 1.05, 15.25, 15.95, 'rust');
  neonText(L, 'NA ANTENIE', 11.97, 2.7, 15.2, 1.9, 0.35, -Q, C.amber, {
    flicker: { pattern: 'pulse', strength: 0.2, periodS: 4 },
  });
  for (const z of [16, 20]) decor(L, 'fus_overhead_cable_tray', 0, 2.5, z, 0);
  for (const z of [16, 20]) decor(L, 'fus_overhead_cable_tray', 6, 2.5, z, 0);
  decor(L, 'cave_cable_run_a', 5, 0.01, 17.2, 0.3);
  decor(L, 'cave_cable_run_a', 6, 0.01, 20, -0.2);
  hangLamp(L, 11, 2.1, 15.2, 'amber', 3.4, 0.5);
  light(L, 3, 2.6, 16.6, C.violet, 12, 6);
  light(L, 8, 1.9, 20, C.green, 4, 4);
  light(L, 10, 1.9, 15.4, C.amber, 9, 5);
  panel(L, 'screen', 'screen_comms', 7.2, 2.3, 21.94, 1.8, 1, PI);
}

function pumps(L) {
  furn(L, 'met_power_turbine', 21.6, 0, 20.4, PI);
  furn(L, 'met_switchgear', 26.5, 0, 16.4, -Q);
  furn(L, 'met_switchgear', 26.5, 0, 18, -Q);
  decor(L, 'fus_wall_pipe_manifold', 18.35, 0, 17, Q);
  collider(L, 18, 18.6, 0, 3, 15, 19);
  light(L, 22, 2.4, 17.6, C.amber, 14, 7);
  hangLamp(L, 22, 2.6, 17.6, 'amber', 3.4, 1.4);
  for (const z of [15.4, 19]) decor(L, 'met_pipe_run_ceiling', 22, 2.6, z, 0);
}

function memorial(L) {
  furn(L, 'met_memorial_altar', -21, 0, 18.6, PI, { scale: 0.85 });
  decor(L, 'met_memorial_wall', -21, 0.4, 18.8, PI, { scale: 0.9 });
  neonText(L, 'WRÓĆCIE DO NAS', -21, 2.95, 18.96, 2.4, 0.36, PI, C.white);
  light(L, -21, 1.9, 17, C.amber, 9, 6);
}
