import { describe, expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import npcData from '../../src/data/hub/npcs.pl.json';
import shiftData from '../../src/data/hub/shifts.json';
import { powerDefinitions } from '../../src/combat/powers/definitions';
import { loadHubLayout } from '../../src/world/hubSchema';
import { hubRoomAt, visibleHubRooms } from '../../src/world/hubRooms';
import {
  applyMentorTexts,
  loadMentorTexts,
  memoryHeard,
  mentorComment,
  mentorMemories,
  mentorStage,
  mentorTexts,
} from '../../src/world/hubMentor';
import { npcTextsSchema } from '../../src/world/hubNpcs';
import raw from '../../src/data/hub/mentor.pl.json';

const texts = npcTextsSchema.parse(npcData);
const lines = (level: number, heard: number) => {
  const npc = applyMentorTexts(texts, level, heard).npcs.find(
    ({ id }) => id === mentorTexts.npc,
  )!;
  return npc;
};

describe('historia Seweryna', () => {
  it('ma co najmniej sześć rozdziałów od poziomu 1 do najwyżej 30 i własne kwestie do 17 spelli', () => {
    const { stages, spells } = mentorTexts;
    expect(stages.length).toBeGreaterThanOrEqual(6);
    expect(stages[0]!.minLevel).toBe(1);
    expect(stages.at(-1)!.minLevel).toBeLessThanOrEqual(30);
    expect(Object.keys(spells).sort()).toEqual(
      [...powerDefinitions.keys()].sort(),
    );
    expect(new Set(Object.values(spells).map(({ buy }) => buy)).size).toBe(17);
  });

  it('odsłania rozdziały dopiero na ich poziomie, także poniżej limitu 20 poziomów', () => {
    for (const [i, stage] of mentorTexts.stages.entries()) {
      expect(mentorStage(stage.minLevel).id).toBe(stage.id);
      if (i > 0)
        expect(mentorStage(stage.minLevel - 1).id).toBe(
          mentorTexts.stages[i - 1]!.id,
        );
    }
    expect(mentorMemories(1)).toEqual(mentorTexts.stages[0]!.memories);
    expect(mentorMemories(30)).toHaveLength(
      mentorTexts.stages.reduce((sum, s) => sum + s.memories.length, 0),
    );
  });

  it('opowiada wspomnienia po kolei i bez powtórek, potem wraca do zwykłych kwestii', () => {
    const all = mentorMemories(30);
    for (let heard = 0; heard < all.length; heard++) {
      const npc = lines(30, heard);
      expect(npc.lines[0]).toBe(all[heard]);
      expect(npc.fresh).toBe(1);
      expect(memoryHeard(30, npc.lines[0]!)).toBe(heard + 1);
    }
    const done = lines(30, all.length);
    expect(done.lines[0]).toBe(mentorStage(30).idle[0]);
    expect(memoryHeard(30, done.lines[0]!)).toBeNull();
    // Awans dokłada nowe wspomnienia do tych, których jeszcze nie było.
    expect(lines(4, mentorMemories(1).length).lines[0]).toBe(
      mentorTexts.stages[1]!.memories[0],
    );
  });

  it('nie zna Kręgu na pierwszych poziomach, a ostrzega przed nim, zanim gracz skończy naukę', () => {
    expect(mentorMemories(1).join(' ')).not.toMatch(/Kr[ąę]g/);
    expect(mentorMemories(30).join(' ')).toMatch(/Kr[ąę]g/);
  });

  it('komentuje zakup, ulepszenie, brak NOX i za niski poziom', () => {
    const say = (moment: Parameters<typeof mentorComment>[0]) =>
      mentorComment(moment, 5, () => 0);
    expect(say({ kind: 'learned', power: 'heal', level: 1 })).toBe(
      mentorTexts.spells.heal!.buy,
    );
    expect(mentorTexts.upgrade).toContain(
      say({ kind: 'learned', power: 'heal', level: 2 }),
    );
    expect(say({ kind: 'learned', power: 'heal', level: 3 })).toBe(
      mentorTexts.spells.heal!.master,
    );
    expect(mentorTexts.poor).toContain(say({ kind: 'poor' }));
    expect(mentorTexts.low).toContain(say({ kind: 'low' }));
  });

  it('odrzuca brak kwestii do spella i rozdziały poza kolejnością', () => {
    const noSpell = structuredClone(raw) as { spells: Record<string, unknown> };
    delete noSpell.spells.heal;
    expect(() => loadMentorTexts(noSpell)).toThrow('heal');
    const order = structuredClone(raw);
    order.stages[2]!.minLevel = 1;
    expect(() => loadMentorTexts(order)).toThrow();
  });
});

describe('lore: o Kręgu wie tylko Seweryn', () => {
  it('żaden inny mieszkaniec nie wymienia Kręgu Echa', () => {
    const others = {
      npcs: npcData.npcs.filter(({ id }) => id !== mentorTexts.npc),
      rest: { ...npcData, npcs: [] },
    };
    expect(JSON.stringify(others)).not.toMatch(/Kr[ąęe]g\w* Echa/);
  });
});

describe('czerpnia', () => {
  const layout = loadHubLayout(hideoutData);
  const station = layout.stations.find(({ id }) => id === 'mentor')!;

  it('stacja, strefa i pokój leżą w tym samym miejscu za salą zaginionych', () => {
    const { x, z } = station.position;
    const room = hubRoomAt(layout.rooms!, x, z)!;
    expect(room.id).toBe('mentor');
    expect(room.parent).toBe('memorial');
    const zone = layout.zones!.find(({ id }) => id === 'mentor')!.rect;
    expect(x > zone.x0 && x < zone.x1 && z > zone.z0 && z < zone.z1).toBe(true);
  });

  it('izba rysuje się z progu, a z hali tylko przez wejście do sali zaginionych', () => {
    const seen = (x: number, z: number) =>
      visibleHubRooms(layout.rooms!, { x, y: 1.6, z }, () => true);
    expect(seen(-22, 15.6).has('mentor')).toBe(true);
    expect(seen(station.position.x, station.position.z).has('memorial')).toBe(
      true,
    );
    expect(seen(-27, 8).has('mentor')).toBe(false);
    expect(seen(0, 9).has('mentor')).toBe(false);
  });

  it('Seweryn jest w izbie o każdej porze', () => {
    const home = layout.npcs!.find(({ id }) => id === mentorTexts.npc)!;
    const spots = [
      home.position,
      ...(home.route?.points ?? []),
      ...shiftData.shifts.flatMap(({ npcs }) => {
        const own = (
          npcs as unknown as Record<string, { position?: typeof home.position }>
        )[mentorTexts.npc];
        return own?.position ? [own.position] : [];
      }),
    ];
    expect(spots.length).toBeGreaterThanOrEqual(3);
    for (const { x, z } of spots)
      expect(hubRoomAt(layout.rooms!, x, z)?.id).toBe('mentor');
  });
});
