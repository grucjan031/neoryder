import { z } from 'zod';
import data from '../data/audio/voice.json';

/**
 * Mapa nagranych kwestii (src/data/audio/voice.json): plik = `<postać>_<skrót tekstu>.mp3`
 * w public/assets/voice/. Skrót liczony z oczyszczonego tekstu, więc zmiana kwestii w danych
 * sama unieważnia nagranie (gra pokaże wtedy tylko napis). Ten sam skrót liczy
 * tools/voice/voiceMap.mjs — obie implementacje sprawdza test.
 */
const voiceSchema = z.object({
  /** Nazwa mówiącego w danych → id postaci w obsadzie (np. „Nadia (radio)” → nadia). */
  aliases: z.record(z.string(), z.string()),
  /** Klucz `<postać>_<skrót>` → długość nagrania (s). */
  lines: z.record(z.string(), z.number().positive()),
});
const voice = voiceSchema.parse(data);

/** Usuwa didaskalia w nawiasach kwadratowych; pusty wynik = kwestii się nie nagrywa. */
export function voiceText(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** FNV-1a 32 bit, 8 znaków hex. */
export function voiceHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export function voiceSpeaker(npc: string): string {
  return voice.aliases[npc] ?? npc;
}

/** Klucz nagrania albo null, gdy kwestia nie ma czego czytać. */
export function voiceKey(npc: string, text: string): string | null {
  const clean = voiceText(text);
  if (!clean) return null;
  const speaker = voiceSpeaker(npc)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${speaker}_${voiceHash(clean)}`;
}

/** Nagranie kwestii (plik i długość) albo null, gdy jeszcze nie wygenerowane. */
export function voiceLine(
  npc: string,
  text: string,
): { file: string; durationS: number } | null {
  const key = voiceKey(npc, text);
  const durationS = key ? voice.lines[key] : undefined;
  return key && durationS ? { file: `${key}.mp3`, durationS } : null;
}

export function voiceLineCount(): number {
  return Object.keys(voice.lines).length;
}
