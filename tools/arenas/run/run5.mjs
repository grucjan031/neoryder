import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fitBodies } from './_fitBodies.mjs';
import { snapToWalls } from './_snapWalls.mjs';
import { createPlacer } from './_run3Kit.mjs';
import { atrium, cladding, interiors, rooms, shell } from './_run5Kit.mjs';
import { furnish } from './_run5Rooms.mjs';
import {
  city,
  dress,
  floorCover,
  greenery,
  mechanisms,
} from './_run5Dress.mjs';
export { shots } from './_run5Dress.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run5',
    name: 'Przychodnia Helixa Dynamics — 61. piętro',
    theme: 'helixaGarden',
    weather: 'helixaClinic',
    bounds: R(-28, 28, -39, 35),
    startX: 0,
    exitX: 0,
  });
  const p = createPlacer(k);
  shell(k);
  atrium(k, p);
  furnish(k, p);
  dress(k);
  interiors(k, p);
  city(k);
  mechanisms(k);
  // Gabinety zabiegowe: personel przy dwóch stanowiskach z leżankami.
  k.civilians.push(
    { id: 'scientist', position: vec(16.25, 0, 10.25), yaw: -Math.PI / 2 },
    { id: 'scientist', position: vec(21.75, 0, 22.25), yaw: Math.PI / 2 },
  );
  k.hideSpots.push(
    vec(11.25, 0, 9.25),
    vec(26.75, 0, 15.25),
    vec(24.25, 0, 25.25),
    vec(12.25, 0, 31.75),
  );
  // Diagnostyka obrazowa: skaner i stół z analizatorem.
  k.civilians.push(
    {
      id: 'scientist',
      position: vec(-21.25, 0, 15.25),
      yaw: (3 * Math.PI) / 4,
    },
    { id: 'scientist', position: vec(-13.75, 0, 16.75), yaw: 0 },
  );
  k.hideSpots.push(
    vec(-26.75, 0, 18.75),
    vec(-25.75, 0, 9.75),
    vec(-12.25, 0, 7.75),
    vec(-22.25, 0, 17.75),
  );
  // Blok operacyjny: dwa stanowiska chirurgiczne po obu stronach przeszklenia.
  k.civilians.push(
    { id: 'scientist', position: vec(-4.75, 0, 5.25), yaw: (3 * Math.PI) / 4 },
    { id: 'scientist', position: vec(2.75, 0, 11.75), yaw: (3 * Math.PI) / 4 },
  );
  k.hideSpots.push(
    vec(-8.25, 0, -6.25),
    vec(8.25, 0, -5.75),
    vec(-8.25, 0, 17.75),
    vec(7.75, 0, 17.75),
  );
  const spawns = [
    [-9, 24.5],
    [-24.4, 30.5],
    [-12.1, 22.55],
    [11.8, 19.2],
    [26.3, 25],
    [16, 32.1],
    [-25, 18.3],
    [-16, 10],
    [-5.9, 0.2],
    [6.3, 13.1],
    [-25.5, -1],
    [-12.8, -4.7],
    [11.9, 2.4],
    [26, -3.3],
    [-18.4, -23],
    [23.7, -25.1],
    [-16, -10.7, 4.4],
    [9.4, -32.8, 4.4],
  ];
  for (const [x, z, y] of spawns)
    if (!y) p.reserve(R(x - 0.9, x + 0.9, z - 0.9, z + 0.9));
  greenery(k, p, rooms);
  floorCover(k, p, rooms);
  for (const [x, z, y = 0] of spawns) {
    k.arena.floorSpawn(vec(x, y, z));
  }
  k.arena.roomMeta({
    panoramaDropM: 61,
    playerSpawn: vec(0, 0, 31),
    doors: [
      ['entry', 34.5],
      ['exit', -38.5],
    ].map(([role, z]) => ({
      id: role,
      role,
      position: vec(0, 1.5, z),
      size: vec(4, 3, 1),
    })),
  });
  cladding(k);
  snapToWalls(k);
  fitBodies(k, { decor: ['run5_bench', 'bw_surgical_robot', 'run5_island', 'run5_curtain'] });
  k.finish({
    points: [
      ['A', 0, 0, 12],
      ['B', 0, 0, -23],
      ['C', 0, 4.4, -33],
    ],
    zones: [
      ...rooms.map(([name, , r], i) => [
        name,
        r,
        i === 7 ? 'open' : 'interior',
      ]),
      ['Antresola', R(-28, 28, -12, -8), 'high'],
      ['Kładka', R(-2, 2, -31, -12), 'high'],
      ['Taras widokowy', R(-12, 12, -35, -31), 'high'],
    ],
    maxAlive: 10,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 24 },
  });
  k.arena.arenaMeta({
    batchCellM: 40,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run5.json', import.meta.url),
    ),
  );
