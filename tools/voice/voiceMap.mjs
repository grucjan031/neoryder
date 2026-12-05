// Mapa kwestii do nagrania głosem (ElevenLabs).
// Użycie:
//   node tools/voice/voiceMap.mjs                 — odśwież docs/dialogi-glos.md i kolejkę
//   node tools/voice/voiceMap.mjs --add key=dur…  — dopisz nagrania (plik public/assets/voice/<key>.mp3, dur w s)
// Kolejka do generowania: artifacts/voice_eleven/queue.tsv (kryjówka najpierw, potem misje).
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
  mkdirSync,
} from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (p) => JSON.parse(readFileSync(new URL(p, root), 'utf8'));
const voicePath = new URL('src/data/audio/voice.json', root);
const voice = read('src/data/audio/voice.json');
const casting = read('tools/voice/casting.json');

import { voiceText, voiceKeyFor } from './voiceKey.mjs';

const speakerOf = (npc) => voice.aliases[npc] ?? npc;
const voiceKey = (npc, text) => voiceKeyFor(speakerOf(npc), text);

function collect() {
  const out = [];
  const add = (section, group, npc, text) => {
    const key = voiceKey(npc, text);
    if (key)
      out.push({
        section,
        group,
        speaker: speakerOf(npc),
        text: voiceText(text),
        key,
      });
  };
  const hub = read('src/data/hub/npcs.pl.json');
  for (const c of hub.conversations ?? [])
    for (const l of c.lines)
      add('Kryjówka — rozmowy NPC', `rozmowa ${c.id}`, l.npc, l.text);
  const names = new Map(hub.npcs.map((n) => [n.id, n.name]));
  const flat = (v) =>
    typeof v === 'string'
      ? [v]
      : Array.isArray(v)
        ? v.flatMap(flat)
        : v && typeof v === 'object'
          ? Object.values(v).flatMap(flat)
          : [];
  for (const n of hub.npcs) {
    for (const t of n.lines)
      add('Kryjówka — rozmowa z graczem', `${n.id} (${n.name})`, n.id, t);
    for (const t of flat(n.reactions ?? {}))
      add('Kryjówka — reakcje i powitania', `${n.id}`, n.id, t);
    for (const c of n.campaignLines ?? [])
      for (const t of flat(c.lines))
        add('Kryjówka — kwestie kampanii', `${n.id} po ${c.after}`, n.id, t);
  }
  for (const g of hub.campaignGuests ?? [])
    for (const t of g.text.lines)
      add(
        'Kryjówka — goście kampanii',
        `${g.text.id} (${g.text.name})`,
        g.text.id,
        t,
      );
  for (const t of read('src/data/hub/props.pl.json').noodles?.lines ?? [])
    add('Kryjówka — reakcje i powitania', 'hela (makaron)', 'hela', t);
  for (const f of readdirSync(new URL('src/data/missions/', root)).sort()) {
    const m = read(`src/data/missions/${f}`);
    const walk = (o, path) => {
      if (Array.isArray(o)) o.forEach((x) => walk(x, path));
      else if (o && typeof o === 'object') {
        const npc = o.speaker ?? o.npc;
        if (typeof o.text === 'string' && typeof npc === 'string')
          add(`Misje — ${f.replace('.json', '')}`, path, npc, o.text);
        for (const [k, v] of Object.entries(o)) walk(v, k);
      }
    };
    walk(m, 'misja');
  }
  void names;
  const seen = new Set();
  return out.filter((l) => !seen.has(l.key) && seen.add(l.key));
}

const args = process.argv.slice(2);
if (args[0] === '--add') {
  for (const a of args.slice(1)) {
    const [key, dur] = a.split('=');
    if (!existsSync(new URL(`public/assets/voice/${key}.mp3`, root)))
      throw new Error(`Brak pliku ${key}.mp3`);
    voice.lines[key] = Math.round(Number(dur) * 100) / 100;
  }
  voice.lines = Object.fromEntries(Object.entries(voice.lines).sort());
  writeFileSync(voicePath, JSON.stringify(voice, null, 2) + '\n');
}

const lines = collect();
const done = (l) => l.key in voice.lines;
const sections = [...new Set(lines.map((l) => l.section))];
const esc = (s) => s.replace(/\|/g, '\\|');
let md = `# Dialogi — mapa nagrań głosu\n\nPlik generowany: \`node tools/voice/voiceMap.mjs\` (nie edytuj ręcznie). Nagrania: \`public/assets/voice/<klucz>.mp3\`, długości w \`src/data/audio/voice.json\`, obsada głosów w \`tools/voice/casting.json\` (ElevenLabs, model ${casting.model}). Zmiana tekstu w danych zmienia klucz — kwestia wraca do „brak” i gra pokazuje sam napis.\n\n`;
const total = lines.length,
  ok = lines.filter(done).length;
const chars = (ls) => ls.reduce((s, l) => s + l.text.length, 0);
md += `**Nagrane: ${ok} / ${total} kwestii** (zostało ${chars(lines.filter((l) => !done(l)))} znaków ≈ tyle kredytów ElevenLabs).\n\n| Sekcja | Nagrane | Kwestie | Znaki do nagrania |\n|---|---|---|---|\n`;
for (const s of sections) {
  const ls = lines.filter((l) => l.section === s);
  md += `| ${s} | ${ls.filter(done).length} | ${ls.length} | ${chars(ls.filter((l) => !done(l)))} |\n`;
}
const missing = [...new Set(lines.map((l) => l.speaker))].filter(
  (s) => !casting.speakers[s],
);
if (missing.length) md += `\n**Bez głosu w obsadzie:** ${missing.join(', ')}\n`;
md += `\n## Obsada\n\n| Postać | Głos ElevenLabs |\n|---|---|\n`;
for (const [id, c] of Object.entries(casting.speakers))
  md += `| ${id} | ${c.voice} |\n`;
for (const s of sections) {
  md += `\n## ${s}\n\n| ✓ | Postać | Gdzie | Kwestia | Klucz |\n|---|---|---|---|---|\n`;
  for (const l of lines.filter((x) => x.section === s))
    md += `| ${done(l) ? '✅' : '—'} | ${l.speaker} | ${esc(l.group)} | ${esc(l.text)} | \`${l.key}\` |\n`;
}
writeFileSync(new URL('docs/dialogi-glos.md', root), md);

const queueDir = new URL('artifacts/voice_eleven/', root);
mkdirSync(queueDir, { recursive: true });
const order = (l) =>
  l.section.startsWith('Kryjówka — rozmowy')
    ? 0
    : l.section.startsWith('Kryjówka')
      ? 1
      : 2;
const queue = lines
  .filter((l) => !done(l) && casting.speakers[l.speaker])
  .sort((a, b) => order(a) - order(b));
writeFileSync(
  new URL('queue.tsv', queueDir),
  queue
    .map((l) =>
      [l.key, casting.speakers[l.speaker].voiceId, l.group, l.text].join('\t'),
    )
    .join('\n') + '\n',
);
console.log(
  `nagrane ${ok}/${total}, w kolejce ${queue.length} (${chars(queue)} znaków)` +
    (missing.length ? `, bez obsady: ${missing.join(', ')}` : ''),
);
