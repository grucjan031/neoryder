// Życie kryjówki: stacje gry, 23 NPC (§4), rekwizyty interaktywne, strefy planu stacji, kot i szczury.
import {
  C,
  PI,
  Q,
  SEAT,
  Y,
  box,
  decal,
  decor,
  furn,
  light,
  mblock,
  neonText,
  panel,
  pt,
} from './_kit.mjs';
import { CARS, FIRE, FIRE_SEATS, TRAIN_Z } from './_hall.mjs';
import { ROOMS } from './_wings.mjs';

const seated = (id, x, z, rotationDeg, rest = {}) => ({
  id,
  position: pt(x, z, 0),
  rotationDeg,
  ...rest,
  seat: SEAT,
});

export function buildStations(L) {
  // Misje: stół operacyjny Szrona pod kładką, nad nim tablica odjazdów i zegar.
  mblock(L, 'met_drafting_table', -4, 0, -10.9, 2.2, 1.48, 1.26, {
    material: 'metal',
  });
  box(L, -4.3, -3.7, 1.48, 1.52, -10.7, -10.45, 'metal', { interactive: true });
  decor(L, 'met_departure_board', -4, 2.6, -12.86, 0, { scale: 0.8 });
  L.setPieces.push({
    kind: 'departureBoard',
    position: { x: -4, y: 3.4, z: -12.7 },
    size: { w: 6, h: 1.4 },
    yaw: 0,
    rows: [
      'M01 MASZTY        PERON 1',
      'M03 LIST PRZEWOZ. PERON 2',
      'M06 ODLEWNIA      PERON 1',
      'ZAJEZDNIA         ODWOLANY',
    ],
  });
  box(L, -4.1, -3.9, 4.0, 5.2, 10.3, 10.5, 'metal');
  decor(L, 'met_station_clock', -4, 4.0, 10.32, PI);
  // Warianty kampanii: przekreślone huty na tablicy (po M06), skrzynie z listu przewozowego (po M03).
  neonText(L, 'HUTY PRZEKREŚLONE', -4, 3.4, -12.68, 6, 1.4, 0, C.white, {
    after: 'm06-odlewnia',
    cross: true,
  });
  decor(L, 'city_crates', -6.4, 0, -12.1, 0.3, {
    scale: 0.6,
    after: 'm03-list-przewozowy',
  });
  decor(L, 'city_crates', -5.4, 0, -12.4, -0.2, {
    scale: 0.4,
    after: 'm03-list-przewozowy',
  });
  // Warsztat: wagon 2, stół i akcent zbudowane w `_hall.mjs`.
  const mira = CARS[1].x;
  const z1 = TRAIN_Z + 1.4;
  L.stations.push(
    {
      id: 'workshop',
      focus: {
        position: { x: mira, y: 0.6, z: z1 - 0.48 },
        size: { x: 2.4, y: 1.2, z: 0.9 },
      },
      position: pt(mira, TRAIN_Z - 0.1),
      radius: 1,
      label: 'WARSZTAT',
      sign: {
        position: { x: mira, y: 2.62, z: TRAIN_Z - 1.45 },
        size: { w: 2.2, h: 0.45 },
        yaw: PI,
        color: C.green,
      },
    },
    {
      id: 'missions',
      focus: {
        position: { x: -4, y: 1.0, z: -10.9 },
        size: { x: 2.6, y: 2.0, z: 1.6 },
      },
      position: pt(-4, -9),
      radius: 1.3,
      label: 'MISJE',
      sign: {
        position: { x: -4, y: 4.65, z: -12.95 },
        size: { w: 2.4, h: 0.5 },
        yaw: 0,
        color: C.amber,
      },
    },
    {
      id: 'talents',
      focus: {
        position: { x: 10, y: 1.2, z: 25.6 },
        size: { x: 2.2, y: 2.4, z: 0.9 },
      },
      position: pt(10, 24),
      radius: 1.1,
      label: 'TALENTY',
      sign: {
        position: { x: 10, y: 3.1, z: 25.93 },
        size: { w: 2.4, h: 0.55 },
        yaw: PI,
        color: C.violet,
      },
    },
    {
      id: 'arena',
      focus: {
        position: { x: 39.6, y: 0.8, z: -11.6 },
        size: { x: 0.9, y: 1.6, z: 1.8 },
      },
      position: pt(37.7, -11.6),
      radius: 1.1,
      label: 'POLIGON',
      sign: {
        position: { x: 39.98, y: 3.0, z: -11.6 },
        size: { w: 2.6, h: 0.6 },
        yaw: -Q,
        color: C.blue,
      },
    },
  );
  // Terminal poligonu przy ścianie czołowej E.
  box(L, 39.2, 40, 0, 1.6, -12.4, -10.8, 'metal');
  box(L, 39.14, 39.2, 0.9, 1.4, -11.9, -11.3, 'metal', { interactive: true });
  panel(L, 'screen', 'screen_status', 39.98, 2.0, -9.6, 1.2, 0.6, -Q);
  light(L, 37.5, 4.2, -10.5, C.blue, 1.8, 9, {
    flicker: { pattern: 'buzz', strength: 0.08, periodS: 0.3 },
  });
  // Stół misji: światło bursztynowe.
  light(L, -4, 4.4, -9.6, C.amber, 2.1, 9);
  // Warsztat: lampka w wagonie.
  light(L, mira, 1.9, TRAIN_Z, C.green, 1.6, 7);
  buildTrophyWall(L);
}

// Ściana trofeów: wschodnia ściana czołowa peronu P2 (x 40, z 7…12), ślepy koniec poza ścieżkami i stanowiskami.
// Stacja `trophies` otwiera panel pamiątek; ściana w świecie to oprawa (pamiątki pokazuje panel).
function buildTrophyWall(L) {
  const z = 9.5;
  // Dwie przeszklone gabloty przy ścianie, na wieńcu listwa interakcji.
  for (const dz of [-1.2, 1.2])
    furn(L, 'res_trophy_case_tall', 39.56, 0, z + dz, -Q);
  box(L, 39.3, 39.7, 2.4, 2.48, z - 0.5, z + 0.5, 'metal', {
    interactive: true,
  });
  L.stations.push({
    id: 'trophies',
    focus: {
      position: { x: 39.5, y: 1.6, z },
      size: { x: 0.95, y: 2.2, z: 4.6 },
    },
    position: pt(38.2, z),
    radius: 1.2,
    label: 'TROFEA',
    sign: {
      position: { x: 39.98, y: 3.25, z },
      size: { w: 2.2, h: 0.4 },
      yaw: -Q,
      color: C.white,
    },
  });
}

export function buildProps(L) {
  // Poligon: manekiny pod schodami i stół z bronią przy ścianie czołowej.
  furn(L, 'met_training_dummy', 29.6, 0, -10.4, Q);
  furn(L, 'met_training_dummy', 29.6, 0, -8.7, Q);
  furn(L, 'met_weapon_bench', 39.52, 0, -7.75, -Q);
  // Worek treningowy na bramownicy przy stacji poligonu.
  box(L, 31.45, 31.75, 0, 5.0, -9.05, -8.75, 'metal');
  box(L, 34.25, 34.55, 0, 5.0, -9.05, -8.75, 'metal');
  box(L, 31.45, 34.55, 5.0, 5.3, -9.1, -8.7, 'hivis');
  // Kanapa na P2 przy spawnie.
  // x −0,3…2,5: obok kiosku (x 4,45…7,55), bez nachodzenia.
  furn(L, 'met_booth_sofa', 1.1, 0, 12.0, PI, { h: 0.45 });
  furn(L, 'met_crate_seat', 0.9, 0, 10.5, 0.1, {
    h: 0.48,
    scale: 0.95,
    solid: false,
  });
  // Szafa grająca: blok w `_wings.mjs` (S2).
  L.props.push(
    {
      id: 'jukebox',
      kind: 'jukebox',
      label: 'Przełącz utwór',
      focus: {
        position: { x: -13.07, y: 0.9, z: 18.0 },
        size: { x: 0.65, y: 1.8, z: 0.9 },
      },
    },
    {
      id: 'noodles',
      kind: 'noodles',
      label: 'Zjedz miskę',
      focus: {
        position: { x: -26, y: 1.15, z: -27.0 },
        size: { x: 3.4, y: 0.4, z: 0.85 },
      },
    },
    {
      id: 'radio',
      kind: 'radio',
      label: 'Włącz / wyłącz audycję',
      focus: {
        position: { x: 5.35, y: 1.17, z: -27.45 },
        size: { x: 0.85, y: 0.45, z: 0.58 },
      },
    },
    {
      id: 'bag',
      kind: 'bag',
      label: 'Uderz w worek',
      focus: {
        position: { x: 33, y: 2.1, z: -8.9 },
        size: { x: 0.6, y: 1.8, z: 0.6 },
      },
    },
    {
      id: 'seat_platform_couch',
      kind: 'seat',
      label: 'Usiądź',
      focus: {
        position: { x: 1.1, y: 0.6, z: 11.8 },
        size: { x: 1.2, y: 0.9, z: 0.9 },
      },
      sit: { position: { x: 1.1, y: 1.15, z: 11.95 }, yawDeg: 0 },
    },
    {
      id: 'seat_canteen_bench',
      kind: 'seat',
      label: 'Usiądź',
      focus: {
        position: { x: -23.6, y: 0.4, z: -23.35 },
        size: { x: 1, y: 0.8, z: 0.56 },
      },
      sit: { position: { x: -23.6, y: 1.15, z: -23.25 }, yawDeg: 0 },
    },
    {
      id: 'seat_bar_stool',
      kind: 'seat',
      label: 'Usiądź',
      focus: {
        position: { x: 0.3, y: 0.3, z: 21.6 },
        size: { x: 0.5, y: 0.6, z: 0.5 },
      },
      sit: { position: { x: 0.3, y: 1.15, z: 21.6 }, yawDeg: -90 },
    },
    {
      id: 'seat_bunk_edge',
      kind: 'seat',
      label: 'Usiądź',
      focus: {
        position: { x: -16, y: 0.4, z: -29.2 },
        size: { x: 1.6, y: 0.8, z: 0.8 },
      },
      sit: { position: { x: -16, y: 1.15, z: -29.3 }, yawDeg: 180 },
    },
  );
  furn(L, 'met_field_cot', -16, 0, -29.2, 0, { h: 0.48, scale: 0.9 });
  // Radio na pulpicie dyspozytora.
  box(L, 4.92, 5.78, 1.0, 1.35, -27.74, -27.16, 'rust');
  buildKlaserTable(L);
}

/**
 * Stół z księgą Klasera w sali baru przy łuku. Sama księga (okładka, romb z okręgiem, podstawka,
 * poświata, puls) jest rysowana w `src/scenes/hubPropView.ts` na blacie 0,82 m; tu: stół i rekwizyt.
 * Bez światła punktowego: kryjówka jest przy limicie świateł (test hubProps).
 */
export function buildKlaserTable(L) {
  box(L, -6.35, -4.65, 0.75, 0.82, 16.1, 16.9, 'wood');
  box(L, -6.24, -6.16, 0, 0.75, 16.15, 16.85, 'wood');
  box(L, -4.84, -4.76, 0, 0.75, 16.15, 16.85, 'wood');
  L.props.push({
    id: 'klaser_table',
    kind: 'klaser',
    label: 'Klaser legend',
    focus: {
      position: { x: -5.5, y: 0.9, z: 16.5 },
      size: { x: 1.7, y: 0.5, z: 0.8 },
    },
  });
}

/** Kryjówka dzieci pod schodami G1-S (zakamarek 4): koc, skrzynka, rysunki kredą, lampka. */
export function buildDen(L) {
  // Baza z kartonów i koców pod biegiem schodów, z dala od pilastra i trasy dzieci (x −29).
  furn(L, 'met_kids_fort', -31.05, 0, 11.65, PI, { scale: 0.78 });
  neonText(
    L,
    'KOT RYŚ KRÓL STACJI',
    -30.2,
    1.55,
    12.97,
    1.9,
    0.22,
    PI,
    C.white,
  );
  neonText(L, 'KTO ZNIKŁ?', -28.4, 1.2, 12.97, 1.0, 0.2, PI, C.amber);
  // Lampion na skrzynce, ciepła lampka i rysunki dzieci nad kocem.
  decor(L, 'bw_targ_paper_lantern_amber', -28.6, 1.75, 12.62);
  light(L, -30.4, 1.1, 10.4, C.amber, 2.0, 7, {
    flicker: { pattern: 'pulse', strength: 0.2, periodS: 2.6 },
  });
  decal(L, 'met_kids_chalk', -26.2, 1.25, 12.97, 2.0, 2.0, PI, 'wall');
  // Wnęka pod kładką w niecce T2 (zakamarek 5): łódka z drzwi i świeczka.
  box(L, -6.5, -5.6, Y.water - 0.03, Y.water + 0.05, 2.4, 4.4, 'wood', {
    rotation: { x: 0, y: 0.25, z: 0 },
  });
  decor(L, 'met_shrine_candles', -6, Y.water + 0.05, 3.4, 0.25, { scale: 0.6 });
}

const NPC_LOOK = {
  hela: {
    accent: 'amber',
    look: { shade: 5, headwear: 'bandana', torso: 'apron', prop: 'none' },
  },
  jarek: {
    accent: 'green',
    look: {
      shade: 1,
      headwear: 'headphones',
      torso: 'jacket',
      prop: 'satchel',
    },
  },
  ewa: {
    accent: 'violet',
    look: { shade: 6, headwear: 'hood', torso: 'jacket', prop: 'pouches' },
  },
  bogna: {
    accent: 'green',
    look: { shade: 7, headwear: 'bandana', torso: 'apron', prop: 'none' },
  },
  feliks: {
    accent: 'violet',
    look: { shade: 4, headwear: 'glasses', torso: 'vest', prop: 'toolbelt' },
  },
  lena: {
    accent: 'blue',
    look: { shade: 8, headwear: 'headphones', torso: 'vest', prop: 'none' },
  },
  zofia: {
    accent: 'white',
    look: { shade: 4, headwear: 'none', torso: 'coat', prop: 'satchel' },
  },
  teo: {
    accent: 'amber',
    look: { shade: 9, headwear: 'cap', torso: 'coat', prop: 'none' },
  },
  iga: {
    accent: 'green',
    look: { shade: 7, headwear: 'goggles', torso: 'vest', prop: 'toolbelt' },
  },
  marek: {
    accent: 'violet',
    look: { shade: 6, headwear: 'beanie', torso: 'coat', prop: 'satchel' },
  },
  grzes: {
    accent: 'blue',
    look: {
      shade: 2,
      headwear: 'cap_stripe',
      torso: 'jacket',
      prop: 'pouches',
    },
  },
  rudy: {
    accent: 'white',
    look: { shade: 5, headwear: 'none', torso: 'apron', prop: 'none' },
  },
  nina: {
    accent: 'amber',
    look: { shade: 9, headwear: 'glasses', torso: 'jacket', prop: 'none' },
  },
  witek: {
    accent: 'green',
    look: { shade: 0, headwear: 'bandana', torso: 'vest', prop: 'none' },
  },
  kuba: {
    accent: 'violet',
    look: { shade: 3, headwear: 'beanie', torso: 'vest', prop: 'backpack' },
  },
  pawel: {
    accent: 'blue',
    look: {
      shade: 7,
      headwear: 'cap_stripe',
      torso: 'jacket',
      prop: 'pouches',
    },
  },
  ola: {
    accent: 'white',
    look: { shade: 8, headwear: 'beanie', torso: 'hoodie', prop: 'backpack' },
  },
  kaja: {
    accent: 'blue',
    look: { shade: 3, headwear: 'beanie', torso: 'coat', prop: 'none' },
  },
  bruno: {
    accent: 'white',
    look: { shade: 6, headwear: 'cap', torso: 'vest', prop: 'toolbelt' },
  },
  irena: {
    accent: 'amber',
    look: { shade: 5, headwear: 'hood', torso: 'coat', prop: 'satchel' },
  },
  lucja: {
    accent: 'violet',
    look: { shade: 7, headwear: 'bandana', torso: 'apron', prop: 'none' },
  },
  tadek: {
    accent: 'blue',
    look: { shade: 2, headwear: 'beanie', torso: 'jacket', prop: 'satchel' },
  },
  wiesia: {
    accent: 'white',
    look: { shade: 4, headwear: 'glasses', torso: 'coat', prop: 'pouches' },
  },
  olek: {
    accent: 'green',
    look: {
      shade: 1,
      headwear: 'headphones',
      torso: 'hoodie',
      prop: 'backpack',
    },
  },
  stas: {
    accent: 'amber',
    look: { shade: 2, headwear: 'cap', torso: 'hoodie', prop: 'none' },
  },
};

/** Trasy: Kuba S1 → P2 → przejście W → P1; Paweł patroluje galerie przez kładkę; dzieci P2 ↔ kryjówka. */
export const ROUTES = {
  kuba: [
    pt(-20, 22),
    pt(-20, 9.2),
    pt(-33.6, 9.2),
    pt(-33.6, -9.2),
    pt(-22, -9.2),
  ],
  pawel: [
    pt(-24, -11.7, Y.gallery),
    pt(-6, -11.7, Y.gallery),
    pt(-6, 11.7, Y.gallery),
    pt(22, 11.7, Y.gallery),
  ],
  kids: [pt(-29, 11.6), pt(-29, 8.4), pt(-12, 8.4), pt(-12, 11.2)],
};

export function buildNpcs(L) {
  const mira = CARS[1].x;
  const look = (id) => NPC_LOOK[id];
  L.npcs.push(
    {
      id: 'mira',
      position: pt(mira - 1.7, TRAIN_Z + 0.1),
      rotationDeg: 60,
      animation: 'Idle_Loop',
      accent: 'green',
    },
    {
      id: 'wolan',
      position: pt(11.8, 24.6),
      rotationDeg: 200,
      animation: 'Idle_Loop',
      accent: 'violet',
    },
    {
      id: 'szron',
      position: pt(-1.9, -10.2),
      rotationDeg: 270,
      animation: 'Idle_Loop',
      accent: 'amber',
      campaignPositions: [
        { after: 'm06-odlewnia', position: pt(-0.9, -11.8), rotationDeg: 240 },
      ],
    },
    seated('bajt', 14, 16.4, 180, {
      animation: 'Sitting_Idle_Loop',
      accent: 'blue',
    }),
    seated('tomasz', -11.25, 22.95, 139, {
      animation: 'Sitting_Idle_Loop',
      accent: 'white',
    }),
    {
      id: 'hela',
      position: pt(-26, -28.3, 0),
      rotationDeg: 0,
      animation: 'Idle_Loop',
      ...look('hela'),
    },
    seated('jarek', -30.6, -25.85, 0, {
      animation: 'Sitting_Talking_Loop',
      ...look('jarek'),
    }),
    seated('ewa', -29.4, -23.35, 180, {
      animation: 'Sitting_Idle_Loop',
      ...look('ewa'),
    }),
    seated('bogna', -24.0, -21.05, 0, {
      animation: 'Sitting_Talking_Loop',
      ...look('bogna'),
    }),
    seated('feliks', -24.8, -18.55, 180, {
      animation: 'Sitting_Idle_Loop',
      ...look('feliks'),
    }),
    seated('lena', 4.9, -25.2, 180, {
      animation: 'Sitting_Talking_Loop',
      ...look('lena'),
    }),
    {
      id: 'zofia',
      position: pt(-0.7, -27.0, 0),
      rotationDeg: 180,
      animation: 'Fixing_Kneeling',
      ...look('zofia'),
    },
    seated('teo', -3.9, -21.2, 180, {
      animation: 'Sitting_Idle_Loop',
      ...look('teo'),
    }),
    {
      id: 'iga',
      position: pt(16, -25.4, 0),
      rotationDeg: 0,
      animation: 'Crouch_Idle_Loop',
      ...look('iga'),
    },
    {
      id: 'marek',
      position: pt(-24, 24.5, 0),
      rotationDeg: 180,
      animation: 'Idle_Talking_Loop',
      ...look('marek'),
    },
    {
      id: 'grzes',
      position: pt(-24.5, 11.6, Y.gallery),
      rotationDeg: 270,
      animation: 'Idle_Torch_Loop',
      ...look('grzes'),
    },
    {
      id: 'rudy',
      position: pt(2.5, 19.5, 0),
      rotationDeg: 270,
      animation: 'Idle_Loop',
      ...look('rudy'),
    },
    {
      id: 'nina',
      position: pt(-7.5, 18.5, 0),
      rotationDeg: 120,
      animation: 'Dance_Loop',
      ...look('nina'),
    },
    {
      id: 'witek',
      position: pt(33, -10.1, 0),
      rotationDeg: 0,
      animation: 'Punch_Jab',
      ...look('witek'),
    },
    {
      id: 'kuba',
      position: pt(ROUTES.kuba[0].x, ROUTES.kuba[0].z, 0),
      rotationDeg: 180,
      animation: 'Walk_Loop',
      ...look('kuba'),
      route: {
        points: ROUTES.kuba,
        mode: 'pingpong',
        pauseS: 0,
        moveAnimation: 'Walk_Loop',
        pauseAnimation: 'Idle_Loop',
      },
    },
    {
      id: 'pawel',
      position: { ...ROUTES.pawel[0] },
      rotationDeg: 90,
      animation: 'Walk_Loop',
      ...look('pawel'),
      route: {
        points: ROUTES.pawel,
        mode: 'pingpong',
        pauseS: 1.5,
        moveAnimation: 'Walk_Loop',
        pauseAnimation: 'Idle_Loop',
      },
    },
    {
      id: 'ola',
      position: pt(ROUTES.kids[0].x, ROUTES.kids[0].z, 0),
      rotationDeg: 180,
      animation: 'Jog_Fwd_Loop',
      ...look('ola'),
      route: {
        points: ROUTES.kids,
        mode: 'loop',
        pauseS: 0,
        moveAnimation: 'Jog_Fwd_Loop',
        pauseAnimation: 'Idle_Loop',
        speedMS: 2.2,
      },
      scale: 0.68,
    },
    {
      id: 'stas',
      position: pt(ROUTES.kids[2].x, ROUTES.kids[2].z, 0),
      rotationDeg: 0,
      animation: 'Jog_Fwd_Loop',
      ...look('stas'),
      route: {
        points: [...ROUTES.kids.slice(2), ...ROUTES.kids.slice(0, 2)],
        mode: 'loop',
        pauseS: 0,
        moveAnimation: 'Jog_Fwd_Loop',
        pauseAnimation: 'Idle_Loop',
        speedMS: 2.2,
      },
      scale: 0.6,
    },
  );
  // Nowi mieszkańcy na końcu listy: kolejność dawnych NPC (i ich barwy) bez zmian.
  // Krąg przy ognisku przed spawnem (Kaja i Bruno na skrzynkach, Irena stoi), Olek przy wózku z makaronem.
  const [west, east] = FIRE_SEATS;
  L.npcs.push(
    seated('kaja', west, FIRE.z, 90, {
      animation: 'Sitting_Talking_Loop',
      ...look('kaja'),
    }),
    seated('bruno', east, FIRE.z, 270, {
      animation: 'Sitting_Idle_Loop',
      ...look('bruno'),
    }),
    {
      id: 'irena',
      position: pt(FIRE.x - 1.3, FIRE.z + 1.5, 0),
      rotationDeg: 139,
      animation: 'Idle_Talking_Loop',
      ...look('irena'),
    },
    {
      id: 'olek',
      position: pt(5.6, 9.4, 0),
      rotationDeg: 200,
      animation: 'Idle_Loop',
      ...look('olek'),
    },
  );
  // Runda 5: praczka przy praniu na P2,
  // straganiarz przy straganie P1 (zachód), obserwatorka przy stole z mapą na galerii G1-N.
  L.npcs.push(
    {
      id: 'lucja',
      position: pt(-9, 11.6, 0),
      rotationDeg: 270,
      animation: 'Idle_Talking_Loop',
      ...look('lucja'),
    },
    {
      id: 'tadek',
      position: pt(-36.2, -9.4, 0),
      rotationDeg: 90,
      animation: 'Idle_Loop',
      ...look('tadek'),
    },
    {
      id: 'wiesia',
      position: pt(12, -11, Y.gallery),
      rotationDeg: 180,
      animation: 'Idle_Loop',
      ...look('wiesia'),
    },
  );
}

export function buildZones(L) {
  const z = (id, label, r, color) =>
    L.zones.push({
      id,
      label,
      rect: { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 },
      color,
    });
  const { CN, WC, N1, N2, N3, N4, S1, S2, S3, S4, S5 } = ROOMS;
  z('hall', 'Hala peronowa', { x0: -40, x1: 40, z0: -13, z1: 13 }, 'white');
  z('platform_n', 'Peron 1', { x0: -40, x1: 40, z0: -13, z1: -6 }, 'amber');
  z(
    'gallery_n',
    'Galeria północna',
    { x0: -36.7, x1: 36.7, z0: -13, z1: -10.5 },
    'white',
  );
  z('training', 'Trening', { x0: 31.5, x1: 34.5, z0: -11, z1: -7.5 }, 'blue');
  z('tracks', 'Tory', { x0: -40, x1: 40, z0: -6, z1: 6 }, 'white');
  z('platform_s', 'Peron 2', { x0: -40, x1: 40, z0: 6, z1: 13 }, 'amber');
  z(
    'gallery_s',
    'Galeria południowa',
    { x0: -36.7, x1: 28, z0: 10.5, z1: 13 },
    'white',
  );
  z(
    'footbridge',
    'Kładka',
    { x0: -7.2, x1: -4.8, z0: -10.5, z1: 10.5 },
    'white',
  );
  z(
    'wagon',
    'Wagon Miry',
    {
      x0: CARS[1].x - 6.75,
      x1: CARS[1].x + 6.75,
      z0: TRAIN_Z - 1.4,
      z1: TRAIN_Z + 1.4,
    },
    'green',
  );
  z('portal_w', 'Barykada', { x0: -46, x1: -40, z0: -6, z1: 6 }, 'white');
  z('portal_e', 'Tunel na poligon', { x0: 40, x1: 46, z0: -6, z1: 6 }, 'blue');
  z('corridor', 'Korytarz służbowy', CN, 'white');
  z('toilet', 'Stara toaleta', WC, 'white');
  z('canteen', 'Jadłodajnia', N1, 'amber');
  z('quarters', 'Kwatery', N2, 'white');
  z('radio', 'Radio Iskry', N3, 'blue');
  z('power', 'Rozdzielnia', N4, 'amber');
  z('market', 'Targ', S1, 'green');
  z(
    'gates',
    'Bramki biletowe',
    { x0: -36, x1: -22.8, z0: 14, z1: 19 },
    'white',
  );
  z('bar', 'Bar Ostatni Kurs', S2, 'violet');
  z('server', 'Serwerownia', S3, 'violet');
  z('escalators', 'Schody ruchome', S4, 'blue');
  z('memorial', 'Ściana zaginionych', S5, 'white');
}

export function buildFauna(L) {
  L.fauna = {
    cat: {
      route: [
        { x: -32.6, z: 25.2 },
        { x: -31, z: 20.4 },
        { x: -20, z: 20.4 },
        { x: -20, z: 15.6 },
        { x: -19.6, z: 10.4 },
        { x: -9, z: 10.4 },
        { x: -9, z: 8.2 },
        { x: -19.6, z: 8.2 },
        { x: -19.6, z: 10.4 },
        { x: -20, z: 15.6 },
        { x: -20, z: 20.4 },
        { x: -31, z: 20.4 },
      ],
      restS: [4, 12],
      speedMS: 0.75,
    },
    rats: {
      lanes: [
        {
          from: { x: -38, y: Y.pit, z: 5.6 },
          to: { x: -16, y: Y.pit, z: 5.6 },
        },
        {
          from: { x: 38, y: Y.pit, z: -1.4 },
          to: { x: 22, y: Y.pit, z: -1.4 },
        },
        { from: { x: -33, y: 0, z: -16.6 }, to: { x: 25, y: 0, z: -16.6 } },
      ],
      intervalS: [8, 18],
    },
  };
}
