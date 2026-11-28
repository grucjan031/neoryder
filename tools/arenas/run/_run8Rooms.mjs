import { R, vec, box, deck, spans, Q, COLOR } from './_run3Kit.mjs';
import { roof } from './_run8Kit.mjs';

function train(k, p) {
  k.solid(R(-30, 30, -30, -24), -1.65, -1.2, 'concrete');
  for (const z of [-28.5, -25.5]) box(k, 0, -1.11, z, 60, 0.18, 0.16, 'metal');
  for (let x = -29; x < 30; x += 1.5)
    box(k, x, -1.15, -27, 0.18, 0.1, 4, 'trim');
  const openings = [];
  for (const x of [-20, 0, 20]) {
    const doors =
      x === -20 ? [] : [x - 5, x + 5].map((c) => [c - 1.1, c + 1.1]);
    openings.push(...doors);
    deck(k, R(x - 9, x + 9, -29.2, -24.8), 0, 'stn_terrazzo', 0.28);
    roof(k, R(x - 9, x + 9, -29.2, -24.8), 3.4, 'metal');
    for (const s of [-1, 1]) {
      const z = -27 + 2.13 * s;
      if (doors.length) {
        const stripZ = -27 + 1.5 * s;
        // Ciągły pas na suficie i opuszczony klosz doświetlający siedzenia przy drzwiach.
        box(k, x, 3.38, stripZ, 17.7, 0.04, 0.12, 'light_panel');
        box(k, x + 4.5 * s, 2.96, stripZ, 0.04, 0.8, 0.04, 'metal');
        box(k, x + 4.5 * s, 2.54, stripZ, 0.55, 0.04, 0.12, 'light_panel');
        k.light(x + 4.5 * s, 2.18, stripZ, '#ffd3a0', 24, 10, {
          groundGlow: false,
          floorY: 0,
        });
      }
      box(k, x + s * 8.93, 1.7, -27, 0.14, 3.4, 4.4, 'metal');
      for (const [lo, hi] of spans(x - 9, x + 9, doors)) {
        const mid = (lo + hi) / 2,
          w = hi - lo;
        box(k, mid, 0.62, z, w, 1.24, 0.14, 'metal');
        if (doors.length)
          box(k, mid, 0.62, z - s * 0.08, w, 1.24, 0.02, 'stn_wall_tiles');
        box(k, mid, 1.85, z, w, 1.22, 0.14, 'glass_clear');
        box(k, mid, 2.93, z, w, 0.94, 0.14, 'metal');
        for (let c = lo + 0.1; c < hi; c += 1.8)
          box(k, c, 1.85, z, 0.09, 1.22, 0.17, 'trim');
        if (x === -20) box(k, mid, 2.43, z, w, 0.06, 0.16, 'neon_green');
        k.decal(
          'stn_train_livery',
          mid,
          0.71,
          z + s * 0.082,
          Math.min(w - 0.2, 6),
          0.64,
          s > 0 ? 0 : 2 * Q,
          'wall',
          1,
        );
      }
      if (x === -20)
        for (const dx of [-5, 5]) {
          box(k, x + dx, 1.2, z + s * 0.09, 2.2, 2.4, 0.06, 'trim');
          for (let y = 0.25; y < 2.4; y += 0.3)
            box(k, x + dx, y, z + s * 0.13, 2.14, 0.07, 0.04, 'metal');
        }
      for (const [lo, hi] of doors) {
        // Wysuwany próg łączy posadzkę peronu z podłogą wagonu.
        deck(
          k,
          R(lo, hi, s > 0 ? -24.8 : -30, s > 0 ? -24 : -29.2),
          0,
          'metal',
          0.24,
        );
        box(k, (lo + hi) / 2, 2.9, z, hi - lo, 1, 0.14, 'metal');
        box(k, (lo + hi) / 2, 2.45, z, hi - lo, 0.07, 0.18, 'neon_amber');
        // Z wejścia widać nazwę docelowego peronu nad przeciwległymi drzwiami.
        k.neon(
          'stn_sign_peron' + (s > 0 ? '1' : '2'),
          (lo + hi) / 2,
          2.85,
          z - s * 0.08,
          1.1,
          0.42,
          s > 0 ? Math.PI : 0,
          COLOR.warm,
          0,
        );
      }
      for (const dx of [-7.45, -2.55, 0, 2.55, 7.45])
        p.prop('bw_stn_seat_row', x + dx, -27 + s * 1.61, 0, s > 0 ? 2 : 0);
      for (const dx of [-7.45, 2.55]) {
        // Początek modelu leży na listwie podłogowej. Tylko słupki blokują przejście.
        const rz = -27 + s * 1.13;
        box(k, x + dx, 0.01, rz, 0.08, 0.02, 1.88, 'metal', {
          model: 'bw_stn_handrail_set',
          instance: true,
          rotation: vec(0, Q, 0),
        });
        for (const off of [-0.9, 0.9])
          box(k, x + dx + off, 1.15, rz, 0.08, 2.3, 0.08, 'metal', {
            visible: false,
          });
      }
    }
    p.prop('bw_stn_suitcase_pile', x - 8.05, -27);
  }
  for (const z of [-30, -24]) {
    for (const [lo, hi] of spans(-30, 30, openings)) {
      box(k, (hi + lo) / 2, 0.55, z, hi - lo, 1.1, 0.12, 'metal');
      k.decal(
        'stn_platform_edge',
        (hi + lo) / 2,
        0.014,
        z + (z === -30 ? -0.43 : 0.43),
        hi - lo,
        0.65,
        z === -30 ? Math.PI : 0,
      );
    }
  }
  for (const x of [-10, 10])
    for (let i = 0; i < 8; i++)
      box(
        k,
        x - 0.875 + i * 0.25,
        1.64,
        -27,
        0.25,
        3.28,
        i % 2 ? 3.5 : 3.8,
        'rubber',
      );
  for (const x of [-29.55, 29.55])
    p.prop('city_highway_barrier', x, -27, -1.2, 1);
}
export function furnish(k, p) {
  const row = (name, points, turn = 0) => {
    for (const [x, z, t = turn] of points) p.prop('bw_stn_' + name, x, z, 0, t);
  };
  row(
    'ticket_gate',
    [-2.68, -1.34, 0, 1.34, 2.68].map((x) => [x, 22.85]),
  );
  row(
    'ticket_machine',
    [
      [-7, 32, 2],
      [-5, 32, 2],
      [-7, 24.5],
      [-5, 24.5],
    ],
    0,
  );
  for (const z of [23.35, 25, 32]) {
    k.deco('bw_stn_ticket_window', 9.55, 0, z, -Q, 0.66);
    box(k, 9.55, 0.858, z, 0.33, 1.716, 1.584, 'metal', { visible: false });
  }
  row('info_totem', [
    [-3, 28],
    [5.3, 28],
    [3, -6],
    [-3, 15],
  ]);
  row('suitcase_pile', [
    [2.9, 31],
    [-6, 28],
  ]);
  row(
    'milk_bar_counter',
    [
      [-28.9, 11],
      [-28.9, 15],
    ],
    1,
  );
  row(
    'bar_table',
    [-23, -17].flatMap((x) => [10, 16, 22, 28].map((z) => [x, z])),
  );
  row(
    'kiosk',
    [
      [-27, 22],
      [-27, 28],
      [-13, 23],
    ],
    1,
  );
  row(
    'vending',
    [
      [-12, 9],
      [-12, 18],
      [-12, 31],
      [-27, 32],
    ],
    -1,
  );
  for (const z of [11, 15]) k.fx('steam', -28.9, 1.4, z, 0.65);
  k.deco('city_trash_bags', -28, 0, 18.8);
  row(
    'locker_wall',
    [14, 20, 26].flatMap((x, i) =>
      (i === 0 ? [11, 20] : [11, 20, 28]).map((z) => [x, z]),
    ),
    0,
  );
  row(
    'luggage_cart',
    [13, 22].flatMap((x) => [8.3, 17, 25].map((z) => [x, z])),
  );
  row(
    'suitcase_pile',
    [17, 26].flatMap((x) => [15, 24, 31].map((z) => [x, z])),
  );
  row(
    'lost_found_shelf',
    [
      [27, 33],
      [24, 33],
      [21, 33],
    ],
    2,
  );
  box(k, 24, 0.58, 31, 2.8, 1.16, 1, 'wood');
  row(
    'bench',
    [-4.7, 4.7].flatMap((x) =>
      [-9, -3, 3, 9, 16].map((z) => [
        x < 0 && z >= 9 ? -1.8 : x,
        z,
        x < 0 ? 1 : -1,
      ]),
    ),
  );
  p.prop('bw_stn_wet_floor_set', -0.2, 4, 0, 0, { instance: false });
  k.deco('bw_stn_hall_clock', 0, 6, 0);
  box(k, 0, 10.3, 0, 0.12, 3.4, 0.12, 'trim');
  for (const x of [-5, 5]) {
    p.prop('bw_stn_departure_board', x, -13.45, 7);
    k.decal('stn_board_departures', x, 8.12, -13.24, 5.6, 1.76, 0, 'wall', 1);
  }
  row(
    'scanner_arch',
    [15, 21, 25].flatMap((x) => [-8, 0.5].map((z) => [x, z])),
  );
  row(
    'queue_post_set',
    [15, 19, 23, 26, 12.2].flatMap((x) => [-5.4, -2.3].map((z) => [x, z])),
  );
  row(
    'screening_booth',
    [-10, -5, 0, 3.4].map((z) => [28.4, z]),
    -1,
  );
  for (const z of [-11, -4, 3]) p.prop('bw_med_cart', 17, z);
  for (const x of [12.5, 24]) p.prop('bw_sample_fridge', x, 4.8);
  row('sleep_pods', [
    [-28, -10, 1],
    [-28, -5, 1],
    [-28, 1, 1],
    [-25, -12],
    [-16, -12],
    [-12, -12],
  ]);
  row(
    'waiting_seats',
    [-23, -17, -12.5].flatMap((x) =>
      [
        [-6, 2],
        [-4.8, 0],
      ].map(([z, t]) => [x, z, t]),
    ),
  );
  row(
    'vending',
    [
      [-25, 4],
      [-23, 4],
      [-13, 4],
    ],
    2,
  );
  row('suitcase_pile', [
    [-24, 0],
    [-17, 1],
    [-12, -8],
  ]);
  for (const [z, xs] of [
    [-16.2, [-26, -16, -8, 8, 16, 26]],
    [-32, [-24, -15, 16, 25]],
  ]) {
    row(
      'platform_bench',
      xs.map((x) => [x, z]),
      z < -30 ? 0 : 2,
    );
    row(
      'platform_pylon',
      xs.map((x) => [x + 2.15, z]),
      z < -30 ? 0 : 2,
    );
    for (const x of xs)
      k.neon(
        'stn_sign_' + (z < -30 ? 'peron2' : 'peron1'),
        x + 2.15,
        2.89,
        z + (z < -30 ? 0.26 : -0.26),
        0.76,
        0.51,
        z < -30 ? 0 : Math.PI,
        '#fff1d6',
        0,
      );
  }
  row('luggage_cart', [
    [-24, -21],
    [-15, -22],
    [18, -22],
  ]);
  row(
    'vending',
    [
      [24, -21],
      [-28, -18],
    ],
    1,
  );
  row('suitcase_pile', [[3, -20.3]]);
  for (let x = -27; x <= 27; x += 6) {
    const top = Math.abs(x) < 13 ? 8 : 7;
    for (const z of [-22, -18, -36, -32])
      box(k, x, top - 0.22, z, 1.6, 0.08, 0.25, 'light_panel', {
        ceiling: true,
      });
    box(k, x, (top - 0.14) / 2, -23, 0.2, top - 0.14, 0.2, 'metal');
    box(k, x, top - 0.07, -23, 0.66, 0.14, 0.66, 'trim');
  }
  for (const x of [-23, -17, -9, 20, 26]) p.prop('city_crates', x, -36.6);
  box(k, -26, 1.15, -36.7, 2, 2.3, 0.85, 'metal');
  for (const x of [-26.6, -26, -25.4])
    box(k, x, 1.28, -36.25, 0.36, 0.7, 0.08, 'trim');
  train(k, p);
  for (const [id, x, z] of [
    ['kabel', 0.5, 4.6],
    ['rozdzielnia', -26, -34.7],
  ])
    k.hazards.push({
      id,
      kind: 'electric_field',
      position: vec(x, 1, z),
      size: vec(3, 2, 2),
      cycle: { onS: 3, offS: 3.5 },
    });
  for (const [id, x, z] of [
    ['butla', -27, 9],
    ['serwis', 22, -36.5],
  ])
    k.hazards.push({ id, kind: 'explosive_barrel', position: vec(x, 0, z) });
}
