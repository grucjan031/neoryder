import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom } from './_runKit.mjs';
import { R, vec, hall, tunnel, shell } from './_run13Kit.mjs';
import { furnish } from './_run13Rooms.mjs';
import { dress } from './_run13Dress.mjs';
export { shots } from './_run13Dress.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run13',
    name: 'Oceanarium Nereida — po godzinach',
    weather: 'oceanarium',
    bounds: R(-16, 16, -40, 36),
    startX: 0,
    exitX: 0,
  });
  shell(k);
  furnish(k);
  dress(k);
  for (const [x, z] of [
    [-10.5, 17.5],
    [10.5, 17.5],
    [-10.5, 24.5],
    [10.5, 24.5],
    [-2.5, 3.5],
    [2.5, -12.5],
    [-1.5, -12.5],
    [1.5, -20.5],
    [-1.5, -32.5],
    [1.5, -36.5],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  k.finish({
    zones: [
      ['Hol pelagiczny', hall, 'open'],
      ['Tunel migracji', tunnel, 'interior'],
    ],
    points: [
      ['A', 0, 0, 24],
      ['B', 0, 0, -6],
      ['C', 0, 0, -34],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 28 },
  });
  k.arena.arenaMeta({
    batchCellM: 40,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run13.json', import.meta.url),
    ),
  );
