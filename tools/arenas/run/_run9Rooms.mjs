import { wallArt } from './_mapWallKit.mjs';
import { R, vec, box, deck, spans, Q } from './_run3Kit.mjs';
import { roof } from './_run9Kit.mjs';

function train(k, p) {
  k.solid(R(-30, 30, -30, -24), -1.65, -1.2, 'concrete');
  for (const z of [-28.5, -25.5])
    box(k, 0, -1.11, z, 58.2, 0.18, 0.16, 'metal');
  for (let x = -29; x < 29.1; x += 1.5)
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
      for (const [lo, hi] of spans(x - 8.86, x + 8.86, doors)) {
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
        const liveryWidth = Math.min(w - 0.2, 3.2);
        k.decal(
          'stn_train_livery',
          mid,
          0.71,
          z + s * 0.082,
          liveryWidth,
          liveryWidth / 4,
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
        for (const jamb of [lo, hi]) {
          box(k, jamb, 0.55, -27 + s * 2.6, 0.08, 1.1, 0.8, 'metal');
          // Szyba nad ościeżem: obok progu gracz wpadał w szczelinę toru bez wyjścia.
          box(k, jamb, 2.25, -27 + s * 2.6, 0.06, 2.3, 0.8, 'glass_clear');
        }
      }
      for (const dx of [-7.45, -2.55, 0, 2.55, 7.45])
        p.prop('bw_stn_seat_row', x + dx, -27 + s * 1.61, 0, s > 0 ? 2 : 0);
      for (const dx of [-7.45, 2.55]) {
        // Początek modelu leży na listwie podłogowej. Tylko słupki blokują przejście.
        const rz = -27 + s * 1.04;
        k.deco('bw_stn_handrail_set', x + dx, 0, rz, Q);
        for (const off of [-0.928, 0.928]) {
          box(k, x + dx + off, 1.15, rz, 0.068, 2.3, 0.068, 'metal', {
            visible: false,
          });
          box(k, x + dx + off, 2.85, rz, 0.065, 1.1, 0.065, 'metal');
        }
      }
    }
    p.prop('bw_stn_suitcase_pile', x - 8.05, -27);
  }
  for (const z of [-30, -24]) {
    // Okap nad szczeliną między szybą a dachem składu domyka tor od góry.
    box(k, 0, 3.45, -27 + Math.sign(z + 27) * 2.62, 60, 0.1, 0.96, 'metal');
    for (const [lo, hi] of spans(-30, 30, openings)) {
      box(k, (hi + lo) / 2, 0.55, z, hi - lo, 1.1, 0.12, 'metal');
      // Drzwi peronowe do wysokości dachu składu: niższą szybę dało się przeskoczyć i wypaść na tor.
      box(k, (hi + lo) / 2, 2.25, z, hi - lo, 2.3, 0.08, 'glass_clear');
      for (let x = lo; x < hi; x += 3)
        box(k, Math.min(x + 0.05, hi - 0.05), 2.25, z, 0.08, 2.3, 0.14, 'trim');
      const side = z === -30 ? -1 : 1;
      box(
        k,
        (hi + lo) / 2,
        1.04,
        z + side * 0.08,
        hi - lo,
        0.05,
        0.04,
        side < 0 ? 'neon_amber' : 'neon_blue',
      );
      const tiles = Math.ceil((hi - lo) / 2.6);
      const width = (hi - lo) / tiles;
      for (let i = 0; i < tiles; i++)
        k.decal(
          'stn_platform_edge',
          lo + width * (i + 0.5),
          0.014,
          z + (z === -30 ? -0.43 : 0.43),
          width - 0.01,
          (width - 0.01) / 4,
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
  for (const x of [-29.55, 29.55]) {
    box(k, x, 3.45, -27, 0.9, 0.1, 4.28, 'metal');
    p.prop('city_highway_barrier', x, -27, -1.2, 1);
    box(k, Math.sign(x) * 30, 1.1, -27, 0.08, 4.6, 6, 'glass_clear');
    // Z dachu wagonu dało się przeskoczyć szybę i wypaść z tunelu poza mapę.
    box(k, Math.sign(x) * 30, 6.7, -27, 0.3, 6.6, 6, 'metal', {
      visible: false,
      bullets: false,
    });
  }
}

function scanner(k, x, z) {
  k.deco('bw_stn_scanner_arch', x, 0, z);
  // Wieże i głowica obejmują model, pozostawiając światło skanera.
  for (const side of [-1, 1])
    box(k, x + side * 0.584, 1.22, z, 0.232, 2.4, 0.64, 'metal', {
      visible: false,
    });
  box(k, x, 2.32, z, 1.4, 0.36, 0.7, 'metal', { visible: false });
}
/** Wolno stojące wysepki: zadrzewione ławy, budki z herbatą i muzealny wagonik. */
function islands(k) {
  const place = (model, x, z, ...cores) => {
    k.deco(model, x, 0, z);
    for (const [w, d, y0, y1] of cores)
      k.solid(R(x - w / 2, x + w / 2, z - d / 2, z + d / 2), y0, y1, 'metal', {
        visible: false,
        walkable: false,
      });
  };
  for (const [x, z] of [
    [6.2, 30.7],
    [-15, 19.5],
    [-20, -2],
    [24, -11.2],
    [2, -35],
  ])
    place(
      'run9_planter',
      x,
      z,
      [2.46, 1.5, 0, 0.47],
      [1.5, 2.46, 0, 0.47],
      [1.7, 1.7, 0.47, 0.66],
      [0.3, 0.3, 0.66, 2],
    );
  for (const [x, z] of [
    [-13.8, 9.6],
    [-4, -34.2],
  ])
    place(
      'run9_kiosk',
      x,
      z,
      [2.4, 1.5, 0, 1.07],
      [1.5, 2.4, 0, 1.07],
      [2, 2, 1.07, 2.9],
    );
  place('run9_tram', -20, 25.2, [5.4, 2.2, 0, 0.5], [4.6, 1.8, 0.5, 2.8]);
}

/** Zegar z informacją pośrodku hali, stado żurawi pod świetlikiem, żebra sklepienia i mozaika. */
function centerpiece(k) {
  k.deco('run9_clock', 0, 0, 0);
  const core = (w, d, y0, y1) =>
    k.solid(R(-w / 2, w / 2, -d / 2, d / 2), y0, y1, 'metal', {
      visible: false,
      walkable: false,
    });
  core(3.4, 1.9, 0, 0.48);
  core(1.9, 3.4, 0, 0.48);
  core(2.8, 2.8, 0, 0.48);
  core(2.3, 2.3, 0.48, 1.1);
  core(1.4, 1.4, 1.1, 3.9);
  core(1.86, 1.86, 3.9, 5.6);
  k.deco('run9_cranes', 0, 11.84, 11.5, 0, 0.88);
  for (let z = -12; z <= 20; z += 4)
    for (const s of [-1, 1])
      k.deco('run9_bracket', s * 9.8, 8.72, z + 0.003, s < 0 ? 0 : Math.PI);
  box(k, 0, 8.3, 21.76, 9.3, 6.3, 0.12, 'vlt_brass');
  wallArt(k, 'run9_mosaic', 0, 8.3, 21.69, 9, 6, Math.PI);
}

/** Zasilanie toru razi krawędź peronu, siatka bagażowa spada, a biuro rzeczy znalezionych ma jeden zapas. */
export function mechanisms(k) {
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'platform-rail',
        prompt: 'rail',
        mode: 'repeat',
        cooldownS: 24,
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(10.4, 1.4, -14.25),
            yaw: Math.PI,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(10, 1, -23),
            size: vec(15, 2, 2.4),
            durationS: 4,
          },
        ],
      },
      {
        id: 'luggage-net',
        prompt: 'luggage',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(10.25, 1.4, 17.2),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(17.4, 3.42, 17.3),
            to: vec(17.4, 1.33, 17.3),
            size: vec(2.9, 2.64, 2.1),
            model: 'run9_luggage',
            ropeTopY: 4.78,
            shockM: 3,
          },
        ],
      },
      {
        id: 'lost-property',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(24, 0.8, 30.5),
            yaw: Math.PI,
          },
        ],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'supply' },
        ],
      },
    ],
  });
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
  for (const z of [23.45, 25.9, 32])
    p.prop('bw_stn_ticket_window', 9.45, z, 0, -1);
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
  row(
    'locker_wall',
    [14, 20, 26].flatMap((x, i) =>
      (i === 0 ? [11, 20] : [11, 20, 28]).map((z) => [x, z]),
    ),
    0,
  );
  // Na odwrocie wysp okładzina w kolorze stacji, z poziomą listwą.
  for (const x of [14, 20, 26])
    for (const z of x === 14 ? [11, 20] : [11, 20, 28]) {
      box(k, x, 1.2, z - 0.32, 2.98, 2.36, 0.04, 'container_navy', { walkable: false });
      box(k, x, 1.82, z - 0.35, 2.98, 0.08, 0.02, 'trim', { walkable: false });
    }
  row(
    'luggage_cart',
    [13, 22].flatMap((x) => [8.3, 17, 25].map((z) => [x, z])),
  );
  row(
    'suitcase_pile',
    [17, 26].flatMap((x) =>
      [15, 24, 31].map((z) => [x === 26 && z === 31 ? 26.2 : x, z]),
    ),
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
  centerpiece(k);
  islands(k);
  for (const x of [-5, 5]) {
    p.prop('bw_stn_departure_board', x, -13.45, 7);
    for (const dx of [-2.25, 2.25])
      box(k, x + dx, 8.9, -13.74, 0.14, 0.18, 0.18, 'metal');
    box(k, x, 8, -13.275, 3.54, 1.78, 0.03, 'metal');
    k.decal('stn_board_departures', x, 8, -13.253, 3.52, 1.76, 0, 'wall', 1);
  }
  for (const x of [15, 21, 25]) for (const z of [-8, 0.5]) scanner(k, x, z);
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
  p.prop('bw_sample_fridge', 12.5, 4.8);
  p.prop('bw_sample_fridge', 24, 4.2);
  row('sleep_pods', [
    [-28, -10, 1],
    [-28, -5, 1],
    [-28, 1, 1],
    [-24.3, -12],
    [-16, -12],
    [-11.55, -12.6],
  ]);
  // Szpara za kapsułami: gracz spadał w nią z góry i nie mógł wyjść.
  for (const z of [-10, -5, 1])
    box(k, -29.46, 1.3, z, 0.72, 2.6, 2.4, 'metal', {
      visible: false,
      walkable: false,
      bullets: false,
    });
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
    const columnX = x === 15 ? 16.6 : x;
    box(k, columnX, (top - 0.14) / 2, -23, 0.2, top - 0.14, 0.2, 'metal');
    box(k, columnX, top - 0.07, -23, 0.66, 0.14, 0.66, 'trim');
    if (Math.abs(x) > 3)
      k.deco('run9_canopy', columnX, top - 1.87, -23, 0, 0.79);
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
