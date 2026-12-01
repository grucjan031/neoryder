import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { modelFiles, modelId } from './modelAudit.mjs';
export const ledgerPath = 'docs/audits/review-ledger.json';
export const ledger = () =>
  existsSync(ledgerPath) ? JSON.parse(readFileSync(ledgerPath, 'utf8')) : {};
export const hash = (data) => createHash('sha256').update(data).digest('hex');
export function normalize(value) {
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, normalize(value[k])]),
    );
  return value;
}
export function maps() {
  const paths = [
    'src/data/scenes/arena.json',
    'src/data/hub/hideout.json',
    ...['rooms', 'levels'].flatMap((d) =>
      readdirSync('src/data/' + d)
        .filter((f) => f.endsWith('.json'))
        .map((f) => join('src/data', d, f)),
    ),
  ];
  return paths
    .map((file) => {
      const data = JSON.parse(readFileSync(file, 'utf8'));
      return {
        id: data.id ?? basename(file, '.json'),
        hash: hash(
          JSON.stringify(
            normalize(
              file.includes('levels') &&
                existsSync(join('src/data/missions', basename(file)))
                ? [
                    data,
                    JSON.parse(
                      readFileSync(
                        join('src/data/missions', basename(file)),
                        'utf8',
                      ),
                    ).objectives,
                  ]
                : data,
            ),
          ),
        ),
        file,
        type: 'map',
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id, 'en'));
}
export function changedMaps(previous = ledger()) {
  return maps()
    .filter((m) => m.hash !== previous[m.id]?.hash)
    .map((m) => m.id);
}
export function inventory() {
  return [
    ...maps(),
    ...modelFiles().map((file) => ({
      file,
      id: modelId(file),
      hash: hash(readFileSync(file)),
      type: 'model',
    })),
  ];
}
