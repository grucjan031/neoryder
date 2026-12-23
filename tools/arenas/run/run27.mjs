import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fixtureFloatingLights } from './_lampFixtures.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run27Sect.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run27',
    name: 'Siedziba Kręgu Echa',
    weather: 'sectHideout',
    theme: 'sectHideout',
    bounds: R(-20, 20, -20, 20),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.2,
  });
  build(k);
  for (const [x, z] of [
    [-14, -13], [-17, -3], [-13, 3], [-15, 15], [-6.5, -11.5], [7.5, -4], [15, -17], [17, -6], [14, 5], [15, 15], [-9.5, 8], [9.5, 8],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia: iskrzące kable podsłuchu, rozpuszczalnik w rupieciarni.
  k.hazards.push(
    { id: 'surv-cable-arc', kind: 'electric_field', position: { x: -15.6, y: 1, z: -6 }, size: { x: 2, y: 2, z: 2 }, cycle: { onS: 2.4, offS: 2.8 } },
    { id: 'store-thinner', kind: 'explosive_barrel', position: { x: 18.6, y: 0, z: 18.8 } },
  );
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, -3],
      ['B', -15, 0, -5],
      ['C', 15, 0, 5],
    ],
    maxAlive: 8,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 50 },
  });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  fixtureFloatingLights(k.arena, { model: 'blk_pendant' });
  bodyBlocks(k.arena);
  fitBodies(k.arena);
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run27.json', import.meta.url)));
