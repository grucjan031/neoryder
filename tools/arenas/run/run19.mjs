import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build } from './_run19Biosphere.mjs';
export { shots } from './_run19Biosphere.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run19',
    name: 'Biosfera Eden-7',
    weather: 'biosphere',
    theme: 'biosphere',
    bounds: R(-36, 36, -36, 36),
    startX: 0,
    exitX: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [0, 0, -26],
    [18.4, 0, -18.4],
    [-18.4, 0, -18.4],
    [26, 0, 0],
    [-26, 0, 0],
    [18.4, 0, 18.4],
    [-18.4, 0, 18.4],
    [12, 0, -12],
    [-12, 0, -12],
    [17, 0, -6],
    [-17, 0, -6],
    [21, 2.9, 3],
    [-21, 2.9, 3],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.finish({
    zones: [
      ['Aleja wejściowa', R(-12, 12, 12, 36), 'open'],
      ['Jezioro', R(-16, 16, -16, 12), 'open'],
      ['Dżungla zachodnia', R(-34, -16, -26, 26), 'open'],
      ['Dżungla wschodnia', R(16, 34, -26, 26), 'open'],
      ['Aleja wyjściowa', R(-12, 12, -36, -16), 'open'],
    ],
    points: [
      ['A', 0, 0, 17],
      ['B', -26, 0, 0],
      ['C', 26, 0, 0],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 60 },
  });
  k.arena.arenaMeta({
    batchCellM: 20,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run19.json', import.meta.url),
    ),
  );
