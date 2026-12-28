// Zachodnie skrzydło (rozbudowa kryjówki) → src/data/hub/expansion.json. Nakładka na `hideout.json`:
// układ bazowy ma zamkniętą bramę, a `src/world/hubExpansion.ts` dokłada kawałki według kupionych stopni.
import {
  C,
  PI,
  Q,
  R,
  box,
  collider,
  column,
  createLayout,
  decor,
  furn,
  fx,
  glow,
  hangLamp,
  hangLantern,
  light,
  neonText,
  panel,
  slab,
  wallX,
  wallZ,
} from './_kit.mjs';
import { FORGE } from './_shell.mjs';
import { DORM_STAGES } from './_dorm.mjs';
import { GUARD_STAGES } from './_guards.mjs';
import { STOCK_SCREEN, STORE_STAGES } from './_store.mjs';
import { DOLNA_STAGES, DOLNA_WAITING } from './_dolna.mjs';

export const WING = R(-70, -50.4, -9, 9);
const HEIGHT = 6.4;
/** Pół szerokości korytarza i środki sal (x). */
const AISLE = 2.9;
const BAYS = [-53.6, -60.2, -66.8];
const PARTITIONS = [-56.9, -63.5];
const DEPTH = WING.z1 - AISLE;
const GATE = { half: 2.1, top: 4.6 };
const DARK = 'kz_block_wall';
/** Główne światło sali: ma się palić, gdy gracz patrzy na nią z korytarza. */
const MAIN = { priority: 2.5 };
const SEEN = { x0: -70.5, x1: -46.5, z0: -9, z1: 9 };
const SEAT = {
  heightM: 0.48,
  offset: { x: -0.002812, y: -0.48, z: 0.333626 },
};
const round = (n) => Math.round(n * 1000) / 1000;

/**
 * Sala w układzie własnym: `u` wzdłuż ściany, `d` od tylnej ściany w stronę korytarza, `a` = 0 patrzy na korytarz.
 * Południowe sale to te same układy obrócone o 180°.
 */
function bay(index, south) {
  const cx = BAYS[index];
  const s = south ? -1 : 1;
  const at = (u, d) => ({
    x: round(cx + s * u),
    z: round(s * (WING.z0 + d)),
  });
  const turn = south ? PI : 0;
  const yaw = (a) => {
    const v = a + turn;
    return v > PI + 1e-6 ? v - 2 * PI : v;
  };
  return {
    at,
    yaw,
    furn(L, model, u, d, a = 0, opts = {}) {
      const { y = 0, ...rest } = opts;
      const p = at(u, d);
      return furn(L, model, p.x, y, p.z, yaw(a), rest);
    },
    decor(L, model, u, d, a = 0, opts = {}) {
      const { y = 0, ...rest } = opts;
      const p = at(u, d);
      return decor(L, model, p.x, y, p.z, yaw(a), rest);
    },
    light(L, u, y, d, color, power, range, opts = {}) {
      const p = at(u, d);
      light(L, p.x, y, p.z, color, power, range, {
        visibleFrom: SEEN,
        frontOnly: true,
        ...opts,
      });
    },
    lamp(L, u, y, d, tone, w = 1.4) {
      const p = at(u, d);
      hangLamp(L, p.x, y, p.z, tone, HEIGHT, w);
    },
    neon(L, text, u, y, d, w, h, a, color, opts) {
      const p = at(u, d);
      neonText(L, text, p.x, y, p.z, w, h, yaw(a), color, opts);
    },
    /** Szyld sali nad belką; ciemna płyta odcina go od korytek i lamp w głębi. */
    sign(L, text, w, color) {
      const p = at(0, DEPTH + 0.17);
      const back = at(0, DEPTH + 0.12);
      neonText(L, text, p.x, 4.62, p.z, w, 0.46, yaw(0), color);
      box(
        L,
        p.x - w / 2 - 0.08,
        p.x + w / 2 + 0.08,
        4.36,
        4.88,
        back.z - 0.02,
        back.z + 0.02,
        DARK,
      );
    },
    glow(L, shape, u, y, d, w, h, a, tint, strength) {
      const p = at(u, d);
      glow(L, shape, p.x, y, p.z, w, h, yaw(a), tint, strength);
    },
    poster(L, texture, u, y, d, w, h, a) {
      const p = at(u, d);
      panel(L, 'poster', texture, p.x, y, p.z, w, h, yaw(a));
    },
    fx(L, kind, u, y, d, rate) {
      const p = at(u, d);
      fx(L, kind, p.x, y, p.z, rate);
    },
    sound(L, kind, u, y, d, gain, radiusM = 9) {
      const p = at(u, d);
      L.sounds.push({
        kind,
        position: { x: p.x, y, z: p.z },
        radiusM,
        ...(gain !== undefined && { gain }),
      });
    },
    /** Żywy ekran; `frame` dokłada obudowę za płaszczyzną. */
    screen(L, mode, u, y, d, w, h, a, tint, { frame = false, seed = 0 } = {}) {
      const p = at(u, d);
      const angle = yaw(a);
      L.screens.push({
        mode,
        position: { x: p.x, y, z: p.z },
        size: { w, h },
        yaw: Math.round(angle * 1e4) / 1e4,
        tint,
        ...(seed && { seed }),
      });
      if (!frame) return;
      const alongX = Math.abs(Math.sin(angle)) < 0.5;
      const back = 0.09;
      const nx = Math.round(Math.sin(angle)),
        nz = Math.round(Math.cos(angle));
      const [x, z] = [
        p.x - nx * (back / 2 + 0.02),
        p.z - nz * (back / 2 + 0.02),
      ];
      const [hx, hz] = alongX
        ? [w / 2 + 0.07, back / 2]
        : [back / 2, w / 2 + 0.07];
      box(
        L,
        x - hx,
        x + hx,
        y - h / 2 - 0.07,
        y + h / 2 + 0.07,
        z - hz,
        z + hz,
        'metal',
      );
    },
    npc(L, id, u, d, facing, def) {
      const p = at(u, d);
      // `facing` w stopniach sali: 0 = korytarz, 90 = +u, 180 = tylna ściana.
      const deg = (facing + (south ? 180 : 0)) % 360;
      const { route, ...rest } = def;
      const npc = {
        id,
        position: { x: p.x, z: p.z },
        rotationDeg: deg,
        ...rest,
      };
      if (route)
        npc.route = {
          mode: 'pingpong',
          pauseS: 0,
          moveAnimation: 'Walk_Loop',
          pauseAnimation: 'Idle_Loop',
          points: route.map(([ru, rd, stop]) => ({
            ...at(ru, rd),
            ...(stop && {
              stop: {
                ...stop,
                yawDeg: (stop.yawDeg + (south ? 180 : 0)) % 360,
              },
            }),
          })),
        };
      L.npcs.push(npc);
    },
  };
}

/** Haker przy klawiaturze: siedzi na stołku 0,8 m od środka biurka. */
const typist = (accent, look) => ({
  animation: 'Sitting_Idle_Loop',
  typing: true,
  seat: SEAT,
  accent,
  look,
});
const build = (shoulders, extra = {}) => ({
  shoulders,
  arms: 0.82,
  chest: 0.88,
  waist: 0.86,
  hips: 1,
  legs: 0.9,
  ...extra,
});

/** Kawałek nakładki: pusty układ z polami skrzydła i warunkiem widoczności. */
function piece(when, fill) {
  const L = { ...createLayout(), screens: [], flyers: [], sounds: [] };
  fill(L);
  const out = { when };
  if (L.gear) out.gear = L.gear;
  for (const [key, list] of Object.entries(L))
    if (Array.isArray(list) && list.length) out[key] = list;
  return out;
}

/** Stanowisko hakera: biurko, trzy żywe monitory i stołek. */
function hackerDesk(L, b, u, d, a, seed) {
  b.furn(L, 'kz_hacker_desk', u, d, a, { fit: true });
  const c = Math.cos(a),
    s = Math.sin(a);
  // Punkt w osiach biurka (x w prawo, z do siedzącego) → osie sali.
  const on = (x, z) => [u + x * c + z * s, d - x * s + z * c];
  // Szyby zmierzone w modelu `kz_hacker_desk`: trzy dolne monitory i dwa górne.
  for (const [x, y, z, w, h, mode, tint, i] of [
    [0, 1.0785, 0.04, 0.498, 0.311, 'code', C.green, 0],
    [-0.68, 1.0885, 0.02, 0.48, 0.311, 'ledger', C.blue, 1],
    [0.68, 1.0785, 0.02, 0.462, 0.297, 'breach', C.amber, 2],
    [-0.34, 1.4885, -0.05, 0.4, 0.257, 'network', C.blue, 3],
    [0.36, 1.4785, -0.05, 0.352, 0.243, 'wave', C.green, 4],
  ]) {
    const [su, sd] = on(x, z);
    b.screen(L, mode, su, y, sd, w, h, a, tint, { seed: seed * 3 + i + 1 });
  }
  const [cu, cd] = on(0, 0.88);
  b.furn(L, 'kz_bar_stool', cu, cd, a + PI, { h: 0.48 });
  b.decor(L, 'kz_snacks', ...on(0.75, 0.75), 0.4, { y: 0.01 });
  b.sound(L, 'keys', u, 1, d);
  return [cu, cd];
}

function hackers(b) {
  const when = (min) => ({ facility: 'hackers', min });
  return [
    piece(when(1), (L) => {
      b.decor(L, 'kz_net_floor', 0, 2.2, 0, { y: 0.004 });
      const [u, d] = hackerDesk(L, b, 0, 0.75, 0, 1);
      b.npc(L, 'szpula', u, d, 180, {
        ...typist('blue', {
          face: 'kuba',
          shade: 1,
          headwear: 'hood',
          torso: 'hoodie',
          prop: 'none',
          physique: build(0.86),
          colors: { outer: '#26304a', shirt: '#4b5040', pants: '#1f242e' },
        }),
      });
      b.screen(L, 'code', 0, 3.1, 0.14, 3.6, 1.5, 0, C.green, {
        frame: true,
        seed: 20,
      });
      b.glow(L, 'soft', 0, 3.1, 0.06, 5.4, 3, 0, C.green, 0.3);
      b.sign(L, 'GRUPA HAKERSKA', 3.4, C.blue);
      b.light(L, 0, 2.5, 2.4, C.blue, 24, 9, MAIN);
      b.lamp(L, 0, 4.1, 3.6, 'blue');
      b.decor(L, 'kz_floor_cables', 0.6, 2.9, 0.1, { y: 0.01, scale: 0.7 });
    }),
    piece(when(2), (L) => {
      const [u, d] = hackerDesk(L, b, -2.55, 3.7, Q, 2);
      b.npc(L, 'klin', u, d, 270, {
        ...typist('green', {
          face: 'bruno',
          shade: 5,
          headwear: 'headphones',
          torso: 'vest',
          prop: 'none',
          girth: 1.08,
          physique: build(0.98, { belly: 0.05 }),
          colors: { outer: '#39424c', shirt: '#8a6a32', pants: '#2b2f3a' },
        }),
      });
      b.furn(L, 'kz_crt_wall', -2.18, 0.5, 0, { scale: 0.9 });
      b.light(L, -1.9, 2.3, 4, C.green, 8, 5);
    }),
    piece(when(3), (L) => {
      const [u, d] = hackerDesk(L, b, 2.55, 3.7, -Q, 3);
      b.npc(L, 'mrowka', u, d, 90, {
        ...typist('violet', {
          face: 'kaja',
          shade: 9,
          headwear: 'glasses',
          torso: 'jacket',
          prop: 'none',
          physique: build(0.82, { bust: 0.02 }),
          colors: { outer: '#4a3b6b', shirt: '#b18d3d', pants: '#252a38' },
        }),
      });
      b.furn(L, 'kz_server_core', 2.28, 0.92, 0, { scale: 0.54 });
      b.screen(L, 'network', 3.0, 2.58, 3.7, 2.8, 1.4, -Q, C.blue, {
        frame: true,
        seed: 21,
      });
      b.screen(L, 'breach', -3.0, 2.58, 3.7, 2.6, 1.4, Q, C.amber, {
        frame: true,
        seed: 22,
      });
      b.decor(L, 'kz_net_nest', 0, 1.7, 0, { y: 4.2 });
      b.light(L, 1.9, 2.4, 3.2, C.violet, 8, 5);
    }),
  ];
}

function radio(b) {
  const when = (min) => ({ facility: 'radio', min });
  return [
    piece(when(1), (L) => {
      b.furn(L, 'kz_radio_booth', 0, 1.5, 0, { fit: true });
      b.furn(L, 'kz_bar_stool', 0, 3.15, 0, { h: 0.48 });
      b.npc(L, 'tuba', 0, 3.15, 180, {
        animation: 'Sitting_Talking_Loop',
        seat: SEAT,
        accent: 'amber',
        look: {
          face: 'marek',
          shade: 6,
          headwear: 'headphones',
          torso: 'jacket',
          prop: 'none',
          girth: 1.12,
          physique: build(1.04, { belly: 0.07 }),
          colors: { outer: '#6b4a22', shirt: '#39424c', pants: '#2b2f3a' },
        },
      });
      b.neon(L, 'NA ANTENIE', 0, 3.25, 0.06, 2.4, 0.42, 0, C.amber, {
        flicker: { pattern: 'pulse', strength: 0.2, periodS: 4 },
      });
      b.sign(L, 'PIRACKIE RADIO', 3.4, C.amber);
      b.decor(L, 'kz_rug', 0, 3.7, 0, { y: 0.005, scale: 0.95 });
      b.light(L, 0, 2.6, 3.1, C.amber, 21, 9, MAIN);
      b.sound(L, 'radio', 0, 1.6, 2, 0.34);
      b.lamp(L, 0, 4.1, 3.6, 'amber');
    }),
    piece(when(2), (L) => {
      b.furn(L, 'kz_radio_rack', 2.65, 3.7, -Q);
      // Drugi stelaż zamyka kąt za kabiną: bez niego gracz mógł tam wpaść i nie wyjść.
      b.furn(L, 'kz_radio_rack', 2.65, 1.6, -Q);
      b.npc(L, 'korba', 1.4, 3.7, 90, {
        animation: 'Interact',
        accent: 'amber',
        look: {
          face: 'pawel',
          shade: 8,
          headwear: 'cap',
          torso: 'vest',
          prop: 'toolbelt',
          physique: build(0.92),
          colors: { outer: '#39424c', shirt: '#7a6236', pants: '#262a30' },
        },
      });
      b.screen(L, 'wave', 3.0, 2.79, 3.7, 2.6, 1, -Q, C.amber, {
        frame: true,
        seed: 30,
      });
      b.light(L, 1.9, 2.4, 4.2, C.white, 6, 5);
    }),
    piece(when(3), (L) => {
      b.furn(L, 'kz_dish', 2.3, 5.1, 0.6, { fit: true });
      b.furn(L, 'kz_booth_sofa', -2.6, 3.3, Q, { fit: true });
      b.npc(L, 'balbina', -2.48, 3.75, 90, {
        animation: 'Sitting_Idle_Loop',
        seat: SEAT,
        accent: 'white',
        look: {
          face: 'irena',
          shade: 4,
          headwear: 'bandana',
          torso: 'coat',
          prop: 'none',
          physique: build(0.86, { bust: 0.03, hips: 1.1 }),
          colors: { outer: '#5a4a63', shirt: '#c9a25a', pants: '#343140' },
        },
      });
      b.neon(L, 'GŁOS KAMIENNEJ', 0, 3.85, 0.06, 4.2, 0.6, 0, C.violet);
      b.poster(L, 'met_iskra_nie_gasniemy', -3.13, 2.2, 3.3, 1.2, 1.6, Q);
      b.furn(L, 'kz_floor_lamp', -2.75, 1.5, 0, { inset: 0.1 });
      b.light(L, -2, 2, 3.4, C.violet, 8, 5);
    }),
  ];
}

function miners(b) {
  const when = (min) => ({ facility: 'miners', min });
  return [
    piece(when(1), (L) => {
      b.furn(L, 'kz_server_rows', 0, 0.55, 0);
      b.screen(L, 'mine', 0, 3.15, 0.14, 2.8, 1.2, 0, C.green, {
        frame: true,
        seed: 40,
      });
      b.sign(L, 'KOPALNIA NOX', 3, C.green);
      b.furn(L, 'kz_switchgear', 2.7, 5, -Q);
      b.decor(L, 'kz_floor_cables', 0.4, 2, 0, { y: 0.01, scale: 0.8 });
      b.light(L, 0, 2.2, 2.2, C.green, 18, 8, MAIN);
      b.sound(L, 'hum', 0, 1.4, 0.8, 0.16);
      b.lamp(L, 0, 4.1, 3.6, 'white');
    }),
    piece(when(2), (L) => {
      b.furn(L, 'kz_server_rows', -2.7, 3.45, Q, { scale: 0.9 });
      b.decor(L, 'kz_wall_fan', -2.1, 0, 0, { y: 2.6 });
      b.decor(L, 'kz_wall_fan', 2.1, 0, 0, { y: 2.6 });
      b.npc(L, 'cewka', -1.6, 2.1, 270, {
        animation: 'Walk_Loop',
        accent: 'green',
        look: {
          face: 'jarek',
          shade: 7,
          headwear: 'goggles',
          torso: 'vest',
          prop: 'wrench',
          physique: build(0.9),
          colors: { outer: '#4e7131', shirt: '#2f3540', pants: '#3a4630' },
        },
        route: [
          [-1.6, 2.1, { pauseS: 9, animation: 'Interact', yawDeg: 270 }],
          [-1.6, 5, { pauseS: 11, animation: 'Fixing_Kneeling', yawDeg: 270 }],
        ],
      });
      b.fx(L, 'steam', -2.6, 2.3, 2.4, 0.4);
      b.light(L, -1.7, 2.3, 4.4, C.blue, 7, 5);
    }),
    piece(when(3), (L) => {
      // Z boku: na środku zasłaniał ekran wydobycia.
      b.furn(L, 'kz_server_core', 1.4, 3.3, 0, { scale: 0.7, fit: true });
      b.sound(L, 'generator', 1.4, 1.6, 3.3, 0.2);
      b.furn(L, 'kz_capacitor_bank', 2.8, 3.3, -Q);
      b.furn(L, 'kz_capacitor_bank', 2.8, 1.75, -Q);
      b.decor(L, 'kz_cable_span', 0.5, 3.1, 0, { y: 3.7, scale: 0.72 });
      b.fx(L, 'sparks', 2.6, 1.1, 3.1, 0.4);
      b.glow(L, 'radial', 1.4, 1.5, 4.5, 3, 3, 0, C.green, 0.3);
      b.light(L, 1.2, 3.2, 4.6, C.green, 10, 6);
    }),
  ];
}

function drones(b) {
  const when = (min) => ({ facility: 'drones', min });
  const flyer = (L, u, d, radius, y, speed, phase) => {
    const p = b.at(u, d);
    L.flyers.push({
      center: { x: p.x, y, z: p.z },
      radius,
      speed,
      phase,
    });
  };
  return [
    piece(when(1), (L) => {
      b.furn(L, 'kz_drone_racks', -0.25, 0.7, 0);
      b.furn(L, 'kz_mira_table', -1.7, 3.2, 0);
      b.npc(L, 'sroka', -1.7, 4.3, 180, {
        animation: 'PickUp_Table',
        accent: 'white',
        look: {
          face: 'ewa',
          shade: 3,
          headwear: 'cap_stripe',
          torso: 'apron',
          prop: 'pouches',
          physique: build(0.84, { bust: 0.02 }),
          colors: { outer: '#6c7078', shirt: '#9d7126', pants: '#2b2f3a' },
        },
      });
      b.sign(L, 'GNIAZDO DRONÓW', 3.4, C.white);
      b.screen(L, 'radar', 0, 3.2, 0.14, 2.2, 1.3, 0, C.blue, {
        frame: true,
        seed: 50,
      });
      b.light(L, 0, 2.7, 2.6, C.white, 19, 9, MAIN);
      b.lamp(L, 0, 4.1, 3.6, 'white');
      flyer(L, 0.6, 3.4, 1.1, 3.3, 0.5, 0);
      b.sound(L, 'hum', 0.6, 3.2, 3.4, 0.09);
    }),
    piece(when(2), (L) => {
      b.furn(L, 'kz_ammo_bench', 2.75, 2.9, -Q);
      b.furn(L, 'kz_parts_shelf', 2.8, 4.9, -Q, { scale: 0.9 });
      b.npc(L, 'lotka', 1.7, 2.9, 90, {
        animation: 'Interact',
        accent: 'blue',
        look: {
          face: 'witek',
          shade: 1,
          headwear: 'goggles',
          torso: 'jacket',
          prop: 'none',
          physique: build(0.94),
          colors: { outer: '#36507a', shirt: '#c7c2b4', pants: '#262a30' },
        },
      });
      b.furn(L, 'kz_tool_wall', -2.88, 3.2, Q, { y: 0.9 });
      // Kąt między regałem a warsztatem byłby pułapką: dało się tam wskoczyć, ale nie wyjść.
      b.furn(L, 'kz_barrels', 2.75, 0.75, 0);
      b.furn(L, 'kz_loot_crates', 2.75, 1.5, 0, { scale: 0.9 });
      b.fx(L, 'sparks', 2.6, 1.1, 2.9, 0.5);
      b.light(L, 1.9, 2.4, 4, C.blue, 8, 5);
    }),
    piece(when(3), (L) => {
      b.decor(L, 'pr_drone', -1.7, 3.2, 0.5, { y: 1.12, scale: 0.55 });
      b.furn(L, 'res_drone_charging_dock', -2.68, 5.2, Q, { scale: 0.7 });
      flyer(L, -0.4, 5.9, 2.4, 3.8, 0.42, 2.1);
      // Nad korytarzem, pod girlandami i lampami, między belkami obu rzędów sal.
      flyer(L, 0.4, 9, 1.8, 3.35, 0.34, 4.2);
      b.screen(L, 'cargo', 3.0, 2.6, 2.7, 2.2, 1.2, -Q, C.white, {
        frame: true,
        seed: 51,
      });
      b.light(L, -1.9, 2.2, 5, C.white, 6, 5);
    }),
  ];
}

function smugglers(b) {
  const when = (min) => ({ facility: 'smugglers', min });
  return [
    piece(when(1), (L) => {
      b.furn(L, 'kz_loot_crates', -2.4, 3.5, 0.15);
      b.furn(L, 'kz_loot_crates', -1.3, 3.3, 0, { scale: 0.9 });
      b.furn(L, 'kz_pallet', -2.3, 4.8, 0);
      b.furn(L, 'kz_mail_rack', 2.85, 3.5, -Q);
      b.npc(L, 'garda', 0.6, 4, 0, {
        animation: 'Idle_Talking_Loop',
        accent: 'amber',
        look: {
          face: 'lucja',
          shade: 6,
          headwear: 'beanie',
          torso: 'coat',
          prop: 'satchel',
          physique: build(0.92, { bust: 0.025, hips: 1.05 }),
          colors: { outer: '#574733', shirt: '#6d7f4a', pants: '#2f2b28' },
        },
      });
      b.sign(L, 'PRZEMYTNICY', 3, C.amber);
      b.screen(L, 'cargo', 3.0, 2.7, 3.5, 2.2, 1.14, -Q, C.amber, {
        frame: true,
        seed: 60,
      });
      b.light(L, 0, 2.7, 3.2, C.amber, 18, 9, MAIN);
      b.lamp(L, 0, 4.1, 3.6, 'amber');
    }),
    piece(when(2), (L) => {
      b.furn(L, 'kz_cargo_bike', -0.95, 5.75, 0, { h: 1.1, inset: 0.05 });
      b.sound(L, 'wind', -2.8, 2, 5.6, 0.14);
      b.furn(L, 'kz_barrels', 2.55, 5.3, 0);
      b.npc(L, 'trop', 1.75, 3.1, 90, {
        animation: 'PickUp_Table',
        accent: 'white',
        look: {
          face: 'grzes',
          shade: 2,
          headwear: 'cap',
          torso: 'hoodie',
          prop: 'backpack',
          physique: build(0.96),
          colors: { outer: '#4d5b41', shirt: '#8c8577', pants: '#2b2f3a' },
        },
      });
      b.light(L, 1.8, 2.3, 5, C.white, 6, 5);
    }),
    piece(when(3), (L) => {
      b.furn(L, 'kz_container_ochre', 0, 1.3, 0);
      b.furn(L, 'kz_container_navy', 0, 1.3, 0, { y: 2.59 });
      b.furn(L, 'kz_loot_crates', -2.35, 4.8, 0.3, { y: 0.4, scale: 0.8 });
      {
        const p = b.at(1.4, 2.7);
        hangLantern(L, 'amber', p.x, 2.65, p.z, HEIGHT);
      }
      b.glow(L, 'soft', 0, 2.7, 2.56, 5.4, 4.4, 0, C.amber, 0.22);
      b.light(L, -1.8, 2.6, 4, C.amber, 9, 6);
    }),
  ];
}

function intel(b) {
  const when = (min) => ({ facility: 'intel', min });
  return [
    piece(when(1), (L) => {
      b.decor(L, 'kz_case_board', 0, 0.16, 0, { y: 0.95 });
      b.furn(L, 'kz_bookcase', -2.2, 0.22, 0);
      b.npc(L, 'echo', 0.5, 1.35, 180, {
        animation: 'Idle_Loop',
        accent: 'violet',
        look: {
          face: 'wiesia',
          shade: 9,
          headwear: 'glasses',
          torso: 'coat',
          prop: 'none',
          physique: build(0.82, { bust: 0.025, hips: 1.05 }),
          colors: { outer: '#3a3350', shirt: '#c9c1b0', pants: '#22222c' },
        },
      });
      b.sign(L, 'GIEŁDA SEKRETÓW', 3.6, C.violet);
      b.poster(L, 'ech_kurogane_target', 2.4, 1.9, 0.02, 1.1, 1.5, 0);
      b.glow(L, 'soft', 0, 1.9, 0.3, 4, 2.6, 0, C.white, 0.18);
      b.light(L, 0, 2.6, 2.2, C.violet, 24, 9, MAIN);
      b.lamp(L, 0, 4.1, 3.6, 'violet');
      b.decor(L, 'kz_rug', 0, 3.3, 0, { y: 0.005, scale: 0.9 });
    }),
    piece(when(2), (L) => {
      b.furn(L, 'kz_holo_table', 0, 3.4, 0);
      b.sound(L, 'screens', 0, 1, 3.4, 0.12);
      b.screen(L, 'network', 0, 3.3, 0.14, 3, 1.3, 0, C.violet, {
        frame: true,
        seed: 70,
      });
      b.npc(L, 'szyfr', -1.25, 3.4, 90, {
        animation: 'Idle_Torch_Loop',
        accent: 'white',
        look: {
          face: 'feliks',
          shade: 0,
          headwear: 'none',
          torso: 'jacket',
          prop: 'satchel',
          physique: build(0.96),
          colors: { outer: '#30384a', shirt: '#7a6a8a', pants: '#24262e' },
        },
      });
      b.glow(L, 'radial', 0, 1.6, 3.9, 2.4, 1.8, 0, C.violet, 0.35);
    }),
    piece(when(3), (L) => {
      b.furn(L, 'kz_lockers', -2.8, 4.2, Q);
      const [u, d] = hackerDesk(L, b, 2.55, 3.7, -Q, 7);
      b.npc(L, 'cisza', u, d, 90, {
        ...typist('violet', {
          face: 'bogna',
          shade: 8,
          headwear: 'headphones',
          torso: 'vest',
          prop: 'none',
          physique: build(0.88),
          colors: { outer: '#3f3f4a', shirt: '#6b4a7a', pants: '#24262e' },
        }),
      });
      b.screen(L, 'secret', 3.0, 2.58, 3.7, 2.7, 1.4, -Q, C.violet, {
        frame: true,
        seed: 71,
      });
      b.light(L, 1.8, 2.3, 4.2, C.blue, 7, 5);
    }),
  ];
}

/** Plan albo ulotka na tylnej ścianie pustej sali, w kolejności sal. */
const PLANS = [
  'kz_hook_map',
  'met_iskra_metro_jest_nasze',
  'met_track_voltage',
  'poster_iskra_recruit',
  'met_iskra_stencil_map',
  'met_route_m1',
];

/** Sala przed zakupem: ciemno, plandeka i rzeczy, których nikt nie wyniósł. */
function vacant(b, facility, variant) {
  return piece({ facility, max: 0 }, (L) => {
    if (variant % 2) {
      b.furn(L, 'kz_tarp', 0, 2.1, 0, { inset: 0.15, scale: 0.9 });
      b.furn(L, 'kz_pallet', 2.2, 4.4, 0);
    } else {
      b.furn(L, 'kz_barrels', -2.2, 1, 0);
      b.furn(L, 'kz_pallet', -0.6, 0.9, 0);
      b.furn(L, 'kz_ladder', 1.7, 0.8, 0);
      b.furn(L, 'kz_sandbags', 1.4, 3.4, 0);
    }
    b.neon(
      L,
      'DO ZAGOSPODAROWANIA',
      0,
      4.62,
      DEPTH + 0.17,
      3.4,
      0.34,
      0,
      C.white,
      {
        flicker: { pattern: 'pulse', strength: 0.5, periodS: 3 },
      },
    );
    b.decor(L, 'kz_tube_off', 0, 3.6, 0, { y: 4.1 });
    // Lampa robocza, narzędzia i plan na ścianie: ekipa już tu mierzyła.
    b.furn(
      L,
      'kz_tool_cart',
      variant % 2 ? -2.4 : 2.5,
      3.9,
      variant % 2 ? Q : -Q,
    );
    b.decor(L, 'kz_floor_lamp', variant % 2 ? -2.3 : 2.4, 2.6, 0);
    b.poster(L, PLANS[variant], 0, 2.1, 0.03, 1.5, 1.9, 0);
    b.light(L, variant % 2 ? -2 : 2, 1.7, 2.9, C.white, 5, 5);
  });
}

/** Korytarz, ściany i brama do miasta przeniesiona na koniec skrzydła. */
function shell(L) {
  const r = WING;
  const up = { ceiling: true };
  slab(L, { ...r, x1: FORGE.x0 }, -0.4, 0, 'kz_forge_floor');
  wallX(L, r.x0 - 0.4, r.x1, r.z0 - 0.4, r.z0, 0, HEIGHT, DARK);
  wallX(L, r.x0 - 0.4, r.x1, r.z1, r.z1 + 0.4, 0, HEIGHT, DARK);
  wallZ(L, r.z0, r.z1, r.x0 - 0.4, r.x0, 0, HEIGHT, DARK);
  slab(L, r, HEIGHT, HEIGHT + 0.3, DARK, up);
  // Mur Kuźni z otworem po podniesionej bramie; nadproże ostrzegawcze zamyka otwór od dołu.
  wallZ(L, FORGE.z0, FORGE.z1, FORGE.x0 - 0.4, FORGE.x0, 0, 8, DARK, [
    { a: -GATE.half, b: GATE.half, top: GATE.top + 0.25 },
  ]);
  for (const s of [-1, 1])
    box(
      L,
      -50.5,
      -49.85,
      0,
      GATE.top + 0.25,
      s > 0 ? GATE.half - 0.02 : -GATE.half - 0.23,
      s > 0 ? GATE.half + 0.23 : -GATE.half + 0.02,
      'hivis',
    );
  box(
    L,
    -50.5,
    -49.85,
    GATE.top,
    GATE.top + 0.25,
    -GATE.half,
    GATE.half,
    'hivis',
  );
  // Zwinięta roleta.
  box(L, -49.98, -49.5, 4.86, 5.3, -2.3, 2.3, 'metal');
  for (const z of [-1.3, 0, 1.3])
    box(L, -49.5, -49.47, 4.94, 5.22, z - 0.5, z + 0.5, 'rust');
  // Ścianki między salami i belki nad ich wejściami.
  for (const x of PARTITIONS)
    for (const s of [-1, 1]) {
      const [z0, z1] = s < 0 ? [r.z0, -AISLE - 0.25] : [AISLE + 0.25, r.z1];
      box(L, x - 0.15, x + 0.15, 0, 3.4, z0, z1, DARK);
      column(L, x, s * AISLE, 4.2, s < 0 ? 0 : PI);
    }
  for (const s of [-1, 1]) {
    for (const x of [r.x0 + 0.25, r.x1 - 0.3])
      column(L, x, s * AISLE, 4.2, s < 0 ? 0 : PI);
    box(L, r.x0, r.x1, 4.2, 4.36, s * AISLE - 0.12, s * AISLE + 0.12, 'rust');
    for (const x of [-68.6, -62, -55.4]) {
      decor(L, 'kz_cable_tray', x, 5.3, s * 5.2, 0);
      decor(L, 'kz_pipe_run', x, HEIGHT - 0.69, s * 7.6, 0);
    }
  }
  for (const x of [-65.2, -58.6, -52.6])
    box(L, x - 0.15, x + 0.15, HEIGHT - 0.35, HEIGHT, r.z0, r.z1, 'rust', up);
  // Brama do miasta.
  decor(L, 'kz_gate_shutter', r.x0 + 0.28, 0, 0, Q);
  collider(L, r.x0, r.x0 + 0.6, 0, 5, -2.3, 2.3);
  // Tablica łupu nad bramą: widać ją przez całe skrzydło i z Kuźni.
  L.screens.push({
    mode: 'counter',
    position: { x: r.x0 + 0.17, y: 5.73, z: 0 },
    size: { w: 6.4, h: 1.05 },
    yaw: 1.5708,
    tint: C.amber,
  });
  box(L, r.x0, r.x0 + 0.13, 5.13, 6.32, -3.28, 3.28, 'metal');
  for (const s of [-1, 1]) {
    decor(L, 'kz_floor_cables', -61.5, 0.01, s * 2.45, 0, { scale: 0.95 });
    furn(L, 'kz_bench', -56.9, 0, s * 2.35, s < 0 ? 0 : PI, { fit: true });
  }
  // Wysoko pod stropem: niżej zasłaniałyby tablicę łupu na końcu korytarza.
  for (const x of [-63.5, -60.2, -53.6])
    hangLamp(L, x, 5, 0, 'amber', HEIGHT, 1.6);
  for (const x of [-64.4, -55.8])
    light(L, x, 3.9, 0, C.amber, 14, 9, { visibleFrom: SEEN });
  neonText(L, 'SKRZYDŁO ZACHODNIE', -50.52, 5.35, 0, 4.4, 0.5, -Q, C.amber);
  L.zones.push({
    id: 'wing',
    label: 'Skrzydło zachodnie',
    rect: { x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1 },
    color: 'violet',
  });
  L.rooms.push({
    id: 'wing',
    parent: 'forge',
    rect: { x0: -72, x1: -50.38, z0: -10, z1: 10 },
    door: {
      x0: -50.6,
      x1: -49.8,
      z0: -GATE.half - 0.1,
      z1: GATE.half + 0.1,
      y1: GATE.top + 0.1,
    },
  });
}

export function buildWing(base) {
  const near = (p, x, y, z) =>
    Math.hypot(p.x - x, p.y - y, p.z - z) < 0.01 && { position: p };
  const pick = (list, test, what) => {
    const found = list.filter(test);
    if (found.length !== 1)
      throw new Error(`Rozbudowa: ${what} — znaleziono ${found.length}.`);
    return found[0].position;
  };
  const remove = {
    blocks: [
      pick(
        base.blocks,
        (b) => near(b.position, -50.2, 4, 0),
        'zachodni mur Kuźni',
      ),
      pick(
        base.blocks,
        (b) => near(b.position, -49.7, 2.5, 0),
        'kolider bramy',
      ),
    ],
    decor: [
      pick(base.decor, (d) => d.model === 'kz_gate_shutter', 'roleta bramy'),
    ],
  };
  // Brama odjeżdża na koniec skrzydła, a z nią to, co przy niej: nasłuch i ślady „Pukania”.
  const gone =
    WING.x0 +
    0.28 -
    pick(base.decor, (d) => d.model === 'kz_gate_shutter', 'roleta bramy').x;
  const beside = { x: round(gone), y: 0, z: 0 };
  // Dzwonek między roletą a słupem.
  const bell = { ...beside, z: 0.27 };
  const shift = {
    look_gate: beside,
    termos: beside,
    dzwonek: bell,
    pukanie: bell,
  };
  const slots = [
    ['hackers', hackers, 0, false],
    ['radio', radio, 0, true],
    ['miners', miners, 1, false],
    ['drones', drones, 1, true],
    ['intel', intel, 2, false],
    ['smugglers', smugglers, 2, true],
  ];
  return {
    layoutId: base.id,
    open: {
      remove,
      shift,
      playerSpawn: { x: -68.2, y: 0, z: 0 },
      playerSpawnYawDeg: -90,
    },
    // Po zakupie gracz staje przed nową salą (`?built=<id>`); yaw kamery: 0 = −Z.
    reveal: Object.fromEntries(
      slots.map(([id, , i, south]) => [
        id,
        { x: BAYS[i], z: south ? -1.6 : 1.6, yawDeg: south ? 180 : 0 },
      ]),
    ),
    pieces: [
      piece({}, (L) => {
        L.screens.push(STOCK_SCREEN);
        neonText(
          L,
          'KAMIENNA · POZIOM {level}',
          -49.96,
          6.9,
          0,
          5,
          0.56,
          Q,
          C.amber,
        );
      }),
      piece({ bought: 1 }, shell),
      ...slots.flatMap(([id, fill, i, south], n) => [
        vacant(bay(i, south), id, n),
        ...fill(bay(i, south)),
      ]),
      // Każdy poziom kryjówki widać w korytarzu skrzydła albo od strony Kuźni (2 = otwarcie bramy).
      piece({ level: 3 }, (L) => {
        for (const x of PARTITIONS)
          for (const z of [-3.6, 3.6]) {
            hangLantern(L, 'amber', x, 3.4, z, HEIGHT);
            light(L, x, 4.1, z, C.amber, 5, 5, { visibleFrom: SEEN });
          }
      }),
      piece({ level: 4 }, (L) => {
        // W poprzek korytarza, od belki do belki, pod samym stropem.
        for (const x of [-65, -58.4, -55.4])
          decor(L, 'kz_garland', x, 5.05, 0, Q, { scale: 0.84 });
      }),
      piece({ level: 5 }, (L) => {
        for (const s of [-1, 1])
          panel(
            L,
            'poster',
            'kz_banner_iskra',
            -49.97,
            5.4,
            s * 3.7,
            2,
            2.67,
            Q,
          );
      }),
      piece({ level: 6 }, (L) => {
        for (const [x, z] of [
          [-63.5, -2.35],
          [-63.5, 2.35],
          [-51.3, -2.7],
          [-51.3, 2.7],
        ])
          furn(L, 'kz_plant', x, 0, z, 0, { inset: 0.1 });
      }),
      piece({ level: 7 }, (L) => {
        for (const s of [-1, 1])
          panel(
            L,
            'poster',
            'kz_banner_iskra',
            WING.x0 + 0.02,
            // Między ekranem sali a korytkiem kabli.
            4.3,
            s * 5.4,
            1.35,
            1.8,
            Q,
          );
      }),
      piece({ level: 8 }, (L) => {
        for (const x of [-66.4, -62.2, -58, -53.8])
          decor(L, 'kz_rug', x, 0.006, 0, 0, { scale: 0.98 });
      }),
      piece({ level: 9 }, (L) => {
        for (const x of PARTITIONS)
          for (const s of [-1, 1]) {
            // Pod korytkiem kabli i pod rurą: tam mają się czego trzymać.
            hangLantern(L, 'violet', x, 3.4, s * 5.2, HEIGHT);
            hangLantern(L, 'green', x, 3.4, s * 6.8, HEIGHT);
          }
        for (const x of [-68.2, -52])
          light(L, x, 3.2, 0, C.violet, 9, 7, { visibleFrom: SEEN });
      }),
      piece({ level: 10 }, (L) => {
        neonText(
          L,
          'TWIERDZA KAMIENNA',
          -49.96,
          7.55,
          0,
          5.6,
          0.6,
          Q,
          C.violet,
        );
        for (const s of [-1, 1])
          glow(L, 'radial', -49.985, 5.5, s * 3.7, 3.6, 3.9, Q, C.violet, 0.24);
      }),
      // Poziomy widać też w części wspólnej: magazyn, sypialnia i straż.
      ...[STORE_STAGES, DORM_STAGES, GUARD_STAGES].flatMap((stages) =>
        Object.entries(stages).map(([level, fill]) =>
          piece({ level: Number(level) }, fill),
        ),
      ),
      // Kamienna Dolna rośnie ze stanem osobowym ruchu.
      ...Object.entries(DOLNA_STAGES).map(([strength, fill]) =>
        piece({ strength: Number(strength) }, fill),
      ),
      // Dopóki ludzi jest mało, w tych samych miejscach czekają obrysy i zwinięty sprzęt.
      ...Object.entries(DOLNA_WAITING).map(([strengthBelow, fill]) =>
        piece({ strengthBelow: Number(strengthBelow) }, fill),
      ),
    ],
  };
}

/** Napisy skrzydła po angielsku; brak wpisu przerywa generowanie. */
const EN = {
  'KAMIENNA · POZIOM {level}': 'KAMIENNA · LEVEL {level}',
  'SKRZYDŁO ZACHODNIE': 'WEST WING',
  'Skrzydło zachodnie': 'West wing',
  'DO ZAGOSPODAROWANIA': 'SPACE AVAILABLE',
  'GRUPA HAKERSKA': 'HACKER CREW',
  'NA ANTENIE': 'ON AIR',
  'PIRACKIE RADIO': 'PIRATE RADIO',
  'GŁOS KAMIENNEJ': 'VOICE OF KAMIENNA',
  'KOPALNIA NOX': 'NOX MINE',
  'GNIAZDO DRONÓW': 'DRONE NEST',
  'GIEŁDA SEKRETÓW': 'SECRETS EXCHANGE',
  PRZEMYTNICY: 'SMUGGLERS',
  'TWIERDZA KAMIENNA': 'FORTRESS KAMIENNA',
  'JEST NAS {people}': '{people} OF US',
  'KAMIENNA STOI': 'KAMIENNA STANDS',
  'NICZEGO NAM NIE ZABRAKNIE': 'WE WILL WANT FOR NOTHING',
};

/** Nakładka EN w tym samym układzie list co `expansion.json` (`src/core/i18n.ts` łączy je po indeksie). */
export function wingEnglish({ pieces }) {
  const en = (text) => {
    if (!EN[text]) throw new Error(`Rozbudowa: brak tłumaczenia „${text}”.`);
    return EN[text];
  };
  return {
    pieces: pieces.map(({ neonTexts, zones }) => ({
      ...(neonTexts && {
        neonTexts: neonTexts.map(({ text }) => ({ text: en(text) })),
      }),
      ...(zones && {
        zones: zones.map(({ id, label }) => ({ id, label: en(label) })),
      }),
    })),
  };
}
