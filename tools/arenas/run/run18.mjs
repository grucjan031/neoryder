import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fixtureFloatingLights } from './_lampFixtures.mjs';
import { build } from './_run18Barracks.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
export { shots } from './_run18Barracks.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run18',
    name: 'Koszary Kurogane Arms',
    weather: 'barracks',
    theme: 'barracks',
    bounds: R(-36, 36, -30, 30),
    startX: 0,
    exitX: 0,
  });
  build(k);
  for (const [x, y, z] of [
    [-25, 0, 6],
    [-19, 0, 20],
    [-34, 0, 20.6],
    [-25, 0, -6],
    [25, 0, 6],
    [25, 0, -9],
    [31, 0, 27],
    [12, 0, 20],
    [-18.6, 0, -24],
    [-13, 0, -17.6],
    [14, 0, -22],
    [25, 0, -19],
    [0, 3.6, -10.7],
    [9, 0, -10],
  ])
    k.arena.floorSpawn(vec(x, y, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'range-ammo', kind: 'explosive_barrel', position: { x: -19.85, y: 0, z: -29.39 } },
    { id: 'vestibule-ammo', kind: 'explosive_barrel', position: { x: 3.35, y: 0, z: -29.39 } },
    { id: 'laundry-arc', kind: 'electric_field', position: { x: 33.75, y: 1, z: 17.85 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
  );
  snapToWalls(k);
  k.finish({
    zones: [
      ['Wartownia', R(-36, 36, 12, 30), 'interior'],
      ['Hala apelowa', R(-14, 14, -12, 12), 'open'],
      ['Sypialnia i siłownia', R(-36, -14, -12, 12), 'interior'],
      ['Stołówka', R(14, 36, -12, 12), 'interior'],
      ['Skrzydło północne', R(-36, 36, -30, -12), 'interior'],
    ],
    points: [
      ['A', 0, 0, 6],
      ['B', -25, 0, 4],
      ['C', 25, 0, 2],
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
  fixtureFloatingLights(k.arena, { model: 'wh_ceiling_lamp' });
  bodyBlocks(k.arena);
  const loose = ['brk_treadmill', 'brk_shower', 'met_weapon_bench', 'met_market_crates',
    'brk_facade_a', 'brk_facade_b', 'bw_targ_noodle_cart', 'off_office_chair'];
  fitBodies(k.arena, undefined, (model) => loose.includes(model));
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run18.json', import.meta.url),
    ),
  );
