import { z } from 'zod';
import categoryData from '../../data/weaponCategories.json';

/**
 * Sloty broni gracza (klawisze 1/2/3/4): 1 — walka wręcz (ostrze), 2 — broń główna,
 * 3 — broń podręczna, 4 — gadżet (jeden ładunek z odnowieniem). Perk `dualPrimary` z talentów
 * pozwala zająć slot 3 drugą bronią główną. Klasa slotu wynika z kategorii broni
 * (`src/data/weaponCategories.json`).
 */
export const WEAPON_SLOT_CLASSES = ['primary', 'sidearm', 'gadget'] as const;
export type WeaponSlotClass = (typeof WEAPON_SLOT_CLASSES)[number];

/** Slot ekwipunku broni palnej: `primary` = klawisz 2, `secondary` = klawisz 3. */
export type GunSlot = 'primary' | 'secondary';
export const GUN_SLOTS: readonly GunSlot[] = ['primary', 'secondary'];

const categoriesSchema = z.strictObject({
  categories: z
    .array(
      z.strictObject({
        id: z.string().min(1),
        slot: z.enum(WEAPON_SLOT_CLASSES),
      }),
    )
    .min(1)
    .refine(
      (list) => new Set(list.map((entry) => entry.id)).size === list.length,
      'Powtórzone id kategorii broni',
    ),
});

/** Kategorie w kolejności wyświetlania w warsztacie. */
export const weaponCategories = categoriesSchema.parse(categoryData).categories;
const slotOfCategory = new Map(
  weaponCategories.map((entry) => [entry.id, entry.slot]),
);

export function isWeaponCategory(id: string): boolean {
  return slotOfCategory.has(id);
}

export function categorySlotClass(category: string): WeaponSlotClass {
  return slotOfCategory.get(category) ?? 'primary';
}

/** Źródło kategorii broni (mapa definicji); oddzielone, żeby reguły dało się testować na danych z testu. */
export type CategoryOf = (weaponId: string) => string | undefined;

export function slotClassOf(
  weaponId: string,
  categoryOf: CategoryOf,
): WeaponSlotClass {
  const category = categoryOf(weaponId);
  return category === undefined ? 'primary' : categorySlotClass(category);
}

export type WeaponLoadoutIssue =
  | 'empty'
  | 'tooMany'
  | 'duplicate'
  | 'twoSidearms'
  | 'twoPrimaries'
  | 'twoGadgets';

const isGadget = (id: string, categoryOf: CategoryOf): boolean =>
  slotClassOf(id, categoryOf) === 'gadget';

/**
 * Reguły zestawu broni: 1–2 bronie palne, najwyżej jedna podręczna, druga broń główna
 * tylko z perkiem `dualPrimary`, do tego najwyżej jeden gadżet (slot 4; sam nie wystarcza).
 * `null` = zestaw poprawny.
 */
export function weaponLoadoutIssue(
  weapons: readonly string[],
  categoryOf: CategoryOf,
  dualPrimary: boolean,
): WeaponLoadoutIssue | null {
  const gadgets = weapons.filter((id) => isGadget(id, categoryOf)).length;
  const guns = weapons.length - gadgets;
  if (guns === 0) return 'empty';
  if (guns > 2) return 'tooMany';
  if (new Set(weapons).size !== weapons.length) return 'duplicate';
  if (gadgets > 1) return 'twoGadgets';
  const sidearms = weapons.filter(
    (id) => slotClassOf(id, categoryOf) === 'sidearm',
  ).length;
  if (sidearms > 1) return 'twoSidearms';
  if (guns - sidearms > 1 && !dualPrimary) return 'twoPrimaries';
  return null;
}

/** Kolejność zapisu: bronie główne, podręczna, na końcu gadżet (stabilnie). */
export function normalizeWeaponOrder(
  weapons: readonly string[],
  categoryOf: CategoryOf,
): string[] {
  const primaries = weapons.filter(
    (id) => slotClassOf(id, categoryOf) === 'primary',
  );
  const sidearms = weapons.filter(
    (id) => slotClassOf(id, categoryOf) === 'sidearm',
  );
  const gadgets = weapons.filter((id) => isGadget(id, categoryOf));
  return [...primaries, ...sidearms, ...gadgets];
}

/**
 * Naprawa zestawu ze starszego zapisu albo po utracie perka: zostaje pierwsza broń główna
 * (druga tylko z perkiem, gdy nie ma podręcznej), pierwsza podręczna i pierwszy gadżet
 * (tylko razem z bronią palną). Pusty wynik oznacza, że wywołujący musi podać broń zapasową.
 */
export function repairWeaponLoadout(
  weapons: readonly string[],
  categoryOf: CategoryOf,
  dualPrimary: boolean,
): string[] {
  const unique = [...new Set(weapons)];
  const primaries = unique.filter(
    (id) => slotClassOf(id, categoryOf) === 'primary',
  );
  const sidearm = unique.find(
    (id) => slotClassOf(id, categoryOf) === 'sidearm',
  );
  const kept = primaries.slice(0, 1);
  if (sidearm !== undefined) kept.push(sidearm);
  else if (dualPrimary && primaries[1] !== undefined) kept.push(primaries[1]);
  const gadget = unique.find((id) => isGadget(id, categoryOf));
  if (gadget !== undefined && kept.length > 0) kept.push(gadget);
  return kept;
}

/** Gadżet (slot 4) z zestawu broni albo `null`. */
export function gadgetOf(
  weapons: readonly string[],
  categoryOf: CategoryOf,
): string | null {
  return weapons.find((id) => isGadget(id, categoryOf)) ?? null;
}

export interface GunSlots {
  /** Klawisz 2. */
  primary: string | null;
  /** Klawisz 3: broń podręczna albo (z perkiem) druga główna. */
  secondary: string | null;
}

/** Rozkład znormalizowanego zestawu na sloty 2 i 3. */
export function gunSlotsOf(
  weapons: readonly string[],
  categoryOf: CategoryOf,
): GunSlots {
  const ordered = normalizeWeaponOrder(weapons, categoryOf).filter(
    (id) => !isGadget(id, categoryOf),
  );
  const first = ordered[0];
  if (first === undefined) return { primary: null, secondary: null };
  if (slotClassOf(first, categoryOf) === 'sidearm')
    return { primary: null, secondary: first };
  return { primary: first, secondary: ordered[1] ?? null };
}

/** Zestaw (kolejność zapisu) ze slotów 2 i 3. */
export function weaponsFromSlots(slots: GunSlots): string[] {
  return [slots.primary, slots.secondary].filter(
    (id): id is string => id !== null,
  );
}

/** Do których slotów może trafić broń tej klasy. */
export function slotsAccepting(
  slotClass: WeaponSlotClass,
  dualPrimary: boolean,
): GunSlot[] {
  if (slotClass === 'gadget') return [];
  if (slotClass === 'sidearm') return ['secondary'];
  return dualPrimary ? ['primary', 'secondary'] : ['primary'];
}

/**
 * Zestaw po włożeniu broni do slotu (wypiera dotychczasową zawartość slotu; ta sama broń
 * z drugiego slotu przechodzi). `null`, gdy broń do slotu nie pasuje albo zestaw byłby błędny.
 */
export function equipWeaponInSlot(
  weapons: readonly string[],
  weaponId: string,
  slot: GunSlot,
  categoryOf: CategoryOf,
  dualPrimary: boolean,
): string[] | null {
  const slotClass = slotClassOf(weaponId, categoryOf);
  if (!slotsAccepting(slotClass, dualPrimary).includes(slot)) return null;
  const gadget = gadgetOf(weapons, categoryOf);
  const current = gunSlotsOf(weapons, categoryOf);
  const next: GunSlots = {
    primary: current.primary === weaponId ? null : current.primary,
    secondary: current.secondary === weaponId ? null : current.secondary,
  };
  next[slot] = weaponId;
  // Sama broń główna zawsze zajmuje slot 2.
  if (next.primary === null && next.secondary !== null) {
    if (slotClassOf(next.secondary, categoryOf) === 'primary') {
      next.primary = next.secondary;
      next.secondary = null;
    }
  }
  const list = [
    ...weaponsFromSlots(next),
    ...(gadget !== null ? [gadget] : []),
  ];
  return weaponLoadoutIssue(list, categoryOf, dualPrimary) === null
    ? normalizeWeaponOrder(list, categoryOf)
    : null;
}

/**
 * Zestaw po włożeniu gadżetu do slotu 4 (wypiera dotychczasowy); `null`, gdy to nie gadżet
 * albo zestaw nie ma broni palnej.
 */
export function equipGadget(
  weapons: readonly string[],
  gadgetId: string,
  categoryOf: CategoryOf,
): string[] | null {
  if (!isGadget(gadgetId, categoryOf)) return null;
  const guns = weapons.filter((id) => !isGadget(id, categoryOf));
  return guns.length > 0 ? [...guns, gadgetId] : null;
}

/** Zestaw po zdjęciu broni; `null`, gdy to ostatnia broń palna (gadżet nie liczy się jako broń palna). */
export function unequipWeapon(
  weapons: readonly string[],
  weaponId: string,
  categoryOf: CategoryOf = () => undefined,
): string[] | null {
  if (!weapons.includes(weaponId)) return [...weapons];
  const list = weapons.filter((id) => id !== weaponId);
  return list.some((id) => !isGadget(id, categoryOf)) ? list : null;
}

export type WeaponKeyAction = 'weapon1' | 'weapon2' | 'weapon3' | 'weapon4';
export const WEAPON_KEY_ACTIONS: readonly WeaponKeyAction[] = [
  'weapon1',
  'weapon2',
  'weapon3',
  'weapon4',
];

/**
 * Cel klawisza slotu: `blade` (1), indeks broni w zestawie sceny (2 i 3) albo `null`
 * (pusty slot). `weapons` to kolejność broni w scenie (znormalizowany zestaw).
 */
export function weaponKeyTarget(
  action: WeaponKeyAction,
  weapons: readonly string[],
  categoryOf: CategoryOf,
): 'blade' | number | null {
  if (action === 'weapon1') return 'blade';
  const slots = gunSlotsOf(weapons, categoryOf);
  const id =
    action === 'weapon4'
      ? gadgetOf(weapons, categoryOf)
      : action === 'weapon2'
        ? slots.primary
        : slots.secondary;
  if (id === null) return null;
  const index = weapons.indexOf(id);
  return index >= 0 ? index : null;
}
