import { it, expect, vi } from 'vitest';
import { Scene } from 'three';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { GameLoop } from '../../src/core/loop';
import { createMemorySaveStore, SAVE_VERSION } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import type { RunState } from '../../src/core/runTypes';
import { RunScene, type RunSavePort } from '../../src/scenes/run';
import { RunManager } from '../../src/world/run';
import { RunEconomy } from '../../src/progression/runEconomy';
import { implantDefinitions } from '../../src/progression/implants';
import { kuroganeSector as sector } from '../../src/world/sectors';
import { generateMissionMap } from '../../src/world/sectorMap';
import { missionDefinitions } from '../../src/world/missions';
import { CommandRegistry } from '../../src/ui/debugCommands';
import type { RunScreenActions, RunScreenView } from '../../src/ui/runScreens';

it('odtwarza zapis sprzed zdarzeń bez migracji i dopisywania pól', async () => {
  const store = createMemorySaveStore();
  const run = new RunManager(new EventBus(), () => ({
    sectorId: sector.id,
    layers: [
      [{ id: 'a', layer: 1, index: 0, type: 'combat', next: ['b'] }],
      [{ id: 'b', layer: 2, index: 0, type: 'boss', next: [] }],
    ],
  }));
  run.newRun('legacy');
  run.selectNode('a');
  run.completeRoom({ hp: 51, energy: 26 });
  run.returnToMap();
  const snapshot = run.serialize();
  const legacy = {
    saveVersion: 16,
    seed: snapshot.seed,
    startedAt: snapshot.startedAtMs,
    run: snapshot,
  };
  expect(SAVE_VERSION).toBe(legacy.saveVersion);
  await store.saveRun(legacy);
  const loaded = await store.loadRun();
  expect(loaded).toStrictEqual(legacy);
  const restored = run.restore(loaded!.run);
  expect(restored).toStrictEqual(snapshot);
  for (const key of ['events', 'boons', 'nextFight'])
    expect(restored).not.toHaveProperty(key);
  expect(run.canSelectNode('b')).toBe(true);
  run.dispose();
});

it('zapis przed i po decyzji, bez pokoju ani ponownego wyboru', async () => {
  let saved: RunState | null = null;
  const save: RunSavePort = {
    async loadRun() {
      return saved;
    },
    async saveRun(state) {
      saved = structuredClone(state);
    },
    async clearRun() {
      saved = null;
    },
  };
  const createRoom = vi.fn(() => {
    throw Error('Pokój zdarzenia');
  });
  let view!: RunScreenView, actions!: RunScreenActions;
  const start = async (resume = false) => {
    const scene = new RunScene({
      params: new URLSearchParams(
        'scene=run&event=bountyScreen&seed=z1' + (resume ? '&continue=1' : ''),
      ),
      screens: {
        show(v, a) {
          view = v;
          actions = a;
        },
        hide() {},
        dispose() {},
      },
      save,
      createRoom,
      metaStore: createMemorySaveStore(),
    });
    const commands = new CommandRegistry();
    await scene.init(
      {
        commands,
        bus: new EventBus(),
        rng: new Rng('z1'),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning,
        debug: true,
      },
      new Scene(),
    );
    return { scene, commands };
  };
  const first = await start();
  const id = view.nodes[0]!.id;
  actions.selectNode(id);
  expect(view.screen).toBe('event');
  expect(view.splash).toBeUndefined();
  expect(first.scene.query('event')).toMatchObject({
    id: 'bountyScreen',
    result: null,
  });
  first.scene.dispose();
  const second = await start(true);
  expect(view.screen).toBe('map');
  actions.selectNode(id);
  expect(view.event?.definition.id).toBe('bountyScreen');
  actions.next();
  actions.chooseEvent!('jam');
  expect(view.event?.result).toBeUndefined();
  actions.chooseEvent!('raise');
  expect(view.event?.result?.effects).toHaveLength(1);
  actions.chooseEvent!('raise');
  await second.scene.whenReady();
  expect(await save.loadRun()).toMatchObject({
    visited: [id],
    events: ['bountyScreen'],
    nextFight: { budgetMult: 1.4 },
  });
  second.scene.dispose();
  const third = await start(true);
  expect(view.screen).toBe('map');
  expect(view.nodes.map((n) => n.id)).not.toContain(id);
  third.commands.execute('event streetSurgeon');
  expect(view.event?.definition.id).toBe('streetSurgeon');
  actions.chooseEvent!('patch');
  actions.next();
  expect(view.screen).toBe('map');
  expect(createRoom).not.toHaveBeenCalled();
  await third.scene.whenReady();
  third.scene.dispose();
});

it('rozlicza zdarzenie raz, a mnożniki tylko w najbliższej walce', () => {
  const bus = new EventBus();
  const run = new RunManager(bus, {
    sector,
    generateMap: () => ({
      sectorId: sector.id,
      layers: (['event', 'rest', 'combat', 'elite'] as const).map((type, i) => [
        {
          id: String(i),
          type,
          layer: i + 1,
          index: 0,
          next: i === 3 ? [] : [String(i + 1)],
        },
      ]),
    }),
  });
  const economy = new RunEconomy(run, bus, sector);
  const seen = vi.fn();
  bus.on('run_event', seen);
  run.newRun('z1');
  run.forceEvent('0', 'bountyScreen');
  expect(run.checkpoint().visited).toEqual([]);
  expect(run.returnToMap()).toBe(false);
  run.resolveEvent('raise', economy);
  expect(run.resolveEvent('raise', economy)).toBeUndefined();
  expect(seen).toHaveBeenCalledExactlyOnceWith({
    eventId: 'bountyScreen',
    choiceId: 'raise',
    nodeId: '0',
  });
  const saved = run.checkpoint();
  expect(run.finish('death')).toMatchObject({
    roomsCleared: 1,
    layerReached: 1,
  });
  run.restore({
    ...saved,
    events: ['bountyScreen', 'gone'],
    boons: ['gone', 'streetFavor', 'streetFavor'],
  });
  expect(run.state.events).toEqual(['bountyScreen']);
  expect(run.state.boons).toEqual(['streetFavor']);
  run.selectNode('1');
  run.completeRoom();
  run.leaveRest();
  expect(run.state.nextFight?.rarityUp).toBe(true);
  run.selectNode('2');
  const base = sector.economy!.creditsPerThreat;
  expect(run.creditKill(1)).toBe(base * 2);
  run.completeRoom();
  expect(run.state.nextFight).toBeUndefined();
  expect(run.rarityUp).toBe(true);
  const offers = economy.offerReward();
  expect(new Set(offers).size).toBe(3);
  for (const id of offers)
    expect(implantDefinitions.get(id)?.rarity).not.toBe('common');
  economy.chooseReward(offers[0]);
  run.selectNode('3');
  expect(run.creditKill(1)).toBe(base);
  run.completeRoom();
  expect(run.rarityUp).toBe(false);
  expect(run.finish('victory').roomsCleared).toBe(4);
  run.dispose();
});

it('misje pomijają zdarzenia', () => {
  for (const mission of missionDefinitions.values()) {
    if (mission.level) continue;
    for (let i = 0; i < 30; i++) {
      const map = generateMissionMap(mission, sector, String(i));
      expect(map.layers.flat().some((n) => n.type === 'event')).toBe(false);
    }
  }
});
