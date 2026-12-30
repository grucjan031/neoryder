import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { fixtureFloatingLights } from './_lampFixtures.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run27Sect.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';

const BOUNDS = JSON.parse(readFileSync(new URL('../../../src/data/render/mapModelBounds.json', import.meta.url), 'utf8'));
/** Czy mebel do 0,7 m od ściany zasłania ponad 18% naklejki. */
function covered(q, decor) {
  const nx = Math.round(Math.sin(q.yaw)), nz = Math.round(Math.cos(q.yaw));
  const along = nz ? 'x' : 'z', out = nz ? 'z' : 'x', n = nz || nx;
  return decor.some((d) => {
    const b = BOUNDS[d.model];
    if (!b) return false;
    const s = d.scale ?? 1, turned = Math.abs(Math.sin(d.yaw ?? 0)) > 0.7;
    const half = { x: ((turned ? b.max[2] - b.min[2] : b.max[0] - b.min[0]) / 2) * s, z: ((turned ? b.max[0] - b.min[0] : b.max[2] - b.min[2]) / 2) * s };
    const gap = (d.position[out] - q.position[out]) * n;
    if (gap < -0.1 || gap - half[out] > 0.7) return false;
    const w = Math.min(d.position[along] + half[along], q.position[along] + q.size.w / 2) - Math.max(d.position[along] - half[along], q.position[along] - q.size.w / 2);
    const h = Math.min(d.position.y + b.max[1] * s, q.position.y + q.size.h / 2) - Math.max(d.position.y + b.min[1] * s, q.position.y - q.size.h / 2);
    return w > 0 && h > 0 && w * h > 0.18 * q.size.w * q.size.h;
  });
}

export default function generate() {
  const k = createRunRoom({
    id: 'run27',
    name: 'Siedziba Kręgu Echa',
    weather: 'sectHideout',
    theme: 'sectHideout',
    bounds: R(-20, 20, -20, 20),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 2.2,
  });
  build(k);
  for (const [x, z] of [
    [-14, -13], [-17, -3], [-13, 3], [-15, 15], [-6.5, -11.5], [7.5, -4], [15, -17], [17, -6], [14, 5], [15, 15], [-9.5, 8], [9.5, 8],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia: iskrzące kable podsłuchu, rozpuszczalnik w rupieciarni.
  k.hazards.push(
    { id: 'surv-cable-arc', kind: 'electric_field', position: { x: -15.6, y: 1, z: -6 }, size: { x: 2, y: 2, z: 2 }, cycle: { onS: 2.4, offS: 2.8 } },
    { id: 'store-thinner', kind: 'explosive_barrel', position: { x: 18.6, y: 0, z: 18.8 } },
  );
  // Płaty odpadłej tapety losują się po ustawieniu mebli: te za regałem, ramą albo neonem znikają.
  const furniture = k.arena.toRoom().decor;
  k.decals.splice(0, k.decals.length, ...k.decals.filter((q) => !/^run27_peel/.test(q.texture) || !covered(q, furniture)));
  snapToWalls(k);
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, -3],
      ['B', -15, 0, -5],
      ['C', 15, 0, 5],
    ],
    maxAlive: 8,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 50 },
  });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationMaxRiseM: 0.55,
    navigationHeadroomM: 2.2,
  });
  fixtureFloatingLights(k.arena, { model: 'blk_pendant' });
  // Oprawy dodane pod gołymi światłami wisiały 0,6 m pod stropem bez kabla.
  k.arena.mapGeometry((blocks, decor) => {
    for (const d of decor) if (d.model === 'blk_pendant' && [3.009, 6.909].includes(+d.position.y.toFixed(3))) d.position.y += 0.591;
    return { blocks, decor };
  });
  bodyBlocks(k.arena, {
    pst_rubble_heap: false,
    // Blat wchodzi do środka kasy znacznie głębiej niż szyba i cokół.
    met_ticket_booth: [
      [-1.4, 1.4, 0, 2.5, 0.88, 1],
      [-1.37, 1.37, 0.9, 0.99, 0.55, 1.03],
      ...[-1.3, 1.3].map(x => [x - 0.08, x + 0.08, 0, 2.5, -0.96, 0.96]),
      [-1.3, -0.5, 0, 2.5, -1, -0.88],
      [-1.4, 1.4, 2.49, 2.62, -1.05, 1.05],
    ],
  });
  fitBodies(k.arena, undefined, (model) => ['pst_debris_pile', 'blk_bunk', 'lux_scaffold'].includes(model));
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run27.json', import.meta.url)));
