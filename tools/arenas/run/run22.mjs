import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run22Terminal.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
export { shots } from './_run22Terminal.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run22',
    name: 'Terminal transportowy Kurogane Arms',
    weather: 'terminal',
    theme: 'terminal',
    bounds: R(-36, 36, -24, 24),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 3,
    openingPad: 0,
  });
  build(k);
  for (const [x, z] of [
    [-6, -10], [4, -2], [2, -21], [14, -17], [20, 1.2], [-2, 7], [12, 7],
    [30, -18], [30, -6], [30, 4], [10, 15.7], [18, 19.8], [-3, 16.8],
    [-30, -14], [-18, -14], [-18, 3], [-27.5, 0.5], [-30, 16],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'junction-arc', kind: 'electric_field', position: { x: -21.61, y: 1, z: -21 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'generator-fuel', kind: 'explosive_barrel', position: { x: -20.4, y: 0, z: -12.4 } },
    { id: 'junction-arc-w', kind: 'electric_field', position: { x: -31.2, y: 1, z: -21.8 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.4, offS: 2.8 } },
  );
  snapToWalls(k);
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, -6],
      ['B', 30, 0, -6],
      ['C', -18, 0, 3],
    ],
    maxAlive: 9,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 70 },
  });
  k.arena.arenaMeta({
    batchCellM: 16,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  bodyBlocks(k.arena);
  const loose = ['brk_sinks', 'ab_crate_broken', 'off_office_chair', 'bw_stn_waiting_seats'];
  fitBodies(k.arena, undefined, (model) => loose.includes(model));
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run22.json', import.meta.url)));
