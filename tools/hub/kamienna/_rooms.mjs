// Bar z kuchnią, serwerownia z radiem, pompy, ściana zaginionych.
import {
  C,
  PI,
  Q,
  collider,
  decor,
  fireBarrel,
  furn,
  fx,
  glow,
  hangLamp,
  light,
  neonText,
  panel,
} from './_kit.mjs';

/** Beczka Tomasza w barze. */
export const BAR_FIRE = { x: -8.2, z: -17.6 };
/** Para znad kuchni Heli (hideoutAmbience.json bierze te same punkty). */
export const STOVE_STEAM = [-7, -5.5, -4].map((x) => ({ x, y: 1.5, z: -22.4 }));

export function buildRooms(L) {
  bar(L);
  server(L);
  pumps(L);
  memorial(L);
}

/** Lampa stołowa: klosz pod stropem, stożek i mała plama na blacie. */
function pendant(L, x, z, tone, power, range = 5) {
  hangLamp(L, x, 2.2, z, tone, 3, 0.5);
  light(L, x, 2.15, z, C[tone], power, range, { cone: true });
}

function bar(L) {
  // Scena w głębi po lewej, lada po prawej, kuchnia Heli na wprost.
  furn(L, 'kz_bar_stage', -11.85, 0, -18.4, Q, { h: 0.35 });
  collider(L, -12.93, -12.24, 0.35, 2.55, -20.28, -16.52);
  // Kurtyna z głośnikami przy ścianie, a przed nią perkusja i wzmacniacze.
  collider(L, -13, -12.62, 0.35, 2.4, -20.4, -16.4);
  collider(L, -12.45, -11.75, 0.35, 1.1, -20.2, -19.4);
  collider(L, -12.05, -11.05, 0.35, 1.1, -19.4, -18.1);
  // Krzesło muzyka stoi w modelu podestu; tu tylko jego siedzisko.
  collider(L, -12, -11.68, 0.35, 0.777, -17.93, -17.5);
  light(L, -10.6, 2.6, -18.4, C.violet, 11, 6);
  furn(L, 'kz_jukebox', -12.55, 0, -15.2, Q);
  furn(L, 'kz_booth_sofa', -11.3, 0, -22.45, 0, { h: 0.45 });
  collider(L, -12.6, -10, 0.45, 1.05, -22.91, -22.7);
  furn(L, 'kz_booth_table', -11.3, 0, -21.25, 0, { h: 0.76, scale: 0.9 });
  decor(L, 'kz_bottles', -11.2, 0.71, -21.25, 0.4, { scale: 0.7 });
  pendant(L, -11.3, -21.3, 'amber', 7);
  // Lada, półka z butelkami i jeden stały klient na każdy metr.
  furn(L, 'kz_bar_counter', 1.1, 0, -20.95, -Q);
  furn(L, 'kz_bar_counter', 1.1, 0, -17.3, -Q, { scale: 0.8 });
  for (const z of [-15.8, -17.4, -20, -21.4])
    furn(L, 'kz_bar_stool', -0.2, 0, z, 0, { h: 0.48 });
  furn(L, 'kz_bottle_shelf', 3.6, 0, -18.9, -Q);
  furn(L, 'kz_barrel_rack', 3.35, 0, -22.1, -Q, { scale: 0.85 });
  light(L, 2.3, 2.3, -18.9, C.amber, 10, 5);
  // Bez lampy pośrodku: zasłaniała neon nad półką z butelkami.
  for (const z of [-16.7, -21.4]) hangLamp(L, 1.1, 2.15, z, 'amber', 3, 0.5);
  light(L, 0.4, 2, -20.6, C.amber, 8, 5);
  // Stoliki między sceną a ladą.
  for (const [x, z] of [[-10.2, -14.85]]) {
    furn(L, 'kz_bar_table', x, 0, z, 0);
    decor(L, 'kz_bottles', x, 1.08, z, 0.5, { scale: 0.8 });
  }
  // Stół bilardowy: jedyny równy blat w promieniu dwóch stacji.
  furn(L, 'kz_billiard', -3.4, 0, -17.42, 0, {
    h: 0.85,
    scale: 0.9,
    inset: 0.12,
  });
  pendant(L, -3.5, -17.42, 'white', 9);
  decor(L, 'kz_rug', -10, 0.005, -18.2, Q, { scale: 0.95 });
  for (const [x, z, tone] of [
    [-9.8, -16.4, 'amber'],
    [-6.6, -15, 'green'],
    [-1.4, -16.4, 'violet'],
  ]) {
    decor(L, `kz_lantern_${tone}`, x, 2, z, 0);
    glow(L, 'soft', x, 2.4, z + 0.3, 1.4, 1.4, 0, C[tone], 0.2);
  }
  // Kuchnia.
  decor(L, 'kz_canteen_counter', -5.5, 0, -20.1, 0);
  collider(L, -8, -3, 0, 1.08, -20.6, -19.6, { material: 'wood' });
  furn(L, 'kz_canteen_range', -5.5, 0, -22.55, 0, { h: 1 });
  furn(L, 'kz_produce_crates', -1.3, 0, -22.3, 0, { scale: 0.8 });
  hangLamp(L, -5.5, 2.2, -20.1, 'amber', 3, 1.6);
  light(L, -5.5, 2.1, -20.9, C.amber, 13, 6);
  for (const p of STOVE_STEAM) fx(L, 'steam', p.x, p.y, p.z, 0.5);
  // Stół z klaserem.
  furn(L, 'kz_album_table', -3.5, 0, -15.2, PI, { h: 0.82 });
  hangLamp(L, -3.5, 2.2, -15.2, 'amber', 3, 0.5);
  fireBarrel(L, BAR_FIRE.x, 0, BAR_FIRE.z);
  L.fires.push({ position: { ...BAR_FIRE, y: 0.95 }, size: 0.75 });
  light(L, BAR_FIRE.x, 1.9, BAR_FIRE.z, C.amber, 14, 7);
  // Strop: rury i korytka z kablami, nisko nad głowami.
  for (const z of [-16.5, -19.5]) decor(L, 'kz_pipe_run', -10.6, 2.3, z, 0);
  for (const x of [-7.55, -2.35])
    for (const z of [-15.9, -19.9]) decor(L, 'kz_cable_tray', x, 2.35, z, Q);
  // Ściany: reklamy z tamtych czasów i menu, którego nikt nie czyta.
  panel(L, 'poster', 'met_ad_zylokrag', -10.9, 2.12, -14.19, 0.95, 1.3, PI);
  panel(L, 'poster', 'met_ad_bryzolyk', -0.6, 2.12, -14.19, 0.95, 1.3, PI);
  panel(
    L,
    'poster',
    'met_market_chalk_prices',
    0.9,
    2.12,
    -14.19,
    0.93,
    1.3,
    PI,
  );
  // Rachunek rzepy: tablica Heli przy garach.
  panel(L, 'poster', 'kz_turnip_board', -0.72, 1.89, -22.81, 0.9, 1.2, 0);
  // Neon na wspornikach przed słupkami okładziny.
  neonText(L, 'OSTATNI KURS', 3.82, 2.62, -18.9, 3, 0.45, -Q, C.violet);
  light(L, -8, 2.6, -13.2, C.violet, 6, 5);
}

/** Automat Bajta przy zachodniej ścianie; ekran modelu jest 10 cm przed jego osią. */
export const ARCADE = { x: -1.5, z: 15.2, screenY: 1.36 };

function server(L) {
  // Rdzeń w środku, szafy w podkowie, nora Bajta w południowo-wschodnim rogu, radio przy wschodniej ścianie.
  furn(L, 'kz_server_core', 3, 0, 18.8, 0, { scale: 0.85, fit: true });
  furn(L, 'kz_server_rows', -1.5, 0, 18.4, Q);
  furn(L, 'kz_server_rows', 1.6, 0, 21.5, PI);
  furn(L, 'kz_net_patch', -0.78, 0, 14.01, 0);
  furn(L, 'kz_net_openrack', 4.42, 0, 14.5, 0, { inset: 0.04 });
  furn(L, 'kz_hacker_desk', 7.2, 0, 21.4, PI, { fit: true });
  furn(L, 'kz_net_fridge', 8.93, 0, 21.53, PI);
  furn(L, 'kz_parts_shelf', 10.6, 0, 21.6, PI, { scale: 0.95 });
  furn(L, 'kz_crt_wall', 6, 0, 14.5, 0);
  // Woda z kanału chłodzi serwery i suszy skarpety; prycza stoi tam, gdzie najcieplej.
  furn(L, 'kz_net_radiator', 11.99, 0, 19.43, -Q);
  furn(L, 'kz_cot', 11.08, 0, 19.4, Q, { h: 0.48 });
  decor(L, 'kz_snacks', 7.35, 0.01, 21.1, 0.4);
  // Podłoga techniczna od progu do rdzenia i kąt odpoczynku pod gniazdem kabli.
  decor(L, 'kz_net_floor', 3, 0.004, 16.2, 0);
  furn(L, 'kz_net_nook', 7.9, 0.004, 18.15, 0, { h: 0.5, inset: 0.12 });
  decor(L, 'kz_net_rat', 7.1, 0.43, 18.2, 0.6);
  decor(L, 'kz_net_nest', 7.9, 2.1, 18.2, 0);
  furn(L, 'kz_net_arcade', ARCADE.x, 0, ARCADE.z, Q);
  furn(L, 'kz_radio_booth', 10.65, 0, 15.85, -Q, { fit: true });
  furn(L, 'kz_radio_rack', 7.9, 0, 14.5, 0, { scale: 0.85 });
  neonText(L, 'NA ANTENIE', 9.6, 3, 14.05, 1.9, 0.35, 0, C.amber, {
    flicker: { pattern: 'pulse', strength: 0.2, periodS: 4 },
  });
  neonText(
    L,
    'NIT W RURZE',
    ARCADE.x + 0.375,
    1.8,
    ARCADE.z,
    0.62,
    0.13,
    Q,
    C.violet,
  );
  for (const x of [0, 4, 8]) decor(L, 'kz_cable_tray', x, 2.55, 17, 0);
  decor(L, 'kz_cable_tray', 0, 2.55, 20, 0);
  decor(L, 'kz_floor_cables', 4.9, 0.01, 20, -0.2, { scale: 0.7 });
  hangLamp(L, 9.6, 2.5, 15.85, 'amber', 3.4, 0.5);
  light(L, 9.4, 2.4, 15.85, C.amber, 10, 6);
  light(L, 3, 2.6, 16.6, C.violet, 10, 6);
  light(L, -0.4, 2.2, 18.6, C.blue, 6, 5);
  light(L, 7.8, 2.05, 19.2, C.green, 6, 5);
  panel(L, 'screen', 'screen_comms', 7, 2.3, 21.81, 1.7, 0.95, PI);
}

function pumps(L) {
  // Turbina na wprost wejścia, po obu stronach pompy, które trzymają wodę pod krawędzią peronu.
  furn(L, 'kz_turbine', 21.4, 0, 20.4, PI, { fit: true });
  furn(L, 'kz_pump_unit', 19, 0, 16.6, Q, { scale: 0.8, fit: true });
  furn(L, 'kz_switchgear', 26.5, 0, 16.4, -Q);
  furn(L, 'kz_switchgear_open', 26.5, 0, 18, -Q);
  furn(L, 'kz_power_box', 25.6, 0, 20.28, PI, { scale: 0.8 });
  decor(L, 'kz_pipe_manifold', 18.35, 0, 19.6, Q, { scale: 0.9 });
  collider(L, 18, 18.6, 0, 3, 17.8, 21.4);
  // Przewód od pompy do rozdzielni, przykryty najazdami na przejściu do turbiny.
  decor(L, 'kz_floor_cables', 22.85, 0.01, 16.45, 0.02, { scale: 0.92 });
  furn(L, 'kz_tool_cart', 24.6, 0, 14.7, 0);
  decor(L, 'kz_breaker', 27, 0.6, 19.9, -Q);
  light(L, 22, 2.4, 17.6, C.amber, 13, 7, { cone: true });
  hangLamp(L, 22, 2.6, 17.6, 'amber', 3.4, 1.4);
  light(L, 19.6, 1.9, 16.6, C.blue, 6, 5);
  fx(L, 'steam', 19.4, 2, 17.4, 0.5);
  for (const z of [15.4, 19]) decor(L, 'kz_pipe_run', 22, 2.6, z, 0);
}

function memorial(L) {
  // Jedyne ciche miejsce stacji: jedna lampa, świece i twarze.
  furn(L, 'kz_memorial_altar', -21, 0, 18.6, PI, { scale: 0.85 });
  decor(L, 'kz_memorial_wall', -21, 0.4, 18.8, PI, { scale: 0.9 });
  // Tor pamięci: gwóźdź na każde nazwisko; po M13 trzynaście jest wyjętych.
  decor(L, 'kz_memo_track', -21, 0.004, 16.05, 0, { until: 'm13-kamerton' });
  decor(L, 'kz_memo_track_back', -21, 0.004, 16.05, 0, {
    after: 'm13-kamerton',
  });
  for (const [x, z, yaw] of [
    [-23.3, 17.4, Q],
    [-18.7, 16.2, -Q],
    [-18.7, 17.7, -Q],
  ]) {
    furn(L, 'kz_shrine', x, 0, z, yaw);
    glow(
      L,
      'radial',
      x - Math.sin(yaw) * 0.54,
      0.62,
      z,
      2.6,
      2.2,
      yaw,
      C.amber,
      0.26,
    );
  }
  decor(L, 'kz_name_tags', -18, 1.25, 16.3, -Q);
  // Zachodni rząd jest krótszy: obok wisi kotara czerpni.
  decor(L, 'kz_name_tags', -24, 1.4, 17.75, Q, { scale: 0.76 });
  neonText(L, 'WRÓĆCIE DO NAS', -21, 3.05, 18.96, 2.4, 0.36, PI, C.white);
  light(L, -21, 3.1, 17.4, C.white, 4.5, 5.5);
  // Świece świecą na twarze od dołu, lampa tylko im pomaga.
  light(L, -21, 1.5, 17, C.amber, 8, 5.5, {
    flicker: { pattern: 'pulse', strength: 0.2, periodS: 2.9 },
  });
  glow(L, 'soft', -21, 1.35, 18.76, 4.4, 2, PI, C.amber, 0.3);
  hangLamp(L, -21, 3.22, 17.4, 'white', 3.4, 0.8);
}
