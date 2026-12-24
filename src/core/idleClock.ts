/**
 * Zegar dochodu pasywnego: ile czasu gra była włączona, a ile wyłączona od ostatniego rozliczenia.
 * Czysta logika; bieżący czas i zapis podaje wołający (`src/ui/idleClockHost.ts`).
 */
export interface IdleClockState {
  /** Czas z włączoną grą (ms). */
  playMs: number;
  /** Czas poza grą (ms), już po limicie na jedną nieobecność. */
  awayMs: number;
  /** Ostatni odczyt zegara (epoch ms). */
  at: number;
}

export interface IdleClockRules {
  /** Przerwa między odczytami do tylu ms to nadal gra (zmiana sceny, karta w tle). */
  playGapMs: number;
  /** Najdłuższa liczona nieobecność (ms). */
  awayCapMs: number;
}

export const startIdleClock = (now: number): IdleClockState => ({
  playMs: 0,
  awayMs: 0,
  at: now,
});

/** Zegar cofnięty przez gracza niczego nie dodaje. */
export function advanceIdleClock(
  state: IdleClockState,
  now: number,
  rules: IdleClockRules,
): IdleClockState {
  const gap = now - state.at;
  if (!(gap > 0)) return { ...state, at: now };
  return gap <= rules.playGapMs
    ? { ...state, playMs: state.playMs + gap, at: now }
    : {
        ...state,
        awayMs: state.awayMs + Math.min(gap, rules.awayCapMs),
        at: now,
      };
}

/** Odczyt zapisanego stanu; cokolwiek nieprawidłowego zaczyna zegar od nowa. */
export function parseIdleClock(raw: string | null): IdleClockState | null {
  if (raw === null) return null;
  try {
    const value = JSON.parse(raw) as Partial<IdleClockState> | null;
    const ok = (n: unknown): n is number =>
      typeof n === 'number' && Number.isFinite(n) && n >= 0;
    return value && ok(value.playMs) && ok(value.awayMs) && ok(value.at)
      ? { playMs: value.playMs, awayMs: value.awayMs, at: value.at }
      : null;
  } catch {
    return null;
  }
}
