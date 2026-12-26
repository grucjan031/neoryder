// Otwarte krawędzie podłóg misji: miejsca, z których gracz schodzi w pustkę obok trasy.
// node tools/levels/openEdges.mjs [m08 …] [--probe katalog z `playerProbe.mjs --out`]: tylko krawędzie, na które gracz wchodzi.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const STEP = 0.5;
/** Głębiej niż tyle metrów pod krawędzią nie ma na czym wylądować. */
const DROP = 6;

const spans = (b) => {
  const quarter = Math.abs(Math.sin(b.rotation?.y ?? 0)) > 0.99;
  const [w, d] = quarter ? [b.size.z, b.size.x] : [b.size.x, b.size.z];
  return {
    x0: b.position.x - w / 2,
    x1: b.position.x + w / 2,
    y0: b.position.y - b.size.y / 2,
    y1: b.position.y + b.size.y / 2,
    z0: b.position.z - d / 2,
    z1: b.position.z + d / 2,
  };
};

/** Odcinki `{ axis, at, from, to, top, out }`: krawędź na `axis = at`, wyjście w stronę `out`. */
export function openEdges(blocks) {
  const solid = blocks.map(spans);
  const at = (x, z, pad = 0) =>
    solid.filter(
      (s) =>
        x > s.x0 - pad && x < s.x1 + pad && z > s.z0 - pad && z < s.z1 + pad,
    );
  const blocked = (x, z, top, pad) =>
    at(x, z, pad).some((s) => s.y1 > top + 0.6 && s.y0 < top + 1.7);
  const lands = (x, z, top) =>
    at(x, z).some((s) => s.y1 <= top + 0.6 && s.y1 >= top - DROP);
  const found = [];
  blocks.forEach((block, i) => {
    if (block.rotation?.x || block.rotation?.z) return;
    const s = solid[i];
    if (Math.min(s.x1 - s.x0, s.z1 - s.z0) < 1) return;
    for (const [axis, line, out] of [
      ['x', s.x0, -1],
      ['x', s.x1, 1],
      ['z', s.z0, -1],
      ['z', s.z1, 1],
    ]) {
      const [a, b] = axis === 'x' ? [s.z0, s.z1] : [s.x0, s.x1];
      let run = null;
      for (let q = a + STEP / 2; q < b; q += STEP) {
        const p = (d) =>
          axis === 'x' ? [line + out * d, q] : [q, line + out * d];
        const open =
          !blocked(...p(-0.4), s.y1, 0.3) &&
          !blocked(...p(0.2), s.y1, 0.05) &&
          !blocked(...p(1), s.y1, 0) &&
          !lands(...p(0.4), s.y1) &&
          !lands(...p(1.5), s.y1);
        if (open && run) run.to = q + STEP / 2;
        else if (open)
          found.push(
            (run = {
              axis,
              at: line,
              out,
              top: s.y1,
              from: q - STEP / 2,
              to: q + STEP / 2,
            }),
          );
        else run = null;
      }
    }
  });
  // Sąsiednie płyty na tej samej linii tworzą jeden odcinek.
  const merged = [];
  for (const e of found.sort((p, q) => p.from - q.from)) {
    const last = merged.find(
      (m) =>
        m.axis === e.axis &&
        m.out === e.out &&
        Math.abs(m.at - e.at) < 0.05 &&
        Math.abs(m.top - e.top) < 0.05 &&
        e.from <= m.to + 0.05,
    );
    if (last) last.to = Math.max(last.to, e.to);
    else merged.push({ ...e });
  }
  return merged.filter((e) => e.to - e.from >= 1);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values, positionals: only } = parseArgs({
    allowPositionals: true,
    options: { probe: { type: 'string' } },
  });
  for (const file of readdirSync('src/data/levels').sort()) {
    if (only.length && !only.some((id) => file.startsWith(id))) continue;
    const { blocks } = JSON.parse(readFileSync(`src/data/levels/${file}`));
    const cellsFile =
      values.probe && join(values.probe, `${file.slice(0, 3)}.json`);
    if (cellsFile && !existsSync(cellsFile)) continue;
    const cells = cellsFile && JSON.parse(readFileSync(cellsFile)).cells;
    const reached = (e) =>
      !cells ||
      cells.some((c) => {
        const [across, along] = e.axis === 'x' ? [c.x, c.z] : [c.z, c.x];
        return (
          Math.abs(c.y - e.top) < 0.4 &&
          Math.abs(across - e.at) < 1.5 &&
          along > e.from - 0.7 &&
          along < e.to + 0.7
        );
      });
    const edges = openEdges(blocks).filter(reached);
    console.log(`=== ${file}: ${edges.length}`);
    for (const e of edges)
      console.log(
        `  ${e.axis} = ${e.at.toFixed(2)} (${e.out > 0 ? '+' : '-'}), ${e.from.toFixed(1)}…${e.to.toFixed(1)}, y ${e.top.toFixed(2)}`,
      );
  }
}
