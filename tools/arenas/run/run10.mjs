import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { createCtx, furnish, reach, ZONES } from './_run10Zones.mjs';
import { dress, shots } from './_run10Dress.mjs';
export { shots } from './_run10Dress.mjs';

/** Spawny: [x, z, y]; ≥ 2 na strefę, żaden nie widzi startu (5, 39,5). */
const SPAWNS = [
  [-17, 27],
  [19.5, 29.3],
  [-16, 21.5],
  [-23, 14],
  [-15, 4],
  [-18, 14],
  [-24, -6],
  [-6.5, -1.5],
  [15, 11],
  [20, 6],
  [18, -15],
  [9, -9],
  [-8, -1],
  [-9, 5],
  [-20, -30],
  [-17.8, -32.5, 4.2],
  [13, -31],
  [24, -36],
];

export default function generate() {
  const k = createRunRoom({
    id: 'run10',
    name: 'Opuszczona hala „Skład 7”',
    weather: 'abandonedHall',
    bounds: R(-30, 30, -42, 42),
    startX: 0,
    exitX: 14,
  });
  const c = createCtx(k);
  // Punkty kamer zrzutów i start gracza zostają wolne od rekwizytów (promień 3 m).
  c.avoid = [...shots.map((s) => [s.x, s.z]), [5, 39.5]];
  furnish(c);
  const stats = dress(c);
  const { seen } = reach(c);
  const cellOk = (x, z, y) =>
    y !== 0 || seen[Math.floor(z + 42) * 60 + Math.floor(x + 30)] === 1;
  for (const [x0, z0, y = 0] of SPAWNS) {
    // Najbliższe wolne miejsce (spirala co 0,5 m) w promieniu 5 m od zamierzonego punktu.
    let spot;
    for (let r = 0; r <= 5 && !spot; r += 0.5)
      for (let a = 0; a < Math.max(1, Math.round(r * 8)) && !spot; a++) {
        const t = (a / Math.max(1, Math.round(r * 8))) * Math.PI * 2;
        const x = +(x0 + r * Math.cos(t)).toFixed(2),
          z = +(z0 + r * Math.sin(t)).toFixed(2);
        if (c.p.free(x, z, y, 0.9) && cellOk(x, z, y)) spot = [x, z];
      }
    if (!spot) throw Error('Brak miejsca na spawn ' + [x0, z0, y]);
    k.arena.floorSpawn(vec(spot[0], y, spot[1]));
  }
  k.arena.roomMeta({
    playerSpawn: vec(5, 0, 39.5),
    doors: [
      ['entry', 0, 41.5],
      ['exit', 14, -41.5],
    ].map(([role, x, z]) => ({
      id: role,
      role,
      position: vec(x, 1.5, z),
      size: vec(4, 3, 1),
    })),
  });
  k.finish({
    points: [
      ['A', 0, 0, 3],
      ['B', -15, 0, -10],
      ['C', 21, 0, -33],
    ],
    zones: ZONES.map(([name, , rect, kind]) => [name, rect, kind]),
    maxAlive: 10,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 24 },
  });
  k.arena.arenaMeta({
    batchCellM: 40,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  k.stats = stats;
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(new URL('../../../src/data/rooms/run10.json', import.meta.url)),
  );
