import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import plData from '../../src/data/hub/chronicle.pl.json';
import enData from '../../src/data/i18n/en/hub/chronicle.pl.json';
import { SKETCH_PATHS } from '../../src/ui/chronicle/sketches';
import {
  CHRONICLE_SKETCHES,
  chroniclePages,
  chronicleSchema,
  chronicleSize,
} from '../../src/world/hubChronicle';

const pl = chronicleSchema.parse(plData);
const en = chronicleSchema.parse(enData);
const missions = readdirSync('src/data/missions')
  .map((file) => file.replace('.json', ''))
  .filter((id) => /^m\d\d-/.test(id))
  .sort();
const after = (count: number) =>
  chroniclePages(pl.entries, new Set(missions.slice(0, count)));

describe('kronika stacji', () => {
  it('ma wpis początkowy, po jednym na każdą misję i stronę dla Kuriera', () => {
    expect(pl.entries.map(({ after: id }) => id)).toEqual([
      undefined,
      ...missions,
      missions.at(-1),
    ]);
    expect(new Set(pl.entries.map(({ id }) => id)).size).toBe(
      pl.entries.length,
    );
  });

  it('pokazuje tylko to, co już się wydarzyło', () => {
    expect(after(0).map(({ id }) => id)).toEqual(['start']);
    expect(after(missions.length)).toHaveLength(pl.entries.length);
    // Rozmiar rośnie po każdej misji, więc zawsze jest co przeczytać.
    for (let i = 1; i <= missions.length; i++)
      expect(chronicleSize(after(i))).toBeGreaterThan(
        chronicleSize(after(i - 1)),
      );
    for (let i = 0; i <= missions.length; i++) {
      const done = new Set(missions.slice(0, i));
      for (const { notes } of after(i))
        for (const note of notes ?? [])
          expect(note.after === undefined || done.has(note.after)).toBe(true);
    }
  });

  it('Tomasz pisze do swojej ostatniej nocy, potem nikt nie używa jego pisma', () => {
    const last = pl.entries.findIndex(({ id }) => id === 'm14');
    pl.entries.forEach(({ hand, notes }, i) => {
      if (i > last) expect(hand).not.toBe('tomasz');
      for (const note of notes ?? [])
        if (note.hand === 'tomasz')
          expect(missions.indexOf(note.after ?? '')).toBeLessThan(14);
    });
  });

  it('angielska wersja ma ten sam układ', () => {
    const shape = ({ entries }: typeof pl) =>
      entries.map(({ id, after: when, hand, sketch, title, notes }) => ({
        id,
        when,
        hand,
        sketch,
        titled: title !== undefined,
        notes: (notes ?? []).map((n) => [n.hand, n.after]),
      }));
    expect(shape(en)).toEqual(shape(pl));
  });

  it('nie zgaduje rodzaju Kuriera i nie pisze czerwienią', () => {
    for (const { text } of pl.entries)
      expect(text).not.toMatch(
        /Kurier (wrócił|przyszedł|zrobił|poszedł|przyniósł|był)\b/,
      );
  });

  it('każdy szkic i krój pisma istnieje', () => {
    for (const id of CHRONICLE_SKETCHES)
      expect(SKETCH_PATHS[id]).toMatch(/^M[\d\s.,a-zA-Z-]+$/);
    for (const file of ['Caveat-Variable.ttf', 'PatrickHand-Regular.ttf'])
      expect(existsSync(`public/assets/fonts/${file}`)).toBe(true);
  });
});
