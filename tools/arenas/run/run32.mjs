import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, ROOMS, START_X } from './_run32Fabryka.mjs';
import { clearPosters } from './_run32Kit.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run32',
    name: 'Fabryka chipów „Krzem”',
    weather: 'fabRain',
    theme: 'fabRain',
    bounds: R(-30, 30, -28, 26),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.4,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    // Parter wokół hali.
    [-14.4, 0, 21.4],
    [-26, 0, 20.8],
    [6, 0, 16.6],
    [12.6, 0, 18.2],
    [18, 0, 21],
    [26.6, 0, 24.6],
    [-4, 0, -1.6],
    [6.8, 0, -4],
    [13.6, 0, 8],
    [-14.8, 0, 0.6],
    [-20, 0, 12],
    [-24, 0, -3.4],
    [20.6, 0, 4.6],
    [23, 0, -0.8],
    [-28, 0, -14.2],
    [-18.4, 0, -13.6],
    [-12.4, 0, -18.6],
    [0.4, 0, -11.4],
    [5, 0, -18.6],
    [18.2, 0, -12.4],
    [28.6, 0, -16.4],
    [12.8, 0, -19],
    // Piętro.
    [-13, UP, 12.8],
    [9, UP, 12.8],
    [-10, UP, -6.8],
    [12, UP, -6.8],
    [-11, UP, 15.4],
    [-1, UP, 15.6],
    [-26.8, UP, 10.6],
    [-28.4, UP, 0.4],
    [-19.4, UP, -2],
    [19.4, UP, 8],
    [28, UP, 0.4],
    // Dół.
    [-16.4, LOW, 0],
    [-1.6, LOW, 1.8],
    [2.4, LOW, -5.6],
    [16.4, LOW, -2],
    [13.8, LOW, 5.4],
    // Rampa.
    [-20, 0, -22.8],
    [0, 0, -24.6],
    [12, 0, -25],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.hazards.push(
    { id: 'media-gas', kind: 'explosive_barrel', position: vec(23.4, 0, -6.6) },
    { id: 'dock-gas', kind: 'explosive_barrel', position: vec(11.2, 0, -22.9) },
    {
      id: 'drain-gas',
      kind: 'explosive_barrel',
      position: vec(-12.8, LOW, -4.4),
    },
    {
      id: 'crystal-gas',
      kind: 'explosive_barrel',
      position: vec(-19.4, 0, 16.2),
    },
  );
  k.finish({
    zones: [
      ...Object.values(ROOMS)
        .filter((r) => r.y === 0)
        .map(({ r, name }) => [name, R(...r), 'interior']),
      ['Rampa wysyłkowa', R(-30, 30, -28, -20), 'open'],
    ],
    points: [
      ['A', -24, 0, 7.4],
      ['B', 21.6, 0, 16.2],
      ['C', -3, 0, -11],
    ],
    maxAlive: 9,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 62 },
  });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  clearPosters(k);
  bodyBlocks(k.arena, {
    run32_wall_dirty_shelf: true,
    run32_wall_dirty_hoses: true,
    run32_wall_dirty_fusebox: true,
    run32_wall_ducts: true,
    run32_wall_cabinet: true,
    run32_wall_rinse: true,
    run32_wall_glove: true,
    run32_wall_pass: true,
    run32_ext_louvre: true,
    run32_ext_pipes: true,
  });
  fitBodies(k.arena);
  return k.arena;
}
const UP = 4.4,
  LOW = -4.4;
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run32.json', import.meta.url),
    ),
  );
