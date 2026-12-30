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
    // Regały, przeszklenia i poręcze hali nie są ścianami montażowymi.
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
    if (id === 'run1')
      for (const l of room.lights)
        F.avoid(l.position.x, l.position.z, 1.4, l.position.y - 3);
    F.beStrict();
    // run10 oświetlają wyłącznie ogniska: mocniejszy żar zamiast nowych lamp.
    if (id === 'run10')
      for (const l of room.lights) {
        l.intensity = Math.round(l.intensity * 1.4);
        l.range = Math.round(l.range * 1.25 * 10) / 10;
      }
    // W Składzie zostaje tylko korekta ognisk, bez losowego umeblowania.
    if (id !== 'run10') LOOKS[id](F);
    F.heal();
    for (const k of lists) if (!room[k].length) delete room[k];
    if (process.env.SHOW) console.log(id, F.count);
  });
}
