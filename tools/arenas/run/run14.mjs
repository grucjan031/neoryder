import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom } from './_runKit.mjs';
import { R, vec, shell } from './_run14Kit.mjs';
import { furnish } from './_run14Rooms.mjs';
import { dress } from './_run14Dress.mjs';
export { shots } from './_run14Dress.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run14',
    name: 'Panoptykon — korporacyjny blok penitencjarny',
    weather: 'prison',
    bounds: R(-18, 18, -24, 24),
    startX: 0,
    exitX: 0,
  });
  k.arena.arenaMeta({ navigationCellM: 0.5, navigationClearanceM: 0.4 });
  shell(k);
  furnish(k);
  dress(k);
  for (const y of [0, 4.8, 9.6])
    for (const s of [-1, 1])
      for (const z of [-15, 9]) k.arena.floorSpawn(vec(s * 15, y, z));
  k.finish({
    zones: [
      ['Atrium', R(-12, 12, -18, 18), 'open'],
      ['Galerie cel', R(-18, 18, -24, 24), 'interior'],
    ],
    points: [
      ['A', 0, 0, 15],
      ['B', -15, 4.8, 0],
      ['C', 15, 9.6, 0],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 40 },
  });
  k.arena.arenaMeta({
    batchCellM: 24,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run14.json', import.meta.url),
    ),
  );
