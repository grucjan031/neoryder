import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import rules from './rules.json' with { type: 'json' };

const root = fileURLToPath(new URL('../../src/data/', import.meta.url));
function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'i18n' ? [] : files(file);
    return entry.name.endsWith('.json') ? [file] : [];
  });
}
function natural(value, key, file) {
  if (typeof value !== 'string' || !/\p{L}/u.test(value)) return false;
  if (/^(?:https?:|[#/])|\.(?:png|webp|glb|ogg|mp3|wav)$/i.test(value))
    return false;
  if (file.startsWith('ui/')) {
    if (file === 'ui/radioChannels.json') return false;
    if (file === 'ui/splash.json') return key === 'title';
    return !rules.uiMetadata.includes(key) && !/^\{\w+\}$/.test(value);
  }
  if (rules.excludedKeys.includes(key)) return false;
  if (/^(?:[\w.-]+\/)+[\w.-]+$/.test(value) || /^0x[\da-f]+$/i.test(value))
    return false;
  if (
    file.startsWith('tutorial/') &&
    key === 'text' &&
    /^[a-z][a-zA-Z]+$/.test(value)
  )
    return false;
  if (
    file.startsWith('enemies/') &&
    key === 'name' &&
    /^[a-z][a-zA-Z]+$/.test(value)
  )
    return false;
  // Mechanizmy pokoi wskazują klucze z ui/mechanisms.pl.json, nie gotowe teksty.
  if (
    file.startsWith('rooms/') &&
    ['prompt', 'text'].includes(key) &&
    /^[a-z][a-zA-Z\d]+$/.test(value)
  )
    return false;
  if (rules.textKeys.includes(key)) return true;
  return !/^[a-z][A-Za-z\d]*(?:[-_.:][A-Za-z\d]+)*$/.test(value);
}
export function coverage(lang = 'en', dataRoot = root) {
  const directories = {},
    missing = [],
    orphans = [];
  const base = path.join(dataRoot, 'i18n', lang);
  for (const filename of files(dataRoot)) {
    const file = path.relative(dataRoot, filename).split(path.sep).join('/');
    const dir = file.includes('/') ? file.split('/')[0] : '.';
    const stats = (directories[dir] ??= {
      total: 0,
      translated: 0,
      missingChars: 0,
    });
    const overlayFile = path.join(base, file);
    function walk(source, overlay, key, field) {
      if (
        overlay !== undefined &&
        overlay !== null &&
        (typeof source !== typeof overlay ||
          Array.isArray(source) !== Array.isArray(overlay))
      ) {
        orphans.push(file + ' ' + field + ' (niezgodny typ)');
        overlay = undefined;
      }
      if (Array.isArray(source)) {
        const items = Array.isArray(overlay) ? overlay : [];
        const keyed =
          source.length > 0 &&
          source.every((item) => typeof item?.id === 'string');
        const byId = new Map(items.map((item) => [item?.id, item]));
        source.forEach((value, i) =>
          walk(
            value,
            keyed ? byId.get(value.id) : items[i],
            key,
            field + '[' + (keyed ? value.id : i) + ']',
          ),
        );
        const ids = new Set();
        items.forEach((item, i) => {
          if (
            keyed
              ? !source.some((v) => v.id === item?.id) || ids.has(item?.id)
              : i >= source.length
          )
            orphans.push(file + ' ' + field + '[' + i + ']');
          ids.add(item?.id);
        });
      } else if (source && typeof source === 'object') {
        for (const [k, v] of Object.entries(source))
          walk(v, overlay?.[k], k, field + '.' + k);
        for (const k of Object.keys(overlay ?? {}))
          if (!Object.hasOwn(source, k))
            orphans.push(file + ' ' + field + '.' + k);
      } else if (natural(source, key, file)) {
        stats.total++;
        if (typeof overlay === 'string' && overlay.trim()) stats.translated++;
        else {
          stats.missingChars += source.length;
          missing.push({ file, field, text: source });
        }
      }
    }
    walk(
      JSON.parse(fs.readFileSync(filename, 'utf8')),
      fs.existsSync(overlayFile)
        ? JSON.parse(fs.readFileSync(overlayFile, 'utf8'))
        : undefined,
      '',
      '$',
    );
  }
  for (const filename of files(base)) {
    const relative = path.relative(base, filename);
    if (!fs.existsSync(path.join(dataRoot, relative))) orphans.push(relative);
  }
  return { directories, missing, orphans };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const i = process.argv.indexOf('--lang');
  const result = coverage(i === -1 ? 'en' : process.argv[i + 1]);
  if (process.argv.includes('--json'))
    console.log(JSON.stringify(result, null, 2));
  else {
    for (const entry of result.missing)
      console.log(entry.file, entry.field, entry.text);
    for (const orphan of result.orphans) console.log('Osierocone:', orphan);
    for (const [directory, s] of Object.entries(result.directories))
      console.log(
        directory,
        s.translated + '/' + s.total,
        (s.total ? (100 * s.translated) / s.total : 100).toFixed(1) + '%',
        s.missingChars + ' znaków do tłumaczenia',
      );
  }
}
