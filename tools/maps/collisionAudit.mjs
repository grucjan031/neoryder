// Audyt kolizji map: node tools/maps/collisionAudit.mjs <roomId...> [--probe katalog] [--out katalog] [--top 25] [--min 2]
// --probe: wyniki `playerProbe.mjs --out` (bez tego sonda uruchamia się sama i trwa to dłużej).
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { createServer } from 'vite';
import { glbTriangles } from './glbTriangles.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    probe: { type: 'string' },
    out: { type: 'string' },
    top: { type: 'string', default: '25' },
    min: { type: 'string', default: '2' },
    points: { type: 'string', default: '400' },
  },
});
if (!positionals.length)
  throw new Error('Użycie: node tools/maps/collisionAudit.mjs <roomId...>');
console.warn = () => {};
const server = await createServer({
  configLoader: 'runner',
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  logLevel: 'error',
});
const cache = new Map();
const triangles = (model) => {
  if (!cache.has(model)) cache.set(model, glbTriangles(model));
  return cache.get(model);
};
const NAMES = {
  strzałZablokowany: 'STRZAŁ ZABLOKOWANY W POWIETRZU',
  przestrzał: 'PRZESTRZAŁ PRZEZ WIDOCZNY MODEL',
  ciałoPrzenika: 'GRACZ WCHODZI W MODEL',
  niewidzialnaŚciana: 'NIEWIDZIALNA ŚCIANA DLA CIAŁA',
};
const xyz = (p) => `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`;
try {
  const { auditCollisions } = await server.ssrLoadModule(
    '/tools/maps/collisionAudit.ts',
  );
  const { openRoom } = await server.ssrLoadModule('/tools/maps/openRoom.ts');
  const { probe } = await server.ssrLoadModule('/tools/maps/playerProbe.ts');
  for (const id of positionals) {
    const t = Date.now();
    const saved = values.probe && join(values.probe, `${id}.json`);
    const { walked } =
      saved && existsSync(saved)
        ? JSON.parse(readFileSync(saved, 'utf8'))
        : await probe(id);
    const found = auditCollisions(await openRoom(id), {
      walked,
      triangles,
      viewpoints: Number(values.points),
    });
    console.log(`=== ${id} (${((Date.now() - t) / 1000).toFixed(0)} s)`);
    for (const [kind, name] of Object.entries(NAMES)) {
      const list = found.filter(
        (f) => f.kind === kind && f.count >= Number(values.min),
      );
      console.log(
        `  ${name}: ${list.length} źródeł, ${list.reduce((n, f) => n + f.count, 0)} trafień`,
      );
      for (const f of list.slice(0, Number(values.top)))
        console.log(
          `    ${f.count}× ${f.source} · ${f.worstM.toFixed(2)} m · z ${xyz(f.from)} w ${xyz(f.at)}`,
        );
    }
    if (values.out) {
      await mkdir(values.out, { recursive: true });
      await writeFile(join(values.out, `${id}.json`), JSON.stringify(found));
    }
  }
} finally {
  await server.close();
}
