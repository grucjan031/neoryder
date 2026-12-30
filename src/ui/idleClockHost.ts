import {
  advanceIdleClock,
  parseIdleClock,
  startIdleClock,
} from '../core/idleClock';
import type { IdleClockState } from '../core/idleClock';
import { hideoutUpgrades } from '../progression/hideout';

const KEY = 'neoryder.hideout.clock';
const { clock, income } = hideoutUpgrades;
const RULES = {
  playGapMs: clock.playGapS * 1000,
  awayCapMs: income.awayCapH * 3_600_000,
};

function tick(): IdleClockState {
  const now = Date.now();
  let state: IdleClockState | null = null;
  try {
    state = parseIdleClock(localStorage.getItem(KEY));
  } catch {
    // Bez localStorage dochód liczy się tylko od wejścia do kryjówki.
  }
  return state ? advanceIdleClock(state, now, RULES) : startIdleClock(now);
}

function store(state: IdleClockState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Jak wyżej: brak zapisu nie psuje gry.
  }
}

/** Liczy czas gry na każdym ekranie, także w menu i na wyprawie. */
export function runIdleClock(): () => void {
  const save = (): void => store(tick());
  save();
  const timer = setInterval(save, clock.tickS * 1000);
  window.addEventListener('pagehide', save);
  return () => {
    clearInterval(timer);
    window.removeEventListener('pagehide', save);
  };
}

/** Oddaje czas zebrany od ostatniego rozliczenia i zeruje zegar. */
export function takeIdleTime(): { playMs: number; awayMs: number } {
  const { playMs, awayMs } = tick();
  store(startIdleClock(Date.now()));
  return { playMs, awayMs };
}

/** Oddaje do zegara czas, którego rozliczenie się nie zapisało. */
export function returnIdleTime(time: { playMs: number; awayMs: number }): void {
  const state = tick();
  store({
    ...state,
    playMs: state.playMs + time.playMs,
    awayMs: state.awayMs + time.awayMs,
  });
}
