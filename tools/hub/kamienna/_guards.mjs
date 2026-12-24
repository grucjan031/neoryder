// Straż Iskry (karabiny w dłoniach) i mieszkańcy sypialni. Teksty: `src/data/hub/npcs.pl.json`.
import { C, Q, SEAT, Y, decor, light, pt } from './_kit.mjs';
import { NPC_LOOK } from './_looks.mjs';
import { FORGE } from './_shell.mjs';
import { DORM_BUNKS, DORM_SEATS, DORM_Z, MATTRESS } from './_dorm.mjs';
import { STORE_GUARD } from './_store.mjs';

const at = (x, z, pauseS, animation, yawDeg, y) => ({
  ...pt(x, z, y),
  stop: { pauseS, animation, yawDeg },
});
/** Posterunki: brama hali, wrota Kuźni i narożnik antresoli z widokiem na całą halę. */
export const POSTS = {
  gate: { x: -27, z: -3.7, rotationDeg: 90 },
  west: { x: -48.6, z: 3, rotationDeg: 100 },
  gallery: { x: 4.7, y: Y.gallery, z: -8.75, rotationDeg: 300 },
};
/** Obchód peronu 1: od poligonu, z zajrzeniem do sypialni, wzdłuż domów pod bar i z powrotem. */
export const PATROL = [
  at(21.6, -8.6, 8, 'Idle_Loop', 0),
  pt(20.4, -9),
  pt(18.5, -9),
  at(18.5, -15.3, 7, 'Idle_Loop', 215),
  pt(18.5, -9),
  at(2.6, -9, 7, 'Idle_Loop', 90),
];

const place = (L, id, position, rotationDeg, extra) =>
  L.npcs.push({ id, position, rotationDeg, ...NPC_LOOK[id], ...extra });
const sentry = (L, id, { x, y, z, rotationDeg }, rifle) =>
  place(L, id, pt(x, z, y), rotationDeg, { animation: 'Idle_Loop', rifle });
const patrol = (L, id, points, rifle) =>
  place(L, id, pt(points[0].x, points[0].z), points[0].stop.yawDeg, {
    animation: 'Walk_Loop',
    rifle,
    route: {
      points,
      mode: 'pingpong',
      pauseS: 0,
      moveAnimation: 'Walk_Loop',
      pauseAnimation: 'Idle_Loop',
      speedMS: 0.95,
    },
  });

/** Nowi ludzie i lepsza broń na kolejnych poziomach kryjówki. */
export const GUARD_STAGES = {
  3: (L) =>
    sentry(
      L,
      'stempel',
      { x: -68.8, z: 2.05, rotationDeg: 110 },
      'rifle_famasf3',
    ),
  5: (L) => {
    L.gear = { rygiel: 'rifle_m260' };
  },
  6: (L) =>
    patrol(
      L,
      'huk',
      [
        at(-66.4, 0.9, 6, 'Idle_Loop', 270),
        pt(-49, 0.9),
        at(-47.4, 0.9, 7, 'Idle_Loop', 90),
      ],
      'rifle_ar19',
    ),
  7: (L) => {
    L.gear = { flara: 'rifle_svd30' };
  },
  8: (L) => {
    L.gear = { kordon: 'rifle_scarx', zawias: 'rifle_scarx' };
  },
  9: (L) =>
    sentry(
      L,
      'jaskolka',
      { x: 2.8, y: Y.gallery, z: -1.3, rotationDeg: 270 },
      'rifle_svd30',
    ),
};

export function buildGuards(L) {
  const add = (...args) => place(L, ...args);
  const post = (...args) => sentry(L, ...args);
  post('rygiel', STORE_GUARD, 'rifle_ak94');
  post('kordon', POSTS.gate, 'rifle_ak94');
  post('zawias', POSTS.west, 'rifle_famasf3');
  // Lampa nad posterunkiem: strażnik przy wrotach ma twarz, a nie sam zarys.
  decor(L, 'kz_lamp_white', FORGE.x0 + 0.12, 3.1, 3.35, Q);
  light(L, FORGE.x0 + 1.5, 2.6, 3, C.white, 8, 5.5);
  post('flara', POSTS.gallery, 'rifle_ar19');
  patrol(L, 'cwiek', PATROL, 'rifle_ar19');
  const sit = (id, seat, animation) =>
    add(id, pt(seat.x, seat.z), seat.rotationDeg, {
      animation,
      seat: { ...SEAT, heightM: seat.heightM },
    });
  sit('flanela', DORM_SEATS.armchair, 'Sitting_Talking_Loop');
  sit('pestka', DORM_SEATS.sofa, 'Sitting_Idle_Loop');
  for (const [id, row, column, level] of [
    ['zmora', 'n', 1, 'lower'],
    ['kilof', 'n', 3, 'lower'],
    ['mgla', 's', 1, 'upper'],
  ])
    add(
      id,
      { x: DORM_BUNKS[column], y: MATTRESS[level], z: DORM_Z[row] },
      row === 'n' ? 0 : 180,
      { lying: true, asleep: true },
    );
}
