// Rondo Zenit: pokoje obsługi za peronami, posadzki prowadzące, mozaiki i mechanizmy stacji.
import { COLOR, vec } from './_runKit.mjs';
import { box } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const still = { walkable: false };
const overhead = { ceiling: true, walkable: false };
const P = -5;
const TOP = P + 3.4; // strop pokoi obsługi
const IN = 14.4; // wewnętrzne lico ściany od strony peronu
const OUT = 20.4;

const wallArt = (k, texture, x, y, z, w, h, yaw) =>
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface: 'wall',
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity: 1,
  });
const floorArt = (k, texture, x, y, z, w, h, yaw, opacity = 1) =>
  k.decals.push({
    texture,
    surface: 'floor',
    position: vec(x, y + 0.012, z),
    yaw,
    size: { w, h },
    opacity,
  });

/** Lamperia z listwą i jaśniejsze oprawy: pokoje mają własny kolor zamiast szarego betonu. */
function finish(k, s, tone, line) {
  const band = (x, z, w, d) => {
    box(k, x, P + 0.6, z, w, 1.2, d, tone, still);
    box(k, x, P + 1.23, z, w + 0.01, 0.06, d + 0.02, line, still);
  };
  band(0, s * (OUT - 0.02), 15.9, 0.04);
  for (const e of [-1, 1]) {
    band(e * 7.98, s * 17.4, 0.04, 5.9);
    band(e * 6.98, s * (IN + 0.02), 1.9, 0.04);
  }
  band(0, s * (IN + 0.02), 7.9, 0.04);
  for (const x of [-6, -2, 2, 6])
    box(k, x, TOP - 0.05, s * 16.2, 2.4, 0.08, 0.26, 'light_panel', overhead);
}

function control(k, placer) {
  finish(k, 1, 'mtr_navy', 'mtr_yellow');
  k.deco('res_cctv_monitor_wall', 0, P + 0.7, 20.24, PI);
  k.deco('mtr_control_desk', 0, P, 18.4, PI);
  box(k, 0, P + 0.55, 18.4, 3, 1.1, 1, 'metal', {
    visible: false,
    walkable: false,
  });
  for (const x of [-0.8, 0.8]) placer.prop('off_office_chair', x, 17.3, P, 0);
  placer.prop('lab_locker_bank', -7.6, 17.6, P, 1);
  placer.prop('off_kitchenette_counter', -4.7, 19.9, P, 2);
  // Kącik zmiany: kanapa pod grafikiem dyżurów.
  placer.prop('off_lounge_sofa', 0, 15.05, P, 0);
  k.deco('off_whiteboard_wall', 0, P + 1.35, IN - 0.005, 0, 0.9);
  // Biuro rzeczy znalezionych.
  for (const x of [3.75, 6.35])
    placer.prop('bw_stn_lost_found_shelf', x, 20.05, P, 2);
  placer.prop('bw_stn_suitcase_pile', 7.25, 18.6, P, 1);
  placer.prop('bw_stn_luggage_cart', 7.5, 16.6, P, -1);
  box(k, 5.05, P + 2.72, 20.34, 3.3, 0.88, 0.08, 'mtr_black', still);
  wallArt(k, 'mtr_sign_lost', 5.05, P + 2.72, 20.295, 3.2, 0.8, PI);
  wallArt(k, 'mtr_map', -7.985, P + 2.35, 15.6, 1.8, 0.9, Q);
}

function power(k, placer) {
  finish(k, -1, 'mtr_yellow', 'mtr_black');
  // Rząd szaf 750 V, środkowa otwarta.
  for (const x of [-3.75, -2.25, 0.75, 2.25, 3.75])
    placer.prop('met_switchgear', x, -19.95, P, 0);
  placer.prop('met_switchgear_open', -0.75, -19.95, P, 0);
  for (const e of [-1, 1])
    placer.prop('fus_pulse_transformer', e * 6.6, -18.8, P, 0);
  // Mostek kablowy nad szafami i zejścia do transformatorów.
  box(k, 0, P + 2.78, -19.9, 15.8, 0.08, 0.6, 'mtr_steel', overhead);
  for (const z of [-19.72, -19.9, -20.08])
    box(
      k,
      0,
      P + 2.87,
      z,
      15.8,
      0.1,
      0.1,
      z === -19.9 ? 'mtr_yellow' : 'mtr_black',
      overhead,
    );
  for (const e of [-1, 1])
    for (const x of [6.3, 6.6, 6.9])
      box(k, e * x, P + 2.48, -19.72, 0.09, 0.62, 0.09, 'mtr_black', still);
  for (const e of [-1, 1])
    k.deco('met_cable_bundle_wall', e * 2.1, P + 1.5, -IN - 0.09, PI, 0.75);
  // Żółty pas strefy zagrożenia przed szafami.
  box(k, 0, P + 0.004, -19.1, 9.4, 0.012, 0.12, 'mtr_yellow', still);
}

function floors(k) {
  floorArt(k, 'mtr_floor_rose', 0, 0, 16.9, 4, 4, PI);
  floorArt(k, 'mtr_floor_rose', 0, 0, -20.6, 5, 5, 0);
  // Pasy prowadzą od wejścia na antresolę i do biegów właściwego peronu.
  for (const [s, tone] of [
    [1, 'amber'],
    [-1, 'blue'],
  ])
    for (const e of [-1, 1])
      floorArt(
        k,
        `mtr_guide_${tone}`,
        e * 4.9,
        0,
        s * 11.9,
        0.7,
        4.2,
        -e * Q,
        0.9,
      );
}

function mechanisms() {
  const rail = (position, size) => ({
    kind: 'zone',
    element: 'electric',
    position,
    size,
    durationS: 4,
  });
  return [
    {
      id: 'third-rail',
      prompt: 'thirdRail',
      mode: 'repeat',
      cooldownS: 22,
      triggers: [
        {
          kind: 'switch',
          look: 'breaker',
          position: vec(2.4, P + 1.4, IN + 0.04),
          yaw: 0,
        },
        {
          kind: 'switch',
          look: 'breaker',
          position: vec(0, P + 1.4, -IN - 0.04),
          yaw: PI,
        },
      ],
      // Tory i pas za żółtą linią na obu peronach.
      effects: [
        rail(vec(0, -4.8, 0), vec(44, 2.6, 9.4)),
        rail(vec(0, P + 1, 5.8), vec(44, 2, 1.8)),
        rail(vec(0, P + 1, -5.8), vec(44, 2, 1.8)),
      ],
    },
    {
      id: 'station-lights',
      prompt: 'lightsOff',
      promptOn: 'lightsOn',
      mode: 'toggle',
      triggers: [
        {
          kind: 'switch',
          look: 'lever',
          position: vec(-2.4, P + 1.4, IN + 0.04),
          yaw: 0,
        },
      ],
      effects: [
        {
          kind: 'lights',
          area: { x0: -32, x1: 32, z0: -14, z1: 14 },
          y0: P - 1.2,
          y1: 6,
          stun: true,
        },
      ],
    },
    {
      id: 'vending',
      prompt: 'vending',
      mode: 'once',
      triggers: [
        {
          kind: 'switch',
          look: 'none',
          position: vec(12.08, 1.1, -25.2),
          yaw: -Q,
          size: vec(2, 1.7, 0.4),
        },
      ],
      effects: [
        { kind: 'supply', heal: true, energy: true },
        { kind: 'message', text: 'supply' },
      ],
    },
  ];
}

export function life(k, placer) {
  control(k, placer);
  power(k, placer);
  floors(k);
  for (const s of [1, -1])
    for (const x of [-5, 5])
      k.light(
        x,
        TOP - 1.35,
        s * 17.2,
        s > 0 ? COLOR.warm : COLOR.amber,
        11,
        8,
        { floorY: P },
      );
  k.arena.roomMeta({ mechanisms: mechanisms() });
}
