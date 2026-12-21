// Ślady kampanii w kryjówce (warunki `after`/`until`): rekwizyty, napisy i zmiany po kolejnych misjach.
// Generator dokłada je do układu — bez tego pliku przebudowa kasowałaby ślady wszystkich misji.

import { Y } from './_kit.mjs';
import { HALL_BOX, WATER_DRIPS } from './_hall.mjs';

/** Na początku list (kolejność jak w dotychczasowych danych). */
const FIRST = {
  panels: [],
  neonTexts: [
    {
      text: 'BULWAR — ZACIEMNIENIE',
      position: {
        x: 14.2,
        y: 2.06,
        z: 14.042,
      },
      size: {
        w: 2.4,
        h: 0.3,
      },
      yaw: 0,
      color: '#6dff4a',
      after: 'm17-przerwa-w-dostawie',
    },
    {
      text: 'CHÓR: 3 DNI',
      position: {
        x: 14.2,
        y: 1.6,
        z: 14.042,
      },
      size: {
        w: 1.46,
        h: 0.3,
      },
      yaw: 0,
      color: '#ffae1a',
      after: 'm16-sala-monitorow',
    },
  ],
  decor: [
    {
      model: 'fus_capacitor_bank',
      position: {
        x: 12.5,
        y: 0.48,
        z: 24.9,
      },
      scale: 0.09,
      after: 'm19-pion',
    },
    {
      model: 'bw_stn_bar_table',
      position: {
        x: -13,
        y: 0,
        z: -4.5,
      },
      scale: 1,
      after: 'm18-strojenie',
    },
    {
      model: 'fus_capacitor_bank',
      position: {
        x: 15.95,
        y: 0,
        z: 14.6,
      },
      scale: 0.35,
      after: 'm17-przerwa-w-dostawie',
    },
    {
      model: 'city_street_lamp',
      position: {
        x: 15.1,
        y: 0,
        z: 14.6,
      },
      scale: 0.35,
      after: 'm17-przerwa-w-dostawie',
      until: 'm20-cisza',
    },
    {
      model: 'lab_briefing_holotable',
      position: {
        x: 14.2,
        y: 0.76,
        z: 14.6,
      },
      scale: 0.42,
      after: 'm16-sala-monitorow',
    },
  ],
  setPieces: [],
};

/** Na końcu list. */
const LAST = {
  panels: [
    {
      kind: 'screen',
      texture: 'screen_news',
      position: {
        x: 14.2,
        y: 1.6,
        z: 14.044,
      },
      size: {
        w: 1.6,
        h: 0.9,
      },
      yaw: 0,
      after: 'm11-nadajnik',
      until: 'm16-sala-monitorow',
    },
    {
      kind: 'screen',
      texture: 'screen_comms',
      position: {
        x: -10.8,
        y: 1.48,
        z: -3.27,
      },
      size: {
        w: 0.76,
        h: 0.46,
      },
      yaw: 3.1416,
      after: 'm01-maszty',
    },
  ],
  neonTexts: [
    {
      text: 'TABLICA PUSTA',
      position: {
        x: -4,
        y: 2.66,
        z: -12.64,
      },
      size: {
        w: 2.2,
        h: 0.26,
      },
      yaw: 2.2,
      color: '#fff1d6',
      after: 'm20-cisza',
    },
    {
      text: 'Kampania ukończona — tryb wolny wkrótce',
      position: {
        x: -4,
        y: 2.34,
        z: -12.64,
      },
      size: {
        w: 5.2,
        h: 0.24,
      },
      yaw: 5.2,
      color: '#fff1d6',
      after: 'm20-cisza',
    },
    {
      text: 'OBŁAWY · MAGAZYN 9',
      position: {
        x: -4,
        y: 1.9,
        z: -12.68,
      },
      yaw: 0,
      size: {
        w: 2.4,
        h: 0.32,
      },
      color: '#ffae1a',
      after: 'm02-punkt-kontrolny',
      until: 'm06-odlewnia',
    },
    {
      text: 'KARTA WIRSKIEJ · DOSTĘP',
      position: {
        x: 15,
        y: 2.32,
        z: 14.05,
      },
      yaw: 0,
      size: {
        w: 2.5,
        h: 0.32,
      },
      color: '#6dff4a',
      after: 'm05-adiutant',
      until: 'm06-odlewnia',
    },
    {
      text: 'UMOWA TYMONA',
      position: {
        x: -13,
        y: 1.4,
        z: -6.03,
      },
      yaw: 3.141592653589793,
      size: {
        w: 1.25,
        h: 0.28,
      },
      color: '#fff1d6',
      after: 'm07-nocny-dyzur',
      until: 'm09-brat',
    },
    {
      text: 'MAGAZYN · KLUCZ U SZRONA',
      position: {
        x: -26.6,
        y: 1.95,
        z: -12.9,
      },
      yaw: 0,
      size: {
        w: 1.9,
        h: 0.32,
      },
      color: '#ffae1a',
      after: 'm09-brat',
      until: 'm15-kamienna',
    },
    {
      text: 'K-0 · KOPIA LOKALNA',
      position: {
        x: 15,
        y: 2.32,
        z: 14.05,
      },
      yaw: 0,
      size: {
        w: 2.5,
        h: 0.32,
      },
      color: '#fff1d6',
      after: 'm10-archiwum',
      until: 'm11-nadajnik',
    },
    {
      text: 'ORBIS · STOPKLATKA',
      position: {
        x: 15,
        y: 2.32,
        z: 14.05,
      },
      yaw: 0,
      size: {
        w: 2.5,
        h: 0.32,
      },
      color: '#ffae1a',
      after: 'm11-nadajnik',
      until: 'm16-sala-monitorow',
    },
    {
      text: 'ŚLUZA → TRZY SKRZYDŁA',
      position: {
        x: -4,
        y: 1.9,
        z: -12.68,
      },
      yaw: 0,
      size: {
        w: 2.45,
        h: 0.32,
      },
      color: '#6dff4a',
      after: 'm12-sluza',
      until: 'm13-kamerton',
    },
    {
      text: 'DYŻURKA · DO ŚWITU',
      position: {
        x: -10.65,
        y: 2.74,
        z: 31.92,
      },
      yaw: 3.141592653589793,
      size: {
        w: 2,
        h: 0.32,
      },
      color: '#ffae1a',
      after: 'm14-palacz',
      until: 'm15-kamienna',
    },
    {
      text: 'ANTRESOLA · CISZEJ',
      position: {
        x: -4,
        y: 1.9,
        z: -12.68,
      },
      yaw: 0,
      size: {
        w: 2.6,
        h: 0.36,
      },
      color: '#fff1d6',
      after: 'm13-kamerton',
      until: 'm15-kamienna',
    },
  ],
  decor: [
    {
      model: 'city_door',
      position: {
        x: -22,
        y: 0,
        z: -12.5,
      },
      yaw: 1.1,
      after: 'm15-kamienna',
    },
    {
      model: 'bw_treatment_bed',
      position: {
        x: 15.2,
        y: 0,
        z: 22.8,
      },
      after: 'm04-ladunek-klasy-k',
      until: 'm15-kamienna',
    },
    {
      model: 'res_bar_stool',
      position: {
        x: -8.8,
        y: 0,
        z: 21.8,
      },
      after: 'm08-kwarantanna',
      until: 'm19-pion',
    },
  ],
  setPieces: [
    {
      kind: 'waterSurface',
      position: { x: 0, y: Y.flood, z: 0 },
      size: { x: 92, z: 12 },
      reflectBox: HALL_BOX,
      drips: WATER_DRIPS.map(([x, z]) => ({ x, y: Y.flood, z })),
      after: 'm15-kamienna',
    },
  ],
};

/** Meble z kolizją stawiane po misjach (galeria G1-N). */
const FURNITURE = [
  {
    size: { x: 3.6, y: 1.5, z: 1.4 },
    position: { x: 3.2, y: Y.flood - 0.16 + 0.75, z: 3.4 },
    model: 'met_rowboat',
    material: 'wood',
    after: 'm15-kamienna',
  },
  {
    size: {
      x: 2.08,
      y: 1.94,
      z: 0.92,
    },
    position: {
      x: 15,
      y: 6.47,
      z: -11.85,
    },
    model: 'met_bunk_bed',
    material: 'metal',
    after: 'm13-kamerton',
    until: 'm15-kamienna',
  },
  {
    size: {
      x: 2.08,
      y: 1.94,
      z: 0.92,
    },
    position: {
      x: 18,
      y: 6.47,
      z: -11.85,
    },
    model: 'met_bunk_bed',
    material: 'metal',
    after: 'm13-kamerton',
    until: 'm15-kamienna',
  },
  {
    size: {
      x: 0.84,
      y: 0.64,
      z: 2,
    },
    position: {
      x: 15.2,
      y: 0.32,
      z: 22.8,
    },
    material: 'metal',
    visible: false,
    after: 'm04-ladunek-klasy-k',
    until: 'm15-kamienna',
  },
];

const FINALE = 'm20-cisza';

export function applyCampaign(layout) {
  for (const [key, items] of Object.entries(FIRST))
    layout[key].unshift(...items);
  for (const [key, items] of Object.entries(LAST)) layout[key].push(...items);
  // Nowe napisy zawsze na końcu: nakładka angielska (i18n/en/hub/hideout.json) dopasowuje je po indeksie.
  layout.neonTexts.push({
    text: 'OSTATNI KURS',
    position: { x: 3.97, y: 3.45, z: 19.5 },
    size: { w: 3.2, h: 0.5 },
    yaw: -1.5708,
    color: '#8a5cff',
  });
  layout.campaignFurniture = FURNITURE;
  const npc = (id) => layout.npcs.find((n) => n.id === id);
  npc('wolan').campaignPositions = [
    { after: 'm19-pion', position: { x: 11.5, z: 24.5 }, rotationDeg: 90 },
  ];
  npc('tomasz').until = 'm14-palacz';
  // Beczka Tomasza w barze: gaśnie po M15, w epilogu płonie znowu (do tego czasu świeci lampa awaryjna).
  const barrel = ({ position: p }) => p.x === -10 && p.z === 21.5;
  const fire = layout.fires.find(barrel);
  layout.fires.push({ ...fire, after: FINALE });
  fire.until = 'm15-kamienna';
  const lamp = layout.lights.find(barrel);
  lamp.until = FINALE;
  layout.lights.splice(layout.lights.indexOf(lamp), 0, {
    position: { ...lamp.position },
    color: '#fff1d6',
    intensity: 2,
    range: 7,
    after: FINALE,
  });
  return layout;
}
