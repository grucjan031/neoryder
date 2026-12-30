import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, Y } from './_run20Squat.mjs';
import { tidyWallDecals } from './_run20Decals.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
export { shots } from './_run20Squat.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run20',
    name: 'Pustostan przy Kanałowej',
    weather: 'squat',
    theme: 'squat',
    bounds: R(-24, 24, -12, 12),
    startX: START_X,
    exitX: EXIT_X,
  });
  build(k);
  for (const [x, lv, z] of [
    [-10, 0, -6],
    [-3, 0, -8],
    [-18, 0, 0],
    [5, 0, 7],
    [12, 0, 7],
    [20, 0, 0],
    [4, 0, -8],
    [-20, 1, 0],
    [0, 1, 0],
    [-7, 1, -9],
    [4, 1, 7],
    [20, 1, -7],
    [11, 1, 5],
    [-10, 2, 0],
    [10, 2, 0],
    [10, 2, 5],
    [12, 2, -7],
    [-12, 2, -6],
  ])
    k.arena.floorSpawn(vec(x, Y[lv], z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'fire-gas-bottle', kind: 'explosive_barrel', position: { x: -21, y: 0, z: -7 } },
    { id: 'top-floor-gas', kind: 'explosive_barrel', position: { x: 13.98, y: 7.2, z: -10.88 } },
    { id: 'torn-cable-arc', kind: 'electric_field', position: { x: 22.66, y: 1, z: 4.85 }, size: { x: 1.8, y: 2, z: 1.8 }, cycle: { onS: 2.4, offS: 2.8 } },
  );
  tidyWallDecals(k);
  snapToWalls(k);
  k.finish({
    zones: [
      ['Klatka schodowa', R(-24, -12, 2.4, 12), 'interior'],
      ['Skrzydło zachodnie', R(-24, 2, -12, 2.4), 'interior'],
      ['Mieszkania południowe', R(-12, 8, 2.4, 12), 'interior'],
      ['Skrzydło wschodnie', R(2, 24, -12, 12), 'interior'],
    ],
    points: [
      ['A', -12, Y[1], 0],
      ['B', 6, 0, -7],
      ['C', 4, Y[2], 0],
    ],
    maxAlive: 8,
    minSpawnDistance: 9,
    spawnRing: { minM: 9, maxM: 50 },
  });
  k.arena.arenaMeta({
    batchCellM: 16,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  bodyBlocks(k.arena);
  const loose = ['blk_bunk', 'ab_candle_shrine', 'wh_workbench_weapons', 'pst_stove', 'pr_tipped_stool'];
  fitBodies(k.arena, undefined, (model) => loose.includes(model));
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run20.json', import.meta.url),
    ),
  );
