import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom } from './_runKit.mjs';
import { R, vec, hall, tunnel, shell } from './_run13Kit.mjs';
import { furnish } from './_run13Rooms.mjs';
import { dress } from './_run13Dress.mjs';
export { shots } from './_run13Dress.mjs';

/** Pokaz nocny w holu, awaryjny zrzut zimnej wody w tunelu i zapas ze sklepiku. */
function mechanisms() {
  const at = (look, x, y, z, yaw, size) => ({
    kind: 'switch',
    look,
    position: vec(x, y, z),
    yaw,
    ...(size && { size }),
  });
  return [
    {
      id: 'night-show',
      prompt: 'nightShow',
      promptOn: 'nightShowOff',
      mode: 'toggle',
      triggers: [at('button', -6.85, 1.72, 29.635, 0)],
      effects: [
        {
          kind: 'lights',
          area: { x0: -16, x1: 16, z0: 12, z1: 36 },
          y0: -0.5,
          y1: 9,
          stun: true,
        },
      ],
    },
    {
      id: 'cold-flush',
      prompt: 'coldFlush',
      mode: 'repeat',
      cooldownS: 20,
      triggers: [
        at('valve', -1.35, 1.72, 2.61, 0),
        at('valve', -1.6, 1.72, -24.61, Math.PI),
      ],
      effects: [
        {
          kind: 'zone',
          element: 'frost',
          position: vec(0, 1.3, -11),
          size: vec(7.4, 2.6, 13),
          durationS: 6,
        },
      ],
    },
    {
      id: 'gift-shop',
      prompt: 'search',
      mode: 'once',
      triggers: [at('none', 8.9, 1.3, 34.7, Math.PI, vec(2, 1.6, 0.4))],
      effects: [
        { kind: 'supply', heal: true, energy: true },
        { kind: 'message', text: 'supply' },
      ],
    },
  ];
}

export default function generate() {
  const k = createRunRoom({
    id: 'run13',
    name: 'Oceanarium Nereida — po godzinach',
    weather: 'oceanarium',
    theme: 'nereida',
    bounds: R(-16, 16, -40, 36),
    startX: 0,
    exitX: 0,
  });
  shell(k);
  furnish(k);
  dress(k);
  k.arena.roomMeta({ mechanisms: mechanisms() });
  for (const [x, z] of [
    [-8, 15.5],
    [8, 15.5],
    [-11.5, 27.5],
    [11.5, 27.5],
    [-1.5, 0.5],
    [2, -12.5],
    [-1.5, -12.5],
    [1.5, -20.5],
    [-1.5, -32.5],
    [1.5, -36.5],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  k.finish({
    zones: [
      ['Hol pelagiczny', hall, 'open'],
      ['Tunel migracji', tunnel, 'interior'],
    ],
    points: [
      ['A', 0, 0, 24],
      ['B', 0, 0, -6],
      ['C', 0, 0, -34],
    ],
    maxAlive: 8,
    minSpawnDistance: 10,
    spawnRing: { minM: 10, maxM: 28 },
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
      new URL('../../../src/data/rooms/run13.json', import.meta.url),
    ),
  );
