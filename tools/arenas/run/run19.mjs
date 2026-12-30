import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build } from './_run19Biosphere.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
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
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'pod-irrigation-arc', kind: 'electric_field', position: { x: 3.26, y: 1, z: -25.17 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.6 } },
    { id: 'pod-irrigation-arc-w', kind: 'electric_field', position: { x: -20.6, y: 1, z: -15.53 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.4, offS: 2.8 } },
  );
  snapToWalls(k);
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
  // Głazy: warstwy zamiast niewidzialnego słupa 1,5 × 4 × 1,5 m; bananowce i niskie palmy: sam pień.
  bodyBlocks(k.arena, {
    bio_rock_a: [
      [-1.3, 1.3, 0, 1.1, -0.8, 0.8],
      [-0.8, 0.9, 0, 1.1, -1.05, 1],
      [1.2, 1.9, 0, 0.45, -0.6, 0.6],
      [-0.75, 0.85, 1.1, 1.45, -0.5, 0.6],
    ],
    bio_rock_b: [
      [-0.8, 0.8, 0, 0.75, -0.6, 0.6],
      [-0.5, 0.5, 0, 0.75, -0.9, 0.9],
      [0.7, 1.15, 0, 0.35, -0.5, 0.5],
      [-0.5, 0.55, 0.75, 1, -0.6, 0.55],
    ],
    bio_banana: [
      [-0.14, 0.14, 0, 0.95, -0.14, 0.14],
      [-0.05, 0.17, 0.95, 1.9, -0.11, 0.11],
    ],
    bio_palm_low: [[-0.26, 0.26, 0, 1.8, -0.26, 0.26]],
  });
  fitBodies(k.arena);
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run19.json', import.meta.url),
    ),
  );
