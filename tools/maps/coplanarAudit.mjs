// Migotanie: node tools/maps/coplanarAudit.mjs <roomId...> [--probe katalog] [--top 25] [--min 2] [--same]
// Szuka widocznych z oczu gracza miejsc, w których dwie powierzchnie różnych materiałów leżą w jednej płaszczyźnie.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { glbParts } from './glbTriangles.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    probe: { type: 'string' },
    top: { type: 'string', default: '25' },
    min: { type: 'string', default: '2' },
    points: { type: 'string', default: '400' },
    directions: { type: 'string', default: '500' },
    same: { type: 'boolean' },
  },
});
if (!positionals.length)
  throw new Error('Użycie: node tools/maps/coplanarAudit.mjs <roomId...>');
console.warn = () => {};
const server = await createServer({
  configLoader: 'runner',
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  logLevel: 'error',
});
const cache = new Map();
const parts = (model) => {
  if (!cache.has(model)) cache.set(model, glbParts(model));
  return cache.get(model);
};
const xyz = (p) => `(${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
try {
  const { auditCoplanar } = await server.ssrLoadModule(
    '/tools/maps/coplanarAudit.ts',
  );
  const { openRoom } = await server.ssrLoadModule('/tools/maps/openRoom.ts');
  const { probe } = await server.ssrLoadModule('/tools/maps/playerProbe.ts');
  for (const id of positionals) {
    const saved = values.probe && join(values.probe, `${id}.json`);
    const { walked } =
      saved && existsSync(saved)
        ? JSON.parse(readFileSync(saved, 'utf8'))
        : await probe(id);
    const { room, scene } = await openRoom(id);
    scene.dispose();
    const found = auditCoplanar(room, {
      walked,
      parts,
      viewpoints: Number(values.points),
      directions: Number(values.directions),
      sameMaterial: values.same,
    }).filter((f) => f.count >= Number(values.min));
    console.log(
      `=== ${id}: ${found.length} par, ${found.reduce((n, f) => n + f.count, 0)} promieni`,
    );
    for (const f of found.slice(0, Number(values.top)))
      console.log(
        `    ${f.count}× ${f.a} | ${f.b} · ${xyz(f.at)} · normalna ${xyz(f.normal)} · z ${xyz(f.from)}`,
      );
  }
} finally {
  await server.close();
}
