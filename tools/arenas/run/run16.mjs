import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, metro, P } from './_run16Station.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
export { shots } from './_run16Station.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run16',
    name: 'Stacja metra Rondo Zenit',
    weather: 'metroStation',
    theme: 'metroStation',
    bounds: R(-32, 32, -27, 28),
    startX: 0,
    exitX: 0,
  });
  build(k);
  k.arena.roomMeta({ metro: metro(k) });
  for (const [x, y, z] of [
    [-9, 0, -24.5],
    [9, 0, -24.5],
    [3, 0, -17],
    [-28, P, -10.5],
    [28, P, -10.5],
    [-12, P, -8.8],
    [12.6, P, -8.8],
    [0, P, -17],
    [-28, P, 10.5],
    [28, P, 10.5],
    [-12.6, P, 8.8],
    [-6.5, P, 15.6],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'transformer-arc', kind: 'electric_field', position: { x: -6.85, y: -4, z: -16.3 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'rack-arc', kind: 'electric_field', position: { x: 3, y: -4, z: -18.3 }, size: { x: 1.8, y: 2, z: 1.8 }, cycle: { onS: 2.2, offS: 3 } },
  );
  snapToWalls(k);
  k.finish({
    zones: [
      ['Hala południowa', R(-16, 16, 14, 28), 'interior'],
      ['Perony', R(-32, 32, -14, 14), 'open'],
      ['Hala północna', R(-13, 13, -27, -14), 'interior'],
    ],
    points: [
      ['A', 0, 0, 0],
      ['B', -22, P, 8],
      ['C', 22, P, -8],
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
  bodyBlocks(k.arena);
  fitBodies(k.arena, undefined, (model) => ['off_kitchenette_counter', 'off_office_chair'].includes(model));
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(new URL('../../../src/data/rooms/run16.json', import.meta.url)),
  );
