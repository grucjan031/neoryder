import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { box, deck, ceilingSlab, segmentedWall } from './_run3Kit.mjs';
import { lobby, studio, technical, plaque } from './_run12Set.mjs';
import { fitBodies } from './_fitBodies.mjs';

export const shots = [
  { name: 'hol', x: -8, z: 16.7, yaw: -14, pitch: 6, fov: 76 },
  { name: 'studio', x: -8.5, z: 0.9, yaw: -17, pitch: 6, fov: 75 },
  {
    name: 'studio-iskra',
    x: -8.5,
    z: 0.9,
    yaw: -17,
    pitch: 6,
    fov: 75,
    hacked: true,
  },
  { name: 'serwerownia', x: 12.6, z: -7.9, yaw: 4, pitch: 0, fov: 74 },
  { name: 'rezyserka', x: 15.7, z: 2.2, yaw: 52, pitch: 0, fov: 77 },
  { name: 'magazyn', x: 10.1, z: 8.3, yaw: -145, pitch: 1, fov: 74 },
  {
    name: 'prezenter',
    x: -2.7,
    z: -12.4,
    yaw: 5,
    pitch: -6,
    fov: 60,
    role: 'tvAnchor',
  },
  {
    name: 'operator',
    x: -8.9,
    z: -6.3,
    yaw: -172,
    pitch: -8,
    fov: 60,
    role: 'tvCamera',
  },
  {
    name: 'realizator',
    x: 10.8,
    z: -3.1,
    yaw: -115,
    pitch: -8,
    fov: 60,
    role: 'tvDirector',
  },
  {
    name: 'technik',
    x: 14.2,
    z: -15.6,
    yaw: -143,
    pitch: -8,
    fov: 60,
    role: 'tvTechnician',
  },
  {
    name: 'asystentka',
    x: 9.9,
    z: 12.7,
    yaw: -115,
    pitch: -8,
    fov: 60,
    role: 'tvAssistant',
  },
  { name: 'wyjscie', x: -13.9, z: -12.6, yaw: 11, pitch: 7, fov: 66 },
];

function shell(k) {
  const lobbyFloor = R(-18, 8, 4, 19);
  const studioFloor = R(-18, 8, -19, 4);
  for (const [rect, mat, h] of [
    [lobbyFloor, 'tv_lobby_floor', 6.3],
    [studioFloor, 'tv_studio_floor', 6.3],
    [R(8, 18, -19, 19), 'tv_tech_floor', 3.9],
  ]) {
    deck(k, rect, 0, mat);
    ceilingSlab(k, rect, h, 'tv_ceiling');
  }
  k.perimeter({
    heights: [6.65],
    thickness: 0.5,
    material: 'tv_wall',
  });
  // Dwa wejścia z holu flankują ścianę recepcji.
  segmentedWall(k, 'x', 4, -18, 8, 0, 6.3, 'off_wood_slat_wall', [
    [-16, -12, 0, 3.7],
    [2, 6, 0, 3.7],
  ]);
  segmentedWall(k, 'z', 8, -19, 19, 0, 6.3, 'tv_wall', [
    [-12.4, -9.6, 0, 2.9],
    [-6.4, -4.4, 0, 2.9],
    [-4, 1, 1.05, 2.95],
    [7, 10, 0, 2.9],
  ]);
  box(k, 8, 2, -1.5, 0.12, 1.9, 5, 'glass_clear');
  for (const z of [-3.95, -1.5, 0.95])
    box(k, 8, 2, z, 0.18, 1.9, 0.07, 'metal');
  for (const z of [-7, 4])
    segmentedWall(k, 'x', z, 8.2, 18, 0, 3.9, 'tv_backstage_wall', [
      [14.8, 17.4, 0, 2.9],
    ]);
  // `openingPad: 0` niżej w `createRunRoom` zwęża otwór w murze do szerokości drzwi (4 m), więc wnęka
  // liczy się od połowy 2,0 m, nie 2,4 m jak przy domyślnym zapasie – inaczej ściana zjadała jej boki.
  for (const [x, z, facing] of [
    [-5, 19, -1],
    [-15, -19, 1],
  ]) {
    const farZ = z - facing * 2.8;
    const recess = R(x - 2.0, x + 2.0, Math.min(z, farZ), Math.max(z, farZ));
    deck(k, recess, 0, 'tread_plate');
    const jambZ = z - facing * 0.5;
    ceilingSlab(
      k,
      R(x - 2.0, x + 2.0, Math.min(jambZ, farZ), Math.max(jambZ, farZ)),
      3.35,
      'machine',
    );
    for (const side of [-1, 1]) {
      box(
        k,
        x + side * 1.94,
        1.675,
        (farZ + z) / 2,
        0.12,
        3.35,
        2.8,
        'container_graphite',
      );
      box(k, x + side * 1.77, 1.59, z, 0.26, 3.18, 0.7, 'machine');
      box(
        k,
        x + side * 1.77,
        1.64,
        z + facing * 0.37,
        0.075,
        2.94,
        0.04,
        'neon_amber',
      );
      // Dwa skrzydła w głębi wnęki, za objętością przejścia.
      box(k, x + side * 0.94, 1.68, farZ, 1.86, 3.36, 0.24, 'container_navy');
    }
    box(k, x, 3.29, z, 3.86, 0.22, 0.7, 'machine');
  }
  plaque(k, 'exit', -15, 3.97, -18.91, 4, 1);
}

export default function generate() {
  const k = createRunRoom({
    id: 'run12',
    name: 'Wektorium • Dom Jednego Sygnału',
    weather: 'vektorium',
    theme: 'vektorium',
    openingPad: 0,
    bounds: R(-18, 18, -19, 19),
    startX: -5,
    exitX: -15,
  });
  shell(k);
  lobby(k);
  const screens = studio(k);
  const terminal = technical(k);
  k.arena.roomMeta({
    mechanisms: [
      // Rozdzielnica świateł planu w reżyserce: ciemność ogłusza załogę studia.
      {
        id: 'studio-lights',
        prompt: 'lightsOff',
        promptOn: 'lightsOn',
        mode: 'toggle',
        triggers: [
          {
            kind: 'switch',
            look: 'breaker',
            position: vec(11.4, 1.35, -6.8),
            yaw: 0,
          },
        ],
        effects: [
          { kind: 'lights', area: { x0: -18, x1: 7.9, z0: -19, z1: 4 } },
        ],
      },
      // Barek gościa „Wieczoru z prezesem”.
      {
        id: 'guest-bar',
        prompt: 'search',
        mode: 'once',
        triggers: [
          {
            kind: 'switch',
            look: 'none',
            position: vec(-14.2, 0.75, -10),
            yaw: 0,
            size: vec(1.9, 0.9, 0.3),
          },
        ],
        effects: [
          { kind: 'supply', heal: true, energy: true },
          { kind: 'message', text: 'supply' },
        ],
      },
    ],
    broadcast: {
      terminal,
      liveTexture: 'tv_live',
      hackedTexture: 'tv_hacked',
      screens,
    },
  });
  for (const [id, x, z, yaw] of [
    ['tvAnchor', -3, -15.8, 0],
    ['tvCamera', -8.5, -3.8, Math.PI],
    ['tvDirector', 13.2, -2, -Math.PI / 2],
    ['tvTechnician', 13, -16.8, -2.5],
    ['tvAssistant', 12.5, 13.9, -1.9],
  ])
    k.civilians.push({ id, position: vec(x, 0, z), yaw });
  for (const [x, z] of [
    [-11, -16.8],
    [5.4, -15.4],
    [-16.7, -11.8],
    [6.6, 1.6],
    [10.8, -17.3],
    [16, -9.1],
    [16.4, 0.6],
    [10, 1.9],
    [16.3, 16.6],
    [9.4, 15.7],
    [-16.8, 7.9],
    [6.9, 9.2],
  ])
    k.hideSpots.push(vec(x, 0, z));
  for (const [x, z] of [
    [-15, -12],
    [-10, -13],
    [-4.4, -6.4],
    [4, -12.4],
    [1.6, -4.2],
    [10.5, -14],
    [12.4, -9],
    [13.5, 1],
    [12, 7],
    [14, 11],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    {
      id: 'server-room-arc',
      kind: 'electric_field',
      position: { x: 15.15, y: 1, z: -14.9 },
      size: { x: 2.2, y: 2, z: 2.2 },
      cycle: { onS: 2.6, offS: 2.4 },
    },
    {
      id: 'props-store-fuel',
      kind: 'explosive_barrel',
      position: { x: 12.65, y: 0, z: 16.05 },
    },
    {
      id: 'generator-fuel',
      kind: 'explosive_barrel',
      position: { x: -11.4, y: 0, z: -2.5 },
    },
  );
  fitBodies(k, {
    include: ['bw_stn_queue_post_set', 'res_security_console', 'off_office_chair'],
    decor: ['res_cctv_monitor_wall', 'tv_anchor_desk', 'tv_crane'],
  });
  k.finish({
    zones: [
      ['Hol', R(-18, 8, 4, 19), 'interior'],
      ['Studio', R(-18, 8, -19, 4), 'open'],
      ['Serwerownia', R(8, 18, -19, -7), 'interior'],
      ['Reżyserka', R(8, 18, -7, 4), 'interior'],
      ['Magazyn', R(8, 18, 4, 19), 'interior'],
    ],
    points: [
      ['A', -9.2, 0, 10],
      ['B', -10.4, 0, -7.6],
      ['C', 12, 0, -11],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 36 },
  });
  k.arena.arenaMeta({
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    batchCellM: 16,
  });
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run12.json', import.meta.url),
    ),
  );
