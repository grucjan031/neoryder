import { readFile } from 'node:fs/promises';
import { SourceMap } from 'node:module';
import { basename, join } from 'node:path';

// Zdarzenia poszczególnych wątków i rodzic/dziecko nakładają się. Sumujemy
// długość unii przedziałów dla danej nazwy tylko w obrębie jednego wątku.
function coverage(intervals) {
  let end = -Infinity,
    total = 0;
  for (const [a, b] of intervals.sort((x, y) => x[0] - y[0])) {
    total += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return total / 1000;
}

export async function traceEvidence(dir, mission) {
  const { traceEvents } = JSON.parse(
    await readFile(join(dir, mission + '-trace.json'), 'utf8'),
  );
  const frame = JSON.parse(
    await readFile(join(dir, mission + '-start.json'), 'utf8'),
  );
  const { start, end, pid, tid } = frame;
  const spans = new Map(),
    threads = new Map(),
    profiles = new Map(),
    maps = new Map();
  for (const e of traceEvents) {
    const thread = e.pid + '/' + e.tid;
    if (e.ph === 'M' && e.name === 'thread_name')
      threads.set(thread, e.args.name);
    if (e.ph === 'X' && e.dur && e.ts < end && e.ts + e.dur > start) {
      const key = thread + ' ' + e.name;
      if (!spans.has(key)) spans.set(key, []);
      spans.get(key).push([Math.max(start, e.ts), Math.min(end, e.ts + e.dur)]);
    }
    if (e.pid !== pid) continue;
    const key = e.id ?? e.id2?.local;
    if (e.name === 'Profile' && e.tid === tid)
      profiles.set(key, {
        t: e.args.data.startTime,
        nodes: new Map(),
        samples: [],
      });
    const p = profiles.get(key);
    if (e.name !== 'ProfileChunk' || !p) continue;
    const d = e.args.data;
    for (const n of d.cpuProfile?.nodes ?? []) p.nodes.set(n.id, n);
    for (const [i, id] of (d.cpuProfile?.samples ?? []).entries()) {
      const t = p.t + d.timeDeltas[i];
      if (t > start && p.t < end)
        p.samples.push({
          id,
          ms: (Math.min(end, t) - Math.max(start, p.t)) / 1000,
        });
      p.t = t;
    }
  }
  async function location(f) {
    const file = basename(f.url ?? '');
    if (!maps.has(file)) {
      try {
        maps.set(
          file,
          new SourceMap(
            JSON.parse(
              await readFile(join('dist/assets', file + '.map'), 'utf8'),
            ),
          ),
        );
      } catch {
        maps.set(file, null);
      }
    }
    const e = maps.get(file)?.findEntry(f.lineNumber, f.columnNumber);
    return e?.originalSource
      ? (e.name || f.functionName || '?') +
          ' @ ' +
          e.originalSource +
          ':' +
          (e.originalLine + 1)
      : f.functionName || file || '(anonimowa)';
  }
  const stacks = new Map(),
    totals = new Map();
  for (const p of profiles.values()) {
    const labels = new Map();
    for (const { id, ms } of p.samples) {
      let n = p.nodes.get(id);
      const stack = [];
      while (n) {
        if (!labels.has(n.id)) labels.set(n.id, await location(n.callFrame));
        stack.push(labels.get(n.id));
        n = p.nodes.get(n.parent);
      }
      const name = stack[0] ?? '?',
        key = stack.slice(0, 8).join(' ← ');
      totals.set(name, (totals.get(name) ?? 0) + ms);
      stacks.set(key, (stacks.get(key) ?? 0) + ms);
    }
  }
  const sorted = (m) => [...m].sort((a, b) => b[1] - a[1]);
  return {
    ...frame,
    timeline: [...spans]
      .map(([key, v]) => {
        const split = key.indexOf(' '),
          thread = key.slice(0, split);
        return {
          main: thread === pid + '/' + tid,
          thread: threads.get(thread) ?? thread,
          name: key.slice(split + 1),
          ms: coverage(v),
          n: v.length,
        };
      })
      .sort((a, b) => b.ms - a.ms),
    self: sorted(totals),
    stacks: sorted(stacks),
  };
}
