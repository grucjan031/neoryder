import { finishRun } from './_finishRuns.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fixtureFloatingLights } from './_lampFixtures.mjs';
import { build, L } from './_run17Vault.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
export { shots } from './_run17Vault.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run17',
    name: 'Krypta danych Kurogane Arms',
    weather: 'dataVault',
    theme: 'dataVault',
    bounds: R(-30, 30, -34, 30),
    startX: 0,
    exitX: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-18, 0, 12],
    [18, 0, 12],
    [24, 0, 8],
    [-23, 0, 14],
    [-18, 0, -13],
    [18, 0, -13],
    [0, 0, -22],
    [0, L, -5],
    [-11, L, -11],
    [11, L, -15.6],
    [-10.5, L, 9],
    [8, L, 12.5],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'server-aisle-arc', kind: 'electric_field', position: { x: -12.45, y: -5, z: 6.2 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.6 } },
  );
  snapToWalls(k);
  k.finish({
    zones: [
      ['Śluza', R(-6, 6, 20.2, 30), 'interior'],
      ['Archiwum', R(-30, 30, 2.2, 20.2), 'interior'],
      ['Krypta', R(-20, 20, -24.2, 2.2), 'open'],
      ['Przedsionek', R(-6, 6, -34, -24.2), 'interior'],
    ],
    points: [
      ['A', 3, 0, 10],
      ['B', -4.5, L, -9.5],
      ['C', 10.5, L, 6],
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
  fixtureFloatingLights(k.arena, { model: 'lab_ceiling_strip' });
  bodyBlocks(k.arena);
  fitBodies(k.arena);
  finishRun(k.arena, 'run17');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run17.json', import.meta.url),
    ),
  );
