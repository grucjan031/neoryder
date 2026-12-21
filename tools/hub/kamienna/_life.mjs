// Mieszkańcy, rekwizyty, strefy planu, kot i szczury.
import { SEAT, Y, box, furn, pt } from './_kit.mjs';
import { NPC_LOOK } from './_looks.mjs';
import { FIRE } from './_hall.mjs';
import {
  BAR,
  DECK,
  FORGE,
  GALLERY_S,
  LOCK,
  MEMORIAL,
  PUMPS,
  SERVER,
} from './_shell.mjs';

const UP = Y.gallery;
export const ROUTES = {
  kuba: [pt(-8, -7), pt(-26.4, -7), pt(-26.4, 8.6), pt(-9, 8.6)],
  pawel: [pt(22, -9.2, UP), pt(6, -9.2, UP), pt(6, 11, UP), pt(9.6, 11, UP)],
  kids: [pt(8, 8), pt(21, 8), pt(21, 9), pt(8, 9)],
};

export function buildLife(L) {
  seats(L);
  npcs(L);
  props(L);
  zones(L);
  L.fauna = {
    cat: {
      route: [
        { x: -20, z: 9.8 },
        { x: -14.6, z: 9.8 },
        { x: -14.6, z: 7.6 },
        { x: -20, z: 7.6 },
      ],
      restS: [4, 12],
      speedMS: 0.75,
    },
    rats: {
      lanes: [
        { from: { x: 23.4, y: 0, z: -12.7 }, to: { x: 17.6, y: 0, z: -12.7 } },
        { from: { x: 27, y: 0, z: 12.6 }, to: { x: 27, y: 0, z: 7.4 } },
        { from: { x: -27, y: 0, z: 12.6 }, to: { x: -18, y: 0, z: 12.6 } },
      ],
      intervalS: [8, 18],
    },
  };
}

const CRATES = [
  [-6.4, -17.6],
  [-16.6, 11.4],
  [-2.4, 11.4],
];
function seats(L) {
  for (const [x, z] of CRATES)
    furn(L, 'met_crate_seat', x, 0, z, 0, { h: 0.48 });
  furn(L, 'met_bar_stool', 7.2, 0, 20.2, 0, { h: 0.48 });
  furn(L, 'met_bar_stool', 10.2, 0, 14.8, 0, { h: 0.48 });
  furn(L, 'met_field_cot', -26.4, 0, 11.8, 0, { h: 0.48, scale: 0.9 });
}

function npcs(L) {
  const add = (id, position, rotationDeg, animation, extra = {}) =>
    L.npcs.push({
      id,
      position,
      rotationDeg,
      animation,
      ...NPC_LOOK[id],
      ...extra,
    });
  const sit = (id, x, z, rot, talking) =>
    add(
      id,
      pt(x, z, NPC_LOOK[id] ? 0 : undefined),
      rot,
      talking ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop',
      { seat: SEAT },
    );
  const walk = (id, points, clip, mode, extra = {}) =>
    add(id, { ...points[0] }, 180, clip, {
      route: {
        points,
        mode,
        pauseS: 0,
        moveAnimation: clip,
        pauseAnimation: 'Idle_Loop',
        ...extra.route,
      },
      ...(extra.scale && { scale: extra.scale }),
    });
  add('mira', pt(-45.8, -4.4), 120, 'Idle_Loop', { accent: 'green' });
  add('wolan', pt(-40.5, 2.6), 60, 'Idle_Loop', { accent: 'violet' });
  add('szron', pt(-21.5, -10.4), 270, 'Idle_Loop', { accent: 'amber' });
  sit('bajt', 7.2, 20.2, 0);
  L.npcs.at(-1).accent = 'blue';
  sit('tomasz', -6.4, -17.6, 270);
  L.npcs.at(-1).accent = 'white';
  add('hela', pt(-5.5, -21.3, 0), 0, 'Idle_Loop');
  sit('jarek', -0.2, -17.4, 90, true);
  sit('ewa', -0.2, -20, 90);
  add('bogna', pt(10.8, -10.4, UP), 250, 'Idle_Talking_Loop');
  sit('feliks', -16.6, 11.4, 180);
  sit('lena', 10.2, 14.8, 90, true);
  add('zofia', pt(19.5, -11, 0), 180, 'Fixing_Kneeling');
  sit('teo', -2.4, 11.4, 180);
  add('iga', pt(21.6, 18.6, 0), 0, 'Crouch_Idle_Loop');
  add('marek', pt(-9.6, 11, 0), 200, 'Idle_Talking_Loop');
  add('grzes', pt(-27.4, 3.4, 0), 90, 'Idle_Torch_Loop');
  add('rudy', pt(2.4, -19, 0), 270, 'Idle_Loop');
  add('nina', pt(-10.8, -21.2, 0), 60, 'Dance_Loop');
  add('witek', pt(24.4, -12.1, 0), 90, 'Punch_Jab');
  walk('kuba', ROUTES.kuba, 'Walk_Loop', 'pingpong');
  walk('pawel', ROUTES.pawel, 'Walk_Loop', 'pingpong', {
    route: { pauseS: 1.5 },
  });
  const k = ROUTES.kids;
  walk('ola', k, 'Jog_Fwd_Loop', 'loop', {
    scale: 0.68,
    route: { speedMS: 2.2 },
  });
  walk('stas', [...k.slice(2), ...k.slice(0, 2)], 'Jog_Fwd_Loop', 'loop', {
    scale: 0.6,
    route: { speedMS: 2.2 },
  });
  sit('kaja', FIRE.x - 1.8, FIRE.z, 90, true);
  sit('bruno', FIRE.x + 1.8, FIRE.z, 270);
  add('irena', pt(FIRE.x + 1.35, FIRE.z - 0.95, 0), 330, 'Idle_Talking_Loop');
  add('olek', pt(-24, 10.2, 0), 90, 'Idle_Loop');
  add('lucja', pt(8.8, -10.8, UP), 70, 'Idle_Loop');
  add('tadek', pt(-4.6, 10.6, 0), 200, 'Idle_Loop');
  add('wiesia', pt(21.4, -11.2, UP), 90, 'Idle_Loop');
}

function props(L) {
  const add = (id, kind, label, x, y, z, sx, sy, sz, sit) =>
    L.props.push({
      id,
      kind,
      label,
      focus: { position: { x, y, z }, size: { x: sx, y: sy, z: sz } },
      ...(sit && {
        sit: { position: { x: sit[0], y: 1.15, z: sit[1] }, yawDeg: sit[2] },
      }),
    });
  add(
    'jukebox',
    'jukebox',
    'Przełącz utwór',
    -12.5,
    0.9,
    -21.7,
    0.7,
    1.8,
    0.95,
  );
  add('noodles', 'noodles', 'Zjedz miskę', -5.5, 1.15, -20.1, 3.4, 0.4, 0.85);
  add(
    'radio',
    'radio',
    'Włącz / wyłącz audycję',
    11.25,
    0.9,
    15.6,
    0.6,
    0.45,
    0.85,
  );
  add('bag', 'bag', 'Uderz w worek', 25.6, 2.1, -12.5, 0.6, 1.8, 0.6);
  box(L, 25.3, 25.9, 5, 5.3, -13, -12.2, 'rust');
  const s = 'Usiądź';
  add(
    'seat_platform_couch',
    'seat',
    s,
    -16.4,
    0.6,
    -9.9,
    1.2,
    0.9,
    0.9,
    [-16.4, -9.8, 180],
  );
  add(
    'seat_canteen_bench',
    'seat',
    s,
    -12.4,
    0.6,
    -18.9,
    0.9,
    0.9,
    1.2,
    [-12.3, -18.9, -90],
  );
  add(
    'seat_bar_stool',
    'seat',
    s,
    -0.2,
    0.3,
    -15.8,
    0.5,
    0.6,
    0.5,
    [-0.2, -15.8, -90],
  );
  add(
    'seat_bunk_edge',
    'seat',
    s,
    -26.4,
    0.4,
    11.8,
    1.6,
    0.8,
    0.8,
    [-26.4, 11.7, 0],
  );
  add(
    'klaser_table',
    'klaser',
    'Klaser legend',
    -3.5,
    0.9,
    -15.2,
    1.7,
    0.5,
    0.8,
  );
}

function zones(L) {
  const z = (id, label, r, color) =>
    L.zones.push({
      id,
      label,
      rect: { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 },
      color,
    });
  const strip = (z0, z1) => ({ x0: -28, x1: 28, z0, z1 });
  z('hall', 'Hala Kamienna', strip(-13, 13), 'white');
  z('forge', 'Kuźnia', FORGE, 'amber');
  z('lock', 'Śluza trofeów', LOCK, 'white');
  z('platform_n', 'Peron 1', strip(-13, -6), 'amber');
  z('tracks', 'Kanał', strip(-6, 6), 'blue');
  z('platform_s', 'Peron 2', strip(6, 13), 'amber');
  z('mezzanine', 'Antresola', DECK, 'white');
  z('gallery_s', 'Zejście z kładki', GALLERY_S, 'white');
  z('bar', 'Bar Ostatni Kurs', BAR, 'violet');
  z('server', 'Serwerownia i radio', SERVER, 'violet');
  z('power', 'Pompy', PUMPS, 'amber');
  z('memorial', 'Ściana zaginionych', MEMORIAL, 'white');
  z('portal_e', 'Tunel na poligon', { x0: 28, x1: 34, z0: -6, z1: 6 }, 'blue');
}
