// Mieszkańcy, rekwizyty, strefy planu, kot i szczury.
import { HOME, LEVER } from './_home.mjs';
import { ARCADE } from './_rooms.mjs';
import { BENCH } from './_favors.mjs';
import { PI, SEAT, Y, decor, furn, pt } from './_kit.mjs';
import { NPC_LOOK } from './_looks.mjs';
import { FIRE } from './_hall.mjs';
import { DESK, TRAM } from './_tram.mjs';
import { DORM_FREE, DORM_SOFA_FREE, DORM_STOVE, MATTRESS } from './_dorm.mjs';
import {
  BAR,
  BUNKS,
  BUNK_Z,
  CELL,
  CELL_DOOR,
  DECK,
  FORGE,
  GALLERY_S,
  LOCK,
  CLINIC,
  MEMORIAL,
  PUMPS,
  SERVER,
  STORE,
  STORE_DOOR,
  DORM,
  DORM_DOOR,
} from './_shell.mjs';

const UP = Y.gallery;
/** Punkt trasy z postojem: czas, czynność i kierunek patrzenia. */
const at = (x, z, pauseS, animation, yawDeg, y) => ({
  ...pt(x, z, y),
  stop: { pauseS, animation, yawDeg },
});
export const ROUTES = {
  // Kuba nosi skrzynki: bar, tablica Szrona, magazyn (zachodnią stroną drzwi, żeby dało się minąć), stragan Marka.
  kuba: [
    at(-8, -8.45, 5, 'PickUp_Table', 180),
    pt(-22.4, -8.45),
    at(-23, -8.45, 4, 'Idle_Talking_Loop', 180),
    pt(-26.75, -8.45),
    pt(-26.75, -16.4),
    at(-23.2, -16.2, 6, 'PickUp_Table', 0),
    pt(-26.75, -16.4),
    pt(-26.75, -8.45),
    pt(-26.1, -8.45),
    pt(-26.1, 8.6),
    at(-10.8, 8.9, 7, 'PickUp_Table', 0),
  ],
  // Obchód antresoli; na środku kładki Paweł zawsze patrzy w wodę.
  pawel: [
    at(22, -9.2, 7, 'Idle_Loop', 90, UP),
    pt(6, -9.2, UP),
    at(6, 0, 9, 'Idle_Loop', -90, UP),
    pt(6, 11, UP),
    at(9.6, 11, 6, 'Idle_Loop', 180, UP),
  ],
  // Mira krąży między stołem a ścianą narzędzi.
  mira: [
    at(-45.8, -4.4, 16, 'Interact', 115),
    pt(-46.5, -4.4),
    at(-46.5, -7.5, 6, 'PickUp_Table', 180),
  ],
  wolan: [
    at(-40.7, 3, 18, 'Idle_Loop', 60),
    pt(-46.6, 3),
    pt(-46.9, 6.9),
    at(-48.4, 6.9, 14, 'Interact', 270),
  ],
  // Zofia: stół zabiegowy, prycze, szafa z lekami, biurko.
  zofia: [
    at(-10.4, 15.3, 18, 'Interact', 0),
    pt(-8.4, 15.4),
    at(-8, 15.05, 7, 'PickUp_Table', 180),
    pt(-8.4, 17.9),
    at(-13.1, 17.9, 9, 'Idle_Loop', 0),
    at(-10.9, 17.9, 8, 'PickUp_Table', 0),
    pt(-7.4, 18),
    at(-5.4, 18.2, 12, 'Interact', 0),
  ],
  // Lada Rudego: butelki za plecami, szmata, plotka z Ewą.
  rudy: [
    at(2.4, -16.6, 7, 'Interact', 270),
    at(2.4, -18.9, 6, 'PickUp_Table', 90),
    at(2.4, -20.4, 11, 'Idle_Talking_Loop', 270),
  ],
  // Nina tańczy przy szafie i co jakiś czas podchodzi do lady.
  nina: [
    at(-1.5, -18.7, 16, 'Idle_Talking_Loop', 90),
    pt(-1.5, -16.4),
    pt(-9.5, -16.4),
    pt(-10.3, -15.85),
    at(-11.1, -15.85, 26, 'Dance_Loop', 60),
  ],
  hela: [
    at(-5.5, -21.3, 12, 'Idle_Loop', 0),
    at(-7, -21.3, 8, 'Interact', 180),
    at(-3.8, -21.3, 9, 'PickUp_Table', 180),
  ],
  iga: [
    at(21.6, 18.4, 12, 'Crouch_Idle_Loop', 0),
    pt(24, 17.2),
    at(25, 17.2, 10, 'Fixing_Kneeling', 90),
    pt(22.6, 16.2),
    at(21.2, 16.4, 8, 'Interact', 270),
  ],
  witek: [
    at(24.4, -11.4, 14, 'Punch_Jab', 120),
    at(23.6, -10.2, 5, 'Idle_Loop', 180),
    at(24.5, -11.3, 10, 'Punch_Cross', 120),
  ],
  grzes: [
    at(-31.8, 4.4, 20, 'Interact', 180),
    pt(-29.7, 4.4),
    pt(-29.2, 2),
    at(-29.2, -1.4, 14, 'Idle_Torch_Loop', 90),
  ],
  // Olek roznosi listy biegiem.
  olek: [
    at(-24, 10.2, 12, 'Idle_Loop', 90),
    pt(-22, 9.4),
    at(-13.2, 9.4, 4, 'Interact', 0),
    at(4.6, 9.4, 6, 'Interact', 0),
  ],
  // Seweryn: herbata, koniec warsztatu, deszcz pod szybem.
  seweryn: [
    at(-26.35, 19.35, 16, 'Idle_Loop', 235),
    at(-26.85, 19.75, 9, 'Interact', 270),
    pt(-26.4, 19.3),
    at(-26.5, 18.5, 14, 'Spell_Simple_Idle_Loop', 240),
  ],
  kids: [pt(8, 8.46), pt(21, 8.46), pt(21, 9), pt(8, 9)],
};

export function buildLife(L) {
  seats(L);
  npcs(L);
  props(L);
  zones(L);
  rooms(L);
  L.fauna = {
    cat: {
      route: [
        { x: -18.6, z: 9.8 },
        { x: -14.6, z: 9.8 },
        { x: -9.5, z: 9.4 },
        { x: -4.8, z: 8.4 },
        { x: -9.5, z: 8 },
        { x: -14.6, z: 8.65 },
        { x: -18.6, z: 8.65 },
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
  [-6.4, -17.85],
  [-16.6, 11.4],
  [0.1, 11.7],
  // Goście kampanii: Ida przy ogniu w barze i na peronie. Skrzynki stoją tam zawsze.
  [-8.56, -18.95],
  [8.5, -7],
];
function seats(L) {
  for (const [x, z] of CRATES)
    furn(L, 'kz_crate_seat', x, 0, z, 0, { h: 0.48 });
  furn(L, 'kz_bar_stool', 7.2, 0, 20.2, 0, { h: 0.48 });
  furn(L, 'kz_bar_stool', 9, 0, 15.85, 0, { h: 0.48 });
  // Tymon przy stoliku w Kuźni.
  furn(L, 'kz_bar_stool', -47.8, 0, -5.825, 0, { h: 0.48 });
  furn(L, 'kz_field_cot', -26.4, 0, 11.8, 0, { h: 0.48, scale: 0.9 });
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
    add(
      id,
      pt(points[0].x, points[0].z, points[0].y),
      points[0].stop?.yawDeg ?? 180,
      clip,
      {
        route: {
          points,
          mode,
          pauseS: 0,
          moveAnimation: clip,
          pauseAnimation: 'Idle_Loop',
          ...extra.route,
        },
        ...(extra.scale && { scale: extra.scale }),
        ...(extra.accent && { accent: extra.accent }),
      },
    );
  walk('mira', ROUTES.mira, 'Walk_Loop', 'pingpong', { accent: 'green' });
  walk('wolan', ROUTES.wolan, 'Walk_Loop', 'pingpong', { accent: 'violet' });
  add('szron', pt(-21.5, -10.4), 270, 'Idle_Loop', { accent: 'amber' });
  sit('bajt', 7.2, 20.2, 0);
  L.npcs.at(-1).accent = 'blue';
  sit('tomasz', -6.4, -17.85, 270);
  L.npcs.at(-1).accent = 'white';
  walk('hela', ROUTES.hela, 'Walk_Loop', 'loop');
  sit('jarek', -0.2, -17.4, 90, true);
  sit('ewa', -0.2, -20, 90);
  add('bogna', pt(11.4, -10.6, UP), 200, 'Idle_Talking_Loop');
  sit('feliks', -16.6, 11.4, 180);
  sit('lena', 9, 15.85, 90, true);
  walk('zofia', ROUTES.zofia, 'Walk_Loop', 'pingpong');
  sit('teo', 0.1, 11.7, 200);
  walk('iga', ROUTES.iga, 'Walk_Loop', 'pingpong');
  add('marek', pt(-9.8, 10.4, 0), 200, 'Idle_Talking_Loop');
  walk('grzes', ROUTES.grzes, 'Walk_Loop', 'pingpong');
  walk('rudy', ROUTES.rudy, 'Walk_Loop', 'pingpong');
  walk('nina', ROUTES.nina, 'Walk_Loop', 'pingpong');
  walk('witek', ROUTES.witek, 'Walk_Loop', 'loop');
  walk('kuba', ROUTES.kuba, 'Walk_Loop', 'pingpong');
  walk('pawel', ROUTES.pawel, 'Walk_Loop', 'pingpong');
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
  // Pilnuje dębowej ławki z `_favors.mjs`, siedząc na niej.
  add(
    'irena',
    pt(BENCH.x + 0.06, BENCH.z - 0.12, 0),
    90,
    'Sitting_Talking_Loop',
    {
      seat: SEAT,
    },
  );
  walk('olek', ROUTES.olek, 'Jog_Fwd_Loop', 'pingpong', {
    route: { speedMS: 2.4 },
  });
  add('lucja', pt(7.9, -10.7, UP), 80, 'Idle_Loop');
  add('tadek', pt(-7.3, 10.5, 0), 200, 'Idle_Loop');
  // Stroiciel z czerpni: wieczorem trzyma w powietrzu deszcz pod szybem.
  walk('seweryn', ROUTES.seweryn, 'Walk_Loop', 'pingpong', {
    route: { speedMS: 0.8 },
  });
  add('wiesia', pt(23, -10.9, UP), 90, 'Idle_Loop');
}

/** Skrzynka z łódkami przy krawędzi peronu 1. */
// Zostaje wolny pas siatki 1 m od z = −7 (osiągalność M15).
const BOAT_STAND = { x: -18.3, z: -6.7 };

/** Ślady mieszkańców do obejrzenia; teksty w `src/data/hub/looks.pl.json`. Środek i rozmiar pola wskazania. */
/** Leżak i luneta pod sklepieniem, tam gdzie widać wszystkie trzy gwiazdozbiory. */
const STARS = { x: -15.4, z: 7 };
const LOOKS = [
  ['look_locks', 'Obejrzyj kłódki', 2.0, 6.05, 0, 0.3, 1.1, 4.2],
  ['look_greenhouse', 'Przeczytaj kartkę', 9.05, 7.05, -11.3, 0.5, 0.6, 0.3],
  ['look_case_board', 'Obejrzyj tablicę', -27.7, 2, -10.4, 0.4, 1.9, 2.8],
  ['look_hook_map', 'Obejrzyj mapę', -27.9, 2.1, -6.7, 0.3, 1.6, 3.2],
  ['look_gate', 'Posłuchaj bramy', -49.5, 1.4, 1.5, 0.5, 1.8, 1.4],
  ['look_nook', 'Obejrzyj półkę', -49.6, 1.42, -3.78, 0.4, 0.9, 2],
  ['look_door3', 'Obejrzyj trzecie drzwi', -1.6, 1.1, 5.9, 1.4, 1.8, 0.3],
  ['look_booth', 'Zajrzyj do kasy', -2.3, 1.2, 11.3, 1.8, 0.8, 0.8],
  ['look_notices', 'Poczytaj ogłoszenia', -20, 1.46, 7.6, 1.2, 1.1, 0.3],
  ['look_charge', 'Obejrzyj ładowarkę', -4, 1.4, -7.65, 1.2, 1, 0.3],
  ['look_growth', 'Obejrzyj miarkę', 20.1, 1.3, 7.65, 1, 1.6, 0.3],
  ['look_fort', 'Zajrzyj do fortu', 12.9, 0.8, 11.3, 2.2, 1.4, 1.2],
  ['look_boots', 'Obejrzyj buty', 8.75, 0.35, -10.15, 1.2, 0.7, 0.6],
  ['look_memorial', 'Popatrz na zdjęcia', -21, 1.6, 18.6, 6, 1.6, 0.6],
  ['look_books', 'Przejrzyj półkę', 7.1, 6.4, 12.7, 1.8, 1.7, 0.5],
  ['look_coats', 'Obejrzyj wieszak', -48.6, 1.1, -8.75, 1.4, 1.9, 0.5],
  ['look_lookout', 'Obejrzyj posterunek', 12.2, 2.8, 4.5, 1.6, 1, 1.4],
  ['look_courier', 'Obejrzyj plan tras', -27.8, 1.55, 8.4, 0.3, 1.2, 2.6],
  ['look_lesson', 'Obejrzyj tablicę', 27.5, 1.4, 8.6, 0.3, 1.2, 2.2],
  ['look_lantern', 'Obejrzyj latarnię', -40.4, 4.1, 0, 1.9, 2.2, 1.9],
  ['look_desk', 'Zerknij na ekran', 6.4, 1.1, 21.3, 0.9, 0.8, 0.7],
  ['look_zero', 'Przywitaj motorniczego', 15.9, 6.7, -2.65, 0.6, 1.1, 1.2],
  ['look_relics', 'Obejrzyj gablotę', 10.2, 6.2, -3.5, 2.6, 0.8, 0.5],
  ['look_puppets', 'Przeczytaj afisz', 22.19, 5.85, -12.55, 1.5, 0.6, 0.2],
  ['look_xray', 'Obejrzyj klisze', -10.4, 1.85, 14.1, 1.9, 1, 0.3],
  ['look_limbs', 'Obejrzyj protezy', -14.6, 1.7, 15.9, 0.7, 1.4, 2.7],
  ['look_leeches', 'Zajrzyj do słojów', -7.9, 1, 20.55, 0.8, 0.6, 0.6],
  [
    'look_skeleton',
    'Przywitaj się ze szkieletem',
    -3.85,
    1.35,
    20.3,
    0.8,
    1.2,
    0.6,
  ],
  ['look_thanks', 'Obejrzyj tablicę zapłat', -14.9, 1.85, 18.9, 0.3, 1.1, 1.9],
  ['look_card', 'Przeczytaj swoją kartę', -5.4, 1.05, 19.1, 1.4, 0.5, 0.7],
  ['look_lost', 'Obejrzyj regał', -7.1, 0.75, 3.64, 2.4, 1.7, 0.5],
  ['look_panorama', 'Popatrz przez szybę', -13.65, 1.3, 4.5, 0.2, 0.55, 1.5],
  ['look_diorama', 'Obejrzyj makietę', -3.05, 0.6, 3.85, 2.4, 0.45, 0.8],
  ['look_rat', 'Przywitaj Nita', 7.1, 0.55, 18.2, 0.7, 0.5, 0.7],
  [
    'look_fridge',
    'Zajrzyj do najzimniejszej szafy',
    8.93,
    1.1,
    21.1,
    0.8,
    1.6,
    0.3,
  ],
  ['look_spikes', 'Przeczytaj tabliczki', -21, 0.1, 16.05, 1.7, 0.2, 3.1],
  [
    'look_stars',
    'Obejrzyj mapę nieba',
    STARS.x + 0.66,
    0.85,
    STARS.z - 0.5,
    0.4,
    0.8,
    0.8,
  ],
  ['look_ledger', 'Zajrzyj do księgi', -32.1, 1.1, 3.25, 0.9, 0.4, 0.6],
  ['look_capes', 'Przejrzyj wieszak', -27.6, 1.2, 5.95, 0.6, 1.4, 1.6],
  ['look_scores', 'Sprawdź wyniki', 20.55, 2.15, -12.9, 2, 1.3, 0.3],
  ['look_laundry', 'Zajrzyj do kosza', 1.2, 0.6, -12.1, 1.8, 1.1, 1.2],
  // Magazyn.
  [
    'look_stock_book',
    'Zajrzyj do księgi wydań',
    -23.1,
    1.2,
    -14.5,
    1.7,
    0.6,
    0.8,
  ],
  ['look_armoury', 'Zajrzyj przez kratę', -26, 1.4, -20.4, 3.6, 1.9, 0.3],
  ['look_jars', 'Obejrzyj słoje', -18.7, 1.8, -14.15, 2.8, 1.9, 0.4],
  ['look_barrels', 'Opukaj beczkę', -15.6, 0.9, -17.6, 1, 1.6, 2.3],
  // Sypialnia.
  ['look_who_sleeps', 'Sprawdź, kto gdzie śpi', 6.65, 1.7, -18.3, 0.4, 1.9, 3],
  ['look_stove', 'Ogrzej ręce', DORM_STOVE.x, 0.8, DORM_STOVE.z, 0.7, 1.2, 0.7],
  ['look_basins', 'Spójrz w lustro', 22.1, 1.35, -16.1, 0.6, 1.1, 1.8],
  ['look_letter', 'Zerknij na stół', 15.05, 0.95, -16, 1, 0.4, 0.75],
];

function props(L) {
  const add = (id, kind, label, x, y, z, sx, sy, sz, sit) =>
    L.props.push({
      id,
      kind,
      label,
      focus: { position: { x, y, z }, size: { x: sx, y: sy, z: sz } },
      ...(sit && {
        sit: {
          position: { x: sit[0], y: sit[3] ?? 1.15, z: sit[1] },
          yawDeg: sit[2],
          ...(sit[4] && { pitchDeg: sit[4] }),
        },
      }),
    });
  /** Gdzie gracz staje po drzemce na ostatnio dodanym łóżku. */
  const wakeAt = (x, y, z, yawDeg) => {
    L.props.at(-1).wake = { position: { x, y, z }, yawDeg };
  };
  add(
    'jukebox',
    'jukebox',
    'Przełącz utwór',
    -12.5,
    0.9,
    -15.2,
    0.7,
    1.8,
    0.95,
  );
  add('noodles', 'noodles', 'Zjedz miskę', -5.5, 1.15, -20.1, 3.4, 0.4, 0.85);
  add(
    'radio',
    'radio',
    'Włącz / wyłącz audycję',
    10.4,
    1,
    15.85,
    0.6,
    0.45,
    0.85,
  );
  add('bag', 'bag', 'Uderz w worek', 25.6, 2.1, -12.08, 0.6, 1.8, 0.6);
  decor(L, 'kz_bag_hoist', 25.6, 3.95, -13, 0);
  add(
    'puppets',
    'puppets',
    'Wrzuć guzik',
    22.19,
    Y.gallery + 1.2,
    -12.7,
    1.4,
    0.9,
    0.3,
  );
  add(
    'chronicle',
    'chronicle',
    'Czytaj kronikę',
    DESK.x,
    Y.gallery + 1.15,
    DESK.z,
    0.9,
    0.5,
    0.8,
  );
  add(
    'seat_tram',
    'seat',
    'Usiądź',
    TRAM.x + 0.6,
    Y.gallery + 0.45,
    TRAM.z + 0.85,
    2.4,
    0.4,
    0.45,
    [TRAM.x + 0.6, TRAM.z + 0.72, 0, Y.gallery + 1.15],
  );
  add(
    'ride',
    'ride',
    'Rusz nastawnik',
    LEVER.x,
    LEVER.y,
    LEVER.z,
    0.5,
    0.5,
    0.7,
  );
  add(
    'arcade',
    'arcade',
    'Zagraj w „Nit w rurze”',
    ARCADE.x + 0.104,
    ARCADE.screenY,
    ARCADE.z,
    0.3,
    0.9,
    0.7,
    [ARCADE.x + 0.45, ARCADE.z, 90, ARCADE.screenY + 0.02],
  );
  add(
    'seat_driver',
    'seat',
    'Usiądź',
    HOME.x - 4.9,
    HOME.y + 0.6,
    HOME.z,
    0.5,
    0.6,
    0.5,
    [HOME.x - 4.9, HOME.z, 90, HOME.y + 1.22],
  );
  add(
    'seat_clinic',
    'seat',
    'Usiądź',
    -10.6,
    0.9,
    16.5,
    1.9,
    0.35,
    0.8,
    [-10.6, 16.5, 90, 1.35],
  );
  add(
    'seat_waiting',
    'seat',
    'Usiądź',
    -3.6,
    0.55,
    18.15,
    0.6,
    0.7,
    0.55,
    [-3.72, 18.15, 90, 1.12],
  );
  // Leżak pod niebem z żarówek (`HubStarsView`): oczy na oparciu, twarzą na wschód.
  furn(L, 'kz_star_spot', STARS.x, 0, STARS.z, PI / 2, { h: 1.05, scale: 0.9 });
  add(
    'seat_stars',
    'seat',
    'Usiądź',
    STARS.x - 0.15,
    0.55,
    STARS.z + 0.28,
    1.3,
    0.8,
    0.6,
    [STARS.x - 0.42, STARS.z + 0.28, -60, 1.12, 54],
  );
  add(
    'seat_nook',
    'seat',
    'Usiądź',
    -49.5,
    0.5,
    -3.78,
    0.6,
    0.5,
    2,
    [-49.35, -3.78, -90],
  );
  add(
    'seat_reading',
    'seat',
    'Usiądź',
    13,
    0.5,
    6.9,
    0.55,
    0.5,
    1.3,
    [13.05, 6.9, -90],
  );
  // Bile, łódki i kij rysuje gra (`src/scenes/hubToysView.ts`); środek pola bilardu to środek stołu.
  add('billiard', 'billiard', 'Uderz białą', -3.4, 0.85, -17.42, 2.2, 0.3, 1.2);
  furn(L, 'kz_boat_stand', BOAT_STAND.x, 0, BOAT_STAND.z, 0, { h: 0.49 });
  add(
    'boats',
    'boats',
    'Puść łódkę',
    BOAT_STAND.x,
    0.62,
    BOAT_STAND.z,
    0.9,
    0.5,
    0.6,
  );
  add('guitar', 'guitar', 'Zagraj akord', -11.42, 1, -17.13, 0.5, 1.2, 0.6);
  // Tarcza na wschodnim licu filara przy pomoście; noże i napisy rysuje `hubKnivesView.ts`.
  decor(L, 'kz_knife_board', 20.55, 0.95, -6.9, PI / 2);
  decor(L, 'kz_knife_chalk', 20.565, 2.1, -6.9, PI / 2);
  decor(L, 'kz_throw_line', 23.62, 0.012, -6.9, -PI / 2);
  add('knives', 'knives', 'Rzuć nożem', 20.61, 1.5, -6.9, 0.16, 1.3, 1.1);
  const s = 'Usiądź';
  add(
    'seat_platform_couch',
    'seat',
    s,
    FIRE.x + 4.2,
    0.6,
    -10.35,
    0.9,
    0.9,
    1.2,
    [FIRE.x + 4.1, -10.3, 90],
  );
  add(
    'seat_canteen_bench',
    'seat',
    s,
    -10.7,
    0.6,
    -22.4,
    1.1,
    0.9,
    0.9,
    [-10.7, -22.3, 180],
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
  for (const [id, label, ...box] of LOOKS) add(id, 'look', label, ...box);
  // Wolna dolna prycza: gracz może przespać porę.
  add(
    'bunk_free',
    'bed',
    'Prześpij się',
    BUNKS[2],
    UP + 0.75,
    BUNK_Z + 0.2,
    0.94,
    0.5,
    1.7,
  );
  wakeAt(BUNKS[2], UP, -9.9, 140);
  add(
    'dorm_free',
    'bed',
    'Prześpij się',
    DORM_FREE.x,
    MATTRESS.lower + 0.15,
    DORM_FREE.z - 0.2,
    0.94,
    0.5,
    1.7,
  );
  wakeAt(DORM_FREE.x, 0, -17.2, -50);
  add(
    'seat_dorm',
    'seat',
    s,
    DORM_SOFA_FREE.x,
    0.6,
    DORM_SOFA_FREE.z,
    0.9,
    0.8,
    0.9,
    [DORM_SOFA_FREE.x - 0.05, DORM_SOFA_FREE.z, 90],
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

/** Obrysy z zapasem na ściany i jedyne drzwi; poza kadrem drzwi wnętrze się nie rysuje. */
function rooms(L) {
  const room = (id, r, door, parent, inner) =>
    L.rooms.push({
      id,
      rect: { x0: r[0], x1: r[1], z0: r[2], z1: r[3] },
      door: { x0: door[0], x1: door[1], z0: door[2], z1: door[3], y1: door[4] },
      ...(parent && { parent }),
      ...(inner && {
        inner: { x0: inner[0], x1: inner[1], z0: inner[2], z1: inner[3] },
      }),
    });
  // Drugi próg to brama za śluzą: z hali prawie nigdy nie widać przez oba Kamiennej Dolnej.
  room(
    'forge',
    [-52, -28.2, -11, 11],
    [-28.6, -28, -4.1, 4.1, 5.6],
    undefined,
    [-34.1, -33.6, -4.1, 4.1],
  );
  room('bar', [-14, 5, -25, -13.9], [-9.6, -6.4, -14.1, -12.9, 3.3]);
  room('server', [-3, 13, 13.9, 24], [0.9, 4.1, 12.9, 14.1, 3.3]);
  room('pumps', [17, 28.5, 13.9, 24], [21.9, 24.1, 12.9, 14.1, 3.3]);
  room('clinic', [-15.6, -2.7, 13.9, 23], [-6.5, -4.5, 12.9, 14.1, 3.1]);
  room('memorial', [-24.4, -17, 13.9, 21], [-23.1, -18.9, 12.9, 14.1, 4.3]);
  room(
    'mentor',
    [CELL.x0 - 1, -24.4, 13.9, CELL.z1 + 1],
    [-24.6, -23.9, CELL_DOOR.z0 - 0.1, CELL_DOOR.z1 + 0.1, 2.6],
    'memorial',
  );
  const north = (r, east) => [r.x0 - 0.6, r.x1 + east, r.z0 - 1, -13.9];
  const door = (d) => [d.x0 - 0.1, d.x1 + 0.1, -14.1, -12.9, d.top + 0.2];
  room('store', north(STORE, 0.9), door(STORE_DOOR));
  room('dorm', north(DORM, 0.6), door(DORM_DOOR));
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
  z(
    'home',
    'Wagon Tea',
    { x0: HOME.x - 6.7, x1: HOME.x + 6.7, z0: 3.1, z1: 5.9 },
    'amber',
  );
  z('platform_s', 'Peron 2', strip(6, 13), 'amber');
  z('mezzanine', 'Antresola', DECK, 'white');
  z('gallery_s', 'Zejście z kładki', GALLERY_S, 'white');
  z('bar', 'Bar Ostatni Kurs', BAR, 'violet');
  z('server', 'Serwerownia i radio', SERVER, 'violet');
  z('power', 'Pompy', PUMPS, 'amber');
  z('memorial', 'Ściana zaginionych', MEMORIAL, 'white');
  z('mentor', 'Czerpnia', CELL, 'violet');
  z('clinic', 'Lecznica', CLINIC, 'white');
  z('store', 'Magazyn', STORE, 'amber');
  z('dorm', 'Sypialnia', DORM, 'violet');
  z('portal_e', 'Tunel na poligon', { x0: 28, x1: 34, z0: -6, z1: 6 }, 'blue');
}
