// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { replaySchema } from '../../src/core/replay';
import { createMemorySaveStore, replayByteLimit } from '../../src/core/save';
import { replayHeader, ReplaySession } from '../../src/ui/replaySession';

it('odtwarza zakup z tego samego kroku dopiero po wczytaniu sklepu', async () => {
  const store = createMemorySaveStore();
  const header = await replayHeader(
    store,
    'run',
    'sklep',
    new URLSearchParams(),
  );
  const file = replaySchema.parse({
    replayVersion: 1,
    header,
    steps: 1,
    changes: [],
    checksums: [],
    choices: [
      { step: 1, name: 'selectNode', args: ['shop'] },
      { step: 1, name: 'buy', args: ['heal'] },
    ],
  });
  let loading = false;
  const session = new ReplaySession(
    header,
    file,
    store.replays!,
    new EventBus(),
    (name) => name === 'loading' && loading,
  );
  const select = vi.fn(() => {
    loading = true;
  });
  const buy = vi.fn();
  const simulate = vi.fn();
  session.choices.bind('selectNode', select);
  session.choices.bind('buy', buy);
  const advance = () =>
    session.advance(
      SIM_DT,
      SIM_DT,
      () => {
        throw new Error('Wejście na żywo');
      },
      simulate,
    );
  try {
    advance();
    advance();
    expect(select).toHaveBeenCalledExactlyOnceWith('shop');
    expect(buy).not.toHaveBeenCalled();
    expect(simulate).not.toHaveBeenCalled();
    loading = false;
    advance();
    expect(buy).toHaveBeenCalledExactlyOnceWith('heal');
    expect(simulate).toHaveBeenCalledTimes(1);
    expect(session.status().state).toBe('finished');
  } finally {
    session.dispose();
  }
});

it('zachowuje odtwarzalny początek po osiągnięciu limitu', async () => {
  const store = createMemorySaveStore();
  const header = await replayHeader(
    store,
    'mission',
    'x'.repeat(replayByteLimit - 2500),
    new URLSearchParams(),
  );
  const session = new ReplaySession(
    header,
    null,
    store.replays!,
    new EventBus(),
    () => null,
  );
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    for (let i = 0; i < 300; i++)
      session.advance(
        SIM_DT,
        SIM_DT,
        () => ({
          held: new Set(),
          pressed: new Set(),
          released: new Set(),
          lookDelta: { x: i, y: 0 },
        }),
        () => {},
      );
    expect(session.status()).toMatchObject({
      state: 'stopped',
      step: 1,
      error: expect.stringContaining('Limit'),
    });
    const [entry] = await store.replays!.list();
    const file = replaySchema.parse(JSON.parse(entry!.json));
    expect(file.steps).toBe(1);
    expect(new Blob([entry!.json]).size).toBeLessThanOrEqual(replayByteLimit);
  } finally {
    session.dispose();
    warning.mockRestore();
  }
});

it('zachowuje krok wyjątku i wskazuje go przy odtworzeniu', async () => {
  const store = createMemorySaveStore();
  const header = await replayHeader(
    store,
    'mission',
    'test',
    new URLSearchParams(),
  );
  const bus = new EventBus();
  const input = () => ({
    held: new Set<never>(),
    pressed: new Set<never>(),
    released: new Set<never>(),
    lookDelta: { x: 0, y: 0 },
  });
  const simulate = () => {
    throw new Error('test symulacji');
  };
  const source = new ReplaySession(
    header,
    null,
    store.replays!,
    bus,
    () => null,
  );
  try {
    expect(() => source.advance(SIM_DT, SIM_DT, input, simulate)).toThrow(
      'test symulacji',
    );
  } finally {
    source.dispose();
  }
  const [entry] = await store.replays!.list();
  const file = replaySchema.parse(JSON.parse(entry!.json));
  expect(file.steps).toBe(1);
  const target = new ReplaySession(
    header,
    file,
    store.replays!,
    bus,
    () => null,
  );
  const live = vi.fn(input);
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    target.advance(SIM_DT, SIM_DT, live, simulate);
    expect(target.status()).toMatchObject({
      state: 'error',
      step: 1,
      error: expect.stringContaining('test symulacji'),
    });
    expect(live).not.toHaveBeenCalled();
  } finally {
    target.dispose();
    warning.mockRestore();
  }
});
