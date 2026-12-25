// Spawny misji a kadr gracza: node tools/levels/spawnSight.mjs m04 m15 [--probe katalog z playerProbe]
//   Propozycje miejsc: --suggest "x0,x1,z0,z1" (skąd patrzy gracz) [--from "x0,x1,z0,z1"] [--own "x,y,z;…"]
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'vite';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    probe: { type: 'string' },
    floor: { type: 'string' },
    suggest: { type: 'string' },
    from: { type: 'string' },
    own: { type: 'string' },
  },
});
/** Podłoga, po której gracz chodzi, co ok. `stepM` metrów. */
function walked(id, stepM, box) {
  if (!values.probe) return [];
  const [x0, x1, z0, z1] = (box ?? '-999,999,-999,999').split(',').map(Number);
  const { walked } = JSON.parse(readFileSync(join(values.probe, `${id}.json`)));
  const cells = new Map();
  for (const p of walked)
    if (p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1)
      cells.set([p.x, p.y, p.z].map((v) => Math.round(v / stepM)).join(), p);
  return [...cells.values()];
}
const own = (values.own ?? '')
  .split(';')
  .filter(Boolean)
  .map((p) => p.split(',').map(Number))
  .map(([x, y, z]) => ({ x, y, z }));
const percent = (v) => `${Math.round(v * 100)}%`;
const where = (p) => `(${p.x}; ${p.y}; ${p.z})`;
console.warn = () => {};
const server = await createServer({
  configLoader: 'runner',
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { spawnSight, suggest } = await server.ssrLoadModule(
    '/tools/levels/spawnSight.ts',
  );
  // Pełna nazwa z rozszerzeniem: obok leży `playerProbe.mjs`, które samo uruchamia sondę.
  const { openRoom } = await server.ssrLoadModule('/tools/maps/playerProbe.ts');
  for (const id of positionals) {
    console.log(`=== ${id}`);
    if (values.suggest) {
      const picks = await suggest(
        openRoom,
        id,
        walked(id, 3, values.suggest),
        own,
        walked(id, 1.5, values.from),
      );
      for (const p of picks)
        console.log(
          p.at
            ? `  ${where(p.at)}: ukryty w ${percent(p.own)}, bez punktu zostaje ${percent(p.left)}`
            : `  teraz bez punktu: ${percent(p.left)}`,
        );
      continue;
    }
    for (const r of await spawnSight(
      openRoom,
      id,
      walked(id, 3, values.floor),
    )) {
      console.log(
        `  ${r.id}: ukryty punkt w ${percent(r.covered)} z ${r.poses} ujęć`,
      );
      for (const { at, hidden } of r.points)
        console.log(`    ${where(at)} ${percent(hidden / r.poses)}`);
      if (r.bad.length) console.log(`    bez: ${r.bad.slice(0, 8).join(' ')}`);
    }
  }
} finally {
  await server.close();
}
