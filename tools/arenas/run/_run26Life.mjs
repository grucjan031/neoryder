// Ożywienie centrum dowodzenia run26 (XII 2026): barwa każdego pomieszczenia i mechanizmy obrony budynku.
import { COLOR, vec } from './_runKit.mjs';
import { box, segmentedWall } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const overhead = { ceiling: true, walkable: false };

/** Okładzina ścian (materiał, wysokość) i listwa neonu pod stropem: [kolor, strony]. */
const STYLE = {
  entry: ['mall_slat', 3.0, 'amber', 'w', 'nsw'],
  security: ['cmd_wall_navy', 2.9, 'blue', 'we'],
  briefing: ['cmd_wall_navy', 2.9, 'violet', 'ns'],
  monitoring: ['vlt_emerald', 2.9, 'green', 'ns'],
  planning: ['mall_slat', 2.9, 'amber', 'ns'],
  commander: ['mall_slat', 3.4, 'amber', 'ns', 'nse'],
  operators: ['cmd_wall_navy', 2.9, 'blue', 'ns'],
  guard: ['run7_bunker', 2.8, 'amber', 'we'],
  citymon: ['cmd_wall_navy', 3.0, 'violet', 'we'],
  servers: ['vlt_dark', 3.0, 'violet', 'we'],
  comms: ['vlt_emerald', 3.0, 'green', 'we'],
  archive: ['mall_slat', 3.0, 'amber', 'we'],
};

function lining(
  k,
  room,
  [material, top, tone, neon, sides = 'nswe'],
  { ROOMS, OPENINGS, light },
) {
  const { r, y } = ROOMS[room];
  const [x0, x1, z0, z1] = r;
  const roof = y === 0 ? 4 : -0.6;
  const line = {
    n: ['x', z0, 1, z0 === -22],
    s: ['x', z1, -1, z1 === 22],
    w: ['z', x0, 1, x0 === -30],
    e: ['z', x1, -1, x1 === 30],
  };
  for (const side of sides) {
    const [axis, at, n, onBound] = line[side];
    const half = onBound ? 0 : 0.15;
    const [a, b] = axis === 'x' ? [x0, x1] : [z0, z1];
    const cuts = OPENINGS.filter(
      (o) =>
        o.axis === axis &&
        o.at === at &&
        o.c > a &&
        o.c < b &&
        Math.abs(o.y0 - y) < 1,
    ).map((o) => [o.c - o.w / 2 - 0.02, o.c + o.w / 2 + 0.02, o.y0, o.y1]);
    // Drzwi mapy w obwodzie.
    if (room === 'entry' && side === 's') cuts.push([-1.55, 1.55, 0, 3.45]);
    if (room === 'planning' && side === 'n')
      cuts.push([-21.55, -18.45, 0, 3.45]);
    segmentedWall(
      k,
      axis,
      at + n * (half + 0.004),
      a + 0.2,
      b - 0.2,
      y + 0.001,
      y + top,
      material,
      cuts,
      0.008,
    );
  }
  for (const side of neon) {
    const [axis, at, n, onBound] = line[side];
    const half = onBound ? 0 : 0.15;
    const [a, b] = axis === 'x' ? [x0, x1] : [z0, z1];
    const p = at + n * (half + 0.12);
    const c = (a + b) / 2;
    const l = b - a - 1;
    const [x, z, w, d] = axis === 'x' ? [c, p, l, 0.06] : [p, c, 0.06, l];
    box(k, x, roof - 0.12, z, w, 0.08, d, `neon_${tone}`, overhead);
    // Światło 0,5 m od listwy barwi mur; na przeciwległych ścianach rozsunięte.
    const s = side === 'n' || side === 'w' ? -1 : 1;
    const q = at + n * (half + 0.6);
    const along = c + s * Math.min(4, l / 4);
    light(
      k,
      axis === 'x' ? along : q,
      roof - 0.5,
      axis === 'x' ? q : along,
      COLOR[tone],
      9,
      8,
      y,
    );
  }
}

/** Środki dużych sal: wyspa wyposażenia zgodna z funkcją zamiast pustej posadzki. Wokół zostaje co najmniej 1,2 m. */
function islands(k, put, YB) {
  for (const [model, x, y, z, yaw = 0] of [
    // Hol: recepcja, przed nią bramki kontroli.
    ['off_reception_desk', 0, 0, 16.4, 0],
    // Monitoring i planowanie: stanowiska oraz makieta miasta.
    ['lab_security_desk', -15.2, 0, 2.6, Q],
    ['brk_war_table', -25.4, 0, -12, 0],
    ['off_desk_pod', -19, 0, -18.4, 0],
    ['off_lounge_sofa', -12.4, 0, 15.6, Q],
    // Operatorzy i gabinet.
    ['off_desk_pod', 20, 0, 4.4, 0],
    ['off_desk_pod', 14, 0, 1.6, Q],
    ['res_holo_globe_stand', 21, 0, 14, 0],
    // Zbrojownia: ring, ściana treningowa, amunicja.
    ['brk_ring', 25, 0, -17, Q],
    ['lab_prototype_weapon_rack', 17, 0, -9.4, 0],
    ['lab_prototype_weapon_rack', 17, 0, -10.6, PI],
    ['brk_ammo_3', 18.4, 0, -18.4, 0],
    ['brk_ammo_3', 19.5, 0, -18.4, 0],
    // Dół: łączność, monitoring miasta, serwery, archiwum.
    ['lab_x51_coil', 18, YB, -16, 0],
    ['fus_quantum_server_rack', 25.4, YB, -15.95, 0],
    ['fus_quantum_server_rack', 25.4, YB, -17.05, PI],
    ['lab_briefing_holotable', -14.6, YB, -13.6, Q],
    ['brk_war_table', -25.4, YB, -15.9, 0],
    ['vlt_card_catalog', 13.4, YB, 1, 0],
    ['vlt_card_catalog', 13.4, YB, -0.1, PI],
    ['vlt_reading_desk', 13.4, YB, -4.5, Q],
    ['lab_mainframe_console', -17, YB, -0.6, Q],
    ['lab_mainframe_console', -20, YB, -0.6, -Q],
  ])
    put(k, model, x, y, z, yaw);
}

export function life(k, { ROOMS, OPENINGS, light, YB, put }) {
  islands(k, put, YB);
  for (const [room, style] of Object.entries(STYLE))
    lining(k, room, style, { ROOMS, OPENINGS, light });

  // Serwerownia: butle systemu gaszenia przy ścianie wschodniej.
  k.deco('brk_gas_rack', -10.5, YB, 1.4, -Q);
  box(k, -10.5, YB + 0.83, 1.4, 0.66, 1.66, 1.3, 'metal', {
    visible: false,
    walkable: false,
  });

  // Archiwum: kurtyna laserowa w przejściu z łączności.
  const lasers = [0.45, 1.15, 1.85].map((h, i) => ({
    id: `archive-laser-${i}`,
    kind: 'laser_gate',
    from: vec(19.36, YB + h, -8),
    to: vec(21.64, YB + h, -8),
    cycle: { onS: 2.6, offS: 2.4 },
  }));
  k.hazards.push(...lasers);

  const sw = (look, x, y, z, yaw, size) => ({
    kind: 'switch',
    look,
    position: vec(x, y, z),
    yaw,
    ...(size ? { size: vec(...size) } : {}),
  });
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'command-lights',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [sw('breaker', -9.84, 1.4, 0.45, Q)],
        effects: [
          {
            kind: 'lights',
            area: { x0: -10, x1: 10, z0: -22, z1: 4 },
            stun: true,
          },
        ],
      },
      {
        id: 'holo-surge',
        prompt: 'power',
        mode: 'repeat',
        delayS: 0.8,
        cooldownS: 22,
        triggers: [sw('none', 0, YB + 1, -17.75, 0, [3.4, 1.4, 2.2])],
        effects: [
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, YB + 1.3, -17.75),
            size: vec(8.4, 2.4, 7),
            durationS: 5,
          },
        ],
      },
      {
        id: 'server-halon',
        prompt: 'halon',
        mode: 'repeat',
        delayS: 0.6,
        cooldownS: 26,
        triggers: [
          sw('lever', -10.24, YB + 1.35, -1.6, -Q),
          sw('button', -9.76, YB + 1.35, -1.6, Q),
        ],
        effects: [
          {
            kind: 'zone',
            element: 'frost',
            position: vec(-20, YB + 1.2, -2),
            size: vec(17, 2.4, 6),
            durationS: 6,
          },
        ],
      },
      {
        id: 'archive-lasers',
        prompt: 'lasersOff',
        mode: 'once',
        triggers: [sw('button', 22.6, YB + 1.35, -8.24, PI)],
        effects: [
          { kind: 'hazards', ids: lasers.map((l) => l.id), action: 'off' },
        ],
      },
      {
        id: 'archive-files',
        prompt: 'search',
        mode: 'once',
        triggers: [sw('none', 26.4, YB + 0.9, -2.6, -Q, [1.4, 1, 2])],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'iskraFile' },
        ],
      },
    ],
  });
}
