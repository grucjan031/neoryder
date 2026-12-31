import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Scene as ThreeScene } from 'three';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore, SAVE_VERSION } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { enemySchema } from '../../src/enemies/enemySchema';
import type { EnemyDefinition } from '../../src/enemies/enemySchema';
import { enemyDefinitions } from '../../src/enemies/registry';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { repairMetaState } from '../../src/progression/metaRepair';
import { scenes } from '../../src/scenes';
import { RematchScene } from '../../src/scenes/rematch';
import { latestDeathReport } from '../../src/combat/damage/damageLog';
import { CommandRegistry } from '../../src/ui/debugCommands';
import {
  conditionCooldownMult,
  highestRematchTier,
  parseRematchCondition,
  rematchBoss,
  rematchRules,
  rematchSchema,
  rematchUnlocked,
  REMATCH_TIERS,
} from '../../src/world/rematch';
import { roomDefinitions } from '../../src/world/rooms';
import rules from '../../src/data/modes/rematch.json';

const BOSSES = rematchRules.bosses.map((boss) => boss.enemy);
const base = (id: string): EnemyDefinition => enemyDefinitions.get(id)!;
const patterns = (definition: EnemyDefinition) =>
  definition.boss!.phases.map((phase) => phase.patterns);
/** Wszystko, co składa się na zapowiedź i moment trafienia. */
const timing = (pattern: object) =>
  JSON.stringify(
    ['kind', 'telegraphS', 'strikeS', 'vanishS', 'warnS', 'lockS', 'hits'].map(
      (key) => Reflect.get(pattern, key),
    ),
  );

describe('rewanże: dane i łatki', () => {
  it('sześciu bossów w ustalonej kolejności, każdy na swojej mapie', () => {
    expect(rematchRules.bosses.map((boss) => boss.room)).toEqual([
      'boss2',
      'boss1',
      'boss3',
      'boss4',
      'boss5',
      'boss6',
    ]);
    for (const { enemy, room } of rematchRules.bosses)
      expect(roomDefinitions.get(room)?.bossEnemy).toBe(enemy);
    expect(rematchRules.threatLevel).toBe(3);
  });

  it('zdrowie ponad ×1,25 nie przechodzi schematu', () => {
    const bad = structuredClone(rules);
    bad.tiers['3'].healthMult = 1.3;
    expect(rematchSchema.safeParse(bad).success).toBe(false);
  });

  it.each(BOSSES.flatMap((id) => REMATCH_TIERS.map((tier) => [id, tier])))(
    '%s, stopień %s: schemat, zapowiedzi bez zmian i limit zdrowia',
    (id, tier) => {
      const before = structuredClone(base(id!));
      const after = rematchBoss(base(id!), tier as '1');
      expect(() => enemySchema.parse(after)).not.toThrow();
      // Łatki pracują na kopii: dane runu zostają nietknięte.
      expect(base(id!)).toEqual(before);
      expect(after.maxHealth / before.maxHealth).toBeGreaterThanOrEqual(1);
      expect(after.maxHealth / before.maxHealth).toBeLessThanOrEqual(1.25);
      expect(after.telegraphS).toBe(before.telegraphS);
      expect(after.damage).toBe(before.damage);
      const known = new Set(patterns(before).flat().map(timing));
      patterns(after).forEach((phase, index) => {
        for (const pattern of phase) expect(known).toContain(timing(pattern));
        // Dotychczasowe wzorce fazy zostają na miejscu z tymi samymi czasami.
        patterns(before)[index]!.forEach((pattern, i) => {
          expect(timing(phase[i]!)).toBe(timing(pattern));
          expect(phase[i]!.damage).toBe(pattern.damage);
        });
      });
    },
  );

  it('stopień 1 to boss z runu', () => {
    for (const id of BOSSES)
      expect(rematchBoss(base(id), '1')).toEqual(base(id));
  });

  it.each(BOSSES)('%s: zwrot zmienia walkę na stopniu 2', (id) => {
    expect(patterns(rematchBoss(base(id), '2'))).not.toEqual(
      patterns(base(id)),
    );
    expect(base(id).boss).toBeDefined();
  });

  it('zwroty robią to, co obiecują', () => {
    const kinds = (id: string, phase = 0) =>
      patterns(rematchBoss(base(id), '2'))[phase]!.map((p) => p.kind);
    expect(kinds('scrapMech')).toContain('swarm');
    for (const phase of [0, 1, 2]) {
      const heights = new Set(
        patterns(rematchBoss(base('paragon'), '2'))[phase]!.flatMap((p) =>
          p.kind === 'laser' ? [p.heightM] : [],
        ),
      );
      expect(heights.size).toBe(2);
    }
    expect(kinds('goliat')).toContain('leap');
    for (const p of patterns(rematchBoss(base('infernex'), '2')).flat())
      if (p.kind === 'charge' || p.kind === 'leap')
        expect(p.pool!.durationS).toBeGreaterThanOrEqual(11);
    expect(rematchBoss(base('kane'), '2').boss!.deflect!.chance[0]).toBe(0.9);
    expect(kinds('twin')).toEqual(expect.arrayContaining(['split', 'swap']));
  });

  it.each(BOSSES)(
    '%s: stopień 3 skraca przerwy o 15% i daje finał fazę wcześniej',
    (id) => {
      const two = patterns(rematchBoss(base(id), '2'));
      const three = patterns(rematchBoss(base(id), '3'));
      const finisher = rematchRules.bosses.find(
        (boss) => boss.enemy === id,
      )!.finisher;
      const has = (list: readonly object[]) =>
        list.filter((pattern) =>
          Object.entries(finisher).every(
            ([key, value]) => Reflect.get(pattern, key) === value,
          ),
        ).length;
      const penultimate = three.length - 2;
      expect(three[penultimate]).toHaveLength(two[penultimate]!.length + 1);
      expect(has(three[penultimate]!)).toBe(has(two[penultimate]!) + 1);
      expect(three[0]![0]!.cooldownS).toBeCloseTo(two[0]![0]!.cooldownS * 0.85);
    },
  );
});

describe('rewanże: odblokowania, nagroda i zapis', () => {
  it('tryb otwiera naszywka, stopnie ukończenie poprzedniego', () => {
    expect(rematchUnlocked([])).toBe(false);
    expect(rematchUnlocked(['pierwsze-zwyciestwo'])).toBe(true);
    const meta = new MetaManager(createStarterMetaState());
    expect(highestRematchTier(meta.state.rematch)).toBe(1);
    meta.recordRematch('1', 100, 5);
    expect(highestRematchTier(meta.state.rematch)).toBe(1);
    meta.recordRematch('1', 400, 6);
    expect(highestRematchTier(meta.state.rematch)).toBe(2);
    meta.recordRematch('2', 500, 6);
    expect(highestRematchTier(meta.state.rematch)).toBe(3);
  });

  it('nagroda tylko za pierwsze ukończenie stopnia; rekord to najlepszy czas', () => {
    const meta = new MetaManager(createStarterMetaState());
    const start = meta.state.data;
    expect(meta.recordRematch('1', 90, 2)).toMatchObject({
      reward: 0,
      bestS: null,
    });
    expect(meta.recordRematch('1', 500, 6).reward).toBe(60);
    expect(meta.recordRematch('1', 420, 6)).toMatchObject({
      reward: 0,
      previousS: 500,
      bestS: 420,
    });
    expect(meta.recordRematch('1', 480, 6).bestS).toBe(420);
    meta.recordRematch('1', 10, 1);
    expect(meta.state.rematch!['1']).toEqual({ bestS: 420, bosses: 6 });
    expect(meta.recordRematch('2', 600, 6).reward).toBe(120);
    expect(meta.recordRematch('3', 700, 6).reward).toBe(200);
    expect(meta.state.data - start).toBe(380);
  });

  it('próba z warunkiem daje znaczek i nagrodę raz, a rekordów i stopni nie rusza', () => {
    const meta = new MetaManager(createStarterMetaState());
    const start = meta.state.data;
    expect(meta.recordRematch('1', 90, 5, 'glass')).toMatchObject({
      reward: 0,
      marked: false,
    });
    expect(meta.state.rematchConditions).toBeUndefined();
    expect(meta.recordRematch('1', 300, 6, 'glass')).toMatchObject({
      reward: rematchRules.conditions.reward,
      marked: true,
      bestS: null,
    });
    expect(meta.recordRematch('1', 200, 6, 'glass')).toMatchObject({
      reward: 0,
      marked: false,
    });
    expect(meta.state.rematchConditions).toEqual(['glass']);
    expect(meta.state.rematch).toBeUndefined();
    expect(meta.state.data - start).toBe(rematchRules.conditions.reward);
    expect(() => meta.recordRematch('1', 200, 6, 'darkness')).toThrow();
    const saved = MetaManager.restore(structuredClone(meta.state)).state;
    expect(saved.rematchConditions).toEqual(['glass']);
  });

  it('warunek z częstszymi atakami skraca przerwy bossa', () => {
    expect(conditionCooldownMult(null)).toBe(1);
    expect(conditionCooldownMult(parseRematchCondition('glass'))).toBe(1);
    expect(
      conditionCooldownMult(parseRematchCondition('adrenaline')),
    ).toBeCloseTo(0.8);
    expect(parseRematchCondition('darkness')).toBeNull();
    expect(rematchBoss(base('kane'), '1', 0.8).cooldownS).toBeCloseTo(
      base('kane').cooldownS * 0.8,
    );
  });

  it('stary zapis bez pola wczytuje się bez zmian, zepsute pole nie blokuje reszty', () => {
    expect(SAVE_VERSION).toBe(16);
    const old = createStarterMetaState();
    old.data = 77;
    const restored = MetaManager.restore(old).state;
    expect(restored).not.toHaveProperty('rematch');
    expect(restored).toEqual(metaStateSchema.parse(old));
    const broken = repairMetaState({
      ...old,
      rematch: { '1': 'x', '2': { bestS: 90, bosses: 7 } },
    })!;
    expect(broken.rematch).toEqual({
      '1': { bestS: null, bosses: 0 },
      '2': { bestS: 90, bosses: 0 },
      '3': { bestS: null, bosses: 0 },
    });
    expect(broken.data).toBe(77);
  });
});

const idle = {
  held: new Set<never>(),
  pressed: new Set<never>(),
  released: new Set<never>(),
  lookDelta: { x: 0, y: 0 },
};
let active: RematchScene | null = null;
afterEach(() => {
  active?.dispose();
  active = null;
});

async function setup(query = 'tier=1&loadout=classic&seed=rew') {
  const bus = new EventBus();
  const commands = new CommandRegistry();
  const three = new ThreeScene();
  const store = createMemorySaveStore();
  const scene = new RematchScene({
    params: new URLSearchParams(query),
    store,
    loadModels: false,
    navigate: vi.fn(),
  });
  active = scene;
  await scene.init(
    {
      bus,
      commands,
      rng: new Rng('rewanze'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
    },
    three,
  );
  const view = () =>
    scene.query('rematch') as {
      phase: string;
      index: number;
      bosses: number;
      elapsedS: number;
      hp: number;
      implants: string[];
      offers: string[];
    };
  const steps = (seconds: number) => {
    for (let i = 0; i < Math.ceil(seconds / SIM_DT); i++)
      scene.step(SIM_DT, idle);
  };
  /** Komenda pokoju z pominięciem sceny, która po każdej własnej uznaje próbę za trening. */
  const cheat = (line: string) =>
    (Reflect.get(scene, 'roomCommands') as CommandRegistry).execute(line);
  /** Zabija bossa przez wszystkie progi faz (każde trafienie zatrzymuje się na progu). */
  const killBoss = () => {
    for (let i = 0; i < 20 && view().phase === 'fight'; i++) {
      cheat('kill all');
      steps(2);
    }
    steps(tuning.vfx.bossVictoryHoldS + 0.1);
  };
  return { scene, bus, commands, cheat, three, store, view, steps, killBoss };
}

describe('scena rewanży', () => {
  it('rejestr zwraca scenę pod własnym id', async () => {
    expect((await scenes['rematch']!())().id).toBe('rematch');
  });

  it('sześć walk pod rząd: leczenie, implant, zegar, zwolnione pokoje i zapis', async () => {
    const t = await setup();
    const listeners: number[] = [];
    for (let index = 0; index < 6; index++) {
      await t.scene.whenReady();
      t.cheat('god');
      expect(t.view()).toMatchObject({ phase: 'fight', index });
      expect(t.scene.query('boss')).toMatchObject({ phase: 1 });
      t.steps(1);
      const room = Reflect.get(t.scene, 'room') as { exportState(): object };
      const world = Reflect.get(room, 'world') as { free(): void };
      const free = vi.spyOn(world, 'free');
      t.killBoss();
      expect(free).toHaveBeenCalledTimes(1);
      if (index < 5) {
        expect(t.view()).toMatchObject({
          phase: 'choice',
          bosses: index + 1,
        });
        expect(t.view().offers).toHaveLength(3);
        const clock = t.view().elapsedS;
        t.steps(5);
        expect(t.view().elapsedS).toBe(clock);
        expect(t.three.children).toHaveLength(0);
        // Liczone po zwolnieniu pokoju: liczba nasłuchów w walce zależy od bossa i obstawy.
        listeners.push(t.bus.listenerCount);
        t.scene.chooseImplant(t.view().offers[0]);
        // Pętla gry rysuje też w trakcie wczytywania następnej areny.
        expect(() => t.scene.render(1, 0)).not.toThrow();
        expect(t.view().implants).toHaveLength(index + 1);
      }
    }
    await t.scene.whenReady();
    expect(t.view()).toMatchObject({ phase: 'summary', bosses: 6 });
    // Po sześciu przejściach nic nie przyrasta: tyle samo nasłuchów i węzłów co w pierwszej walce.
    expect(listeners).toHaveLength(5);
    expect(new Set(listeners).size).toBe(1);
    const saved = (await t.store.loadMeta())!.meta;
    expect(saved.rematch!['1']).toEqual({
      bestS: t.view().elapsedS,
      bosses: 6,
    });
    expect(saved.data).toBe(createStarterMetaState().data + 60);
  }, 120_000);

  it('leczy 35% brakującego zdrowia, śmierć w trzeciej walce kończy próbę', async () => {
    const t = await setup();
    await t.scene.whenReady();
    const max = () =>
      (Reflect.get(t.scene, 'room') as { maxHealth: number }).maxHealth;
    for (let index = 0; index < 2; index++) {
      t.cheat('hurt 40');
      const room = Reflect.get(t.scene, 'room') as {
        exportState(): { hp: number };
      };
      const hp = room.exportState().hp;
      const full = max();
      // Boss ginie bez czekania, żeby nie zdążył ranić gracza po pomiarze.
      const boss = t.scene.query('boss') as { id: number };
      const damage = Reflect.get(room, 'damage') as {
        deal(id: number, info: object): void;
      };
      const state = Reflect.get(t.scene, 'room') as object;
      expect(state).toBeDefined();
      for (let i = 0; i < 6 && t.view().phase === 'fight'; i++) {
        t.cheat('god');
        damage.deal(boss.id, {
          source: null,
          amount: Number.MAX_VALUE,
          tags: ['#debug'],
        });
        t.cheat('god');
        t.steps(2);
      }
      expect(t.view().phase).toBe('choice');
      expect(t.view().hp).toBeGreaterThan(hp);
      expect(t.view().hp).toBeLessThanOrEqual(hp + (full - hp) * 0.35 + 1e-6);
      t.scene.chooseImplant();
      await t.scene.whenReady();
    }
    expect(t.view()).toMatchObject({ phase: 'fight', index: 2 });
    for (let i = 0; i < 20 && t.view().phase === 'fight'; i++) {
      t.cheat('hurt 500');
      t.steps(1);
    }
    await t.scene.whenReady();
    expect(t.view()).toMatchObject({ phase: 'summary', bosses: 2 });
    const saved = (await t.store.loadMeta())!.meta;
    expect(saved.rematch!['1']).toEqual({ bestS: null, bosses: 2 });
    expect(saved.data).toBe(createStarterMetaState().data);
    t.scene.retry();
    await t.scene.whenReady();
    expect(t.view()).toMatchObject({
      phase: 'fight',
      index: 0,
      bosses: 0,
      implants: [],
    });
  }, 120_000);

  it('bossowie trafiają do bestiariusza, a po śmierci zostaje raport obrażeń', async () => {
    const t = await setup();
    await t.scene.whenReady();
    const boss = t.scene.query('boss') as { id: number };
    const room = Reflect.get(t.scene, 'room') as { playerId: number };
    const damage = Reflect.get(room, 'damage') as {
      deal(id: number, info: object): void;
    };
    t.cheat('god');
    for (let i = 0; i < 6 && t.view().phase === 'fight'; i++) {
      damage.deal(boss.id, {
        source: room.playerId,
        amount: Number.MAX_VALUE,
        tags: ['#debug'],
      });
      t.steps(2);
    }
    t.steps(tuning.vfx.bossVictoryHoldS + 0.1);
    expect(t.view().phase).toBe('choice');
    t.scene.chooseImplant();
    // Nowy pokój: nieśmiertelność z pierwszej walki już nie działa.
    await t.scene.whenReady();
    for (let i = 0; i < 20 && t.view().phase === 'fight'; i++) {
      t.cheat('hurt 500');
      t.steps(1);
    }
    await t.scene.whenReady();
    expect(t.view()).toMatchObject({ phase: 'summary', bosses: 1 });
    const saved = (await t.store.loadMeta())!.meta;
    expect(saved.bestiary).toMatchObject({ scrapMech: 1, paragon: 0 });
    // Pokój jest już zwolniony, a podsumowanie nadal ma z czego złożyć raport.
    expect(latestDeathReport()).not.toBeNull();
  }, 120_000);

  it.each(['god', 'run clear'])(
    'komenda „%s” robi z próby trening, następna próba znów się liczy',
    async (line) => {
      const t = await setup();
      await t.scene.whenReady();
      t.commands.execute(line);
      if (line === 'god') t.commands.execute('god');
      t.scene['bosses'] = 6;
      t.scene['finish'](true);
      await t.scene.whenReady();
      expect(t.scene['summary']!.status).toBe('practice');
      expect(await t.store.loadMeta()).toBeNull();
      t.scene.retry();
      await t.scene.whenReady();
      t.scene['bosses'] = 6;
      t.scene['finish'](true);
      await t.scene.whenReady();
      expect(t.scene['summary']!.status).toBe('saved');
      expect((await t.store.loadMeta())!.meta.data).toBe(
        createStarterMetaState().data + 60,
      );
    },
    60_000,
  );

  it('wynik, którego nie udało się zapisać, przetrwa „Jeszcze raz” i zapisze się raz', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const t = await setup();
    await t.scene.whenReady();
    const write = vi
      .spyOn(t.store, t.store.updateMeta ? 'updateMeta' : 'saveMeta')
      .mockRejectedValueOnce(new Error('brak miejsca'));
    t.steps(1);
    const s = t.view().elapsedS;
    t.scene['bosses'] = 6;
    t.scene['finish'](true);
    await t.scene.whenReady();
    expect(write).toHaveBeenCalled();
    expect(t.scene['summary']!.status).toBe('error');
    expect(await t.store.loadMeta()).toBeNull();
    t.scene.retry();
    await t.scene.whenReady();
    await t.scene.beforeLeave();
    const saved = (await t.store.loadMeta())!.meta;
    expect(saved.rematch!['1']).toEqual({ bestS: s, bosses: 6 });
    expect(saved.data).toBe(createStarterMetaState().data + 60);
    await t.scene.beforeLeave();
    expect((await t.store.loadMeta())!.meta).toEqual(saved);
    vi.restoreAllMocks();
  }, 60_000);

  it('przerwana próba zostawia w bestiariuszu pokonanych', async () => {
    const t = await setup();
    await t.scene.whenReady();
    const boss = t.scene.query('boss') as { id: number };
    t.bus.emit('enemy_killed', {
      id: boss.id,
      killer: (Reflect.get(t.scene, 'room') as { playerId: number }).playerId,
    } as never);
    await t.scene.beforeLeave();
    const saved = (await t.store.loadMeta())!.meta;
    expect(saved.bestiary).toEqual({ scrapMech: 1 });
    expect(saved.rematch).toBeUndefined();
  }, 60_000);

  it('warunek działa w każdej walce, a ukończenie daje znaczek zamiast rekordu', async () => {
    const maxHealth = (t: Awaited<ReturnType<typeof setup>>) =>
      (
        Reflect.get(Reflect.get(t.scene, 'room') as object, 'boss') as {
          health: { max: number };
        }
      ).health.max;
    const plain = await setup();
    await plain.scene.whenReady();
    const normal = maxHealth(plain);
    plain.scene.dispose();
    const t = await setup('tier=1&loadout=classic&seed=rew&condition=colossi');
    await t.scene.whenReady();
    expect(t.scene.query('rematch')).toMatchObject({ condition: 'colossi' });
    expect(maxHealth(t)).toBeCloseTo(normal * 1.5);
    t.cheat('god');
    t.killBoss();
    t.scene.chooseImplant();
    await t.scene.whenReady();
    expect(maxHealth(t)).toBeGreaterThan(base('paragon').maxHealth * 1.4);
    t.scene['bosses'] = 6;
    t.scene['finish'](true);
    await t.scene.whenReady();
    const { meta } = (await t.store.loadMeta())!;
    expect(meta.rematchConditions).toEqual(['colossi']);
    expect(meta.rematch).toBeUndefined();
    expect(meta.data).toBe(
      createStarterMetaState().data + rematchRules.conditions.reward,
    );
  }, 60_000);

  it('szkło podnosi obrażenia gracza, niska grawitacja zwalnia ciała', async () => {
    const part = (t: Awaited<ReturnType<typeof setup>>, name: string) =>
      Reflect.get(Reflect.get(t.scene, 'room') as object, name) as unknown;
    const glass = await setup(
      'tier=1&loadout=classic&seed=rew&condition=glass',
    );
    await glass.scene.whenReady();
    const health = part(glass, 'health') as { current: number };
    const before = health.current;
    (part(glass, 'damage') as { deal(id: unknown, info: object): void }).deal(
      part(glass, 'playerId'),
      { source: null, amount: 10, tags: ['#debug'] },
    );
    expect(before - health.current).toBeCloseTo(16);
    glass.scene.dispose();
    const low = await setup(
      'tier=1&loadout=classic&seed=rew&condition=low-gravity',
    );
    await low.scene.whenReady();
    low.steps(0.1);
    const world = part(low, 'world') as { gravity: { y: number } };
    expect(world.gravity.y).toBeCloseTo(tuning.physics.gravity * 0.5);
  }, 60_000);

  it('start od wybranego bossa to trening bez zapisu', async () => {
    const t = await setup('tier=3&from=boss6&loadout=classic&seed=rew');
    await t.scene.whenReady();
    expect(t.view()).toMatchObject({ phase: 'fight', index: 5 });
    t.commands.execute('god');
    t.killBoss();
    await t.scene.whenReady();
    expect(t.view().phase).toBe('summary');
    expect(await t.store.loadMeta()).toBeNull();
  }, 60_000);
});
