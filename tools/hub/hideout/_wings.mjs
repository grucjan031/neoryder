// Skrzydło północne (C-N, N1–N4, toaleta) i południowe (S1–S5) — §3.2 i §3.3 docs/maps/hideout.md.
import {
  C,
  PI,
  Q,
  R,
  Y,
  bench,
  box,
  ceiling,
  collider,
  decal,
  facePanel,
  furn,
  decor,
  fireBarrel,
  railBars,
  fx,
  glow,
  light,
  mblock,
  neonText,
  panel,
  ramp,
  room,
  sign,
  slab,
  slopeBox,
  table,
  wallX,
  wallZ,
} from './_kit.mjs';

export const ROOMS = {
  CN: R(-34, 26, -17, -14),
  WC: R(26.4, 30, -17, -14),
  N1: R(-34, -18, -30, -17.4),
  N2: R(-17.6, 2, -32, -17.4),
  N3: R(4, 14, -28, -17.4),
  N4: R(14.4, 26, -28, -17.4),
  S1: R(-36, -14, 14, 32),
  S2: R(-13.6, 4, 14, 26),
  S3: R(8, 22, 14, 26),
  S4: R(24, 36, 14, 34),
  S5: R(-12, -4, 28, 32),
};

/** Drzwi z progiem: podłoga pod otworem w ścianie o grubości `t`. */
function threshold(L, axis, at, w, c0, c1) {
  if (axis === 'x') box(L, at - w / 2, at + w / 2, -0.4, 0, c0, c1, 'concrete');
  else box(L, c0, c1, -0.4, 0, at - w / 2, at + w / 2, 'concrete');
}

export function buildWings(L) {
  north(L);
  south(L);
}

function north(L) {
  const { CN, WC, N1, N2, N3, N4 } = ROOMS;
  // Korytarz C-N: strop 3,5 m; ściana północna (wspólna z N1–N4) ma 4,6 m i drzwi do pomieszczeń.
  room(L, CN, {
    h: 3.5,
    floor: 'met_terrazzo',
    wall: 'met_wall_tile_cream',
    ceilMat: 'met_vault_concrete',
    skip: ['n', 's', 'e'],
  });
  const doorsN = [
    { at: -26, w: 2 },
    { at: -10, w: 2 },
    { at: -1, w: 1.6 },
    { at: 9, w: 2 },
    { at: 21, w: 2 },
  ];
  const cnWall = wallX(
    L,
    CN.x0 - 0.4,
    CN.x1 + 0.4,
    -17.4,
    -17,
    0,
    4.6,
    'met_wall_tile_cream',
    doorsN.map((d) => ({ a: d.at - d.w / 2, b: d.at + d.w / 2, top: 2.6 })),
  );
  for (const b of cnWall)
    facePanel(L, b, 's', 'met_wall_tile_green', 0.05, 1.25, {
      tileM: 1.5,
      tint: '#dcf2e2',
    });
  for (const d of doorsN) threshold(L, 'x', d.at, d.w, -17.4, -17);
  wallZ(L, CN.z0, CN.z1, CN.x1, CN.x1 + 0.4, 0, 3.5, 'met_wall_tile_cream', [
    { a: -16.2, b: -14.8, top: 2.4 },
  ]);
  threshold(L, 'z', -15.5, 1.4, CN.x1, CN.x1 + 0.4);
  // Rury, kable i kratowe lampy pod stropem korytarza.
  for (let x = -30; x <= 22; x += 4)
    decor(L, 'met_pipe_run_ceiling', x, 3.5 - 0.68 - 0.32, -16.4);
  for (const x of [-28, -12, 6, 22])
    box(L, x - 0.5, x + 0.5, 3.12, 3.18, -15.2, -14.8, 'light_panel');
  // Mural historii stacji na długiej ścianie południowej, mapa tuneli, grzejniki i wentylacja między drzwiami.
  panel(L, 'poster', 'met_mural_exodus', -8, 1.75, -14.03, 5.2, 2.6, PI, {
    glow: 0.3,
  });
  glow(L, 'down', -8, 2.1, -14.04, 7.0, 2.8, PI, C.amber, 0.3);
  panel(L, 'poster', 'met_iskra_stencil_map', 15, 1.7, -16.93, 1.5, 1.5, 0, {
    glow: 0.35,
  });
  for (const x of [-31, -18, -5.5, 12.4, 24])
    decor(L, 'met_wall_radiator', x, 0.12, -16.82);
  for (const x of [-22, 4.6, 17.4]) decor(L, 'met_vent_unit', x, 1.75, -16.8);
  furn(L, 'bw_stn_suitcase_pile', -29.4, 0, -14.5, PI, { scale: 0.8 });
  furn(L, 'bw_stn_luggage_cart', 11.2, 0, -14.42, PI);
  furn(L, 'met_bench_station', -14.4, 0, -14.36, PI);
  decor(L, 'met_cable_bundle_wall', -16, 2.4, -16.89);
  decor(L, 'met_cable_bundle_wall', 2, 2.4, -16.89);
  light(L, -8, 3.1, -15.5, C.white, 8, 16);
  decal(L, 'floor_arrow', -14, 0.012, -15.5, 1.2, 0.6, Q, 'floor');
  decal(L, 'floor_arrow', -30, 0.012, -15.5, 1.2, 0.6, Q, 'floor');
  decal(L, 'floor_arrow', 12, 0.012, -15.5, 1.2, 0.6, -Q, 'floor');

  // Zakamarek 8: dawna toaleta stacyjna z graffiti Iskry.
  room(L, WC, {
    h: 3.0,
    floor: 'met_hex_floor',
    wall: 'met_wall_tile_cream',
    ceilMat: 'concrete',
    skip: ['w', 's'],
    strip: 'light_panel',
    wainscot: 'met_wall_tile_green',
    wainscotTop: 1.6,
    wainscotOpts: { tileM: 1.5, tint: '#dcf2e2' },
  });
  furn(L, 'met_toilet_stalls', 27.85, 0, -16.28);
  furn(L, 'met_washbasins', 29.72, 0, -14.98, -Q);
  decal(L, 'graffiti_iskra', 28.0, 2.55, -16.99 + 0.02, 1.5, 0.75, 0, 'wall');
  fx(L, 'drip', 28.8, 2.9, -15.6, 0.8);

  // N1 Jadłodajnia (dawny bufet): lada Heli, 3 stoły z ławami, para.
  room(L, N1, {
    h: 4.5,
    floor: 'met_checker_floor',
    wall: 'met_wall_tile_cream',
    ceilMat: 'met_vault_concrete',
    skip: ['s'],
    doors: { e: [{ at: -24, w: 1.8 }] },
    wainscot: 'met_wall_tile_green',
    wainscotTop: 1.5,
    wainscotOpts: { tileM: 2, tint: '#dcf2e2' },
  });
  threshold(L, 'z', -24, 1.8, N1.x1, N1.x1 + 0.4);
  // Lada wydawcza (dwa moduły) wzdłuż ściany północnej, za nią ściana kuchenna z garnkami i lodówka.
  for (const x of [-28.5, -23.5]) decor(L, 'met_canteen_counter', x, 0, -27.0);
  collider(L, -31, -21, 0, 1.08, -27.5, -26.5, { material: 'wood' });
  panel(L, 'poster', 'met_mural_exodus', -33.97, 2.2, -21.4, 4.6, 2.3, Q, {
    glow: 0.3,
  });
  for (const z of [-20.2, -24.4])
    decor(L, 'met_wall_radiator', -18.2, 0.12, z, -Q);
  furn(L, 'met_canteen_range', -28.6, 0, -29.55, 0, { h: 1.0 });
  furn(L, 'off_kitchenette_counter', -23.9, 0, -29.5, 0);
  furn(L, 'res_smart_fridge', -20.9, 0, -29.45, 0);
  for (const x of [-30.3, -29.4, -28.5]) fx(L, 'steam', x, 1.55, -29.55, 1);
  box(L, -24.9, -22.9, 2.3, 3.2, -29.98, -29.9, 'metal');
  panel(L, 'screen', 'screen_menu', -23.9, 2.75, -29.88, 1.6, 0.8, 0);
  neonText(L, 'JADŁODAJNIA', -26, 3.85, -29.97, 4.2, 0.7, 0, C.white);
  sign(L, 'noodles', -32.5, 2.6, -29.97, 1.6, 1.0, 0, { tint: C.amber });
  for (const z of [-24.6, -19.8]) {
    for (const x of [-30, -24.4]) {
      table(L, x, z);
      bench(L, x, z - 1.25);
      bench(L, x, z + 1.25);
    }
  }
  decor(L, 'city_lantern_string', -26, 4.2, -22, 0, { scale: 1.6 });
  decor(L, 'city_lantern_string', -26, 4.2, -25, 0, { scale: 1.6 });
  decor(L, 'met_lamp_pendant', -30, 4.5 - 1.5, -22);
  decor(L, 'met_lamp_pendant', -24.4, 4.5 - 1.5, -22);
  light(L, -27, 3.6, -22, C.amber, 18, 20);
  light(L, -26, 3.2, -26.2, C.amber, 9, 14);
  decal(L, 'oil_stain', -23.5, 0.01, -28.2, 1.2, 0.8, 0, 'floor');
  for (const y of [1.3, 1.9])
    box(L, -33.98, -33.55, y, y + 0.05, -28.5, -25.5, 'wood');

  // N2 Kwatery (labirynt szatni): boksy z pryczami za zasłonami, wąskie przejścia, pranie.
  room(L, N2, {
    h: 3.6,
    floor: 'concrete',
    wall: 'plaster',
    ceilMat: 'concrete',
    skip: ['s', 'w'],
    wainscot: 'met_oil_paint',
    wainscotTop: 1.5,
    wainscotOpts: { tileM: 2.5, roughness: 0.45 },
  });
  // Przegrody boksów (2,2 m wysokości) w dwóch rzędach z przejściem środkiem z = −25…−23,5.
  const boxXs = [-17.6, -12.6, -7.6, -2.6, 2];
  for (let i = 0; i < boxXs.length - 1; i++) {
    const xa = boxXs[i];
    if (i > 0) {
      box(L, xa - 0.06, xa + 0.06, 0, 2.2, -32, -25.6, 'plaster');
      box(L, xa - 0.06, xa + 0.06, 0, 2.2, -22.8, -19.2, 'plaster');
    }
    // Prycze w boksach (bloki-modele) pod ścianami.
    mblock(L, 'met_bunk_bed', xa + 1.3, 0, -31.5, 2.08, 1.94, 0.92, {
      material: 'metal',
    });
    mblock(L, 'met_bunk_bed', xa + 1.3, 0, -20.2, 2.08, 1.94, 0.92, {
      yaw: PI,
      material: 'metal',
    });
    decor(L, 'met_curtain_rail', xa + 2.5, 0, -25.5, 0);
    decor(L, 'met_curtain_rail', xa + 2.5, 0, -22.9, PI);
    // Tkanina między fałdami modelu (same fałdy wyglądały jak pręty).
    for (const [z, dir] of [
      [-25.5, 1],
      [-22.9, -1],
    ])
      for (const [a, b] of [
        [-0.92, -0.33],
        [0.06, 0.9],
      ]) {
        const [x0, x1] = [xa + 2.5 + dir * a, xa + 2.5 + dir * b];
        box(
          L,
          Math.min(x0, x1),
          Math.max(x0, x1),
          0.03,
          1.86,
          z - 0.012,
          z + 0.012,
          'fabric',
        );
      }
    box(L, xa + 3.1, xa + 4.2, 0, 0.5, -31.9, -31.2, i % 2 ? 'wood' : 'rust');
  }
  // Pranie na linkach nad przejściem.
  for (const x of [-15, -9, -3]) {
    box(L, x - 1.2, x + 1.2, 2.6, 2.62, -24.3, -24.26, 'metal');
    box(L, x - 0.9, x - 0.2, 1.95, 2.6, -24.32, -24.28, 'fabric');
    box(L, x + 0.1, x + 0.8, 2.05, 2.6, -24.32, -24.28, 'paint');
  }
  // Kącik sanitariuszki (Zofia) w boksie wschodnim i miejsce Teo.
  for (const z of [-24.6, -20.4])
    decor(L, 'met_wall_radiator', 1.8, 0.12, z, -Q);
  decor(L, 'met_vent_unit', 1.75, 1.9, -22.4, -Q);
  furn(L, 'met_medic_desk', -0.7, 0, -28.05);
  furn(L, 'bw_sample_fridge', 1.35, 0, -28.6, -Q);
  // Teo siedzi na krawędzi łóżka polowego (wierzch 0,48).
  furn(L, 'met_field_cot', -3.9, 0, -21.2, 0, { h: 0.48 });
  panel(L, 'poster', 'poster_iskra_recruit', -16.0, 1.5, -31.97, 0.8, 1.2, 0);
  decal(L, 'sticker_cluster', -5, 1.4, -31.98, 1.2, 0.9, 0, 'wall');
  decal(L, 'targ_ee_kot', -14.5, 1.3, -31.98, 1.0, 0.8, 0, 'wall');
  decal(L, 'graffiti_tag3', 1.98, 1.4, -26.5, 1.4, 0.7, -Q, 'wall');
  light(L, -10, 3.0, -24.2, C.amber, 13, 19);
  light(L, 0, 2.2, -25.6, C.white, 5, 12);
  box(L, -16.5, -15.5, 3.24, 3.3, -24.6, -23.8, 'light_panel');

  // N3 Radio Iskry (dyspozytornia): pulpit z mapą linii, odbiorniki, wygłuszenie.
  room(L, N3, {
    h: 3.6,
    floor: 'off_carpet_tile',
    wall: 'off_wood_slat_wall',
    ceilMat: 'mall_acoustic_ceiling',
    skip: ['s'],
    doors: { e: [{ at: -22, w: 1.6 }] },
  });
  threshold(L, 'z', -22, 1.6, N3.x1, N3.x1 + 0.4);
  // Stół z hologramem miasta pośrodku: stąd dyspozytor prowadzi grupy.
  furn(L, 'lab_briefing_holotable', 9.2, 0, -22.6, 0, { scale: 0.75 });
  // Pulpit dyspozytora z aparaturą (wnęki ekranów w modelu), regały nadajników przy ścianie wschodniej, Lena.
  decor(L, 'met_dispatch_desk', 8.8, 0, -27.4);
  collider(L, 5, 12.6, 0, 1.0, -27.95, -26.85);
  collider(L, 5, 12.6, 1.0, 2.9, -27.98, -27.78);
  panel(L, 'screen', 'screen_map', 8.8, 2.1, -27.765, 3.2, 1.2, 0);
  panel(L, 'screen', 'screen_comms', 11.5, 2.1, -27.765, 1.4, 0.9, 0);
  panel(L, 'screen', 'screen_status', 6.1, 2.1, -27.765, 1.4, 0.9, 0);
  furn(L, 'met_crate_seat', 4.9, 0, -25.2, 0, { h: 0.48 });
  for (const z of [-25.75, -23.7])
    furn(L, 'met_radio_rack', 13.53, 0, z - 0.1, -Q);
  neonText(L, 'NA ANTENIE', 8.8, 3.25, -27.97, 1.4, 0.26, 0, C.amber, {
    flicker: { pattern: 'pulse', strength: 0.2, periodS: 4 },
  });
  neonText(L, 'RADIO ISKRA', 9, 2.95, -17.03, 2.6, 0.5, PI, C.blue);
  light(L, 9, 3.0, -23.6, C.blue, 13, 17);

  // N4 Rozdzielnia: szafy wysokiego napięcia, generator, kable, iskry.
  room(L, N4, {
    h: 4.5,
    floor: 'tread_plate',
    wall: 'concrete',
    ceilMat: 'concrete',
    skip: ['s', 'w'],
    wainscot: 'concrete_raw_cast',
    wainscotTop: 3.0,
    wainscotOpts: { tint: '#8490a3', tileM: 4, roughness: 0.94 },
  });
  furn(L, 'fus_pulse_transformer', 24.4, 0, -18.9, 0, { scale: 0.7 });
  // Rząd szaf 15 kV; trzecia otwarta (iskry na stykach, Iga właśnie przy niej pracuje).
  for (let i = 0; i < 6; i++)
    furn(
      L,
      i === 2 ? 'met_switchgear_open' : 'met_switchgear',
      16.05 + i * 1.54,
      0,
      -27.55,
    );
  mblock(L, 'city_generator', 23.8, 0, -21.5, 2.2, 1.6, 1.4, {
    yaw: Q,
    material: 'machine',
  });
  decor(L, 'met_cable_bundle_wall', 20, 3.2, -28 + 0.12);
  decor(L, 'met_cable_bundle_wall', 25.89, 2.6, -20.4, -Q);
  fx(L, 'sparks', 19.13, 1.0, -27.1, 0.6);
  fx(L, 'sparks', 23.1, 1.2, -21.4, 0.4);
  furn(L, 'fus_junction_box', 16.9, 0, -17.95, PI, { scale: 0.8 });
  decal(L, 'floor_hazard', 20, 0.01, -25.3, 3.0, 1.0, 0, 'floor');
  light(L, 18.4, 3.5, -21.2, C.amber, 13, 18, {
    flicker: { pattern: 'buzz', strength: 0.1, periodS: 0.4 },
  });
}

function south(L) {
  const { S1, S2, S3, S4, S5 } = ROOMS;
  // S1 Targ (hala biletowa): bramki, kasy (jedna to legowisko kota), stragany pod plandekami.
  room(L, S1, {
    h: 6,
    floor: 'met_terrazzo',
    wall: 'met_wall_tile_green',
    ceilMat: 'met_vault_concrete',
    skip: ['n'],
    doors: { e: [{ at: 20, w: 2 }] },
    wainscot: 'met_wall_tile_cream',
    wainscotTop: 1.4,
    wainscotOpts: { tint: '#b9b29c', tileM: 2.5 },
  });
  // Pas linii stacji (bursztyn) i listwa nad okładziną na ścianie wschodniej targu (od strony hali biletowej).
  for (const [a, b] of [
    [14.05, 19],
    [21, 31.95],
  ]) {
    box(L, -14.015, -14, 2.28, 2.42, a, b, 'hivis');
    box(L, -14.07, -14, 1.4, 1.48, a, b, 'metal');
  }
  panel(L, 'poster', 'poster_iskra_recruit', -14.03, 2.4, 30.6, 1.0, 1.5, -Q, {
    glow: 0.3,
  });
  marketEastWall(L);
  // Górne partie ścian targu: korytka kablowe z rurą (W, E, S), zacieki i stara tablica nad kasami.
  box(L, -36, -35.76, 4.9, 5.02, 14.05, 31.95, 'metal', { ceiling: true });
  box(L, -35.95, -35.75, 5.3, 5.5, 14.05, 31.95, 'rust', { ceiling: true });
  box(L, -14.24, -14, 4.9, 5.02, 14.05, 31.95, 'metal', { ceiling: true });
  box(L, -14.25, -14.05, 5.3, 5.5, 14.05, 31.95, 'rust', { ceiling: true });
  box(L, -35.76, -14.24, 4.9, 5.02, 31.76, 32, 'metal', { ceiling: true });
  for (const z of [17, 29])
    decal(L, 'leak_streak', -35.98, 4.1, z, 1.0, 2.0, Q, 'wall');
  decal(L, 'leak_streak', -14.02, 4.1, 26, 1.0, 2.0, -Q, 'wall');
  decal(L, 'leak_streak', -31, 4.1, 31.98, 1.0, 2.0, PI, 'wall');
  box(L, -36, -35.94, 3.2, 3.9, 23.4, 27, 'metal');
  decal(L, 'met_graffiti_wegielek', -35.98, 1.7, 19.0, 1.2, 1.2, Q, 'wall');
  decal(L, 'met_limescale_drips', -35.98, 4.4, 31.0, 0.9, 0.9, Q, 'wall');
  decal(L, 'met_rust_drips', -22, 4.3, 31.98, 1.1, 1.1, PI, 'wall');
  neonText(L, 'KASY BILETOWE', -35.92, 3.55, 25.2, 3.2, 0.42, Q, C.white);
  decor(L, 'city_lantern_string', -16.5, 6, 23, Q, { scale: 0.9 });
  threshold(L, 'z', 20, 2, S1.x1, S1.x1 + 0.4);
  // Rząd bramek biletowych z = 18 z przejściem przy x −22…−18.
  for (let x = -34.5; x <= -15.5; x += 1.4) {
    if (x > -23.2 && x < -16.8) continue;
    mblock(L, 'met_ticket_gate', x, 0, 18, 0.94, 1.11, 1.42, {
      material: 'metal',
    });
  }
  // Kasy biletowe wzdłuż ściany zachodniej, kasa 2 — legowisko kota (zakamarek 3).
  for (const z of [22, 25.2, 28.4])
    mblock(L, 'met_ticket_booth', -34.95, 0, z, 2.1, 2.62, 2.8, {
      yaw: Q,
      material: 'metal',
    });
  box(L, -33.9, -33.0, 0.86, 1.0, 24.7, 25.7, 'fabric');
  // Stragany: lady i plandeki.
  const stalls = [
    [-29, 28.5],
    [-24, 28.5],
    [-18.5, 28.5],
  ];
  for (const [i, [x, z]] of stalls.entries()) {
    // Lada od strony klienta (−Z), handlarz stoi za nią (+Z).
    const kind = ['cloth', 'food', 'parts'][i];
    decor(L, `met_stall_${kind}`, x, 0, z + 0.5, PI);
    collider(L, x - 1.6, x + 1.6, 0, 1.15, z - 0.5, z + 0.35);
  }
  furn(L, 'met_market_crates', -14.9, 0, 28.1, -Q);
  panel(L, 'poster', 'met_mural_market', -26.5, 3.0, 31.965, 4.6, 2.3, PI, {
    glow: 0.3,
  });
  glow(L, 'down', -26.5, 3.4, 31.95, 6.4, 2.6, PI, C.amber, 0.3);
  decor(L, 'city_lantern_string', -25, 5.6, 21, 0, { scale: 2.2 });
  decor(L, 'city_lantern_string', -25, 5.6, 26, 0, { scale: 2.2 });
  for (const x of [-30, -22]) decor(L, 'met_lamp_pendant', x, 6 - 1.5, 20);
  neonText(L, 'TARG', -26.5, 4.55, 31.97, 3.0, 0.7, PI, C.green, {
    flicker: { pattern: 'buzz', strength: 0.07, periodS: 0.35 },
  });
  panel(L, 'poster', 'poster_koalicja_defaced', -14.02, 2.2, 28, 1.0, 1.5, -Q);
  decal(L, 'targ_ee_kamienna', -20, 2.0, 31.97, 1.2, 0.9, PI, 'wall');
  decal(L, 'graffiti_tag2', -14.02, 1.9, 16.5, 1.4, 0.7, -Q, 'wall');
  decal(L, 'targ_floor_stall_marks', -26.5, 0.01, 25.8, 4.0, 2.0, 0, 'floor');
  light(L, -26, 4.6, 26, C.amber, 14, 20);
  light(L, -22, 4.8, 17, C.white, 11, 17);
  light(L, -31, 4.2, 22, C.amber, 13, 17);

  // S2 Bar „Ostatni Kurs” (pasaż kiosków): lada, szafa grająca, parkiet, boksy, beczka z ogniem.
  room(L, S2, {
    h: 4.2,
    floor: 'targ_wood_planks',
    wall: 'met_wall_tile_cream',
    ceilMat: 'concrete',
    skip: ['n', 'w'],
    doors: { s: [{ at: -8, w: 2 }], e: [{ at: 20, w: 2 }] },
  });
  threshold(L, 'x', -8, 2, S2.z1, S2.z1 + 0.4);
  threshold(L, 'z', 20, 2, S2.x1, S2.x1 + 0.4);
  // Lada baru wzdłuż ściany wschodniej i stołki (wierzch 0,48).
  for (const z of [17.5, 21.5]) furn(L, 'met_bar_counter', 1.4, 0, z, -Q);
  // Regały z butelkami za ladą: `_interiors.mjs` (bar).
  for (const z of [16.4, 17.6, 18.8, 21.6])
    furn(L, 'met_bar_stool', 0.3, 0, z, Q, { h: 0.48 });
  neonText(L, 'OSTATNI KURS', -4, 3.6, 14.03, 3.4, 0.5, 0, C.violet);
  // Szafa grająca przy ścianie zachodniej, parkiet.
  furn(L, 'met_jukebox', -13.2, 0, 18, Q);
  decal(L, 'floor_lane_line', -7.5, 0.01, 18.5, 3.6, 3.6, 0, 'floor', {
    tint: C.violet,
    opacity: 0.35,
  });
  // Boksy z kanapami przy ścianie południowej.
  for (const x of [-12, -3]) {
    furn(L, 'met_booth_sofa', x + 1.3, 0, 25.45, PI, { h: 0.45 });
    furn(L, 'met_booth_table', x + 1.3, 0, 23.95, 0, { inset: 0.05 });
  }
  // Beczka z ogniem i skrzynka-siedzisko Tomasza.
  fireBarrel(L, -10, 0, 21.5);
  furn(L, 'met_crate_seat', -11.25, 0, 22.95, 0, { h: 0.48 });
  L.fires.push({ position: { x: -10, y: 0.95, z: 21.5 }, size: 1.0 });
  decor(L, 'city_lantern_string', -5, 3.9, 20, Q, { scale: 1.2 });
  decor(L, 'met_hanging_banner', -4, 4.2 - 2.912, 25.5);
  panel(L, 'poster', 'banner_iskra', -6.5, 2.5, 25.97, 2.2, 1.1, PI);
  light(L, -7, 3.6, 18.5, C.violet, 14, 18, {
    flicker: { pattern: 'pulse', strength: 0.15, periodS: 2.2 },
  });
  light(L, -10, 1.6, 21.5, C.amber, 4, 7, {
    flicker: { pattern: 'fail', strength: 0.25, periodS: 1.3 },
  });

  // Przejście S2 → S5 i S5 Ściana zaginionych (zakamarek 9).
  slab(L, R(-9, -7, 26.4, 27.6), -0.4, 0, 'concrete');
  box(L, -9.4, -9, 0, 3.0, 26.4, 27.6, 'met_wall_tile_cream');
  box(L, -7, -6.6, 0, 3.0, 26.4, 27.6, 'met_wall_tile_cream');
  box(L, -9, -7, 2.8, 3.0, 26.4, 27.6, 'concrete', { ceiling: true });
  room(L, S5, {
    h: 3.2,
    floor: 'met_hex_floor',
    wall: 'met_wall_tile_cream',
    ceilMat: 'concrete',
    doors: { n: [{ at: -8, w: 2 }] },
    // Trzy przęsła: belka na osi zasłaniałaby napis nad tablicą.
    beams: 3,
    strip: false,
  });
  threshold(L, 'x', -8, 2, S5.z0 - 0.4, S5.z0);
  // Ołtarz ze zniczami i tablica zdjęć na siatce (modele); bez plakatów i ogłoszeń — to miejsce pamięci.
  furn(L, 'met_memorial_altar', -8, 0, 31.63, PI);
  decor(L, 'met_memorial_wall', -8, 0.36, 31.82, PI);
  // Mniejsze tablice na ścianach bocznych.
  for (const s of [-1, 1])
    decor(L, 'met_memorial_wall', -8 + s * 3.89, 1.0, 29.9, -s * Q, {
      scale: 0.5,
    });
  neonText(L, 'WRÓĆCIE DO NAS', -8, 2.9, 31.97, 2.6, 0.32, PI, C.white);
  light(L, -8, 1.6, 29.9, C.amber, 14, 13, {
    flicker: { pattern: 'pulse', strength: 0.3, periodS: 1.7 },
  });

  // Przejście S2 → S3.
  slab(L, R(4.4, 7.6, 19, 21), -0.4, 0, 'concrete');
  box(L, 4.4, 7.6, 0, 3.0, 18.6, 19, 'met_wall_tile_cream');
  box(L, 4.4, 7.6, 0, 3.0, 21, 21.4, 'met_wall_tile_cream');
  box(L, 4.4, 7.6, 2.8, 3.0, 19, 21, 'concrete', { ceiling: true });

  // S3 Serwerownia (terminal drzew talentów): szafy z ekranami, hologram, kable podłogowe.
  room(L, S3, {
    h: 4,
    floor: 'steel_grating',
    wall: 'lab_cleanroom_wall',
    ceilMat: 'concrete',
    skip: ['n'],
    wainscot: 'tech_panel',
    wainscotTop: 2.4,
    wainscotOpts: { tint: '#8a97b0', tileM: 2 },
    doors: { w: [{ at: 20, w: 2 }], e: [{ at: 18, w: 1.8 }] },
  });
  threshold(L, 'z', 20, 2, S3.x0 - 0.4, S3.x0);
  threshold(L, 'z', 18, 1.8, S3.x1, S3.x1 + 0.4);
  for (const z of [17, 20.5, 24]) {
    furn(L, 'met_server_rack_row', 19.05, 0, z, PI);
  }
  for (const z of [16.5, 21])
    panel(L, 'screen', 'screen_status', 16.47, 1.9, z + 0.6, 0.7, 0.4, -Q);
  mblock(L, 'city_holo_projector', 12, 0, 22.5, 1.0, 1.2, 1.0, {
    material: 'machine',
  });
  L.signs.push({
    kind: 'holo',
    texture: 'holo_jellyfish',
    position: { x: 12, y: 2.3, z: 22.5 },
    size: { w: 1.4, h: 1.4 },
    yaw: 0,
  });
  // Terminal Wolana (stacja talentów) i krzesło Bajta.
  furn(L, 'met_talent_terminal', 10, 0, 25.58, PI, { h: 1.0 });
  box(L, 9.6, 10.4, 1.0, 1.06, 25.35, 25.75, 'metal', { interactive: true });
  panel(L, 'screen', 'screen_talents', 10, 1.8, 25.86, 1.6, 1.0, PI);
  furn(L, 'met_crate_seat', 14, 0, 16.4, 0, { h: 0.48 });
  furn(L, 'met_booth_table', 14.2, 0, 14.6);
  // Skrzynka pod przyrząd zdobyty w M19.
  furn(L, 'met_crate_seat', 12.5, 0, 24.9, 0, { h: 0.48 });
  panel(L, 'screen', 'screen_iskra_board', 14.2, 1.6, 14.03, 1.6, 0.9, 0);
  decor(L, 'met_cable_bundle_wall', 10.6, 3.0, 14.13);
  light(L, 13, 3.3, 20, C.violet, 13, 19);
  neonText(L, 'NIECKA: MASZTY CISZA', 21.97, 3.2, 21.5, 2.4, 0.3, -Q, C.green, {
    after: 'm01-maszty',
  });

  // Przejście S3 → S4.
  slab(L, R(22.4, 23.6, 17, 19), -0.4, 0, 'concrete');
  box(L, 22.4, 23.6, 0, 3.0, 16.6, 17, 'concrete');
  box(L, 22.4, 23.6, 0, 3.0, 19, 19.4, 'concrete');
  box(L, 22.4, 23.6, 2.6, 3.0, 17, 19, 'concrete', { ceiling: true });

  // S4 Szyb schodów ruchomych: 3 nieczynne schody (26°) do podestu y 7,2 pod kratą z deszczem.
  room(L, S4, {
    h: 12,
    floor: 'met_terrazzo',
    wall: 'met_wall_tile_green',
    ceilMat: 'met_vault_concrete',
    skip: ['n'],
    doors: { w: [{ at: 18, w: 1.8 }] },
    ceil: false,
    wainscot: 'met_wall_tile_cream',
    wainscotTop: 1.4,
    wainscotOpts: { tint: '#b9b29c', tileM: 2.5 },
  });
  shaftDressing(L);
  box(L, 23.6, 36.4, 9.4, 12.3, 13, 14, 'met_vault_concrete', {
    ceiling: true,
  });
  // Strop szybu z otworem kraty nad podestem (z 30,6…33,4).
  box(L, 24, 36, 12, 12.3, 14, 30.6, 'met_vault_concrete', { ceiling: true });
  box(L, 24, 36, 12, 12.3, 33.4, 34, 'met_vault_concrete', { ceiling: true });
  box(L, 24, 28.2, 12, 12.3, 30.6, 33.4, 'met_vault_concrete', {
    ceiling: true,
  });
  box(L, 31.8, 36, 12, 12.3, 30.6, 33.4, 'met_vault_concrete', {
    ceiling: true,
  });
  mblock(L, 'met_grate_ceiling', 30, 12.04, 32, 3.6, 0.26, 2.4, {
    ceiling: true,
    material: 'metal',
  });
  box(L, 26, 34, 12.3, 14, 30.6, 33.4, 'concrete', { ceiling: true });
  for (const x of [27, 30, 33]) {
    decor(L, 'met_escalator', x, 0, 24.42, 0, { scale: 1.3 });
    ramp(L, 'z', 16.24, 0, 31.32, Y.shaftLanding, x, 2.0, { visible: false });
    collider(L, x - 1.0, x + 1.0, 0, 1.6, 20.4, 31.32);
  }
  slab(
    L,
    R(24, 36, 31.3, 34),
    Y.shaftLanding - 0.4,
    Y.shaftLanding,
    'met_terrazzo',
    { walkable: true },
  );
  // Podest: gruz zawalonego wyjścia, barierka nad szybem, kałuże.
  mblock(L, 'met_rubble_pile', 26, Y.shaftLanding, 33.2, 2.25, 0.56, 1.43, {
    material: 'concrete',
  });
  mblock(L, 'met_rubble_pile', 34, Y.shaftLanding, 33.1, 2.25, 0.56, 1.43, {
    material: 'concrete',
  });
  for (const x of [25, 35]) {
    collider(
      L,
      x - 0.9,
      x + 0.9,
      Y.shaftLanding,
      Y.shaftLanding + 1.1,
      31.3,
      31.36,
    );
    railBars(L, 'x', x - 0.9, x + 0.9, Y.shaftLanding, 31.33);
  }
  L.setPieces.push({
    kind: 'lightShaft',
    position: { x: 30, y: 12, z: 32 },
    size: { x: 3.0, y: 12, z: 2.2 },
    color: '#fff1d6',
    intensity: 1,
  });
  fx(L, 'drip', 29.4, 11.8, 31.6, 2);
  fx(L, 'drip', 30.8, 11.8, 32.4, 2);
  neonText(L, 'WYJŚCIE — ZAMKNIĘTE', 30, 9.6, 33.97, 4.4, 0.55, PI, C.amber, {
    flicker: { pattern: 'fail', strength: 0.5, periodS: 9 },
  });
  for (const x of [24.02, 35.98]) {
    panel(
      L,
      'poster',
      'poster_koalicja_defaced',
      x,
      2.0,
      22,
      1.0,
      1.5,
      x < 30 ? Q : -Q,
    );
  }
  light(L, 30, 10.5, 32, C.white, 8, 16);
  light(L, 30, 3.0, 16, C.blue, 1.5, 10);
}

/**
 * Ściana wschodnia targu (wejście z hali, graffiti NURA, drzwi do baru): herbaciarnia przy ścianie z lampami
 * wiszącymi i neonem, skrzynki pod graffiti w plamie ciepłego światła, napis nad drzwiami do baru,
 * lampiony na ladzie — ciepłe wyspy jak po stronie kas, poza trasami (Kuba x −20, kot z 20,4).
 */
function marketEastWall(L) {
  const face = -14,
    yaw = -Q;
  // Herbaciarnia: lada z zapleczem (model) i stołki, nad nią neon, lampy i łuna na kaflach.
  mblock(L, 'bw_targ_tea_counter', -14.62, 0, 24, 1.0, 2.4, 3.6, {
    yaw,
    material: 'wood',
  });
  for (const z of [22.9, 25.1])
    furn(L, 'met_crate_seat', -15.75, 0, z, 0, { h: 0.48 });
  sign(L, 'targ_sign_herbaciarnia', face - 0.03, 3.3, 24, 2.4, 1.2, yaw, {
    tint: C.amber,
  });
  for (const z of [22.8, 25.2]) decor(L, 'met_lamp_pendant', -15.1, 6 - 1.5, z);
  glow(L, 'radial', face - 0.04, 2.5, 24, 6.0, 4.6, yaw, C.amber, 0.34);
  // Skrzynki i worek pod graffiti NURA przy wejściu; lampa i plama światła na graffiti.
  furn(L, 'met_market_crates', -14.65, 0, 15.6, -Q);
  decor(L, 'met_lamp_pendant', -15.2, 6 - 1.5, 16.6);
  glow(L, 'radial', face - 0.04, 2.3, 16.6, 4.2, 3.6, yaw, C.amber, 0.28);
  // Drzwi do baru: fioletowy napis jak nad łukiem baru w hali i łuna nad nadprożem.
  neonText(
    L,
    'BAR OSTATNI KURS',
    face - 0.03,
    3.15,
    20,
    2.4,
    0.3,
    yaw,
    C.violet,
  );
  glow(L, 'up', face - 0.04, 3.4, 20, 3.2, 1.6, yaw, C.violet, 0.3);
  // Lampiony na daszku lady.
  for (const z of [22.7, 25.3])
    decor(L, 'bw_targ_paper_lantern_amber', -14.7, 2.4, z);
}

/** Wysokość biegu schodów ruchomych S4 nad posadzką w punkcie z (26°, od z 16,24 do podestu 7,2 na z 31,32). */
const SHAFT = { z0: 16.24, z1: 31.32 };
const shaftY = (z) => ((z - SHAFT.z0) * Y.shaftLanding) / (SHAFT.z1 - SHAFT.z0);

/**
 * Szyb S4 jak w prawdziwym metrze: skośne pasy światła wzdłuż ścian, podświetlane reklamy w ramach,
 * lampy-pochodnie na balustradach między biegami, świetlówki pod stropem i ognisko Iskry na podeście.
 */
function shaftDressing(L) {
  for (const [face, dir] of [
    [24, 1],
    [36, -1],
  ]) {
    const xa = Math.min(face, face + dir * 0.06),
      xb = Math.max(face, face + dir * 0.06);
    // Pas świetlny 2,6 m nad biegiem i stalowa listwa-pochwyt 1,1 m nad nim.
    slopeBox(
      L,
      xa,
      xb,
      SHAFT.z0,
      2.6,
      SHAFT.z1,
      Y.shaftLanding + 2.6,
      0.1,
      'light_panel',
    );
    // Listwa omija drzwi do serwerowni (z 17,1…18,9, nadproże 2,8 m) po stronie zachodniej.
    const za = dir > 0 ? 19.2 : SHAFT.z0;
    slopeBox(
      L,
      xa,
      xb,
      za,
      shaftY(za) + 1.1,
      SHAFT.z1,
      Y.shaftLanding + 1.1,
      0.08,
      'metal',
    );
    // Cokół u podstawy ściany (poziom 0), z przerwą na drzwi do serwerowni.
    for (const [a, b] of dir > 0
      ? [
          [14.05, 17.1],
          [18.9, 31.3],
        ]
      : [[14.05, 31.3]])
      box(
        L,
        Math.min(face, face + dir * 0.07),
        Math.max(face, face + dir * 0.07),
        0,
        0.32,
        a,
        b,
        'met_vault_concrete',
      );
  }
  // Reklamy w ramach z listwą świetlną nad każdą; plakaty Iskry po zachodniej, naklejone afisze po wschodniej.
  const ads = [
    [24, 19.6, 'poster', 'met_ad_bryzolyk'],
    [24, 23.2, 'poster', 'banner_iskra'],
    [24, 26.8, 'poster', 'met_ad_oslonik'],
    [24, 30.0, 'poster', 'poster_koalicja_defaced'],
    [36, 19.6, 'poster', 'met_ad_zylokrag'],
    [36, 23.2, 'poster', 'poster_iskra_recruit'],
    [36, 26.8, 'poster', 'met_ad_dalejtor'],
    [36, 30.0, 'decal', 'poster_torn2'],
  ];
  for (const [face, z, kind, texture] of ads) {
    const dir = face < 30 ? 1 : -1;
    const yaw = dir > 0 ? Q : -Q;
    const y = shaftY(z) + 1.75;
    const wide = texture === 'banner_iskra' || texture === 'mural_spark';
    // Reklamy metra (512 × 512) są kwadratowe.
    const square = texture.startsWith('met_ad_');
    const w = wide ? 2.2 : square ? 1.4 : 1.1,
      h = wide ? 1.1 : square ? 1.4 : 1.5;
    const frame = kind === 'decal' ? 0.01 : 0.03;
    box(
      L,
      Math.min(face, face + dir * frame),
      Math.max(face, face + dir * frame),
      y - h / 2 - 0.08,
      y + h / 2 + 0.08,
      z - w / 2 - 0.08,
      z + w / 2 + 0.08,
      'metal',
    );
    box(
      L,
      Math.min(face, face + dir * 0.1),
      Math.max(face, face + dir * 0.1),
      y + h / 2 + 0.1,
      y + h / 2 + 0.16,
      z - w / 2,
      z + w / 2,
      'light_panel',
    );
    // Kasetony: reklamy i plakaty podświetlone od środka, listwa nad nimi rzuca łunę w dół po kaflach.
    if (kind === 'poster')
      panel(L, 'poster', texture, face + dir * 0.045, y, z, w, h, yaw, {
        glow: square ? 0.5 : 0.35,
      });
    else decal(L, texture, face + dir * 0.02, y, z, w, h, yaw, 'wall');
    glow(
      L,
      'down',
      face + dir * 0.05,
      y + h / 2 - 0.6,
      z,
      w + 1.4,
      1.8,
      yaw,
      C.amber,
      0.3,
    );
  }
  // Wysoko nad biegiem: mural i baner Iskry widoczne z dołu szybu.
  panel(L, 'poster', 'mural_spark', 24.045, shaftY(25) + 5.2, 25, 3.4, 1.8, Q, {
    glow: 0.35,
  });
  panel(
    L,
    'poster',
    'banner_iskra',
    35.955,
    shaftY(25) + 5.2,
    25,
    3.4,
    1.7,
    -Q,
    { glow: 0.35 },
  );
  // Górne partie ścian szybu: skośny pas kremowych kafli, korytko kablowe i rura pod stropem,
  // kratki wentylacyjne i zacieki.
  for (const [face, dir] of [
    [24, 1],
    [36, -1],
  ]) {
    const span = (d) => [
      Math.min(face, face + dir * d),
      Math.max(face, face + dir * d),
    ];
    slopeBox(
      L,
      ...span(0.02),
      SHAFT.z0,
      3.6,
      SHAFT.z1,
      Y.shaftLanding + 3.6,
      0.45,
      'met_wall_tile_cream',
    );
    box(L, ...span(0.24), 10.6, 10.72, 14.05, 33.95, 'metal', {
      ceiling: true,
    });
    box(L, ...span(0.22), 10.95, 11.15, 14.05, 33.95, 'rust', {
      ceiling: true,
    });
    for (const z of [17.5, 31.5])
      box(L, ...span(0.05), 9.7, 10.3, z - 0.5, z + 0.5, 'steel_grating');
    for (const z of [21, 28.5])
      decal(
        L,
        'leak_streak',
        face + dir * 0.02,
        9.4,
        z,
        1.0,
        2.2,
        dir > 0 ? Q : -Q,
        'wall',
      );
  }
  for (const [face, dir, z, y, s, tex] of [
    [24, 1, 16.0, 3.6, 1.0, 'met_limescale_drips'],
    [24, 1, 32.6, 10.2, 1.4, 'met_rust_drips'],
    [36, -1, 16.4, 4.2, 1.2, 'met_rust_drips'],
    [36, -1, 32.8, 9.8, 1.0, 'met_limescale_drips'],
  ])
    decal(L, tex, face + dir * 0.02, y, z, s, s, dir > 0 ? Q : -Q, 'wall');
  // Lampy-pochodnie na balustradach między biegami (x 28,5 i 31,5).
  for (const x of [28.5, 31.5])
    for (const z of [18.5, 21.5, 24.5, 27.5, 30.2]) {
      const y = shaftY(z);
      box(
        L,
        x - 0.04,
        x + 0.04,
        y + 0.7,
        y + 1.75,
        z - 0.04,
        z + 0.04,
        'metal',
      );
      box(
        L,
        x - 0.11,
        x + 0.11,
        y + 1.75,
        y + 2.0,
        z - 0.11,
        z + 0.11,
        'light_panel',
      );
      // Halo lampy widoczne od dołu biegu (quad patrzy w −Z, z góry niewidoczny).
      glow(L, 'radial', x, y + 1.88, z - 0.13, 0.95, 0.95, PI, C.white, 0.3);
    }
  // Wysoko nad biegiem: kaseton reklamy przed muralem / banerem (widoczny z dołu szybu).
  for (const [face, dir, z, texture] of [
    [24, 1, 20.2, 'met_ad_dalejtor'],
    [36, -1, 20.2, 'met_ad_oslonik'],
  ]) {
    const yaw = dir > 0 ? Q : -Q;
    // Nad skośnym pasem kremowych kafli (bieg + 3,6 m), poniżej kratek wentylacyjnych.
    const y = shaftY(z) + 4.9;
    box(
      L,
      Math.min(face, face + dir * 0.03),
      Math.max(face, face + dir * 0.03),
      y - 0.78,
      y + 0.78,
      z - 0.78,
      z + 0.78,
      'metal',
    );
    box(
      L,
      Math.min(face, face + dir * 0.1),
      Math.max(face, face + dir * 0.1),
      y + 0.8,
      y + 0.86,
      z - 0.7,
      z + 0.7,
      'light_panel',
    );
    panel(L, 'poster', texture, face + dir * 0.045, y, z, 1.4, 1.4, yaw, {
      glow: 0.5,
    });
    glow(L, 'down', face + dir * 0.05, y + 0.1, z, 2.8, 1.8, yaw, C.amber, 0.3);
  }
  // Górny pas ścian szybu: listwa świetlna pod korytkiem (10,4 m) i jej łuna w dół po kaflach,
  // bursztynowa łuna mural / baner od dołu; na podeście ciepła plama ogniska na ścianie zachodniej.
  for (const [face, dir] of [
    [24, 1],
    [36, -1],
  ]) {
    const yaw = dir > 0 ? Q : -Q;
    box(
      L,
      Math.min(face, face + dir * 0.05),
      Math.max(face, face + dir * 0.05),
      10.38,
      10.46,
      14.05,
      33.95,
      'light_panel',
      { ceiling: true },
    );
    for (const z of [16, 20.5, 25, 29.5])
      glow(L, 'down', face + dir * 0.05, 9.0, z, 5.0, 2.8, yaw, C.amber, 0.4);
    // Runda 8: dłuższa, słabsza łuna ciepłej bieli w dolnej części szybu, gdzie między listwą 10,4 m
    // a pasem kafli nad biegiem zostaje kilka metrów ciemnozielonej ściany.
    for (const z of [17.2, 21.6])
      glow(L, 'down', face + dir * 0.055, 7.6, z, 4.6, 5.2, yaw, C.white, 0.22);
    glow(
      L,
      'up',
      face + dir * 0.05,
      shaftY(25) + 5.0,
      25,
      5.2,
      3.4,
      yaw,
      C.amber,
      0.45,
    );
  }
  glow(
    L,
    'radial',
    24.05,
    Y.shaftLanding + 1.3,
    31.95,
    3.6,
    3.2,
    Q,
    C.amber,
    0.45,
  );
  // Świetlówki pod stropem szybu nad biegami.
  for (const x of [27, 30, 33])
    box(L, x - 0.12, x + 0.12, 11.92, 12, 15, 30, 'light_panel', {
      ceiling: true,
    });
  light(L, 30, 6.4, 24.5, C.amber, 10, 18);
  // Cel na górze: ognisko Iskry w beczce, znak ISKRA i lampiony nad podestem.
  const top = Y.shaftLanding;
  fireBarrel(L, 24.7, top, 31.95);
  L.fires.push({ position: { x: 24.7, y: top + 0.95, z: 31.95 }, size: 0.9 });
  sign(L, 'iskra', 30, top + 1.45, 33.97, 1.1, 1.1, PI, { tint: C.amber });
  // Świecąca rama zawalonego wyjścia: widoczny z dołu cel biegu schodów.
  box(L, 26.6, 33.4, top + 3.0, top + 3.12, 33.92, 34, 'light_panel');
  for (const x of [26.6, 33.28])
    box(L, x, x + 0.12, top + 0.4, top + 3.0, 33.92, 34, 'light_panel');
  decor(L, 'city_lantern_string', 30, top + 2.4, 31.6, 0, { scale: 1.2 });
}

export { ceiling, collider };
