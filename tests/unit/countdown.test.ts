import { expect, it, vi } from 'vitest';
import { GameLoop } from '../../src/core/loop';
import { MissionCountdown } from '../../src/world/missionObjectives';
import { missionCheckpointSchema } from '../../src/world/missionCheckpoint';
const config = {
  id: 'okno',
  label: 'Okno procedur',
  startOn: 'enterSection:komora-a',
  stopOn: 'grodz-3',
  limitS: 600,
  warnAtS: [120, 60, 30],
};
it('startuje raz, pauzuje z pętlą gry i emituje przekroczone progi w kolejności', () => {
  const emit = vi.fn(),
    clock = new MissionCountdown(config, emit);
  clock.signal('runStart');
  expect(clock.snapshot()).toBeUndefined();
  clock.signal(config.startOn);
  const loop = new GameLoop({ step: (dt) => clock.step(dt), render() {} });
  loop.paused = true;
  loop.advance(1500);
  expect(clock.remainingS).toBe(600);
  loop.paused = false;
  loop.advance(20);
  expect(clock.remainingS).toBeLessThan(600);
  clock.signal(config.startOn);
  expect(emit.mock.calls.flat()).toEqual(['countdown:okno:started']);
  clock.step(575);
  expect(emit.mock.calls.flat()).toEqual([
    'countdown:okno:started',
    'countdown:okno:120',
    'countdown:okno:60',
    'countdown:okno:30',
  ]);
  expect(clock.step(25)).toBe(true);
  expect(clock.remainingS).toBe(0);
  expect(clock.step(1)).toBe(false);
});
it('wznawia checkpoint, a trzeci zawór zatrzymuje zegar także po wczytaniu', () => {
  const emit = vi.fn(),
    clock = new MissionCountdown(config, emit);
  clock.signal(config.startOn);
  clock.step(490);
  const saved = missionCheckpointSchema.shape.countdown.parse(clock.snapshot());
  clock.step(10);
  const restored = new MissionCountdown(config, emit, saved);
  expect(restored.remainingS).toBe(110);
  restored.signal('objective:grodz-3:done');
  expect(restored.step(200)).toBe(false);
  expect(emit).toHaveBeenLastCalledWith('countdown:okno:stopped');
  const stopped = new MissionCountdown(config, emit, restored.snapshot());
  stopped.signal(config.startOn);
  expect(stopped.running).toBe(false);
  expect(stopped.remainingS).toBe(110);
  expect(missionCheckpointSchema.pick({ countdown: true }).parse({})).toEqual(
    {},
  );
});
