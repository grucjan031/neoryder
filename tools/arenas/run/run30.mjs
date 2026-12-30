import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, ROOMS, START_X } from './_run30Para.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run30',
    name: 'Łaźnia miejska „Para”',
    weather: 'steamBaths',
    theme: 'steamBaths',
    bounds: R(-25, 25, -21, 27),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.4,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-3, 0, -8.6],
    [9.6, 0, 6.4],
    [-9.6, 0, 3.4],
    [-15.4, 0, 9.4],
    [-14.6, 0, -0.6],
    [-13, 0, -7],
    [13.6, 0, 9.4],
    [12.8, 0, -6.6],
    [18.6, 0, -0.8],
    [-11.4, 0, 12.6],
    [14.4, 0, 12.4],
    [-6.4, 4, 9.4],
    [9.6, 4, -6.4],
    [0.4, 4, 16.4],
    [-16, 4, 8.6],
    [-14.4, 4, -8.6],
    [12.6, 4, -2.6],
    [19, 4, 14.6],
    [-9.6, 4, 13.4],
    [-15.6, -4.4, -6.4],
    [-7.6, -4.4, -5],
    [8.4, -4.4, -0.4],
    [18.6, -4.4, -3],
    [-14.4, 0, -14.4],
    [11.4, 0, -15.4],
    [-1.6, -4.4, -4.4],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.hazards.push(
    {
      id: 'boiler-gas',
      kind: 'explosive_barrel',
      position: vec(12.4, -4.4, -6.4),
    },
    { id: 'yard-fuel', kind: 'explosive_barrel', position: vec(12, 0, -13) },
    {
      id: 'laundry-arc',
      kind: 'electric_field',
      position: vec(-8, -3.4, 4.4),
      size: vec(2.6, 2, 2),
      cycle: { onS: 2.4, offS: 2.8 },
    },
  );
  k.finish({
    zones: [
      ...Object.values(ROOMS)
        .filter((r) => r.y === 0)
        .map(({ r, name }) => [name, R(...r), 'interior']),
      ['Ulica Parowa', R(-25, 25, 18, 27), 'open'],
      ['Podwórko', R(-25, 25, -21, -10.5), 'open'],
      ['Zaułek zachodni', R(-25, -21, -10.5, 18), 'open'],
      ['Zaułek wschodni', R(21, 25, -10.5, 18), 'open'],
    ],
    points: [
      ['A', -6.6, 0, 7.6],
      ['B', -14.4, 0, 3.8],
      ['C', 13.4, 0, 3.6],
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
    mall_shutter_grille: false,
    mall_storefront: [[-3, 3, 0, 4.6, 0, 0.32]],
    rail_snow_drift: false,
    rail_snow_drift_long: false,
    rail_snow_drift_patch: false,
  });
  // Parawany mają ciągłe skrzydła. Podział na wąskie segmenty odcina dojście na siatce 1 m.
  fitBodies(k.arena, (d) => d.model === 'run30_screen');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run30.json', import.meta.url),
    ),
  );
