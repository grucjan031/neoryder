import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, cladding, EXIT_X, START_X, ROOMS } from './_run23Market.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run23',
    name: 'Podziemny czarny rynek',
    weather: 'blackmarket',
    theme: 'blackmarket',
    bounds: R(-28, 28, -22, 22),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 3,
    openingPad: 0,
  });
  build(k);
  for (const [x, z] of [
    [-7.2, -1.2], [8.25, 1.5], [-5, 6.8], [2, -3.4], [-12, 4], [11.4, 2.6],
    [-20, -8], [-18, 2.4], [-18, -16], [-6, -18], [9, -11], [20, -15],
    [20, -9], [20, 1.85], [21, 16], [9, 16], [-4, 16], [-17.8, 5.4],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'generator-arc', kind: 'electric_field', position: { x: 25.05, y: 1, z: -16.8 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'repair-generator-arc', kind: 'electric_field', position: { x: 17.4, y: 1, z: 8.65 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.4, offS: 2.8 } },
    { id: 'smuggler-fuel', kind: 'explosive_barrel', position: { x: -26.48, y: 0, z: 7.75 } },
    { id: 'tunnel-fuel', kind: 'explosive_barrel', position: { x: -23.85, y: 0, z: -13.72 } },
  );
  cladding(k);
  snapToWalls(k);
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', -8, 0, 1],
      ['B', 20, 0, -6],
      ['C', -20, 0, -6],
    ],
    maxAlive: 8,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 55 },
  });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  bodyBlocks(k.arena);
  fitBodies(k.arena, undefined, (model) => model === 'mall_electronics_shelf');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run23.json', import.meta.url)));
