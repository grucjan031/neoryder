import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, ROOMS, START_X } from './_run31Wieszcz.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run31',
    name: 'Centrum danych „Wieszcz”',
    weather: 'modelRain',
    theme: 'modelRain',
    bounds: R(-28, 28, -26, 24),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.4,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-2, 0, -9.6],
    [2.6, 0, -11],
    [14.6, 0, -5.4],
    [14.6, 0, 8.4],
    [-14.8, 0, -8],
    [-14.8, 0, 9],
    [-22, 0, 7.6],
    [-26, 0, 9.6],
    [-22, 0, -1],
    [-24, 0, -10],
    [22.4, 0, 9.4],
    [18.6, 0, 6],
    [18.4, 0, -4.4],
    [19, 0, -8.6],
    [-14.6, 4, -4],
    [-9, 4, -12.6],
    [10, 4, -12.6],
    [14.8, 4, 9.4],
    [-22, 4, 9],
    [-18, 4, -4.6],
    [7, 4, 17.9],
    [20, 4, -4.6],
    [21, 4, 1.2],
    [-20, -4.4, -9.6],
    [-13.6, -4.4, 0.6],
    [6.4, -4.4, 2.6],
    [19, -4.4, 12.6],
    [23.6, -4.4, 7.4],
    [-12, 0, -18.4],
    [6, 0, -18.6],
    [21, 0, -18.4],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.hazards.push(
    { id: 'yard-fuel', kind: 'explosive_barrel', position: vec(20.2, 0, -23) },
    {
      id: 'chill-gas',
      kind: 'explosive_barrel',
      position: vec(14.6, -4.4, 5.6),
    },
    {
      id: 'service-gas',
      kind: 'explosive_barrel',
      position: vec(-23.4, 0, -10.2),
    },
    {
      id: 'cable-arc',
      kind: 'electric_field',
      position: vec(-21, -3.4, -2.2),
      size: vec(2.6, 2, 2.4),
      cycle: { onS: 2.4, offS: 2.8 },
    },
  );
  k.finish({
    zones: [
      ...Object.values(ROOMS)
        .filter((r) => r.y === 0)
        .map(({ r, name }) => [name, R(...r), 'interior']),
      ['Podwórze agregatów', R(-28, 28, -26, -14), 'open'],
    ],
    points: [
      ['A', -14.6, 0, -1],
      ['B', 14.8, 0, 11],
      ['C', 0, 0, -9],
    ],
    maxAlive: 9,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 60 },
  });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  bodyBlocks(k.arena, { mall_shutter_grille: false });
  fitBodies(k.arena, undefined, (model) => model === 'off_office_chair');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run31.json', import.meta.url),
    ),
  );
