import {
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  unlinkSync,
  openSync,
  closeSync,
} from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';
import { inventory, ledger, ledgerPath, maps, hash } from './inventory.mjs';
import { inspectModel, catalogCosts } from './modelAudit.mjs';

export const reviewScore = 82;
export function reviewPoints(findings, all = false) {
  const ranked = findings
    .filter((f) => f.severity !== 'info')
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.path.localeCompare(b.path, 'en') ||
        a.rule.localeCompare(b.rule, 'en'),
    );
  const elements = new Map();
  for (const f of ranked) {
    const row = elements.get(f.path);
    if (!row) elements.set(f.path, { ...f, rules: [f.rule] });
    else {
      if (!row.rules.includes(f.rule)) row.rules.push(f.rule);
      row.count += f.count;
      if (f.severity === 'error') row.severity = 'error';
    }
  }
  const points = [...elements.values()].filter(
    (f) => all || f.score >= reviewScore,
  );
  return (all ? points : points.slice(0, 20)).map((f, j) => ({
    point: 'p' + (j + 1),
    player: f.reproduce.view === 'blind' ? undefined : f.player,
    position: f.reproduce.target ?? f.position,
    rule: f.rule,
    rules: f.rules,
    path: f.path,
    description: f.message,
    score: f.score,
    count: f.count,
    severity: f.severity,
    reproduce: {
      ...f.reproduce,
      console: f.reproduce.console ? [f.reproduce.console] : [],
    },
  }));
}
export function counts(findings) {
  const result = {};
  for (const f of findings)
    if (f.severity === 'error') result[f.rule] = (result[f.rule] ?? 0) + 1;
  return result;
}
export function regressions(actual, limit, aliases = {}) {
  const migrate = (counts) => {
    const result = {};
    for (const [id, n] of Object.entries(counts ?? {})) {
      const rule = aliases[id] ?? id;
      result[rule] = Math.max(result[rule] ?? 0, n);
    }
    return result;
  };
  limit = migrate(limit);
  return Object.entries(migrate(actual))
    .filter(([rule, n]) => n > (limit?.[rule] ?? 0))
    .map(([rule, n]) => rule + ' ' + n + ' > ' + (limit?.[rule] ?? 0));
}
export function reviewed(item, entry, by, notes, reports) {
  if (!entry || entry.hash !== item.hash || entry.status === 'unreviewed')
    throw new Error('Najpierw zaktualizuj i zalicz audyt tej wersji.');
  if (
    !by?.trim() ||
    !notes?.trim() ||
    !Number.isSafeInteger(reports) ||
    reports < 0
  )
    throw new Error('Wymagane --by, --notes i poprawna liczba zgłoszeń.');
  return {
    ...entry,
    status: 'shots-reviewed',
    by,
    at: new Date().toISOString(),
    notes,
    reports,
  };
}
async function withAudit(fn) {
  const server = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true },
    logLevel: 'error',
    server: { middlewareMode: true, watch: null, ws: false },
  });
  try {
    const { auditMaps } = await server.ssrLoadModule(
      '/tools/levels/mapAuditCatalog.ts',
    );
    const { auditMap } = await server.ssrLoadModule('/src/world/mapAudit.ts');
    const costs = catalogCosts();
    return await fn((id) =>
      auditMap(auditMaps.get(id), { full: true, mapId: id, costs }),
    );
  } finally {
    await server.close();
  }
}
function save(rows) {
  const temp = ledgerPath + '.' + process.pid + '.tmp';
  writeFileSync(temp, JSON.stringify(rows, null, 2) + '\n');
  renameSync(temp, ledgerPath);
}
async function main() {
  const [cmd, ...args] = process.argv.slice(2);
  const check = args.includes('--check');
  const mutates = cmd === 'mark' || (cmd === 'update' && !check);
  const lock = mutates ? openSync(ledgerPath + '.lock', 'wx') : undefined;
  try {
    const rows = ledger(),
      baseline = JSON.parse(
        readFileSync('tests/unit/mapAudit.baseline.json', 'utf8'),
      );
    const entries = check || cmd === 'pending' ? maps() : inventory();
    if (cmd === 'status') {
      console.table(
        entries.map((i) => ({
          id: i.id,
          status:
            rows[i.id]?.hash === i.hash ? rows[i.id].status : 'unreviewed',
          findings: rows[i.id]?.findings ?? '-',
        })),
      );
      return;
    }
    if (cmd === 'mark') {
      const item = entries.find((i) => i.id === args[0]);
      if (!item) throw new Error('Nieznane id ' + args[0]);
      const arg = (k) =>
        args.includes(k) ? args[args.indexOf(k) + 1] : undefined;
      rows[item.id] = reviewed(
        item,
        rows[item.id],
        arg('--by'),
        arg('--notes'),
        Number(arg('--reports') ?? 0),
      );
      save(rows);
      return;
    }
    if (cmd === 'update') {
      const next = {},
        issues = [],
        changed = entries.filter((i) => rows[i.id]?.hash !== i.hash);
      const modelVersion = hash(readFileSync('tools/review/modelAudit.mjs'));
      const mapVersion = hash(
        modelVersion +
          [
            'mapAudit',
            'mapAuditLayout',
            'mapAuditGeometry',
            'mapAuditPerformance',
            'mapAuditRules',
            'arenaSurfaceNavigation',
          ]
            .map((f) => hash(readFileSync('src/world/' + f + '.ts')))
            .join('') +
          hash(readFileSync('src/core/tuning.ts')) +
          hash(readFileSync('src/core/loop.ts')) +
          readdirSync('src/data/enemies')
            .filter((f) => f.endsWith('.json'))
            .sort()
            .map((f) => f + hash(readFileSync('src/data/enemies/' + f)))
            .join('') +
          hash(readFileSync('tools/levels/mapAuditCatalog.ts')) +
          ['modes/assault', 'modes/heist', 'powers/grab']
            .map((f) => hash(readFileSync('src/data/' + f + '.json')))
            .join(''),
      );
      await withAudit((audit) => {
        for (const item of entries) {
          const prev = rows[item.id],
            version = item.type === 'map' ? mapVersion : modelVersion,
            same = prev?.hash === item.hash && prev.version === version;
          if (same && item.type === 'model') {
            next[item.id] = prev;
            continue;
          }
          if (same && check) {
            const bad = regressions(
              prev.errors ?? {},
              baseline[item.id],
              baseline.$aliases,
            );
            if (!Object.hasOwn(baseline, item.id))
              bad.push('brak mapy w bazie');
            if (bad.length) issues.push(item.id + ' ' + bad.join(', '));
            continue;
          }
          let findings, errors;
          if (item.type === 'model') {
            findings = inspectModel(
              readFileSync(item.file),
              basename(item.file, '.glb'),
            ).findings;
            errors = counts(findings);
          } else if (!same || prev.status === 'unreviewed') {
            findings = audit(item.id);
            errors = counts(findings);
          } else {
            findings = { length: prev.findings };
            errors = prev.errors ?? {};
          }
          const bad = regressions(errors, baseline[item.id], baseline.$aliases);
          if (item.type === 'map' && !Object.hasOwn(baseline, item.id))
            bad.push('brak mapy w bazie');
          if (bad.length) issues.push(item.id + ' ' + bad.join(', '));
          next[item.id] = {
            ...(prev?.hash === item.hash ? prev : {}),
            hash: item.hash,
            version,
            type: item.type,
            status: bad.length
              ? 'unreviewed'
              : prev?.hash === item.hash && prev.status === 'shots-reviewed'
                ? 'shots-reviewed'
                : 'audit-ok',
            findings: findings.length,
            errors,
          };
        }
      });
      if (!check) save(next);
      console.log(
        'Zmienione: ' +
          changed.length +
          ' / ' +
          entries.length +
          '. Regresje: ' +
          issues.length,
      );
      for (const issue of issues) console.error(issue);
      if (issues.length) process.exitCode = 1;
      return;
    }
    if (cmd === 'pending') {
      const output = [];
      await withAudit((audit) => {
        for (const item of entries) {
          const prev = rows[item.id],
            current = prev?.hash === item.hash;
          if (current && prev.status === 'shots-reviewed') continue;
          const points = reviewPoints(audit(item.id), args.includes('--all'));
          if (points.length || args.includes('--include-clean'))
            output.push({
              map: item.id,
              type: 'map',
              status: current ? prev.status : 'unreviewed',
              points,
            });
        }
      });
      if (args.includes('--json')) console.log(JSON.stringify(output));
      else
        for (const row of output)
          console.log(row.map + ' ' + row.status + ' ' + row.points.length);
      return;
    }
    throw new Error(
      'Polecenia: status, update [--check], mark, pending [--json]',
    );
  } finally {
    if (lock !== undefined) {
      closeSync(lock);
      unlinkSync(ledgerPath + '.lock');
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main();
