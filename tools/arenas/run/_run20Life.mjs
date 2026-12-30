// Ożywienie pustostanu run20 (XII 2026): murale, historie pokoi, pianino nad dziurą i pozostałe elementy interaktywne.
import { vec } from './_runKit.mjs';
import { box } from './_run3Kit.mjs';

const Q = Math.PI / 2;

/** Wielkie murale: pokój, kondygnacja, ściana, środek wzdłuż ściany, szerokość, tekstura. */
const MURALS = [
  ['s1', 0, 'w', 5.8, 4.5, 'fox'],
  ['n6', 1, 'w', -7.3, 4.5, 'fox'],
  ['s3', 2, 'w', 7, 4.5, 'fox'],
  ['corridor', 0, 'w', 0, 1.65, 'eyes'],
  ['corridor', 1, 'e', 0, 1.65, 'eyes'],
  ['corridor', 2, 'w', 0, 1.65, 'eyes'],
  ['n2', 0, 'w', -7, 1.65, 'eyes'],
  ['s2', 1, 'e', 5, 1.65, 'eyes'],
].map(([room, lv, side, at, w, id]) => ({
  room,
  lv,
  side,
  at,
  w,
  h: id === 'fox' ? (w * 9) / 16 : (w * 16) / 9,
  texture: `run20_mural_${id}`,
}));
export const murals = (room, lv) =>
  MURALS.filter((m) => m.room === room && m.lv === lv);

/**
 * Historie pokoi: modele pod ścianą [model, strona, środek] albo wolnostojące [model, x, z, yaw].
 * Reszta gratów (`scatter`) omija zajęte prostokąty.
 */
const STORIES = {
  // Kuchnia polowa: kuchenka z butlą (cel do rozstrzelania) jest mechanizmem.
  's2:0': {
    wall: [
      ['blk_kitchen', 'w', 5.6],
      ['blk_kitchen', 'w', 8.1],
      ['blk_washer', 'e', 5.4],
    ],
    free: [
      ['blk_dining_table', 3.4, 8.2, 0],
      ['blk_dining_chair', 3.4, 9.1, Math.PI],
    ],
    keep: [[6, 8, 7.6, 10.4]],
    light: [7.05, 9, 'fire', 9],
  },
  // Zbieracz neonów: stare szyldy z ulicy i warsztat.
  's3:0': {
    wall: [
      ['pst_neon_moon', 'e', 6.4],
      ['pst_neon_moon', 'w', 9],
      ['wh_workbench_weapons', 'e', 9.4],
    ],
    light: [15.38, 6.4, 'violet', 12],
  },
  // Parking wózków.
  's4:0': {
    wall: [4.85, 5.63, 7.7].map((z) => ['ab_shopping_cart', 'w', z]),
    free: [
      ['ab_shopping_cart', 17.45, 6.58, Q],
      ['ab_shopping_cart', 18.4, 8.6, Math.PI],
    ],
  },
  // Pralnia sąsiedzka.
  'n2:1': {
    wall: [
      ['blk_washer', 'e', -10.6],
      ['blk_washer', 'e', -9.8],
      ['blk_drying_rack', 'w', -10.4],
      ['blk_drying_rack', 'w', -9.2],
      ['blk_drying_rack', 'w', -4.6],
    ],
  },
  // Warsztat rowerowy.
  's3:1': {
    wall: [
      ['blk_bicycle', 'e', 5.2],
      ['blk_bicycle', 'e', 7.2],
      ['wh_workbench_weapons', 'w', 5.4],
      ['blk_parts_chest', 'e', 8.8],
    ],
  },
  // Kino: ściana telewizorów i kanapa.
  's2:2': {
    wall: [5.2, 6, 6.8, 7.6].map((z) => ['pst_crt', 'e', z]),
    free: [['pst_sofa', 3.6, 6.4, Q]],
    keep: [[3.6, 7.8, 4.6, 8.2]],
    light: [6.6, 6.4, 'blue', 14, { pattern: 'buzz', strength: 0.5 }],
  },
  // Biblioteka uratowanych książek.
  'n5:2': {
    wall: [-4.2, -5.3, -6.4, -7.5, -8.6].map((z) => ['blk_bookshelf', 'w', z]),
    free: [
      ['blk_armchair', 10.6, -7, -Q],
      ['blk_floor_lamp', 10.6, -8.2, 0],
    ],
    light: [10.6, -8.2, 'warm', 12],
  },
  // Pokój dzieci, które dawno się wyprowadziły.
  'n6:2': {
    wall: [
      ['blk_bunk', 'w', -10],
      ['blk_toy_chest', 'w', -8.1],
      ['blk_kids_table', 'w', -6.75],
    ],
  },
};
const TONES = {
  fire: '#ffae1a',
  violet: '#8a5cff',
  blue: '#3d7bff',
  warm: '#ffcf8a',
};

export function storyRooms(
  k,
  room,
  lv,
  { put, onWall, keepOut, light, y, BOUNDS },
) {
  const story = STORIES[`${room}:${lv}`];
  if (!story) return [];
  const out = [...(story.keep ?? [])];
  const add = (model, x, z, yaw) => {
    const { min, max } = BOUNDS[model];
    const turned = Math.abs(Math.sin(yaw)) > 0.5;
    const w = (max[0] - min[0]) / 2 + 0.1,
      d = (max[2] - min[2]) / 2 + 0.1;
    const [rx, rz] = turned ? [d, w] : [w, d];
    const rect = [x - rx, x + rx, z - rz, z + rz];
    for (const [a, b, c, e] of keepOut(room, lv))
      if (rect[1] > a && rect[0] < b && rect[3] > c && rect[2] < e)
        console.warn(`run20 ${room}:${lv}: ${model} w strefie przejścia`);
    put(k, model, x, y, z, yaw);
    out.push(rect);
  };
  for (const [model, side, at] of story.wall ?? []) {
    const [x, z, yaw] = onWall(room, side, at, 0.03 - BOUNDS[model].min[2]);
    add(model, x, z, yaw);
  }
  for (const [model, x, z, yaw] of story.free ?? []) add(model, x, z, yaw);
  if (story.light) {
    const [x, z, tone, power, flicker] = story.light;
    light(k, x, y + 1.5, z, TONES[tone], power, 8, y, flicker);
  }
  return out;
}

export function life(k, { onWall, decal, Y, TOP }) {
  for (const m of MURALS) {
    const [x, z, yaw] = onWall(m.room, m.side, m.at, 0.035);
    decal(k, m.texture, x, Y[m.lv] + 1.56, z, m.w, m.h, yaw);
  }
  // Zamurowany występ za zawaliskiem (drugie piętro): wcześniej azyl, do którego wrogowie nie mieli trasy.
  box(k, 23.26, Y[2] + 1.6, 7.8, 1.48, 3.2, 8.4, 'pst_wall_brick', {
    walkable: false,
  });
  decal(k, 'run20_mural_fox', 22.48, Y[2] + 1.7, 7.4, 4.5, 2.53, -Q);
  // Pianino wciągane przez dziurę w stropie: belka i kołowrót pod dachem.
  box(k, -4, TOP - 0.12, -7.5, 4.4, 0.2, 0.24, 'wood', {
    ceiling: true,
    walkable: false,
  });
  const wall = (room, lv, side, at) => {
    const [x, z, yaw] = onWall(room, side, at, 0);
    return { position: vec(x, Y[lv] + 1.35, z), yaw };
  };
  // Boki studni w stropie drugiego piętra zostają wolne dla ładunku.
  const drop = { x: -4, z: -7.5 };
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'piano',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          { kind: 'switch', look: 'lever', ...wall('n3', 2, 'e', -7.5) },
          { kind: 'switch', look: 'lever', ...wall('n3', 1, 'w', -4.2) },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(drop.x, Y[2] + 1.5, drop.z),
            to: vec(drop.x, Y[1] + 1.25, drop.z),
            size: vec(1.6, 1.38, 0.8),
            model: 'pst_piano',
            ropeTopY: TOP - 0.2,
            shockM: 3.5,
          },
        ],
      },
      {
        id: 'floor-fuses',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [
          { kind: 'switch', look: 'breaker', ...wall('corridor', 1, 'n', 8) },
        ],
        effects: [
          {
            kind: 'lights',
            area: { x0: -24, x1: 24, z0: -12, z1: 12 },
            y0: Y[1],
            y1: Y[2],
          },
        ],
      },
      {
        id: 'kitchen-gas',
        prompt: 'detonate',
        mode: 'once',
        triggers: [
          {
            kind: 'target',
            position: vec(7.42, 0.57, 9),
            size: vec(1.2, 1.13, 0.68),
            model: 'pst_stove',
            yaw: -Q,
          },
        ],
        effects: [
          { kind: 'blast', position: vec(7, 0.8, 9), radiusM: 4.5 },
          {
            kind: 'zone',
            element: 'fire',
            position: vec(5.6, 0.6, 8.6),
            size: vec(4, 1.2, 4),
            durationS: 8,
          },
        ],
      },
      {
        id: 'toy-chest',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(16.5, Y[2] + 0.4, -7.6),
            yaw: Q,
            size: vec(0.9, 0.8, 0.7),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}
