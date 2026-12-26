// Sonda fizyczna map: node tools/maps/playerProbe.mjs <roomId...> [--advanced] [--out katalog] [--trace x,y,z]
// Id: pokój, `hideout` albo misja (`m07`). `--stand` sprawdza same podłogi (przekątne i osie płyt).
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    advanced: { type: 'boolean' },
    out: { type: 'string' },
    cell: { type: 'string', default: '1' },
    trace: { type: 'string' },
    stand: { type: 'boolean' },
  },
});
if (!positionals.length)
  throw new Error('Użycie: node tools/maps/playerProbe.mjs <roomId...>');
// Tekstury kanwy nie istnieją w Node; ostrzeżenia o zastępczych tylko zaśmiecają raport.
console.warn = () => {};
const server = await createServer({
  configLoader: 'runner',
  server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  appType: 'custom',
  logLevel: 'error',
});
/** Skupiska punktów (promień 2 m), żeby raport był czytelny. */
function clusters(points) {
  const out = [];
  for (const p of points) {
    const c = out.find(
      (o) => Math.hypot(o.x - p.x, o.z - p.z) < 2.5 && Math.abs(o.y - p.y) < 1,
    );
    if (c) c.n++;
    else out.push({ ...p, n: 1 });
  }
  return out.sort((a, b) => b.n - a.n);
}
const show = (name, points) => {
  const list = clusters(points);
  if (!list.length) return;
  console.log(
    `  ${name} (${points.length}): ` +
      list
        .slice(0, 14)
        .map((p) => `(${p.x}, ${p.y}, ${p.z})×${p.n}`)
        .join(' '),
  );
};
const [tx, ty, tz] = values.trace?.split(',').map(Number) ?? [];
const trace = values.trace ? { x: tx, y: ty, z: tz } : undefined;
try {
  const { probe, probeFloors } = await server.ssrLoadModule(
    '/tools/maps/playerProbe.ts',
  );
  for (const id of positionals) {
    const t = Date.now();
    if (values.stand) {
      const { tested, lost } = await probeFloors(id);
      console.log(
        `=== ${id}: miejsc na osiach płyt ${tested}, przelotów przez podłogę ${lost.length} (${((Date.now() - t) / 1000).toFixed(0)} s)`,
      );
      show(
        'WYPADA',
        lost.map((l) => l.at),
      );
      continue;
    }
    const r = await probe(id, {
      advanced: values.advanced,
      cellM: Number(values.cell),
      ...(trace ? { trace } : {}),
    });
    const top = Math.max(...r.cells.map((c) => c.y));
    console.log(
      `=== ${id}: komórki ${r.cells.length}, chodem ${r.walked.length}, najwyżej ${top} m (${((Date.now() - t) / 1000).toFixed(0)} s)`,
    );
    show(
      'UPADEK',
      r.falls.map((f) => f.from),
    );
    show('POZA OBRYSEM', r.outside);
    show('PUŁAPKA', r.traps);
    show('nieosiągalna podłoga', r.unreachable);
    show('gracz bez nawigacji wrogów', r.playerOnly);
    // Skupiska miejsc, w których gracz jest bezpieczny, bo wrogowie nie mają tam trasy.
    const left = new Set(r.playerOnly);
    for (const first of r.playerOnly) {
      if (!left.delete(first)) continue;
      const group = [first];
      for (const a of group)
        for (const b of left)
          if (
            Math.hypot(a.x - b.x, a.z - b.z) < 1.5 &&
            Math.abs(a.y - b.y) < 1
          ) {
            left.delete(b);
            group.push(b);
          }
      if (group.length < 5) continue;
      const range = (axis) =>
        `${axis} ${Math.min(...group.map((p) => p[axis]))}…${Math.max(...group.map((p) => p[axis]))}`;
      console.log(
        `  azyl bez wrogów (${group.length}): ${range('x')} ${range('y')} ${range('z')}`,
      );
    }
    if (r.route)
      console.log(
        '  droga: ' +
          r.route
            .slice(-14)
            .map((p) => `(${p.x}, ${p.y}, ${p.z})`)
            .join(' → '),
      );
    for (const s of r.spawnIssues) console.log('  SPAWN ' + s);
    if (values.out) {
      await mkdir(values.out, { recursive: true });
      await writeFile(join(values.out, `${id}.json`), JSON.stringify(r));
    }
  }
} finally {
  await server.close();
}
