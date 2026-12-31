// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { settled } from '../../src/core/settled';
import { returnIdleTime, takeIdleTime } from '../../src/ui/idleClockHost';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: 1_000_000 });
});
afterEach(() => {
  vi.useRealTimers();
});

it('czas oddany po odrzuconym zapisie dostaje następne rozliczenie, razem z nowym', () => {
  takeIdleTime();
  vi.advanceTimersByTime(20_000);
  const spent = takeIdleTime();
  expect(spent).toEqual({ playMs: 20_000, awayMs: 0 });
  vi.advanceTimersByTime(5_000);
  returnIdleTime(spent);
  vi.advanceTimersByTime(1_000);
  expect(takeIdleTime()).toEqual({ playMs: 26_000, awayMs: 0 });
  expect(takeIdleTime()).toEqual({ playMs: 0, awayMs: 0 });
});

it('settled kończy się po pracy, po jej błędzie i po limicie czasu', async () => {
  await settled(Promise.resolve(1), 5);
  await settled(Promise.reject(new Error('zapis')), 5);
  expect(vi.getTimerCount()).toBe(0);
  const done = vi.fn();
  const hung = settled(new Promise(() => {}), 5).then(done);
  await vi.advanceTimersByTimeAsync(4_900);
  expect(done).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(200);
  await hung;
  expect(done).toHaveBeenCalledTimes(1);
});
