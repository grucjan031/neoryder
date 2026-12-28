import { describe, expect, it } from 'vitest';
import { Scene } from 'three';
import { EventBus } from '../../src/core/events';
import { advanceIdleClock, startIdleClock } from '../../src/core/idleClock';
import { GameLoop } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import type { GearItem } from '../../src/core/metaTypes';
import { achievementDefinitions } from '../../src/progression/achievementsSchema';
import {
  hideoutIncome,
  hideoutUpgrades,
  settleHideout,
} from '../../src/progression/hideout';
import { loadImplantDefinitions } from '../../src/progression/implants';
import missionTimes from '../../docs/bot-misje.json';
import { typicalSummary } from '../../src/balance/metaSim';
import {
  computeRunRewards,
  defaultMetaRules,
  MetaManager,
} from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import {
  isEarlyDeathRun,
  rollRunRewardCards,
  runRewardsConfig,
} from '../../src/progression/runRewardCards';
import { RunEconomy } from '../../src/progression/runEconomy';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { moduleDefinitions } from '../../src/progression/moduleSchema';
import { RunScene } from '../../src/scenes/run';
import { CommandRegistry } from '../../src/ui/debugCommands';
import {
  endlessProfiles,
  endlessRewardRooms,
  endlessWaveData,
} from '../../src/world/endless';
import { RunManager } from '../../src/world/run';
import { kuroganeSector } from '../../src/world/sectors';
import { speedrun } from '../../src/world/speedrun';

const HOUR_MS = 3_600_000;

describe('audyt ekonomii — poprawki błędów', () => {
  it('RunEconomy.maxHealth, sklep i odpoczynek uwzględniają sprzęt EQ2 i implanty', () => {
    const bus = new EventBus();
    const defs = loadImplantDefinitions([
      {
        id: 'hp20',
        name: 'HP +20',
        rarity: 'common',
        tags: [],
        modifiers: [{ stat: 'maxHealth', type: 'flat', value: 20 }],
      },
    ]);
    const sparkGear: GearItem[] = [
      {
        uid: 'g1',
        defId: 'spark_weave',
        rarity: 5,
        affixes: [],
        locked: false,
      },
      { uid: 'g2', defId: 'spark_core', rarity: 5, affixes: [], locked: false },
    ];
    // spark_weave V (+7% HP) + 2 części zestawu spark (+4% HP) => 100 * 1.11 = 111 HP
    const makeRun = (type: 'shop' | 'rest') => {
      const run = new RunManager(bus, {
        sector: kuroganeSector,
        generateMap: () => ({
          sectorId: 'kurogane',
          layers: [
            [{ id: 'n1', layer: 1, index: 0, type, next: ['boss'] }],
            [{ id: 'boss', layer: 2, index: 0, type: 'boss', next: [] }],
          ],
        }),
      });
      run.newRun('eq2-heal', 'classic', { gear: sparkGear });
      expect(run.state.hp).toBeCloseTo(111);
      run.selectNode('n1');
      run.completeRoom({ hp: 102 });
      const economy = new RunEconomy(run, bus, kuroganeSector, defs);
      return { run, economy };
    };

    const shop = makeRun('shop');
    expect(shop.economy.maxHealth()).toBeCloseTo(111);
    expect(shop.economy.healAmount()).toBe(9);
    shop.run.addCredits(200);
    // Wcześniej (przy 102 >= 100) sklep odmawiał leczenia mimo brakujących 9 HP.
    expect(shop.economy.buy('heal')).toBe(true);
    expect(shop.run.state.hp).toBeCloseTo(111);
    expect(shop.economy.buy('heal')).toBe(false);

    // Implant +20 flat przy aktywnym sprzęcie EQ2 (+11%): 120 * 1.11 = 133.2 HP.
    expect(shop.economy.addDebugImplant('hp20')).toBe(true);
    expect(shop.economy.maxHealth()).toBeCloseTo(133.2);
    expect(shop.run.state.hp).toBeCloseTo(133.2);

    const rest = makeRun('rest');
    rest.run.setHp(80, 111);
    expect(rest.economy.rest('heal')).toBe(true);
    // 80 + 111 * 0.4 = 124.4 -> przycięte do 111, a nie do 100.
    expect(rest.run.state.hp).toBeCloseTo(111);
  });

  it('RunScene nalicza Kredyty za zabójstwa sojuszników i drona, a pomija zabójstwa bez źródła', async () => {
    const bus = new EventBus();
    const store = createMemorySaveStore();
    const scene = new RunScene({
      params: new URLSearchParams('scene=run&seed=ally-credits'),
      metaStore: store,
      screens: { show: () => {}, hide: () => {}, dispose: () => {} },
      save: {
        loadRun: async () => null,
        saveRun: async () => {},
        clearRun: async () => {},
      },
      createRoom: () => ({
        id: 'stub',
        init: () => {},
        step: () => {},
        render: () => {},
        dispose: () => {},
        clear: () => {},
        exportState: () => ({ hp: 100, energy: 100 }),
      }),
    });
    await scene.init(
      {
        bus,
        rng: new Rng('ally-credits'),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning: structuredClone(tuning),
        debug: false,
        commands: new CommandRegistry(),
      },
      new Scene(),
    );
    try {
      bus.emit('entity_spawned', { id: 1, kind: 'player' });
      bus.emit('entity_spawned', { id: 2, kind: 'ally:szron' });
      bus.emit('entity_spawned', { id: 3, kind: 'allyDrone' });
      bus.emit('entity_spawned', { id: 10, kind: 'assaulter' });
      bus.emit('entity_spawned', { id: 11, kind: 'assaulter' });
      bus.emit('entity_spawned', { id: 12, kind: 'assaulter' });
      bus.emit('entity_spawned', { id: 13, kind: 'assaulter' });

      const credits = () =>
        (scene.query('runState') as { credits: number }).credits;
      bus.emit('enemy_killed', { id: 10, killer: 1, tags: ['#gun'] });
      const afterPlayer = credits();
      expect(afterPlayer).toBeGreaterThan(0);

      bus.emit('enemy_killed', { id: 11, killer: 2, tags: ['#gun'] });
      expect(credits()).toBe(afterPlayer * 2);

      bus.emit('enemy_killed', { id: 12, killer: 3, tags: ['#gun'] });
      expect(credits()).toBe(afterPlayer * 3);

      bus.emit('enemy_killed', { id: 13, killer: null, tags: [] });
      expect(credits()).toBe(afterPlayer * 3);
    } finally {
      scene.dispose();
    }
  });

  it('idleClock i settleHideout egzekwują łączny limit 8 h nieobecności nawet po wielu przerwach', () => {
    const rules = {
      playGapMs: hideoutUpgrades.clock.playGapS * 1000,
      awayCapMs: hideoutUpgrades.income.awayCapH * HOUR_MS,
    };
    let clock = startIdleClock(0);
    // Pięć 30-godzinnych przerw bez wejścia do kryjówki nie może dać więcej niż 8 h.
    for (let day = 1; day <= 5; day += 1)
      clock = advanceIdleClock(clock, day * 30 * HOUR_MS, rules);
    expect(clock.awayMs).toBe(8 * HOUR_MS);

    const state = { tiers: { hackers: 1 }, carry: 0, earned: 0 };
    const capped = settleHideout(state, { playMs: 0, awayMs: 100 * HOUR_MS });
    expect(capped.awayMs).toBe(8 * HOUR_MS);
    expect(capped.total).toBe(Math.floor(hideoutIncome(state).away * 8));
  });

  it('claimRunRewardCard przyznaje naszywkę poziom-10 przy awansie kartą XP', () => {
    const bus = new EventBus();
    const unlocked: string[] = [];
    bus.on('achievement_unlocked', ({ id }) => unlocked.push(id));
    const meta = new MetaManager(createStarterMetaState(), bus);
    const xpTo10 = defaultMetaRules.progression.levels.xpToNext
      .slice(0, 9)
      .reduce((sum, n) => sum + n, 0);
    meta.debugAddXp(xpTo10 - 50);
    expect(meta.level).toBe(9);
    const raw = meta.serialize();
    raw.pendingRewardChoice = {
      runId: 'r:1',
      cards: [{ id: 'xp:stock0', kind: 'xp', amount: 120 }],
    };
    const loaded = MetaManager.restore(raw, bus);
    const dataBefore = loaded.state.data;
    loaded.claimRunRewardCard('r:1', 'xp:stock0');
    expect(loaded.level).toBe(10);
    expect(loaded.hasAchievement('poziom-10')).toBe(true);
    expect(unlocked).toContain('poziom-10');
    expect(loaded.state.data).toBe(
      dataBefore + (achievementDefinitions.get('poziom-10')?.reward.data ?? 0),
    );
  });

  it('buyHideoutUpgrade zalicza naszywkę pierwszy-zakup', () => {
    const meta = new MetaManager(createStarterMetaState());
    meta.debugAddData(100);
    expect(meta.hasAchievement('pierwszy-zakup')).toBe(false);
    meta.buyHideoutUpgrade('hackers');
    expect(meta.hasAchievement('pierwszy-zakup')).toBe(true);
  });

  it('recordSpeedrun wypłaca pełne skumulowane progi medali i waliduje dane wejściowe', () => {
    const id = 'm01-maszty';
    const t = speedrun.missions[id]!;
    const date = '2026-12-28T00:00:00.000Z';

    // Bezpośrednie złoto daje od razu 10 + 20 + 50 = 80 NOX (jak Brąz -> Srebro -> Złoto).
    const directGold = new MetaManager(createStarterMetaState());
    const rGold = directGold.recordSpeedrun(id, t.gold, date);
    expect(rGold.reward).toEqual({ data: 80 });
    expect(directGold.state.data).toBe(80);
    expect(directGold.recordSpeedrun(id, t.gold - 5, date).reward).toBeNull();

    // Bezpośrednie srebro = 30 NOX, późniejsze złoto = +50 NOX (łącznie 80).
    const silverThenGold = new MetaManager(createStarterMetaState());
    expect(silverThenGold.recordSpeedrun(id, t.silver, date).reward).toEqual({
      data: 30,
    });
    expect(silverThenGold.recordSpeedrun(id, t.gold, date).reward).toEqual({
      data: 50,
    });
    expect(silverThenGold.state.data).toBe(80);

    // Brąz -> złoto: 10 + 70 = 80 NOX.
    const bronzeThenGold = new MetaManager(createStarterMetaState());
    expect(bronzeThenGold.recordSpeedrun(id, t.bronze, date).reward).toEqual({
      data: 10,
    });
    expect(bronzeThenGold.recordSpeedrun(id, t.gold, date).reward).toEqual({
      data: 70,
    });
    expect(bronzeThenGold.state.data).toBe(80);

    // Nieprawidłowy czas i nieznana misja są odrzucane.
    expect(() => directGold.recordSpeedrun(id, -1, date)).toThrow();
    expect(() => directGold.recordSpeedrun(id, Number.NaN, date)).toThrow();
    expect(() => directGold.recordSpeedrun('nie-ma', 10, date)).toThrow();
  });
});

describe('audyt ekonomii — spójność liczb po korekcie', () => {
  it('rozbudowa kryjówki ma rozsądny zwrot (< 60 h gry dla kompletu)', () => {
    const totalCost = hideoutUpgrades.facilities.reduce(
      (sum, f) => sum + f.tiers.reduce((s, t) => s + t.cost, 0),
      0,
    );
    const fullState = {
      tiers: Object.fromEntries(
        hideoutUpgrades.facilities.map((f) => [f.id, f.tiers.length]),
      ),
      carry: 0,
      earned: 0,
    };
    const rate = hideoutIncome(fullState).play;
    expect(totalCost / rate).toBeLessThan(60);
    expect(totalCost / rate).toBeGreaterThan(35);
  });

  it('osiągnięcie odbicie-mistrza (150 parowań) płaci więcej niż zwierciadlo (25 parowań)', () => {
    const hard =
      achievementDefinitions.get('odbicie-mistrza')!.reward.data ?? 0;
    const easy = achievementDefinitions.get('zwierciadlo')!.reward.data ?? 0;
    expect(hard).toBeGreaterThan(easy);
  });

  it('freeplay skaluje nagrody powyżej 10. fali aż do 30. fali', () => {
    const profile = endlessProfiles.get('freeplay')!;
    expect(endlessRewardRooms(10, profile)).toBe(2);
    expect(endlessRewardRooms(15, profile)).toBe(3);
    expect(endlessRewardRooms(30, profile)).toBe(6);
    expect(endlessRewardRooms(60, profile)).toBe(6);
  });

  it('freeplay płaci za każdą falę powyżej piątej, a Nieskończona strefa nie', () => {
    const profile = endlessProfiles.get('freeplay')!;
    expect(endlessWaveData(5, profile)).toBe(0);
    expect(endlessWaveData(6, profile)).toBe(2);
    expect(endlessWaveData(10, profile)).toBe(13);
    expect(endlessWaveData(30, profile)).toBe(150);
    expect(endlessWaveData(30, endlessProfiles.get('endless')!)).toBe(0);
    const pay = (bonusData?: number) => {
      const meta = new MetaManager(createStarterMetaState());
      return meta.applyRun(
        {
          outcome: 'death',
          seed: 'fala-30',
          loadoutId: 'custom',
          elapsedS: 1700,
          kills: 0,
          roomsCleared: 6,
          elitesCleared: 0,
          threatLevel: 0,
          layerReached: 30,
          implants: [],
          damage: { melee: 0, power: 0, gun: 0, other: 0 },
          ...(bonusData === undefined ? {} : { bonusData }),
        },
        'fala-30',
      ).rewards.data;
    };
    expect(pay(150) - pay()).toBe(150);
  });

  it('szybka śmierć w pierwszym pokoju nie płaci lepiej niż wygrany run', () => {
    const { earlyDeathData, earlyDeathZeroKillData } = runRewardsConfig.scaling;
    // Najkrótsza realna próba z jednym zabójstwem: ok. 30 s z wczytaniem.
    expect(earlyDeathData * 120).toBeLessThan(700);
    expect(earlyDeathZeroKillData).toBe(0);
  });

  it('powtarzanie żadnej misji nie zarabia szybciej niż wygrany run', () => {
    const { rewards } = defaultMetaRules.progression;
    // Najskromniejsza karta NOX za wygraną, bez premii za elity i bez rozbiórki sprzętu.
    const noxCard = runRewardsConfig.stock.find(
      (s) => s.kind === 'data',
    )!.amount;
    for (const entry of defaultMetaRules.threat) {
      const win = typicalSummary(
        { name: 'Zwycięstwo', outcome: 'victory', layer: 8 },
        entry.level,
      );
      const winRate =
        (computeRunRewards(win, entry, rewards).data +
          noxCard * entry.rewardMult) /
        win.elapsedS;
      for (const run of missionTimes.normal) {
        if (!run.success) continue;
        // Czas bota ×1,5 plus 30 s wczytania i odprawy; 6 zabójstw na minutę.
        const seconds = run.time * 1.5 + 30;
        const repeat =
          computeRunRewards(
            {
              outcome: 'victory',
              roomsCleared: 0,
              elitesCleared: 0,
              kills: Math.round(run.time / 10),
            },
            entry,
            rewards,
          ).data * runRewardsConfig.missionRepeatMult;
        expect(
          repeat / seconds,
          `${run.id} na Z${entry.level}`,
        ).toBeLessThanOrEqual(winRate);
      }
    }
  });

  it('Kurogane daje wystarczająco kredytów na zakup Rare w sklepie na Warstwie 3', () => {
    const econ = kuroganeSector.economy!;
    const l1 = kuroganeSector.threat!.base.combat!;
    const l2 = l1 + kuroganeSector.threat!.perLayer.combat!;
    const beforeL3Shop = Math.round((l1 + l2) * econ.creditsPerThreat);
    expect(beforeL3Shop).toBeGreaterThanOrEqual(econ.shopPrices.rare);
  });
});

describe('skalowanie dropów za run (głębokość, elity, zagrożenie, wczesna śmierć)', () => {
  const starterUnlocks = createStarterMetaState().unlocks;
  const allUnlocks = [
    ...starterUnlocks,
    ...[...weaponDefinitions.keys()].map((id) => `weapon:${id}`),
    ...[...moduleDefinitions.keys()].map((id) => `module:${id}`),
  ];

  it('odpadnięcie na 1. warstwie (0 pokoi) daje tylko drobne NOX bez kart dropu i bez nabijania litości', () => {
    const meta = new MetaManager(createStarterMetaState());
    expect(isEarlyDeathRun({ outcome: 'death', roomsCleared: 0 })).toBe(true);
    expect(isEarlyDeathRun({ outcome: 'death', roomsCleared: 1 })).toBe(false);
    expect(isEarlyDeathRun({ outcome: 'victory', roomsCleared: 0 })).toBe(
      false,
    );

    const resZeroKills = meta.applyRun(
      {
        outcome: 'death',
        seed: 'early-0',
        loadoutId: 'custom',
        elapsedS: 15,
        kills: 0,
        roomsCleared: 0,
        elitesCleared: 0,
        threatLevel: 0,
        layerReached: 1,
        implants: [],
        damage: { melee: 0, power: 0, gun: 0, other: 0 },
      },
      'early:0',
    );
    expect(resZeroKills.rewards.data).toBe(
      runRewardsConfig.scaling.earlyDeathZeroKillData,
    );
    expect(meta.pendingRewardChoice).toBeNull();
    expect(meta.state.gear?.pity ?? 0).toBe(0);
    expect(meta.state.legendPity ?? 0).toBe(0);

    const resWithKills = meta.applyRun(
      {
        outcome: 'death',
        seed: 'early-k',
        loadoutId: 'custom',
        elapsedS: 45,
        kills: 3,
        roomsCleared: 0,
        elitesCleared: 0,
        threatLevel: 0,
        layerReached: 1,
        implants: [],
        damage: { melee: 0, power: 0, gun: 100, other: 0 },
      },
      'early:1',
    );
    expect(resWithKills.rewards.data).toBe(
      runRewardsConfig.scaling.earlyDeathData,
    );
    expect(meta.pendingRewardChoice).toBeNull();
  });

  it('kwoty zapasu (NOX/XP) rosną z głębokością runu, pokonanymi elitami i poziomem zagrożenia', () => {
    const stockNox = (over: {
      outcome: 'victory' | 'death';
      roomsCleared: number;
      elitesCleared: number;
      rewardMult: number;
    }) => {
      const cards = rollRunRewardCards(
        { unlocks: allUnlocks, ...over },
        new Rng('depth-nox'),
      );
      const dataCard = cards.find((c) => c.kind === 'data');
      expect(dataCard).toBeDefined();
      return dataCard!.kind === 'data' ? dataCard!.amount : 0;
    };

    const l2 = stockNox({
      outcome: 'death',
      roomsCleared: 1,
      elitesCleared: 0,
      rewardMult: 1,
    });
    const l5 = stockNox({
      outcome: 'death',
      roomsCleared: 4,
      elitesCleared: 0,
      rewardMult: 1,
    });
    const l5Elite = stockNox({
      outcome: 'death',
      roomsCleared: 4,
      elitesCleared: 1,
      rewardMult: 1,
    });
    const l7Boss2Elites = stockNox({
      outcome: 'death',
      roomsCleared: 7,
      elitesCleared: 2,
      rewardMult: 1,
    });
    const win0 = stockNox({
      outcome: 'victory',
      roomsCleared: 8,
      elitesCleared: 0,
      rewardMult: 1,
    });
    const win2 = stockNox({
      outcome: 'victory',
      roomsCleared: 8,
      elitesCleared: 2,
      rewardMult: 1,
    });
    const win2Threat10 = stockNox({
      outcome: 'victory',
      roomsCleared: 8,
      elitesCleared: 2,
      rewardMult: 2.5,
    });

    expect(l2).toBeLessThan(l5);
    expect(l5).toBeLessThan(l5Elite);
    expect(l5Elite).toBeLessThan(l7Boss2Elites);
    expect(win0).toBeLessThan(win2);
    expect(win2).toBeLessThan(win2Threat10);
  });

  it('płytka porażka (1-2 pokoje) nie dropi broni z dropu, fragmentów legendy ani sprzętu EQ2 poziomu III+', () => {
    for (let i = 0; i < 300; i += 1) {
      const cards = rollRunRewardCards(
        {
          unlocks: starterUnlocks,
          outcome: 'death',
          rewardMult: 2.5,
          roomsCleared: i % 2 === 0 ? 1 : 2,
          elitesCleared: 0,
          gear: { pity: 2 },
          legend: { fragments: {}, pity: 25 },
        },
        new Rng(`shallow-${i}`),
      );
      expect(cards.some((c) => c.kind === 'weapon')).toBe(false);
      expect(cards.some((c) => c.kind === 'legendFragment')).toBe(false);
      const gear = cards.find((c) => c.kind === 'gear');
      if (gear && gear.kind === 'gear')
        expect(gear.item.rarity).toBeLessThanOrEqual(2);
    }
  });

  it('wyższe zagrożenie i elity podnoszą średnią rzadkość EQ2 oraz szansę na fragment legendy', () => {
    const avgGearRarity = (rewardMult: number, elitesCleared: number) => {
      let sum = 0;
      let count = 0;
      for (let i = 0; i < 1500; i += 1) {
        const cards = rollRunRewardCards(
          {
            unlocks: allUnlocks,
            outcome: 'victory',
            rewardMult,
            roomsCleared: 8,
            elitesCleared,
            gear: { pity: 2 },
          },
          new Rng(`g-${i}`),
        );
        const gear = cards.find((c) => c.kind === 'gear');
        if (gear && gear.kind === 'gear') {
          sum += gear.item.rarity;
          count += 1;
        }
      }
      return sum / count;
    };
    const t0NoElite = avgGearRarity(1, 0);
    const t0TwoElites = avgGearRarity(1, 2);
    const t10TwoElites = avgGearRarity(2.5, 2);
    expect(t0TwoElites).toBeGreaterThan(t0NoElite + 0.15);
    expect(t10TwoElites).toBeGreaterThan(t0TwoElites + 0.35);

    const countLegends = (rewardMult: number, elitesCleared: number) => {
      let hits = 0;
      for (let i = 0; i < 1500; i += 1) {
        const cards = rollRunRewardCards(
          {
            unlocks: allUnlocks,
            outcome: 'victory',
            rewardMult,
            roomsCleared: 8,
            elitesCleared,
            legend: { fragments: {}, pity: 0 },
          },
          new Rng(`l-${i}`),
        );
        if (cards.some((c) => c.kind === 'legendFragment')) hits += 1;
      }
      return hits;
    };
    const lBase = countLegends(1, 0);
    const lElites = countLegends(1, 2);
    const lThreatElites = countLegends(2.5, 2);
    expect(lElites).toBeGreaterThan(lBase * 1.5);
    expect(lThreatElites).toBeGreaterThan(lElites * 1.3);
  });
});
