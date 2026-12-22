// Generator areny boss4 „Zainfekowana symulacja” (Infernex).
// Użycie: node tools/arenas/run/boss4.mjs  → src/data/rooms/boss4.json
// Sześciokątna pustka (apotema 22 m). Osłony to heksy, które co jakiś czas wysuwają się z podłogi
// w losowych miejscach: wysokie (3,2 m) zatrzymują toczącego się bossa i strumień ognia, niskie da się przeskoczyć.
import { writeFileSync } from 'node:fs';

const R = 22;
const HEX = 1.25;
const GAP = 0.05;
const r3 = (v) => Math.round(v * 1000) / 1000;

/** Najbliższy środek heksa podłogi (siatka jak w SimulationVoid). */
function snap(x, z) {
  const row = Math.round(z / (1.5 * HEX));
  const q = Math.round(x / (Math.sqrt(3) * HEX) - row / 2);
  return { x: r3(Math.sqrt(3) * HEX * (q + row / 2)), z: r3(1.5 * HEX * row) };
}
const polar = (deg, dist) => {
  const a = (deg * Math.PI) / 180;
  return snap(Math.sin(a) * dist, Math.cos(a) * dist);
};

/** Odległość w metryce sześciokątnego zarysu (apotema na krawędzi), jak `outlineDistance`. */
const hexDist = (x, z) =>
  Math.max(Math.abs(z), Math.abs(x) * 0.8660254 + Math.abs(z) * 0.5);

// Stałe są tylko trzy niskie stopnie przy środku; resztę osłon dają heksy wysuwane z podłogi.
const columns = [];
for (const deg of [60, 180, 300])
  columns.push({ ...polar(deg, 4.6), heightM: 0.9 });

// Zarodniki wirusa: trafione wybuchają i ranią wszystko w pobliżu, także bossa.
const SPORES = [50, 130, 230, 310].map((deg) => polar(deg, 14));

// Pola, z których mogą wyrastać filary: pierścień 5–18 m, z dala od startu gracza i spawnu bossa.
const cells = [];
const rows = Math.ceil(R / (1.5 * HEX)) + 1;
for (let row = -rows; row <= rows; row++)
  for (let q = -rows * 2; q <= rows * 2; q++) {
    const x = r3(Math.sqrt(3) * HEX * (q + row / 2));
    const z = r3(1.5 * HEX * row);
    const d = hexDist(x, z);
    if (d < 5.5 || d > R - 3.5) continue;
    if (Math.hypot(x, z - 17) < 4.5 || Math.hypot(x, z + 8) < 3.5) continue;
    if (columns.some((c) => Math.hypot(c.x - x, c.z - z) < 2.6)) continue;
    if (SPORES.some((c) => Math.hypot(c.x - x, c.z - z) < 3.2)) continue;
    // Co trzeci niski (do przeskoczenia), reszta wysokie osłony.
    cells.push({ x, z, heightM: (q + 2 * row + 300) % 3 === 0 ? 1 : 3.2 });
  }

const blocks = [
  {
    size: { x: 56, y: 1, z: 56 },
    position: { x: 0, y: -0.5, z: 0 },
    material: 'glass',
    visible: false,
  },
];
// Ściana granicy: sześć boków tuż za krawędzią sześciokąta, każdy z krótkich segmentów
// (obrócone długie bloki psują siatkę osiągalności, która patrzy na ich prostopadłościany).
const wallR = R + 1.1;
const PARTS = 6;
const side = 2 * wallR * Math.tan(Math.PI / 6);
for (let i = 0; i < 6; i++) {
  const a = (i / 6) * Math.PI * 2;
  const tx = Math.cos(a),
    tz = -Math.sin(a);
  for (let k = 0; k < PARTS; k++) {
    const u = ((k + 0.5) / PARTS - 0.5) * side;
    blocks.push({
      size: { x: r3(side / PARTS + 0.6), y: 12, z: 1 },
      position: {
        x: r3(Math.sin(a) * wallR + tx * u),
        y: 6,
        z: r3(Math.cos(a) * wallR + tz * u),
      },
      rotation: { x: 0, y: r3(a), z: 0 },
      visible: false,
    });
  }
}
// Kolizja stałej kolumny: heks jako trzy prostokąty obrócone co 60°.
const apothem = (HEX - GAP) * Math.cos(Math.PI / 6);
for (const c of columns)
  for (const k of [0, 1, 2])
    blocks.push({
      size: { x: r3(2 * apothem), y: c.heightM, z: r3(HEX - GAP) },
      position: { x: c.x, y: r3(c.heightM / 2), z: c.z },
      rotation: { x: 0, y: r3((k * Math.PI) / 3), z: 0 },
      visible: false,
    });

const spawnPoints = [0, 60, 120, 180, 240, 300].map((deg) => {
  const a = ((deg + 30) * Math.PI) / 180;
  return { x: r3(Math.sin(a) * 14.5), z: r3(Math.cos(a) * 14.5) };
});

const room = {
  id: 'boss4',
  name: 'Zainfekowana symulacja',
  type: 'boss',
  theme: 'infected',
  bossEnemy: 'infernex',
  playerSpawn: { x: 0, y: 0, z: 17 },
  simulation: {
    arenaRadiusM: R,
    hexRadiusM: HEX,
    variant: 'infected',
    outline: 'hex',
    columns,
    risers: {
      cells,
      count: 10,
      warnS: 1.6,
      moveS: 0.7,
      holdMinS: 6,
      holdMaxS: 11,
    },
  },
  blocks,
  decor: [
    { model: 'inf_gate', position: { x: 0, y: 0, z: R + 0.2 }, yaw: 3.142 },
  ],
  mechanisms: SPORES.map((p, i) => ({
    id: `spore-${i + 1}`,
    prompt: 'detonate',
    mode: 'once',
    delayS: 0.1,
    triggers: [
      {
        kind: 'target',
        position: { x: p.x, y: 1, z: p.z },
        size: { x: 1.6, y: 2, z: 1.6 },
        health: 20,
        model: 'inf_spore',
      },
    ],
    effects: [
      { kind: 'blast', position: { x: p.x, y: 1, z: p.z }, radiusM: 5 },
    ],
  })),
  lights: [
    {
      position: { x: 0, y: 10, z: 0 },
      color: '#ff7a1a',
      intensity: 34,
      range: 34,
    },
    {
      position: { x: -13, y: 6, z: -9 },
      color: '#8a5cff',
      intensity: 16,
      range: 22,
    },
    {
      position: { x: 13, y: 6, z: -9 },
      color: '#ffae1a',
      intensity: 18,
      range: 22,
    },
    {
      position: { x: 0, y: 6, z: 14 },
      color: '#fff1d6',
      intensity: 12,
      range: 20,
    },
  ],
  props: [{ kind: 'bossSpawn', position: { x: 0, y: 0, z: -8 } }],
  spawnPoints,
  doors: [
    {
      id: 'entry',
      role: 'entry',
      position: { x: 0, y: 1.5, z: R + 0.4 },
      size: { x: 2, y: 3, z: 1 },
    },
  ],
  maxAlive: 10,
  minSpawnDistance: 6,
};
writeFileSync(
  'src/data/rooms/boss4.json',
  JSON.stringify(room, null, 2) + '\n',
);
console.log(
  `boss4: ${columns.length} kolumn, ${cells.length} pól filarów, ${blocks.length} bloków`,
);
