import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { createServer } from 'vite';
import R from '@dimforge/rapier3d-compat';
import { Box3, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

await R.init();
const vite = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  cacheDir: 'artifacts/bullet-audit/.vite',
  server: { middlewareMode: true },
  appType: 'custom',
});
const json = async (path) => JSON.parse(await readFile(path, 'utf8'));
const cache = new Map();
async function model(name) {
  if (!cache.has(name)) {
    const bytes = await readFile('public/assets/models/city/' + name + '.glb');
    const gltf = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    );
    cache.set(name, gltf.scene);
  }
  return cache.get(name);
}
const rows = [];
const leaks = [];
try {
  const { addBulletBlockers, dressingFloor } = await vite.ssrLoadModule(
    '/src/world/bulletBlockers.ts',
  );
  const { quatFromEuler } = await vite.ssrLoadModule(
    '/src/world/propPhysics.ts',
  );
  const { tuning } = await vite.ssrLoadModule('/src/core/tuning.ts');
  const { SignRenderer } = await vite.ssrLoadModule(
    '/src/render/city/signs.ts',
  );
  const { DepartureBoard } = await vite.ssrLoadModule(
    '/src/render/city/departureBoard.ts',
  );
  const { Searchlight } = await vite.ssrLoadModule(
    '/src/render/city/searchlight.ts',
  );
  const { FusionReactor } = await vite.ssrLoadModule(
    '/src/render/fusionReactor.ts',
  );
  const { pieceDefaults, signDefaults } = await vite.ssrLoadModule(
    '/src/world/dressingSchema.ts',
  );
  const renderers = {
    departureBoard: DepartureBoard,
    searchlight: Searchlight,
    fusionReactor: FusionReactor,
  };
  async function* surfaces(layout) {
    for (const d of layout.decor ?? []) {
      const mesh = await model(d.model);
      mesh.position.copy(d.position);
      mesh.rotation.y = d.yaw ?? 0;
      mesh.scale.setScalar(d.scale ?? 1);
      mesh.updateMatrixWorld(true);
      yield { d, mesh };
    }
    for (const d of [...(layout.signs ?? []), ...(layout.setPieces ?? [])]) {
      const Renderer = renderers[d.kind];
      if (!(d.blocksBullets ?? signDefaults[d.kind] ?? pieceDefaults[d.kind]))
        continue;
      const view = Renderer ? new Renderer(d) : new SignRenderer([d]);
      try {
        view.root.updateMatrixWorld(true);
        const parts = [];
        view.root.traverse((m) => {
          if (
            m.isMesh &&
            (d.kind === 'departureBoard' || !m.material.transparent)
          )
            parts.push(m);
        });
        for (const mesh of parts) yield { d, mesh };
      } finally {
        view.dispose();
      }
    }
  }
  const paths = ['src/data/hub/hideout.json'];
  for (const dir of ['src/data/rooms', 'src/data/levels'])
    for (const file of (await readdir(dir)).filter((f) => f.endsWith('.json')))
      paths.push(dir + '/' + file);
  for (const path of paths) {
    const layout = await json(path);
    if (!Array.isArray(layout.blocks)) continue;
    const world = new R.World({ x: 0, y: 0, z: 0 });
    try {
      for (const b of layout.blocks) {
        const { size: s, position: p } = b;
        if (!s || !p || b.collision === false) continue;
        world.createCollider(
          R.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2)
            .setTranslation(p.x, p.y, p.z)
            .setRotation(quatFromEuler(b.rotation)),
        );
      }
      world.step();
      const floorAt = dressingFloor(layout.blocks, layout.playerSpawn?.y ?? 0);
      const probes = [];
      let before = 0,
        after = 0;
      for await (const { d, mesh } of surfaces(layout)) {
        const box = new Box3().setFromObject(mesh);
        for (const y of [0.5, 1.2, 1.7].map((h) => h + floorAt(d.position))) {
          if (y < box.min.y || y > box.max.y) continue;
          for (const axis of ['x', 'z']) {
            const across = axis === 'x' ? 'z' : 'x';
            const dir = new Vector3();
            dir[axis] = 1;
            const width = box.max[across] - box.min[across];
            const divisions = Math.max(1, Math.ceil(width));
            for (let i = 0; i < divisions; i++) {
              const origin = new Vector3();
              origin.y = y;
              origin[axis] = box.min[axis] - 1;
              origin[across] =
                box.min[across] + (width * (i + 0.5)) / divisions;
              const hit = new Raycaster(origin, dir, 0, 30).intersectObject(
                mesh,
                true,
              )[0];
              if (!hit) continue;
              const ray = new R.Ray(origin, dir);
              if (world.castRay(ray, hit.distance + 0.001, true)) continue;
              before++;
              probes.push({
                ray,
                distance: hit.distance + 0.001,
                model: d.model ?? d.kind,
                point: hit.point,
              });
            }
          }
        }
      }
      const baseline = world.colliders.len();
      addBulletBlockers(
        world,
        layout.decor,
        tuning.physics.bulletBlockerMinThicknessM,
        layout.setPieces,
        layout.blocks,
        layout.signs,
      );
      world.step();
      for (const p of probes)
        if (!world.castRay(p.ray, p.distance, true)) {
          after++;
          leaks.push(
            [
              basename(path),
              p.model,
              p.point
                .toArray()
                .map((n) => n.toFixed(2))
                .join(', '),
            ].join(' · '),
          );
        }
      rows.push(
        '| ' +
          [
            basename(path, '.json'),
            before,
            after,
            world.colliders.len() - baseline,
          ].join(' | ') +
          ' |',
      );
    } finally {
      world.free();
    }
  }
  await mkdir('artifacts/bullet-audit', { recursive: true });
  await writeFile(
    'artifacts/bullet-audit/raport.md',
    [
      '# Audyt materiałów oprawy',
      '',
      'Promienie w osiach X i Z, co najwyżej metr między próbkami, do 30 m. Wysokości względem najwyższej podpierającej powierzchni układu pod instancją. Przed i po oznaczają liczbę promieni z trafieniem siatki GLB przed przeszkodą Rapier.',
      '',
      '| Mapa | Przed | Po | Nowe collidery |',
      '|---|---:|---:|---:|',
      ...rows,
      '',
      ...leaks,
      '',
      'Światła, hologramy, poświaty, naklejki, mgła i powierzchnia wody są przepuszczalne.',
    ].join('\n') + '\n',
  );
  console.log(
    rows.length + ' map, ' + leaks.length + ' przestrzałów po zmianie.',
  );
  if (leaks.length) process.exitCode = 1;
} finally {
  await vite.close();
}
