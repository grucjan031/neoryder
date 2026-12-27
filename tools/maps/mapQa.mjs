// QA „bezsensów” na mapach: auditMap + qaMap, pogrupowane per reguła.
// node tools/maps/mapQa.mjs <roomId|mNN...> [--all] [--json [plik.json]] [--rule <id>] [--no-audit]
import { createServer } from 'vite';
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    all: { type: 'boolean' },
    json: { type: 'boolean' },
    output: { type: 'string' },
    rule: { type: 'string' },
    'no-audit': { type: 'boolean' },
    severity: { type: 'string' },
  },
});
if (values.json && positionals.at(-1)?.endsWith('.json')) {
  if (values.output) throw new Error('Podano dwa pliki wyjściowe.');
  values.output = positionals.pop();
}
if (!values.all && !positionals.length)
  throw new Error(
    'Użycie: node tools/maps/mapQa.mjs <roomId...> | --all [--json plik]',
  );
const server = await createServer({
  configFile: false,
  optimizeDeps: { noDiscovery: true },
  logLevel: 'error',
  server: { middlewareMode: true, watch: null, ws: false },
});
try {
  const { qaMap } = await server.ssrLoadModule('/src/world/mapQa.ts');
  const { qaMaps, qaLevels, invalid } = await server.ssrLoadModule(
    '/tools/maps/mapQaCatalog.ts',
  );
  const { auditMap } = await server.ssrLoadModule('/src/world/mapAudit.ts');
  const { auditMaps } = await server.ssrLoadModule(
    '/tools/levels/mapAuditCatalog.ts',
  );
  const { catalogCosts } = await import('../review/modelAudit.mjs');
  const costs = values['no-audit'] ? {} : catalogCosts();
  const ids = values.all
    ? [...qaMaps.keys()].sort()
    : [
        ...new Set(
          positionals.map(
            (id) =>
              [...qaLevels.keys()].find(
                (level) => /^m\d\d$/.test(id) && level.startsWith(`${id}-`),
              ) ?? id,
          ),
        ),
      ];
  const results = [];
  for (const mapId of ids) {
    const map = qaMaps.get(mapId) ?? qaLevels.get(mapId);
    if (!map) {
      const why = invalid.get(mapId);
      console.warn(
        `Pomijam „${mapId}”: ${why ? 'nie przechodzi walidacji: ' + why : 'nieznana mapa'}.`,
      );
      continue;
    }
    let audit = [];
    if (!values['no-audit'] && auditMaps.has(mapId)) {
      try {
        audit = auditMap(auditMaps.get(mapId), {
          mapId,
          full: true,
          costs,
        }).map((f) => ({
          rule: f.rule,
          severity: f.severity,
          path: f.path,
          mapId,
          position: f.position,
          message: f.message,
          source: 'audit',
        }));
      } catch (error) {
        console.warn(`${mapId}: auditMap nie powiódł się: ${error.message}`);
      }
    }
    const qa = qaMap(map, { mapId }).map((f) => ({ ...f, source: 'qa' }));
    const findings = [...qa, ...audit].filter(
      (f) =>
        (!values.rule || f.rule === values.rule) &&
        (!values.severity || f.severity === values.severity),
    );
    results.push({
      mapId,
      errors: findings.filter((f) => f.severity === 'error').length,
      warnings: findings.filter((f) => f.severity === 'warn').length,
      findings,
    });
  }
  if (values.output)
    await writeFile(values.output, JSON.stringify(results, null, 1));
  if (values.json) {
    if (!values.output) console.log(JSON.stringify(results, null, 2));
  } else {
    const r2 = (n) => Number(n.toFixed(2));
    for (const r of results) {
      console.log(`\n=== ${r.mapId}: ${r.errors} error, ${r.warnings} warn`);
      const byRule = new Map();
      for (const f of r.findings) {
        const key = `${f.source === 'qa' ? 'qa' : 'audyt'} · ${f.rule}`;
        byRule.set(key, [...(byRule.get(key) ?? []), f]);
      }
      for (const [rule, list] of [...byRule].sort(([a], [b]) =>
        a.localeCompare(b),
      )) {
        console.log(`  ${rule} (${list.length})`);
        for (const f of list) {
          const p = f.position;
          console.log(
            `    ${f.severity} · ${f.path} · (${r2(p.x)}, ${r2(p.y)}, ${r2(p.z)}) · ${f.message}`,
          );
        }
      }
    }
  }
} finally {
  await server.close();
}
