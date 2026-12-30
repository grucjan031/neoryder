import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore, SAVE_VERSION } from '../../src/core/save';
import type { RunSummary } from '../../src/core/runTypes';
import type { RewardCard } from '../../src/core/metaTypes';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { MetaManager } from '../../src/progression/meta';
import {
  loadMetaManagerStrict,
  saveMetaManager,
} from '../../src/progression/metaSave';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { moduleDefinitions } from '../../src/progression/moduleSchema';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  claimRewardCard,
  dropWeaponPool,
  modulePool,
  rewardStage,
  rollRunRewardCards,
  rollRunRewardChoice,
  runRewardsConfig,
  runRewardsConfigSchema,
  type RewardRollState,
} from '../../src/progression/runRewardCards';
import { unlockDefinitions } from '../../src/progression/unlocksSchema';

const DROPS = ['acrX', 'm260', 'qbz195', 'svd30'];

const state = (
  unlocks: readonly string[],
  extra: Partial<RewardRollState> = {},
): RewardRollState => ({
  unlocks,
  outcome: 'victory',
  rewardMult: 1,
  ...extra,
});

const starterUnlocks = createStarterMetaState().unlocks;
const everything = [
  ...starterUnlocks,
  ...[...weaponDefinitions.keys()].map((id) => `weapon:${id}`),
  ...[...moduleDefinitions.keys()].map((id) => `module:${id}`),
];

function summary(seed: string, over: Partial<RunSummary> = {}): RunSummary {
  return {
    outcome: 'victory',
    seed,
    loadoutId: 'custom',
    elapsedS: 120,
    kills: 10,
    roomsCleared: 3,
    elitesCleared: 0,
    threatLevel: 0,
    layerReached: 2,
    implants: [],
    damage: { melee: 0, power: 0, gun: 0, other: 0 },
    ...over,
  };
}

describe('losowanie kart nagrody po runie', () => {
  it('jest deterministyczne dla tego samego seeda i stanu', () => {
    const a = rollRunRewardCards(
      state(starterUnlocks),
      new Rng('seed').fork('x'),
    );
    const b = rollRunRewardCards(
      state(starterUnlocks),
      new Rng('seed').fork('x'),
    );
    expect(a).toEqual(b);
    expect(a).toHaveLength(3);
  });

  it('nie powtarza kart w jednym wyborze i bierze najwyżej jedną broń', () => {
    for (let i = 0; i < 200; i += 1) {
      const cards = rollRunRewardCards(
        state(starterUnlocks),
        new Rng(`seed-${i}`),
      );
      expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
      expect(
        cards.filter((card) => card.kind === 'weapon').length,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('układa karty wg ważności: broń, dodatek, zapas', () => {
    const order = ['weapon', 'module', 'xp', 'xp'];
    const rank = (kind: string) => order.indexOf(kind === 'data' ? 'xp' : kind);
    for (let i = 0; i < 100; i += 1) {
      const kinds = rollRunRewardCards(
        state(starterUnlocks),
        new Rng(`order-${i}`),
      ).map((card) => rank(card.kind));
      expect(kinds).toEqual([...kinds].sort((x, y) => x - y));
    }
  });

  it('broń pochodzi tylko z dropu i tylko nieposiadana', () => {
    expect(dropWeaponPool(starterUnlocks)).toEqual(DROPS);
    expect(dropWeaponPool([...starterUnlocks, 'weapon:svd30'])).toEqual(
      DROPS.filter((id) => id !== 'svd30'),
    );
    const seen = new Set<string>();
    for (let i = 0; i < 200; i += 1)
      for (const card of rollRunRewardCards(
        state([...starterUnlocks, 'weapon:svd30']),
        new Rng(`w-${i}`),
      ))
        if (card.kind === 'weapon') seen.add(card.weaponId);
    expect(seen.size).toBeGreaterThan(0);
    expect(seen.has('svd30')).toBe(false);
    for (const id of seen) expect(DROPS).toContain(id);
  });

  it('dodatek tylko zgodny z posiadaną bronią i nieodblokowany', () => {
    const pool = modulePool(starterUnlocks);
    expect(pool.size).toBeGreaterThan(0);
    for (const [moduleId, fits] of pool) {
      const module = moduleDefinitions.get(moduleId)!;
      expect(fits.length).toBeGreaterThan(0);
      for (const weaponId of fits) {
        expect(starterUnlocks).toContain(`weapon:${weaponId}`);
        const kind = weaponDefinitions.get(weaponId)!.fireMode;
        expect(
          module.weaponKinds === undefined || module.weaponKinds.includes(kind),
        ).toBe(true);
      }
    }
    const unlocked = [...pool.keys()][0]!;
    expect(
      modulePool([...starterUnlocks, `module:${unlocked}`]).has(unlocked),
    ).toBe(false);
    expect(modulePool([]).size).toBe(0);
  });

  it('karta dodatku wskazuje broń, do której pasuje', () => {
    for (let i = 0; i < 50; i += 1)
      for (const card of rollRunRewardCards(
        state(starterUnlocks),
        new Rng(`m-${i}`),
      ))
        if (card.kind === 'module') {
          expect(card.fits.length).toBeGreaterThan(0);
          expect(modulePool(starterUnlocks).get(card.moduleId)).toEqual(
            card.fits,
          );
        }
  });

  it('przy pustej puli daje NOX i większą kartę XP z kwotami z danych i mnożnikiem zagrożenia', () => {
    const cards = rollRunRewardCards(
      state(everything, { rewardMult: 1.3 }),
      new Rng('empty'),
    );
    // Karta +120 XP obok +180 XP nie jest wyborem, więc znika.
    expect(cards.map((card) => card.kind)).toEqual(['data', 'xp']);
    const [data, xp] = cards as [
      Extract<RewardCard, { kind: 'data' }>,
      Extract<RewardCard, { kind: 'xp' }>,
    ];
    expect(xp.amount).toBe(Math.round(runRewardsConfig.stock[2]!.amount * 1.3));
    expect(data.amount).toBe(
      Math.round(runRewardsConfig.stock[1]!.amount * 1.3),
    );
    expect(runRewardsConfig.stock[0]).toMatchObject({
      kind: 'xp',
      amount: 120,
    });
    expect(runRewardsConfig.stock[1]).toMatchObject({
      kind: 'data',
      amount: 90,
    });
    expect(runRewardsConfig.stock[2]).toMatchObject({
      kind: 'xp',
      amount: 180,
    });
  });

  it('po śmierci kwoty zapasu są mnożone przez deathStockMult', () => {
    const win = rollRunRewardCards(state(everything), new Rng('d'));
    const death = rollRunRewardCards(
      state(everything, { outcome: 'death' }),
      new Rng('d'),
    );
    expect(runRewardsConfig.deathStockMult).toBe(0.5);
    win.forEach((card, i) => {
      const other = death[i]!;
      if (card.kind === 'xp' || card.kind === 'data')
        expect(other).toMatchObject({ amount: Math.round(card.amount * 0.5) });
    });
  });

  it('uzupełnia zapasem, gdy pula ma mniej niż trzy elementy', () => {
    // Brak dodatków pasujących do broni: tylko 4 bronie z dropu (najwyżej jedna na wybór).
    const noModules = state([`weapon:blaster`], {});
    const cards = rollRunRewardCards(noModules, new Rng('few'), {
      ...runRewardsConfig,
      weights: { weapon: 1, module: 0 },
    });
    expect(cards.map((c) => c.kind)).toEqual(['weapon', 'xp', 'data']);
  });

  it('konfiguracja przechodzi walidację zod i odrzuca śmieci', () => {
    expect(runRewardsConfig.cardCount).toBe(3);
    expect(runRewardsConfig.weights).toEqual({ weapon: 1, module: 2 });
    expect(() =>
      runRewardsConfigSchema.parse({ ...runRewardsConfig, stock: [] }),
    ).toThrow();
    expect(() =>
      runRewardsConfigSchema.parse({ ...runRewardsConfig, extra: 1 }),
    ).toThrow();
  });

  it('claimRewardCard opisuje skutek każdego rodzaju karty', () => {
    expect(
      claimRewardCard({ id: 'a', kind: 'weapon', weaponId: 'svd30' }),
    ).toEqual({ unlock: 'weapon:svd30' });
    expect(
      claimRewardCard({ id: 'b', kind: 'module', moduleId: 'holo', fits: [] }),
    ).toEqual({ unlock: 'module:holo' });
    expect(claimRewardCard({ id: 'c', kind: 'xp', amount: 5 })).toEqual({
      xp: 5,
    });
    expect(claimRewardCard({ id: 'd', kind: 'data', amount: 7 })).toEqual({
      data: 7,
    });
  });
});

describe('nagroda po runie w MetaManager', () => {
  it('applyRun losuje karty i zapisuje je w pendingRewardChoice', () => {
    const meta = new MetaManager(createStarterMetaState());
    const runId = 'seed-a:1';
    meta.applyRun(summary('seed-a'), runId);
    const pending = meta.pendingRewardChoice!;
    expect(pending.runId).toBe(runId);
    expect(pending.cards).toHaveLength(3);
    // ten sam run (seed + runId) i ten sam stan: te same karty
    const again = new MetaManager(createStarterMetaState());
    again.applyRun(summary('seed-a'), runId);
    expect(again.pendingRewardChoice).toEqual(pending);
  });

  it('daje wybór po śmierci, a po misji fabularnej nie', () => {
    const death = new MetaManager(createStarterMetaState());
    death.applyRun(summary('s', { outcome: 'death' }), 's:1');
    expect(death.pendingRewardChoice?.cards).toHaveLength(3);
    const mission = new MetaManager(createStarterMetaState());
    mission.applyRun(summary('s', { missionId: 'm1-podwojny-pasek' }), 's:2');
    expect(mission.pendingRewardChoice).toBeNull();
  });

  it('nie nadpisuje nieodebranego wyboru kolejnym runem', () => {
    const meta = new MetaManager(createStarterMetaState());
    meta.applyRun(summary('one'), 'one:1');
    const first = meta.pendingRewardChoice;
    meta.applyRun(summary('two'), 'two:2');
    expect(meta.pendingRewardChoice).toEqual(first);
  });

  it('claim dodaje broń/dodatek do odblokowań, XP i Dane do walut; jest idempotentny', () => {
    const events = new EventBus();
    const claimed: string[] = [];
    events.on('reward_card_claimed', ({ card }) => claimed.push(card.id));
    for (const kind of ['weapon', 'module', 'xp', 'data'] as const) {
      const meta = new MetaManager(createStarterMetaState(), events);
      meta.applyRun(summary('k'), 'k:1');
      const pending = {
        runId: 'k:1',
        cards: [
          { id: 'weapon:svd30', kind: 'weapon', weaponId: 'svd30' },
          {
            id: 'module:holo',
            kind: 'module',
            moduleId: 'holo',
            fits: ['blaster'],
          },
          { id: 'xp:stock0', kind: 'xp', amount: 50 },
          { id: 'data:stock1', kind: 'data', amount: 40 },
        ] satisfies RewardCard[],
      };
      const raw = meta.serialize();
      raw.pendingRewardChoice = pending;
      const loaded = MetaManager.restore(raw, events);
      const before = loaded.state;
      const card = pending.cards.find((c) => c.kind === kind)!;
      expect(loaded.claimRunRewardCard('k:1', card.id)).toMatchObject({ kind });
      const after = loaded.state;
      expect(after.pendingRewardChoice).toBeNull();
      if (kind === 'weapon') expect(after.unlocks).toContain('weapon:svd30');
      if (kind === 'module') expect(after.unlocks).toContain('module:holo');
      expect(after.xp - before.xp).toBe(kind === 'xp' ? 50 : 0);
      expect(after.data - before.data).toBe(kind === 'data' ? 40 : 0);
      // drugie odebranie nic nie zmienia
      expect(loaded.claimRunRewardCard('k:1', card.id)).toBeNull();
      expect(loaded.state).toEqual(after);
    }
    expect(claimed).toEqual([
      'weapon:svd30',
      'module:holo',
      'xp:stock0',
      'data:stock1',
    ]);
  });

  it('odrzuca nieznaną kartę i obcy runId', () => {
    const meta = new MetaManager(createStarterMetaState());
    meta.applyRun(summary('x'), 'x:1');
    expect(() => meta.claimRunRewardCard('x:1', 'nie-ma')).toThrow();
    expect(
      meta.claimRunRewardCard('inny:2', meta.pendingRewardChoice!.cards[0]!.id),
    ).toBeNull();
    expect(meta.pendingRewardChoice).not.toBeNull();
  });

  it('broń z dropu nie jest do kupienia', () => {
    const meta = new MetaManager(createStarterMetaState());
    meta.debugAddData(100000);
    meta.debugAddData(2500000);
    meta.debugAddXp(100000);
    for (const id of DROPS)
      expect(() => meta.buyUnlock(`weapon:${id}`)).toThrow(/nagrody po runie/);
    expect(meta.state.unlocks).not.toContain('weapon:svd30');
  });

  it('wybór przetrwa zapis i odczyt', async () => {
    const store = createMemorySaveStore();
    const meta = new MetaManager(createStarterMetaState());
    meta.applyRun(summary('p'), 'p:1');
    await saveMetaManager(store, meta);
    const restored = await loadMetaManagerStrict(store);
    expect(restored.pendingRewardChoice).toEqual(meta.pendingRewardChoice);
  });

  it('uszkodzona nagroda w zapisie nie unieważnia reszty meta', () => {
    const raw = {
      ...createStarterMetaState(),
      xp: 77,
      pendingRewardChoice: {
        runId: 'a',
        cards: [{ id: 'z', kind: 'weapon', weaponId: 'nie-ma' }],
      },
    };
    const parsed = metaStateSchema.parse(raw);
    expect(parsed.xp).toBe(77);
    expect(parsed.pendingRewardChoice).toBeNull();
  });

  it('debugRollRewardChoice zastępuje czekający wybór', () => {
    const meta = new MetaManager(createStarterMetaState());
    const roll = meta.debugRollRewardChoice();
    expect(roll.cards).toHaveLength(3);
    expect(meta.pendingRewardChoice).toEqual(roll);
  });
});

describe('karta ekwipunku', () => {
  it('przy wykupionym warsztacie zajmuje miejsce XP, a karta NOX zostaje w wyborze', () => {
    const config = { ...runRewardsConfig, gearChance: 1 };
    for (let seed = 0; seed < 50; seed += 1) {
      const kinds = rollRunRewardCards(
        {
          unlocks: everything,
          outcome: 'victory',
          rewardMult: 1,
          gear: { pity: 0 },
        },
        new Rng('ekwipunek:' + seed),
        config,
      ).map((card) => card.kind);
      expect(kinds.filter((kind) => kind === 'gear')).toHaveLength(1);
      expect(kinds.filter((kind) => kind === 'data')).toHaveLength(1);
    }
  });
});

describe('wersja zapisu', () => {
  it('SAVE_VERSION to 16 (v16 implanty, v14 ekwipunek, v13 nowe talenty, v12 poziomy spelli, migracje v8 -> v9 i v9 -> v10 są w reliability.test.ts, v10 -> v11 w save.test.ts)', () => {
    expect(SAVE_VERSION).toBe(16);
  });
});

it('na najwyższym poziomie wybór nie zawiera bezużytecznych kart doświadczenia', () => {
  const roll = (extra: Partial<RewardRollState>) =>
    rollRunRewardCards(state(everything, extra), new Rng('max')).map(
      (card) => card.kind,
    );
  expect(roll({})).toEqual(['data', 'xp']);
  expect(roll({ maxLevel: true })).toEqual(['data']);
  // Przedmiot staje obok NOX, zamiast go wypierać.
  expect(roll({ maxLevel: true, gear: { pity: 99 } }).sort()).toEqual([
    'data',
    'gear',
  ]);
});

describe('stopnie kart i trudny run', () => {
  const seeds = Array.from({ length: 300 }, (_, i) => `s${i}`);

  it('stopień rośnie z etapem, zagrożeniem i elitami', () => {
    const death = (roomsCleared: number, rewardMult = 1) =>
      rewardStage(state([], { outcome: 'death', roomsCleared, rewardMult }));
    expect(death(1)).toBe(1);
    expect(death(6)).toBe(2);
    expect(rewardStage(state([]))).toBe(2);
    expect(rewardStage(state([], { rewardMult: 1.45 }))).toBe(3);
    expect(rewardStage(state([], { elitesCleared: 3 }))).toBe(3);
    expect(rewardStage(state([], { rewardMult: 2.2 }))).toBe(4);
    // Szybka śmierć na wysokim zagrożeniu dalej daje słaby łup.
    expect(death(1, 2.5)).toBe(1);
  });

  it('wyższy stopień: droższe dodatki, więcej zapasu, bez pospolitego sprzętu', () => {
    // Pełny arsenał bez dodatków: do wyboru są wszystkie dodatki, tanie i drogie.
    const armed = everything.filter((id) => !id.startsWith('module:'));
    const roll = (rewardMult: number) =>
      seeds.flatMap((seed) =>
        rollRunRewardCards(
          state(armed, { rewardMult, gear: { pity: 9 } }),
          new Rng(seed),
        ),
      );
    const cost = (cards: RewardCard[]) => {
      const list = cards.flatMap((card) =>
        card.kind === 'module'
          ? [unlockDefinitions.get(`module:${card.moduleId}`)?.cost.data ?? 0]
          : [],
      );
      return list.reduce((a, b) => a + b, 0) / list.length;
    };
    const easy = roll(1);
    const hard = roll(2.35);
    expect(cost(hard)).toBeGreaterThan(cost(easy) * 1.07);
    const common = (cards: RewardCard[]) =>
      cards.some((card) => card.kind === 'gear' && card.item.rarity === 1);
    expect(common(easy)).toBe(true);
    expect(common(hard)).toBe(false);
  });

  it('trudne zwycięstwo daje dwa różne zestawy, porażka i łatwy run jeden', () => {
    for (const seed of seeds.slice(0, 80)) {
      const hard = rollRunRewardChoice(
        state(starterUnlocks, {
          rewardMult: 1.75,
          gear: { pity: 0 },
          legend: { fragments: {}, pity: 99 },
        }),
        new Rng(seed),
      )!;
      expect(hard).toMatchObject({ round: 1, rounds: 2 });
      const [second] = hard.next!;
      const items = [...hard.cards, ...second!].flatMap((card) =>
        card.kind === 'weapon'
          ? [card.weaponId]
          : card.kind === 'module'
            ? [card.moduleId]
            : [],
      );
      expect(new Set(items).size).toBe(items.length);
      expect(second!.some((card) => card.kind === 'legendFragment')).toBe(
        false,
      );
    }
    const single = [
      state(starterUnlocks, { rewardMult: 1.6 }),
      state(starterUnlocks, {
        rewardMult: 2.5,
        outcome: 'death',
        roomsCleared: 7,
      }),
    ];
    for (const entry of single)
      expect(rollRunRewardChoice(entry, new Rng('x'))!.next).toBeUndefined();
  });

  it('po pierwszej karcie czeka drugi wybór, przetrwa zapis, a stara karta go nie odbierze', async () => {
    const meta = new MetaManager({
      ...createStarterMetaState(),
      threat: { max: 5, selected: 5 },
    });
    meta.applyRun(summary('hard', { threatLevel: 5 }), 'hard:1');
    const first = meta.pendingRewardChoice!;
    expect(first).toMatchObject({ round: 1, rounds: 2 });
    meta.claimRunRewardCard('hard:1', first.cards[0]!.id);
    const store = createMemorySaveStore();
    await saveMetaManager(store, meta);
    const loaded = await loadMetaManagerStrict(store);
    const second = loaded.pendingRewardChoice!;
    expect(second).toMatchObject({ runId: 'hard:1', round: 2, rounds: 2 });
    expect(second.cards).toEqual(first.next![0]);
    expect(() =>
      loaded.claimRunRewardCard('hard:1', first.cards[0]!.id),
    ).toThrow();
    loaded.claimRunRewardCard('hard:1', second.cards[0]!.id);
    expect(loaded.pendingRewardChoice).toBeNull();
    expect(loaded.claimRunRewardCard('hard:1', second.cards[0]!.id)).toBeNull();
  });
});
