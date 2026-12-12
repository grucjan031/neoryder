import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom } from './_runKit.mjs';
import { shell, furnish, dress } from './_run15Club.mjs';
import { R, vec } from './_runKit.mjs';
export { shots } from './_run15Club.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run15',
    name: 'Klub PULS — nocna dyskoteka',
    weather: 'club',
    bounds: R(-20, 20, -26, 26),
    startX: 0,
    exitX: 0,
  });
  shell(k);
  furnish(k);
  dress(k);
  for (const [x, z] of [
    [-15.5, -21],
    [15, -21.5],
    [0, -23.5],
    [-16.5, -13],
    [16.5, -15],
    [-17.5, 13.5],
    [10, -9],
    // Audyt: 7 spawnów to za mało — loże VIP, zaplecze, kąty sali i przy barze.
    [-18, -5],
    [-18, 6],
    [-12, -12],
    [12, -12],
    [5, -24],
    [-5, -19],
    [-14, 14],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Kryjówki gości po alarmie: loże, zaplecze, szatnia, kąty sali.
  for (const [x, z] of [
    [-18, -8], [-18, 0], [-18, 9], [-17, -23], [-7, -24], [5, -22], [15, -19],
    [18, -21], [17, 20], [18, 24], [-6, 12], [10, 13], [-3, -10], [13, -6],
  ])
    k.hideSpots.push(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'stage-amp-arc', kind: 'electric_field', position: { x: -13.15, y: 1, z: -15.08 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.4, offS: 2.6 } },
    { id: 'storage-co2', kind: 'explosive_barrel', position: { x: 17.15, y: 0, z: -24.6 } },
    { id: 'storage-co2-b', kind: 'explosive_barrel', position: { x: 12.2, y: 0, z: -23.15 } },
  );
  k.finish({
    zones: [
      ['Foyer', R(-20, 20, 17, 26), 'interior'],
      ['Sala', R(-20, 20, -16, 17), 'open'],
      ['Zaplecze', R(-20, 20, -26, -16), 'interior'],
    ],
    points: [
      ['A', 0, 0, 1],
      ['B', -12, 0, 0],
      ['C', 16, 0.45, -1],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 45 },
  });
  k.arena.arenaMeta({
    batchCellM: 20,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(new URL('../../../src/data/rooms/run15.json', import.meta.url)),
  );
