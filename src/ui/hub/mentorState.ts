import { powerDefinitions } from '../../combat/powers/definitions';
import { POWER_LEVELS } from '../../combat/powers/powerSchema';
import type { PowerLevel } from '../../combat/powers/powerSchema';
import type { LoadoutChoice } from '../../core/metaTypes';
import type { MetaManager } from '../../progression/meta';
import { powerAtLevel } from '../../progression/patches';
import { nextPowerPrice, powerShop } from '../../progression/powerShop';
import type { PowerPrice } from '../../progression/powerShop';

export type SpellView = Pick<
  MetaManager,
  'state' | 'level' | 'powerLevel' | 'powerSlots'
>;

/** `locked` = za niski poziom gracza, `poor` = za mało NOX; dotyczą następnego kroku spella. */
export type SpellState = 'locked' | 'poor' | 'available' | 'maxed';

export interface SpellTile {
  id: string;
  name: string;
  /** 0 = nie kupiony. */
  owned: PowerLevel | 0;
  state: SpellState;
  next: PowerPrice | null;
  /** 1-based slot ekwipunku albo `null`. */
  slot: number | null;
}

export interface SpellLevelCard {
  level: PowerLevel;
  /** Posiadany, bieżący, następny do kupienia, dalszy. */
  step: 'owned' | 'current' | 'next' | 'later';
  description: string;
  offer: PowerPrice;
  cost: number;
  cooldownS: number;
  /** Wartości poprzedniego poziomu, gdy się różnią. */
  costBefore: number | null;
  cooldownBefore: number | null;
}

/** Cena i wymagania wskazanego poziomu. */
export function levelOffer(id: string, level: PowerLevel): PowerPrice {
  const entry = powerShop.get(id)!;
  return nextPowerPrice(entry, (level - 1) as PowerLevel | 0)!;
}

export function spellTile(view: SpellView, id: string): SpellTile {
  const owned = view.powerLevel(id);
  const next = nextPowerPrice(powerShop.get(id)!, owned);
  const slot = view.state.loadout.powers.indexOf(id);
  return {
    id,
    name: powerDefinitions.get(id)!.name,
    owned,
    next,
    state: !next
      ? 'maxed'
      : view.level < next.minLevel
        ? 'locked'
        : view.state.data < next.price
          ? 'poor'
          : 'available',
    slot: slot < 0 ? null : slot + 1,
  };
}

/** Wszystkie spelle w kolejności cennika. */
export const spellTiles = (view: SpellView): SpellTile[] =>
  [...powerShop.keys()].map((id) => spellTile(view, id));

export function spellLevels(view: SpellView, id: string): SpellLevelCard[] {
  const owned = view.powerLevel(id);
  const definition = powerDefinitions.get(id)!;
  let before = powerAtLevel(id, 1);
  return POWER_LEVELS.map((level) => {
    const now = powerAtLevel(id, level);
    const card: SpellLevelCard = {
      level,
      step:
        level < owned
          ? 'owned'
          : level === owned
            ? 'current'
            : level === owned + 1
              ? 'next'
              : 'later',
      description:
        definition.levels?.[level - 1]?.description ?? definition.summary ?? '',
      offer: levelOffer(id, level),
      cost: now.cost,
      cooldownS: now.cooldownS,
      costBefore: now.cost === before.cost ? null : before.cost,
      cooldownBefore:
        now.cooldownS === before.cooldownS ? null : before.cooldownS,
    };
    before = now;
    return card;
  });
}

/** `held` = pusty slot, gdy spell siedzi już w innym. */
export type SlotAction =
  'put' | 'swap' | 'remove' | 'notOwned' | 'last' | 'held';

/** Co zrobi wybranie slotu (0-based) z tym spellem. */
export function slotAction(
  view: SpellView,
  id: string,
  slot: number,
): SlotAction {
  const { powers } = view.state.loadout;
  if (view.powerLevel(id) === 0) return 'notOwned';
  if (powers[slot] === id) return powers.length > 1 ? 'remove' : 'last';
  if (powers[slot] !== undefined) return 'swap';
  return powers.includes(id) ? 'held' : 'put';
}

/** Ekwipunek po wybraniu slotu; spell z innego slotu zamienia się miejscami. */
export function slotLoadout(
  view: SpellView,
  id: string,
  slot: number,
): LoadoutChoice | null {
  const action = slotAction(view, id, slot);
  if (action === 'notOwned' || action === 'last' || action === 'held')
    return null;
  const { loadout } = view.state;
  const powers = [...loadout.powers];
  if (action === 'remove') powers.splice(slot, 1);
  else if (action === 'put') powers.push(id);
  else {
    const from = powers.indexOf(id);
    if (from >= 0) powers[from] = powers[slot]!;
    powers[slot] = id;
  }
  return { ...loadout, powers };
}

/** Opis poziomu podzielony na zwykły tekst i liczby do wyróżnienia. */
export function highlightNumbers(
  text: string,
): { text: string; strong: boolean }[] {
  return text
    .split(/(\d+(?:[.,]\d+)?(?:\s?%|°|×|\s(?:m|s)(?![\p{L}\d]))?)/u)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, strong: /^\d/.test(part) }));
}
