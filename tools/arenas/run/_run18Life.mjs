// Ożywienie koszar run18 (XII 2026): kolor stref, murale, neony, zakamarki i elementy interaktywne.
import { COLOR, vec } from './_runKit.mjs';
import { box } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const LOW = 4.2;
const HALL = 8.4;
const overhead = { ceiling: true, walkable: false };

/** Barwa listwy pod stropem i światła przy ścianie: każda strefa koszar ma własny kolor. */
const COVES = [
  ['guard', 'amber', 'we'],
  ['dormA', 'violet', 'ns'],
  ['dormB', 'violet', 'ns'],
  ['showers', 'blue', 'we'],
  ['infirmary', 'green', 'ns'],
  ['laundry', 'blue', 'ns'],
  ['gym', 'amber', 'ns'],
  ['mess', 'green', 'ns'],
  ['kitchen', 'amber', 'ns'],
  ['range', 'green', 'ns'],
  ['armory', 'amber', 'we'],
  ['vestibule', 'green', 'we'],
  ['briefing', 'blue', 'ns'],
];

function cove(k, r, color, sides) {
  const [x0, x1, z0, z1] = r;
  const material = `neon_${color}`;
  const y = LOW - 0.09;
  const bar = (x, z, w, d) => {
    box(k, x, y, z, w, 0.07, d, material, overhead);
  };
  if (sides.includes('n')) bar((x0 + x1) / 2, z0 + 0.1, x1 - x0 - 0.8, 0.06);
  if (sides.includes('s')) bar((x0 + x1) / 2, z1 - 0.1, x1 - x0 - 0.8, 0.06);
  if (sides.includes('w')) bar(x0 + 0.1, (z0 + z1) / 2, 0.06, z1 - z0 - 0.8);
  if (sides.includes('e')) bar(x1 - 0.1, (z0 + z1) / 2, 0.06, z1 - z0 - 0.8);
  // Światło tuż pod listwą na dłuższej ścianie barwi mur i strop.
  const along = sides.includes('n');
  const at = along
    ? [
        [x0 + (x1 - x0) * 0.3, z0 + 1.1],
        [x0 + (x1 - x0) * 0.7, z1 - 1.1],
      ]
    : [
        [x0 + 1.1, z0 + (z1 - z0) * 0.3],
        [x1 - 1.1, z0 + (z1 - z0) * 0.7],
      ];
  for (const [x, z] of at)
    k.light(x, 3.3, z, COLOR[color], 11, 8.5, { floorY: 0, groundGlow: false });
}

/** Wielki mural w stalowej ramie z listwą światła. */
function mural(k, x, y, z, w, yaw) {
  const h = (w * 9) / 16;
  const turned = Math.abs(Math.sin(yaw)) > 0.5;
  const n = [Math.sin(yaw), Math.cos(yaw)];
  const part = (dv, dy, lw, lh, t, material) =>
    box(
      k,
      x + n[0] * t + (turned ? 0 : dv),
      y + dy,
      z + n[1] * t + (turned ? dv : 0),
      turned ? 0.12 : lw,
      lh,
      turned ? lw : 0.12,
      material,
      { walkable: false },
    );
  for (const s of [-1, 1]) {
    part(0, s * (h / 2 + 0.06), w + 0.24, 0.12, 0.06, 'brk_dark');
    part(s * (w / 2 + 0.06), 0, 0.12, h, 0.06, 'brk_dark');
  }
  part(0, h / 2 + 0.16, w * 0.9, 0.05, 0.08, 'light_panel');
  k.decals.push({
    texture: 'run18_mural_garrison',
    textureFolder: 'posters',
    surface: 'wall',
    position: vec(x + n[0] * 0.03, y, z + n[1] * 0.03),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}

export function life(k, { ROOMS, against, onWall }) {
  for (const [room, color, sides] of COVES)
    cove(k, ROOMS[room].r, color, sides);

  // Hala: mural nad wejściem, dwa neony garnizonu nad pomostem.
  mural(k, 0, 6.35, 11.8, 6.4, PI);
  for (const s of [-1, 1]) {
    k.deco('brk_neon_crest', s * 5.4, 5.35, -11.78, 0);
    k.light(s * 5.4, 6.6, -10.6, COLOR.green, 12, 9, {
      floorY: 3.6,
      groundGlow: false,
    });
  }
  k.light(0, 6.6, 9.6, COLOR.amber, 14, 9, { floorY: 0, groundGlow: false });
  // Szyny suwnicy z zespołem napędowym nad emblematem.
  for (const s of [-1, 1])
    box(
      k,
      0,
      HALL - 0.12,
      6.4 + s * 0.35,
      12,
      0.24,
      0.16,
      'brk_yellow',
      overhead,
    );
  box(k, 0, HALL - 0.32, 6.4, 0.9, 0.24, 1.1, 'brk_dark', overhead);

  // Sale: murale i dosunięte zakamarki.
  mural(k, -36, 2.55, 6, 3.6, Q);
  mural(k, 36, 2.55, 8.4, 3.6, -Q);
  mural(k, -23.6, 3, 16.2, 3, 0);
  against(k, 'brk_ammo_3', 'mess', 'e', 11);
  against(k, 'brk_lockers', 'mess', 'e', 2.4);
  against(k, 'brk_ammo_3', 'office', 'n', 35);
  against(k, 'brk_footlocker', 'laundry', 'w', 28.6, 27.4);
  against(k, 'brk_ammo_2', 'dormA', 'w', 10.9);
  against(k, 'brk_ammo_3', 'gym', 'e', -10.6);

  const wall = (room, side, along, y = 1.35) => {
    const [x, z, yaw] = onWall(room, side, along, 0.08);
    return { position: vec(x, y, z), yaw };
  };
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'engine-hoist',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [
          { kind: 'switch', look: 'lever', ...wall('hall', 's', 3.5) },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(3.5, 4.95, -11.8),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: vec(0, 5.25, 6.4),
            to: vec(0, 0.7, 6.4),
            size: vec(3, 1.4, 1.75),
            model: 'brk_engine',
            ropeTopY: HALL - 0.4,
            shockM: 4,
          },
        ],
      },
      {
        id: 'garrison-power',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            ...wall('southCorridor', 'n', 5.2),
          },
        ],
        effects: [
          { kind: 'lights', area: { x0: -14, x1: 14, z0: -12, z1: 12 } },
        ],
      },
      {
        id: 'shower-steam',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 18,
        triggers: [
          { kind: 'switch', look: 'valve', ...wall('showers', 'w', 22) },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'steam',
            position: vec(-10.6, 1.2, 26),
            size: vec(8.6, 2.4, 6.4),
            durationS: 6,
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
            position: vec(22.45, 0.85, -11.35),
            size: vec(1.3, 1.7, 0.63),
            model: 'brk_gas_rack',
            yaw: 0,
          },
        ],
        effects: [
          { kind: 'blast', position: vec(22.45, 0.9, -10.6), radiusM: 4.5 },
          {
            kind: 'zone',
            element: 'fire',
            position: vec(22.6, 0.6, -9.8),
            size: vec(4.6, 1.2, 3.6),
            durationS: 7,
          },
        ],
      },
      {
        id: 'armory-stash',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(-11.6, 0.8, -24.4),
            yaw: 0,
            size: vec(1.2, 1.5, 0.7),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}
