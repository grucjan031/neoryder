import { finishRun } from './_finishRuns.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run24Residence.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run24',
    name: 'Luksusowy kompleks mieszkalny',
    weather: 'luxuryResidence',
    theme: 'luxuryResidence',
    bounds: R(-30, 30, -20, 20),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.2,
    openingPad: 0,
  });
  build(k);
  for (const [x, z] of [
    [-6.8, 1.2], [6.8, 1.2], [-20, -9], [-11.75, -16], [0, -14], [14, -9], [23.25, -16], [-25, -5],
    [-13, -3.25], [13, -3], [23, 0], [-24.25, 11.5], [-13, 12], [-4, -9], [9.75, 16], [24, 15],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'tech-room-arc', kind: 'electric_field', position: { x: -11, y: 1, z: 16.85 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'renovation-solvent', kind: 'explosive_barrel', position: { x: 24, y: 0, z: 5.8 } },
    { id: 'renovation-paint', kind: 'explosive_barrel', position: { x: 26.68, y: 0, z: 3.08 } },
  );
  // Zabudowa kuchni stoi przy oknie z zasłoną: dosunięta wchodziła w tkaninę.
  snapToWalls(k, { keep: [[25.6, -19.3]] });
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, 2],
      ['B', -20, 0, -12],
      ['C', 20, 0, -12],
    ],
    maxAlive: 8,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 55 },
  });
  k.arena.roomMeta({ panoramaDropM: 120 });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  bodyBlocks(k.arena);
  fitBodies(k.arena);
  finishRun(k.arena, 'run24');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run24.json', import.meta.url)));
