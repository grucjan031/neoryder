import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, ROOMS, START_X } from './_run29Kometa.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run29',
    name: 'Wesołe miasteczko „Kometa”',
    weather: 'cometPark',
    theme: 'cometPark',
    bounds: R(-31.5, 31.5, -30, 30),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.4,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-8.4, 0, -6.4],
    [11.4, 0, -7.4],
    [-20.4, 0, 24.4],
    [-25.4, 0, 14.6],
    [-17.6, 0, 6.6],
    [-22, 0, -3],
    [16.4, 0.6, 9.6],
    [24.4, 0.6, 5.6],
    [22.4, 0.6, 16.4],
    [20.4, 0, 23.4],
    [0.6, 0, -6.4],
    [-6.4, 0, -17.6],
    [20.4, 0, -5.6],
    [28.6, 0, -17.6],
    [-20.6, 0, -10.6],
    [-26.4, 0, -17.4],
    [-12.4, 0, -12.4],
    [1.6, 0, -25.4],
    [-14.4, 0, -26],
    [-25.6, 4.4, -15.6],
    [-16.4, 4.4, -14.4],
    [6.4, 4.4, -24.4],
    [-2.4, 4.4, -28.4],
    [22.4, 0, -25.6],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.hazards.push(
    {
      id: 'yard-fuel',
      kind: 'explosive_barrel',
      position: vec(-21.4, 0, -28.6),
    },
    {
      id: 'alley-gas',
      kind: 'explosive_barrel',
      position: vec(-16.4, 0, 14.6),
    },
    {
      id: 'live-floor',
      kind: 'electric_field',
      position: vec(21.4, 1.4, 11),
      size: vec(3, 1.6, 3),
      cycle: { onS: 2.6, offS: 3 },
    },
  );
  k.finish({
    zones: [
      ...Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
      ['Plac wejściowy', R(-13, 13, 21, 30), 'open'],
      ['Alejka bud', R(-31.5, -10, -8, 30), 'open'],
      ['Karuzela', R(-10, 13, -8, 21), 'open'],
      ['Autodrom', R(13, 31.5, 1, 20), 'dense'],
      ['Strefa jedzenia', R(13, 31.5, 20, 30), 'open'],
      ['Diabelski młyn', R(13.5, 31.5, -22, 1), 'open'],
    ],
    points: [
      ['A', -20, 0, 18],
      ['B', 24, 0.6, 12],
      ['C', -8, 0, -4],
    ],
    maxAlive: 10,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 60 },
  });
  k.arena.arenaMeta({
    batchCellM: 14,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  bodyBlocks(k.arena);
  fitBodies(k.arena);
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run29.json', import.meta.url),
    ),
  );
