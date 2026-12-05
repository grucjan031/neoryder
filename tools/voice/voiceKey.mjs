// Klucz nagrania kwestii — ta sama logika co src/audio/voiceLines.ts (porównuje test voice.test.ts).
export const voiceText = (t) =>
  t
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function voiceHash(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const voiceSlug = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export function voiceKeyFor(speaker, text) {
  const clean = voiceText(text);
  return clean ? `${voiceSlug(speaker)}_${voiceHash(clean)}` : null;
}
