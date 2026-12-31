import { describe, expect, it } from 'vitest';
import enData from '../../src/data/i18n/en/hub/favors.pl.json';
import hideoutData from '../../src/data/hub/hideout.json';
import { MetaManager, defaultMetaRules } from '../../src/progression/meta';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { repairMetaState } from '../../src/progression/metaRepair';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  HubFavors,
  doneFavorTokens,
  hubFavorTexts,
  hubFavorsSchema,
} from '../../src/world/hubFavors';
import type { HubFavorProgress } from '../../src/world/hubFavors';
import { hubLayoutSchema } from '../../src/world/hubSchema';

const layout = hubLayoutSchema.parse(hideoutData);
const favors = hubFavorTexts.favors;
const everyone = new Map(layout.npcs!.map((n) => [n.id, false] as const));
const create = (
  progress: HubFavorProgress = {},
  {
    completed = [] as string[],
    residents = everyone as ReadonlyMap<string, boolean>,
    maxOpen = 4,
  } = {},
) => new HubFavors(favors, new Set(completed), residents, progress, maxOpen);

/** Zamyka bieżący krok sprawy tak jak gracz: rozmową albo E na punkcie. */
function closeStep(sim: HubFavors, id: string): string | null {
  const step = favors.find((f) => f.id === id)!.steps[sim.stepOf(id)]!;
  for (;;) {
    const line = step.npc ? sim.talk(step.npc) : sim.useSpot(step.spot!);
    if (!line) return null;
    if (line.phase) return line.phase;
  }
}

describe('drobne sprawy kryjówki', () => {
  it('teksty pasują do układu: mieszkańcy, punkty i ślady istnieją', () => {
    const { spots, traces } = layout.favors!;
    const npcs = new Set(layout.npcs!.map((n) => n.id));
    const used = new Set<string>();
    for (const { id, steps } of favors) {
      for (const { npc, spot } of steps) {
        if (npc) expect(npcs, `${id}: ${npc}`).toContain(npc);
        else used.add(spot!);
      }
      expect(
        traces.some((t) => t.favor === id),
        id,
      ).toBe(true);
    }
    expect(spots.map((s) => s.id).sort()).toEqual([...used].sort());
    for (const { favor, step } of traces) {
      const def = favors.find((f) => f.id === favor)!;
      expect(step ?? 1).toBeLessThanOrEqual(def.steps.length);
    }
  });

  it('angielska wersja ma te same kroki i liczbę kwestii', () => {
    const en = hubFavorsSchema.parse(enData);
    const shape = (list: typeof favors) =>
      list.map(({ id, after, until, requires, steps, trace }) => ({
        id,
        after,
        until,
        requires,
        trace: trace.lines.length,
        steps: steps.map((s) => [s.npc, s.spot, s.lines.length, !!s.note]),
      }));
    expect(shape(en.favors)).toEqual(shape(favors));
  });

  it('kwestie idą po kolei, a krok zamyka dopiero ostatnia', () => {
    const progress: HubFavorProgress = {};
    const sim = create(progress);
    expect(sim.talk('zofia')).toMatchObject({ phase: null, favor: 'kolano' });
    expect(progress).toEqual({});
    expect(sim.talk('zofia')!.phase).toBe('start');
    expect(progress).toEqual({ kolano: 1 });
    expect(sim.waitsFor('zofia')).toBe(false);
    expect(sim.waitsFor('witek')).toBe(true);
    expect(sim.notes()[0]).toMatchObject({
      id: 'kolano',
      target: { npc: 'witek' },
      waits: null,
    });
  });

  it('każdą sprawę da się skończyć, a ostatnia czeka na siedem innych', () => {
    const progress: HubFavorProgress = {};
    const all = new Map([...everyone, ['teo', false] as const]);
    const early = create(progress, { residents: all });
    for (let round = 0; round < 60; round++)
      for (const { id } of favors) if (!early.isDone(id)) closeStep(early, id);
    expect(early.isDone('zeszyt')).toBe(true);
    expect(early.isDone('kalosz')).toBe(false);
    const late = create(progress, {
      residents: all,
      completed: ['m03-list-przewozowy', 'm20-cisza'],
    });
    for (let i = 0; i < 4; i++) closeStep(late, 'kalosz');
    expect(late.finished).toHaveLength(favors.length);
    expect(doneFavorTokens(progress)).toContain('sprawa-kalosz');
    expect(create({ kolano: 3 }).waitsFor('wiesia')).toBe(false);
  });

  it('naraz są najwyżej cztery propozycje, a zaczęte nie znikają', () => {
    const waiting = (sim: HubFavors) =>
      [...everyone.keys()].filter((id) => sim.waitsFor(id));
    expect(waiting(create())).toHaveLength(4);
    expect(
      create({ srubka: 1 }, { completed: ['m03-list-przewozowy'] }).spots(),
    ).toEqual([{ id: 'legowisko', label: expect.any(String) as string }]);
    const busy = create({ kolano: 1, buty: 1, zab: 1, miska: 1 });
    expect(busy.notes()).toHaveLength(4);
    expect(busy.waitsFor('bogna')).toBe(false);
  });

  it('śpiący nie zamyka kroku, nieobecny nie zaczyna sprawy', () => {
    const night = new Map([...everyone, ['witek', true] as const]);
    const sim = create({ kolano: 1 }, { residents: night });
    expect(sim.talk('witek')).toBeNull();
    expect(sim.notes()[0]!.waits).toBe('asleep');
    const gone = new Map([...everyone].filter(([id]) => id !== 'witek'));
    expect(create({}, { residents: gone }).waitsFor('zofia')).toBe(false);
    expect(create({ kolano: 1 }, { residents: gone }).notes()[0]!.waits).toBe(
      'away',
    );
  });

  it('zapis meta przechowuje sprawy, a uszkodzone pole nie psuje reszty', () => {
    const state = createStarterMetaState(defaultMetaRules.progression.starter);
    expect(
      metaStateSchema.parse({ ...state, hubFavors: { buty: 2 } }).hubFavors,
    ).toEqual({ buty: 2 });
    expect(
      repairMetaState({ ...state, hubFavors: { buty: 'x', zab: 1 } }),
    ).toMatchObject({ xp: state.xp, hubFavors: { zab: 1 } });
    expect(metaStateSchema.parse(state).hubFavors).toBeUndefined();
    const manager = new MetaManager(state);
    manager.setHubFavor('zab', 2);
    expect(MetaManager.restore(manager.serialize()).state.hubFavors).toEqual({
      zab: 2,
    });
  });
});
