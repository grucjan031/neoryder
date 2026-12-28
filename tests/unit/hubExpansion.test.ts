import { describe, expect, test } from 'vitest';
import expansionTexts from '../../src/data/hub/expansion.pl.json';
import hideoutData from '../../src/data/hub/hideout.json';
import npcData from '../../src/data/hub/npcs.pl.json';
import {
  HIDEOUT_MAX_LEVEL,
  hideoutUpgrades,
} from '../../src/progression/hideout';
import {
  applyExpansionTexts,
  applyHubExpansion,
  hubExpansion,
  hubStock,
} from '../../src/world/hubExpansion';
import { loadNpcTexts } from '../../src/world/hubNpcs';
import { hubLayoutSchema } from '../../src/world/hubSchema';

const base = hubLayoutSchema.parse(hideoutData);
const state = (tier: number) => ({
  tiers: Object.fromEntries(
    hideoutUpgrades.facilities.map(({ id }) => [id, tier]),
  ),
  carry: 0,
  earned: 0,
});

describe('skrzydło zachodnie', () => {
  test('bez zakupów dochodzi tylko tablica zapasów w magazynie', () => {
    const layout = applyHubExpansion(base, undefined);
    expect(layout.npcs).toEqual(base.npcs);
    expect(layout.playerSpawn).toEqual(base.playerSpawn);
    expect(layout.screens?.map(({ mode }) => mode)).toEqual(['stock']);
    expect(layout.flyers).toBeUndefined();
  });

  test('brama przenosi się na koniec skrzydła razem z rekwizytami i sprawami', () => {
    const after = applyHubExpansion(base, state(1));
    const { shift } = hubExpansion.open;
    const focus = (l: typeof base, id: string) =>
      l.props?.find((p) => p.id === id)?.focus.position ??
      l.favors?.spots.find((s) => s.id === id)?.focus.position ??
      l.favors?.traces.find((t) => t.favor === id)?.position;
    expect(Object.keys(shift)).toContain('look_gate');
    for (const [id, by] of Object.entries(shift)) {
      const from = focus(base, id)!;
      const to = focus(after, id)!;
      expect(to.x, id).toBeCloseTo(from.x + by.x);
      expect(to.z, id).toBeCloseTo(from.z + by.z);
    }
    // Reszta zostaje na miejscu.
    const rest = (l: typeof base) =>
      l.props?.filter(({ id }) => !(id in shift));
    expect(rest(after)).toEqual(rest(base));
    expect(applyHubExpansion(base, undefined).props).toEqual(base.props);
  });

  test('każdy stopień dodaje widoczne rzeczy, a hakerzy siedzą i piszą', () => {
    const layouts = [1, 2, 3].map((n) => applyHubExpansion(base, state(n)));
    const decor = [base, ...layouts].map((l) => l.decor?.length ?? 0);
    for (let i = 1; i < decor.length; i++)
      expect(decor[i]).toBeGreaterThan(decor[i - 1]!);
    const three = layouts[2]!;
    expect(
      (three.npcs ?? []).filter(({ typing }) => typing).length,
    ).toBeGreaterThanOrEqual(3);
    expect(three.screens?.some(({ mode }) => mode === 'code')).toBe(true);
    expect(three.rooms?.[0]).toMatchObject({ id: 'wing', parent: 'forge' });
  });

  test('każdy poziom od 3 do 10 dokłada coś do skrzydła', () => {
    const levels = hubExpansion.pieces.map(({ when }) => when.level);
    for (let level = 3; level <= 10; level++) expect(levels).toContain(level);
  });

  test('zapasy rosną z każdym poziomem, a układ magazynu razem z nimi', () => {
    const levels = Array.from({ length: HIDEOUT_MAX_LEVEL }, (_, i) =>
      hubStock(i + 1),
    );
    for (const key of ['water', 'food', 'ammo', 'parts', 'days'] as const)
      for (let i = 1; i < levels.length; i++)
        expect(levels[i]![key], `${key}, poziom ${i + 1}`).toBeGreaterThan(
          levels[i - 1]![key],
        );
    for (const key of ['water', 'food', 'ammo', 'parts'] as const) {
      expect(levels[0]![key]).toBeGreaterThan(0);
      expect(levels.at(-1)![key]).toBeLessThanOrEqual(1);
    }
    const store = base.zones!.find(({ id }) => id === 'store')!.rect;
    const inStore = (tier: number) =>
      applyHubExpansion(base, tier ? state(tier) : undefined).decor!.filter(
        ({ position: { x, z } }) =>
          x > store.x0 && x < store.x1 && z > store.z0 && z < store.z1,
      ).length;
    expect(inStore(1)).toBeGreaterThan(inStore(0));
    expect(inStore(3)).toBeGreaterThan(inStore(1));
  });

  test('mieszkańcy mówią o rozbudowie: liczy się najwyższy osiągnięty poziom', () => {
    const texts = loadNpcTexts(npcData, base.npcs!);
    const lines = (level: number, npc = 'rygiel') =>
      applyExpansionTexts(texts, base, level).npcs.find(({ id }) => id === npc)!
        .lines;
    const own = texts.npcs.find(({ id }) => id === 'rygiel')!.lines;
    const said = (level: number) =>
      expansionTexts.levelLines.find(
        (entry) => entry.npc === 'rygiel' && entry.level === level,
      )!.lines;
    expect(lines(1)).toEqual(own);
    expect(lines(2)).toEqual([...said(2), ...own]);
    expect(lines(3)).toEqual(lines(2));
    expect(lines(HIDEOUT_MAX_LEVEL)[0]).toBe(said(HIDEOUT_MAX_LEVEL)[0]);
    const known = new Set([
      ...texts.npcs.map(({ id }) => id),
      ...expansionTexts.npcs.map(({ id }) => id),
    ]);
    for (const { npc } of expansionTexts.levelLines)
      expect(known.has(npc), npc).toBe(true);
  });

  test('stanowiska hakerów słychać', () => {
    const { sounds = [] } = applyHubExpansion(base, state(3));
    expect(sounds.filter(({ kind }) => kind === 'keys')).toHaveLength(4);
  });

  test('każda placówka ma miejsce, w którym gracz ogląda nową salę', () => {
    for (const { id } of hideoutUpgrades.facilities)
      expect(hubExpansion.reveal[id]).toBeDefined();
  });
});
