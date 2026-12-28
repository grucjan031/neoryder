// Wykończenie runów po audycie z 28 XII 2026: meble przy gołych ścianach, rzeczy na ścianach i lampy w ciemnych
// miejscach. Miejsca wyszukuje `finisher`, który omija bryły, spawny, drzwi i punkty walki.
import { finisher } from '../../levels/_finish.mjs';

/** Pasy przez całą mapę w obu kierunkach; `mids` to środki pasów. */
const strips = (
  F,
  { x, z, midsX = [], midsZ = [], items, hang, y = 0, ...opts },
) => {
  for (const mid of midsZ)
    F.hug(x[0], x[1], items, {
      axis: 'x',
      mid,
      y,
      ...opts,
      ...(hang ? { hang } : {}),
    });
  for (const mid of midsX)
    F.hug(z[0], z[1], items, {
      axis: 'z',
      mid,
      y,
      ...opts,
      ...(hang ? { hang } : {}),
    });
};

const LOOKS = {
  run1(F) {
    strips(F, {
      x: [-29, 29],
      z: [-38, 32],
      midsX: [-22, -7, 8, 24],
      midsZ: [-34, -20, 0, 20],
      y: 3.6,
      items: ['brk_pipe_wall', 'met_cable_bundle_wall', 'blk_noticeboard'],
      hang: 1.2,
      lane: 0.6,
      reach: 7,
      space: 2.5,
    });
    F.avoid(4.8, -29, 2);
    const all = {
      x: [-29, 29],
      z: [-38, 32],
      midsX: [-22, -8, 8, 22, 26],
      midsZ: [-34, -24, -8, 8, 22],
    };
    strips(F, {
      ...all,
      items: [
        'wh_weapon_case_stack',
        'brk_rifle_rack',
        'trm_pallet_wrapped',
        'met_switchgear',
        'trm_tool_cart',
        'wh_pallet_rack',
      ],
      lane: 1.5,
      reach: 9,
      space: 4,
      aisle: 1.8,
    });
    strips(F, {
      ...all,
      items: ['brk_pipe_wall', 'met_cable_bundle_wall', 'blk_cable_tray'],
      hang: 2.3,
      lane: 1,
      reach: 9,
      space: 2.5,
    });
    for (const y of [0, 5])
      F.brighten(-28, 28, [-34, -20, -6, 8, 22], {
        y,
        step: 11,
        near: 9,
        indoor: '#ffe6c4',
        model: 'wh_ceiling_lamp',
        maxDrop: 1.2,
        posts: false,
      });
  },
  run7(F) {
    F.avoid(14, -18, 2.6, 4.8);
    F.avoid(16, -14, 2.6);
    F.avoid(0, 31.4, 2.8, -4.8);
    F.avoid(-12.9, -17.6, 2);
    for (const y of [0, 4.8, -4.8])
      strips(F, {
        x: [-26, 26],
        z: [-42, 32],
        midsX: [-18, -6, 6, 18],
        midsZ: [-37, -28, -16, -4, 10, 22],
        y,
        items: [
          'res_wall_art_triptych',
          { model: 'res_wall_art_triptych', scale: 0.7 },
        ],
        hang: 1.3,
        lane: 0.8,
        reach: 9,
        space: 9,
      });
    F.avoid(13, 1.5, 2);
    for (const y of [0, 4.8, -4.8]) {
      const all = {
        x: [-26, 26],
        z: [-42, 32],
        midsX: [-18, -6, 6, 18],
        midsZ: [-34, -22, -10, 4, 18, 27],
        y,
      };
      strips(F, {
        ...all,
        items: [
          'run7_wall_scroll',
          'res_armor_display_stand',
          'run7_wall_armor',
          'res_bonsai_pedestal',
          'run7_wall_shoji',
          'res_foyer_console',
          'run7_wall_trophies',
          'res_ficus_planter',
        ],
        lane: 1.8,
        reach: 9,
        space: 4,
        aisle: 2,
      });
      F.scatter(
        -24,
        24,
        -40,
        30,
        [
          [['res_bonsai_pedestal', 0, 0, 0]],
          [
            ['res_coffee_table_marble', 0, 0, 0],
            ['res_lounge_armchair', 0, 1.7, Math.PI],
          ],
          [['res_blade_display_pedestal', 0, 0, 0]],
          [['res_abstract_sculpture', 0, 0, 0.4]],
        ],
        { y, step: 12, margin: 2.2 },
      );
    }
  },
  run9(F) {
    // Pomarańczowa ściana galerii.
    F.hug(
      -13,
      21,
      ['off_whiteboard_wall', 'off_whiteboard_wall', 'off_whiteboard_wall'],
      {
        axis: 'z',
        mid: -8.4,
        sides: [-1],
        y: 4.8,
        hang: 1,
        lane: 0.4,
        reach: 3,
        space: 1.4,
      },
    );
    F.avoid(0, 34.5, 3.2);
    for (const y of [0, 4.8])
      strips(F, {
        x: [-30, 30],
        z: [-38, 30],
        midsX: [-22, -5, 5, 22],
        midsZ: [-30, -18, -5, 5, 16, 25],
        y,
        items: ['off_whiteboard_wall', 'off_whiteboard_wall'],
        hang: 1,
        lane: 0.8,
        reach: 10,
        space: 3,
      });
    // Prosta droga przez drzwi wagonów.
    for (const x of [-5, 5, 15, 25])
      for (const z of [-32, -29, -26, -23]) F.avoid(x, z, 1.6);
    // Peron pod schodami i zachodni kraniec były puste.
    for (const [x0, x1, z0, z1] of [
      [-8, 0, -22.5, -16],
      [0, 9, -21.8, -16.4],
      [-31, -24.5, -39, -32.5],
    ])
      F.scatter(
        x0,
        x1,
        z0,
        z1,
        [
          [['bw_stn_suitcase_pile', 0, 0, 0.3]],
          [['mtr_bin', 0, 0, 0]],
          [['bw_stn_info_totem', 0, 0, 0]],
        ],
        { step: 2.2, margin: 0.5 },
      );
    for (const y of [0, 4.8]) {
      const all = {
        x: [-30, 30],
        z: [-38, 30],
        midsX: [-22, -8, 8, 22],
        midsZ: [-30, -18, -5, 5, 16, 25],
        y,
      };
      strips(F, {
        ...all,
        items: [
          'run9_wall_news',
          'bw_stn_locker_wall',
          'run9_wall_phones',
          'bw_stn_waiting_seats',
          'run9_wall_board',
          'bw_stn_suitcase_pile',
          'run9_wall_alcove',
        ],
        lane: 1.6,
        reach: 10,
        space: 3.5,
        aisle: 1.8,
      });
      F.scatter(
        -29,
        29,
        -37,
        29,
        [
          [['bw_stn_platform_bench', 0, 0, 0]],
          [
            ['bw_stn_luggage_cart', 0, 0, 0.5],
            ['bw_stn_suitcase_pile', 1.7, 0.3, 0.2],
          ],
          [['bw_stn_info_totem', 0, 0, 0]],
          [
            ['bw_stn_seat_row', 0, 0, 0],
            ['bw_stn_seat_row', 0, 1.1, Math.PI],
          ],
        ],
        { y, step: 11, margin: 2 },
      );
    }
  },
  run10(F) {
    // Wyjście tunelu na północy.
    for (const z of [-44, -41, -38]) F.avoid(14, z, 2);
    const all = {
      x: [-32, 28],
      z: [-39, 33],
      midsX: [-24, -10, 4, 18],
      midsZ: [-32, -18, -4, 10, 24],
    };
    strips(F, {
      ...all,
      items: [
        'pst_sofa',
        'trm_pallet_wrapped',
        'ab_shopping_cart',
        'pst_cabinet',
        'met_switchgear_open',
        'pst_crt',
        'city_trash_bags',
      ],
      lane: 1.6,
      reach: 10,
      space: 4,
      aisle: 1.8,
    });
  },
  run15(F) {
    F.avoid(17.7, -25.6, 1.8);
    // Toaleta była pusta: kabiny po jednej, umywalki po drugiej stronie.
    F.hug(-19.8, -10.2, ['brk_stall', 'brk_stall_ajar'], {
      mid: -22.8,
      sides: [-1],
      lane: 1,
      reach: 5,
      space: 0.1,
      aisle: 1.4,
    });
    F.hug(-19.8, -10.2, ['met_washbasins', 'blk_basket'], {
      mid: -22.8,
      sides: [1],
      lane: 1,
      reach: 5,
      space: 0.6,
      aisle: 1.4,
    });
    F.scatter(
      -19,
      19,
      -25.5,
      -20,
      [
        [['dc_flight_case', 0, 0, 0]],
        [['blk_bags', 0, 0, 0.4]],
        [['dc_lounge_table', 0, 0, 0]],
      ],
      { step: 4, margin: 0.9 },
    );
    const all = {
      x: [-24, 24],
      z: [-32, 26],
      midsX: [-18, -9, 0, 9, 18],
      midsZ: [-28, -21, -12, 0, 12, 22],
    };
    strips(F, {
      ...all,
      items: [
        'dc_flight_case',
        'dc_cloak_rack',
        'dc_speaker',
        'brk_lockers',
        'bw_stn_vending',
        'dc_bottle_shelf',
        'dc_coat_rack',
      ],
      lane: 1.2,
      reach: 7,
      space: 3,
      aisle: 1.6,
    });
    strips(F, {
      ...all,
      items: ['dc_sound_wave', 'blk_noticeboard'],
      hang: 1.2,
      lane: 0.8,
      reach: 7,
      space: 3.5,
    });
    F.brighten(-22, 22, [-28, -21, -13, 20], {
      step: 9,
      near: 6,
      indoor: '#c9a8ff',
      posts: false,
      intensity: 42,
      range: 10,
    });
  },
  run16(F) {
    // Wolny widok od wejścia na bramki.
    for (const z of [6, 10, 14, 18, 22]) F.avoid(0, z, 2.6);
    // Tył kiosku był czarną płytą, a hale puste.
    F.hug(-13.5, -2, ['mtr_citylight', 'off_whiteboard_wall'], {
      mid: -25,
      sides: [-1],
      hang: 0.9,
      lane: 0.4,
      reach: 4,
      space: 0.8,
    });
    for (const y of [0, -5])
      F.scatter(
        -13,
        13,
        -25,
        26,
        [
          [['mtr_bench', 0, 0, 0]],
          [['mtr_bin', 0, 0, 0]],
          [['bw_planter_bio', 0, 0, 0]],
          [['mtr_help_point', 0, 0, 0]],
        ],
        { y, step: 5.5, margin: 1.6 },
      );
    for (const y of [0, -5]) {
      const all = {
        x: [-32, 32],
        z: [-28, 28],
        midsX: [-22, -8, 0, 8, 22],
        midsZ: [-21, -8, 0, 8, 20],
        y,
      };
      strips(F, {
        ...all,
        items: [
          'mtr_citylight',
          'mtr_ticket_machine',
          'mtr_bench',
          'bw_stn_vending',
          'mtr_help_point',
          'bw_stn_locker_wall',
          'mtr_bin',
        ],
        lane: 1.8,
        reach: 12,
        space: 3,
        aisle: 1.8,
      });
      strips(F, {
        ...all,
        items: [
          'off_whiteboard_wall',
          'off_whiteboard_wall',
          'off_whiteboard_wall',
        ],
        hang: 1.1,
        lane: 1,
        reach: 12,
        space: 3,
      });
      F.scatter(
        -14,
        14,
        -26,
        27,
        [
          [
            ['mtr_bench', 0, 0, 0],
            ['mtr_bench', 0, 0.9, Math.PI],
          ],
          [['bw_stn_info_totem', 0, 0, 0]],
          [['bw_stn_suitcase_pile', 0, 0, 0.4]],
          [['bw_planter_bio', 0, 0, 0]],
        ],
        { y, step: 9, margin: 2 },
      );
    }
  },
  run17(F) {
    F.avoid(-19.6, -23.4, 1.8);
    F.avoid(10.5, 2.2, 2.8, -6);
    F.avoid(-1.9, 21.9, 2.8);
    F.avoid(1.9, 21.9, 2.8);
    for (const y of [0, -6]) {
      const all = {
        x: [-30, 30],
        z: [-34, 30],
        midsX: [-24, -14, 0, 14, 24],
        midsZ: [-29, -18, -8, 2, 12, 24],
        y,
      };
      strips(F, {
        ...all,
        items: [
          'vlt_card_catalog',
          'vlt_deposit',
          'vlt_server',
          'vlt_pedestal_tape',
          'vlt_rack_a',
          'vlt_pedestal_floppy',
          'vlt_scanner',
        ],
        lane: 1.8,
        reach: 11,
        space: 4,
        aisle: 1.9,
      });
      strips(F, {
        ...all,
        items: ['vlt_sconce', 'off_acoustic_wall_panel', 'vlt_sconce'],
        hang: 1.7,
        lane: 1,
        reach: 11,
        space: 6,
      });
      F.scatter(
        -28,
        28,
        -30,
        28,
        [
          [
            ['vlt_reading_desk', 0, 0, 0],
            ['vlt_chair', 0, 1.2, Math.PI],
          ],
          [['vlt_sarcophagus', 0, 0, 0]],
          [['vlt_pedestal_floppy', 0, 0, 0]],
        ],
        { y, step: 10, margin: 2 },
      );
    }
  },
  run20(F) {
    for (const y of [0, 3.6, 7.2])
      F.brighten(-23, 23, [-10, -4, 3, 9], {
        y,
        step: 7,
        near: 5,
        indoor: '#ffd9a0',
        intensity: 20,
        range: 9,
        model: 'pst_bulb',
        maxDrop: 0.35,
        posts: false,
        max: 8,
      });
    F.avoid(20, -12, 3);
    F.avoid(-13, 2.4, 2);
    for (const y of [0, 3.6, 7.2]) {
      const all = {
        x: [-26, 26],
        z: [-16, 16],
        midsX: [-22, -15, -8, 0, 8, 15, 22],
        midsZ: [-9, 0, 7],
        y,
      };
      strips(F, {
        ...all,
        items: [
          'pst_sofa',
          'pst_cabinet',
          'pst_stove',
          'blk_bookshelf',
          'pst_sink',
          'pst_crt',
          'pst_piano',
          'pst_mattress',
          'blk_fridge',
        ],
        lane: 0.9,
        reach: 6,
        space: 4,
        aisle: 1.5,
      });
      strips(F, {
        ...all,
        items: ['pst_radiator', 'blk_noticeboard', 'blk_frame'],
        hang: 1.2,
        lane: 0.6,
        reach: 6,
        space: 9,
      });
    }
  },
  run24(F) {
    const all = {
      x: [-30, 30],
      z: [-24, 24],
      midsX: [-22, -10, 0, 10, 22],
      midsZ: [-16, -6, 6, 16],
    };
    strips(F, {
      ...all,
      items: [
        'res_foyer_console',
        'res_ficus_planter',
        'res_decor_shelf',
        'res_abstract_sculpture',
      ],
      lane: 1.8,
      reach: 9,
      space: 5,
      aisle: 2,
    });
    F.brighten(-28, 28, [-18, -9, 0, 9, 18], {
      step: 8,
      near: 6.5,
      indoor: '#ffd9a8',
      intensity: 30,
      range: 12,
      model: 'run24_ring_lamp',
      posts: false,
    });
  },
  run25(F) {
    // Beżowe bloki powtarzały się w każdej sali: strefy dostają własne okładziny.
    const all = {
      x: [-30, 30],
      z: [-24, 24],
      midsX: [-22, -10, 0, 10, 22],
      midsZ: [-17, -8, 0, 8, 17],
    };
    strips(F, {
      ...all,
      items: [
        'run25_wall_lab',
        'run25_wall_specimen',
        'lab_chem_fume_hood',
        'run25_wall_pipes',
        'bw_sample_fridge',
        'lab_centrifuge_bench',
        'run25_wall_broken',
      ],
      lane: 1.8,
      reach: 10,
      space: 2.5,
      aisle: 1.8,
    });
  },
  run26(F) {
    for (const y of [0, -4.8]) {
      const all = {
        x: [-30, 30],
        z: [-26, 26],
        midsX: [-22, -10, 0, 10, 22],
        midsZ: [-18, -8, 0, 8, 18],
        y,
      };
      const west = [
        'lab_classified_cabinet',
        'off_filing_cabinet',
        'lab_corkboard_evidence',
        'lab_briefing_holotable',
        'off_server_rack',
      ];
      const east = [
        'brk_rifle_rack',
        'lab_prototype_weapon_rack',
        'brk_lockers',
        'met_radio_rack',
      ];
      strips(F, {
        ...all,
        x: [-30, 0],
        midsX: [-22, -10],
        items: west.filter(
          (m) => m !== 'lab_corkboard_evidence' && m !== 'off_server_rack',
        ),
        lane: 1.8,
        reach: 9,
        space: 3,
        aisle: 1.8,
      });
      strips(F, {
        ...all,
        x: [0, 30],
        midsX: [10, 22],
        items: east,
        lane: 1.8,
        reach: 9,
        space: 3,
        aisle: 1.8,
      });
      strips(F, {
        ...all,
        items: [
          'lab_corkboard_evidence',
          'fus_whiteboard_equations',
          'off_whiteboard_wall',
        ],
        hang: 1,
        lane: 1,
        reach: 9,
        space: 3.5,
      });
    }
  },
};

export function finishRun(arena, id) {
  return arena.edit((room) => {
    const lists = ['decals', 'signs'].filter((k) => !room[k]);
    for (const k of lists) room[k] = [];
    const F = finisher(room);
    const spots = [
      ...(room.arena.points ?? []).map((p) => p.position ?? p),
      ...(room.arena.spawnPoints ?? []),
      ...(room.doors ?? []).map((d) => d.position),
      ...(room.elevators ?? []).flatMap((e) =>
        e.stops.map((s) => ({ x: e.x, y: s.y, z: e.z })),
      ),
    ].filter((p) => Number.isFinite(p?.x));
    for (const p of spots) F.avoid(p.x, p.z, 2.4, p.y ?? 0);
    // Pasażerowie, cywile, zagrożenia i pozostałe obiekty z pozycją zostają wolne.
    const walk = (value) => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === 'object') {
        if (Number.isFinite(value.x) && Number.isFinite(value.z))
          F.avoid(value.x, value.z, 1.3, value.y ?? 0);
        else Object.values(value).forEach(walk);
      }
    };
    for (const [key, value] of Object.entries(room))
      if (
        ![
          'blocks',
          'decor',
          'lights',
          'decals',
          'signs',
          'displayPanels',
          'rainShelters',
          'arena',
        ].includes(key)
      )
        walk(value);
    if (['run1', 'run7'].includes(id))
      for (const l of room.lights)
        F.avoid(l.position.x, l.position.z, 1.4, l.position.y - 3);
    F.beStrict();
    // run10 oświetlają wyłącznie ogniska: mocniejszy żar zamiast nowych lamp.
    if (id === 'run10')
      for (const l of room.lights) {
        l.intensity = Math.round(l.intensity * 1.4);
        l.range = Math.round(l.range * 1.25 * 10) / 10;
      }
    LOOKS[id](F);
    F.heal();
    for (const k of lists) if (!room[k].length) delete room[k];
    if (process.env.SHOW) console.log(id, F.count);
  });
}
