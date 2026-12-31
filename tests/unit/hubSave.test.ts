import { afterEach, expect, it, vi } from 'vitest';
import { Scene as ThreeScene } from 'three';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import type { MetaState } from '../../src/core/metaTypes';
import { Rng } from '../../src/core/rng';
import {
  createMemorySaveStore,
  SaveRefusedError,
  type SaveStore,
} from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import contract from '../../src/data/missions/z01-lewy-prad.json';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { HubScene } from '../../src/scenes/hub';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { takeIdleTime } from '../../src/ui/idleClockHost';
import type { HubScreens } from '../../src/ui/hubScreens';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const screens: HubScreens = {
  show() {},
  hide() {},
  refresh() {},
  dispose() {},
};
const active: HubScene[] = [];
afterEach(() => {
  for (const scene of active.splice(0)) scene.dispose();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Magazyn, w którym test decyduje, kiedy i czym kończy się każdy zapis. */
function controlled() {
  const inner = createMemorySaveStore();
  const waiting: ((error?: Error) => void)[] = [];
  const control = { hold: false };
  const store: SaveStore = {
    ...inner,
    saveMeta: async (...args) => {
      if (control.hold)
        await new Promise<void>((resolve, reject) =>
          waiting.push((error) => (error ? reject(error) : resolve())),
        );
      await inner.saveMeta(...args);
    },
  };
  /** Kończy najstarszy wstrzymany zapis. */
  const settle = async (error?: Error): Promise<void> => {
    await vi.waitFor(() => expect(waiting.length).toBeGreaterThan(0));
    waiting.shift()!(error);
  };
  return { inner, store, control, waiting, settle };
}

async function setup(change: (state: MetaState) => void = () => {}) {
  const save = controlled();
  const state = createStarterMetaState();
  // Wysoki próg poważania jest już zapamiętany, więc samo wejście niczego nie zapisuje.
  state.hubRecords = { respect: 99 };
  state.campaign.completed = [contract.contract.after];
  change(state);
  await saveMetaManager(save.inner, new MetaManager(state));
  save.control.hold = true;
  const navigate = vi.fn();
  const commands = new CommandRegistry();
  const scene = new HubScene({
    screens,
    metaStore: save.store,
    navigate,
    params: new URLSearchParams(),
    loadModels: false,
  });
  active.push(scene);
  await scene.init(
    {
      bus: new EventBus(),
      commands,
      rng: new Rng('hub-save'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
      resume: vi.fn(),
    },
    new ThreeScene(),
  );
  const onDisk = async () => (await save.inner.loadMeta())!.meta;
  return { ...save, scene, commands, navigate, onDisk };
}
const flush = async (): Promise<void> => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

it('przejście do innej sceny czeka na zapis przyjętego zlecenia', async () => {
  const hub = await setup();
  hub.commands.execute(`hub talk ${contract.contract.contact}`);
  expect(hub.scene.query('savePending')).toBe(true);
  hub.commands.execute('hub shift night');
  await flush();
  expect(hub.navigate).not.toHaveBeenCalled();
  await hub.settle();
  await vi.waitFor(() => expect(hub.navigate).toHaveBeenCalledOnce());
  expect((await hub.onDisk()).sideMissions?.accepted).toEqual([contract.id]);
});

it('nieudany zapis ponawia się przy wyjściu i obejmuje zaległą zmianę', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const hub = await setup();
  hub.commands.execute(`hub talk ${contract.contract.contact}`);
  await hub.settle(new Error('dysk pełny'));
  await vi.waitFor(() => expect(error).toHaveBeenCalled());
  expect((await hub.onDisk()).sideMissions?.accepted).toEqual([]);
  hub.commands.execute('hub shift night');
  await hub.settle();
  await vi.waitFor(() => expect(hub.navigate).toHaveBeenCalledOnce());
  expect((await hub.onDisk()).sideMissions?.accepted).toEqual([contract.id]);
});

it('wiszący zapis nie więzi gracza w kryjówce', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const hub = await setup();
  hub.commands.execute(`hub talk ${contract.contract.contact}`);
  await flush();
  vi.useFakeTimers();
  hub.commands.execute('hub shift night');
  hub.commands.execute('hub shift dawn');
  await vi.advanceTimersByTimeAsync(tuning.run.rewardSaveTimeoutS * 1000);
  expect(hub.navigate).toHaveBeenCalledExactlyOnceWith(
    expect.stringContaining('shift=night'),
  );
});

it('po błędzie zapis ponawia się sam, zanim zegar kryjówki wypłaci następny dochód', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const hub = await setup();
  hub.commands.execute(`hub talk ${contract.contract.contact}`);
  await hub.settle(new Error('dysk pełny'));
  await flush();
  hub.control.hold = false;
  hub.scene.step(SIM_DT, idle);
  hub.scene.render(1, tuning.hub.hideoutIncomeTickS + 1);
  await vi.waitFor(async () =>
    expect((await hub.onDisk()).sideMissions?.accepted).toEqual([contract.id]),
  );
});

it.each([
  ['odrzucony przez drugą kartę oddaje czas do zegara', true],
  ['nieudany zostawia dochód w stanie i nie płaci drugi raz', false],
])('zapis dochodu %s', async (_name, refused) => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  });
  const now = vi.spyOn(Date, 'now');
  const start = Date.now();
  const hub = await setup((state) => {
    const manager = MetaManager.restore(state);
    manager.setHideoutTiers({ hackers: 1 });
    Object.assign(state, manager.state);
  });
  // Samo wejście też rozlicza dochód; ten zapis się udaje.
  await hub.settle();
  await flush();
  takeIdleTime();
  const before = hub.scene['meta'].state.data;
  now.mockReturnValue(start + 3_600_000 * 2);
  expect(hub.scene['collectIncome']()!.total).toBeGreaterThan(0);
  const paid = hub.scene['meta'].state.data;
  expect(paid).toBeGreaterThan(before);
  await hub.settle(refused ? new SaveRefusedError('konflikt') : new Error('x'));
  await vi.waitFor(() => expect(error).toHaveBeenCalled());
  const left = takeIdleTime();
  if (refused) {
    expect(left.playMs + left.awayMs).toBeGreaterThan(3_600_000);
    expect((await hub.onDisk()).data).toBe(before);
    return;
  }
  expect(left).toEqual({ playMs: 0, awayMs: 0 });
  hub.control.hold = false;
  await hub.scene.beforeLeave();
  expect((await hub.onDisk()).data).toBe(paid);
});

it('chwilowy błąd odczytu profilu nie zeruje zebranego czasu kryjówki', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  });
  const start = Date.now();
  takeIdleTime();
  vi.spyOn(Date, 'now').mockReturnValue(start + 3_600_000 * 2);
  const inner = createMemorySaveStore();
  const scene = new HubScene({
    screens,
    metaStore: {
      ...inner,
      loadMeta: () => Promise.reject(new Error('baza zajęta')),
    },
    params: new URLSearchParams(),
    loadModels: false,
  });
  active.push(scene);
  await scene.init(
    {
      bus: new EventBus(),
      commands: new CommandRegistry(),
      rng: new Rng('hub-read'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
      resume: vi.fn(),
    },
    new ThreeScene(),
  );
  const left = takeIdleTime();
  expect(left.playMs + left.awayMs).toBeGreaterThan(3_600_000);
});
