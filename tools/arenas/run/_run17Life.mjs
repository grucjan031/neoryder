// Ożywienie krypty run17 (XII 2026): boazerie, neon krawędzi, reliefy, skrytka archiwistki i elementy interaktywne.
import { COLOR, R, vec } from './_runKit.mjs';
import { box, deck, segmentedWall } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const still = { walkable: false };
const overhead = { ceiling: true, walkable: false };
const RELIEF = 'run17_relief_keepers';

/** Szmaragdowa tapeta do wysokości 3,1 m z mosiężną listwą i ciemnym cokołem. */
function panel(k, axis, face, n, a, b, top = 3.1) {
  const bar = (y, h, t, material) =>
    axis === 'x'
      ? box(k, (a + b) / 2, y, face + (n * t) / 2, b - a, h, t, material, still)
      : box(
          k,
          face + (n * t) / 2,
          y,
          (a + b) / 2,
          t,
          h,
          b - a,
          material,
          still,
        );
  bar(top / 2, top, 0.05, 'vlt_emerald');
  bar(top + 0.05, 0.1, 0.1, 'vlt_brass');
  bar(0.14, 0.28, 0.09, 'vlt_dark');
}

/** Tajna skrytka za regałem gabinetu: 5 × 2,6 m. */
function nook(k, { put, framed, LOW }) {
  const wood = 'mall_slat';
  deck(k, R(22.4, 27.4, 17, 20), 0, 'wood', 0.4);
  segmentedWall(k, 'z', 22.2, 17.4, 20.4, 0, LOW + 0.4, wood);
  segmentedWall(k, 'z', 27.6, 17.4, 20.4, 0, LOW + 0.4, wood);
  segmentedWall(k, 'x', 20.2, 22.4, 27.4, 0, LOW + 0.4, wood);
  k.solid(R(22.4, 27.4, 17.4, 20), LOW, LOW + 0.4, 'vlt_wall_stone', overhead);
  put(k, 'vlt_deposit', 24.8, 0, 19.72, PI, 3, 2.4, 0.54);
  put(k, 'lux_suitcase', 26.7, 0, 18.4, -Q, 1.2, 0.5, 0.9);
  framed(k, RELIEF, 22.4, 2.1, 18.7, 2.1, 1.18, Q);
  box(k, 24.9, LOW - 0.06, 18.7, 3.6, 0.06, 0.08, 'neon_violet', overhead);
  k.light(24.9, 3.7, 18.7, COLOR.violet, 12, 6, { floorY: 0 });
}

export function life(k, { put, framed, L, HIGH, LOW }) {
  // Hole i krypta: sarkofagi, katalogi i postumenty zamiast pustej posadzki; dookoła zostaje co najmniej 1,2 m.
  for (const [model, x, y, z, yaw, w, h, d] of [
    ['vlt_sarcophagus', -2.4, 0, -28.6, Math.PI / 2, 2.8, 1.2, 1.3],
    ['vlt_sarcophagus', 2.4, 0, -28.6, Math.PI / 2, 2.8, 1.2, 1.3],
    ['vlt_pedestal_tape', -1.6, 0, 27.4, 0, 0.9, 1.7, 0.9],
    ['vlt_pedestal_floppy', 1.6, 0, 27.4, 0, 0.9, 1.7, 0.9],
    ['vlt_card_catalog', -11, L, 6.8, Math.PI / 2, 2.1, 1.4, 0.8],
    ['vlt_reading_desk', -11, L, 13, 0, 2.6, 1.3, 1.1],
    ['vlt_reading_desk', 10.5, L, 12.5, 0, 2.6, 1.3, 1.1],
    ['vlt_sarcophagus', 16.5, L, -20, 0, 2.8, 1.2, 1.3],
    ['vlt_sarcophagus', -16, L, -20, 0, 2.8, 1.2, 1.3],
  ])
    put(k, model, x, y, z, yaw, w, h, d);
  // Boazerie archiwum i galerii krypty.
  for (const s of [-1, 1]) {
    for (const [a, b] of [
      [3.4, 10.4],
      [13.6, 19],
    ])
      panel(k, 'z', s * 20, -s, a, b);
    const span = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
    panel(k, 'x', 20, -1, ...span(2.5, 19.6));
    panel(k, 'x', 2.4, 1, ...span(3.5, 15.5));
    panel(k, 'x', 2, -1, ...span(3.5, 15.5));
    panel(k, 'x', -24, 1, ...span(2.5, 19.95));
    // Neon pod krawędzią galerii obrysowuje dziedziniec krypty.
    box(k, s * 15.95, -0.46, -10.7, 0.06, 0.08, 18, 'neon_violet', overhead);
    k.light(s * 13.6, -1.6, -15.6, COLOR.violet, 15, 9, {
      floorY: L,
      groundGlow: false,
    });
    // Zaplecze schodów: reliefy strażników i regał zamiast gołego muru.
    framed(k, RELIEF, s * 7, L + 2.8, -24, 5, 2.8, 0);
    k.light(s * 7, L + 3.2, -22.2, COLOR.amber, 13, 7, { floorY: L });
    put(k, 'vlt_rack_b', s * 17.4, L, -23.4, 0, 4.07, 3.6, 1.04);
    put(k, 'vlt_deposit', s * 12.6, L, -23.7, 0, 3, 2.4, 0.54);
    framed(k, RELIEF, s * 17.4, 2.6, -24, 3, 1.69, 0);
    // Pod galerią południową: ściany nośników po obu stronach przejść.
    if (s < 0) put(k, 'vlt_archive_wall', -6.6, L, 1.98, PI, 4, 5.4, 1.2);
    else put(k, 'vlt_card_catalog', 5.8, L, 1.62, PI, 2.08, 1.35, 0.6);
  }
  box(k, 0, -0.46, -1.55, 23.6, 0.08, 0.06, 'neon_violet', overhead);
  // Listwy pod stropem: zieleń czytelni, fiolet śluzy, zieleń przedsionka wyjścia.
  for (const s of [-1, 1]) {
    box(k, s * 19.9, HIGH - 0.55, 11.4, 0.06, 0.08, 16, 'neon_green', overhead);
    box(k, s * 5.9, LOW - 0.12, 25.4, 0.06, 0.08, 9, 'neon_violet', overhead);
    box(k, s * 5.9, LOW - 0.12, -29, 0.06, 0.08, 9, 'neon_green', overhead);
    k.light(s * 19.45, 6.2, 11.4, COLOR.green, 14, 9, {
      floorY: 0,
      groundGlow: false,
    });
    k.light(s * 5.5, 3.75, 25.4, COLOR.violet, 9, 7, {
      floorY: 0,
      groundGlow: false,
    });
    k.light(s * 5.5, 3.75, -29, COLOR.green, 8, 7, {
      floorY: 0,
      groundGlow: false,
    });
  }
  nook(k, { put, framed, LOW });

  // Klatka laserowa wokół gabloty w Depozycie 0.
  const cage = { x0: 8.3, x1: 12.7, z0: 7.7, z1: 10.7 };
  const post = (x, z) => {
    box(k, x, L + 0.75, z, 0.2, 1.5, 0.2, 'vlt_dark', still);
    box(k, x, L + 1.53, z, 0.26, 0.08, 0.26, 'vlt_brass', still);
  };
  for (const x of [cage.x0, cage.x1])
    for (const z of [cage.z0, cage.z1]) post(x, z);
  const y = L + 0.95;
  const lasers = [
    [cage.x0, cage.z0, cage.x1, cage.z0],
    [cage.x0, cage.z1, cage.x1, cage.z1],
    [cage.x0, cage.z0, cage.x0, cage.z1],
    [cage.x1, cage.z0, cage.x1, cage.z1],
  ].map(([x0, z0, x1, z1], i) => ({
    id: `vault-laser-${i}`,
    kind: 'laser_gate',
    from: vec(x0, y, z0),
    to: vec(x1, y, z1),
    cycle: { onS: 5, offS: 1.2 },
  }));
  k.hazards.push(...lasers);

  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'core-surge',
        prompt: 'power',
        mode: 'repeat',
        delayS: 1,
        cooldownS: 20,
        triggers: [
          {
            kind: 'switch',
            look: 'lever',
            position: vec(12.9, 1.35, 1.94),
            yaw: PI,
          },
          {
            kind: 'switch',
            look: 'lever',
            position: vec(0, L + 1.15, -17.1),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, L + 1, -9.5),
            size: vec(9, 2, 9),
            durationS: 6,
          },
        ],
      },
      {
        id: 'cold-room',
        prompt: 'steam',
        mode: 'repeat',
        cooldownS: 22,
        triggers: [
          {
            kind: 'switch',
            look: 'valve',
            position: vec(-7.4, L + 1.35, 2.4),
            yaw: 0,
          },
        ],
        effects: [
          {
            kind: 'zone',
            element: 'frost',
            position: vec(-10.5, L + 1.2, 10.4),
            size: vec(16, 2.4, 9),
            durationS: 7,
          },
        ],
      },
      {
        id: 'vault-lasers',
        prompt: 'lasersOff',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(0.2, L + 1.35, 6.4),
            yaw: Q,
          },
        ],
        effects: [
          { kind: 'hazards', ids: lasers.map((l) => l.id), action: 'off' },
        ],
      },
      {
        id: 'zero-exhibit',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(10.5, L + 1, 9.2),
            yaw: 0,
            size: vec(1, 1.6, 1),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
      {
        id: 'archivist-globe',
        prompt: 'use',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(29, 1, 7.9),
            yaw: -Q,
            size: vec(1.4, 1.6, 1.4),
          },
        ],
        effects: [
          {
            kind: 'mover',
            motion: 'slide',
            from: vec(24.8, 1.8, 16.44),
            to: vec(27.88, 1.8, 16.44),
            size: vec(4.07, 3.6, 1.04),
            model: 'vlt_rack_a',
          },
        ],
      },
      {
        id: 'archivist-stash',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(26.7, 0.4, 18.4),
            yaw: -Q,
            size: vec(1.2, 0.8, 1),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
      {
        id: 'archive-lights',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(-19.95, 1.4, 5.4),
            yaw: Q,
          },
        ],
        effects: [
          {
            kind: 'lights',
            area: { x0: -20, x1: 20, z0: 2.4, z1: 20 },
            y0: 0,
            y1: 7,
          },
        ],
      },
    ],
  });
}
