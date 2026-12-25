// Pory stacji: kto gdzie jest nocą i o świcie, które lampy gasną. Wieczór to układ z `_life.mjs`.
// Teksty pór: `src/data/hub/shifts.pl.json`; zastosowanie: `src/world/hubShift.ts`.
import { SCHOOL } from './_corners.mjs';
import { HOME } from './_home.mjs';
import { C, SEAT, Y, pt } from './_kit.mjs';
import { FIRE, SHAFTS } from './_hall.mjs';
import { BUNKS, BUNK_Z, KIDS_BED } from './_shell.mjs';
import { DORM_BUNKS, DORM_SEATS, DORM_Z, MATTRESS } from './_dorm.mjs';
import { PIANO_SEAT } from './_mentor.mjs';
import { POSTS } from './_guards.mjs';

const UP = Y.gallery;
const stand = (x, z, rotationDeg, animation = 'Idle_Loop', y) => ({
  position: pt(x, z, y),
  rotationDeg,
  animation,
});
const sit = (x, z, rotationDeg, opts = {}) => ({
  position: pt(x, z, opts.y),
  rotationDeg,
  animation: opts.talking ? 'Sitting_Talking_Loop' : 'Sitting_Idle_Loop',
  seat: { ...SEAT, heightM: opts.seat ?? SEAT.heightM },
  ...(opts.asleep && { asleep: true }),
});
/** Śpiący: `top` = wierzch materaca, `feet` = kierunek stóp. */
const sleep = (x, z, top, feet) => ({
  position: { x, y: Math.round(top * 1000) / 1000, z },
  rotationDeg: feet,
  lying: true,
  asleep: true,
});
const LOWER = UP + 0.575;
const UPPER = UP + 1.605;
const bunk = (index, upper) =>
  sleep(BUNKS[index], BUNK_Z, upper ? UPPER : LOWER, 0);
/** Prycza w sypialni: rząd `n` albo `s`, kolumna od zachodu. */
const dormBunk = (row, column, level = 'lower') =>
  sleep(
    DORM_BUNKS[column],
    DORM_Z[row],
    MATTRESS[level],
    row === 'n' ? 0 : 180,
  );
const walk = (points, clip = 'Walk_Loop', opts = {}) => ({
  position: pt(points[0].x, points[0].z, points[0].y),
  rotationDeg: points[0].stop?.yawDeg ?? 180,
  animation: clip,
  route: {
    points,
    mode: 'pingpong',
    pauseS: 0,
    moveAnimation: clip,
    pauseAnimation: 'Idle_Loop',
    ...opts,
  },
});
const at = (x, z, pauseS, animation, yawDeg, y) => ({
  ...pt(x, z, y),
  stop: { pauseS, animation, yawDeg },
});
const off = (x, y, z, r = 1.2) => ({ x, y, z, r });

const EVENING = {
  id: 'evening',
  lights: {},
  hemi: 1,
  shafts: 1,
  sounds: {},
  off: [],
  npcs: {
    // Koncert: Jarek na krześle na scenie (`hubConcert.ts`), Ewa na sofie obok miejsca dla gracza.
    jarek: {
      position: { x: -11.92, y: 0.35, z: -17.72 },
      rotationDeg: 90,
      animation: 'Sitting_Idle_Loop',
      seat: { ...SEAT, heightM: 0.427 },
    },
    ewa: sit(-11.88, -22.45, 0, { seat: 0.45 }),
  },
};

const NIGHT = {
  id: 'night',
  lights: { [C.amber]: 0.82, [C.white]: 0.8, [C.green]: 0.8, [C.blue]: 1.1 },
  hemi: 0.74,
  shafts: 0.75,
  sounds: {
    crowd: 0.18,
    jukebox: 0.55,
    snore: 1.4,
    screens: 0.7,
    drip: 1.5,
    wind: 1.3,
  },
  off: [
    // Garnki Heli, stragany, lampa nad ogrodem, okna, za którymi ktoś śpi.
    off(-5.5, 2.4, -20.4, 1.6),
    off(-12, 2.5, 9.9, 1),
    off(12, 3.3, -9, 1.4),
    off(-20, 3.3, -9, 1.4),
    off(-4, 3.3, 9, 1.4),
    off(6.35, 1.2, -10.4, 0.9),
    off(14.5, 3.6, -10.4, 0.9),
    off(-7.5, 4.3, -10.5, 0.9),
    off(21, 2.4, 11.6, 0.6),
  ],
  npcs: {
    // Kapitan chodzi po peronie w skarpetkach.
    szron: walk(
      [
        at(-21.5, -10.4, 12, 'Idle_Loop', 270),
        pt(-20.4, -8.45),
        at(-15.2, -8.45, 9, 'Idle_Loop', 180),
        at(1.4, -8.45, 6, 'Idle_Loop', 0),
      ],
      'Walk_Loop',
      { speedMS: 0.8 },
    ),
    bajt: sleep(11.08, 19.4, 0.49, 180),
    kuba: bunk(0, true),
    lucja: bunk(0, false),
    hela: bunk(1, false),
    witek: bunk(1, true),
    olek: bunk(2, true),
    kaja: stand(FIRE.x - 2.9, FIRE.z, 90),
    ewa: sit(FIRE.x - 1.8, FIRE.z, 90),
    jarek: sit(FIRE.x + 1.8, FIRE.z, 270, { talking: true }),
    marek: sit(-0.2, -20, 90, { talking: true }),
    tadek: sit(-0.2, -21.4, 90),
    irena: stand(-21, 16.6, 0),
    bruno: stand(-1.4, 6.95, 180, 'Fixing_Kneeling'),
    // Zasnął przy nastawniku, w połowie kursu.
    teo: sit(HOME.x - 4.9, HOME.z, 270, { y: HOME.y, asleep: true }),
    feliks: sit(-16.6, 11.4, 180, { asleep: true }),
    // Nocą rzuca do tarczy: ręka musi pamiętać.
    zofia: stand(22.5, -9.6, 180, 'Interact'),
    // Sypialnia: Zmora wstaje na wartę za Flarę, reszta śpi. Rygiel liczy skrzynie w zatokach.
    zmora: {
      ...stand(
        POSTS.gallery.x,
        POSTS.gallery.z,
        POSTS.gallery.rotationDeg,
        'Idle_Loop',
        POSTS.gallery.y,
      ),
      rifle: 'rifle_ar19',
    },
    flara: dormBunk('n', 1),
    pestka: dormBunk('s', 2),
    flanela: sit(DORM_SEATS.armchair.x, DORM_SEATS.armchair.z, 62, {
      seat: DORM_SEATS.armchair.heightM,
      asleep: true,
    }),
    // Nocą siedzi przy pianinie, którego nie otwiera.
    seweryn: sit(PIANO_SEAT.x, PIANO_SEAT.z, 270),
    rygiel: walk(
      [
        at(-25.05, -18.4, 12, 'Idle_Loop', 342),
        pt(-23.2, -19.4),
        pt(-23.2, -21),
        at(-21.1, -21, 5, 'Idle_Loop', 180),
        at(-18.2, -21, 6, 'Idle_Loop', 180),
      ],
      'Walk_Loop',
      { speedMS: 0.8 },
    ),
    // Materace leżą obok siebie; stopy ku hali.
    ola: sleep(KIDS_BED.x + 0.35, KIDS_BED.z - 0.2, 0.29, 180),
    stas: sleep(KIDS_BED.x - 0.35, KIDS_BED.z - 0.15, 0.29, 180),
  },
};

/** Szare światło przed wschodem: blady błękit. */
const DAY = '#b4c2f0';

const DAWN = {
  id: 'dawn',
  lights: { [C.amber]: 0.86, [C.violet]: 0.75, [C.blue]: 1.35 },
  hemi: 1.22,
  shafts: 6,
  shaftWidth: 1.7,
  shaftColor: DAY,
  render: { hemiSky: '#8791bd', hemiGround: '#3d3a50', fogColor: '#3a4470' },
  models: { kz_skylight: 'kz_skylight_dawn' },
  sounds: { crowd: 0.55, jukebox: 0.35, snore: 0, water: 1.2 },
  off: [
    // Poświata miasta pod kratami ustępuje dziennemu światłu.
    ...SHAFTS.map(([x, z]) => off(x, 1.6, z, 0.5)),
    off(-20, 3.3, -9, 1.4),
    off(12, 3.3, -9, 1.4),
    off(-20, 3.3, 9, 1.4),
    off(12, 3.3, 9, 1.4),
    off(-9.3, 4.4, -10.5, 0.9),
    off(-14.9, 3.8, -10.4, 0.9),
  ],
  extraLights: SHAFTS.map(([x, z]) => ({
    position: { x, y: 3.2, z },
    color: DAY,
    intensity: 26,
    range: 15,
  })),
  npcs: {
    // Kapitan jednak usiadł. Kaja pilnuje, żeby nikt go nie budził.
    szron: sit(FIRE.x + 1.8, FIRE.z, 270, { asleep: true }),
    kaja: sit(FIRE.x - 1.8, FIRE.z, 90),
    pawel: stand(FIRE.x + 0.9, -8.2, 160),
    // Przed szóstą kolejka przy ladzie patrzy na zegarek.
    kuba: stand(-4.4, -18.95, 180),
    jarek: stand(-3.3, -18.95, 200, 'Idle_Talking_Loop'),
    olek: stand(-2.2, -18.95, 180),
    nina: sit(-0.2, -21.4, 90),
    mira: sit(-48.35, 4.9, 90, { seat: 0.445, asleep: true }),
    wolan: stand(-46.9, 4.2, 300),
    ewa: bunk(1, true),
    bruno: bunk(0, true),
    bogna: bunk(0, false),
    zofia: sit(-5.4, 19.95, 180, { seat: 0.45, asleep: true }),
    // Dwadzieścia lat bez kursu, a i tak sprawdza trzecie drzwi.
    teo: walk(
      [at(-1.6, 6.95, 12, 'Interact', 180), at(3, 6.95, 10, 'Idle_Loop', 180)],
      'Walk_Loop',
      { speedMS: 0.8 },
    ),
    irena: stand(0.7, 8.7, 180, 'Idle_Talking_Loop'),
    // Sypialnia wstaje: Kilof przy lustrze, Mgła i Ćwiek przy stole, Pestka zasnęła nad książką.
    kilof: stand(20.9, -16.4, 90, 'Interact'),
    mgla: sit(DORM_SEATS.table.x, DORM_SEATS.table.z, 0, { talking: true }),
    cwiek: sit(DORM_SEATS.across.x, DORM_SEATS.across.z, 194),
    pestka: sit(DORM_SEATS.sofa.x, DORM_SEATS.sofa.z, 270, {
      seat: DORM_SEATS.sofa.heightM,
      asleep: true,
    }),
    // O świcie stoi w kręgu z kredy, twarzą do znaku.
    seweryn: stand(-28.4, 16.9, 286),
    // Lekcja przed śniadaniem.
    tomasz: stand(26.4, SCHOOL.z + 0.9, 260, 'Idle_Talking_Loop'),
    ola: sit(SCHOOL.x, SCHOOL.desks[1], 90, { seat: 0.36 }),
    stas: sit(SCHOOL.x, SCHOOL.desks[0], 90, { seat: 0.36 }),
  },
};

export function buildShifts() {
  return { shifts: [EVENING, NIGHT, DAWN] };
}
