// Panoptykon (run14): wieża nadzoru z pomostem, dwanaście pomieszczeń w narożnikach, murale i mechanizmy.
import { readFileSync } from 'node:fs';
import { createPlacer, segmentedWall } from './_run3Kit.mjs';
import { R, box, deck, floors, panel, rail, vec } from './_run14Kit.mjs';

const PI = Math.PI;
const Q = PI / 2;
const still = { walkable: false };
const hidden = { visible: false, walkable: false };
const overhead = { ceiling: true, walkable: false };
const bounds = JSON.parse(
  readFileSync(
    new URL('../../../src/data/render/mapModelBounds.json', import.meta.url),
    'utf8',
  ),
);
const size = (model) =>
  bounds[model].max.map((v, i) => v - bounds[model].min[i]);

/** Farba kondygnacji: zieleń, ochra, fiolet. */
export const TIER = ['pr_green', 'pr_ochre', 'pr_violet'];
const RING = 4.6;
const BRIDGE_Y = floors[1];

function tower(k) {
  k.deco('pr_tower', 0, 0.003, 0);
  // Dwie pary przeciwległych ścian i ścięte naroża, w osiach siatki wieży.
  const octagon = (radius, corner, y0, y1) => {
    const mid = (y0 + y1) / 2;
    const edge = 2 * (corner - radius);
    const diagonal = Math.SQRT2 * (2 * radius - corner);
    for (const yaw of [0, Q]) {
      box(k, 0, mid, 0, 2 * radius, y1 - y0, edge, 'metal',
        { ...hidden, bullets: false, rotation: vec(0, yaw, 0) });
      box(k, 0, mid, 0, Math.SQRT2 * corner, y1 - y0, diagonal, 'metal',
        { ...hidden, bullets: false, rotation: vec(0, yaw + Q / 2, 0) });
    }
  };
  octagon(2.6, 4.2, 0, 4.5);
  octagon(2.3, 3.75, 4.8, 7.6);
  octagon(3.3, 5.55, 7.6, 8.8);
  box(k, 0, 10.7, 0, 2.6, 2.8, 2.6, 'metal', hidden);
  for (const s of [-1, 1]) {
    panel(k, 'pr_control', 0, 1.8, s * 2.72, 2.9, 1.2, s > 0 ? 0 : 2);
    panel(k, 'pr_status', s * 2.72, 1.8, 0, 1.5, 1.2, s > 0 ? 1 : 3);
  }

  // Pomost dookoła kabiny i trzy kładki: do obu klatek i do galerii północnej.
  deck(k, R(-RING, RING, -RING, RING), BRIDGE_Y, 'steel_grating', 0.3);
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      box(k, x * 4.4, 2.25, z * 4.4, 0.32, 4.5, 0.32, 'hivis', still);
  rail(k, 'x', RING, -RING, RING, BRIDGE_Y);
  rail(k, 'x', -RING, -RING, -1, BRIDGE_Y);
  rail(k, 'x', -RING, 1, RING, BRIDGE_Y);
  for (const s of [-1, 1]) {
    rail(k, 'z', s * RING, -RING, 0, BRIDGE_Y);
    rail(k, 'z', s * RING, 2, RING, BRIDGE_Y);
    const [x0, x1] = s < 0 ? [-8.5, -RING] : [RING, 8.5];
    deck(k, R(x0, x1, 0, 2), BRIDGE_Y, 'steel_grating', 0.3);
    rail(k, 'x', 0, x0, x1, BRIDGE_Y);
    rail(k, 'x', 2, x0, x1, BRIDGE_Y);
    rail(k, 'z', s, -17.7, -RING, BRIDGE_Y);
    for (const [a, b] of s < 0
      ? [
          [-RING, -1.06],
          [1.06, RING],
        ]
      : [[-RING, RING]])
      box(
        k,
        (a + b) / 2,
        BRIDGE_Y - 0.15,
        s * (RING + 0.04),
        b - a,
        0.3,
        0.06,
        'pr_ochre',
        still,
      );
    box(
      k,
      s * 1.03,
      BRIDGE_Y - 0.15,
      -11.3,
      0.06,
      0.3,
      13.3,
      'pr_ochre',
      still,
    );
  }
  deck(k, R(-1, 1, -18, -RING), BRIDGE_Y, 'steel_grating', 0.3);
  box(k, 0, 2.25, -12, 1.6, 4.5, 0.4, 'pr_wall', still);
  k.setPieces.push({
    kind: 'searchlight',
    position: vec(0, 9.25, 3.05),
    yaw: 0.08,
    sweepRad: 1.02,
    tiltRad: 0.62,
    periodS: 15,
  });
}

/** Malowana lamperia i belki galerii w kolorze kondygnacji. */
function paint(k) {
  for (const [level, y] of floors.entries()) {
    const tone = TIER[level];
    for (const s of [-1, 1]) {
      const face = s * 23.67;
      for (const [a, b] of [
        [-17.8, -2.55],
        [2.55, 17.8],
      ]) {
        if (level) continue;
        box(k, (a + b) / 2, 0.8, face, b - a, 1.6, 0.06, tone, still);
        box(k, (a + b) / 2, 1.64, face, b - a, 0.08, 0.08, 'trim', still);
      }
      if (level) {
        box(k, 0, y + 0.8, face, 35.6, 1.6, 0.06, tone, still);
        box(k, 0, y + 1.64, face, 35.6, 0.08, 0.08, 'trim', still);
        const gap = level === 1 ? [-0.1, 2.1] : [-12.1, -9.9];
        for (const [a, b] of [
          [-18, gap[0]],
          [gap[1], 18],
        ])
          box(
            k,
            s * 11.96,
            y - 0.2,
            (a + b) / 2,
            0.08,
            0.22,
            b - a,
            tone,
            still,
          );
        const z = s < 0 ? -17.96 : 21.76;
        for (const [a, b] of level === 1 && s < 0
          ? [
              [-11.9, -1.06],
              [1.06, 11.9],
            ]
          : [[-11.9, 11.9]])
          box(k, (a + b) / 2, y - 0.2, z, b - a, 0.22, 0.08, tone, still);
      }
      panel(k, 'pr_levels', s * 15, y + 2.65, 23.3, 2.7, 1.4, 2, level);
    }
  }
  k.decals.push({
    texture: 'pr_floor_eye',
    surface: 'floor',
    position: vec(0, 0.012, 12.5),
    yaw: 0,
    size: { w: 7.4, h: 7.4 },
    opacity: 0.85,
  });
  const mural = (name, y, z, turn, w = 5.7) =>
    panel(k, `pr_mural_${name}`, 0, y, z, w, w / 1.5, turn);
  mural('time', 7.55, -23.3, 0, 4.2);
  mural('eye', 12.5, -23.3, 0, 4.8);
  mural('time', 12.5, 23.3, 2, 4.8);
}

const yawBack = (sz) => (sz > 0 ? PI : 0);

/**
 * Pomieszczenie w narożniku: `back` ściana szczytowa, `side` zewnętrzna, `inner` działowa przy celach.
 * u = |x|, w = |z| w metrach świata.
 */
function corner(k, placer, number, level, sx, sz, dressRoom) {
  const y = floors[level];
  const tone = TIER[level];
  const X = (u) => sx * u;
  const Z = (w) => sz * w;
  const range = (a, b, s) => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
  const [z0, z1] = range(18.11, 23.7, sz);
  const [d0, d1] = range(19.2, 22.6, sz);
  // Ściana z szerokim wejściem i szyldem nad nim.
  segmentedWall(
    k,
    'z',
    X(18),
    z0,
    z1,
    y,
    y + 4.4,
    'pr_wall',
    [[d0, d1, y, y + 3]],
    0.3,
  );
  for (const w of [19.2, 22.6])
    box(k, X(18), y + 1.5, Z(w), 0.4, 3, 0.12, tone, still);
  box(k, X(18), y + 3.02, Z(20.9), 0.4, 0.12, 3.5, tone, still);
  panel(
    k,
    `pr_room_${number}`,
    X(17.76),
    y + 3.55,
    Z(20.9),
    3,
    0.656,
    sx < 0 ? 1 : 3,
  );
  // Lamperia trzech ścian i posadzka.
  const wet = ['01', '02', '13'].includes(number);
  const tall = wet ? 2.2 : 1.5;
  const dado = wet ? 'pr_tile' : tone;
  for (const [u, w, du, dw] of [
    [23.77, 20.9, 0.05, 5.5],
    [21, 18.14, 5.5, 0.05],
    [21, 23.67, 5.5, 0.05],
  ]) {
    box(k, X(u), y + tall / 2, Z(w), du, tall, dw, dado, still);
    box(
      k,
      X(u),
      y + tall + 0.04,
      Z(w),
      du + 0.03,
      0.08,
      dw + 0.03,
      wet ? tone : 'trim',
      still,
    );
  }
  // Instalacja bloku pod stropem: koryto kabli i para rur z obejmami.
  k.deco('blk_cable_tray', X(21), y + 3.75, Z(23.53), yawBack(sz));
  for (const [h, r] of [
    [3.62, 0.11],
    [3.86, 0.07],
  ])
    box(k, X(23.62), y + h, Z(20.9), r, r, 5.4, 'metal', still);
  for (const w of [18.9, 20.9, 22.9])
    box(k, X(23.66), y + 3.74, Z(w), 0.2, 0.46, 0.07, tone, still);
  box(
    k,
    X(20.96),
    y + 0.008,
    Z(20.9),
    5.5,
    0.016,
    5.5,
    number[1] === '1' || number[1] === '2' ? 'pr_tile' : 'pr_deck',
    still,
  );
  if (level < 2)
    box(k, X(21), y + 4.44, Z(21), 5.6, 0.1, 5.6, 'pr_ceiling', overhead);
  box(k, X(21), y + 4.3, Z(20.9), 2.6, 0.1, 0.5, 'light_panel', overhead);
  k.light(
    X(20.9),
    y + 4,
    Z(20.9),
    level === 1 ? '#ffd397' : '#fff1d6',
    16,
    8.5,
    {
      floorY: y,
      groundGlow: false,
      visibleFrom: {
        x0: sx < 0 ? -24 : 8,
        x1: sx < 0 ? -8 : 24,
        z0: sz < 0 ? -24 : 8,
        z1: sz < 0 ? -8 : 24,
        y0: y - 1,
        y1: y + 4.4,
      },
    },
  );
  const turnBack = sz > 0 ? 2 : 0;
  const turnSide = sx > 0 ? -1 : 1;
  const turnInner = sz > 0 ? 0 : 2;
  const yaw = (turn) => turn * Q;
  dressRoom({
    y,
    X,
    Z,
    yaw: { back: yaw(turnBack), side: yaw(turnSide), inner: yaw(turnInner) },
    back: (m, u) =>
      placer.prop(m, X(u), Z(23.62 - size(m)[2] / 2), y, turnBack),
    side: (m, w) =>
      placer.prop(m, X(23.72 - size(m)[2] / 2), Z(w), y, turnSide),
    inner: (m, u) =>
      placer.prop(m, X(u), Z(18.2 + size(m)[2] / 2), y, turnInner),
    at: (m, u, w, turn = 0) => placer.prop(m, X(u), Z(w), y, turn),
    lay: (m, u, h, w, turnYaw = 0, scale) =>
      k.deco(m, X(u), y + h, Z(w), turnYaw, scale),
    // Wyposażenie wiszące: tył modelu dokładnie w płaszczyźnie ściany.
    hang: (m, wall, along, h, scale = 1) => {
      const gap = -bounds[m].min[2] * scale;
      const [u, w, turn] =
        wall === 'side'
          ? [23.8 - gap, along, turnSide]
          : wall === 'back'
            ? [along, 23.7 - gap, turnBack]
            : [along, 18.11 + gap, turnInner];
      k.deco(m, X(u), y + h, Z(w), yaw(turn), scale);
    },
    poster: (texture, wall, along, h, w, tall) => {
      if (wall === 'side')
        panel(k, texture, X(23.7), y + h, Z(along), w, tall, sx > 0 ? 3 : 1);
      if (wall === 'back')
        panel(k, texture, X(along), y + h, Z(23.6), w, tall, sz > 0 ? 2 : 0);
      if (wall === 'inner')
        panel(k, texture, X(along), y + h, Z(18.24), w, tall, sz > 0 ? 0 : 2);
    },
  });
}

function rooms(k) {
  const placer = createPlacer(k);
  const make = (...args) => corner(k, placer, ...args);

  // Parter.
  make('00', 0, -1, 1, (r) => {
    r.side('trm_parcel_shelf', 19.6);
    r.side('trm_parcel_shelf_b', 22.2);
    r.back('vlt_deposit', 20.6);
    r.hang('blk_noticeboard', 'inner', 21.4, 1.35);
    r.lay('lux_suitcase', 19.3, 0, 19, 0.4);
    r.lay('blk_suitcase', 20.3, 0, 18.7, -0.3);
    r.lay('blk_shoes', 21.2, 0, 22.5, 0.6);
    r.lay('blk_schoolbag', 20.2, 0, 19.2, 0.9);
  });
  make('01', 0, 1, 1, (r) => {
    r.back('blk_shower_dark', 19.4);
    r.back('blk_shower_dark', 20.7);
    r.back('blk_shower_dark', 22);
    r.side('met_washbasins', 20.6);
    r.inner('lab_locker_bank', 20.6);
    r.at('lab_locker_bench', 20.4, 20.4, 0);
    r.lay('blk_mat', 20.7, 0.02, 21.7);
    r.lay('blk_towel_rail', 23.72, 1.3, 22.6, r.yaw.side);
  });
  make('02', 0, -1, -1, (r) => {
    r.back('met_toilet_stalls', 20);
    r.side('met_washbasins', 22);
    r.inner('trm_control_cabinet', 19.4);
    k.decal('puddle2', r.X(22), 0.03, r.Z(19.6), 2.4, 2, 0.5, 'floor', 0.7);
    r.poster('pr_mural_chalk', 'side', 19.7, 2.65, 2, 1.33);
  });
  make('03', 0, 1, -1, (r) => {
    for (const w of [19, 19.8, 20.6, 21.4, 22.2]) r.side('blk_washer', w);
    r.back('trm_parcel_shelf_b', 20);
    r.inner('blk_drying_rack', 20.6);
    r.at('trm_tool_cart', 21, 21.6, 0);
    r.lay('blk_laundry', 22.4, 0, 21, 0.4);
    r.lay('blk_basket', 22.6, 0, 23, 0);
    r.lay('blk_laundry', 19.4, 0, 22.4, 1.2);
  });

  // Galeria 01.
  make('10', 1, -1, 1, (r) => {
    r.back('vlt_card_catalog', 19.6);
    r.back('blk_bookshelf', 21.4);
    r.back('blk_bookshelf', 22.6);
    r.at('vlt_reading_desk', 21.4, 20.5, 0);
    r.lay('vlt_chair', 21.4, 0, 21.3, sz1(1));
    r.side('blk_bookshelf', 19.2);
    r.poster('pr_rules', 'side', 21.6, 2.5, 2.2, 1.4);
    r.poster('pr_mural_time', 'back', 21.2, 2.65, 2.7, 1.8);
    r.inner('blk_bookshelf', 20);
    r.inner('blk_bookshelf', 21.1);
    r.hang('blk_wall_clock', 'side', 19.6, 2.3);
    r.lay('blk_papers', 20, 0.02, 20.4, 0.4);
  });
  make('11', 1, 1, 1, (r) => {
    r.back('lux_dumbbell_rack', 20.4);
    r.at('lux_weight_bench', 21, 20.4, 0);
    r.side('lux_treadmill', 22.6);
    r.at('met_training_dummy', 22.9, 19.2, -1);
    r.lay('blk_dumbbell', 19.6, 0, 19, 0.7);
    r.poster('pr_rules', 'inner', 20.6, 2.5, 2.2, 1.4);
    r.hang('dc_mirror_row', 'back', 20.9, 1.6);
    r.poster('pr_mural_eye', 'side', 19.3, 2.65, 1.65, 1.1);
    r.lay('brk_punch_bag', 23.2, 4.38, 20.7);
    r.lay('brk_mat', 21, 0, 20.5, Q);
  });
  make('12', 1, -1, -1, (r) => {
    r.back('met_medic_desk', 20.2);
    r.side('met_field_cot', 19.4);
    r.side('met_field_cot', 22);
    r.lay('brk_curtain', 22.6, 0, 20.7);
    r.back('brk_med_cabinet', 22.3);
    r.hang('trm_notice_board', 'back', 20.2, 1.9);
    r.poster('pr_rules', 'side', 20.7, 2.7, 1.9, 1.2);
    r.hang('blk_wall_shelf', 'inner', 21.6, 1.9);
    r.inner('lab_classified_cabinet', 20);
    r.lay('blk_stain', 20.5, 0.02, 21, 0.4);
  });
  make('13', 1, 1, -1, (r) => {
    r.back('met_toilet_stalls', 20);
    r.side('met_washbasins', 22.2);
    k.decal(
      'puddle1',
      r.X(22),
      r.y + 0.03,
      r.Z(19.6),
      2.2,
      2,
      0.2,
      'floor',
      0.7,
    );
    r.inner('blk_fire_cabinet', 19.2);
    r.inner('brk_laundry_cart', 21.6);
    r.poster('pr_mural_chalk', 'side', 19.7, 2.9, 1.9, 1.27);
    r.poster('pr_rules', 'inner', 20.9, 2.95, 1.9, 1.2);
    r.hang('blk_towel_rail', 'inner', 20.4, 1.4);
  });

  // Galeria 02.
  make('20', 2, -1, 1, (r) => {
    r.at('trm_sort_table', 21, 22.9, 2);
    r.side('trm_parcel_shelf', 20);
    r.inner('trm_pallet_wrapped_b', 19.6);
    r.inner('trm_pallet_wrapped_b', 21.2);
    r.at('trm_tool_cart', 22.65, 21.65, 1);
    r.poster('pr_mural_chalk', 'back', 21, 2.86, 1.95, 1.3);
    r.hang('kz_tool_wall', 'inner', 20.8, 1.55, 0.85);
    r.hang('blk_wall_clock', 'side', 21.8, 2.5);
  });
  make('21', 2, 1, 1, (r) => {
    for (const w of [19.3, 20.4]) r.at('met_canteen_bench', 21.4, w, 0);
    r.poster('pr_mural_eye', 'back', 21, 2.5, 3, 2);
    r.poster('pr_mural_time', 'side', 20.6, 2.6, 2.7, 1.8);
    r.poster('pr_rules', 'inner', 20.8, 2.5, 2.2, 1.4);
    r.at('brk_lectern', 21, 22.7, 2);
  });
  make('22', 2, -1, -1, (r) => {
    r.side('blm_implant_bench', 21);
    r.poster('pr_identity', 'back', 20.8, 2.3, 4, 1);
    r.poster('pr_rules', 'inner', 22.6, 3.05, 1.4, 0.88);
    r.hang('trm_notice_board', 'inner', 19.7, 1.7);
    r.at('res_interrogation_chair', 20.8, 20.6, 2);
    r.inner('trm_control_cabinet', 21.4);
    r.poster('pr_mural_time', 'side', 19.4, 2.6, 2, 1.33);
  });
  make('23', 2, 1, -1, (r) => {
    r.side('lab_locker_bank', 20.6);
    r.back('trm_crate_long', 20.4);
    r.inner('trm_crate_secure', 19.8);
    r.lay('blm_weapon_wall', 20.4, 1.2, 23.6, r.yaw.back);
    r.poster('pr_rules', 'side', 20.6, 2.95, 1.9, 1.2);
    r.inner('blk_uniform_stand', 21.5);
    r.back('blk_uniform_stand', 22.9);
    r.hang('off_whiteboard_wall', 'inner', 20.2, 1.6);
  });
}
const sz1 = (s) => (s > 0 ? PI : 0);

/** Klatka transportowa, podłoga porażeniowa i apteczka straży. */
function mechanisms() {
  const at = (look, x, y, z, yaw) => ({
    kind: 'switch',
    look,
    position: vec(x, y, z),
    yaw,
  });
  return [
    {
      id: 'shock-floor',
      prompt: 'shockFloor',
      mode: 'repeat',
      cooldownS: 20,
      triggers: [
        at('breaker', -0.55, BRIDGE_Y + 0.95, 2.31, 0),
        at('breaker', -14.38, 1.35, 18.7, Q),
      ],
      effects: [
        {
          kind: 'zone',
          element: 'electric',
          position: vec(0, 1.3, 0),
          size: vec(16, 2.6, 22),
          durationS: 3.5,
        },
      ],
    },
    {
      id: 'transport-cage',
      prompt: 'dropLoad',
      mode: 'once',
      triggers: [
        at('lever', 0.55, BRIDGE_Y + 0.95, 2.31, 0),
        at('lever', 14.38, 1.35, 18.7, -Q),
        {
          kind: 'target',
          // Obejmuje wciągarkę: niżej cel zasłaniałaby sama klatka.
          position: vec(0, 13.38, 12.5),
          size: vec(1.8, 0.8, 1.4),
          health: 20,
        },
      ],
      effects: [
        {
          kind: 'mover',
          motion: 'drop',
          from: vec(0, 8.4, 12.5),
          to: vec(0, 1.6, 12.5),
          size: vec(3, 3.2, 3),
          model: 'pr_transport_cage',
          ropeTopY: 13.7,
          shockM: 2.5,
        },
      ],
    },
    {
      id: 'guard-locker',
      prompt: 'search',
      mode: 'once',
      triggers: [
        {
          kind: 'switch',
          look: 'none',
          position: vec(23, floors[2] + 1.2, -20.6),
          yaw: -Q,
          size: vec(2.2, 1.9, 0.4),
        },
      ],
      effects: [
        { kind: 'supply', heal: true, energy: true },
        { kind: 'message', text: 'supply' },
      ],
    },
  ];
}

export function life(k) {
  tower(k);
  paint(k);
  rooms(k);
  // Wciągarka klatki pod dźwigarem.
  box(k, 0, 13.45, 12.5, 1.6, 0.6, 1.2, 'hivis', overhead);
  k.arena.roomMeta({ mechanisms: mechanisms() });
}
