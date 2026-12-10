// Generator areny boss4 „Zainfekowana symulacja” (Infernex).
// Użycie: node tools/arenas/run/boss4.mjs  → src/data/rooms/boss4.json
// Heksowa pustka jak w boss1, większa (22 m), z wysuniętymi heksami jako osłonami:
// wysokie (3,2 m) zatrzymują toczącego się bossa i strumień ognia, niskie (0,9 m) da się przeskoczyć.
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

const columns = [];
const add = (p, heightM) => {
  if (!columns.some((c) => c.x === p.x && c.z === p.z))
    columns.push({ ...p, heightM });
};
// Sześć wysokich osłon w pierścieniu, każda z niskim stopniem od strony środka.
for (const deg of [30, 90, 150, 210, 270, 330]) {
  add(polar(deg, 11), 3.2);
  add(polar(deg + 7, 12.6), 3.2);
  add(polar(deg - 4, 9.2), 0.9);
}
// Niskie heksy dalej od środka: przeskoki i ucieczka przed kałużami.
for (const deg of [0, 60, 120, 180, 240, 300]) add(polar(deg + 18, 17), 0.9);
add(polar(180, 4.5), 0.9);

const blocks = [
  {
    size: { x: 50, y: 1, z: 50 },
    position: { x: 0, y: -0.5, z: 0 },
    material: 'glass',
    visible: false,
  },
];
// Ściana granicy: 24 niewidoczne segmenty tuż za krawędzią areny.
const SEG = 24;
const wallR = R + 1.1;
for (let i = 0; i < SEG; i++) {
  const a = (i / SEG) * Math.PI * 2;
  blocks.push({
    size: { x: r3(2 * wallR * Math.tan(Math.PI / SEG) + 0.4), y: 12, z: 1 },
    position: { x: r3(Math.sin(a) * wallR), y: 6, z: r3(Math.cos(a) * wallR) },
    rotation: { x: 0, y: r3(a), z: 0 },
    visible: false,
  });
}
// Kolizja kolumny: heks jako trzy prostokąty obrócone co 60°.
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
    columns,
  },
  blocks,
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
console.log(`boss4: ${columns.length} kolumn, ${blocks.length} bloków`);
