import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import {
  availableLegends,
  legendaryDefinitions,
  legendarySchema,
  loadLegendaryDefinitions,
} from '../../src/progression/legendarySchema';
import { MetaManager } from '../../src/progression/meta';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { repairMetaState } from '../../src/progression/metaRepair';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  claimRewardCard,
  missingLegendFragments,
  rollRunRewardCards,
  runRewardsConfig,
  type RewardRollState,
} from '../../src/progression/runRewardCards';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';

const starter = createStarterMetaState();
const base = (legend?: RewardRollState['legend']): RewardRollState => ({
  unlocks: starter.unlocks,
  outcome: 'victory',
  rewardMult: 1,
  ...(legend ? { legend } : {}),
});
const fragmentCards = (cards: ReturnType<typeof rollRunRewardCards>) =>
  cards.filter((card) => card.kind === 'legendFragment');

describe('legendy: dane', () => {
  it('są trzy legendy, każda z istniejącą bronią', () => {
    expect([...legendaryDefinitions.keys()].sort()).toEqual([
      'cisza',
      'grawiton',
      'halny',
    ]);
    expect(legendaryDefinitions.get('cisza')?.available).toBe(true);
    expect(
      availableLegends()
        .map((legend) => legend.id)
        .sort(),
    ).toEqual(['cisza', 'grawiton', 'halny']);
    for (const legend of availableLegends().filter((l) => l.kind !== 'blade'))
      expect(
        weaponDefinitions.get(legend.unlock.slice('weapon:'.length))?.source,
      ).toBe('legendary');
  });

  it('schemat odrzuca zły licznik fragmentów, nieznaną broń i zły plik', () => {
    const halny = legendaryDefinitions.get('halny')!;
    expect(legendarySchema.safeParse({ ...halny, fragments: 15 }).success).toBe(
      false,
    );
    expect(
      legendarySchema.safeParse({ ...halny, unlock: 'weapon:nieznana' })
        .success,
    ).toBe(false);
    expect(() => loadLegendaryDefinitions({ 'zly.json': halny })).toThrow();
  });
});

describe('losowanie karty fragmentu', () => {
  it('bez stanu Klasera karta nie wypada', () => {
    for (let i = 0; i < 200; i += 1)
      expect(
        fragmentCards(rollRunRewardCards(base(), new Rng(`a${i}`))),
      ).toHaveLength(0);
  });

  it('szansa legendChance: około 4% wyborów ma fragment', () => {
    let hits = 0;
    const total = 4000;
    for (let i = 0; i < total; i += 1)
      hits += fragmentCards(
        rollRunRewardCards(
          base({ fragments: {}, pity: 0 }),
          new Rng(`chance${i}`),
        ),
      ).length;
    expect(runRewardsConfig.legendChance).toBe(0.04);
    expect(hits / total).toBeGreaterThan(0.025);
    expect(hits / total).toBeLessThan(0.06);
  });

  it('wypada najwyżej jeden fragment na wybór, a wybór ma nadal 3 karty', () => {
    for (let i = 0; i < 300; i += 1) {
      const cards = rollRunRewardCards(
        base({ fragments: {}, pity: 0, force: true }),
        new Rng(`one${i}`),
      );
      expect(cards).toHaveLength(3);
      expect(fragmentCards(cards)).toHaveLength(1);
    }
  });

  it('litość: po legendPityRuns wyborach bez fragmentu następny go zawiera', () => {
    const pity = runRewardsConfig.legendPityRuns;
    for (let i = 0; i < 100; i += 1) {
      expect(
        fragmentCards(
          rollRunRewardCards(base({ fragments: {}, pity }), new Rng(`p${i}`)),
        ),
      ).toHaveLength(1);
    }
    let chance = 0;
    for (let i = 0; i < 200; i += 1)
      chance += fragmentCards(
        rollRunRewardCards(
          base({ fragments: {}, pity: pity - 1 }),
          new Rng(`q${i}`),
        ),
      ).length;
    expect(chance).toBeLessThan(40);
  });

  it('wybiera tylko brakujące fragmenty legend dostępnych, w tym Ciszy', () => {
    const owned = Array.from({ length: 16 }, (_, i) => i).filter(
      (i) => i !== 5,
    );
    const fragments = { halny: owned };
    const seen = new Set<string>();
    for (let i = 0; i < 300; i += 1)
      for (const card of fragmentCards(
        rollRunRewardCards(
          base({ fragments, pity: 99, force: true }),
          new Rng(`m${i}`),
        ),
      ))
        if (card.kind === 'legendFragment')
          seen.add(`${card.legendId}:${card.index}`);
    expect(seen.has('halny:5')).toBe(true);
    expect([...seen].some((id) => id.startsWith('cisza'))).toBe(true);
    for (const id of seen)
      if (id.startsWith('halny')) expect(id).toBe('halny:5');
  });

  it('komplet wszystkich dostępnych legend: karta nie wypada nawet z litością', () => {
    const all = Array.from({ length: 16 }, (_, i) => i);
    const fragments = { halny: all, grawiton: all, cisza: all };
    expect(missingLegendFragments(fragments)).toEqual([]);
    for (let i = 0; i < 100; i += 1)
      expect(
        fragmentCards(
          rollRunRewardCards(
            base({ fragments, pity: 99, force: true }),
            new Rng(`full${i}`),
          ),
        ),
      ).toHaveLength(0);
  });

  it('jest deterministyczne dla tego samego seeda i stanu', () => {
    const legend = { fragments: { halny: [1, 2] }, pity: 20 };
    const a = rollRunRewardCards(base(legend), new Rng('seed').fork('x'));
    const b = rollRunRewardCards(base(legend), new Rng('seed').fork('x'));
    expect(a).toEqual(b);
  });

  it('nie zmienia pozostałych kart wyboru względem losowania bez Klasera', () => {
    const without = rollRunRewardCards(base(), new Rng('stable'));
    const withLegend = rollRunRewardCards(
      base({ fragments: {}, pity: 0, force: true }),
      new Rng('stable'),
    );
    const kept = withLegend.filter((card) => card.kind !== 'legendFragment');
    for (const card of kept) expect(without).toContainEqual(card);
  });
});

describe('Klaser w MetaManager', () => {
  const manager = (events?: EventBus) =>
    new MetaManager(createStarterMetaState(), events);
  const claimFragment = (
    meta: MetaManager,
    legendId: string,
    index: number,
  ) => {
    const state = meta.state;
    state.pendingRewardChoice = {
      runId: `t:${legendId}:${index}`,
      cards: [
        {
          id: `legend:${legendId}:${index}`,
          kind: 'legendFragment',
          legendId,
          index,
        },
      ],
    };
    const restored = MetaManager.restore(state, undefined);
    return restored;
  };

  it('claimRewardCard mapuje kartę na fragment', () => {
    expect(
      claimRewardCard({
        id: 'legend:halny:3',
        kind: 'legendFragment',
        legendId: 'halny',
        index: 3,
      }),
    ).toEqual({ fragment: { legendId: 'halny', index: 3 } });
  });

  it('odebranie fragmentu zapisuje indeks i zeruje litość, inna karta ją zwiększa', () => {
    const state = createStarterMetaState();
    state.legendPity = 7;
    state.pendingRewardChoice = {
      runId: 'r1',
      cards: [
        {
          id: 'legend:halny:4',
          kind: 'legendFragment',
          legendId: 'halny',
          index: 4,
        },
        { id: 'xp:stock0', kind: 'xp', amount: 10 },
      ],
    };
    const meta = MetaManager.restore(state);
    meta.claimRunRewardCard('r1', 'xp:stock0');
    expect(meta.state.legendPity).toBe(8);
    const again = MetaManager.restore({
      ...meta.state,
      pendingRewardChoice: state.pendingRewardChoice,
    });
    again.claimRunRewardCard('r1', 'legend:halny:4');
    expect(again.state.legendFragments).toEqual({ halny: [4] });
    expect(again.state.legendPity).toBe(0);
  });

  it('ten sam fragment dwa razy nie liczy się podwójnie', () => {
    const meta = manager();
    expect(meta.debugGiveLegendFragments('halny', 3)).toBe(3);
    const second = claimFragment(meta, 'halny', 1);
    second.claimRunRewardCard(`t:halny:1`, 'legend:halny:1');
    expect(second.legendFragmentsOf('halny')).toEqual([0, 1, 2]);
  });

  it('komplet 16/16 odblokowuje broń, skin i wysyła legend_completed', () => {
    const bus = new EventBus();
    const events: unknown[] = [];
    bus.on('legend_completed', (event) => events.push(event));
    const meta = new MetaManager(createStarterMetaState(), bus);
    meta.debugGiveLegendFragments('halny', 15);
    expect(meta.state.unlocks).not.toContain('weapon:halny');
    expect(events).toHaveLength(0);
    meta.debugGiveLegendFragments('halny', 1);
    expect(meta.state.unlocks).toContain('weapon:halny');
    expect(meta.state.unlocks).toContain('skin:legenda-halny');
    expect(meta.state.loadout.skins.halny).toBe('legenda-halny');
    expect(events).toEqual([{ legendId: 'halny', unlock: 'weapon:halny' }]);
  });

  it('legend reset czyści fragmenty, litość i odblokowania', () => {
    const meta = manager();
    meta.debugGiveLegendFragments('halny', 16);
    meta.debugResetLegends();
    expect(meta.state.legendFragments).toEqual({});
    expect(meta.state.unlocks).not.toContain('weapon:halny');
    expect(meta.state.loadout.skins.halny).toBeUndefined();
  });

  it('komplet fragmentów Ciszy odblokowuje ostrze', () => {
    const meta = manager();
    meta.debugGiveLegendFragments('cisza', 16);
    expect(meta.state.unlocks).toContain('blade:cisza');
    meta.setLoadout({ ...meta.state.loadout, blade: 'cisza' });
    meta.debugResetLegends();
    expect(meta.state.loadout.blade).not.toBe('cisza');
  });

  it('wymiana kosztuje 100 NOX, kończy Ciszę i przywraca oddany fragment do puli', () => {
    const m = manager();
    m.debugAddData(100);
    m.debugGiveLegendFragments('halny', 2);
    m.debugGiveLegendFragments('cisza', 15);
    const before = m.state.data;
    expect(m.exchangeLegendFragment('halny', 'cisza')).toBe(15);
    const saved = MetaManager.restore(m.serialize());
    expect(saved.state.data).toBe(before - 100);
    expect(saved.isUnlocked('blade:cisza')).toBe(true);
    expect(saved.legendFragmentsOf('halny')).toEqual([0]);
    const pool = missingLegendFragments(saved.state.legendFragments!);
    expect(pool).toContainEqual({ legendId: 'halny', index: 1 });
    expect(pool.some((p) => p.legendId === 'cisza')).toBe(false);
  });

  it('chroni ukończone legendy i odrzuca błędne wymiany bez zmian w zapisie', () => {
    const m = manager();
    m.debugGiveLegendFragments('halny', 16);
    m.debugGiveLegendFragments('cisza', 1);
    m.debugAddData(200);
    const before = m.serialize();
    for (const [a, b] of [
      ['halny', 'cisza'],
      ['cisza', 'halny'],
      ['cisza', 'cisza'],
      ['grawiton', 'cisza'],
      ['cisza', 'x'],
    ] as const)
      expect(m.exchangeLegendFragment(a, b)).toBeNull();
    expect(m.serialize()).toEqual(before);
    const poor = MetaManager.restore({ ...before, data: 99 });
    expect(poor.exchangeLegendFragment('cisza', 'grawiton')).toBeNull();
    expect(poor.state.data).toBe(99);
  });

  it('stan z fragmentami przechodzi schemat zapisu, a uszkodzone pole nie psuje reszty', () => {
    const state = createStarterMetaState();
    state.legendFragments = { halny: [0, 5] };
    expect(metaStateSchema.parse(state).legendFragments).toEqual({
      halny: [0, 5],
    });
    const broken = repairMetaState({
      ...state,
      legendFragments: { halny: [2, 99] },
      legendPity: -4,
    })!;
    expect(broken.legendFragments).toEqual({ halny: [2] });
    expect(broken.legendPity).toBe(0);
    expect(broken.xp).toBe(state.xp);
  });
});

it('nie traci fragmentu ani NOX po błędzie zapisu wymiany', async () => {
  const m = new MetaManager(createStarterMetaState());
  m.debugAddData(100);
  m.debugGiveLegendFragments('grawiton', 1);
  const before = m.serialize();
  await expect(
    m.saveLegendExchange('grawiton', 'cisza', async () => {
      throw new Error('offline');
    }),
  ).rejects.toThrow('offline');
  expect(m.serialize()).toEqual(before);
  const index = await m.saveLegendExchange(
    'grawiton',
    'cisza',
    async (draft) => {
      expect(draft.legendFragmentsOf('cisza')).toEqual([0]);
      expect(m.serialize()).toEqual(before);
    },
  );
  expect(index).toBe(0);
  expect(m.legendFragmentsOf('grawiton')).toEqual([]);
});
