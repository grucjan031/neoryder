const NAPS_KEY = 'neoryder.hub.naps';

/** Ile razy gracz przespał porę na stacji. Zapis kosmetyczny, poza meta-progresem. */
export interface HubNaps {
  count(): number;
  add(): void;
}

export function createHubNaps(): HubNaps {
  let memory = 0;
  const count = (): number => {
    try {
      const value = Number(localStorage.getItem(NAPS_KEY) ?? 0);
      return Number.isSafeInteger(value) && value >= 0 ? value : 0;
    } catch {
      return memory;
    }
  };
  return {
    count,
    add() {
      memory = count() + 1;
      try {
        localStorage.setItem(NAPS_KEY, String(memory));
      } catch {
        // Bez dostępu do zapisu drzemka przesuwa porę tylko w adresie strony.
      }
    },
  };
}
