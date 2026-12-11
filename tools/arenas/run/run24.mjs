import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run24Residence.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run24',
    name: 'Luksusowy kompleks mieszkalny',
    weather: 'luxuryResidence',
    theme: 'luxuryResidence',
    bounds: R(-30, 30, -20, 20),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.2,
  });
  build(k);
  for (const [x, z] of [
    [-6.8, 1.2], [6.8, 1.2], [-20, -10], [-12, -16], [0, -14], [14, -9], [24, -16], [-25, -5],
    [-13, -2], [13, -3], [23, 0], [-24, 11], [-13, 12], [-4, -9], [10, 16], [24, 15],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, 2],
      ['B', -20, 0, -12],
      ['C', 20, 0, -12],
    ],
    maxAlive: 8,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 55 },
  });
  k.arena.roomMeta({ panoramaDropM: 120 });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run24.json', import.meta.url)));
