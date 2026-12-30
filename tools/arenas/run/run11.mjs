import { fileURLToPath, pathToFileURL } from 'node:url';
import { carveOpening } from './_carve.mjs';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fitBodies } from './_fitBodies.mjs';
import { snapToWalls } from './_snapWalls.mjs';
import { classes, gallery, hall, shell } from './_run11Kit.mjs';
import { furnish } from './_run11Rooms.mjs';
import { dress } from './_run11Dress.mjs';
export { shots } from './_run11Dress.mjs';

const CLASS_SPAWNS = [
  [
    [11.5, 12.5],
    [16.5, 15.5],
  ],
  [
    [11.5, 0.5],
    [16.5, 6.5],
  ],
  [
    [6.5, -14.5],
    [16.5, -5.5],
  ],
  [
    [5.5, -24.5],
    [16.5, -17.5],
  ],
  [
    [9.5, -37.5],
    [16.5, -32.5],
  ],
];

/** Próba chóru na pełną głośność, aparatura korekty postaw i szafka nr 19. */
function mechanisms() {
  const choir = (x, z) => ({
    kind: 'blast',
    position: vec(x, 1, z),
    radiusM: 4.2,
    damage: 70,
  });
  return [
    {
      id: 'choir-blast',
      prompt: 'choir',
      mode: 'repeat',
      cooldownS: 25,
      triggers: [
        {
          kind: 'switch',
          look: 'button',
          position: vec(3.7, 1.35, -21.04),
          yaw: -Math.PI / 2,
        },
      ],
      effects: [
        choir(8, -20.8),
        choir(11.4, -23.6),
        choir(14.8, -20.8),
        { kind: 'cue', cue: 'jukebox', position: vec(11.4, 1.5, -22) },
      ],
    },
    {
      id: 'correction-power',
      prompt: 'power',
      mode: 'toggle',
      triggers: [
        {
          kind: 'switch',
          look: 'breaker',
          position: vec(4.24, 1.4, -34.1),
          yaw: Math.PI / 2,
        },
      ],
      effects: [
        {
          kind: 'hazards',
          ids: ['calibration-booth-arc', 'surveillance-console-arc'],
          action: 'off',
        },
      ],
    },
    {
      id: 'locker-19',
      prompt: 'search',
      mode: 'once',
      triggers: [
        {
          kind: 'switch',
          look: 'none',
          position: vec(-3.2, 1.3, -15),
          yaw: Math.PI / 2,
          size: vec(1, 1.7, 0.4),
        },
      ],
      effects: [
        { kind: 'supply', heal: true, energy: true },
        { kind: 'message', text: 'supply' },
      ],
    },
  ];
}

export default function generate() {
  const k = createRunRoom({
    id: 'run11',
    name: 'Akademia Kurogane — piętro 64',
    weather: 'kuroganeOfficeTower',
    theme: 'academy',
    bounds: R(-16, 18, -40, 40),
    startX: 0,
    exitX: 0,
  });
  shell(k);
  furnish(k);
  dress(k);
  // Pętla flankująca (audyt map): drzwi zaplecza między salami 01↔02↔03↔04 przy wschodniej ścianie.
  // Sala 05 (Pokój korekty postaw) zostaje izolatką z jednym wejściem.
  for (const zw of [8, -4, -16]) {
    carveOpening(k.arena, {
      min: [15.0, 0.08, zw - 0.4],
      max: [17.4, 2.9, zw + 0.4],
    });
    // Mosiężna ościeżnica nachodzi na cięte końce muru i okładzin.
    for (const x of [14.98, 17.42])
      k.arena.block({
        material: 'hivis',
        position: vec(x, 1.48, zw),
        size: vec(0.16, 2.96, 0.6),
      });
    k.arena.block({
      material: 'hivis',
      position: vec(16.2, 2.89, zw),
      size: vec(2.6, 0.14, 0.6),
    });
    k.decals.splice(
      0,
      k.decals.length,
      ...k.decals.filter(
        (d) =>
          !(
            Math.abs(d.position.z - zw) < 0.6 &&
            d.position.x > 13.6 &&
            d.position.x < 18.8
          ),
      ),
    );
  }
  k.arena.roomMeta({ panoramaDropM: 180, mechanisms: mechanisms() });
  for (const [x, z] of [
    [-8, 22.5],
    [8, 22.5],
    [-6, 24],
    [6, 24],
    [5, -14],
    [5.5, -35.5],
    ...CLASS_SPAWNS.flat(),
  ]) {
    k.arena.floorSpawn(vec(x, 0, z));
  }
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    {
      id: 'calibration-booth-arc',
      kind: 'electric_field',
      position: { x: 7.35, y: 1, z: 4.7 },
      size: { x: 2.2, y: 2, z: 2.2 },
      cycle: { onS: 2.6, offS: 2.6 },
    },
    {
      id: 'surveillance-console-arc',
      kind: 'electric_field',
      position: { x: 5.4, y: 1, z: -38.35 },
      size: { x: 2.2, y: 2, z: 2.2 },
      cycle: { onS: 2.4, offS: 2.8 },
    },
    {
      id: 'infirmary-oxygen',
      kind: 'explosive_barrel',
      position: { x: 14.8, y: 0, z: -36.6 },
    },
  );
  // Personel Akademii (audyt map): wychowawca przy biurku, operator nagrań, goście w Auli; kryjówki automatyczne.
  k.civilians.push({ id: 'cmdClerk', position: vec(5.4, 0, 9.65), yaw: 1.57 });
  k.civilians.push({
    id: 'cmdOperator',
    position: vec(15.1, 0, -24.75),
    yaw: 3.14,
  });
  k.civilians.push({ id: 'cmdClerk', position: vec(-11.3, 0, 31.2), yaw: 0 });
  k.civilians.push({ id: 'cmdOfficer', position: vec(11.3, 0, 31.2), yaw: 0 });
  snapToWalls(k);
  fitBodies(k, { include: ['off_office_chair', 'res_security_console'] });
  k.finish({
    zones: [
      ['Aula', hall, 'open'],
      ['Galeria klas', gallery, 'interior'],
      ...classes.map((c) => [c.name, c.rect, 'dense']),
    ],
    points: [
      ['A', 0, 0, 30],
      ['B', 0, 0, 0],
      ['C', 0, 0, -34],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 27 },
  });
  k.arena.arenaMeta({
    batchCellM: 40,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  return k.arena;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(
      new URL('../../../src/data/rooms/run11.json', import.meta.url),
    ),
  );
