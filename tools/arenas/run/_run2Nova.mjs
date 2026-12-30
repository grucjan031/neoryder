// Przebudowa run2 (XII 2026): rzeźba „Nova” nad fontanną, kolor kondygnacji, murale i elementy interaktywne.
import {
  COLOR as C,
  LEVELS,
  Q,
  ROOF,
  box,
  makeFrame,
  solid,
  vec,
} from './_run2Kit.mjs';

const PI = Math.PI;
/** Sklep z podnoszoną roletą (Kurogane Urban Gear) i jego pole kraty. */
export const OPEN_SHOP = { id: 'S-05', side: 'E', level: 0, c: 12, bay: -3 };

/** Kolor rozpoznawczy kondygnacji na krawędziach atrium: L1 bursztyn, L2 fiolet, parter zieleń w cokole. */
function edges(k) {
  for (const [level, material] of [
    [1, 'neon_amber'],
    [2, 'neon_violet'],
  ]) {
    const y = LEVELS[level] - 0.2;
    for (const s of [-1, 1])
      for (const [a, b] of [
        [-17.4, -9.6],
        [-8.4, -0.6],
        [0.6, 8.4],
        [9.6, 17.4],
      ])
        box(k, s * 11.975, y, (a + b) / 2, 0.05, 0.09, b - a, material, {
          walkable: false,
        });
    for (const z of [-1, 1])
      for (const [a, b] of [
        [-11.4, -6.3],
        [-3.3, 3.3],
        [6.3, 11.4],
      ])
        box(k, (a + b) / 2, y, z * 17.975, b - a, 0.09, 0.05, material, {
          walkable: false,
        });
  }
}

function mural(k, texture, x, y, z, w, yaw, aspect, tint = C.warm) {
  const h = w / aspect;
  const turned = Math.abs(Math.sin(yaw)) > 0.5;
  const n = { x: Math.sin(yaw), z: Math.cos(yaw) };
  // Rama z listwą światła u góry: mural jest celowym elementem, nie tapetą.
  for (const [dv, dy, lw, lh, material] of [
    [0, h / 2 + 0.05, w + 0.2, 0.1, 'trim'],
    [0, -h / 2 - 0.05, w + 0.2, 0.1, 'trim'],
    [-w / 2 - 0.05, 0, 0.1, h, 'trim'],
    [w / 2 + 0.05, 0, 0.1, h, 'trim'],
    [0, h / 2 + 0.13, w * 0.9, 0.05, 'light_panel'],
  ])
    box(
      k,
      x + n.x * 0.05 + (turned ? 0 : dv),
      y + dy,
      z + n.z * 0.05 + (turned ? dv : 0),
      turned ? 0.1 : lw,
      lh,
      turned ? lw : 0.1,
      material,
      { walkable: false },
    );
  k.decals.push({
    texture,
    textureFolder: 'posters',
    surface: 'wall',
    position: vec(x + n.x * 0.03, y, z + n.z * 0.03),
    yaw,
    size: { w, h },
    tint,
    opacity: 1,
  });
}

/** Kinkiet nad muralem na ścianie północnej (side -1) lub południowej (side 1) z = ±25. */
function pictureLight(k, x, y, color, intensity, range, floorY, side) {
  const z = side * 23.35;
  box(k, x, y + 0.1, side * 24.2, 0.06, 0.05, 1.6, 'metal', {
    walkable: false,
  });
  box(k, x, y + 0.05, z, 0.9, 0.06, 0.16, 'light_panel', { walkable: false });
  k.light(x, y, z, color, intensity, range, { floorY, groundGlow: false });
}

function murals(k) {
  const WIDE = 16 / 9,
    TALL = 9 / 16;
  // Hala wejściowa: dwa wielkie murale po bokach drzwi.
  mural(k, 'run2_mural_koi', -11.5, 2.45, 25, 6.6, PI, WIDE);
  mural(k, 'run2_mural_dancer', 11.5, 2.45, 25, 6.6, PI, WIDE);
  pictureLight(k, -11.5, 4.45, C.amber, 18, 9, 0, 1);
  pictureLight(k, 11.5, 4.45, C.violet, 18, 9, 0, 1);
  // Spoczniki klatek schodowych: dotąd puste kafelki.
  for (const [s, low, high] of [
    [-1, 'run2_mural_dancer', 'run2_mural_koi'],
    [1, 'run2_mural_koi', 'run2_mural_dancer'],
  ]) {
    mural(k, low, s * 16, 3.85, -25, 3.2, 0, WIDE);
    mural(k, high, s * 16, 9.05, -25, 3.2, 0, WIDE);
    pictureLight(k, s * 16, 5, s < 0 ? C.amber : C.violet, 12, 7, 2.6, -1);
  }
  // Pola fasady bez sklepu: panorama nad drzwiami serwisowymi.
  for (const [s2, level, texture] of [
    [-1, 1, 'run2_mural_koi'],
    [1, 1, 'run2_mural_dancer'],
    [-1, 2, 'run2_mural_dancer'],
    [1, 2, 'run2_mural_koi'],
  ])
    mural(k, texture, s2 * 18, LEVELS[level] + 3.65, 0, 2.8, -s2 * Q, WIDE);
  // Boki biegów schodów na parterze.
  for (const s3 of [-1, 1])
    mural(
      k,
      s3 < 0 ? 'run2_mural_dancer' : 'run2_mural_koi',
      s3 * 14.0,
      1.2,
      -21.8,
      3.2,
      -s3 * Q,
      WIDE,
    );
  // Północ parteru: bar przy wyjściu.
  for (const x of [-8.2, 8.2])
    mural(k, 'run2_poster_ramen', x, 2.3, -25, 1.9, 0, TALL);
}

/** Pulpit z przełącznikiem przy słupie atrium. */
function console(k, x, y, z, yaw) {
  box(k, x, y, z, 0.08, 0.86, 0.6, 'hivis', { walkable: false });
  return { position: vec(x + Math.sin(yaw) * 0.04, y, z), yaw };
}

export function mechanisms(k) {
  const rest = vec(0, ROOF - 4.0, 0);
  const west = console(k, -12.54, LEVELS[2] + 1.35, 0, -Q);
  const east = console(k, 12.54, LEVELS[1] + 1.35, 0, Q);
  const shop = makeFrame(OPEN_SHOP.side, OPEN_SHOP.level, OPEN_SHOP.c);
  const front = shop.at(-0.06, 0);
  const grille = shop.at(0.4, OPEN_SHOP.bay);
  const chest = shop.at(3.8, -3.6);
  solid(k, shop.rect(-0.05, 0.5, -0.32, 0.32), 0.9, 1.65, 'trim', {
    walkable: false,
  });
  // Świecąca listwa na skrzyni: przedmiot do przeszukania ma być jasny.
  box(k, chest.x, 1.27, chest.z, 0.5, 0.05, 0.5, 'light_panel', {
    walkable: false,
  });
  k.arena.roomMeta({
    mechanisms: [
      {
        id: 'nova',
        prompt: 'dropLoad',
        mode: 'once',
        triggers: [west, east].map((t) => ({
          kind: 'switch',
          look: 'lever',
          ...t,
        })),
        effects: [
          {
            kind: 'mover',
            motion: 'drop',
            from: rest,
            to: vec(0, 2.6, 0),
            size: vec(4.8, 5.2, 4.8),
            model: 'mall_nova_star',
            ropeTopY: ROOF + 1.6,
            shockM: 4,
          },
          {
            kind: 'zone',
            element: 'electric',
            position: vec(0, 0.7, 0),
            size: vec(12, 1.4, 12),
            durationS: 4,
          },
          // Blask rzeźby gaśnie pod stropem razem z jej upadkiem.
          {
            kind: 'lights',
            area: { x0: -1, x1: 1, z0: -1, z1: 1 },
            y0: 8.5,
            y1: 12,
            stun: false,
          },
        ],
      },
      {
        id: 'mall-power',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(-18, LEVELS[1] + 1.35, -4.6),
            yaw: Q,
          },
        ],
        effects: [
          { kind: 'lights', area: { x0: -18, x1: 18, z0: -25, z1: 25 } },
          {
            kind: 'hazards',
            ids: ['south-security-cordon', 'fountain-short-circuit'],
            action: 'off',
          },
        ],
      },
      {
        id: 'gear-shop',
        prompt: 'openShutter',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'button',
            position: vec(front.x, 1.3, front.z),
            yaw: shop.front,
          },
        ],
        effects: [
          {
            kind: 'mover',
            from: vec(grille.x, 1.8, grille.z),
            to: vec(grille.x, 5.0, grille.z),
            size: vec(4, 3.6, 0.18),
            yaw: shop.front,
            model: 'mall_shutter_grille',
          },
        ],
      },
      {
        id: 'gear-stash',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(chest.x, 0.8, chest.z),
            yaw: 0,
            size: vec(1.2, 1.4, 1.2),
          },
        ],
        effects: [{ kind: 'supply', heal: true, energy: true }],
      },
    ],
  });
}

export function nova(k) {
  edges(k);
  murals(k);
  mechanisms(k);
  // Światło rzeźby: rdzeń bursztynowy i fiolet kryształów widoczne z każdej kondygnacji.
  k.light(0, 11.4, 0, C.amber, 46, 18, {
    floorY: LEVELS[1],
    groundGlow: false,
    priority: 1.6,
  });
  k.light(0, 9.2, 0, C.violet, 30, 16, { floorY: 0, groundGlow: false });
}
