// Ożywienie terminalu run22 (XII 2026): okładziny i neony pomieszczeń, murale frachtu, zrzut kontenera i inne mechanizmy.
import { COLOR, vec } from './_runKit.mjs';
import { box, segmentedWall } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const still = { walkable: false };
const overhead = { ceiling: true, walkable: false };

/** Okładzina ścian (materiał, wysokość) i listwa neonu pod stropem: [kolor, strony]. */
const STYLE = {
  tech: ['cmd_wall_navy', 3.1, 'blue', 'we'],
  workshop: ['run7_bunker', 3.2, 'amber', 'we'],
  lockers: ['blk_bath_tile', 2.6, 'green', 'ns'],
  control: ['trm_wall_panel', 2.9, 'green', 'ns'],
  storage: ['trm_wall_panel', 4.6, 'amber', 'ns'],
  secret: ['cmd_wall_lit', 4.6, 'violet', 'we'],
  checkpoint: ['cmd_wall_navy', 2.9, 'blue', 'we'],
  office: ['mall_slat', 4.1, 'violet', 'ns'],
};

function lining(
  k,
  room,
  [material, top, tone, sides],
  { ROOMS, OPENINGS, wallHalf },
) {
  const { r, h } = ROOMS[room];
  const [x0, x1, z0, z1] = r;
  const line = {
    n: ['x', z0, 1],
    s: ['x', z1, -1],
    w: ['z', x0, 1],
    e: ['z', x1, -1],
  };
  for (const [side, [axis, at, n]] of Object.entries(line)) {
    const half = wallHalf(room, side);
    const [a, b] = axis === 'x' ? [x0, x1] : [z0, z1];
    const cuts = OPENINGS.filter(
      (o) => o.axis === axis && o.at === at && o.c > a && o.c < b,
    ).map((o) => [o.c - o.w / 2 - 0.02, o.c + o.w / 2 + 0.02, o.y0, o.y1]);
    // Drzwi mapy w obwodzie: brama startowa punktu kontroli.
    if (room === 'checkpoint' && side === 's') cuts.push([-20, -16, 0, 3.6]);
    segmentedWall(
      k,
      axis,
      at + n * (half + 0.006),
      a + 0.2,
      b - 0.2,
      0.001,
      top,
      material,
      cuts,
      0.012,
    );
    if (!sides.includes(side)) continue;
    const c = (a + b) / 2;
    const l = b - a - 1;
    const p = at + n * (half + 0.12);
    const [x, z, w, d] = axis === 'x' ? [c, p, l, 0.06] : [p, c, 0.06, l];
    box(k, x, h - 0.12, z, w, 0.08, d, `neon_${tone}`, overhead);
  }
  // Światło 0,5 m od listwy barwi mur; po jednym na dwóch przeciwległych ścianach.
  const along = sides.includes('n');
  for (const s of [-1, 1]) {
    const x = along ? (x0 + x1) / 2 + s * 3.4 : s < 0 ? x0 + 0.75 : x1 - 0.75;
    const z = along ? (s < 0 ? z0 + 0.75 : z1 - 0.75) : (z0 + z1) / 2 + s * 3;
    k.light(x, h - 0.5, z, COLOR[tone], h > 5 ? 16 : 9, h > 5 ? 10 : 8, {
      floorY: 0,
      groundGlow: false,
    });
  }
}

/** Mural frachtu w stalowej ramie. */
function mural(k, x, y, z, w, yaw, texture = 'run22_mural_freight') {
  const h = texture === 'run22_mural_freight' ? (w * 9) / 16 : w / 2;
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  const n = [Math.sin(yaw), Math.cos(yaw)];
  const bar = (along, dy, lw, lh) =>
    box(
      k,
      x + n[0] * 0.08 + (odd ? 0 : along),
      y + dy,
      z + n[1] * 0.08 + (odd ? along : 0),
      odd ? 0.16 : lw,
      lh,
      odd ? lw : 0.16,
      'brk_dark',
      still,
    );
  for (const s of [-1, 1]) {
    bar(0, s * (h / 2 + 0.08), w + 0.32, 0.16);
    bar(s * (w / 2 + 0.08), 0, 0.16, h);
  }
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface: 'wall',
    position: vec(x + n[0] * 0.03, y, z + n[1] * 0.03),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}

export function life(k, { ROOMS, OPENINGS, wallHalf }) {
  for (const [room, style] of Object.entries(STYLE))
    lining(k, room, style, { ROOMS, OPENINGS, wallHalf });

  // Hala: murale nad oknem operatorów i nad bramą magazynu, neon pod dachem.
  mural(k, -11.8, 6.6, 2.2, 9, Q);
  mural(k, 17, 7.7, 9.8, 7.6, PI, 'trm_we_deliver');
  mural(k, 36, 7.4, -13, 7.6, -Q, 'trm_kurogane_stencil');
  for (const [x, z, w, d, tone] of [
    [-11.7, -7, 0.08, 32, 'violet'],
    [6, 9.68, 34, 0.08, 'amber'],
    [30, -23.85, 11, 0.08, 'violet'],
  ])
    box(k, x, 10.9, z, w, 0.1, d, `neon_${tone}`, overhead);
  k.light(-11.2, 9.9, -2, COLOR.violet, 26, 14, {
    floorY: 0,
    groundGlow: false,
  });
  k.light(30, 10.4, -23.2, COLOR.violet, 24, 14, {
    floorY: 0,
    groundGlow: false,
  });

  const button = (look, x, y, z, yaw) => ({
    kind: 'switch',
    look,
    position: vec(x, y, z),
    yaw,
  });
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'crane-drop',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          button('lever', -11.76, 1.35, 9.2, Q),
          button('button', -12.24, 1.35, 9.2, -Q),
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(0, 6.7, -11),
            to: vec(0, 1.3, -11),
            size: vec(6.06, 2.59, 2.44),
            model: 'port_container_20_navy',
            ropeTopY: 9.9,
            shockM: 5,
          },
        ],
      },
      {
        id: 'hall-lights',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [button('breaker', -11.76, 1.4, -12, Q)],
        effects: [
          { kind: 'lights', area: { x0: -12, x1: 36, z0: -24, z1: 10 } },
        ],
      },
      {
        id: 'pipe-steam',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 18,
        triggers: [button('valve', -23.74, 1.3, -11.6, Q)],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-18, 1.2, -14),
            size: vec(9, 2.4, 3.6),
            durationS: 6,
          },
        ],
      },
      {
        id: 'iskra-case',
        prompt: 'power',
        mode: 'repeat',
        delayS: 0.8,
        cooldownS: 22,
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(30, 1, 21.4),
            yaw: PI,
            size: vec(1.6, 1.2, 1),
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(30, 1, 16.6),
            size: vec(7, 2, 5.4),
            durationS: 5,
          },
        ],
      },
      {
        id: 'secret-crate',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(8, 0.6, 22.4),
            yaw: Q,
            size: vec(1.4, 1.2, 1.4),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}
