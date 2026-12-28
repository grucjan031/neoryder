import { finishRun } from './_finishRuns.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fixtureFloatingLights } from './_lampFixtures.mjs';
import { build, EXIT_X, START_X, ROOMS, YB } from './_run26Command.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run26',
    name: 'Tajne centrum dowodzenia Kurogane Arms',
    weather: 'commandCenter',
    theme: 'commandCenter',
    bounds: R(-30, 30, -22, 22),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.2,
    openingPad: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-7, 0, 7], [7, 0, 7.5], [-14, 0, 16], [-14, 0, -1], [-23, 0, -9.5], [20, 0, 2], [14, 0, 20], [14, 0, -12], [20, 0, -8],
    [-7, YB, -19], [8.6, YB, -18], [-25, YB, -13], [-23, YB, -1], [20, YB, -13], [21.2, YB, -3], [-7.5, YB, -20.5],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'ops-server-arc', kind: 'electric_field', position: { x: -27.3, y: -3.8, z: 1.65 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'armory-charge', kind: 'explosive_barrel', position: { x: 13.6, y: 0, z: -20.58 } },
    { id: 'monitoring-rack-arc', kind: 'electric_field', position: { x: -24, y: 1, z: 8.58 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.4, offS: 2.8 } },
  );
  snapToWalls(k);
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, YB, -12],
      ['B', -20, 0, 2],
      ['C', 20, 0, 2],
    ],
    maxAlive: 8,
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
  fixtureFloatingLights(k.arena, { model: 'off_ceiling_light_panel' });
  // Światło tuż pod stropem wypalało na nim białe plamy; oprawa zostaje, punkt schodzi niżej.
  k.arena.mapLights((lights) =>
    lights.map((l) => {
      const roof = l.position.y > 0 ? 4 : l.position.x > -10 && l.position.x < 10 ? 4 : -0.6;
      const y = Math.min(l.position.y, roof - 1.15);
      return { ...l, position: { ...l.position, y: +y.toFixed(3) } };
    }),
  );
  bodyBlocks(k.arena);
  fitBodies(k.arena);
  finishRun(k.arena, 'run26');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run26.json', import.meta.url)));
