import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run25Lab.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run25',
    name: 'Centrum badań biologicznych',
    weather: 'bioLab',
    theme: 'bioLab',
    bounds: R(-28, 28, -20, 20),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 3,
    openingPad: 0,
  });
  build(k);
  for (const [x, z] of [
    [-4.4, 8.35], [3.4, 0.6], [-22, 12], [-10, 11], [12, 13], [22, 13], [-21, 2], [-12, 0],
    [13.6, -0.4], [22, -3], [-18, -15], [-10, -10], [4, -12], [16, -15], [24, -12], [-2, -14],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'cryo-rack-arc', kind: 'electric_field', position: { x: -25.73, y: 1, z: -1.4 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'ruptured-culture', kind: 'explosive_barrel', position: { x: 19.25, y: 0, z: 5.76 } },
    { id: 'generator-fuel', kind: 'explosive_barrel', position: { x: -18.4, y: 0, z: 4.95 } },
  );
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, 11.4],
      ['B', -16, 0, -12],
      ['C', 13, 0, -14.6],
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
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run25.json', import.meta.url)));
