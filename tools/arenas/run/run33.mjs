import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, ROOMS, START_X } from './_run33Muzeum.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run33',
    name: 'Muzeum Dobrej Pamięci',
    weather: 'museumNight',
    theme: 'museumNight',
    bounds: R(-30, 30, -26, 26),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.4,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-13, 0, -2],
    [13, 0, 2.4],
    [-9.6, 0, -12.8],
    [3, 0, -13.6],
    [12, 0, 11.8],
    [-12.6, 0, 7.6],
    [-17, 0, 11.4],
    [-26.4, 0, -1.6],
    [-18, 0, 3.4],
    [-20.6, 0, -5.8],
    [-24.6, 0, -13.8],
    [28.4, 0, 9.6],
    [19.6, 0, 9.8],
    [23.6, 0, 4],
    [26.6, 0, -2],
    [26.2, 0, -12.6],
    [17, 0, -14.4],
    [-26, 0, -24.8],
    [-22, 0, -18.6],
    [-12, 0, -21.8],
    [-4, 0, -22.4],
    [-8.4, 0, -21.6],
    [7.6, 0, -20.8],
    [22.6, 0, -21],
    [12, 0, -20.8],
    [-17, 4.5, 8.6],
    [-28.6, 4.5, 13.6],
    [-28, 4.5, 0],
    [17.4, 4.5, 12.6],
    [28.8, 4.5, 8],
    [16.6, 4.5, 5.6],
    [-8.6, 4.5, -22.6],
    [6.6, 4.5, -19.6],
    [17, 4.5, -22.6],
    [11, 4.5, -23],
    [-10.8, 4.5, 17.8],
    [6.8, 4.5, 17.4],
    [-11, 4.5, 25],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  k.hazards.push(
    {
      id: 'dock-fuel',
      kind: 'explosive_barrel',
      position: vec(-19.2, 0, -21.6),
    },
    { id: 'store-gas', kind: 'explosive_barrel', position: vec(23.9, 0, -18) },
    { id: 'robot-battery', kind: 'explosive_barrel', position: vec(27, 0, -9) },
  );
  k.finish({
    zones: Object.values(ROOMS)
      .filter((r) => r.y === 0)
      .map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', -12.8, 0, 0],
      ['B', 21, 0, 10],
      ['C', 3, 0, -12.8],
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
  bodyBlocks(k.arena, { mall_shutter_grille: false, trm_shutter: true });
  fitBodies(
    k.arena,
    undefined,
    (model) =>
      model === 'lux_scaffold' ||
      model === 'off_office_chair' ||
      model.startsWith('run33_tab_'),
  );
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run33.json', import.meta.url),
    ),
  );
