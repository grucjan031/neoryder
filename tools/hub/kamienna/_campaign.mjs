// Ślady kampanii (`after`/`until`): rekwizyty i napisy po kolejnych misjach.
import { C, PI, Q, Y, dims } from './_kit.mjs';
import { NOOK } from './_forge.mjs';
import { BAR_FIRE } from './_rooms.mjs';
import { BEDS, BED_Z } from './_clinic.mjs';
import { LOCK, STORE } from './_shell.mjs';
import { CAGE } from './_store.mjs';

const text = (label, x, y, z, w, yaw, color, gate, extra = {}) => ({
  text: label,
  position: { x, y, z },
  size: { w, h: 0.32 },
  yaw,
  color,
  ...gate,
  ...extra,
});
/** Tablica misji (peron 1), ściana Bajta (serwerownia). */
const board = (label, y, w, color, gate, extra) =>
  text(label, -23.8, y, -12.68, w, 0, color, gate, extra);
const desk = (label, color, gate) =>
  text(label, 7, 3.05, 21.8, 2.5, PI, color, gate);
const span = (after, until) => ({
  ...(after && { after }),
  ...(until && { until }),
});
const M = {
  1: 'm01-maszty',
  2: 'm02-punkt-kontrolny',
  3: 'm03-list-przewozowy',
  4: 'm04-ladunek-klasy-k',
  5: 'm05-adiutant',
  6: 'm06-odlewnia',
  7: 'm07-nocny-dyzur',
  8: 'm08-kwarantanna',
  9: 'm09-brat',
  10: 'm10-archiwum',
  11: 'm11-nadajnik',
  12: 'm12-sluza',
  13: 'm13-kamerton',
  14: 'm14-palacz',
  15: 'm15-kamienna',
  16: 'm16-sala-monitorow',
  17: 'm17-przerwa-w-dostawie',
  18: 'm18-strojenie',
  19: 'm19-pion',
  20: 'm20-cisza',
};

/** Dary dla Kuriera: model, misja, miejsce w układzie `kz_kurier_nook` (x wzdłuż ściany, y, z od ściany). */
const GIFTS = [
  ['jar', M[2], 0.12, 1.217, 0.18],
  ['boots', M[5], -0.55, 0.046, 0.3],
  ['drawing', M[8], 0.46, 0.76, 0.02],
  ['headlamp', M[11], 0.38, 1.2, 0.17],
  ['mug', M[14], 0.66, 1.22, 0.18],
  ['socks', M[17], -0.17, 1.26, 0.13],
  ['bolt', M[20], 0.78, 1.33, 0.08],
];

/** Półki `kz_trophy_case` w skali 0,95 i środki obu gablot (`_forge.mjs`, `trophies`). */
const SHELF_Y = [0.43, 1.037, 1.642];
const CASE_X = [-32.3, -29.75];
/** Model, półka (0 = dolna), kolumna, gablota (0 = fabuła, 1 = zlecenia), warunek. */
const TROPHIES = [
  ['executor', 2, -1, 0, M[2]],
  ['brandt', 2, 0, 0, M[6]],
  ['lind', 2, 1, 0, M[13]],
  ['orbis', 1, -0.5, 0, M[14]],
  ['choir', 1, 0.5, 0, M[20]],
  ['z01', 2, -1, 1, 'z01-lewy-prad'],
  ['z02', 2, 0, 1, 'z02-nocny-przemial'],
  ['z03', 2, 1, 1, 'z03-karta-tymona'],
  ['z04', 1, -1, 1, 'z04-druga-kopia'],
  ['z05', 1, 0, 1, 'z05-bez-numeru'],
  ['z06', 1, 1, 1, 'z06-przed-switem'],
];

/** Wielka latarnia: wisi na suwnicy w Kuźni i rośnie z kampanią, a po M20 świeci nad kanałem. */
const LANTERN = { x: -40.4, y: 3.06, z: 0 };
/** Miejsce po finale: nisko nad wodą, pod świetlikiem tuż za bramą; z boku osi, żeby nie zasłonić mozaiki. */
const LANTERN_HALL = { x: -20, y: 1.5, z: -2.8 };
/** Spód części względem spodu całości (`LEVEL` w `kz_lantern.py`). */
const LANTERN_PARTS = [
  ['frame', 0.56, span(undefined, M[20])],
  ['base', 0, span(M[3], M[20])],
  ['crown', 1.93, span(M[6], M[20])],
  ['glass_a', 0.6, span(M[10], M[17])],
  ['glass_b', 0.6, span(M[13], M[15])],
  // Po obławie jedną szybę zastępuje blacha.
  ['glass_c', 0.6, span(M[15], M[17])],
  ['lit', 0.6, span(M[17], M[20])],
];

function lantern(layout, put) {
  const { x, y, z } = LANTERN;
  for (const [part, dy, gate] of LANTERN_PARTS)
    put(`kz_lantern_${part}`, x, y + dy, z, gate);
  const hall = LANTERN_HALL;
  put('kz_lantern_whole', hall.x, hall.y, hall.z, span(M[20]), { scale: 1.25 });
  for (const dy of [3.45, 8.98])
    put('kz_lantern_chain', hall.x, hall.y + dy, hall.z, span(M[20]));
  layout.lights.push({
    position: { x, y: y - 1, z },
    color: C.amber,
    intensity: 22,
    range: 9,
    visibleFrom: { x0: -50, x1: -31.5, z0: -9, z1: 9 },
    ...span(M[17], M[20]),
  });
  layout.lights.push({
    position: { x: hall.x, y: hall.y - 1.1, z: hall.z },
    color: C.amber,
    intensity: 30,
    range: 15,
    visibleFrom: { x0: -30.5, x1: 40, z0: -13.5, z1: 13.5 },
    ...span(M[20]),
  });
}

export function applyCampaign(layout) {
  layout.neonTexts.push(
    // Kreda na wierszu odlewni.
    text(
      'HUTY PRZEKREŚLONE',
      -23.8,
      3.22,
      -12.58,
      3.6,
      0,
      C.white,
      span(M[6]),
      {
        cross: true,
      },
    ),
    board('OBŁAWY · MAGAZYN 9', 1.9, 2.4, C.amber, span(M[2], M[6])),
    board('ŚLUZA → TRZY SKRZYDŁA', 1.9, 2.45, C.green, span(M[12], M[13])),
    board('ANTRESOLA · CISZEJ', 1.9, 2.6, C.white, span(M[13], M[15])),
    board('TABLICA PUSTA', 2.48, 2.2, C.white, span(M[20])),
    // Między szyldem magazynu a szafką: oba zasłaniałyby dłuższy napis.
    text(
      'Kampania ukończona — tryb wolny wkrótce',
      -23.95,
      2.12,
      -12.68,
      2.4,
      0,
      C.white,
      span(M[20]),
    ),
    desk('KARTA WIRSKIEJ · DOSTĘP', C.green, span(M[5], M[6])),
    desk('K-0 · KOPIA LOKALNA', C.white, span(M[10], M[11])),
    desk('ORBIS · STOPKLATKA', C.amber, span(M[11], M[16])),
    desk('CHÓR: 3 DNI', C.amber, span(M[16], M[17])),
    desk('BULWAR — ZACIEMNIENIE', C.green, span(M[17])),
    text('K-112', -12.3, 1.5, 20.96, 0.7, PI, C.violet, span(M[4], M[8])),
    text('UMOWA TYMONA', -46.6, 1.9, -8.75, 1.25, 0, C.white, span(M[7], M[9])),
    text(
      'MAGAZYN · KLUCZ U SZRONA',
      // Tymon siedzi za roletą zbrojowni; klucz ma tylko kapitan.
      (STORE.x0 + CAGE.x1) / 2,
      2.6,
      CAGE.z1 + 0.13,
      1.9,
      0,
      C.amber,
      span(M[9], M[15]),
    ),
    text(
      'DYŻURKA · DO ŚWITU',
      -21,
      2.5,
      18.96,
      2,
      PI,
      C.amber,
      span(M[14], M[15]),
    ),
  );
  const put = (model, x, y, z, gate, extra = {}) =>
    layout.decor.push({ model, position: { x, y, z }, ...extra, ...gate });
  for (const [model, after, along, y, out] of GIFTS)
    put(`kz_gift_${model}`, NOOK.x + out, y, NOOK.z - along, span(after), {
      yaw: Q,
    });
  // Gabloty w śluzie: pamiątki o tych samych warunkach co panel trofeów (`trophies.json`). Medale za czas są tylko w panelu.
  for (const [model, shelf, column, side, after] of TROPHIES)
    put(
      `kz_trophy_${model}`,
      CASE_X[side] + column * 0.62,
      SHELF_Y[shelf],
      LOCK.z0 + 0.5,
      { after },
      { scale: 1.3 },
    );
  lantern(layout, put);
  // Meble po misjach mają kolizję, więc są blokami; `yaw` to wielokrotność 90°.
  const solids = [];
  const stand = (model, x, z, gate, yaw = 0) => {
    const { w, h, d } = dims(model);
    const turned = Math.abs(Math.sin(yaw)) > 0.7;
    const r = (n) => Math.round(n * 1000) / 1000;
    solids.push({
      size: { x: r(turned ? d : w), y: r(h), z: r(turned ? w : d) },
      position: { x, y: r(h / 2), z },
      model,
      material: 'metal',
      ...(yaw && { yaw: Math.round(yaw * 1e4) / 1e4 }),
      ...gate,
    });
  };
  stand('kz_loot_crates', -19.4, -12.4, span(M[3]));
  stand('kz_holo_table', 5, 21.3, span(M[16]), PI);
  stand('kz_capacitor_bank', 5.4, 20.4, span(M[17]));
  // Latarnik postawił lampę na stole.
  put('kz_lamplighter_lamp', 4.7, 1.05, 21.4, span(M[17], M[20]));
  stand('kz_mira_table', -48.1, -4.8, span(M[18]), Q);
  put('kz_capacitor_cell', -35, 0, 7.9, span(M[19]));
  put('kz_bar_stool', -9.4, 0, -18.8, span(M[8], M[19]));
  // Prycze lecznicy: po drugiej dyżuruje Ida, po Kamertonie robi się ciasno.
  const patient = (i, gate) =>
    put('kz_clinic_patient', BEDS[i], 0.55, BED_Z, gate, { yaw: PI });
  patient(0, span(undefined, M[20]));
  patient(1, span(M[13], M[19]));
  patient(2, span(M[13], M[17]));
  put('kz_home_door', 16.95, 0, -9.4, span(M[15]), { yaw: 1.1 });
  layout.panels.push({
    kind: 'screen',
    texture: 'screen_comms',
    position: { x: -45.2, y: 2, z: -8.75 },
    size: { w: 0.9, h: 0.54 },
    yaw: 0,
    after: M[1],
  });
  // Uchodźcy z M13 śpią na polówkach pod schodami peronu 2.
  const cot = (z) => ({
    size: { x: 1.9, y: 0.49, z: 0.8 },
    position: { x: 22.6, y: 0.245, z },
    model: 'kz_field_cot',
    material: 'metal',
    ...span(M[13], M[15]),
  });
  layout.campaignFurniture = [
    {
      size: { x: 3.6, y: 1.1, z: 1.4 },
      position: { x: -10, y: Y.flood + 0.35, z: -3.4 },
      model: 'kz_rowboat',
      material: 'wood',
      ...span(M[15]),
    },
    cot(12.4),
    cot(11.1),
    ...solids,
  ];
  const npc = (id) => layout.npcs.find((n) => n.id === id);
  npc('szron').campaignPositions = [
    { after: M[6], position: { x: -21.4, z: -11.6 }, rotationDeg: 20 },
  ];
  npc('tomasz').until = M[14];
  // Beczka Tomasza gaśnie po M15 (zostaje migająca lampa) i płonie znowu w epilogu.
  const barrel = ({ position: p }) => p.x === BAR_FIRE.x && p.z === BAR_FIRE.z;
  const fire = layout.fires.find(barrel);
  layout.fires.push({ ...fire, after: M[20] });
  fire.until = M[15];
  const lamp = layout.lights.find(barrel);
  layout.lights.push({ ...lamp, after: M[20] });
  lamp.flicker = { pattern: 'fail', strength: 0.25, periodS: 1.3 };
  lamp.until = M[20];
  return layout;
}
