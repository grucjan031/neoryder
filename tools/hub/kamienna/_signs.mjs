/**
 * Wygląd szyldów kryjówki: rodzaj, piktogram i zawieszenie dla każdego napisu
 * (rodzaje: `src/world/hubSignSchema.ts`). Brak wpisu przerywa generowanie, żeby nowy napis nie został bez wyglądu.
 */
const GALLERY_ROD_M = 0.14;

/** Stacje dostają szyld większy niż drzwi pomieszczeń: czytelny z drugiego końca Kuźni i hali. */
const STATIONS = {
  workshop: {
    style: 'channel',
    icon: 'gear',
    size: { w: 3, h: 0.66 },
    y: 3.74,
    hangM: GALLERY_ROD_M,
  },
  equipment: {
    style: 'stencil',
    icon: 'pack',
    size: { w: 2.9, h: 0.62 },
    y: 3.7,
    hangM: 0.2,
  },
  upgrades: {
    style: 'blueprint',
    icon: 'crane',
    size: { w: 3, h: 0.66 },
    y: 3.74,
    hangM: GALLERY_ROD_M,
  },
  talents: {
    style: 'tube',
    icon: 'tree',
    size: { w: 2.8, h: 0.7 },
    // Na balustradzie galerii obok fotela: na jego osi szyld zasłaniały pierścień i ramię zabiegowe.
    x: -40.5,
    y: 5,
  },
  trophies: { style: 'marquee', icon: 'cup', size: { w: 2.5, h: 0.64 }, y: 3 },
  missions: {
    style: 'lightbox',
    icon: 'pin',
    size: { w: 2.5, h: 0.7 },
    y: 4.8,
  },
  arena: { style: 'letters', icon: 'target', size: { w: 3, h: 0.7 }, y: 3 },
  mentor: { style: 'tube', icon: 'fork', size: { w: 2.4, h: 0.52 }, y: 2.66 },
};

const led = { style: 'led' };
const TEXTS = {
  'OSTATNI KURS': { style: 'tube', icon: 'glass' },
  KAMIENNA: { style: 'letters', icon: 'tram' },
  'NA ANTENIE': { style: 'lightbox', icon: 'mic' },
  'NIT W RURZE': { style: 'enamel' },
  'WRÓĆCIE DO NAS': { style: 'paint' },
  LECZNICA: { style: 'lightbox', icon: 'cross' },
  MAGAZYN: { style: 'stencil', icon: 'crate' },
  ŻYWNOŚĆ: { style: 'enamel', icon: 'can' },
  CZĘŚCI: { style: 'enamel', icon: 'nut' },
  WODA: { style: 'enamel', icon: 'drop' },
  1: { style: 'enamel' },
  2: { style: 'enamel' },
  3: { style: 'enamel' },
  4: { style: 'enamel' },
  5: { style: 'enamel' },
  SYPIALNIA: { style: 'tube', icon: 'bed' },
  STROICIEL: { style: 'tube', icon: 'fork' },
  '← STROICIEL': { style: 'enamel' },
  POCZTA: { style: 'enamel', icon: 'letter' },
  KRONIKA: { style: 'enamel', icon: 'book' },
  'HUTY PRZEKREŚLONE': { style: 'paint' },
  'OBŁAWY · MAGAZYN 9': led,
  'ŚLUZA → TRZY SKRZYDŁA': led,
  'ANTRESOLA · CISZEJ': led,
  'TABLICA PUSTA': led,
  'Kampania ukończona — tryb wolny wkrótce': led,
  'KARTA WIRSKIEJ · DOSTĘP': led,
  'K-0 · KOPIA LOKALNA': led,
  'ORBIS · STOPKLATKA': led,
  'CHÓR: 3 DNI': led,
  'BULWAR — ZACIEMNIENIE': led,
  'K-112': { style: 'enamel' },
  'UMOWA TYMONA': { style: 'enamel' },
  'MAGAZYN · KLUCZ U SZRONA': { style: 'enamel' },
  'DYŻURKA · DO ŚWITU': { style: 'enamel' },
  'ŚLUZA I PERONY ↑': { style: 'lightbox', icon: 'exit' },
  SZPITAL: { style: 'lightbox', icon: 'cross' },
  DRUKARNIA: { style: 'lightbox', icon: 'book' },
  ZBROJOWNIA: { style: 'stencil', icon: 'shield' },
  'KAMIENNA DOLNA': { style: 'enamel', icon: 'tram' },
  'KUŹNIA ↑': { style: 'enamel', icon: 'gear' },
  KUCHNIA: { style: 'lightbox', icon: 'pot' },
  PRALNIA: { style: 'lightbox', icon: 'shirt' },
  SZTAB: { style: 'channel', icon: 'star' },
  'ODDAJ CZYSTĄ': { style: 'paint', icon: 'shield' },
  'WYJŚCIE NA AKCJE': { style: 'lightbox', icon: 'exit' },
  'SALA OPERACYJNA': { style: 'enamel', icon: 'cross' },
  // Skrzydło zachodnie i napisy, które rosną z ruchem (`expansion.json`).
  // Między dwiema lampami bramy: szerszy napis chował się za nimi.
  'KAMIENNA · POZIOM {level}': {
    style: 'letters',
    icon: 'bolt',
    size: { w: 3.1, h: 0.5 },
  },
  'SKRZYDŁO ZACHODNIE': { style: 'enamel', icon: 'exit' },
  'DO ZAGOSPODAROWANIA': led,
  'GRUPA HAKERSKA': { style: 'lightbox', icon: 'chip' },
  'PIRACKIE RADIO': { style: 'tube', icon: 'mic' },
  'GŁOS KAMIENNEJ': { style: 'tube', icon: 'mic' },
  'KOPALNIA NOX': { style: 'channel', icon: 'pick' },
  'GNIAZDO DRONÓW': { style: 'stencil', icon: 'drone' },
  'GIEŁDA SEKRETÓW': { style: 'tube', icon: 'eye' },
  PRZEMYTNICY: { style: 'stencil', icon: 'crate' },
  'TWIERDZA KAMIENNA': { style: 'letters', icon: 'shield' },
  'NICZEGO NAM NIE ZABRAKNIE': { style: 'paint' },
  'JEST NAS {people}': led,
  'KAMIENNA STOI': { style: 'letters', icon: 'bolt' },
};

/** Napisy z miejscem na większy szyld albo z innym zawieszeniem niż ściana. */
const PLACES = [
  // Pod galerią Kuźni, nad wejściem na dół: jak szyldy stacji obok.
  {
    text: 'KAMIENNA DOLNA',
    x: -47.2,
    y: 3.75,
    look: {
      style: 'lightbox',
      icon: 'tram',
      size: { w: 3.6, h: 0.6 },
      hangM: 0.16,
    },
  },
  // Główne wejście na dolny poziom.
  {
    text: 'KAMIENNA DOLNA',
    x: -47.2,
    y: 5.35,
    look: { style: 'letters', icon: 'tram' },
  },
  { text: 'KUCHNIA', x: -55, y: -0.95, look: { hangM: 0.12 } },
  { text: 'PRALNIA', x: -39.2, y: -0.95, look: { hangM: 0.14 } },
];

const dress = (sign, { x, y, ...look }) => {
  Object.assign(sign, look);
  if (x !== undefined) sign.position.x = x;
  if (y !== undefined) sign.position.y = y;
};

export function dressSigns(layout, pieces = []) {
  for (const { id, sign } of layout.stations ?? [])
    if (sign) {
      if (!STATIONS[id]) throw new Error(`Szyld stacji „${id}” bez wyglądu.`);
      dress(sign, structuredClone(STATIONS[id]));
    }
  for (const { neonTexts } of [layout, ...pieces])
    for (const neon of neonTexts ?? []) {
      const look = TEXTS[neon.text];
      if (!look) throw new Error(`Napis „${neon.text}” bez wyglądu szyldu.`);
      dress(neon, look);
      const own = PLACES.find(
        ({ text, x, y }) =>
          text === neon.text &&
          Math.abs(neon.position.x - x) < 0.05 &&
          Math.abs(neon.position.y - y) < 0.05,
      );
      if (own) dress(neon, own.look);
    }
}
