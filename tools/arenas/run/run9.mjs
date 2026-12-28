import { finishRun } from './_finishRuns.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fitBodies } from './_fitBodies.mjs';
import { snapToWalls } from './_snapWalls.mjs';
import { createPlacer } from './_run3Kit.mjs';
import { shell, upper, rooms, cladding } from './_run9Kit.mjs';
import { furnish, mechanisms } from './_run9Rooms.mjs';
import { dress } from './_run9Dress.mjs';
export { shots } from './_run9Dress.mjs';
export default function generate() {
  const k = createRunRoom({
    id: 'run9',
    name: 'Stacja maglevu „Bulwar Północny”',
    theme: 'bulwarStation',
    weather: 'bulwarStationNight',
    bounds: R(-30, 30, -39, 35),
    startX: 0,
    exitX: 14,
  });
  // Jeden metal dla okuć, obudów monitorów i mebli, także z generatorów wspólnych.
  const addBlock = k.arena.block;
  const stationFinishes = new Set(['trim', 'rubber', 'wood']);
  k.arena.block = (block) =>
    addBlock(
      stationFinishes.has(block.material)
        ? { ...block, material: 'metal' }
        : block,
    );
  const p = createPlacer(k);
  shell(k);
  upper(k);
  furnish(k, p);
  dress(k);
  for (const [x, z, y = 0] of [
    [-8.35, 23.55],
    [-26, 12],
    [-14, 27],
    [11.75, 12],
    [28.2, 26.7],
    [-6, 0],
    [6, 11],
    [18, -9],
    [26, 2.5],
    [-26, -3],
    [-14, 1],
    [-22, -21],
    [22, -20],
    [-21, -35],
    [23, -35],
    [20, -27],
    [-8.5, -8, 4.8],
    [0, -21, 4.8],
  ]) {
    if (!p.free(x, z, y, 0.62)) throw Error('Zajęty spawn ' + [x, z, y]);
    k.arena.floorSpawn(vec(x, y, z));
  }
  k.arena.roomMeta({
    playerSpawn: vec(0, 0, 31),
    panoramaDropM: 30,
    elevators: [
      {
        id: 'hall-gallery-lift',
        x: 8.5,
        z: 19,
        width: 2.6,
        depth: 2.6,
        startStop: 0,
        model: 'bw_elevator_cab',
        stops: [
          { y: 0, doorSide: 'n' },
          { y: 4.8, doorSide: 'n' },
        ],
      },
    ],
    doors: [
      ['entry', 0, 34.5],
      ['exit', 14, -38.5],
    ].map(([role, x, z]) => ({
      id: role,
      role,
      position: vec(x, 1.5, z),
      size: vec(4, 3, 1),
    })),
  });
  // Podróżni: automat biletowy, kolejka do kasy, bar mleczny; kryjówki automatyczne.
  k.civilians.push({
    id: 'metroCommuter',
    position: { x: -7, y: 0, z: 30.75 },
    yaw: 0,
  });
  k.civilians.push({
    id: 'metroCommuter',
    position: { x: 8.3, y: 0, z: 25.9 },
    yaw: 1.57,
  });
  k.civilians.push({
    id: 'metroTalker',
    position: { x: -28.9, y: 0, z: 17.7 },
    yaw: 3.14,
  });
  k.civilians.push({
    id: 'metroTalker',
    position: { x: -23, y: 0, z: 23.7 },
    yaw: 3.14,
  });
  k.civilians.push({
    id: 'metroCommuter',
    position: { x: -17, y: 0, z: 17.7 },
    yaw: 3.14,
  });
  k.civilians.push({
    id: 'metroCommuter',
    position: { x: -21.3, y: 0, z: 10 },
    yaw: -1.57,
  });
  mechanisms(k);
  cladding(k);
  snapToWalls(k);
  fitBodies(k, { decor: ['bw_freight_lift_frame'] });
  k.finish({
    points: [
      ['A', 0, 0, 8],
      ['B', 20, 0, -27],
      ['C', 0, 4.8, -27],
    ],
    zones: rooms.map(([name, , r, , , kind]) => [name, r, kind]),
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
  finishRun(k.arena, 'run9');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run9.json', import.meta.url),
    ),
  );
