// Tłum Kamiennej Dolnej: kto, gdzie i od jakiego stanu osobowego ruchu → src/data/hub/crowd.json.
import { readFileSync } from 'node:fs';
import { DAIS, FLOOR } from './_dolna.mjs';

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const CASTS = read('./crowdCasts.json');
const { stages } = read('../../../src/data/hub/movement.json');
/** Tuż pod największym stanem osobowym (poziom 30, kryjówka 10, 20 misji = 384): każdy kiedyś przychodzi. */
const FULL = 380;

const ADULTS = Object.keys(CASTS).filter(
  (id) => /^tlum/.test(id) && id !== 'tlum14' && id !== 'tlum15',
);
const KIDS = ['tlum14', 'tlum15'];
/** Kto pasuje do roboty: fartuchy i płaszcze w szpitalu i kuchni, kamizelki przy broni. */
const POOL = {
  any: ADULTS,
  kid: KIDS,
  medic: ['tlum13', 'tlum16', 'tlum03', 'tlum09'],
  work: ['tlum07', 'tlum11', 'tlum02', 'tlum05', 'tlum04', 'tlum12'],
  armed: ['tlum01', 'tlum05', 'tlum06', 'tlum08', 'tlum11', 'tlum04'],
};
const TINTS = [
  '#ffffff',
  '#d8c8b0',
  '#b9c6d6',
  '#c9d2b6',
  '#e6d2d8',
  '#a9a9b4',
  '#d9b993',
  '#9fb3a8',
];
const HQ = FLOOR + DAIS.h;
const r3 = (value) => Math.round(value * 1000) / 1000;

const figures = [];
const lanes = [];
let group = '';
const zone = (id, build) => {
  group = id;
  build();
};
/** Osoba w miejscu; `s` = etap ruchu (1–5), od którego jest. */
const one = (s, clip, x, z, yaw, o = {}) =>
  figures.push({
    s,
    clip,
    x,
    z,
    yaw,
    y: o.y ?? FLOOR,
    group,
    pool: o.pool ?? 'any',
    ...o,
  });
const deg = (dx, dz) => Math.round((Math.atan2(dx, dz) * 180) / Math.PI);
/** Krąg rozmowy: każdy patrzy na środek. */
const ring = (s, x, z, r, list, o = {}) =>
  list.forEach(([angle, clip, extra = {}], i) => {
    const a = (angle * Math.PI) / 180;
    const [dx, dz] = [Math.sin(a) * r, Math.cos(a) * r];
    one(s + (extra.later ?? 0), clip, x + dx, z + dz, deg(-dx, -dz), {
      ...o,
      ...extra,
      i,
    });
  });
/** Ławka przy stole: miejsca wzdłuż X, twarzą do blatu. */
const bench = (x, z, side, seats) =>
  seats.forEach(([dx, s, clip]) =>
    one(s, clip, x + dx, z + side * 0.84, side > 0 ? 180 : 0, {
      prop: clip === 'eat' ? 'bowl' : undefined,
    }),
  );

function kitchen() {
  zone('kitchen', () => {
    one(2, 'work', -53.4, 11.55, 180, { pool: 'medic' });
    one(3, 'work', -51.2, 11.55, 180, { pool: 'work' });
  });
  zone('queue', () => {
    one(1, 'idle', -54.4, 14.2, 180, { prop: 'bowl', clip: 'read' });
    [1, 1, 1, 2, 2, 3, 4, 5].forEach((s, i) =>
      one(
        s,
        ['idle', 'talk', 'atEase'][i % 3],
        -53.4 + i * 0.86,
        14.42 + (i % 2 ? 0.1 : -0.06),
        i % 3 === 1 ? 90 : -90 + (i % 2) * 14,
      ),
    );
  });
  zone('mess', () => {
    bench(-53.7, 17.6, -1, [
      [-0.95, 1, 'eat'],
      [-0.05, 1, 'sitTalk'],
      [0.9, 3, 'eat'],
    ]);
    bench(-53.7, 17.6, 1, [
      [-0.8, 1, 'sitTalk'],
      [0.2, 2, 'eat'],
      [1, 4, 'sit'],
    ]);
    bench(-53.7, 20.1, -1, [
      [-0.9, 2, 'eat'],
      [0.8, 4, 'eat'],
    ]);
    bench(-53.7, 20.1, 1, [
      [-0.3, 2, 'eat'],
      [0.75, 3, 'sitTalk'],
      [-1.1, 5, 'sit'],
    ]);
    bench(-57.6, 16.4, 1, [
      [-0.9, 3, 'eat'],
      [0.1, 3, 'sitTalk'],
      [1, 5, 'eat'],
    ]);
    bench(-57.6, 16.4, -1, [
      [-0.4, 3, 'eat'],
      [0.7, 4, 'sit'],
    ]);
    bench(-57.6, 18.9, -1, [
      [-0.8, 4, 'eat'],
      [0.3, 5, 'eat'],
    ]);
    bench(-57.6, 18.9, 1, [
      [-0.2, 4, 'sitTalk'],
      [0.85, 5, 'eat'],
    ]);
  });
  zone('laundry', () => {
    one(2, 'work', -41, 11.5, 180, { pool: 'work' });
    one(3, 'pick', -37.6, 11.1, 180, { pool: 'medic' });
  });
}

function terrace() {
  zone('gate', () => {
    one(1, 'guard', -51.4, 12.3, 0, { y: 0, prop: 'rifle', pool: 'armed' });
    one(2, 'guard', -44.35, 12.9, 0, { y: 0, prop: 'rifle', pool: 'armed' });
  });
  zone('terrace', () => {
    one(1, 'sitTalk', -37.95, 10.42, 20, { y: -0.03 });
    one(1, 'sit', -36.95, 10.42, -30, { y: -0.03 });
    one(3, 'sitTalk', -41.4, 10.42, 10, { y: -0.03 });
    one(2, 'idle', -39.6, 13.2, 0, { y: 0 });
    one(4, 'talk', -38.7, 13.15, -40, { y: 0 });
    one(3, 'idle', -55.4, 13.2, 10, { y: 0 });
    one(4, 'talk', -56.3, 13.1, 60, { y: 0 });
    one(5, 'atEase', -58.1, 13.1, 0, { y: 0 });
  });
}

function memorial() {
  zone('fallen', () => {
    one(1, 'atEase', -36.9, 21.6, 90);
    one(2, 'idle', -37.5, 22.7, 82, { pool: 'medic' });
    one(4, 'crouch', -36.75, 22.3, 95);
  });
}

function loading() {
  zone('loading', () => {
    one(1, 'pick', -52.4, 26.1, -90, { pool: 'work' });
    one(2, 'work', -52.3, 30.4, -90, { pool: 'work' });
    one(3, 'work', -52, 33.4, -90, { pool: 'work' });
    one(4, 'kneel', -52.2, 36.9, -90, { pool: 'work' });
  });
  zone('train', () => {
    one(1, 'kneel', -55.7, 28.4, -90, { pool: 'work' });
    one(2, 'work', -55.75, 35.2, -90, { pool: 'work' });
    one(3, 'talk', -55.6, 45.6, -70, { pool: 'work' });
    one(3, 'atEase', -55.7, 46.9, -120, { pool: 'armed' });
    one(4, 'kneel', -55.3, 50.4, -90, { pool: 'work' });
  });
  // Odprawa oddziału na środku hali, przed wyjściem na akcję.
  zone('briefing', () => {
    one(2, 'talk', -51.2, 38.6, 60, { pool: 'armed' });
    [
      [2, -49.6, 40.1],
      [2, -50.6, 40.6],
      [4, -51.6, 40.8],
      [5, -52.2, 41.4],
    ].forEach(([s, x, z]) =>
      one(s, 'guard', x, z, deg(-51.2 - x, 38.6 - z), {
        prop: 'rifle',
        pool: 'armed',
      }),
    );
  });
}

function camp() {
  zone('fire', () => {
    const fire = [-39.7, 36.6];
    const seat = (s, clip, x, z, o = {}) =>
      one(s, clip, x, z, deg(fire[0] - x, fire[1] - z), {
        ...o,
        prop: clip === 'eat' ? 'bowl' : undefined,
      });
    seat(1, 'sitTalk', -41.3, 36.4);
    seat(1, 'eat', -38.4, 37.8);
    seat(2, 'sit', -40.6, 38.2);
    one(3, 'idle', -38.5, 35.6, -50);
    one(5, 'talk', -40.7, 35.3, 40);
  });
  zone('camp', () => {
    one(1, 'talk', -40.35, 25.2, 0);
    one(2, 'idle', -40.35, 26.1, 180);
    one(3, 'talk', -40.35, 31.2, 180);
    one(4, 'atEase', -40.35, 30.3, 0);
    // Śpią po nocnej zmianie na pryczach przy ścianie.
    for (const [s, z, y, yaw] of [
      [1, 38.4, 0.575, 0],
      [2, 40.6, 0.575, 180],
      [3, 38.4, 1.605, 180],
      [4, 40.6, 1.605, 0],
    ])
      one(s, 'lie', -34.8, z, yaw, { y: FLOOR + y, prop: 'blanket' });
  });
  zone('kids', () => {
    one(1, 'crouch', -44.35, 35.9, 185, { pool: 'kid', scale: 0.66 });
    one(3, 'cheer', -44.3, 33.7, 90, { pool: 'kid', scale: 0.72 });
  });
}

function drill() {
  zone('drill', () => {
    // Szeregi uderzają równo: ta sama faza; dochodzą od pierwszego rzędu.
    const rows = [
      [1, 48.6, [-49.3, -47.2, -45.1]],
      [2, 48.6, [-51.4, -43]],
      [2, 46.8, [-49.3, -47.2, -45.1]],
      [3, 46.8, [-51.4, -43]],
      [4, 45, [-51.4, -49.3, -47.2, -45.1, -43]],
      [5, 43.2, [-51.4, -49.3, -47.2, -45.1, -43]],
    ];
    for (const [s, z, xs] of rows)
      for (const x of xs)
        one(s, 'jab', x + ((z * 7 + x * 3) % 1) * 0.12, z, 0, { phase: 0 });
  });
  zone('sparring', () => {
    one(1, 'blade', -40.15, 47.6, 90, { prop: 'baton', pool: 'armed' });
    one(3, 'blade', -40.15, 49.4, 90, { prop: 'baton', pool: 'armed' });
  });
}

function headquarters() {
  const y = HQ;
  zone('hq', () => {
    one(1, 'talk', -49, 55, 8, { y });
    one(1, 'atEase', -46.1, 54.9, -6, { y, pool: 'armed' });
    one(2, 'read', -50.5, 57.4, 90, { y, prop: 'papers' });
    one(3, 'phone', -47.9, 59.6, 175, { y });
    one(3, 'talk', -44, 57.3, -90, { y });
    one(4, 'idle', -45.6, 59.5, 195, { y });
    one(5, 'read', -44.2, 55.5, -60, { y, prop: 'papers' });
    one(2, 'atEase', -46.9, 61.6, 0, { y });
    one(4, 'talk', -45.9, 61.8, -20, { y });
    one(4, 'talk', -52.4, 54.4, 90, { y });
    one(5, 'idle', -51.4, 54.4, -90, { y });
  });
  zone('radio', () => {
    one(1, 'type', -40.25, 55, -90, { y });
    one(3, 'type', -40.25, 57.9, -90, { y });
    one(2, 'work', -42.4, 60.7, 0, { y, pool: 'work' });
    one(4, 'read', -51.9, 59.4, -90, { y, prop: 'papers' });
  });
  zone('hq_guard', () => {
    one(1, 'guard', -50.7, 51.9, 180, { prop: 'rifle', pool: 'armed' });
    one(3, 'guard', -43.7, 51.9, 180, { prop: 'rifle', pool: 'armed' });
    one(2, 'guard', -34.95, 62.7, 180, { prop: 'rifle', pool: 'armed' });
  });
}

function hospital() {
  const bed = FLOOR + 0.55;
  zone('wounded', () => {
    for (const [s, x] of [
      [1, -31.6],
      [1, -26],
      [3, -28.8],
      [4, -23.2],
    ])
      one(s, 'lie', x, 26.25, 0, { y: bed, prop: 'blanket' });
    one(2, 'lie', -26, 36.3, 90, { y: FLOOR + 0.5, prop: 'blanket' });
    one(5, 'lie', -23.2, 36.3, 90, { y: FLOOR + 0.5, prop: 'blanket' });
    one(3, 'lie', -28.4, 31.6, 90, { y: FLOOR + 0.97, prop: 'blanket' });
  });
  zone('medics', () => {
    one(1, 'read', -30.3, 28.3, 200, { pool: 'medic', prop: 'papers' });
    one(2, 'work', -24.95, 27.1, -100, { pool: 'medic' });
    one(3, 'work', -28.7, 33, 180, { pool: 'medic' });
    one(3, 'work', -28, 30.2, 0, { pool: 'medic' });
    one(4, 'work', -22.6, 31.7, 90, { pool: 'medic' });
    one(2, 'sit', -32.45, 31.3, 90, { y: FLOOR + 0.36 });
    one(3, 'talk', -25.4, 30.4, 180, { pool: 'medic' });
    one(4, 'idle', -25.5, 29.5, 0);
  });
}

function press() {
  zone('press', () => {
    one(2, 'pick', -25.6, 43.4, 180, { pool: 'work' });
    one(3, 'work', -32.2, 41, 180);
    one(4, 'read', -31.1, 41.1, 165, { prop: 'papers', pool: 'medic' });
    one(4, 'pick', -24.7, 41.5, 90, { pool: 'work' });
    one(2, 'work', -23.6, 46.9, 0, { pool: 'work' });
    one(5, 'talk', -31.6, 47.2, 90);
    one(5, 'read', -30.5, 47.3, -90, { prop: 'papers' });
  });
}

function armory() {
  zone('armory', () => {
    one(1, 'work', -31.3, 52.6, 180, { pool: 'armed' });
    one(2, 'pick', -28.4, 52.6, 180, { pool: 'armed' });
    one(3, 'work', -27.2, 58, 180, { pool: 'work' });
    one(2, 'read', -25, 57.6, 90, { pool: 'work', prop: 'papers' });
    one(4, 'aim', -25.4, 54.6, 60, { pool: 'armed', prop: 'rifle' });
    one(3, 'talk', -32.2, 59.4, 90, { pool: 'armed' });
    one(4, 'atEase', -31.1, 59.5, -90, { pool: 'armed' });
    one(5, 'pick', -25.5, 52.7, 180, { pool: 'armed' });
  });
}

/** Stara stacja na górze: ludzie Kamiennej Dolnej wychodzą też na perony. */
function station() {
  const y = 0;
  const pair = (s, x, z, o = {}) =>
    ring(
      s,
      x,
      z,
      0.66,
      [
        [-85, 'talk'],
        [95, 'idle', o],
      ],
      { y },
    );
  zone('station', () => {
    pair(1, -9, 8);
    pair(1, 1.6, -7.7);
    pair(2, 15.2, 7.6);
    pair(3, -9.4, -7.4);
    pair(3, -18.4, 7.8);
    pair(4, 5.9, 7.9);
    pair(4, 14.8, -7.5);
    pair(5, -1.4, 7.8);
    pair(5, -15.6, -7.3);
  });
  // Przy oknach Kuźni zawsze ktoś patrzy w dół, na halę.
  zone('window', () => {
    one(1, 'atEase', -38.3, 8.3, 0, { y });
    one(2, 'idle', -37.4, 8.35, 12, { y });
  });
}

/** Ci, którzy akurat nic nie robią: grupki w wolnych miejscach hali. */
function idlers() {
  zone('hall', () => {
    const three = [
      [-90, 'talk'],
      [40, 'idle'],
      [165, 'atEase', { later: 1 }],
    ];
    ring(1, -42.3, 17.2, 0.74, three);
    ring(2, -36.1, 17.2, 0.66, three);
    ring(3, -54.6, 23.2, 0.74, three);
    ring(4, -42.4, 20.4, 0.72, three);
    one(3, 'talk', -55.45, 54.6, 0);
    one(3, 'atEase', -55.45, 55.6, 180);
    one(5, 'idle', -55.5, 58.4, 60);
  });
}

const p = (x, z, y = FLOOR, stop) => ({
  x,
  y,
  z,
  ...(stop && { stop }),
});
const lane = (id, speed, points, walkers) =>
  lanes.push({ id, group: id, speed, points, walkers });
const walker = (s, at, clip, o = {}) => ({
  s,
  at,
  clip,
  pool: o.pool ?? 'any',
  team: o.team ?? [{ prop: o.prop, scale: o.scale }],
});

function routes() {
  const hidden = (s) => ({ s, hidden: true });
  // Nosze: zza kotary na salę opatrunkową; wracają puste.
  lane(
    'stretcher',
    1.15,
    [
      p(-36.3, 65, FLOOR, { ...hidden(14), cargo: 'load' }),
      p(-36.3, 58),
      p(-36.5, 36.2),
      p(-35.6, 34.5),
      p(-22.4, 34.5),
      p(-20.2, 34.5, FLOOR, { ...hidden(16), cargo: 'unload' }),
      p(-34.2, 34.3),
      p(-37.4, 35.8),
      p(-37.3, 58),
    ],
    [
      walker(1, 0.24, 'bear', {
        pool: 'armed',
        team: [
          { dz: 1.12 },
          { dz: -1.12 },
          { clip: 'lie', dy: 0.79, cargo: true, prop: 'stretcher' },
        ],
      }),
      walker(4, 0.74, 'bear', {
        pool: 'armed',
        team: [
          { dz: 1.12 },
          { dz: -1.12 },
          { clip: 'lie', dy: 0.79, cargo: true, prop: 'stretcher' },
        ],
      }),
    ],
  );
  // Kurierzy: obieg przez obie Kamienne. Schodami w górę, przez Kuźnię do śluzy i szybem z powrotem.
  lane(
    'courier',
    2.7,
    [
      p(-46.7, 25),
      p(-46.7, 37.5),
      p(-46.2, 38.2, FLOOR, { s: 3, clip: 'talk', yaw: 12 }),
      p(-45.35, 37.5),
      p(-45.35, 22.6),
      p(-45.35, 22.2),
      p(-45.35, 13.8, 0),
      p(-45.8, 10.4, 0),
      p(-45.6, 8, 0),
      p(-45.55, 1.6, 0),
      p(-44.6, 0.3, 0),
      p(-33.6, 0.3, 0),
      p(-31.2, 1.4, 0),
      p(-30.2, 4.6, 0),
      p(-30.1, 6.4, 0),
      p(-30.1, 13.5),
      p(-30.6, 14.4),
      p(-36.2, 14.6),
      p(-41.2, 23.2),
      p(-44.2, 24.3),
    ],
    [
      walker(1, 0.08, 'jog', { prop: 'satchel' }),
      walker(1, 0.55, 'jog', { prop: 'satchel' }),
      walker(3, 0.31, 'jog', { prop: 'satchel' }),
      walker(2, 0.8, 'jog', { prop: 'satchel' }),
      walker(4, 0.43, 'jog', { prop: 'satchel' }),
      walker(5, 0.68, 'jog', { prop: 'satchel' }),
    ],
  );
  // Oddział wraca z akcji, zdaje broń i wychodzi następny.
  lane(
    'squad',
    1.35,
    [
      p(-35.7, 65, FLOOR, hidden(18)),
      p(-35.7, 57.6),
      p(-35, 56.95),
      p(-31.2, 56.95),
      p(-30.7, 56.4, FLOOR, { s: 3, clip: 'guard', yaw: 60 }),
      p(-31.2, 55.9),
      p(-34.6, 55.9),
      p(-36.9, 57.4),
      p(-36.9, 65, FLOOR, hidden(5)),
    ],
    [0, 0.06, 0.12, 0.5, 0.56, 0.62].map((at, i) =>
      walker([1, 1, 2, 3, 4, 5][i], 0.05 + at, 'march', {
        prop: 'rifle',
        pool: 'armed',
      }),
    ),
  );
  // Papier i skrzynie ze składu do drukarni.
  lane(
    'loader',
    1.2,
    [
      p(-51.7, 27.8, FLOOR, { s: 3.5, clip: 'pick', yaw: -90, cargo: 'load' }),
      p(-50.7, 28.8),
      p(-50.7, 36.8),
      p(-47.6, 41.4),
      p(-37.4, 41.7),
      p(-36.8, 43.5),
      p(-32.6, 43.5),
      p(-30.9, 44.1, FLOOR, { s: 3, clip: 'pick', yaw: 90, cargo: 'unload' }),
      p(-32.6, 44.8),
      p(-35.9, 44.8),
      p(-36, 41.2),
      p(-43, 41.1),
      p(-48.1, 40.9),
      p(-49.9, 36.4),
      p(-49.9, 27.8),
    ],
    [0, 0.14, 0.3, 0.46, 0.62, 0.8].map((at, i) =>
      walker([1, 2, 1, 3, 4, 5][i], at, 'carry', {
        prop: i % 2 ? 'sack' : 'crate',
        pool: 'work',
      }),
    ),
  );
  // Zwykły ruch: z tarasu do hali i z powrotem.
  lane(
    'passer',
    1.25,
    [
      p(-49.1, 13.8, 0),
      p(-49.1, 22.2),
      p(-49, 34.4),
      p(-48.4, 35.4, FLOOR, { s: 4, clip: 'talk', yaw: 140 }),
      p(-47.9, 34.4),
      p(-47.95, 22.2),
      p(-47.95, 13.8, 0),
      p(-47.6, 11.2, 0),
      p(-36.4, 11.25, 0),
      p(-35.6, 12, 0, { s: 5, clip: 'idle', yaw: 0 }),
      p(-36.4, 11.95, 0),
      p(-48.4, 11.95, 0),
    ],
    [0.02, 0.2, 0.36, 0.5, 0.66, 0.84, 0.11, 0.58].map((at, i) =>
      walker([1, 3, 1, 2, 4, 5, 3, 5][i], at, 'walk', {
        prop: i % 3 === 1 ? 'satchel' : undefined,
      }),
    ),
  );
  lane(
    'patrol',
    1.05,
    [
      p(-54, 42.4),
      p(-54.2, 49.9, FLOOR, { s: 5, clip: 'guard', yaw: -90 }),
      p(-41.5, 49.9),
      p(-41.4, 42.4, FLOOR, { s: 5, clip: 'guard', yaw: 90 }),
    ],
    [
      walker(1, 0.1, 'march', { prop: 'rifle', pool: 'armed' }),
      walker(4, 0.6, 'march', { prop: 'rifle', pool: 'armed' }),
    ],
  );
  lane(
    'chase',
    2.5,
    [
      p(-43, 33.8),
      p(-43.1, 37.4),
      p(-41.6, 39.5),
      p(-37.7, 39.4),
      p(-36.9, 37),
      p(-37.4, 35.1),
      p(-39.7, 34.1),
    ],
    [0, 0.1, 0.62].map((at, i) =>
      walker([1, 2, 4][i], at, 'jog', {
        pool: 'kid',
        scale: [0.7, 0.62, 0.74][i],
      }),
    ),
  );
  lane(
    'porter',
    1,
    [
      p(-40.6, 14.3, FLOOR, { s: 7, clip: 'pick', yaw: 180, cargo: 'load' }),
      p(-39.2, 16.6),
      p(-39.2, 33.4),
      p(-36.2, 34.9),
      p(-32.4, 34.9),
      p(-31, 33.6, FLOOR, { s: 6, clip: 'talk', yaw: 90, cargo: 'unload' }),
      p(-32.6, 33.8),
      p(-36.2, 33.9),
      p(-39.2, 33.2),
      p(-39.2, 16.8),
    ],
    [walker(2, 0.3, 'push', { prop: 'cart', pool: 'medic' })],
  );
}

/** Rozkłada próg po całym etapie, żeby ludzie dochodzili po kilku, a nie falami. */
function spread(entries) {
  stages.forEach(({ from }, k) => {
    const list = entries.filter(({ s }) => s === k + 1);
    const end = stages[k + 1]?.from ?? FULL;
    list.forEach((e, i) => {
      e.from =
        k === 0 ? 0 : Math.round(from + ((end - from) * i) / list.length);
    });
  });
}

/** Zwykłe stanie ma cztery sylwetki; sąsiad w zasięgu wzroku dostaje inną. */
const STANCES = ['idle', 'folded', 'atEase', 'hips'];
function varyStances() {
  const done = [];
  for (const f of figures) {
    if (f.phase === 0 || f.prop || !['idle', 'atEase'].includes(f.clip))
      continue;
    const near = done.filter((d) => Math.hypot(d.x - f.x, d.z - f.z) < 6);
    const count = (c) => near.filter(({ clip }) => clip === c).length;
    // Przy ścianie poległych i na warcie ręce zostają z tyłu.
    if (f.group !== 'fallen' && f.group !== 'gate')
      f.clip = [f.clip, ...STANCES].reduce((best, c) =>
        count(c) < count(best) ? c : best,
      );
    done.push(f);
  }
}

/** Sylwetka najdalej od swoich kopii: nikt nie stoi obok bliźniaka. */
function castAll(people) {
  const used = [];
  for (const e of people) {
    let best = null;
    for (const cast of POOL[e.pool]) {
      const same = used.filter((u) => u.cast === cast);
      const near = Math.min(
        30,
        ...same.map((u) => Math.hypot(u.x - e.x, u.z - e.z)),
      );
      const score = near - same.length * 0.9;
      if (!best || score > best.score) best = { cast, score, n: same.length };
    }
    e.cast = best.cast;
    e.tint = TINTS[(best.n * 3 + used.length) % TINTS.length];
    e.scale ??=
      e.pool === 'kid' ? 0.7 : r3(0.95 + ((used.length * 37) % 11) / 100);
    used.push(e);
  }
}

/** Każde miejsce i każdy odcinek trasy stoi na podłodze i poza przeszkodami. */
function validate(L) {
  const errors = [];
  const flat = L.blocks.filter((b) => !b.rotation);
  const inside = (b, x, z, m) =>
    Math.abs(x - b.position.x) < b.size.x / 2 + m &&
    Math.abs(z - b.position.z) < b.size.z / 2 + m;
  const check = (name, x, y, z, m) => {
    const floor = flat.some(
      (b) =>
        inside(b, x, z, 0.03) &&
        Math.abs(b.position.y + b.size.y / 2 - y) < 0.06,
    );
    if (!floor) errors.push(`${name}: brak podłogi pod ${x}, ${z} (y ${y})`);
    const hit = flat.find(
      (b) =>
        !b.walkable &&
        inside(b, x, z, m) &&
        b.position.y + b.size.y / 2 > y + 0.3 &&
        b.position.y - b.size.y / 2 < y + 1.7,
    );
    if (hit)
      errors.push(
        `${name}: ${r3(x)}, ${r3(z)} w bryle ${hit.material} @ ${hit.position.x}, ${hit.position.z} (${hit.size.x} × ${hit.size.z})`,
      );
  };
  const SEATED = new Set(['sit', 'sitTalk', 'eat', 'type', 'lie']);
  for (const f of figures)
    if (!SEATED.has(f.clip)) check(`${f.group}/${f.clip}`, f.x, f.y, f.z, 0.22);
  const residents = L.npcs.flatMap(({ id, position, route }) => {
    const spots = route ? route.points : [position];
    return spots.flatMap((a, i) => {
      const b = spots[i + 1] ?? a;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.3));
      return Array.from({ length: n }, (_, k) => ({
        id,
        still: !route,
        y: a.y ?? 0,
        x: a.x + ((b.x - a.x) * k) / n,
        z: a.z + ((b.z - a.z) * k) / n,
      }));
    });
  });
  const near = (x, y, z, r, still) =>
    residents.find(
      (n) =>
        (n.still || !still) &&
        Math.abs(n.y - y) < 1 &&
        Math.hypot(n.x - x, n.z - z) < r,
    );
  for (const f of figures) {
    const npc = near(f.x, f.y, f.z, 0.75, false);
    if (npc)
      errors.push(`${f.group}/${f.clip} ${f.x}, ${f.z}: na drodze ${npc.id}`);
  }
  figures.forEach((a, i) => {
    for (const b of figures.slice(i + 1)) {
      if (Math.abs(a.y - b.y) > 0.9) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < 0.62)
        errors.push(`${a.group} i ${b.group}: ${r3(d)} m od siebie`);
      if (d < 3 && a.cast === b.cast)
        errors.push(`${a.group}: bliźniacy ${a.cast} ${r3(d)} m od siebie`);
    }
  });
  for (const l of lanes)
    l.points.forEach((a, i) => {
      const b = l.points[(i + 1) % l.points.length];
      if (a.stop?.hidden || b.stop?.hidden) return;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.ceil(length / 0.25));
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const [x, z] = [a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t];
        if (a.y === b.y) check(`trasa ${l.id}[${i}]`, x, a.y, z, 0.2);
        const npc = near(x, a.y + (b.y - a.y) * t, z, 0.95, true);
        if (npc)
          errors.push(
            `trasa ${l.id}[${i}]: ${npc.id} stoi przy ${r3(x)}, ${r3(z)}`,
          );
        for (const f of figures)
          if (
            Math.abs(f.y - (a.y + (b.y - a.y) * t)) < 1 &&
            Math.hypot(f.x - x, f.z - z) < 0.62
          )
            errors.push(
              `trasa ${l.id}[${i}] wchodzi w ${f.group}/${f.clip} przy ${r3(x)}, ${r3(z)}`,
            );
      }
    });
  return [...new Set(errors)];
}

/** `staged` to bryły dokładane z rozwojem ruchu: nikt nie może w nich stać na żadnym etapie. */
export function buildCrowd(L, staged = []) {
  kitchen();
  terrace();
  memorial();
  loading();
  camp();
  drill();
  headquarters();
  hospital();
  press();
  armory();
  station();
  idlers();
  routes();
  const walkers = lanes.flatMap(({ walkers: w }) => w);
  spread([...walkers, ...figures]);
  const members = lanes.flatMap((l) =>
    l.walkers.flatMap((w, i) =>
      w.team.map((m) =>
        Object.assign(m, {
          pool: m.cargo ? 'any' : w.pool,
          x: l.points[0].x + i * 9,
          z: l.points[0].z,
        }),
      ),
    ),
  );
  varyStances();
  castAll([...figures, ...members]);
  const errors = validate({ ...L, blocks: [...L.blocks, ...staged] });
  if (errors.length) {
    console.error(`Tłum: ${errors.length} błędów\n  ${errors.join('\n  ')}`);
    process.exitCode = 1;
  }
  const person = ({ cast, prop, scale, tint }) => ({
    cast,
    ...(prop && { prop }),
    scale,
    tint,
  });
  const out = {
    layoutId: L.id,
    casts: CASTS,
    figures: figures.map((f) => ({
      ...person(f),
      x: r3(f.x),
      y: r3(f.y),
      z: r3(f.z),
      yaw: f.yaw,
      clip: f.clip,
      group: f.group,
      from: f.from,
      ...(f.phase !== undefined && { phase: f.phase }),
    })),
    lanes: lanes.map(({ walkers: list, ...l }) => ({
      ...l,
      points: l.points.map((q) => ({ ...q, y: r3(q.y) })),
      walkers: list.map(({ from, at, clip, team }) => ({
        from,
        at: r3(at),
        clip,
        team: team.map(({ clip: own, cargo, dx, dy, dz, ...m }) => ({
          ...person(m),
          ...(own && { clip: own }),
          ...(cargo && { cargo }),
          ...(dx && { dx }),
          ...(dy && { dy }),
          ...(dz && { dz }),
        })),
      })),
    })),
  };
  const everyone = [
    ...out.figures,
    ...out.lanes.flatMap((l) =>
      l.walkers.flatMap((w) => w.team.map(() => ({ from: w.from }))),
    ),
  ];
  console.log(
    `crowd.json: ${[60, 160, 276, 384]
      .map(
        (h) =>
          `${everyone.filter(({ from }) => from <= h).length} osób przy ${h}`,
      )
      .join(', ')}`,
  );
  return out;
}
