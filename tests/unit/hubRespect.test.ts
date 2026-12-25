import { describe, expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import npcData from '../../src/data/hub/npcs.pl.json';
import raw from '../../src/data/hub/respect.pl.json';
import { expansionNpcIds } from '../../src/world/hubExpansion';
import { npcTextsSchema } from '../../src/world/hubNpcs';
import {
  applyRespectTexts,
  hubRespect,
  loadHubRespect,
  respectGreets,
  respectLine,
  respectRecord,
  respectTier,
} from '../../src/world/hubRespect';
import { loadHubLayout } from '../../src/world/hubSchema';

const layout = loadHubLayout(hideoutData);
const texts = npcTextsSchema.parse(npcData);
const of = (level: number, records = {}, npcs = layout.npcs!) =>
  applyRespectTexts(texts, npcs, level, records);
const lines = (id: string, ...args: Parameters<typeof of>) =>
  of(...args).npcs.find((npc) => npc.id === id)!;

describe('szacunek rosnący z poziomem', () => {
  it('ma co najmniej pięć progów od poziomu 1 do najwyżej 30', () => {
    const { tiers } = hubRespect;
    expect(tiers.length).toBeGreaterThanOrEqual(5);
    expect(tiers.at(-1)!.minLevel).toBeLessThanOrEqual(30);
    tiers.forEach((tier, i) => {
      expect(respectTier(tier.minLevel)).toBe(i);
      if (i) expect(respectTier(tier.minLevel - 1)).toBe(i - 1);
    });
    expect(respectTier(99)).toBe(tiers.length - 1);
  });

  it('w każdym progu wita wiele różnych osób, a kwestie się nie powtarzają', () => {
    const known = new Set([
      ...npcData.npcs.map(({ id }) => id),
      ...expansionNpcIds,
    ]);
    for (const [i] of hubRespect.tiers.entries()) {
      const greets = respectGreets(i);
      expect(greets.length).toBeGreaterThanOrEqual(10);
      expect(new Set(greets.map(({ npc }) => npc)).size).toBe(greets.length);
      expect(
        hubRespect.npcs.filter(({ id }) => respectLine(id, i)?.tier === i)
          .length,
      ).toBeGreaterThanOrEqual(8);
    }
    const all = [
      ...hubRespect.greets.map(({ text }) => text),
      ...hubRespect.npcs.flatMap((npc) => Object.values(npc.lines)),
    ];
    expect(new Set(all).size).toBe(all.length);
    for (const { npc } of hubRespect.greets) expect(known.has(npc)).toBe(true);
  });

  it('nowy próg mieszkaniec komentuje od razu, usłyszany wraca do puli', () => {
    const own = hubRespect.npcs.find(({ id }) => id === 'hela')!;
    const line = respectLine('hela', respectTier(5))!;
    expect(Object.values(own.lines)).toContain(line.text);
    const fresh = lines('hela', 5);
    expect(fresh.lines[0]).toBe(line.text);
    expect(fresh.fresh).toBe(1);
    const heard = lines('hela', 5, { [respectRecord('hela')]: line.tier + 1 });
    expect(heard.lines[0]).not.toBe(line.text);
    expect(heard.lines).toContain(line.text);
  });

  it('śpiący i nieobecni milczą, a rozmowy należą tylko do bieżącego progu', () => {
    const asleep = layout.npcs!.map((npc) => ({ ...npc, asleep: true }));
    expect(lines('hela', 26, {}, asleep).lines).toEqual(
      texts.npcs.find(({ id }) => id === 'hela')!.lines,
    );
    const base = new Set(texts.conversations?.map(({ id }) => id));
    for (const [i, tier] of hubRespect.tiers.entries()) {
      const added = of(tier.minLevel).conversations!.filter(
        ({ id }) => !base.has(id),
      );
      for (const { id } of added)
        expect(hubRespect.conversations.find((c) => c.id === id)!.tier).toBe(
          hubRespect.tiers[i]!.id,
        );
    }
  });

  it('kwestie nie zdradzają płci gracza ani Kręgu', () => {
    expect(JSON.stringify(raw)).not.toMatch(/Kr[ąęe]g\w* Echa/);
    // W podsłuchanych rozmowach mieszkańcy mówią do siebie, więc tam rodzaj jest dozwolony.
    const all = JSON.stringify([raw.npcs, raw.greets, raw.tiers]);
    // Formy drugiej osoby czasu przeszłego: „zrobiłeś”, „byłaś”, „powinnaś”.
    expect(all.match(/\p{L}+(?:łeś|łaś|nieneś|innaś|inieneś)(?!\p{L})/gu)).toBe(
      null,
    );
  });

  it('odrzuca nieznany próg i progi poza kolejnością', () => {
    const unknown = structuredClone(raw);
    unknown.greets[0]!.tier = 'brak';
    expect(() => loadHubRespect(unknown)).toThrow('brak');
    const order = structuredClone(raw);
    order.tiers[1]!.minLevel = 1;
    expect(() => loadHubRespect(order)).toThrow();
  });
});
