// Stacja metra Rondo Zenit (run16): bryła, tory, wyposażenie, oprawa, pasażerowie i kadry.
// Północ = −Z (wyjście), południe = +Z (wejście). Tory biegną wzdłuż X.
// Hale biletowe na y = 0, perony na y = −5, torowisko na y = −6,1.
import { COLOR, R, vec } from './_runKit.mjs';
import { box, createPlacer, deck, segmentedWall } from './_run3Kit.mjs';

const Q = Math.PI / 2;
const PI = Math.PI;
const overhead = { ceiling: true, walkable: false };
const still = { walkable: false };
const hidden = { visible: false, walkable: false };

export const P = -5; // peron
export const BED = -6.1; // torowisko
const TOP = 6; // strop hali peronowej
const LOW = 4.2; // strop hal biletowych
const X = 32; // połowa długości peronów
const EDGE = 4.8; // krawędź peronu
const WALL = 14; // lico ściany za peronem
const TRACK = 3.22;
const SLAB = 'mtr_platform_slab';
const PANEL = 'mtr_wall_panel';
const CONCRETE = 'mtr_concrete';
const sides = [1, -1]; // 1 = południe (peron 1), −1 = północ (peron 2)

/** Prostokąt po stronie `s`: `a`…`b` to odległość od osi torów. */
const strip = (s, x0, x1, a, b) =>
  s > 0 ? R(x0, x1, a, b) : R(x0, x1, -b, -a);
const hit = (k, x, y, z, w, h, d) =>
  box(k, x, y + h / 2, z, w, h, d, 'metal', hidden);

function poster(k, texture, x, y, z, w, h, yaw, folder = 'posters') {
  k.decals.push({
    texture,
    textureFolder: folder,
    surface: 'wall',
    position: vec(x, y, z),
    yaw,
    size: { w, h },
    opacity: 1,
  });
}

/** Tablica 4:1 na skrzynce; `back` = druga strona, `ceil` = strop, do którego sięgają cięgna. */
function sign(k, texture, x, y, z, w, yaw, { back, ceil } = {}) {
  const h = w / 4,
    along = Math.abs(Math.sin(yaw)) > 0.5;
  const [sx, sz] = along ? [0.1, w + 0.08] : [w + 0.08, 0.1];
  box(k, x, y, z, sx, h + 0.08, sz, 'mtr_black', still);
  const face = (t, a) =>
    poster(k, t, x + Math.sin(a) * 0.056, y, z + Math.cos(a) * 0.056, w, h, a);
  face(texture, yaw);
  if (back) face(back, yaw + PI);
  if (ceil === undefined) return;
  const bottom = y + h / 2 + 0.04;
  for (const o of [-w * 0.38, w * 0.38])
    box(
      k,
      along ? x : x + o,
      (bottom + ceil) / 2,
      along ? z + o : z,
      0.04,
      ceil - bottom,
      0.04,
      'mtr_steel',
      still,
    );
}

/** Szklana balustrada ze stalową poręczą i cokołem. */
function rail(k, axis, at, a, b, y) {
  const c = (a + b) / 2,
    l = b - a;
  const put = (yy, h, t, material) =>
    axis === 'x'
      ? box(k, c, y + yy, at, l, h, t, material, still)
      : box(k, at, y + yy, c, t, h, l, material, still);
  put(0.06, 0.12, 0.12, 'mtr_steel');
  put(0.57, 0.9, 0.05, 'glass_clear');
  put(1.06, 0.08, 0.1, 'mtr_steel');
}

function hall(k) {
  const door = [[-2.2, 2.2, 0, 3.4]];
  deck(k, R(-X, X, -EDGE, EDGE), BED, 'mtr_tunnel_lining', 0.3, still);
  for (const s of sides) {
    // Krawędź: jasna listwa, żółta linia bezpieczeństwa, pas z guzkami.
    deck(k, strip(s, -X, X, EDGE, WALL + 0.4), P, SLAB, 1.4);
    for (let x = -28; x <= 28; x += 8) k.deco('mtr_edge', x, P, s * EDGE, s > 0 ? 0 : PI);
    k.solid(strip(s, -X, X, EDGE - 0.02, EDGE), BED + 0.35, P - 0.25, 'mtr_black', still);
    // Ściana za peronem: otwór na halę biletową u góry, dwoje drzwi na dole.
    segmentedWall(
      k,
      'x',
      s * (WALL + 0.2),
      -X - 0.4,
      X + 0.4,
      P,
      TOP,
      CONCRETE,
      [
        [-7, 7, -0.4, 3.8],
        [-6, -4, P, P + 2.6],
        [4, 6, P, P + 2.6],
      ],
      0.4,
    );
    // Antresola przed halą biletową.
    deck(k, strip(s, -8, 8, 8, WALL), 0, SLAB, 0.4);
    deck(k, strip(s, -7, 7, WALL - 0.2, WALL + 0.6), 0, SLAB, 0.4);
    for (const e of [-1, 1]) {
      rail(k, 'x', s * 8.06, Math.min(e * 2.5, e * 8), Math.max(e * 2.5, e * 8), 0);
      rail(k, 'z', e * 7.94, Math.min(s * 8, s * 10), Math.max(s * 8, s * 10), 0);
      k.deco('mtr_column_low', e * 7.2, P, s * 8.8);
      hit(k, e * 7.2, P, s * 8.8, 0.6, 4.6, 0.6);
    }
    for (const [a, b] of [[-8.02, -2.56], [2.56, 8.02]])
      k.solid(strip(s, a, b, 7.94, 8), -0.42, 0.02, 'mtr_yellow', still);
    flights(k, s);
    backRoom(k, s);
  }
  // Kładka nad torami. Płyty zachodzą na siebie, a styki przykrywają listwy dylatacyjne.
  deck(k, R(-2.5, 2.5, -8.2, 8.2), 0, SLAB, 0.34);
  for (const s of sides) {
    k.deco('mtr_joint_bridge', 0, 0, s * 8.1);
    k.deco('mtr_joint_hall', 0, 0, s * (WALL + 0.2));
  }
  for (const e of [-1, 1]) {
    rail(k, 'z', e * 2.44, -8, 8, 0);
    box(k, e * 2.53, -0.2, 0, 0.06, 0.44, 15.88, 'mtr_yellow', still);
  }
  box(k, 0, (BED - 0.4) / 2, 0, 3.2, -0.4 - BED, 0.6, CONCRETE, still);

  // Ściany szczytowe i portale.
  for (const e of [-1, 1]) {
    const wall = (z0, z1, y0, y1) =>
      k.solid(R(Math.min(e * X, e * (X + 0.4)), Math.max(e * X, e * (X + 0.4)), z0, z1), y0, y1, CONCRETE, still);
    wall(6.5, WALL, BED, TOP);
    wall(-WALL, -6.5, BED, TOP);
    wall(-6.5, 6.5, P + 4.2, TOP);
    k.deco('mtr_portal_wall', e * X, P, 0, -e * Q);
    box(k, e * (X + 0.2), (BED + P + 4.2) / 2, 0, 0.3, P + 4.2 - BED, 13, 'metal', hidden);
    for (const s of sides) {
      k.deco('mtr_tunnel', e * (X + 0.4), P, s * TRACK, -e * Q);
      // Furtka techniczna na końcu peronu.
      rail(k, 'z', e * (X - 0.6), Math.min(s * 4.95, s * 7), Math.max(s * 4.95, s * 7), P);
      sign(k, 'mtr_sign_tunnel', e * (X - 0.7), P + 0.62, s * 5.98, 1.7, -e * Q);
    }
  }
  for (const s of sides)
    for (let x = -68; x <= 68; x += 8) k.deco('mtr_track', x, BED, s * TRACK, s > 0 ? 0 : PI);

  // Strop: jasne kasety po bokach, stopniowana kopuła nad środkiem.
  for (const e of [-1, 1])
    k.solid(R(Math.min(e * 16, e * 32.4), Math.max(e * 16, e * 32.4), -WALL, WALL), TOP, TOP + 0.4, 'mtr_ceiling', overhead);
  k.deco('mtr_dome', 0, TOP, 0);
  box(k, 0, TOP + 2.6, 0, 32, 0.4, 28, 'mtr_ceiling', overhead);
  for (const x of [-30, -22, -14, 14, 22, 30]) {
    k.deco('mtr_column_tall', x, BED, 0);
    hit(k, x, BED, 0, 0.8, 12.1, 0.8);
  }

  // Hale biletowe.
  const ticket = (s, half, end) => {
    const m = PANEL;
    deck(k, strip(s, -half, half, WALL + 0.4, end), 0, SLAB, 0.4);
    segmentedWall(k, 'x', s * (end + 0.3), -half - 0.4, half + 0.4, 0, LOW + 0.4, m, door, 0.6);
    for (const e of [-1, 1])
      segmentedWall(k, 'z', e * (half + 0.2), Math.min(s * (WALL + 0.4), s * end), Math.max(s * (WALL + 0.4), s * end), 0, LOW + 0.4, m, [], 0.4);
    k.solid(strip(s, -half, half, WALL + 0.4, end), LOW, LOW + 0.4, 'mtr_ceiling', overhead);
    // Panel za ścianą betonową od strony hali: ten sam jasny materiał co reszta wnętrza.
    for (const e of [-1, 1])
      k.solid(strip(s, Math.min(e * 7, e * half), Math.max(e * 7, e * half), WALL + 0.4, WALL + 0.44), 0, LOW, m, still);
  };
  ticket(1, 16, 28);
  ticket(-1, 13, 27);
  k.rainShelters.push({ position: vec(0, 1, 0), size: vec(160, 18, 60) });
}

/** Dwa biegi po stronie `s`: od antresoli na x = ±8 w dół do x = ±19. */
function flights(k, s) {
  const z = s * 12;
  for (const e of [-1, 1]) {
    k.deco(e * s > 0 ? 'mtr_flight_a' : 'mtr_flight_b', e * 8, P, z, e > 0 ? 0 : PI);
    k.p.ramp({ from: vec(e * 19, P, z), to: vec(e * 8, 0, z), width: 4, material: SLAB, visible: false });
    // Balustrady pasa ruchomego.
    const len = Math.hypot(11, 5);
    for (const d of [-1.75, -0.24])
      box(k, e * 13.5, P / 2 + 0.45, z + s * d, len, 1, 0.12, 'glass_clear', {
        rotation: vec(0, 0, -e * Math.atan2(5, 11)),
        ...hidden,
      });
    // Pełna bryła pod biegiem.
    for (let i = 0; i < 9; i++) {
      const h = 5 * (1 - (i + 1) / 11) - 0.5;
      if (h > 0.2) hit(k, e * (8.5 + i), P, z, 1, h, 3.9);
    }
  }
}

function backRoom(k, s) {
  const z0 = WALL + 0.4,
    z1 = 20.4,
    top = P + 3.4;
  const floor = s > 0 ? 'mtr_rubber' : 'lab_epoxy_floor';
  deck(k, strip(s, -8, 8, z0, z1), P, floor, 0.4);
  segmentedWall(k, 'x', s * (z1 + 0.2), -8.4, 8.4, P, top, PANEL, [], 0.4);
  for (const e of [-1, 1])
    segmentedWall(k, 'z', e * 8.2, Math.min(s * z0, s * z1), Math.max(s * z0, s * z1), P, top, PANEL, [], 0.4);
  k.solid(strip(s, -8, 8, z0, z1), top, top + 0.3, 'mtr_ceiling', overhead);
  for (const x of [-4, 4]) box(k, x, top - 0.03, s * 17.4, 3, 0.06, 0.3, 'light_panel', overhead);
  for (const x of [-5, 5]) {
    // Stalowe ościeże drzwi.
    for (const e of [-1, 1]) box(k, x + e * 1.02, P + 1.3, s * 14.2, 0.06, 2.6, 0.5, 'mtr_steel', still);
    box(k, x, P + 2.62, s * 14.2, 2.1, 0.06, 0.5, 'mtr_steel', still);
    sign(k, s > 0 ? 'mtr_sign_control' : 'mtr_sign_power', x, P + 3, s * 13.94, 1.9, s > 0 ? PI : 0);
    k.light(x, top - 0.4, s * 17.4, s > 0 ? COLOR.warm : COLOR.amber, 8, 7, { floorY: P });
  }
}

function concourses(k, placer) {
  // Hala południowa: linia bramek, przejścia 1,57 m, szeroka bramka z boku.
  const gz = 19.5;
  for (let x = -6.5; x <= 6.5; x += 2) {
    k.deco('mtr_gate', x, 0, gz);
    hit(k, x, 0, gz, 0.42, 1.24, 1.66);
  }
  rail(k, 'x', gz, -16, -6.72, 0);
  rail(k, 'x', gz, 6.72, 9, 0);
  rail(k, 'x', gz, 11, 16, 0);
  for (const x of [9, 11]) box(k, x, 0.6, gz, 0.14, 1.2, 0.14, 'mtr_yellow', still);
  sign(k, 'mtr_sign_platforms', 0, 3.1, gz, 4.4, 0, { back: 'mtr_sign_exit', ceil: LOW });

  // Biletomaty przy ścianie zachodniej, ekrany do wnętrza hali.
  for (const z of [21.6, 22.9, 24.2, 25.5]) {
    k.deco('mtr_ticket_machine', -15.68, 0, z, Q);
    hit(k, -15.68, 0, z, 0.64, 1.95, 0.9);
    poster(k, 'mtr_ticket_screen', -15.385, 1.26, z, 0.6, 0.6, Q);
  }
  sign(k, 'mtr_sign_tickets', -15.93, 2.6, 23.55, 3.2, Q);

  // Punkt obsługi: szklana budka w narożniku wschodnim.
  box(k, 12.5, 0.55, 23.7, 0.5, 1.1, 5, 'mtr_navy', still);
  box(k, 12.4, 1.13, 23.7, 0.8, 0.06, 5.1, 'wood', still);
  box(k, 12.5, 1.98, 23.7, 0.06, 1.64, 5, 'glass_clear', still);
  box(k, 14.25, 1.4, 21.25, 3.5, 2.8, 0.1, PANEL, still);
  box(k, 14.2, 2.96, 23.7, 3.6, 0.32, 5.1, 'mtr_black', overhead);
  for (const z of [21.2, 26.2]) box(k, 12.5, 1.4, z, 0.12, 2.8, 0.12, 'mtr_steel', still);
  sign(k, 'mtr_sign_service', 12.34, 2.96 + 0.5, 23.7, 2.6, -Q);
  box(k, 14.2, 2.78, 23.7, 0.3, 0.04, 3.4, 'light_panel', overhead);

  // Schemat linii na ścianie wschodniej i plakaty.
  const frame = (tex, x, y, z, w, h, yaw) => {
    const along = Math.abs(Math.sin(yaw)) > 0.5;
    box(k, x, y, z, along ? 0.08 : w + 0.14, h + 0.14, along ? w + 0.14 : 0.08, 'mtr_steel', still);
    poster(k, tex, x + Math.sin(yaw) * 0.048, y, z + Math.cos(yaw) * 0.048, w, h, yaw);
  };
  frame('mtr_map', 15.95, 1.9, 17, 4, 2, -Q);
  frame('mtr_map', -12.95, 1.9, -24.6, 3.6, 1.8, Q);
  frame('mtr_ad_atrium', -9.5, 2.1, 27.95, 5, 2.5, PI);
  frame('mtr_ad_kurogane', 8, 2.1, 27.95, 5, 2.5, PI);
  frame('mtr_ad_ramen', 12.95, 1.9, -17.2, 1.4, 2.1, -Q);
  frame('mtr_ad_puls', 12.95, 1.9, -19.6, 1.4, 2.1, -Q);
  frame('mtr_ad_helixa', 12.95, 1.9, -22, 1.4, 2.1, -Q);

  // Kolorowe szkło w halach, jak na ścianach peronów.
  const glass = (tex, x, z, w, yaw) => {
    const along = Math.abs(Math.sin(yaw)) > 0.5;
    box(k, x, 2.05, z, along ? 0.1 : w + 0.2, w / 2 + 0.2, along ? w + 0.2 : 0.1, 'mtr_black', still);
    poster(k, tex, x + Math.sin(yaw) * 0.06, 2.05, z + Math.cos(yaw) * 0.06, w, w / 2, yaw);
  };
  for (const e of [-1, 1]) glass('mtr_wall_cool', e * 7.6, -26.95, 5.6, 0);
  glass('mtr_wall_cool_name', -9.9, -14.49, 5, PI);
  glass('mtr_wall_cool', 10, -14.49, 5, PI);
  glass('mtr_wall_warm', 11.6, 14.49, 5.6, 0);
  glass('mtr_wall_warm', -15.95, 17.2, 4.2, Q);
  // Cokół i żółta linia prowadząca wokół hal.
  const trim = (x0, x1, z0, z1) => {
    k.solid(R(x0, x1, z0, z1), 0, 0.16, 'mtr_steel', still);
    k.solid(R(x0, x1, z0, z1), 3.62, 3.74, 'mtr_yellow', still);
  };
  for (const e of [-1, 1]) {
    const along = (half, a, b) => trim(Math.min(e * half, e * (half - 0.08)), Math.max(e * half, e * (half - 0.08)), a, b);
    along(16, 14.44, 28);
    along(13, -27, -14.44);
    const across = (a, b, z0, z1) => trim(Math.min(e * a, e * b), Math.max(e * a, e * b), z0, z1);
    across(2.4, 15.92, 27.92, 28);
    across(2.4, 12.92, -27, -26.92);
    across(7.1, 15.92, 14.44, 14.52);
    across(7.1, 12.92, -14.52, -14.44);
  }
  for (const z of [-24.6, -25.8]) placer.prop('bw_stn_vending', 12.5, z, 0, -1);

  // Pawilony: kwiaciarnia przy ścianie peronów, zapiekanki w hali północnej.
  const kiosk = (model, tex, x, z, yaw) => {
    k.deco(model, x, 0, z, yaw);
    const c = Math.cos(yaw),
      n = Math.sin(yaw);
    const part = (lx, y, lz, w, h, d) => {
      const odd = Math.abs(n) > 0.5;
      box(k, x + lx * c + lz * n, y + h / 2, z - lx * n + lz * c, odd ? d : w, h, odd ? w : d, 'metal', hidden);
    };
    part(0, 0, -1.1, 4, 2.9, 0.4);
    for (const e of [-1, 1]) part(e * 1.95, 0, -0.05, 0.1, 2.9, 2.3);
    part(0, 0, 0.9, 3.8, 1.06, 0.6);
    part(0, 2.2, 1.1, 4, 0.7, 0.2);
    part(0, 2.78, 0, 4, 0.12, 2.4);
    poster(k, tex, x + n * 1.21, 2.56, z + c * 1.21, 2.5, 0.625, yaw);
    k.light(x + n * 0.4, 2.4, z + c * 0.4, COLOR.warm, 12, 5, { floorY: 0 });
  };
  kiosk('mtr_kiosk_flowers', 'mtr_sign_kwiaty', -12, 15.78, 0);
  kiosk('mtr_kiosk_food', 'mtr_sign_zapiekanki', -11.66, -20, Q);
  for (const z of [-18.2, -21.8]) {
    k.deco('dc_cocktail_table', -7.6, 0, z);
    hit(k, -7.6, 0, z, 0.8, 1.1, 0.8);
  }
  // Ławki i kosze w halach; ławki tyłem do ściany.
  bench(k, 11.5, 0, 14.82, 0);
  bench(k, 9.5, 0, -14.82, PI);
  bin(k, 14, 0, 14.72, 0);
  bin(k, -6, 0, -26.7, 0);
  bin(k, 4.6, 0, 27.7, PI);
  for (const [x, z] of [
    [-5, -24.2],
    [5, -24.2],
  ])
    placer.prop('off_office_planter', x, z, 0, 0);
  sign(k, 'mtr_sign_exit', 0, 3.75, -26.94, 3, 0);
  sign(k, 'mtr_sign_name', 0, 3.75, 27.94, 3, PI);
  for (const x of [-10, -5, 5, 10]) {
    for (const z of [16.8, 22.2, 25.6]) k.deco('mtr_lamp_low', x, LOW, z);
    for (const z of [-17.4, -20.8, -24.2]) k.deco('mtr_lamp_low', x * 0.9, LOW, z);
  }
  for (const x of [-9, 0, 9]) {
    k.light(x, 2.8, 23, COLOR.warm, 20, 11, { floorY: 0 });
    k.light(x, 2.8, -20.5, COLOR.warm, 20, 10, { floorY: 0 });
  }
  k.light(0, 2.8, 16.6, COLOR.warm, 16, 9, { floorY: 0 });
  // Wejście do hal: świetlna rama otworu.
  for (const s of sides) {
    const z = s * 13.97;
    for (const e of [-1, 1]) box(k, e * 7.06, 1.95, z, 0.12, 3.9, 0.06, 'neon_amber', still);
    box(k, 0, 3.86, z, 14.24, 0.12, 0.06, 'neon_amber', still);
  }
  k.deco('mtr_clock_low', 0, LOW, 22.4);
  k.deco('mtr_clock_low', 0, LOW, -18);
}

function bench(k, x, y, z, yaw) {
  k.deco('mtr_bench', x, y, z, yaw);
  const odd = Math.abs(Math.sin(yaw)) > 0.5;
  hit(k, x, y, z, odd ? 0.56 : 2.2, 0.86, odd ? 2.2 : 0.56);
}
function bin(k, x, y, z, yaw) {
  k.deco('mtr_bin', x, y, z, yaw);
  hit(k, x, y, z, 1.06, 0.94, 0.4);
}

function platforms(k, placer) {
  const ads = ['mtr_ad_nereida', 'mtr_ad_puls', 'mtr_ad_helixa', 'mtr_ad_ramen'];
  let ad = 0;
  for (const s of sides) {
    const yaw = s > 0 ? PI : 0; // od ściany w stronę torów
    const wallZ = s * (WALL - 0.05);
    const tone = s > 0 ? 'warm' : 'cool';
    const glass = (tex, x, y, w, h) => {
      box(k, x, y, wallZ, w + 0.2, h + 0.2, 0.1, 'mtr_black', still);
      poster(k, tex, x, y, s * (WALL - 0.11), w, h, yaw);
    };
    for (const e of [-1, 1]) {
      // Świetlne szkło: górny pas 8 × 4 m, dolny 6 × 3 m.
      for (const x of [12.2, 20.4, 28]) {
        const w = x === 28 ? 6.6 : 8;
        glass(`mtr_wall_${tone}${x === 20.4 ? '_name' : ''}`, e * (x === 28 ? 28 : x), 3.3, w, x === 28 ? 3.3 : 4);
      }
      for (const x of [22.4, 28.6]) glass(`mtr_wall_${tone}`, e * x, P + 2.1, 6, 3);
      sign(k, 'mtr_sign_name', e * 25.5, -0.35, s * 13.94, 4.4, yaw);
      for (const x of [21.5, 26.5]) bench(k, e * x, P, s * 13.3, yaw);
      bin(k, e * 24, P, s * 13.55, yaw);
      k.deco('mtr_help_point', e * 29.6, P, s * 13.55, yaw);
      hit(k, e * 29.6, P, s * 13.55, 0.4, 2.1, 0.32);
      // Gabloty w poprzek peronu: pełne osłony, plakat z obu stron.
      for (const [x, z] of [
        [10.6, 8.2],
        [17.4, 8],
        [24.4, 9.4],
      ]) {
        k.deco('mtr_citylight', e * x, P, s * z, Q);
        hit(k, e * x, P, s * z, 0.24, 2.3, 1.36);
        for (const f of [-1, 1])
          poster(k, ads[ad++ % 4], e * x + f * 0.125, P + 1.26, s * z, 1.12, 1.68, f * Q);
      }
      // Reklama na ścianie szczytowej.
      box(k, e * (X - 0.04), P + 2.4, s * 10.4, 0.08, 2.64, 5.14, 'mtr_steel', still);
      poster(k, (e > 0) === (s > 0) ? 'mtr_ad_kurogane' : 'mtr_ad_atrium', e * (X - 0.09), P + 2.4, s * 10.4, 5, 2.5, -e * Q);
      // Kierunek peronu przy dole schodów i nad antresolą.
      sign(k, s > 0 ? 'mtr_sign_track1' : 'mtr_sign_track2', e * 7.9, 2.9, s * 12, 2.6, -e * Q, { ceil: TOP, back: 'mtr_sign_exit' });
      for (const x of [20, 26]) k.deco('mtr_lamp_high', e * x, TOP, s * 9);
      k.light(e * 22, P + 4, s * 9, COLOR.warm, 24, 13, { floorY: P });
      k.light(e * 28.4, P + 2.4, s * 11.6, s > 0 ? COLOR.amber : COLOR.blue, 18, 8, { floorY: P });
      k.light(e * 13, P + 4, s * 7, COLOR.warm, 20, 12, { floorY: P });
    }
    // Pod antresolą: oprawy, ławka i zegar.
    for (const x of [-5, 0, 5]) k.deco('mtr_lamp_low', x, -0.4, s * 10.8);
    for (const x of [-5, 5]) k.light(x, -2.2, s * 10.6, COLOR.warm, 14, 9, { floorY: P });
    bench(k, 0, P, s * 13.6, yaw);
    k.deco('mtr_clock_low', 0, -0.4, s * 8.9);
    k.light(0, 3.2, s * 11, COLOR.warm, 20, 9, { floorY: 0 });
    poster(k, 'mtr_map', 0, P + 2.3, s * 13.985, 3.2, 1.6, yaw);
  }
  k.light(0, 3.4, 0, COLOR.warm, 22, 14, { floorY: 0 });

  // Dyspozytura: pulpit przodem do ściany monitorów.
  k.deco('res_cctv_monitor_wall', 0, P + 0.7, 20.26, PI);
  k.deco('mtr_control_desk', 0, P, 18.4, PI);
  hit(k, 0, P, 18.4, 3, 1.1, 1);
  for (const x of [-0.8, 0.8]) placer.prop('off_office_chair', x, 17.3, P, 0);
  placer.prop('lab_locker_bank', -7.6, 18.2, P, 1);
  placer.prop('off_filing_cabinet', 7.6, 18.2, P, -1);
  poster(k, 'mtr_map', -7.985, P + 1.9, 16, 2, 1, Q);
  poster(k, 'mtr_map', 5.2, P + 1.9, 20.385, 3.2, 1.6, PI);
  // Rozdzielnia.
  for (const x of [-3, 0, 3]) placer.prop('wh_server_rack', x, -19.8, P, 0);
  placer.prop('fus_pulse_transformer', -6.6, -18.8, P, 0);
  placer.prop('fus_pulse_transformer', 6.6, -18.8, P, 0);
}

function eggs(k) {
  poster(k, 'mtr_ee_cat', 2.6, P + 1.6, 13.985, 0.5, 0.5, PI);
  poster(k, 'mtr_ee_ksero', -2.6, P + 1.6, -13.985, 0.5, 0.5, 0);
  // Kartka na boku pawilonu, od strony przejścia.
  poster(k, 'mtr_menu', -11.2, 1.7, -17.975, 0.9, 0.9, 0);
  // Karty i banknoty… zapomniana teczka pod ławką.
  k.deco('mtr_briefcase', 23, P, 13.2, PI);
}

/** Pasażerowie w garniturach: grupki przy krawędzi, samotni przy gablotach, kolejka w halach. */
function passengers(k) {
  const stand = (id, x, y, z, yaw) => k.civilians.push({ id, position: vec(x, y, z), yaw });
  for (const s of sides) {
    const track = s > 0 ? PI : 0;
    const spot = (id, x, a, yaw) => stand(id, x, P, s * a, yaw);
    // Czekający przodem do torów.
    for (const [x, a, d] of [
      [-27.5, 7, 0.2],
      [-20.6, 6.8, -0.25],
      [-14, 7.1, 0.1],
      [-4.2, 6.9, 0.3],
      [4.6, 7.2, -0.2],
      [14.6, 6.8, 0.15],
      [27.2, 7.1, -0.1],
    ])
      spot('metroCommuter', x * s, a, track + d);
    // Rozmawiające pary twarzą w twarz.
    for (const x of [-22.8 * s, 20.8 * s]) {
      spot('metroTalker', x, 10.6, Q);
      spot('metroTalker', x + 1.15, 10.6, -Q);
    }
    for (const x of [-27.5 * s + 0.45, 14.6 * s + 0.45]) k.deco('mtr_briefcase', x, P, s * 7.1, 0.3);
  }
  stand('metroCommuter', -14.4, 0, 22.9, -Q);
  stand('metroCommuter', -14.4, 0, 25.5, -Q + 0.2);
  stand('metroTalker', 11.2, 0, 23.2, Q);
  stand('metroTalker', -9.4, 0, -20.4, -Q);
  stand('metroCommuter', -8.3, 0, -21.8, Q);
  stand('metroCommuter', 5.2, 0, 15.6, PI);
  // Obsługa: zapiekanki, kwiaty, punkt obsługi.
  stand('metroTalker', -11.81, 0, -20, Q);
  stand('metroTalker', -12, 0, 15.63, 0);
  stand('metroTalker', 13.7, 0, 23.6, -Q);
  for (const s of sides)
    for (const [x, z] of [
      [-29.5, 12],
      [29.5, 12],
      [-6.5, 12.6],
      [6.5, 12.6],
      [-2, 11.6],
      [2, 11.6],
      [-23.8, 11.4],
      [23.8, 11.4],
    ])
      k.hideSpots.push(vec(x, P, s * z));
  for (const [x, z] of [
    [-14.5, 18.4],
    [14.5, 18.2],
    [-6, 26.6],
    [-11.4, -15.6],
    [10, -25.8],
    [11.8, -15.6],
  ])
    k.hideSpots.push(vec(x, 0, z));
}

export function build(k) {
  const placer = createPlacer(k);
  hall(k);
  concourses(k, placer);
  platforms(k, placer);
  eggs(k);
  passengers(k);
}

const board = (track, x, y, z, yaw) => ({
  track,
  position: vec(x + Math.sin(yaw) * 0.12, y, z + Math.cos(yaw) * 0.12),
  yaw,
  size: { w: 2.5, h: 0.625 },
});
export function metro(k) {
  const boards = [];
  for (const s of sides)
    for (const e of [-1, 1])
      for (const [model, x, z] of [
        ['mtr_board_high', 20.5, 7.4],
        ['mtr_board_low', 5.4, 9.8],
      ]) {
        k.deco(model, e * x, -1.6, s * z, Q);
        for (const f of [-1, 1]) boards.push(board(s > 0 ? 'peron1' : 'peron2', e * x, -1.6, s * z, f * Q));
      }
  return {
    model: 'mtr_train',
    floorY: P,
    stopX: 0,
    approachM: 97,
    tracks: [
      { id: 'peron1', destination: 'KUROYAMA', accent: COLOR.amber, z: TRACK, direction: 1, firstStopS: 14 },
      { id: 'peron2', destination: 'PORT PÓŁNOCNY', accent: COLOR.blue, z: -TRACK, direction: -1, firstStopS: 44 },
    ],
    boards,
  };
}

function view(name, x, y, z, tx, ty, tz, timeS = 18, fov = 75) {
  const deg = 180 / PI;
  return {
    name,
    x,
    z,
    floorY: y,
    yaw: Math.atan2(x - tx, z - tz) * deg,
    pitch: Math.atan2(ty - y - 1.65, Math.hypot(tx - x, tz - z)) * deg,
    timeS,
    fov,
  };
}
export const shots = [
  view('wejscie', 0, 0, 25, 0, 2, 10),
  view('kladka', 0, 0, 9.5, 12, -3, -6),
  view('peron1-sklad', 25, P, 9, -10, -3.5, 3),
  view('peron2', -25, P, -9, 10, -3, 2, 48),
  view('hala-polnocna', 6, 0, -15.5, -8, 1.5, -24),
  view('dyspozytura', -6, P, 15.4, 1, P + 1.2, 20),
];
