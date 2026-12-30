import copy from '../../data/ui/workshopComparison.pl.json';
import { getLanguage } from '../../core/i18n';
import { z } from 'zod';
import { allyDefinitions } from '../../allies/allySchema';
import { isAllyUnlocked } from '../../allies/roster';
import {
  allyLevel,
  allyProgression,
  allyStats,
  gearDefinitions,
} from '../../allies/progression';
import { missionCatalog } from '../../world/missionCatalog';
import squadText from '../../data/ui/squad.pl.json';
import type { MetaState } from '../../core/metaTypes';
import {
  bladeDefinitions,
  isAvailableBlade,
} from '../../combat/melee/bladeSchema';
import { powerDefinitions } from '../../combat/powers/registry';
import {
  weaponCategoryOf,
  weaponDefinitions,
  weaponSlotClass,
} from '../../combat/weapons/weaponSchema';
import {
  GUN_SLOTS,
  type GunSlot,
  equipGadget,
  equipWeaponInSlot,
  gadgetOf,
  gunSlotsOf,
  slotsAccepting,
  unequipWeapon,
  categorySlotClass,
  weaponCategories,
} from '../../combat/weapons/weaponSlots';
import { skinDefinitions } from '../../progression/skinSchema';
import type { WeaponDefinition } from '../../combat/weapons/weaponSchema';
import type { LoadoutChoice } from '../../core/metaTypes';
import { Stats } from '../../core/stats';
import { tuning } from '../../core/tuning';
import { adsMagnification } from '../../player/fpsCamera';
import type { MetaManager } from '../../progression/meta';
import { availableLegends } from '../../progression/legendarySchema';
import { achievementDefinitions } from '../../progression/achievementsSchema';
import {
  isWorkshopOffer,
  LEGACY_SLOT_UNLOCKS,
  unlockDefinitions,
} from '../../progression/unlocksSchema';
import type { UnlockDefinition } from '../../progression/unlocksSchema';
import {
  MODULE_SLOTS,
  type ModuleSlot,
  moduleDefinitions,
  moduleFitsWeapon,
  sanitizeModules,
} from '../../progression/moduleSchema';
import {
  coreDefinitions,
  type CorePath,
  type CoreDefinition,
} from '../../progression/coreDefinitions';
import { moddedWeapon } from '../../progression/moddedWeapon';
import playerData from '../../data/scenes/roomPlayer.json';
import textData from '../../data/ui/workshop.pl.json';

export const workshopText = z
  .object({
    squad: z.object({
      level: z.string(),
      xp: z.string(),
      maxLevel: z.string(),
      unlocked: z.string(),
      requires: z.string(),
      gear: z.string(),
      equippedBy: z.string(),
      hp: z.string(),
      accuracy: z.string(),
      base: z.string(),
      current: z.string(),
      role: z.object({ rifleman: z.string(), support: z.string() }),
    }),
    builds: z.object({
      title: z.string(),
      slot: z.string(),
      save: z.string(),
      apply: z.string(),
      remove: z.string(),
      compare: z.string(),
      comparison: z.string(),
      missing: z.string(),
      invalid: z.string(),
      empty: z.string(),
    }),
    cosmetics: z.object({
      blade: z.string(),
      neon: z.string(),
      outfit: z.string(),
    }),
    skins: z.object({
      title: z.string(),
      factory: z.string(),
      equip: z.string(),
      equipped: z.string(),
      buyData: z.string(),
      achievement: z.string(),
      preview: z.string(),
      rarity: z.object({
        standard: z.string(),
        rzadki: z.string(),
        elitarny: z.string(),
        mistrzowski: z.string(),
      }),
    }),
    unlocks: z.object({
      title: z.string(),
      owned: z.string(),
      buy: z.string(),
      requiredLevel: z.string(),
      notEnough: z.object({ data: z.string() }),
      groups: z.object({
        weapon: z.string(),
        power: z.string(),
        blade: z.string(),
        skin: z.string(),
        slot: z.string(),
        core: z.string(),
        module: z.string(),
      }),
    }),
    header: z.object({
      data: z.string(),
      level: z.string(),
    }),
    currency: z.object({ data: z.string() }),
    preview: z.object({
      title: z.string(),
      unavailable: z.string(),
      switchLabel: z.string(),
    }),
    equipment: z.object({
      title: z.string(),
      blade: z.string(),
      weapons: z.string(),
      powers: z.string(),
      counter: z.string(),
      slotOrder: z.string(),
      powerLevel: z.string(),
      fullHint: z.string(),
      lastHint: z.string(),
      coreSlots: z.object({ blade: z.string(), power: z.string() }),
      bladeCoreUnavailable: z.string(),
      moduleSlot: z.string(),
      moduleSlots: z.object({
        muzzle: z.string(),
        cell: z.string(),
        optic: z.string(),
        grip: z.string(),
      }),
      emptyModule: z.string(),
      slotLimitHint: z.string(),
    }),
    shop: z.object({
      pickHint: z.string(),
      priceFree: z.string(),
      purchased: z.string(),
      confirm: z.object({
        title: z.string(),
        message: z.string(),
        confirm: z.string(),
        cancel: z.string(),
      }),
      title: z.string(),
      tabsLabel: z.string(),
      tabs: z.object({
        weapon: z.string(),
        module: z.string(),
        equipment: z.string(),
        unlocks: z.string(),
      }),
      listLabel: z.object({ weapon: z.string(), module: z.string() }),
      equip: z.string(),
      unequip: z.string(),
      equipWeapon: z.string(),
      unequipWeapon: z.string(),
      state: z.object({
        equipped: z.string(),
        inLoadout: z.string(),
        owned: z.string(),
      }),
      price: z.string(),
      slot: z.string(),
      target: z.string(),
      fits: z.string(),
      tryOn: z.string(),
      slotsLabel: z.string(),
      emptySlot: z.string(),
      compareModule: z.string(),
      compareWeapon: z.string(),
      statsOnly: z.string(),
      noChange: z.string(),
      columns: z.object({
        stat: z.string(),
        before: z.string(),
        after: z.string(),
      }),
      trend: z.object({
        better: z.string(),
        worse: z.string(),
        changed: z.string(),
        same: z.string(),
      }),
      blocked: z.object({
        unfit: z.string(),
        slots: z.string(),
        full: z.string(),
        last: z.string(),
        noWeapon: z.string(),
        melee: z.string(),
      }),
    }),
    arsenal: z.object({
      drop: z.string(),
      fragments: z.object({
        one: z.string(),
        few: z.string(),
        many: z.string(),
      }),
      ratings: z.object({
        damage: z.string(),
        rate: z.string(),
        accuracy: z.string(),
        control: z.string(),
        range: z.string(),
        cooling: z.string(),
      }),
      slotKey: z.string(),
      slots: z.object({
        melee: z.string(),
        primary: z.string(),
        secondary: z.string(),
        secondaryDual: z.string(),
        gadget: z.string(),
      }),
      sections: z.object({
        melee: z.string(),
        primary: z.string(),
        sidearm: z.string(),
        gadget: z.string(),
      }),
      sectionHints: z.object({
        melee: z.string(),
        primary: z.string(),
        sidearm: z.string(),
        sidearmDual: z.string(),
        gadget: z.string(),
      }),
      categories: z.record(z.string(), z.string()),
      emptySlot: z.string(),
      stripLabel: z.string(),
      equipIn: z.string(),
      inSlot: z.string(),
      replaces: z.string(),
      equippedBlade: z.string(),
      chooseBlade: z.string(),
      dualPerk: z.string(),
      selectLabel: z.string(),
    }),
    stats: z.object({
      damage: z.string(),
      fireRate: z.string(),
      dps: z.string(),
      arcDps: z.string(),
      lobDps: z.string(),
      rangeM: z.string(),
      chainCount: z.string(),
      chainFalloff: z.string(),
      drawS: z.string(),
      perfectS: z.string(),
      perfectBonus: z.string(),
      explosionDamage: z.string(),
      radiusM: z.string(),
      clusterCount: z.string(),
      hipSpread: z.string(),
      aimSpread: z.string(),
      aimIn: z.string(),
      zoom: z.string(),
      recoil: z.string(),
      heatPerShot: z.string(),
      heatPerS: z.string(),
      heatCapacity: z.string(),
      shots: z.string(),
      projectileSpeed: z.string(),
      pierce: z.string(),
      ricochets: z.string(),
      cooldownS: z.string(),
      stunS: z.string(),
      pulseRadiusM: z.string(),
      coneDeg: z.string(),
      jamS: z.string(),
    }),
    units: z.object({
      perS: z.string(),
      deg: z.string(),
      s: z.string(),
      pct: z.string(),
      times: z.string(),
      m: z.string(),
      mPerS: z.string(),
      none: z.string(),
    }),
    weaponDescriptions: z.record(z.string(), z.string()),
    bladeNames: z.record(z.string(), z.string()),
    bladeDescriptions: z.record(z.string(), z.string()),
    slotNames: z.record(z.string(), z.string()),
    errors: z.object({ generic: z.string(), skinUnavailable: z.string() }),
  })
  .parse(textData);

export type ItemKind =
  'weapon' | 'power' | 'blade' | 'slot' | 'module' | 'skin' | 'core';
export const ITEM_KINDS: readonly ItemKind[] = [
  'weapon',
  'power',
  'blade',
  'slot',
  'module',
  'core',
];

/** Podzbiór `MetaManager` potrzebny do stanu warsztatu (tylko publiczne gettery). */
export type MetaView = Pick<
  MetaManager,
  | 'level'
  | 'dualPrimary'
  | 'powerSlots'
  | 'powerLevel'
  | 'moduleSlotsPerWeapon'
  | 'isUnlocked'
  | 'state'
>;

export type RowStatus =
  'owned' | 'buyable' | 'legend' | 'drop' | 'achievement' | 'level' | 'data';

export interface UnlockRow {
  gen?: 1 | 2;
  description?: string;
  id: string;
  kind: ItemKind;
  name: string;
  cost: { data: number };
  minLevel: number | undefined;
  /** Id i tytuł naszywki, której brakuje do zakupu (status `achievement`). */
  requires?: { id: string; title: string };
  fragmentsLeft?: number;
  status: RowStatus;
}

export function splitId(id: string): { kind: ItemKind; key: string } {
  const separator = id.indexOf(':');
  return {
    kind: id.slice(0, separator) as ItemKind,
    key: id.slice(separator + 1),
  };
}

export function itemName(kind: ItemKind, key: string): string {
  switch (kind) {
    case 'core':
      return coreDefinitions.get(key)?.name ?? key;
    case 'skin':
      return skinDefinitions.get(key)?.name ?? key;
    case 'weapon':
      return weaponDefinitions.get(key)?.name ?? key;
    case 'power':
      return powerDefinitions.get(key)?.name ?? key;
    case 'blade':
      return (
        workshopText.bladeNames[key] ?? bladeDefinitions.get(key)?.id ?? key
      );
    case 'slot':
      return workshopText.slotNames[key] ?? key;
    case 'module':
      return moduleDefinitions.get(key)?.name ?? key;
  }
}

/** Kolejność sprawdzeń jak w `MetaManager.buyUnlock`: naszywka, poziom, NOX. */
export function rowStatus(
  state: {
    level: number;
    data: number;
    owned: boolean;
    achievementMissing?: boolean;
  },
  def: UnlockDefinition | undefined,
): RowStatus {
  if (state.owned) return 'owned';
  if (!def) return 'level';
  if (state.achievementMissing) return 'achievement';
  if (def.minLevel !== undefined && state.level < def.minLevel) return 'level';
  if (state.data < def.cost.data) return 'data';
  return 'buyable';
}

/** Wiersze odblokowań: pozycje z `unlocks.json`, potem posiadane pozycje startowe spoza listy zakupów. */
export function unlockRows(
  view: MetaView,
  defs: ReadonlyMap<string, UnlockDefinition> = unlockDefinitions,
): UnlockRow[] {
  const { data, unlocks, achievements } = view.state;
  const ids = [...defs.keys()];
  for (const id of unlocks)
    // Spelle sprzedaje mentor, warsztat tylko obsadza sloty.
    if (
      !defs.has(id) &&
      !id.startsWith('power:') &&
      !LEGACY_SLOT_UNLOCKS.includes(id)
    )
      ids.push(id);
  return ids
    .filter((id) => isWorkshopOffer(id, unlocks))
    .map((id) => {
      const def = defs.get(id);
      const { kind, key } = splitId(id);
      const required = def?.requiresAchievement;
      const missing =
        required !== undefined && !achievements.unlocked.includes(required);
      return {
        id,
        kind,
        ...(kind === 'core'
          ? {
              gen: 2 as const,
              description: coreDefinitions.get(key)?.description,
            }
          : {}),
        ...(kind === 'module' ? { gen: moduleDefinitions.get(key)?.gen } : {}),
        name: itemName(kind, key),
        cost: { data: def?.cost.data ?? 0 },
        minLevel: def?.minLevel,
        ...(required !== undefined && missing
          ? {
              requires: {
                id: required,
                title: achievementDefinitions.get(required)?.title ?? required,
              },
            }
          : {}),
        status: rowStatus(
          {
            level: view.level,
            data,
            owned: view.isUnlocked(id),
            achievementMissing: missing,
          },
          def,
        ),
      };
    });
}

/** Grupy w kolejności Bronie, Moce, Ostrza, Sloty; w grupie posiadane startowe na początku. */
export function groupRows(
  rows: readonly UnlockRow[],
): { kind: ItemKind; rows: UnlockRow[] }[] {
  return ITEM_KINDS.map((kind) => ({
    kind,
    rows: rows
      .filter((row) => row.kind === kind)
      .sort(
        (a, b) => Number(b.status === 'owned') - Number(a.status === 'owned'),
      ),
  })).filter((group) => group.rows.length > 0);
}

/**
 * Przełącza pozycję na liście wyboru (kolejność = kolejność wyboru).
 * Zwraca nową listę albo `null`, gdy zmiana łamie reguły: ponad limit slotów
 * lub odznaczenie ostatniej pozycji.
 */
export function toggleSelection(
  list: readonly string[],
  key: string,
  slots: number,
): string[] | null {
  if (list.includes(key)) {
    if (list.length <= 1) return null;
    return list.filter((entry) => entry !== key);
  }
  if (list.length >= slots) return null;
  return [...list, key];
}

export interface ChoiceOption {
  key: string;
  name: string;
  selected: boolean;
  /** 1-based pozycja w ekwipunku (tylko wybrane). */
  order: number | null;
  /** `full` (limit slotów), `last` (ostatnia pozycja) albo `null` (zmiana dozwolona). */
  blocked: 'full' | 'last' | null;
  /** Poziom spella (1–3). */
  level: number;
  description: string;
}

/** Slot broni palnej w ekwipunku: klawisz, zawartość i bronie, które można do niego włożyć. */
export interface GunSlotState {
  slot: UiSlot;
  key: 2 | 3 | 4;
  label: string;
  selected: string;
  options: { id: string; name: string; category: string }[];
}

export interface EquipmentState {
  cores: {
    path: CorePath;
    blocked: boolean;
    selected: string;
    options: CoreDefinition[];
  }[];
  blades: { key: string; name: string; selected: boolean }[];
  guns: GunSlotState[];
  powers: { options: ChoiceOption[]; used: number; slots: number };
  modules: {
    weaponId: string;
    weaponName: string;
    slots: {
      slot: ModuleSlot;
      selected: string;
      /** Puste gniazdo zablokowane limitem dodatków na broń. */
      blocked: boolean;
      options: { id: string; name: string; description: string }[];
    }[];
  }[];
}

function choiceOptions(
  view: MetaView,
  kind: 'power',
  selected: readonly string[],
  slots: number,
): ChoiceOption[] {
  return view.state.unlocks
    .map(splitId)
    .filter((entry) => entry.kind === kind)
    .map(({ key }) => {
      const index = selected.indexOf(key);
      const isSelected = index >= 0;
      let blocked: ChoiceOption['blocked'] = null;
      if (toggleSelection(selected, key, slots) === null)
        blocked = isSelected ? 'last' : 'full';
      return {
        key,
        name: itemName(kind, key),
        selected: isSelected,
        order: isSelected ? index + 1 : null,
        blocked,
        level: view.powerLevel(key) || 1,
        description: powerDefinitions.get(key)?.summary ?? '',
      };
    });
}

/** Slot ekwipunku z bronią: 2 i 3 to broń palna, 4 to gadżet. */
export type UiSlot = GunSlot | 'gadget';
export const UI_SLOTS: readonly UiSlot[] = [...GUN_SLOTS, 'gadget'];

export const GUN_SLOT_KEY: Record<UiSlot, 2 | 3 | 4> = {
  primary: 2,
  secondary: 3,
  gadget: 4,
};

export function gunSlotLabel(slot: UiSlot, dualPrimary: boolean): string {
  const slots = workshopText.arsenal.slots;
  if (slot === 'gadget') return slots.gadget;
  if (slot === 'primary') return slots.primary;
  return dualPrimary ? slots.secondaryDual : slots.secondary;
}

export function categoryName(category: string): string {
  return workshopText.arsenal.categories[category] ?? category;
}

/**
 * Nazwa kategorii do pokazania obok nazwy slotu/sekcji. Gdy slot ma tylko jedną kategorię
 * (gadżet), kategoria powtarzałaby slot („Gadżet · Gadżety”), więc zwraca null.
 */
export function categoryLabelInSection(category: string): string | null {
  const slotClass = categorySlotClass(category);
  const siblings = weaponCategories.filter((entry) => entry.slot === slotClass);
  return siblings.length > 1 ? categoryName(category) : null;
}

/** Posiadane bronie w kolejności kategorii z danych (potem kolejność zakupów). */
function ownedWeaponIds(view: MetaView): string[] {
  const owned = view.state.unlocks
    .map(splitId)
    .filter(
      (entry) => entry.kind === 'weapon' && weaponDefinitions.has(entry.key),
    )
    .map((entry) => entry.key);
  return sortByCategory(owned);
}

const categoryIndex = (weaponId: string): number =>
  weaponCategories.findIndex(
    (entry) => entry.id === weaponCategoryOf(weaponId),
  );

function sortByCategory(ids: readonly string[]): string[] {
  return ids
    .map((id, index) => ({ id, index }))
    .sort(
      (a, b) => categoryIndex(a.id) - categoryIndex(b.id) || a.index - b.index,
    )
    .map((entry) => entry.id);
}

/** Pasek slotów 1/2/3: co jest w każdym slocie ekwipunku. */
export interface LoadoutSlotView {
  key: 1 | 2 | 3 | 4;
  slot: 'melee' | UiSlot;
  label: string;
  itemId: string | null;
  name: string | null;
  category: string | null;
}

export function loadoutSlots(view: MetaView): LoadoutSlotView[] {
  const { loadout } = view.state;
  const guns = gunSlotsOf(loadout.weapons, weaponCategoryOf);
  return [
    {
      key: 1,
      slot: 'melee',
      label: workshopText.arsenal.slots.melee,
      itemId: `blade:${loadout.blade}`,
      name: itemName('blade', loadout.blade),
      category: null,
    },
    ...UI_SLOTS.map((slot): LoadoutSlotView => {
      const id =
        slot === 'gadget'
          ? gadgetOf(loadout.weapons, weaponCategoryOf)
          : guns[slot];
      const category = id ? weaponCategoryOf(id) : undefined;
      return {
        key: GUN_SLOT_KEY[slot],
        slot,
        label: gunSlotLabel(slot, view.dualPrimary),
        itemId: id ? `weapon:${id}` : null,
        name: id ? itemName('weapon', id) : null,
        category: category ? categoryLabelInSection(category) : null,
      };
    }),
  ];
}

/** Ekwipunek z nowym zestawem broni; dodatki broni spoza zestawu znikają. */
function withWeapons(view: MetaView, weapons: string[]): LoadoutChoice {
  const current = view.state.loadout;
  return {
    ...current,
    weapons,
    modules: Object.fromEntries(
      Object.entries(current.modules).filter(([id]) => weapons.includes(id)),
    ),
  };
}

/** Ekwipunek po włożeniu broni do slotu 2 albo 3; `null`, gdy broń tam nie pasuje. */
export function equipWeaponLoadout(
  view: MetaView,
  weaponId: string,
  slot: UiSlot,
): LoadoutChoice | null {
  const weapons =
    slot === 'gadget'
      ? equipGadget(view.state.loadout.weapons, weaponId, weaponCategoryOf)
      : equipWeaponInSlot(
          view.state.loadout.weapons,
          weaponId,
          slot,
          weaponCategoryOf,
          view.dualPrimary,
        );
  return weapons ? withWeapons(view, weapons) : null;
}

/** Ekwipunek po opróżnieniu slotu; `null`, gdy to ostatnia broń palna. */
export function unequipWeaponLoadout(
  view: MetaView,
  weaponId: string,
): LoadoutChoice | null {
  const weapons = unequipWeapon(
    view.state.loadout.weapons,
    weaponId,
    weaponCategoryOf,
  );
  return weapons ? withWeapons(view, weapons) : null;
}

/** Sloty, do których broń może trafić przy obecnych talentach. */
export function weaponTargets(view: MetaView, weaponId: string): UiSlot[] {
  const slotClass = weaponSlotClass(weaponId);
  if (slotClass === 'gadget') return ['gadget'];
  return slotsAccepting(slotClass, view.dualPrimary);
}

export function equipmentState(view: MetaView): EquipmentState {
  const { loadout, unlocks } = view.state;
  const powerSlots = view.powerSlots;
  const guns = gunSlotsOf(loadout.weapons, weaponCategoryOf);
  const owned = ownedWeaponIds(view);
  return {
    cores: (['blade', 'power'] as const).map((path) => ({
      path,
      blocked:
        path === 'blade' && !bladeDefinitions.get(loadout.blade)?.upgradeable,
      selected: loadout.cores?.[path] ?? '',
      options: [...coreDefinitions.values()].filter(
        (core) => core.path === path && view.isUnlocked(`core:${core.id}`),
      ),
    })),
    blades: unlocks
      .map(splitId)
      .filter((entry) => entry.kind === 'blade' && isAvailableBlade(entry.key))
      .map(({ key }) => ({
        key,
        name: itemName('blade', key),
        selected: loadout.blade === key,
      })),
    guns: UI_SLOTS.map((slot) => ({
      slot,
      key: GUN_SLOT_KEY[slot],
      label: gunSlotLabel(slot, view.dualPrimary),
      selected:
        (slot === 'gadget'
          ? gadgetOf(loadout.weapons, weaponCategoryOf)
          : guns[slot]) ?? '',
      options: owned
        .filter((id) => weaponTargets(view, id).includes(slot))
        .map((id) => ({
          id,
          name: itemName('weapon', id),
          category: categoryName(weaponCategoryOf(id) ?? ''),
        })),
    })),
    powers: {
      options: choiceOptions(view, 'power', loadout.powers, powerSlots),
      used: loadout.powers.length,
      slots: powerSlots,
    },
    modules: loadout.weapons.map((weaponId) => {
      const installed = loadout.modules[weaponId] ?? [];
      const selectedOf = (slot: ModuleSlot): string =>
        installed.find((id) => moduleDefinitions.get(id)?.slot === slot) ?? '';
      const used = MODULE_SLOTS.filter((slot) => selectedOf(slot)).length;
      return {
        weaponId,
        weaponName: itemName('weapon', weaponId),
        slots: moduleSlotsFor(weaponId).map((slot) => ({
          slot,
          selected: selectedOf(slot),
          blocked: !selectedOf(slot) && used >= view.moduleSlotsPerWeapon,
          options: [...moduleDefinitions.values()]
            .filter(
              (module) =>
                view.isUnlocked(`module:${module.id}`) &&
                moduleFitsWeapon(module, weaponId) &&
                module.slot === slot,
            )
            .map(({ id, name, description }) => ({ id, name, description })),
        })),
      };
    }),
  };
}

function moduleSlotsFor(weaponId: string): readonly ModuleSlot[] {
  const def = weaponDefinitions.get(weaponId);
  if (def?.fireMode !== 'lob' || !def.draw) return MODULE_SLOTS;
  const compatible = [...moduleDefinitions.values()].filter((module) =>
    moduleFitsWeapon(module, weaponId),
  );
  return MODULE_SLOTS.filter((slot) =>
    compatible.some((module) => module.slot === slot),
  );
}

export interface PreviewTarget {
  weaponId: string;
  /** Moduły widoczne na podglądzie: tylko poprawne, zgodne i w limicie slotów. */
  moduleIds: string[];
}

/**
 * Broń pokazywana w podglądzie 3D: wybrana (`wanted`), o ile jest w ekwipunku,
 * inaczej pierwsza z ekwipunku; `null`, gdy ekwipunek jest pusty.
 */
export function previewTarget(
  view: MetaView,
  wanted?: string,
): PreviewTarget | null {
  const { weapons, modules } = view.state.loadout;
  const weaponId =
    wanted !== undefined && weapons.includes(wanted) ? wanted : weapons[0];
  if (weaponId === undefined) return null;
  return {
    weaponId,
    moduleIds: sanitizeModules([weaponId], modules)[weaponId] ?? [],
  };
}

export type LoadoutPart = 'powers';

/** Nowy ekwipunek po przełączeniu pozycji albo `null`, gdy UI musi to zablokować. */
export function nextLoadout(
  view: MetaView,
  part: LoadoutPart,
  key: string,
): LoadoutChoice | null {
  const current = view.state.loadout;
  const list = toggleSelection(current[part], key, view.powerSlots);
  if (!list) return null;
  return { ...current, [part]: list };
}

/** Indeks pola wskazuje stały slot, niezależnie od pustych miejsc w zapisie. */
export function nextModuleLoadout(
  view: MetaView,
  weaponId: string,
  slot: number,
  moduleId: string,
): LoadoutChoice {
  const current = view.state.loadout;
  const target = MODULE_SLOTS[slot];
  if (!target) throw new Error(copy.slotUnknown);
  if (moduleId && moduleDefinitions.get(moduleId)?.slot !== target)
    throw new Error(copy.wrongSlot);
  const ids = (current.modules[weaponId] ?? []).filter(
    (id) =>
      moduleDefinitions.has(id) && moduleDefinitions.get(id)?.slot !== target,
  );
  if (moduleId) ids.push(moduleId);
  ids.sort(
    (a, b) =>
      MODULE_SLOTS.findIndex(
        (slot) => moduleDefinitions.get(a)?.slot === slot,
      ) -
      MODULE_SLOTS.findIndex((slot) => moduleDefinitions.get(b)?.slot === slot),
  );
  const modules = { ...current.modules };
  const selected = ids.filter(Boolean);
  if (selected.length) modules[weaponId] = selected;
  else delete modules[weaponId];
  return { ...current, modules };
}

// ------------------------------------------------------------------ sklep

export type ShopTab = 'weapon' | 'module';

export const STAT_KEYS = [
  'damage',
  'fireRate',
  'dps',
  'rangeM',
  'chainCount',
  'chainFalloff',
  'drawS',
  'perfectS',
  'perfectBonus',
  'explosionDamage',
  'radiusM',
  'clusterCount',
  'hipSpread',
  'aimSpread',
  'aimIn',
  'zoom',
  'recoil',
  'heatPerShot',
  'heatPerS',
  'heatCapacity',
  'shots',
  'projectileSpeed',
  'pierce',
  'ricochets',
  'cooldownS',
  'stunS',
  'pulseRadiusM',
  'coneDeg',
  'jamS',
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type WeaponSheet = Record<StatKey, number | null> & {
  clusterDamage: number | null;
};
type Unit = keyof typeof workshopText.units;

/** `core`: wiersz widoczny zawsze, gdy broń ma tę statystykę; pozostałe tylko przy zmianie. */
const STAT_RULES: Record<
  StatKey,
  { better: 'higher' | 'lower' | 'neutral'; core: boolean; unit: Unit }
> = {
  damage: { better: 'higher', core: true, unit: 'none' },
  fireRate: { better: 'higher', core: true, unit: 'perS' },
  dps: { better: 'higher', core: true, unit: 'perS' },
  rangeM: { better: 'higher', core: true, unit: 'm' },
  chainCount: { better: 'higher', core: true, unit: 'none' },
  chainFalloff: { better: 'lower', core: true, unit: 'pct' },
  drawS: { better: 'lower', core: true, unit: 's' },
  perfectS: { better: 'higher', core: true, unit: 's' },
  perfectBonus: { better: 'higher', core: true, unit: 'pct' },
  explosionDamage: { better: 'higher', core: true, unit: 'none' },
  radiusM: { better: 'higher', core: true, unit: 'm' },
  clusterCount: { better: 'higher', core: true, unit: 'none' },
  hipSpread: { better: 'lower', core: true, unit: 'deg' },
  aimSpread: { better: 'lower', core: false, unit: 'deg' },
  aimIn: { better: 'lower', core: false, unit: 's' },
  zoom: { better: 'neutral', core: false, unit: 'times' },
  recoil: { better: 'lower', core: true, unit: 'pct' },
  heatPerShot: { better: 'lower', core: true, unit: 'none' },
  heatPerS: { better: 'lower', core: true, unit: 'perS' },
  heatCapacity: { better: 'higher', core: false, unit: 'none' },
  shots: { better: 'higher', core: true, unit: 'none' },
  projectileSpeed: { better: 'higher', core: false, unit: 'mPerS' },
  pierce: { better: 'higher', core: false, unit: 'none' },
  ricochets: { better: 'higher', core: false, unit: 'none' },
  cooldownS: { better: 'lower', core: true, unit: 's' },
  stunS: { better: 'higher', core: true, unit: 's' },
  pulseRadiusM: { better: 'higher', core: true, unit: 'm' },
  coneDeg: { better: 'neutral', core: true, unit: 'deg' },
  jamS: { better: 'higher', core: true, unit: 's' },
};

/** Bazowa pojemność cieplna gracza: ta sama statystyka `Stats`, z której korzysta broń. */
const playerStats = new Stats({ heatCapacity: playerData.heatCapacity });

const round = (value: number): number => Math.round(value * 100) / 100;

/** Liczby karty broni wyliczone z definicji (po łatkach modułów) i `tuning.player.aim`. */
export function rifleRatings(id: string) {
  const definition = weaponDefinitions.get(id);
  if (
    !definition ||
    definition.fireMode !== 'projectile' ||
    !definition.recoil ||
    !definition.damageFalloff
  )
    return;
  const sheet = weaponSheet(definition);
  return {
    definition,
    values: {
      damage: definition.damage,
      rate: definition.fireRateHz,
      accuracy: 1 / (1 + (sheet.aimSpread ?? 0)),
      control:
        1 /
        (1 +
          Math.hypot(
            definition.recoil.verticalDeg,
            definition.recoil.horizontalDeg,
          )),
      range: definition.damageFalloff.endM,
      cooling: sheet.shots ?? 0,
    },
  };
}

export function weaponSheet(def: WeaponDefinition): WeaponSheet {
  const aim = tuning.player.aim;
  const capacity =
    playerStats.get('heatCapacity') * (def.heatCapacityScale ?? 1);
  const arc = def.fireMode === 'arc' ? def : null;
  const lob = def.fireMode === 'lob' ? def : null;
  const stun = def.fireMode === 'stun' ? def : null;
  const emp = def.fireMode === 'emp' ? def : null;
  const gadget = stun ?? emp;
  const shared = {
    rangeM: arc?.rangeM ?? stun?.rangeM ?? null,
    chainCount: arc?.chainCount ?? stun?.chain.count ?? null,
    chainFalloff: arc
      ? round(arc.chainFalloff * 100)
      : stun
        ? round(stun.chain.durationFalloff * 100)
        : null,
    cooldownS: gadget ? round(gadget.chargeCooldownS) : null,
    stunS: stun ? round(stun.stun.durationS) : null,
    pulseRadiusM: emp ? round(emp.radiusM) : null,
    coneDeg: emp ? round(emp.coneDeg) : null,
    jamS: emp ? round(emp.jam.durationS) : null,
    drawS: lob?.draw ? round(lob.draw.durationS) : null,
    perfectS: lob?.draw?.windowS ?? null,
    perfectBonus: lob?.draw ? round((lob.draw.perfectScale - 1) * 100) : null,
    explosionDamage: lob?.explosionDamage ?? null,
    radiusM: lob?.radiusM ?? null,
    clusterCount: lob?.cluster?.count ?? null,
    clusterDamage: lob?.cluster?.damage ?? null,
    aimIn: round(aim.inS * (def.aimInScale ?? 1)),
    zoom: round(adsMagnification(def, tuning.camera.fov)),
    heatCapacity: lob?.draw ? null : round(capacity),
  };
  if (def.fireMode === 'stun' || def.fireMode === 'emp')
    return {
      ...shared,
      damage: round(
        emp
          ? Math.max(emp.damage, ...Object.values(emp.tagDamage))
          : def.damage,
      ),
      fireRate: null,
      dps: null,
      hipSpread: null,
      aimSpread: null,
      recoil: null,
      heatPerShot: null,
      heatPerS: null,
      shots: null,
      projectileSpeed: null,
      pierce: null,
      ricochets: null,
    };
  if (def.fireMode === 'beam')
    return {
      ...shared,
      damage: null,
      fireRate: null,
      dps: round(def.dps),
      hipSpread: null,
      aimSpread: null,
      recoil: null,
      heatPerShot: null,
      heatPerS: round(def.heatPerS),
      shots: null,
      projectileSpeed: null,
      pierce: null,
      ricochets: null,
    };
  const rate = lob?.draw
    ? 1 / (1 / def.fireRateHz + lob.draw.durationS)
    : def.fireRateHz;
  const cold = !!lob?.draw;
  const perShot =
    def.damage * (def.fireMode === 'spread' ? def.pellets : 1) +
    (def.fireMode === 'projectile' && def.echo
      ? def.damage * def.echo.damageScale
      : 0) +
    (def.fireMode === 'lob'
      ? def.explosionDamage +
        (def.cluster ? def.cluster.count * def.cluster.damage : 0)
      : 0);
  return {
    ...shared,
    damage: round(def.fireMode === 'lob' ? def.damage : perShot),
    fireRate: round(rate),
    dps: Math.round(perShot * rate),
    hipSpread:
      def.fireMode === 'arc'
        ? null
        : round(def.spreadDeg * (def.hipSpreadScale ?? 1)),
    aimSpread:
      def.fireMode === 'arc'
        ? null
        : round(def.spreadDeg * aim.spread * (def.aimSpreadScale ?? 1)),
    recoil: round((def.recoilScale ?? 1) * 100),
    heatPerShot: cold ? null : round(def.heatPerShot),
    heatPerS: null,
    shots: cold ? null : Math.ceil(capacity / def.heatPerShot - 1e-9),
    projectileSpeed: def.fireMode === 'arc' ? null : round(def.projectileSpeed),
    pierce: def.fireMode === 'arc' ? null : def.pierceCount,
    ricochets: def.fireMode === 'arc' ? null : (def.ricochets ?? 0),
  };
}

export type StatTrend = 'better' | 'worse' | 'changed' | 'same';

export interface StatLine {
  key: StatKey | 'maxHealth' | 'accuracy';
  label: string;
  /** Wartość bazowa z jednostką; `null`, gdy karta nie ma porównania. */
  before: string | null;
  after: string;
  trend: StatTrend;
  beforeHint?: string;
  afterHint?: string;
}

export function squadCards(state: MetaState) {
  return [...allyDefinitions.values()].map((def) => {
    const progress = state.allies[def.id] ?? { xp: 0, gear: null };
    const level = allyLevel(progress.xp);
    const unlocked = isAllyUnlocked(def, state.campaign.completed);
    const missionId = def.unlock?.mission;
    const mission = missionId && missionCatalog.get(missionId);
    const lockedHint =
      !unlocked && missionId
        ? squadText.locked.replace(
            '{mission}',
            mission
              ? `${String(mission.number).padStart(2, '0')} · ${mission.title}`
              : missionId,
          )
        : null;
    const stats = allyStats(def, progress);
    const lines: StatLine[] = (
      ['maxHealth', 'damage', 'accuracy'] as const
    ).map((key) => {
      const before = stats.getBase(key);
      const after = stats.get(key);
      const format = (n: number) =>
        key === 'accuracy'
          ? `${round(n * 100).toLocaleString(getLanguage())}%`
          : round(n).toLocaleString(getLanguage());
      return {
        key,
        label:
          key === 'damage'
            ? workshopText.stats.damage
            : key === 'accuracy'
              ? workshopText.squad.accuracy
              : workshopText.squad.hp,
        before: format(before),
        after: format(after),
        trend: before === after ? 'same' : after > before ? 'better' : 'worse',
      };
    });
    const gear = [...gearDefinitions.values()]
      .filter((item) => item.allowed.includes(def.id))
      .map((item) => {
        const ownerId = Object.entries(state.allies).find(
          ([, member]) => member.gear === item.id,
        )?.[0];
        return {
          item,
          owned: state.unlocks.includes(`allyGear:${item.id}`),
          equipped: progress.gear === item.id,
          owner:
            ownerId && ownerId !== def.id
              ? allyDefinitions.get(ownerId)?.name
              : undefined,
          affordable: state.data >= item.cost.data,
        };
      });
    return {
      id: def.id,
      name: def.name,
      role: workshopText.squad.role[def.role],
      lockedHint,
      xp: progress.xp,
      level,
      floor: allyProgression.thresholds[level - 1]!,
      next: allyProgression.thresholds[level],
      abilities: def.abilities.map((ability) => ({
        ...ability,
        unlocked: level >= ability.unlockLevel,
      })),
      gear,
      lines,
    };
  });
}

function formatStat(key: StatKey, sheet: WeaponSheet): string {
  const value = sheet[key];
  if (value === null) return '—';
  if (key === 'clusterCount')
    return `${value} × ${sheet.clusterDamage?.toLocaleString(getLanguage())}`;
  const unit = workshopText.units[STAT_RULES[key].unit];
  return `${value.toLocaleString(getLanguage())}${unit}`;
}

function dpsHint(sheet: WeaponSheet | null): string | undefined {
  if (sheet?.rangeM != null) return workshopText.stats.arcDps;
  if (sheet?.radiusM != null) return workshopText.stats.lobDps;
  return undefined;
}

/**
 * Wiersze tabeli statystyk. Bez `before` — same wartości podstawowe; z `before` —
 * wartości podstawowe i każda, która się zmieniła, z oceną zmiany.
 */
export function statLines(
  after: WeaponSheet,
  before: WeaponSheet | null,
): StatLine[] {
  const lines: StatLine[] = [];
  for (const key of STAT_KEYS) {
    const rule = STAT_RULES[key];
    const now = after[key];
    const was = before ? before[key] : now;
    const changed = was !== now;
    if (now === null && was === null) continue;
    if (!changed && !(rule.core && now !== null)) continue;
    let trend: StatTrend = 'same';
    if (changed && now !== null && was !== null)
      trend =
        rule.better === 'neutral'
          ? 'changed'
          : now > was === (rule.better === 'higher')
            ? 'better'
            : 'worse';
    if (key === 'clusterCount' && now !== null && was !== null && before) {
      const delta = now * after.clusterDamage! - was * before.clusterDamage!;
      trend = delta > 0 ? 'better' : delta < 0 ? 'worse' : 'same';
    }
    lines.push({
      key,
      label: workshopText.stats[key],
      ...(key === 'dps'
        ? { beforeHint: dpsHint(before), afterHint: dpsHint(after) }
        : {}),
      before: before ? formatStat(key, before) : null,
      after: formatStat(key, after),
      trend,
    });
  }
  return lines;
}

const slotIndex = (moduleId: string): number =>
  MODULE_SLOTS.indexOf(moduleDefinitions.get(moduleId)?.slot ?? 'muzzle');

/** Moduły broni po założeniu `moduleId` w jego gnieździe albo po zdjęciu (`install` = false). */
function withModule(
  installed: readonly string[],
  moduleId: string,
  install: boolean,
): string[] {
  const slot = moduleDefinitions.get(moduleId)?.slot;
  const rest = installed.filter(
    (id) => moduleDefinitions.get(id)?.slot !== slot,
  );
  return (install ? [...rest, moduleId] : rest).sort(
    (a, b) => slotIndex(a) - slotIndex(b),
  );
}

const installedOn = (view: MetaView, weaponId: string): string[] =>
  view.state.loadout.weapons.includes(weaponId)
    ? (sanitizeModules([weaponId], view.state.loadout.modules)[weaponId] ?? [])
    : [];

export type ArsenalSection = 'melee' | 'primary' | 'sidearm' | 'gadget';
export const ARSENAL_SECTIONS: readonly ArsenalSection[] = [
  'melee',
  'primary',
  'sidearm',
  'gadget',
];

export interface ShopRow extends UnlockRow {
  key: string;
  /** Gniazdo dodatku (tylko zakładka Dodatki). */
  slot?: ModuleSlot;
  /** Sekcja arsenału (ostrza, bronie główne, podręczne) i kategoria broni. */
  section?: ArsenalSection;
  category?: string;
  /** Klawisz slotu, w którym leży przedmiot (1 — ostrze, 2/3 — broń). */
  inSlot?: 1 | 2 | 3 | 4;
  /** Broń albo ostrze w ekwipunku, albo dodatek założony w broni z podglądu. */
  equipped: boolean;
}

/** Wiersze arsenału: ostrza, bronie główne i podręczne, w sekcji kolejność kategorii z danych. */
function arsenalRows(view: MetaView): ShopRow[] {
  const { loadout, unlocks, legendFragments } = view.state;
  const guns = gunSlotsOf(loadout.weapons, weaponCategoryOf);
  const offers = unlockRows(view);
  for (const legend of availableLegends()) {
    if (unlocks.includes(legend.unlock)) continue;
    const { kind } = splitId(legend.unlock);
    offers.push({
      id: legend.unlock,
      kind,
      name: legend.name,
      status: 'legend',
      fragmentsLeft:
        legend.fragments - (legendFragments?.[legend.id]?.length ?? 0),
      cost: { data: 0 },
      minLevel: undefined,
    });
  }
  const rows = offers
    .filter(
      (row) =>
        row.kind === 'blade' ||
        (row.kind === 'weapon' && weaponDefinitions.has(splitId(row.id).key)),
    )
    .map((row): ShopRow => {
      const { key } = splitId(row.id);
      if (row.kind === 'blade')
        return {
          ...row,
          key,
          section: 'melee',
          equipped: loadout.blade === key,
          ...(loadout.blade === key ? { inSlot: 1 as const } : {}),
        };
      const category = weaponCategoryOf(key) ?? '';
      const inSlot =
        guns.primary === key
          ? 2
          : guns.secondary === key
            ? 3
            : gadgetOf(loadout.weapons, weaponCategoryOf) === key
              ? 4
              : undefined;
      return {
        ...row,
        key,
        section: weaponSlotClass(key),
        category,
        equipped: inSlot !== undefined,
        ...(inSlot ? { inSlot } : {}),
      };
    });
  for (const def of weaponDefinitions.values()) {
    if (
      def.source !== 'drop' ||
      rows.some((row) => row.id === 'weapon:' + def.id)
    )
      continue;
    rows.push({
      id: 'weapon:' + def.id,
      key: def.id,
      kind: 'weapon',
      section: weaponSlotClass(def.id),
      category: def.category,
      name: def.name,
      equipped: false,
      status: 'drop',
      cost: { data: 0 },
      minLevel: undefined,
    });
  }
  const order = new Map(rows.map((row, index) => [row.id, index]));
  const rank = (row: ShopRow) => [
    ARSENAL_SECTIONS.indexOf(row.section!),
    row.category
      ? weaponCategories.findIndex((entry) => entry.id === row.category)
      : 0,
    row.status === 'owned' ? 0 : 1,
    order.get(row.id) ?? 0,
  ];
  return rows.sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    for (let i = 0; i < ra.length; i++)
      if (ra[i] !== rb[i]) return ra[i]! - rb[i]!;
    return 0;
  });
}

/** Wiersze zakładki sklepu; `weaponId` to broń z podglądu (stan „założone” dodatków). */
export function shopRows(
  view: MetaView,
  tab: ShopTab,
  weaponId?: string,
): ShopRow[] {
  if (tab === 'weapon') return arsenalRows(view);
  const installed = weaponId ? installedOn(view, weaponId) : [];
  const rows = (
    groupRows(unlockRows(view)).find((group) => group.kind === tab)?.rows ?? []
  ).map((row): ShopRow => {
    const { key } = splitId(row.id);
    const slot =
      tab === 'module' ? moduleDefinitions.get(key)?.slot : undefined;
    return {
      ...row,
      key,
      ...(slot ? { slot } : {}),
      equipped: installed.includes(key),
    };
  });
  // Dodatki w kolejności gniazd; w gnieździe zostaje kolejność z listy zakupów.
  return rows.sort((a, b) => slotIndex(a.key) - slotIndex(b.key));
}

export type ShopAction = 'buy' | 'equip' | 'unequip';
export type ShopBlock =
  | 'legend'
  | 'drop'
  | 'achievement'
  | 'level'
  | 'data'
  | 'unfit'
  | 'slots'
  | 'full'
  | 'last'
  | 'noWeapon'
  | 'melee';

export interface ShopCard {
  row: ShopRow;
  description: string;
  /** Broń, której dotyczy montaż i porównanie (dodatki) albo sama broń (bronie). */
  weaponId: string | null;
  /** Nazwy broni zgodnych z dodatkiem. */
  fits: string[];
  action: ShopAction;
  blocked: ShopBlock | null;
  /** Nazwa broni odniesienia w porównaniu broni; `null` = same statystyki. */
  baseline: string | null;
  lines: StatLine[];
  /** Sloty (2/3), do których można włożyć posiadaną, niezałożoną broń; pierwszy to akcja główna. */
  targets: { slot: UiSlot; key: 2 | 3 | 4; replaces: string | null }[];
}

const sheetOf = (
  weaponId: string,
  moduleIds: readonly string[],
): WeaponSheet | null => {
  const def = moddedWeapon(weaponId, moduleIds);
  return def ? weaponSheet(def) : null;
};

export function compareBuilds(current: LoadoutChoice, saved: LoadoutChoice) {
  const weapons = Array.from(
    { length: Math.max(current.weapons.length, saved.weapons.length) },
    (_, index) => {
      const before = current.weapons[index];
      const after = saved.weapons[index];
      const base = before
        ? sheetOf(before, current.modules[before] ?? [])
        : null;
      const target = after ? sheetOf(after, saved.modules[after] ?? []) : null;
      const available = target ?? base;
      return {
        before,
        after,
        beforeModules: before ? (current.modules[before] ?? []) : [],
        afterModules: after ? (saved.modules[after] ?? []) : [],
        lines:
          target && base
            ? statLines(target, base)
            : (available ? statLines(available, null) : []).map((line) => ({
                ...line,
                before: base ? line.after : '—',
                after: target ? line.after : '—',
                trend: 'changed' as const,
              })),
      };
    },
  );
  return {
    weapons,
    cores: (['blade', 'power'] as const).map((path) => ({
      path,
      before: current.cores?.[path],
      after: saved.cores?.[path],
    })),
    blade: [current.blade, saved.blade] as const,
    powers: [current.powers, saved.powers] as const,
  };
}

/**
 * Karta przedmiotu sklepu: stan, akcja, powód blokady i tabela statystyk. Dla dodatku
 * porównanie liczy broń `weaponId` bez dodatku i z nim (inne gniazda bez zmian; ponad limit
 * gniazd — na broni bez dodatków); dla broni — względem pierwszej broni ekwipunku.
 * `null`, gdy przedmiotu nie ma w sklepie.
 */
export function shopCard(
  view: MetaView,
  itemId: string,
  weaponId?: string,
): ShopCard | null {
  const { kind, key } = splitId(itemId);
  if (kind !== 'weapon' && kind !== 'module' && kind !== 'blade') return null;
  const target = kind === 'weapon' ? key : weaponId;
  const row = shopRows(
    view,
    kind === 'module' ? 'module' : 'weapon',
    target,
  ).find((entry) => entry.id === itemId);
  if (!row) return null;
  const { loadout } = view.state;
  const legend = availableLegends().find((entry) => entry.unlock === itemId);
  const purchase: ShopBlock | null =
    row.status === 'owned' || row.status === 'buyable' ? null : row.status;
  const action: ShopAction =
    row.status !== 'owned' ? 'buy' : row.equipped ? 'unequip' : 'equip';
  if (kind === 'blade')
    return {
      row,
      description: legend?.blurb ?? workshopText.bladeDescriptions[key] ?? '',
      weaponId: null,
      fits: [],
      action,
      blocked: purchase ?? (row.equipped ? 'melee' : null),
      baseline: null,
      lines: [],
      targets: [],
    };
  if (kind === 'weapon') {
    const gunSlots = gunSlotsOf(loadout.weapons, weaponCategoryOf);
    const guns: Record<UiSlot, string | null> = {
      ...gunSlots,
      gadget: gadgetOf(loadout.weapons, weaponCategoryOf),
    };
    const targets =
      row.status === 'owned' && !row.equipped
        ? weaponTargets(view, key).map((slot) => ({
            slot,
            key: GUN_SLOT_KEY[slot],
            replaces: guns[slot] ? itemName('weapon', guns[slot]) : null,
          }))
        : [];
    // Porównanie z bronią, którą ta wyprze (albo z bronią z jej naturalnego slotu).
    const natural = weaponTargets(view, key)[0] ?? 'primary';
    const occupant = guns[natural];
    const baseline = occupant !== null && occupant !== key ? occupant : null;
    const sheet = sheetOf(key, installedOn(view, key));
    let blocked: ShopBlock | null = purchase;
    if (row.status === 'owned') {
      if (row.equipped && !unequipWeaponLoadout(view, key)) blocked = 'last';
      else if (!row.equipped && targets.length === 0) blocked = 'full';
    }
    return {
      row,
      description: legend?.blurb ?? workshopText.weaponDescriptions[key] ?? '',
      weaponId: key,
      fits: [],
      action,
      blocked,
      targets,
      baseline: baseline ? itemName('weapon', baseline) : null,
      lines: sheet
        ? statLines(
            sheet,
            baseline ? sheetOf(baseline, installedOn(view, baseline)) : null,
          )
        : [],
    };
  }
  const module = moduleDefinitions.get(key);
  if (!module) return null;
  const inLoadout = target !== undefined && loadout.weapons.includes(target);
  const fitsTarget = target !== undefined && moduleFitsWeapon(module, target);
  const installed = target ? installedOn(view, target) : [];
  const overLimit =
    withModule(installed, key, true).length > view.moduleSlotsPerWeapon;
  let blocked: ShopBlock | null = purchase;
  if (row.status === 'owned' && !row.equipped) {
    if (!inLoadout) blocked = 'noWeapon';
    else if (!fitsTarget) blocked = 'unfit';
    else if (overLimit) blocked = 'slots';
  }
  const base = overLimit ? [] : withModule(installed, key, false);
  const before = target && fitsTarget ? sheetOf(target, base) : null;
  const after =
    target && fitsTarget ? sheetOf(target, withModule(base, key, true)) : null;
  return {
    row,
    description: module.description,
    weaponId: target ?? null,
    fits: [...weaponDefinitions.keys()]
      .filter((id) => moduleFitsWeapon(module, id))
      .map((id) => itemName('weapon', id)),
    action,
    blocked,
    baseline: null,
    lines: before && after ? statLines(after, before) : [],
    targets: [],
  };
}

/** Ekwipunek po założeniu albo zdjęciu dodatku w broni (gniazdo wynika z dodatku). */
export function toggleModuleLoadout(
  view: MetaView,
  weaponId: string,
  moduleId: string,
  install: boolean,
): LoadoutChoice {
  const slot = moduleDefinitions.get(moduleId)?.slot;
  if (!slot) throw new Error(copy.unknownModule);
  return nextModuleLoadout(
    view,
    weaponId,
    MODULE_SLOTS.indexOf(slot),
    install ? moduleId : '',
  );
}

export interface ShopPreview extends PreviewTarget {
  /** Dodatek pokazany na modelu, ale jeszcze niezałożony (przymiarka). */
  tryOn: string | null;
  /** Gniazdo do podświetlenia na modelu i na liście gniazd. */
  highlight: ModuleSlot | null;
  /** Gniazda broni z ekwipunku; puste dla broni spoza ekwipunku. */
  slots: { slot: ModuleSlot; moduleId: string | null; name: string | null }[];
}

/**
 * Co pokazuje podgląd 3D: broń wybrana w sklepie (także niekupiona) albo broń z ekwipunku,
 * z założonymi dodatkami; wybrany dodatek jest przymierzany w swoim gnieździe.
 */
export function shopPreview(
  view: MetaView,
  selected: string | undefined,
  wanted?: string,
): ShopPreview | null {
  const picked = selected ? splitId(selected) : null;
  if (picked?.kind === 'blade') return null;
  const base =
    picked?.kind === 'weapon' && weaponDefinitions.has(picked.key)
      ? {
          weaponId: picked.key,
          moduleIds: installedOn(view, picked.key),
        }
      : previewTarget(view, wanted);
  if (!base) return null;
  const module =
    picked?.kind === 'module' ? moduleDefinitions.get(picked.key) : undefined;
  const fits = module !== undefined && moduleFitsWeapon(module, base.weaponId);
  const installed = base.moduleIds;
  const tryOn = module && fits && !installed.includes(module.id);
  return {
    weaponId: base.weaponId,
    moduleIds: tryOn ? withModule(installed, module.id, true) : installed,
    tryOn: tryOn ? module.id : null,
    highlight: module && fits ? module.slot : null,
    slots: view.state.loadout.weapons.includes(base.weaponId)
      ? moduleSlotsFor(base.weaponId).map((slot) => {
          const moduleId =
            installed.find((id) => moduleDefinitions.get(id)?.slot === slot) ??
            null;
          return {
            slot,
            moduleId,
            name: moduleId ? itemName('module', moduleId) : null,
          };
        })
      : [],
  };
}
