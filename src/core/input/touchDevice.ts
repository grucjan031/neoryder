/** `forced` (`?touch=1`) trzyma sterowanie dotykowe także przy myszy: podgląd na komputerze. */
export type TouchMode = 'off' | 'auto' | 'forced';

const overrideKey = 'neoryder.touch';

interface TouchEnvironment {
  search: string;
  maxTouchPoints: number;
  /** Czy główny wskaźnik urządzenia jest niedokładny (palec), a nie mysz lub gładzik. */
  coarsePointer: boolean;
  /** Wybór z `?touch=` zapamiętany na czas karty: gra przeładowuje stronę między scenami. */
  stored?: string | null;
}

/** Telefon lub tablet: głównym wskaźnikiem jest palec. Laptop z ekranem dotykowym zostaje przy myszy. */
export function detectTouchMode(env: TouchEnvironment): TouchMode {
  const choice = new URLSearchParams(env.search).get('touch') ?? env.stored;
  if (choice === '1') return 'forced';
  if (choice === '0') return 'off';
  return env.maxTouchPoints > 0 && env.coarsePointer ? 'auto' : 'off';
}

let current: TouchMode | undefined;

export function getTouchMode(win: Window = window): TouchMode {
  if (current) return current;
  const requested = new URLSearchParams(win.location.search).get('touch');
  let stored: string | null = null;
  try {
    if (requested !== null) win.sessionStorage.setItem(overrideKey, requested);
    stored = win.sessionStorage.getItem(overrideKey);
  } catch {
    // Bez pamięci karty działa sam parametr adresu.
  }
  current = detectTouchMode({
    search: win.location.search,
    maxTouchPoints: win.navigator.maxTouchPoints,
    coarsePointer:
      typeof win.matchMedia === 'function' &&
      win.matchMedia('(pointer: coarse)').matches,
    stored,
  });
  return current;
}
