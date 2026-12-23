/**
 * boss6 — „Jaskinia Twina”: naturalna jaskinia, ukryta baza zbuntowanego Rezonanta Twina.
 * node tools/arenas/run/boss6.mjs → src/data/rooms/boss6.json (deterministycznie).
 * Modele: node tools/arenas/run/_boss6Models.mjs (powłoka skały `cave_shell` i sprzęt `cave_*`).
 *
 * Komora ok. 43 × 38 m pod sklepieniem 6–13 m, tunel wejściowy od południa. Kolizja dna płaska (y = 0),
 * ściany to krótkie niewidzialne segmenty `inset` przed stopą skały (piarg u podnóża poza zasięgiem gracza).
 * Kolumny, stalagmity i głazy mają ukryte bryły kolizji; sprzęt bazy Twina stoi przy ścianie północnej.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeJson } from '../lib/arena.mjs';
import { CAVE, POOLS, ceilingY, collisionRadius, planRadius } from './_boss6Cave.mjs';
import { life } from './_boss6Life.mjs';
import { BOULDERS, COLUMNS, CRACK, LED_STRIPS, STALAGMITES, STRINGS } from './_boss6Layout.mjs';
import { SCREENS, stringPath, stripPath } from './_boss6Models.mjs';

const root = (p) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
export const bounds = JSON.parse(readFileSync(root('src/data/render/mapModelBounds.json'), 'utf8'));
const r2 = (v) => Math.round(v * 100) / 100;
const v = (x, y, z) => ({ x: r2(x), y: r2(y), z: r2(z) });
const TAU = Math.PI * 2;

export default function generate() {
  const blocks = [];
  const decor = [];
  const lights = [];
  const decals = [];
  const ambientFx = [];
  const setPieces = [];

  const box = (sx, sy, sz, x, y, z, extra = {}) =>
    blocks.push({ size: v(sx, sy, sz), position: v(x, y, z), visible: false, ...extra });
  const put = (model, x, y, z, yaw = 0, scale = 1) => {
    if (!bounds[model]) throw new Error(`Brak obwiedni ${model} (uruchom _boss6Models.mjs)`);
    decor.push({ model, position: v(x, y, z), yaw: r2(yaw), ...(scale !== 1 ? { scale } : {}) });
  };

  // --- Dno: niewidzialna płyta kolizji (dno rysuje powłoka `cave_shell`).
  box(60, 1, 62, 0, -0.5, 3);
  put('cave_shell', 0, 0, 0);

  // --- Ściana: krótkie segmenty po obrysie kolizji (obrócone długie bloki psują siatkę osiągalności).
  const N = 120;
  const ring = Array.from({ length: N }, (_, i) => {
    const th = (i / N) * TAU;
    const r = collisionRadius(th);
    return [Math.sin(th) * r, -Math.cos(th) * r];
  });
  for (let i = 0; i < N; i++) {
    const [ax, az] = ring[i];
    const [bx, bz] = ring[(i + 1) % N];
    const dx = bx - ax,
      dz = bz - az;
    const len = Math.hypot(dx, dz);
    const mx = (ax + bx) / 2,
      mz = (az + bz) / 2;
    let nx = dz / len,
      nz = -dx / len;
    if (nx * mx + nz * mz < 0) {
      nx = -nx;
      nz = -nz;
    }
    box(len + 0.5, 12, 1, mx + nx * 0.5, 6, mz + nz * 0.5, { rotation: v(0, Math.atan2(-dz, dx), 0) });
  }

  // --- Osłony skalne (bryły kolizji pod modelami z powłoki).
  for (const [x, z, rb, rm] of COLUMNS) {
    const r = rm + (rb - rm) * 0.4;
    for (const yaw of [0, Math.PI / 4]) box(r * 1.62, 11, r * 1.62, x, 5.5, z, { rotation: v(0, yaw, 0) });
  }
  for (const [x, z, h, r] of STALAGMITES) box(r * 1.45, h * 0.88, r * 1.45, x, (h * 0.88) / 2, z);
  for (const [x, z, sx, sy, sz, yaw] of BOULDERS)
    box(sx * 1.55, sy * 1.45, sz * 1.55, x, (sy * 1.45) / 2, z, { rotation: v(0, yaw, 0) });

  // --- Wejście: koniec tunelu na południu, drzwi pokoju w ramie grodzi.
  const doorZ = planRadius(Math.PI) - 1.5;
  put('cave_hatch_frame', 0, 0, doorZ, Math.PI);
  for (const sx of [-1, 1]) box(0.9, 3.75, 0.8, sx * 2.15, 1.875, doorZ);
  box(4.4, 0.6, 0.8, 0, 3.5, doorZ, { walkable: false });

  /** Model w świecie: pozycja lokalna (przód modelu = +Z) → świat. */
  const local = (x, z, yaw, lx, lz) => [
    x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
  ];
  /** Sprzęt z kolizją: rdzeń modelu (bez kabli na dnie) jako niewidzialna bryła obrócona z modelem. */
  const CORE = {
    cave_desk_rig: [2.3, 1.0, 0.9, 0, -0.0],
    cave_comms_desk: [1.6, 1.0, 0.8, 0, 0],
    cave_monitor_wall: [3.1, 2.5, 0.7, 0, -0.05],
    cave_server_rack_a: [0.7, 2.06, 1.0, 0, 0],
    cave_server_rack_b: [0.7, 2.06, 1.0, 0, 0],
    cave_crate_tarp: [1.85, 1.25, 1.0, 0, 0],
    cave_case_stack: [2.1, 1.0, 0.7, 0.05, 0.05],
    cave_generator: [2.4, 1.05, 1.0, -0.2, 0],
    cave_cot: [2.5, 0.6, 0.75, 0.3, 0],
    cave_workbench: [2.0, 1.0, 0.8, 0, 0],
    cave_power_box: [0.7, 1.3, 0.26, 0, 0],
    cave_barrels: [1.25, 0.92, 1.25, 0.3, -0.2],
    cave_training_post: [0.5, 2.05, 0.5, 0, 0],
    cave_tent: [2.3, 1.65, 2.6, 0, 0],
  };
  const gear = (model, x, z, yaw, y = 0) => {
    put(model, x, y, z, yaw);
    const b = bounds[model];
    // Bez wpisu w CORE: obwiednia modelu (cudze zestawy, bryły bez kabli na dnie).
    const core = CORE[model] ?? [
      (b.max[0] - b.min[0]) * 0.92,
      b.max[1],
      (b.max[2] - b.min[2]) * 0.92,
      (b.max[0] + b.min[0]) / 2,
      (b.max[2] + b.min[2]) / 2,
    ];
    const [sx, sy, sz, ox, oz] = core;
    const [cx, cz] = local(x, z, yaw, ox, oz);
    box(sx, sy, sz, cx, y + sy / 2, cz, { rotation: v(0, yaw, 0), walkable: false });
  };
  /** Naklejki ekranów modelu (tafla 6 mm przed obudową). */
  const screens = (model, x, y, z, yaw, textures) => {
    SCREENS[model].forEach((s, i) => {
      const t = textures[i];
      if (!t || s.tilt) return;
      const [px, pz] = local(x, z, yaw, s.x + Math.sin(s.ry) * 0.006, s.z + Math.cos(s.ry) * 0.006);
      decals.push({
        texture: t,
        textureFolder: 'screens',
        surface: 'wall',
        position: v(px, y + s.y, pz),
        size: { w: s.w, h: s.h },
        yaw: r2(yaw + s.ry),
      });
    });
  };
  const light = (x, y, z, color, intensity, range, extra = {}) =>
    lights.push({ position: v(x, y, z), color, intensity, range, ...extra });
  /** Naświetlacz: model i światło przed głowicą (przód lampy = +Z modelu). */
  const lamp = (model, x, z, yaw, color, intensity, range, extra = {}) => {
    put(model, x, 0, z, yaw);
    box(0.5, 2.1, 0.5, x, 1.05, z, { walkable: false });
    const [lx, lz] = local(x, z, yaw, 0, 0.45);
    light(lx, 1.9, lz, color, intensity, range, { floorY: 0, ...extra });
  };
  /** Baza ma czytać się ze środka areny: jej światła wygrywają w puli 8 z bliższymi girlandami. */
  const KEY = { priority: 6 };

  // --- Baza Twina (północ): pomost z kratą, stanowisko z monitorami, ściana ekranów, łączność, serwery.
  const DECK_Y = 0.32;
  put('cave_grate_deck', 0, 0, -15.2, 0);
  blocks.push({ size: v(6, DECK_Y, 3), position: v(0, DECK_Y / 2, -15.2), visible: false, walkable: true });
  blocks.push({ size: v(1.6, 0.16, 0.35), position: v(0, 0.08, -13.52), visible: false, walkable: true });
  gear('cave_desk_rig', 0, -15.0, 0, DECK_Y);
  screens('cave_desk_rig', 0, DECK_Y, -15.0, 0, ['screen_res_radar', 'cmd_ops_graphs', 'screen_status']);
  gear('cave_monitor_wall', -2.0, -16.2, 0.18, DECK_Y);
  screens('cave_monitor_wall', -2.0, DECK_Y, -16.2, 0.18, [
    'cmd_city_map',
    'screen_map',
    'screen_office_analytics',
    'screen_res_audio_wave',
    'screen_fus_grid',
    'lux_monitoring',
  ]);
  gear('cave_comms_desk', 2.3, -15.6, -0.22, DECK_Y);
  screens('cave_comms_desk', 2.3, DECK_Y, -15.6, -0.22, ['screen_comms', 'screen_res_audio_wave']);
  for (const [x, m] of [
    [-1.6, 'cave_server_rack_a'],
    [-0.85, 'cave_server_rack_b'],
    [0.85, 'cave_server_rack_a'],
    [1.6, 'cave_server_rack_b'],
  ])
    gear(m, x, -17.35, 0);
  put('off_office_chair', 0.25, DECK_Y, -14.25, Math.PI + 0.25);
  put('cave_pallet', -4.7, 0, -15.9, 0.3);
  gear('trm_crate_secure', -4.7, -15.9, 0.3, 0.144);
  gear('cave_tent', -7.7, -14.4, 0.8);
  {
    const [tx, tz] = local(-7.7, -14.4, 0.8, 0, 0.3);
    light(tx, 1.15, tz, '#ffb45a', 9, 6, { groundGlow: false, priority: 4 });
  }
  gear('blm_tech_shelf', -4.4, -17.7, 0.12);
  put('cave_pallet', 4.1, 0, -17.1, -0.2);
  gear('wh_weapon_case_stack', 4.1, -17.1, -0.2, 0.144);
  put('cave_pallet', 6.25, 0, -15.15, -0.55);
  put('cave_pallet', 6.95, 0, -15.65, -0.55);
  gear('cave_generator', 6.6, -15.4, -0.55, 0.144);
  put('cave_cable_bundle_a', 0, 0, 0);
  put('cave_cable_bundle_b', 0, 0, 0);
  put('cave_duckboard', 0.2, 0, -12.15, Math.PI / 2 + 0.06);
  put('cave_duckboard', -0.05, 0, -9.85, Math.PI / 2 - 0.08);
  gear('cave_power_box', 4.4, -13.0, 0.45);
  put('cave_cable_main_a', 0, 0, 0);
  put('cave_cable_main_b', 0, 0, 0);
  put('cave_cable_run_a', 3.4, 0, -11.6, 0.5);
  put('cave_cable_run_b', -5.6, 0, -12.6, -0.55);
  put('cave_cable_run_b', 5.6, 0, -14.0, 0.9);
  const screenGlow = { groundGlow: false };
  light(-0.8, 1.6, -14.4, '#b5ffc8', 8, 8, { ...screenGlow, priority: 8 });
  lamp('cave_work_lamp', -5.2, -12.8, 2.05, '#fff1d6', 35, 19, KEY);
  lamp('cave_work_lamp_single', 8.6, -11.2, -2.3, '#ffd59a', 32, 17);
  // Ciepły naświetlacz skierowany na biurka (od strony pola walki).
  lamp('cave_work_lamp_single', 2.9, -12.0, -2.33, '#ffc87a', 24, 11, KEY);

  // --- Skład (zachód): skrzynie pod plandeką, walizki sprzętowe, beczki, naświetlacz w stronę komory.
  gear('cave_crate_tarp', -17.0, -2.6, 1.35);
  gear('cave_crate_tarp', -15.9, -6.9, 0.9);
  gear('cave_case_stack', -17.2, 1.2, 1.7);
  gear('lux_boxes', -17.7, -5.1, 1.2);
  gear('cave_barrels', -14.6, 9.2, 0.4);
  lamp('cave_work_lamp_single', -14.6, -1.2, 1.45, '#ffe2b4', 22, 18);

  // --- Plac ćwiczeń szermierza (zachód, pod girlandą): dwa słupy z nacięciami.
  gear('cave_training_post', -12.4, 1.6, 0.4);
  gear('cave_training_post', -11.2, -4.4, 2.1);

  // --- Warsztat i legowisko (wschód).
  gear('cave_workbench', 17.4, 7.0, -1.45);
  gear('cave_cot', 15.6, 12.2, -2.4);
  gear('cave_power_box', 16.2, 3.4, -1.0);
  gear('cave_case_stack', 18.2, -3.4, -1.3);
  gear('brk_footlocker', 14.1, 10.6, -2.4);
  gear('trm_iskra_case', 18.0, 4.6, -1.5);
  put('cave_cable_run_b', 14.2, 0, 2.2, 1.1);
  lamp('cave_work_lamp', 13.2, 4.2, 1.0, '#ffd59a', 34, 18);
  light(16.9, 1.55, 6.6, '#ffae1a', 6, 5);

  // --- Wylot tunelu (południe): skrzynie, kable od grodzi.
  gear('cave_crate_tarp', 4.6, 15.4, -0.5);
  gear('cave_barrels', -4.4, 15.6, 2.6);
  light(0, 3.2, doorZ - 0.6, '#ffae1a', 8, 9);
  for (const z of [19.8, 22.2]) put('cave_tunnel_arch', 0, 0, z, 0);

  // --- Szczelina w sklepieniu: chłodny słup światła z kapaniem nad kałużą.
  const crackTop = 9.6;
  setPieces.push({
    kind: 'lightShaft',
    position: v(CRACK.x, crackTop, CRACK.z),
    size: v(2.2, crackTop, 1.4),
    color: '#3d7bff',
    intensity: 0.6,
  });
  light(CRACK.x, 7.5, CRACK.z, '#9db4ff', 20, 15);

  // --- Pole walki: skrzynie i beczki jako dodatkowe osłony, naświetlacz od południa na środek.
  gear('cave_crate_tarp', -7.6, -10.6, 0.3);
  gear('cave_barrels', 11.4, -13.0, 1.1);
  gear('cave_case_stack', -11.6, 15.0, 2.4);
  lamp('cave_work_lamp_single', -2.8, 11.2, Math.PI - 0.15, '#fff1d6', 30, 18);

  // --- Taśmy LED na skale: świecąca linia i ciepłe światło omiatające ścianę.
  const STRIP_LIGHT = { neon_amber: '#ffae1a', neon_white: '#fff1d6' };
  LED_STRIPS.forEach((def, i) => {
    put(`cave_led_strip_${'abc'[i]}`, 0, 0, 0);
    const pts = stripPath(def);
    const [x, y, z] = pts[Math.round(0.5 * (pts.length - 1))];
    const l = Math.hypot(x, z);
    // Z dala od skały i słabiej: mocne światło tuż przy ścianie przepalało ją w poszarpane białe łaty.
    light(x - (x / l) * 4.2, y - 0.8, z - (z / l) * 4.2, STRIP_LIGHT[def[3]], def[3] === 'neon_white' ? 15 : 20, 15, {
      groundGlow: false,
    });
  });

  // --- Girlandy żarówek między kolumnami i ścianą.
  STRINGS.forEach((def, i) => {
    const { at } = stringPath(def);
    put(`cave_light_string_${'abcd'[i]}`, 0, 0, 0);
    if (i === 1 || i === 2) return;
    const [x, y, z] = at(0.5);
    // Girlanda nad środkiem komory jest głównym światłem pola walki.
    if (i === 0) light(x, y + 0.6, z, '#ffd59a', 30, 19, { priority: 7 });
    else light(x, y - 0.4, z, '#ffd59a', 7, 10);
  });

  // --- Kałuże w nieckach dna (tafla pod poziomem dna: brzeg wody wyznacza siatka dna) i kapanie.
  POOLS.forEach((p, i) => {
    const c = Math.abs(Math.cos(p.yaw)),
      s = Math.abs(Math.sin(p.yaw));
    const drips = i === 0 ? [v(p.x - 0.6, 0, p.z + 0.2), v(p.x + 0.9, 0, p.z - 0.4)] : [v(p.x + 0.2, 0, p.z - 0.1)];
    setPieces.push({
      kind: 'waterSurface',
      position: v(p.x, -0.024, p.z),
      size: { x: r2(2 * (p.rx * c + p.rz * s)), z: r2(2 * (p.rx * s + p.rz * c)) },
      drips,
    });
    for (const d of drips) ambientFx.push({ kind: 'drip', position: v(d.x, ceilingY(d.x, d.z) - 0.4, d.z), rate: 0.6 });
  });
  for (const [x, z] of [
    [-12.5, -12.5],
    [13.5, 9.5],
    [-15.5, 4.5],
    [3.5, 13.0],
    [-3.5, -3.5],
  ])
    ambientFx.push({ kind: 'drip', position: v(x, ceilingY(x, z) - 0.6, z), rate: 0.4 });
  const [ex, ez] = local(6.6, -15.4, -0.55, 0.75, -0.55);
  ambientFx.push({ kind: 'smoke', position: v(ex, 1.95, ez), rate: 0.5, scale: 0.6 });

  return {
    id: 'boss6',
    name: 'Jaskinia Twina',
    type: 'boss',
    theme: 'cave',
    doorLook: 'none',
    weather: 'caveDamp',
    bossEnemy: 'twin',
    playerSpawn: v(0, 0, 18),
    blocks,
    decor,
    lights,
    decals,
    ambientFx,
    setPieces,
    mechanisms: life({ v, local }),
    spawnPoints: [{ x: 0, z: -12 }],
    doors: [{ id: 'entry', role: 'entry', position: v(0, 1.6, doorZ), size: v(3.4, 3.2, 0.6) }],
    props: [{ kind: 'bossSpawn', position: v(0, 0, -5) }],
    maxAlive: 4,
    minSpawnDistance: 6,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeJson(root('src/data/rooms/boss6.json'), generate());
export { CAVE };
