import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRunRoom, R, vec } from './_runKit.mjs';
import { build, EXIT_X, START_X, ROOMS } from './_run25Lab.mjs';
import { bodyBlocks } from './_bodyBlocks.mjs';
import { fitBodies } from './_bodyFit.mjs';
import { snapToWalls } from './_snapWalls.mjs';

export default function generate() {
  const k = createRunRoom({
    id: 'run25',
    name: 'Centrum badań biologicznych',
    weather: 'bioLab',
    theme: 'bioLab',
    bounds: R(-28, 28, -20, 20),
    startX: START_X,
    exitX: EXIT_X,
    doorWidth: 3,
    openingPad: 0,
  });
  build(k);
  for (const [x, z] of [
    [-4.4, 8.35], [3.4, 0.6], [-22, 12], [-10, 11], [12, 13], [22, 13], [-21, 2], [-12, 0],
    [13.6, -0.4], [22, -3], [-18, -15], [-10, -10], [4, -12], [16, -15], [24, -12], [-2, -14],
  ])
    k.arena.floorSpawn(vec(x, 0, z));
  // Zagrożenia (audyt map): cele Pchnięcia, beczki do detonacji grup, łuki z uszkodzonych instalacji.
  k.hazards.push(
    { id: 'cryo-rack-arc', kind: 'electric_field', position: { x: -25.73, y: 1, z: -1.4 }, size: { x: 2.2, y: 2, z: 2.2 }, cycle: { onS: 2.6, offS: 2.4 } },
    { id: 'ruptured-culture', kind: 'explosive_barrel', position: { x: 19.25, y: 0, z: 5.76 } },
    { id: 'generator-fuel', kind: 'explosive_barrel', position: { x: -18.4, y: 0, z: 4.95 } },
  );
  snapToWalls(k);
  k.finish({
    zones: Object.values(ROOMS).map(({ r, name }) => [name, R(...r), 'interior']),
    points: [
      ['A', 0, 0, 11.4],
      ['B', -16, 0, -12],
      ['C', 13, 0, -14.6],
    ],
    maxAlive: 8,
    minSpawnDistance: 8,
    spawnRing: { minM: 8, maxM: 55 },
  });
  k.arena.arenaMeta({
    batchCellM: 12,
    navigationCellM: 0.5,
    navigationClearanceM: 0.4,
    navigationHeadroomM: 2.2,
  });
  // Pod planszą, monitorem i za wysokim meblem stoi zwykły moduł laboratoryjny: gablota z okazem,
  // rury albo wyłom zasłaniały planszę lub przenikały mebel.
  k.arena.mapGeometry((blocks, decor) => {
    const flat = [
      ...blocks.filter((b) => b.material === 'bio_frame' && b.size.y > 0.5 && b.size.y < 2 && Math.max(b.size.x, b.size.z) > 0.9),
      ...k.decals.filter((q) => q.surface === 'wall'),
    ];
    const tall = decor.filter((d) => /^(lab_(locker_bank|hazmat_suit_rack|chem_fume_hood|cryo_server_rack|classified_cabinet)|bw_sample_fridge|trm_parcel_shelf)/.test(d.model));
    for (const d of decor) {
      if (!/^run25_wall_(specimen|pipes|broken)$/.test(d.model)) continue;
      const side = Math.sin(d.yaw) ** 2 > 0.5;
      const near = (o, along, out) =>
        Math.abs(o.position.x - d.position.x) < (side ? out : along) && Math.abs(o.position.z - d.position.z) < (side ? along : out);
      if (flat.some((o) => near(o, 1.9, 0.4)) || tall.some((o) => near(o, 1.6, 0.9))) d.model = 'run25_wall_lab';
    }
    // Dopiero po wyborze ostatecznego panelu powstaje bryła jego wystającej części.
    for (const { model, position: p, yaw } of decor) {
      if (!/^run25_wall_(pipes|broken)$/.test(model)) continue;
      const side = Math.abs(Math.sin(yaw)) > 0.5;
      blocks.push({
        material: 'metal', visible: false, walkable: false, bullets: false,
        position: vec(p.x + Math.sin(yaw) * 0.17, 1.9, p.z + Math.cos(yaw) * 0.17),
        size: vec(side ? 0.34 : 2.8, 3.7, side ? 2.8 : 0.34),
      });
    }
    return { blocks, decor };
  });
  bodyBlocks(k.arena, {
    run25_heart: [[-2.8, -2.2, 0, 0.6, -0.6, 0.8], [2.2, 2.7, 0, 0.6, -0.6, 0.6], [-2.1, 2.1, 0, 0.9, -1.6, 1.5]],
  });
  // Odłamki wokół dna tworzyły kieszeń bez wyjścia po wskoczeniu do rozbitego zbiornika.
  fitBodies(k.arena,
    (d) => d.model === 'brc_tank_broken' && d.position.x > 0,
    (model) => ['brc_robot_broken', 'lab_cocoon_breached'].includes(model),
  );
  return k.arena;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generate().write(fileURLToPath(new URL('../../../src/data/rooms/run25.json', import.meta.url)));
