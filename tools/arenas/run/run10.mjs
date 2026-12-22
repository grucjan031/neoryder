import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { createCtx, furnish, reach, ZONES } from './_run10Zones.mjs';
import { dress, shots } from './_run10Dress.mjs';
export { shots } from './_run10Dress.mjs';

/** Spawny: [x, z, y]; ≥ 2 na strefę, zasłonięte od startu i bramy wejściowej. */
const SPAWNS = [
  [-21.25, 23.35],
  [21, 29.3],
  [-22.75, 22],
  [-28.15, 16.95],
  [-17.75, -1.15],
  [-24.6, 8.5],
  [-23.85, -7.3],
  [-4.75, -1.5],
  [21.05, 9.7],
  [22.6, 7.2],
  [17.3, -15.25],
  [9.9, -13.15],
  [-5.05, -4.05],
  [-3.9, 3.05],
  [-20, -30],
  [-18.25, -34.75, 4.2],
  [10.75, -30],
  [22.85, -35.5],
];

export default function generate() {
  const k = createRunRoom({
    id: 'run10',
    name: 'Opuszczona hala „Skład 7”',
    weather: 'abandonedHall',
    bounds: R(-30, 30, -42, 42),
    startX: 0,
    exitX: 14,
  });
  const c = createCtx(k);
  // Punkty kamer zrzutów i start gracza zostają wolne od rekwizytów (promień 3 m).
  c.avoid = [...shots.map((s) => [s.x, s.z]), [5, 39.5]];
  furnish(c);
  // Skrzynia przy słupie domykała za przewróconym regałem kieszeń bez wyjścia; odsuwamy ją dopiero
  // po rozstawieniu reszty, żeby nie przelosować całej hali.
  k.arena.mapGeometry((blocks, decor) => {
    const crate = blocks.find((b) => b.model === 'city_crates' && b.position.x === -17.9 && b.position.z === -11.7);
    if (!crate) throw new Error('Brak skrzyni przy słupie B2.');
    crate.position.z = -10.8;
    return { blocks, decor };
  });
  const stats = dress(c);
  const { seen } = reach(c);
  const cellOk = (x, z, y) =>
    y !== 0 || seen[Math.floor(z + 42) * 60 + Math.floor(x + 30)] === 1;
  for (const [x0, z0, y = 0] of SPAWNS) {
    // Najbliższe wolne miejsce (spirala co 0,5 m) w promieniu 5 m od zamierzonego punktu.
    let spot;
    for (let r = 0; r <= 5 && !spot; r += 0.5)
      for (let a = 0; a < Math.max(1, Math.round(r * 8)) && !spot; a++) {
        const t = (a / Math.max(1, Math.round(r * 8))) * Math.PI * 2;
        const x = +(x0 + r * Math.cos(t)).toFixed(2),
          z = +(z0 + r * Math.sin(t)).toFixed(2);
        if (c.p.free(x, z, y, 0.55) && cellOk(x, z, y)) spot = [x, z];
      }
    if (!spot) throw Error('Brak miejsca na spawn ' + [x0, z0, y]);
    k.arena.floorSpawn(vec(spot[0], y, spot[1]));
  }
  k.arena.roomMeta({
    playerSpawn: vec(5, 0, 39.5),
    doors: [
      ['entry', 0, 41.5],
      ['exit', 14, -41.5],
    ].map(([role, x, z]) => ({
      id: role,
      role,
      position: vec(x, 1.5, z),
      size: vec(4, 3, 1),
    })),
  });
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'forklift-fuel', kind: 'explosive_barrel', position: { x: 7.25, y: 0, z: 22.5 } },
    { id: 'container-fuel', kind: 'explosive_barrel', position: { x: -6.5, y: 0, z: -26.25 } },
    { id: 'office-rack-arc', kind: 'electric_field', position: { x: -26.75, y: 5.2, z: -37.6 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.8, offS: 2.4 } },
  );
  k.finish({
    points: [
      ['A', 0, 0, 3],
      ['B', -15, 0, -10],
      ['C', 21, 0, -33],
    ],
    zones: ZONES.map(([name, , rect, kind]) => [name, rect, kind]),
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
  k.stats = stats;
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(
    fileURLToPath(new URL('../../../src/data/rooms/run10.json', import.meta.url)),
  );
