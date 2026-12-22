// Generator areny boss1 „Wnętrze symulacji” (Wzorzec).
// Użycie: node tools/arenas/run/boss1.mjs → src/data/rooms/boss1.json
// Okrągła platforma z heksów w pustce. Osłony to cztery schodkowe grupy heksów, a na obrzeżu
// stoją kotwice symulacji: trzy z rdzeniami danych do zestrzelenia i trzy z zatrzymaniem czasu.
import { writeFileSync } from 'node:fs';
import { format } from 'prettier';

const R = 20;
const HEX = 1.25;
const GAP = 0.05;
const r3 = (v) => Math.round(v * 1000) / 1000 + 0;
const rad = (deg) => (deg * Math.PI) / 180;
const at = (deg, dist) => ({
  x: r3(Math.sin(rad(deg)) * dist),
  z: r3(Math.cos(rad(deg)) * dist),
});

/** Najbliższy środek heksa podłogi (siatka jak w SimulationVoid). */
function snap({ x, z }) {
  const row = Math.round(z / (1.5 * HEX));
  const q = Math.round(x / (Math.sqrt(3) * HEX) - row / 2);
  return {
    x: r3(Math.sqrt(3) * HEX * (q + row / 2)),
    z: r3(1.5 * HEX * row),
  };
}

// Każda grupa: wysoki filar zatrzymuje pociski i laser, stopień 1,6 m i próg 0,8 m prowadzą na górę.
const columns = [];
for (const deg of [55, 125, 235, 305]) {
  const c = snap(at(deg, 10));
  const side = Math.sign(c.x);
  columns.push(
    { ...c, heightM: 3 },
    { ...snap({ x: c.x - side * 2.165, z: c.z }), heightM: 1.6 },
    {
      ...snap({ x: c.x - side * 1.083, z: c.z + Math.sign(c.z) * 1.875 }),
      heightM: 0.8,
    },
  );
}

const hidden = { visible: false };
const blocks = [
  {
    size: { x: 46, y: 1, z: 46 },
    position: { x: 0, y: -0.5, z: 0 },
    material: 'glass',
    ...hidden,
  },
];
// Granica: 24 segmenty tuż za krawędzią platformy.
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  blocks.push({
    size: { x: 6.024, y: 12, z: 1 },
    position: { x: r3(Math.sin(a) * 21.1), y: 6, z: r3(Math.cos(a) * 21.1) },
    rotation: { x: 0, y: r3(a), z: 0 },
    ...hidden,
  });
}
// Kolizja heksa: trzy prostokąty obrócone co 60°.
const apothem = (HEX - GAP) * Math.cos(Math.PI / 6);
for (const c of columns)
  for (const k of [0, 1, 2])
    blocks.push({
      size: { x: r3(2 * apothem), y: c.heightM, z: r3(HEX - GAP) },
      position: { x: c.x, y: r3(c.heightM / 2), z: c.z },
      rotation: { x: 0, y: r3((k * Math.PI) / 3), z: 0 },
      ...hidden,
    });

// Kotwice co 60°, z przerwą na bramę wejścia (0°).
const ANCHORS = [30, 90, 150, 210, 270, 330].map((deg) => ({
  deg,
  ...at(deg, 18.6),
}));
const decor = ANCHORS.map(({ deg, x, z }) => ({
  model: 'sim_anchor',
  position: { x, y: 0, z },
  yaw: r3(rad(deg)),
}));
for (const { x, z } of ANCHORS)
  blocks.push({
    size: { x: 1.7, y: 5.6, z: 1.7 },
    position: { x, y: 2.8, z },
    ...hidden,
  });
decor.push({
  model: 'sim_gate',
  position: { x: 0, y: 0, z: 20.2 },
  yaw: r3(Math.PI),
});

const CORE_Y = 1.56;
const mechanisms = [
  // Rdzenie: strzał lub cięcie uwalnia zapas.
  ...[90, 210, 330].map((deg) => {
    const p = ANCHORS.find((a) => a.deg === deg);
    return {
      id: `data-core-${deg}`,
      prompt: 'use',
      mode: 'once',
      triggers: [
        {
          kind: 'target',
          position: { x: p.x, y: CORE_Y, z: p.z },
          size: { x: 1.8, y: 1.5, z: 1.8 },
          health: 30,
          model: 'sim_core',
        },
      ],
      effects: [
        { kind: 'supply', heal: true, energy: true },
        { kind: 'message', text: 'dataCore' },
      ],
    };
  }),
  // Zatrzymanie czasu: mróz w środkowym kręgu.
  {
    id: 'time-freeze',
    prompt: 'freeze',
    mode: 'repeat',
    cooldownS: 22,
    triggers: [30, 150, 270].map((deg) => {
      const p = at(deg, 17.62);
      return {
        kind: 'switch',
        look: 'button',
        position: { x: p.x, y: 1.35, z: p.z },
        yaw: r3(rad(deg) + Math.PI),
      };
    }),
    effects: [
      {
        kind: 'zone',
        element: 'frost',
        position: { x: 0, y: 1.2, z: 0 },
        size: { x: 13, y: 2.4, z: 13 },
        durationS: 6,
      },
    ],
  },
];

const room = {
  id: 'boss1',
  name: 'Wnętrze symulacji',
  type: 'boss',
  theme: 'simulation',
  bossEnemy: 'paragon',
  playerSpawn: { x: 0, y: 0, z: 15 },
  simulation: { arenaRadiusM: R, hexRadiusM: HEX, columns },
  blocks,
  decor,
  mechanisms,
  lights: [
    {
      position: { x: 0, y: 9, z: 0 },
      color: '#8a5cff',
      intensity: 34,
      range: 30,
    },
    {
      position: { x: -12, y: 6, z: -8 },
      color: '#3d7bff',
      intensity: 24,
      range: 22,
    },
    {
      position: { x: 12, y: 6, z: 8 },
      color: '#fff1d6',
      intensity: 20,
      range: 22,
    },
    {
      position: { x: 0, y: 4.5, z: 17 },
      color: '#8a5cff',
      intensity: 14,
      range: 12,
    },
  ],
  props: [{ kind: 'bossSpawn', position: { x: 0, y: 0, z: -8 } }],
  spawnPoints: [30, 90, 150, 210, 270, 330].map((deg) => at(deg, 12)),
  doors: [
    {
      id: 'entry',
      role: 'entry',
      position: { x: 0, y: 1.5, z: 20.4 },
      size: { x: 2, y: 3, z: 1 },
    },
  ],
  maxAlive: 8,
  minSpawnDistance: 6,
};
const out = new URL('../../../src/data/rooms/boss1.json', import.meta.url);
writeFileSync(
  out,
  await format(JSON.stringify(room), { parser: 'json', singleQuote: true }),
);
console.log(`boss1: ${columns.length} heksów, ${blocks.length} bloków`);
