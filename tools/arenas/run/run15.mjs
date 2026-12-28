import { finishRun } from './_finishRuns.mjs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom } from './_runKit.mjs';
import { shell, furnish, dress, FLOOR, HALL_H } from './_run15Club.mjs';
import { R, vec } from './_runKit.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';
export { shots } from './_run15Club.mjs';

/** Zrzut kuli na parkiet i zasłona CO2: oba sterowane z sali. */
function mechanisms() {
  const Q = Math.PI / 2;
  const size = vec(2.6, 2.6, 2.6);
  return [
    {
      id: 'mirror-ball',
      prompt: 'dropLoad',
      mode: 'once',
      triggers: [
        {
          kind: 'switch',
          look: 'lever',
          position: vec(10.2, 1.35, 6.5),
          yaw: -Q,
        },
        {
          kind: 'switch',
          look: 'lever',
          position: vec(-10.2, 1.35, -4.5),
          yaw: Q,
        },
      ],
      effects: [
        {
          kind: 'mover',
          motion: 'drop',
          from: vec(0, 5.7, 1),
          to: vec(0, 1.36, 1),
          size,
          model: 'dc_giant_ball',
          ropeTopY: HALL_H - 0.4,
          shockM: 1.8,
        },
      ],
    },
    {
      id: 'co2-jets',
      prompt: 'co2',
      mode: 'repeat',
      cooldownS: 14,
      triggers: [
        {
          kind: 'switch',
          look: 'button',
          position: vec(-10.8, 1.35, 7.1),
          yaw: 0,
        },
        {
          kind: 'switch',
          look: 'button',
          position: vec(10.8, 1.35, -5.1),
          yaw: Math.PI,
        },
      ],
      effects: [-1, 1].map((s) => ({
        kind: 'zone',
        element: 'frost',
        position: vec(0, 1.1, 1 + s * 5.4),
        size: vec(FLOOR.maxX - FLOOR.minX, 2.2, 4.6),
        durationS: 5,
      })),
    },
  ];
}

export default function generate() {
  const k = createRunRoom({
    id: 'run15',
    name: 'Klub PULS — nocna dyskoteka',
    weather: 'club',
    theme: 'pulsClub',
    openingPad: 0,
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
    [-18, -8],
    [-18, 0],
    [-18, 9],
    [-17, -23],
    [-7, -24],
    [5, -22],
    [15, -19],
    [18, -21],
    [17, 20],
    [18, 24],
    [-6, 12],
    [10, 13],
    [-3, -10],
    [13, -6],
  ])
    k.hideSpots.push(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    {
      id: 'stage-amp-arc',
      kind: 'electric_field',
      position: { x: -13.15, y: 1, z: -15.08 },
      size: { x: 2.2, y: 2, z: 2.2 },
      cycle: { onS: 2.4, offS: 2.6 },
    },
    {
      id: 'storage-co2',
      kind: 'explosive_barrel',
      position: { x: 17.15, y: 0, z: -24.6 },
    },
    {
      id: 'storage-co2-b',
      kind: 'explosive_barrel',
      position: { x: 12.2, y: 0, z: -23.15 },
    },
  );
  k.arena.roomMeta({
    // Sala to strefa czystego dźwięku; w foyer i na zapleczu gra filtr zza ściany.
    music: {
      calm: 'club',
      combat: 'clubCombat',
      clearZone: { minX: -20, maxX: 20, minZ: -16, maxZ: 17, fadeM: 5 },
    },
    mechanisms: mechanisms(),
  });
  snapToWalls(k);
  k.finish({
    zones: [
      ['Foyer', R(-20, 20, 17, 26), 'interior'],
      ['Sala', R(-20, 20, -16, 17), 'open'],
      ['Zaplecze', R(-20, 20, -26, -16), 'interior'],
    ],
    points: [
      ['A', 0, 0, -4.5],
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
  bodyBlocks(k.arena);
  fitBodies(k.arena);
  finishRun(k.arena, 'run15');
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run15.json', import.meta.url),
    ),
  );
