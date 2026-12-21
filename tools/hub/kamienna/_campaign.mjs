// Ślady kampanii (`after`/`until`): rekwizyty i napisy po kolejnych misjach.
import { C, PI, Y } from './_kit.mjs';
import { BAR_FIRE } from './_rooms.mjs';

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
  text(label, 7.2, 3.05, 21.93, 2.5, PI, color, gate);
const span = (after, until) => ({ after, ...(until && { until }) });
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

export function applyCampaign(layout) {
  layout.neonTexts.push(
    board('HUTY PRZEKREŚLONE', 3.39, 4.7, C.white, span(M[6]), { cross: true }),
    board('OBŁAWY · MAGAZYN 9', 1.9, 2.4, C.amber, span(M[2], M[6])),
    board('ŚLUZA → TRZY SKRZYDŁA', 1.9, 2.45, C.green, span(M[12], M[13])),
    board('ANTRESOLA · CISZEJ', 1.9, 2.6, C.white, span(M[13], M[15])),
    board('TABLICA PUSTA', 2.66, 2.2, C.white, span(M[20])),
    board(
      'Kampania ukończona — tryb wolny wkrótce',
      2.3,
      5.2,
      C.white,
      span(M[20]),
    ),
    desk('KARTA WIRSKIEJ · DOSTĘP', C.green, span(M[5], M[6])),
    desk('K-0 · KOPIA LOKALNA', C.white, span(M[10], M[11])),
    desk('ORBIS · STOPKLATKA', C.amber, span(M[11], M[16])),
    desk('CHÓR: 3 DNI', C.amber, span(M[16], M[17])),
    desk('BULWAR — ZACIEMNIENIE', C.green, span(M[17])),
    text('UMOWA TYMONA', -46.6, 1.9, -8.96, 1.25, 0, C.white, span(M[7], M[9])),
    text(
      'MAGAZYN · KLUCZ U SZRONA',
      20.6,
      2.5,
      -12.96,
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
  put('city_crates', -26.4, 0, -12, span(M[3]), { yaw: 0.3, scale: 0.6 });
  put('city_crates', -25.6, 0, -12.4, span(M[3]), { yaw: -0.2, scale: 0.4 });
  put('lab_briefing_holotable', 5, 0, 21.3, span(M[16]), { scale: 0.42 });
  put('fus_capacitor_bank', 5.4, 0, 20.4, span(M[17]), { scale: 0.35 });
  put('city_street_lamp', 4.7, 0, 21.8, span(M[17], M[20]), { scale: 0.35 });
  put('bw_stn_bar_table', -47.6, 0, -4.8, span(M[18]));
  put('fus_capacitor_bank', -35, 0.6, 7.9, span(M[19]), { scale: 0.09 });
  put('res_bar_stool', -9.4, 0, -18.8, span(M[8], M[19]));
  put('bw_treatment_bed', 20.9, 0, -9.6, span(M[4], M[15]));
  put('city_door', 16.95, 0, -9.4, span(M[15]), { yaw: 1.1 });
  layout.panels.push({
    kind: 'screen',
    texture: 'screen_comms',
    position: { x: -45.2, y: 2, z: -8.96 },
    size: { w: 0.9, h: 0.54 },
    yaw: 0,
    after: M[1],
  });
  const bunk = (x) => ({
    size: { x: 2.08, y: 1.94, z: 0.92 },
    position: { x, y: Y.gallery + 0.97, z: -12.3 },
    model: 'met_bunk_bed',
    material: 'metal',
    ...span(M[13], M[15]),
  });
  layout.campaignFurniture = [
    {
      size: { x: 3.6, y: 1.5, z: 1.4 },
      position: { x: -10, y: Y.flood + 0.59, z: -3.4 },
      model: 'met_rowboat',
      material: 'wood',
      ...span(M[15]),
    },
    {
      size: { x: 0.84, y: 0.64, z: 2 },
      position: { x: 20.9, y: 0.32, z: -9.6 },
      material: 'metal',
      visible: false,
      ...span(M[4], M[15]),
    },
    bunk(19.4),
    bunk(21.9),
  ];
  const npc = (id) => layout.npcs.find((n) => n.id === id);
  npc('szron').campaignPositions = [
    { after: M[6], position: { x: -21.4, z: -11.6 }, rotationDeg: 240 },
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
