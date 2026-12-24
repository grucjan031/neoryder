import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, ROOMS, START_X } from './_run28Karp.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run28',
    name: 'Kasyno na wodzie „Złoty Karp”',
    weather: 'riverCasino',
    theme: 'riverCasino',
    bounds: R(-36, 36, -21, 21),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.4,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-10, 0, -10.6],
    [10, 0, 10],
    [-17, 0, 10],
    [22.6, 0, 3.4],
    [29, 0, 2.6],
    [-25, 0, 2],
    [-3, 0, -3.6],
    [4.6, 0, 3.2],
    [-17, 0, 6.4],
    [-19.6, 0, -4.4],
    [14.4, 0, 1],
    [13.6, 0, -3.4],
    [-6.6, 4, 4.4],
    [6.6, 4, 3],
    [-15, 4, 5],
    [-11, 4, -4.6],
    [11, 4, 1.6],
    [2, 4, 8.6],
    [-12.6, -3.6, 1],
    [-9, -3.6, -4],
    [1.4, -3.6, 3.6],
    [0.4, -3.6, -4.6],
    [7.6, -3.6, 1.8],
    [10, -3.6, -4.4],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.hazards.push(
    {
      id: 'boiler-oil',
      kind: 'explosive_barrel',
      position: vec(-12.4, -3.6, 6.4),
    },
    { id: 'deck-fuel', kind: 'explosive_barrel', position: vec(25.6, 0, -1.6) },
    {
      id: 'hold-arc',
      kind: 'electric_field',
      position: vec(1.4, -2.6, 6.2),
      size: vec(2, 2, 1.6),
      cycle: { onS: 2.4, offS: 2.6 },
    },
  );
  k.finish({
    zones: [
      ...Object.values(ROOMS)
        .filter((r) => r.y === 0)
        .map(({ r, name }) => [name, R(...r), 'interior']),
      ['Nabrzeże', R(-26, 26, 15, 21), 'open'],
      ['Dziób', R(16, 35, -13, 12), 'open'],
      ['Rufa', R(-28, -22, -13, 12), 'open'],
      ['Ponton promu', R(5, 19, -21, -15.5), 'open'],
    ],
    points: [
      ['A', -2, 0, -3.8],
      ['B', -15, 0, 5],
      ['C', 26, 0, 3],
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
  bodyBlocks(k.arena, {
    port_bollard_rope: [[-0.31, 0.31, 0, 0.6, -0.31, 0.31]],
    port_bollard: true,
    mall_shutter_grille: false,
    mall_storefront: true,
  });
  fitBodies(k.arena);
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run28.json', import.meta.url),
    ),
  );
