import { createServer } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { catalogCosts } from '../review/modelAudit.mjs';
import { changedMaps } from '../review/inventory.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    all: { type: 'boolean' },
    gpu: { type: 'boolean' },
    json: { type: 'boolean' },
    report: { type: 'boolean' },
    rule: { type: 'string' },
    changed: { type: 'boolean' },
    output: { type: 'string' },
    compare: { type: 'string' },
  },
});
if (values.json && positionals.at(-1)?.endsWith('.json')) {
  if (values.output) throw new Error('Podano dwa pliki wyjściowe.');
  values.output = positionals.pop();
}
if (values.all && positionals.length)
  throw new Error('--all obejmuje wszystkie mapy. Pomiń identyfikatory.');
if (values.changed && (values.all || positionals.length))
  throw new Error('--changed sam wybiera mapy.');
if (
  values.report &&
  (positionals.length || values.json || values.rule || values.changed)
)
  throw new Error('--report wymaga pełnego audytu bez --json.');
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  logLevel: 'error',
  server: { middlewareMode: true, watch: null, ws: false },
});
try {
  const { auditMap } = await server.ssrLoadModule('/src/world/mapAudit.ts');
  const { auditMaps } = await server.ssrLoadModule(
    '/tools/levels/mapAuditCatalog.ts',
  );
  const costs = catalogCosts();
  const { rules, canonicalRule } = await server.ssrLoadModule(
    '/src/world/mapAuditRules.ts',
  );
  if (values.rule && !Object.hasOwn(rules, values.rule))
    throw new Error('Nieznana reguła ' + values.rule);
  const ids = values.changed
    ? changedMaps()
    : positionals.length
      ? [...new Set(positionals)]
      : [...auditMaps.keys()].sort();
  const results = ids.map((mapId) => {
    const map = auditMaps.get(mapId);
    if (!map)
      throw new Error(
        `Nieznana mapa „${mapId}”. Dostępne: ${[...auditMaps.keys()].sort().join(', ')}`,
      );
    const findings = auditMap(map, { mapId, full: true, costs }).filter(
      (f) => !values.rule || f.rule === canonicalRule(values.rule),
    );
    const errors = findings.filter((f) => f.severity === 'error').length;
    const warnings = findings.filter((f) => f.severity === 'warn').length;
    return {
      mapId,
      errors,
      warnings,
      info: findings.length - errors - warnings,
      findings,
    };
  });
  if (values.gpu)
    await (await import('../review/mapGpu.mjs')).measureGpu(results, auditMaps);
  const row = (f) => {
    const p = f.position;
    return `${f.severity} · ${f.rule} · \`${f.path}\` · (${[p.x, p.y, p.z].map((n) => Number(n.toFixed(2))).join(', ')}) · ${f.message}`;
  };
  if (values.output) await writeFile(values.output, JSON.stringify(results));
  if (values.json) {
    if (!values.output) console.log(JSON.stringify(results, null, 2));
  } else if (values.report) {
    const path = 'docs/audits/mapAudit-report.md';
    const marker = '<!-- mapAudit:generated -->';
    const preface = (await readFile(path, 'utf8')).split(marker)[0].trimEnd();
    const lines = [
      preface,
      '',
      marker,
      '',
      '## Wyniki według mapy',
      '',
      '| Mapa | error | warn |',
      '| --- | ---: | ---: |',
      ...results.map((r) => `| ${r.mapId} | ${r.errors} | ${r.warnings} |`),
    ];
    for (const r of results)
      lines.push(
        '',
        '### ' + r.mapId,
        '',
        ...(r.findings.length
          ? r.findings.map((f) => '- ' + row(f))
          : ['Brak zgłoszeń.']),
      );
    await writeFile(path, lines.join('\n') + '\n');
    console.log(`Zapisano ${results.length} map do ${path}.`);
  } else {
    const totals = Object.fromEntries(
      Object.keys(rules).map((rule) => [rule, { error: 0, warn: 0, info: 0 }]),
    );
    for (const r of results)
      for (const f of r.findings) totals[f.rule][f.severity]++;
    if (values.compare) {
      const prior = JSON.parse(await readFile(values.compare, 'utf8'));
      const selected = new Set(ids);
      const before = Object.fromEntries(
        Object.keys(rules).map((rule) => [
          rule,
          { error: 0, warn: 0, info: 0 },
        ]),
      );
      for (const r of prior.filter((r) => selected.has(r.mapId))) {
        for (const f of r.findings) {
          if (before[f.rule]) before[f.rule][f.severity]++;
        }
      }
      console.table(
        Object.fromEntries(
          Object.entries(totals)
            .filter(
              ([rule]) => !values.rule || rule === canonicalRule(values.rule),
            )
            .map(([rule, after]) => [
              rule,
              {
                'error przed': before[rule].error,
                'warn przed': before[rule].warn,
                'info przed': before[rule].info,
                'error po': after.error,
                'warn po': after.warn,
                'info po': after.info,
              },
            ]),
        ),
      );
    } else console.table(totals);
    for (const r of results) {
      console.log(
        `${r.mapId}: ${r.errors} error, ${r.warnings} warn, ${r.info} info`,
      );
      if (r.gpu) console.log('GPU ' + JSON.stringify(r.gpu));
      for (const f of r.findings)
        console.log(
          '  ' + row(f) + ' · ' + f.reproduce.url + ' · ' + f.reproduce.console,
        );
      console.log(
        '  ' +
          JSON.stringify(
            Object.fromEntries(
              [...new Set(r.findings.map((f) => f.rule))].map((k) => [
                k,
                r.findings.filter((f) => f.rule === k).length,
              ]),
            ),
          ),
      );
    }
  }
} finally {
  await server.close();
}
