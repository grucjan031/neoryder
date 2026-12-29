import { expect, it } from 'vitest';
import {
  ReplayRecorder,
  ReplayPlayer,
  replaySchema,
  replaySettingsSchema,
  type ReplayHeader,
} from '../../src/core/replay';
import { createMemorySaveStore, defaultSettings } from '../../src/core/save';
import {
  choiceSchema,
  ReplayChoices,
  type ReplayChoice,
} from '../../src/core/replayChoices';
import { HeldItem } from '../../src/combat/heldItem';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { SIM_DT } from '../../src/core/loop';
import type { InputSnapshot } from '../../src/core/input';
const header: ReplayHeader = {
  startedAt: 0,
  debug: true,
  buildInfo: { version: 'test', build: 'test' },
  scene: 'mission',
  seed: 'm12',
  missionId: 'm12-sluza',
  mode: null,
  difficulty: 'normal',
  params: {},
  settings: replaySettingsSchema.parse(defaultSettings()),
  meta: null,
  mission: null,
  run: null,
};
it('odtwarza przerwanie dobycia i atak w tym samym kroku po hitstopie', () => {
  const recorder = new ReplayRecorder(header);
  const actions = ['swap', null, 'attack', 'swap', 'attack'] as const;
  const frames = actions.map((action): InputSnapshot => ({
    held: new Set(),
    pressed: new Set(action ? [action] : []),
    released: new Set(),
    lookDelta: { x: 0, y: 0 },
  }));
  function stepper() {
    const hands = new HeldItem(new EventBus(), 1, tuning, 'blade');
    return (input: InputSnapshot, dt: number) => {
      const result = hands.step(dt, input, { bladeBusy: false });
      return {
        ...hands.view(),
        shot: result.triggerHeld,
        slash: result.bladeInput.pressed.has('attack'),
      };
    };
  }
  const record = stepper();
  const states = frames.map((frame, i) => {
    const dt = i === 1 ? 0 : SIM_DT;
    recorder.capture(i + 1, frame, dt);
    return record(frame, dt);
  });
  expect(states[2]).toMatchObject({ held: 'gun', shot: true, slash: false });
  expect(states[4]).toMatchObject({ held: 'blade', shot: false, slash: true });
  const player = new ReplayPlayer(
    replaySchema.parse(JSON.parse(JSON.stringify(recorder.file))),
  );
  const replay = stepper();
  for (const state of states)
    expect(replay(player.next()!, player.playerDt)).toEqual(state);
});
it('odtwarza zbiory, zmianę i odłączenie pada, ruch myszy, hitstop i kroki bez zmian', () => {
  const recorder = new ReplayRecorder(header);
  const frames: InputSnapshot[] = Array.from({ length: 3600 }, (_, i) => ({
    held: new Set(i < 1200 ? ['moveForward'] : []),
    pressed: new Set(i === 0 ? ['moveForward'] : []),
    released: new Set(i === 1200 ? ['moveForward'] : []),
    lookDelta: { x: i % 120 === 0 ? 11 : 0, y: 0 },
    ...(i >= 1800 && i < 2700
      ? {
          gamepad: {
            look: { x: 0, y: 1 },
            move: { x: 0.1, y: 0 },
            aimAssist: true,
          },
        }
      : {}),
  }));
  frames.forEach((f, i) =>
    recorder.capture(
      i + 1,
      f,
      i < 4 ? 0 : SIM_DT,
      i < 4 ? 0 : i < 10 ? SIM_DT / 2 : SIM_DT,
      { mouseSensitivity: i < 600 ? 1 : 2, invertY: i >= 600 },
    ),
  );
  for (let step = 60; step <= 3600; step += 60)
    recorder.file.checksums.push({ step, value: step });
  const json = JSON.stringify(recorder.file);
  const reader = new ReplayPlayer(replaySchema.parse(JSON.parse(json)));
  for (const [i, f] of frames.entries()) {
    expect(reader.next()).toEqual(f);
    expect(reader.mouseChange).toEqual(
      i === 600 ? { mouseSensitivity: 2, invertY: true } : undefined,
    );
    expect(reader.dt).toBe(i < 4 ? 0 : SIM_DT);
    expect(reader.playerDt).toBe(i < 4 ? 0 : i < 10 ? SIM_DT / 2 : SIM_DT);
    expect(reader.compareChecksum(() => 0)).toEqual(
      i === 59 ? { step: 60, expected: 60, actual: 0 } : null,
    );
  }
  expect(reader.next()).toBeNull();
  expect(recorder.file.changes.length).toBeLessThan(70);
  console.info('Replay / minuta:', new TextEncoder().encode(json).length, 'B');
  expect(() =>
    replaySchema.parse({ ...recorder.file, replayVersion: 2 }),
  ).toThrow('Nieobsługiwana wersja');
  expect(replaySchema.safeParse({ ...recorder.file, steps: 1 }).success).toBe(
    false,
  );
});
it('odtwarza wybór węzła i budowy drużyny, blokuje wejście z ekranu podczas odtwarzania', () => {
  const recorded: ReplayChoice[] = [];
  const live = new ReplayChoices(
    (c) => recorded.push({ ...c, step: 1 }),
    false,
  );
  const build = live.bind('build', () => {});
  build('classic', undefined, ['ally']);
  live.bind('chooseReward', () => {})('implant', undefined);
  live.bind('selectNode', () => {})('node');
  const seen: unknown[] = [];
  const reader = new ReplayChoices(() => {}, true);
  reader.bind('build', (...args) => seen.push(args));
  reader.bind('chooseReward', (...args) => seen.push(args));
  const select = reader.bind('selectNode', (...args) => seen.push(args));
  select('live');
  for (const entry of recorded)
    reader.play(choiceSchema.parse(JSON.parse(JSON.stringify(entry))));
  expect(seen).toEqual([
    ['classic', undefined, ['ally']],
    ['implant', undefined],
    ['node'],
  ]);
});
it('przechowuje trzy ostatnie różne próby', async () => {
  const archive = createMemorySaveStore().replays!;
  for (const name of ['a', 'b', 'c', 'b', 'd'])
    await archive.put({ name, json: '{}' });
  await archive.put({ name: 'file-test', json: '{}' }, 'replayImports');
  expect((await archive.list('replayImports')).map((e) => e.name)).toEqual([
    'file-test',
  ]);
  expect((await archive.list()).map((e) => e.name)).toEqual(['d', 'b', 'c']);
});
