/**
 * boss5 — „Szczyt”: dziki, nocny, mglisty szczyt górski nad morzem chmur, arena Kane'a.
 * node tools/arenas/run/boss5.mjs → src/data/rooms/boss5.json (deterministycznie).
 * Modele natury z Blendera: public/assets/models/city/nat_*.glb (obwiednie: node tools/arenas/run/_natBounds.mjs).
 *
 * Bez budowli i lamp: tylko granit, zaspy, kosodrzewina; światło daje księżyc i łuna miasta na horyzoncie
 * (panorama `mountain`, src/render/mountainPanorama.ts). Kopuła szczytu: kolizja płaska (y = 0), siatka wizualna
 * opada ku krawędziom; dekoracje za ścianą stoją na wysokości kopuły (DOME, kopia tuning.mountain).
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRng, writeJson } from '../lib/arena.mjs';

const WALL = 25.5; // apotema niewidzialnej ściany (= tuning.mountain.wallApothemM)
/** Kopia parametrów kopuły z tuning.mountain (test boss5Room pilnuje zgodności). */
const DOME = {
  start: 18,
  wall: 25.5,
  wallDrop: 0.2,
  rim: 30,
  rimDrop: 2.2,
  crag: 1.9,
};
const root = (p) => fileURLToPath(new URL(`../../../${p}`, import.meta.url));
const bounds = JSON.parse(
  readFileSync(root('src/data/render/mapModelBounds.json'), 'utf8'),
);
const r2 = (v) => Math.round(v * 100) / 100;
const v = (x, y, z) => ({ x: r2(x), y: r2(y), z: r2(z) });

/** Rola w układzie → model natury z Blendera. */
const NATURE = {
  tor_a: 'nat_tor_a',
  tor_b: 'nat_tor_b',
  tor_c: 'nat_tor_c',
  slab: 'nat_tor_c',
  ledge_tall: 'nat_tor_b',
  ledge_low: 'nat_ledge_a',
  low_a: 'nat_ledge_b',
  low_b: 'nat_boulder_b',
  boulder_a: 'nat_boulder_a',
  boulder_b: 'nat_boulder_d',
  rubble_a: 'nat_scree_patch',
  rubble_b: 'nat_scree_patch',
  rubble_big: 'nat_scree_patch',
  drift_a: 'nat_drift_a',
  drift_b: 'nat_drift_b',
  pine_a: 'nat_pine_a',
  pine_b: 'nat_pine_b',
  pine_c: 'nat_pine_c',
  pine_d: 'nat_pine_d',
};
const pick = (role) => NATURE[role];

const octagonDistance = (x, z) => {
  const r = Math.hypot(x, z);
  const a = Math.atan2(x, -z);
  const o = Math.PI / 4;
  const local = ((((a + o / 2) % o) + o) % o) - o / 2;
  return r * Math.cos(local);
};
const hash2 = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function valueNoise(x, z) {
  const ix = Math.floor(x),
    iz = Math.floor(z);
  const ease = (f) => f * f * (3 - 2 * f);
  const ux = ease(x - ix),
    uz = ease(z - iz);
  const a = hash2(ix, iz),
    b = hash2(ix + 1, iz),
    c = hash2(ix, iz + 1),
    d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
const noise2 = (x, z) =>
  ((valueNoise(x, z) * 2 - 1) * 0.5 +
    (valueNoise(x * 2.03, z * 2.03) * 2 - 1) * 0.25) /
  0.75;
/** Poszarpany skraj za ścianą (lustro rimRelief z src/render/mountainLayout.ts). */
function crag(x, z, f) {
  const hump = noise2(x / 6.5 + 3, z / 6.5 - 8);
  const tooth = 1 - Math.abs(noise2(x / 2.1 - 4, z / 2.1 + 6)) * 2.4;
  return DOME.crag * (0.75 * hump + 0.45 * tooth) * f * f * (3 - 2 * f);
}
/** Wysokość kopuły szczytu bez mikrorzeźby (lustro domeHeight z src/render/mountainLayout.ts). */
export function dome(x, z) {
  const q = octagonDistance(x, z);
  if (q <= DOME.start) return 0;
  const t = Math.min(1, (q - DOME.start) / (DOME.wall - DOME.start));
  const inner = -DOME.wallDrop * t * t * (3 - 2 * t);
  if (q <= DOME.wall) return inner;
  const f = Math.min(1, (q - DOME.wall) / (DOME.rim - DOME.wall));
  return (
    inner - (DOME.rimDrop - DOME.wallDrop) * Math.pow(f, 1.5) + crag(x, z, f)
  );
}

export default function generate() {
  const rng = createRng('boss5');
  const rand = (a, b) => a + rng() * (b - a);
  const blocks = [];
  const decor = [];

  const box = (sx, sy, sz, x, y, z, extra = {}) =>
    blocks.push({
      size: v(sx, sy, sz),
      position: v(x, y, z),
      visible: false,
      ...extra,
    });
  /** Dekoracja na kopule (lekko zatopiona, żeby nie wisiała nad kępami murawy). */
  const model = (role, x, z, yaw = 0, scale = 1) => {
    const name = pick(role);
    if (!bounds[name])
      throw new Error(`Brak obwiedni ${name} (uruchom _natBounds.mjs)`);
    decor.push({
      model: name,
      position: v(x, dome(x, z) - 0.04, z),
      yaw: r2(yaw),
      ...(scale !== 1 ? { scale } : {}),
    });
    return name;
  };
  /** Osłona: model i kolizja z rdzenia obwiedni (bez odłamków u podstawy), obrócona z modelem. */
  const cover = (role, x, z, yaw, shrink = 0.72, scale = 1) => {
    const name = model(role, x, z, yaw, scale);
    const b = bounds[name];
    const cx = ((b.min[0] + b.max[0]) / 2) * scale,
      cz = ((b.min[2] + b.max[2]) / 2) * scale;
    const sx = (b.max[0] - b.min[0]) * shrink * scale,
      sz = (b.max[2] - b.min[2]) * shrink * scale,
      sy = b.max[1] * 0.92 * scale;
    box(
      sx,
      sy,
      sz,
      x + Math.cos(yaw) * cx + Math.sin(yaw) * cz,
      sy / 2,
      z - Math.sin(yaw) * cx + Math.cos(yaw) * cz,
      {
        rotation: v(0, yaw, 0),
      },
    );
  };

  // --- Podłoga: niewidzialna płyta kolizji (murawę kopuły rysuje panorama).
  box(64, 1, 64, 0, -0.5, 0);

  // --- Granica: ośmiokąt krótkich segmentów (obrócone długie bloki psują siatkę osiągalności).
  const side = 2 * WALL * Math.tan(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const nx = Math.sin(a),
      nz = -Math.cos(a);
    const tx = Math.cos(a),
      tz = Math.sin(a);
    const parts = 4;
    for (let k = 0; k < parts; k++) {
      const u = ((k + 0.5) / parts - 0.5) * side;
      box(
        side / parts + 0.6,
        10,
        1,
        nx * (WALL + 0.5) + tx * u,
        5,
        nz * (WALL + 0.5) + tz * u,
        {
          rotation: v(0, -a, 0),
        },
      );
    }
  }

  // --- Osłony: 8 wysokich (skałki, płyta, próg skalny) i 6 niskich; między nimi wolne korytarze uników.
  const tall = [
    ['tor_a', -13, -9, 0.4],
    ['tor_b', 12, -12, 1.9],
    ['slab', -17.5, 5, 1.2],
    ['tor_c', 8.5, 13.5, 0.9],
    ['tor_b', -3, -18, 2.7],
    ['tor_c', 5.5, -2.5, 4.1],
    ['ledge_tall', -7, 12.5, 0.35],
    ['tor_a', 16.5, 3.5, 2.2],
  ];
  for (const [role, x, z, yaw] of tall) cover(role, x, z, yaw);
  for (const [role, x, z, yaw] of [
    ['low_a', -9, 1.5, 0.3],
    ['low_b', 11.5, -4.5, 2.2],
    ['ledge_low', -1.5, 7, 3.6],
    ['ledge_low', -18, -14.5, 0.7],
    ['low_a', 18.5, 14.5, -0.6],
    ['low_b', 6, -14, 1.1],
  ])
    cover(role, x, z, yaw, 0.78);

  // --- Rumosz u stóp osłon, zaspy po zawietrznej (północnej) stronie skał, pojedyncze głazy.
  for (const [role, x, z, yaw] of [
    ['rubble_b', -14.5, -7, 0.3],
    ['rubble_b', 13.2, -10, 1.4],
    ['rubble_b', -16, 7.5, 2.2],
    ['rubble_b', 9.5, 15.5, 0.8],
    ['rubble_b', -2, -15.5, 1.1],
    ['rubble_b', -9, 14.5, 2.9],
    ['rubble_b', 18, 1.5, 0.6],
    ['rubble_a', 2, 3, 1.7],
  ])
    model(role, x, z, yaw);
  for (const [role, x, z, yaw] of [
    ['drift_a', -13.5, -11.6, 0.2],
    ['drift_b', 12.5, -14.4, 1.6],
    ['drift_b', -17.2, 2.6, 0.1],
    ['drift_a', -3.4, -20.4, 0.3],
    ['drift_b', 5.8, -5, 1.2],
    ['drift_a', -7.6, 10.2, 0.35],
    ['drift_b', 16.8, 1.1, 0.3],
  ])
    model(role, x, z, yaw);
  for (const [role, x, z, yaw] of [
    ['boulder_a', 2.5, -9, 0.7],
    ['boulder_a', -11, -2.5, 2.1],
    ['boulder_b', 14, 9, 1.2],
    ['boulder_a', -4, 19.5, 0.4],
    ['boulder_a', 9, 6.5, 2.6],
  ])
    model(role, x, z, yaw);

  // --- Kosodrzewina: skupiska przy skałach i między nimi (poza głównymi korytarzami).
  for (const [role, x, z, yaw] of [
    ['pine_a', -15.8, -10.8, 0.6],
    ['pine_b', 14.6, -10.4, 2.1],
    ['pine_c', -19.5, 8.4, 0.9],
    ['pine_b', 10.8, 15.6, 1.4],
    ['pine_d', -5.6, -20.2, 0.2],
    ['pine_a', 18.8, 5.6, 1.9],
    ['pine_b', -9.6, 14.8, 2.5],
    ['pine_d', 7.8, -15.8, 0.8],
  ])
    model(role, x, z, yaw);

  // --- Krawędź kopuły: pierścień kosodrzewiny, rumoszu, zasp i głazów przy ścianie i tuż za nią.
  const rimR = (a, apothem) =>
    apothem /
    Math.cos(
      ((((a + Math.PI / 8) % (Math.PI / 4)) + Math.PI / 4) % (Math.PI / 4)) -
        Math.PI / 8,
    );
  const ringRoles = [
    'pine_c',
    'rubble_big',
    'pine_a',
    'drift_a',
    'pine_b',
    'boulder_b',
    'pine_d',
    'rubble_a',
  ];
  const N = 34;
  for (let i = 0; i < N; i++) {
    const a = ((i + rand(-0.3, 0.3)) / N) * Math.PI * 2;
    const sx = Math.sin(a),
      sz = -Math.cos(a);
    // Wejście gracza od południa zostaje wolne.
    if (sz > 0.93 && Math.abs(sx) < 0.15) continue;
    const role = ringRoles[i % ringRoles.length];
    const r = rimR(a, WALL - 0.4 + rand(-0.4, 0.6));
    model(role, sx * r, sz * r, a + rand(-0.5, 0.5));
    if (i % 2 === 0) {
      const r2_ = rimR(a + 0.05, WALL + rand(1.5, 3.6));
      model(
        i % 4 === 0 ? 'boulder_b' : 'pine_c',
        Math.sin(a + 0.05) * r2_,
        -Math.cos(a + 0.05) * r2_,
        rand(0, 6),
        rand(1.1, 1.6),
      );
    }
  }
  // Wielkie skałki na krawędzi kopuły (sylwetki na tle chmur), poza polem walki.
  for (const [role, a, s] of [
    ['tor_c', -0.62, 1.5],
    ['tor_a', 0.9, 1.35],
    ['slab', 2.3, 1.4],
    ['tor_b', 3.75, 1.6],
    ['tor_a', 4.9, 1.45],
  ]) {
    const r = rimR(a, WALL + 3);
    model(role, Math.sin(a) * r, -Math.cos(a) * r, a * 2.1, s);
  }

  // Skraj na tle chmur: nieregularne gromady progów skalnych, głazów, zasp i kosodrzewiny na poszarpanej krawędzi.
  const edgeSets = [
    [
      ['ledge_low', 0, 1.5],
      ['boulder_b', 1.9, 1.3],
      ['rubble_a', -1.8, 1.4],
    ],
    [
      ['pine_c', 0, 1.5],
      ['boulder_a', 1.6, 1.7],
    ],
    [
      ['low_a', 0, 1.6],
      ['drift_a', 1.7, 1.4],
      ['pine_a', -2, 1.2],
    ],
    [
      ['drift_b', 0, 1.6],
      ['low_b', 1.8, 1.5],
    ],
    [
      ['pine_d', 0, 1.6],
      ['ledge_low', -1.9, 1.2],
      ['boulder_b', 1.7, 0.9],
    ],
  ];
  let edge = 0;
  for (let a = 0.1, i = 0; a < Math.PI * 2; i++) {
    for (const [role, along, scale] of edgeSets[
      (i * 2 + (i % 3)) % edgeSets.length
    ]) {
      const b = a + along / DOME.rim;
      const r = rimR(b, DOME.rim - rand(0.1, 1.9));
      model(
        role,
        Math.sin(b) * r,
        -Math.cos(b) * r,
        rand(0, 6.2),
        r2(scale * rand(0.75, 1.15)),
      );
      edge++;
    }
    a += rand(4.2, 7.4) / DOME.rim;
  }
  if (edge < 60) throw new Error(`Za mało skał na skraju: ${edge}`);

  return {
    id: 'boss5',
    name: 'Szczyt',
    type: 'boss',
    theme: 'summit',
    doorLook: 'none',
    weather: 'summitFog',
    bossEnemy: 'kane',
    playerSpawn: v(0, 0, 19),
    blocks,
    decor,
    lights: [],
    ambientFx: [
      { kind: 'smoke', position: v(-WALL - 2, -1, 0), rate: 1.5, scale: 2 },
      { kind: 'smoke', position: v(WALL + 2, -1, -8), rate: 1.2, scale: 2 },
    ],
    spawnPoints: [{ x: 0, z: -12 }],
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: v(0, 1.5, WALL + 1.2),
        size: v(3.6, 3, 1),
      },
    ],
    props: [{ kind: 'bossSpawn', position: v(0, 0, -9) }],
    maxAlive: 4,
    minSpawnDistance: 6,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  writeJson(root('src/data/rooms/boss5.json'), generate());
