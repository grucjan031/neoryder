import {
  GEAR_SLOTS,
  type GearItem,
  type GearState,
  type GearSlot,
  type GearRoll,
} from '../core/metaTypes';
import { gearConfig, gearDefinition, gearDefinitions, rollGear } from './gear';
import { gearRaritySchema, gearRollSchema } from './gearSchema';
import { mergeItems } from './gearCrafting';
import copy from '../data/ui/loadoutErrors.pl.json';
import { format } from '../core/i18n';
import workshopLabels from '../data/ui/workshop.pl.json';
import { allyDefinitions } from '../allies/allySchema';
import {
  addAllyXp,
  allyOutcomeXp,
  gearFor,
  setAllyGear,
} from '../allies/progression';
import { isAllyUnlocked } from '../allies/roster';
import type { EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { missionCatalog } from '../world/missionCatalog';
import {
  MAX_APPLIED_RUN_IDS,
  MAX_LAST_RUNS,
  type LoadoutChoice,
  type LoadoutChoiceInput,
  type MetaRunRecord,
  type MetaState,
  type PendingRewardChoice,
  type RewardCard,
  type RunRewards,
  type TreeId,
} from '../core/metaTypes';
import type { RunAchievementProgress, RunSummary } from '../core/runTypes';
import { medalAt, speedrun } from '../world/speedrun';
import {
  emptyRematchRecords,
  rematchRules,
  type RematchTier,
} from '../world/rematch';
import { validWeek, weeklyChallenge, weeklyRules } from '../world/weekly';
import {
  ACHIEVEMENT_IDS,
  ACHIEVEMENT_RULES,
  mergeProgress,
  summaryProgress,
} from './achievements';
import { addTally } from './bestiary';
import type { BestiaryTally } from './bestiary';
import {
  ACHIEVEMENT_COUNTERS,
  MAX_RUN_COUNTER,
  RUN_EVENT_FLAGS,
  achievementDefinitions,
} from './achievementsSchema';
import type { AchievementDefinition } from './achievementsSchema';
import { repairBladeLoadout, type Loadout } from './loadout';
import { isAvailableBlade } from '../combat/melee/bladeSchema';
import {
  droneBase,
  droneModules,
  roleSchema,
  type DroneSelection,
} from '../allies/drone/droneSchema';
import { createStarterMetaState, progression } from './progressionSchema';
import type { ProgressionData, RewardRules } from './progressionSchema';
import { metaStateSchema } from './metaStateSchema';
import { talentIndex } from './talentSchema';
import type { TalentPlace } from './talentSchema';
import { threatLevels } from './threatSchema';
import type { ThreatLevel } from './threatSchema';
import { coreDefinitions, coreSlotsSchema } from './coreDefinitions';
import {
  claimRewardCard,
  isEarlyDeathRun,
  rollRunRewardChoice,
  runRewardsConfig,
} from './runRewardCards';
import {
  isAvailableUnlock,
  isWorkshopOffer,
  unlockDefinitions,
} from './unlocksSchema';
import {
  hideoutIncome,
  hideoutLevel,
  hideoutOffer,
  hideoutUpgrades,
  settleHideout,
  type HideoutPayout,
} from './hideout';
import { legendaryDefinitions } from './legendarySchema';
import type { UnlockDefinition } from './unlocksSchema';
import {
  moduleDefinitions,
  moduleFitsWeapon,
  sanitizeModules,
} from './moduleSchema';
import {
  weaponCategoryOf,
  weaponDefinitions,
  weaponSlotClass,
} from '../combat/weapons/weaponSchema';
import {
  normalizeWeaponOrder,
  repairWeaponLoadout,
  weaponLoadoutIssue,
} from '../combat/weapons/weaponSlots';
import type { TalentPerk } from './talentSchema';
import type { PowerLevel, PowerLevels } from '../combat/powers/powerSchema';
import { nextPowerPrice, powerShop, type PowerShopEntry } from './powerShop';

import {
  skinDefinitions,
  skinFitsWeapon,
  type SkinDefinition,
} from './skinSchema';

import { allyOutfits, bladeSkins, weaponNeons } from './cosmetics';

export function ownedSkins(
  meta: MetaState,
  weaponId: string,
): SkinDefinition[] {
  return [...skinDefinitions.values()].filter(
    (skin) =>
      skinFitsWeapon(skin, weaponId) &&
      meta.unlocks.includes('skin:' + skin.id),
  );
}

export function skinSource(skinId: string) {
  const id = 'skin:' + skinId;
  const unlock = unlockDefinitions.get(id);
  if (unlock) return { kind: 'shop' as const, unlock };
  for (const def of achievementDefinitions.values())
    if (def.reward.unlocks?.includes(id))
      return { kind: 'achievement' as const, achievementId: def.id };
  return { kind: 'none' as const };
}
export function equipSkin(
  meta: MetaState,
  weaponId: string,
  skinId: string | null,
): LoadoutChoice {
  const skins = { ...meta.loadout.skins };
  if (skinId === null) delete skins[weaponId];
  else {
    if (!ownedSkins(meta, weaponId).some((s) => s.id === skinId))
      throw new Error(workshopLabels.errors.skinUnavailable);
    skins[weaponId] = skinId;
  }
  return { ...meta.loadout, skins };
}

export const CUSTOM_LOADOUT_NAME = 'Własny';

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  /** XP potrzebne do następnego poziomu; null na limicie poziomu. */
  xpForNext: number | null;
}

export function levelFromXp(
  xp: number,
  xpToNext: readonly number[],
): LevelInfo {
  let level = 1;
  let remaining = Math.max(0, xp);
  for (const need of xpToNext) {
    if (remaining < need)
      return { level, xpIntoLevel: remaining, xpForNext: need };
    remaining -= need;
    level += 1;
  }
  return { level, xpIntoLevel: remaining, xpForNext: null };
}

export function talentPoints(level: number): number {
  return level - 1;
}

export function runIdOf(state: { seed: string; startedAtMs: number }): string {
  return `${state.seed}:${state.startedAtMs}`;
}

export function computeRunRewards(
  summary: Pick<
    RunSummary,
    'outcome' | 'roomsCleared' | 'elitesCleared' | 'kills' | 'headshotKills'
  >,
  threatLevel: ThreatLevel,
  rules: RewardRules,
): RunRewards {
  const victory = summary.outcome === 'victory';
  const mult = threatLevel.rewardMult;
  return {
    xp:
      (summary.headshotKills ?? 0) * rules.xpPerHeadshotKill +
      Math.round(
        (summary.roomsCleared * rules.xpPerRoom +
          summary.elitesCleared * rules.xpPerElite +
          (victory ? rules.xpVictory : 0)) *
          mult,
      ),
    data:
      (summary.headshotKills ?? 0) * rules.dataPerHeadshotKill +
      Math.round(
        (summary.roomsCleared * rules.dataPerRoom +
          summary.elitesCleared * rules.dataPerElite +
          summary.kills * rules.dataPerKill +
          (victory ? rules.dataVictory : 0)) *
          mult,
      ) +
      (victory ? threatLevel.victoryData : 0),
  };
}

function findTalent(id: string): TalentPlace {
  const place = talentIndex.get(id);
  if (!place) throw new Error(format(copy.unknownTalent, { id }));
  return place;
}

export interface MetaRules {
  progression: ProgressionData;
  unlocks: ReadonlyMap<string, UnlockDefinition>;
  threat: readonly ThreatLevel[];
  /** Definicje osiągnięć; brak = dane gry (`achievements.json`). */
  achievements?: ReadonlyMap<string, AchievementDefinition>;
  /** Cennik spelli; brak = dane gry (`powerShop.json`). */
  powers?: ReadonlyMap<string, PowerShopEntry>;
}

export const defaultMetaRules: MetaRules = {
  progression,
  unlocks: unlockDefinitions,
  threat: threatLevels,
  achievements: achievementDefinitions,
};

/** Naszywka zdobyta przy rozliczeniu: id i jednorazowa nagroda już doliczona do waluty. */
export interface AchievementUnlock {
  id: string;
  reward: { data: number };
}

export interface ApplyRunResult {
  applied: boolean;
  rewards: RunRewards;
  levelBefore: number;
  levelAfter: number;
  threatUnlocked: boolean;
  /** Nowe naszywki Iskry z tego runu (nagrody osobno od `rewards`). */
  achievements: AchievementUnlock[];
}

type StartChoice = Partial<Pick<Loadout, 'startHeld' | 'startWeapon'>>;

/** Błędy zakupów i zmian to wyjątki `Error` z polskim komunikatem (jak w `shop.ts`). */
export class MetaManager {
  private current: MetaState & { loadout: LoadoutChoice & StartChoice };
  private readonly events: EventBus | undefined;
  private readonly rules: MetaRules;
  private debugRewardRolls = 0;

  constructor(
    state: MetaState,
    events?: EventBus,
    rules: MetaRules = defaultMetaRules,
  ) {
    this.current = structuredClone(state);
    this.current.allies ??= {};
    this.current.loadout = repairBladeLoadout(this.current.loadout);
    this.current.loadout.cores = Object.fromEntries(
      Object.entries(this.current.loadout.cores ?? {}).filter(
        ([path, id]) =>
          coreDefinitions.get(id)?.path === path &&
          this.isUnlocked(`core:${id}`),
      ),
    );
    this.current.savedBuilds = (this.current.savedBuilds ?? []).map(
      (build) => ({
        ...build,
        loadout: repairBladeLoadout(build.loadout),
      }),
    );
    this.events = events;
    this.rules = rules;
    for (const id of this.current.achievements.unlocked)
      this.grantItems(this.achievementRules.get(id));
    this.repairWeapons();
    this.repairPowers();
    const skins = this.current.loadout.skins ?? {};
    this.current.loadout.skins = Object.fromEntries(
      Object.entries(skins).filter(([weapon, id]) =>
        ownedSkins(this.current, weapon).some((skin) => skin.id === id),
      ),
    );
  }

  private grantItems(def: AchievementDefinition | undefined): void {
    for (const id of def?.reward.unlocks ?? [])
      if (isAvailableUnlock(id) && !this.isUnlocked(id))
        this.current.unlocks.push(id);
  }

  static restore(
    data: unknown,
    events?: EventBus,
    rules: MetaRules = defaultMetaRules,
  ): MetaManager {
    return new MetaManager(metaStateSchema.parse(data), events, rules);
  }

  get state(): MetaState {
    return structuredClone(this.current);
  }

  serialize(): MetaState {
    return structuredClone(this.current);
  }

  recordSpeedrun(id: string, s: number, date: string) {
    if (!Number.isFinite(s) || s < 0)
      throw new Error('Czas próby musi być skończoną liczbą ≥ 0.');
    if (!speedrun.missions[id])
      throw new Error(`Nieznana misja Na czas: ${id}`);
    const order = ['bronze', 'silver', 'gold'] as const;
    const medal = medalAt(id, s);
    const previous = this.current.speedrun[id];
    const previousRank = previous?.medal ? order.indexOf(previous.medal) : -1;
    const nextRank = medal ? order.indexOf(medal) : -1;
    const entry = { s, date };
    const history = [...(previous?.history ?? []), entry]
      .sort((a, b) => a.s - b.s)
      .slice(0, 5);
    const bestS = history[0]!.s;
    this.current.speedrun[id] = { bestS, medal: medalAt(id, bestS), history };
    // Wypłaca sumę wszystkich nowo zdobytych progów (bezpośrednie złoto nie traci nagród brązu i srebra).
    let rewardData = 0;
    if (nextRank > previousRank) {
      for (let r = previousRank + 1; r <= nextRank; r += 1)
        rewardData += speedrun.rewards[order[r]!].data;
    }
    const reward = rewardData > 0 ? { data: rewardData } : null;
    if (reward) {
      this.current.data += reward.data;
      if (medal === 'gold')
        for (const unlock of this.addAchievementProgress({
          counters: { speedrun_gold: 1 },
          flags: [],
        }))
          this.events?.emit('achievement_unlocked', { id: unlock.id });
    }
    const rank = history.indexOf(entry) + 1;
    return {
      s,
      medal,
      previousS: previous?.bestS ?? null,
      history,
      reward,
      rank: rank || null,
    };
  }

  /**
   * Wynik próby rewanży: czas liczy się tylko po sześciu bossach, nagroda tylko za pierwsze ukończenie.
   * Próba z warunkiem walki nie rusza rekordów stopnia: daje znaczek i osobną nagrodę.
   */
  recordRematch(
    tier: RematchTier,
    s: number,
    bosses: number,
    condition?: string,
  ) {
    if (!Number.isFinite(s) || s < 0 || !Number.isInteger(bosses) || bosses < 0)
      throw new Error('Niepoprawny wynik próby.');
    if (condition !== undefined) {
      if (!rematchRules.conditions.mutators.includes(condition))
        throw new Error(`Nieznany warunek rewanży: ${condition}`);
      const completed = bosses === rematchRules.bosses.length;
      const done = this.current.rematchConditions ?? [];
      const marked = completed && !done.includes(condition);
      const reward = marked ? rematchRules.conditions.reward : 0;
      if (marked) this.current.rematchConditions = [...done, condition];
      this.current.data += reward;
      return {
        s,
        bosses,
        completed,
        previousS: null,
        bestS: null,
        reward,
        marked,
      };
    }
    const records = this.current.rematch ?? emptyRematchRecords();
    const record = records[tier];
    const previousS = record.bestS;
    const completed = bosses === rematchRules.bosses.length;
    record.bosses = Math.max(record.bosses, Math.min(bosses, 6));
    const reward =
      completed && previousS === null ? rematchRules.tiers[tier].reward : 0;
    if (completed) record.bestS = Math.min(previousS ?? s, s);
    this.current.rematch = records;
    this.current.data += reward;
    return {
      s,
      bosses,
      completed,
      previousS,
      bestS: record.bestS,
      reward,
      marked: false,
    };
  }

  claimWeekly(week: string, wave: number) {
    if (
      !validWeek(week) ||
      !Number.isInteger(wave) ||
      wave < weeklyChallenge(week).goal ||
      (this.current.weekly.lastClaimedWeek ?? '') >= week
    )
      return false;
    this.current.weekly.lastClaimedWeek = week;
    this.current.data += weeklyRules.reward.data;
    return true;
  }

  get xpProgress(): LevelInfo {
    return levelFromXp(this.current.xp, this.rules.progression.levels.xpToNext);
  }

  get level(): number {
    return this.xpProgress.level;
  }

  get talentPoints(): number {
    return talentPoints(this.level);
  }

  get spentPoints(): number {
    return this.current.talents.reduce(
      (sum, id) => sum + (talentIndex.get(id)?.node.cost ?? 0),
      0,
    );
  }

  get freePoints(): number {
    return this.talentPoints - this.spentPoints;
  }

  /** Punkty wydane w zakładce (suma `cost` kupionych perków). */
  spentInTree(tree: TreeId): number {
    return this.current.talents.reduce((sum, id) => {
      const place = talentIndex.get(id);
      return sum + (place?.tree.tree === tree ? place.node.cost : 0);
    }, 0);
  }

  /** Zasada ekwipunku z kupionego perka (np. `dualPrimary` — druga broń główna w slocie 3). */
  hasPerk(perk: TalentPerk): boolean {
    return this.current.talents.some((id) =>
      talentIndex.get(id)?.node.effects.perks?.includes(perk),
    );
  }

  get dualPrimary(): boolean {
    return this.hasPerk('dualPrimary');
  }

  /**
   * Doprowadza zestaw broni do reguł slotów (stary zapis z trzema broniami, utrata perka
   * po resecie talentów). Pusty wynik dostaje pierwszą posiadaną broń podręczną.
   */
  private repairWeapons(): void {
    const loadout = this.current.loadout;
    const owned = loadout.weapons.filter(
      (id) => weaponCategoryOf(id) !== undefined,
    );
    let weapons = repairWeaponLoadout(
      owned,
      weaponCategoryOf,
      this.dualPrimary,
    );
    if (weapons.length === 0) {
      const fallback =
        this.ownedWeapons().find((id) => weaponSlotClass(id) === 'sidearm') ??
        this.ownedWeapons()[0];
      if (fallback === undefined) return;
      weapons = [fallback];
    }
    weapons = normalizeWeaponOrder(weapons, weaponCategoryOf);
    if (loadout.startWeapon && !weapons.includes(loadout.startWeapon))
      delete loadout.startWeapon;
    if (weapons.join() === loadout.weapons.join()) return;
    loadout.weapons = weapons;
    loadout.modules = Object.fromEntries(
      Object.entries(loadout.modules).filter(([id]) => weapons.includes(id)),
    );
  }

  private ownedWeapons(): string[] {
    return this.current.unlocks
      .filter((id) => id.startsWith('weapon:'))
      .map((id) => id.slice('weapon:'.length))
      .filter((id) => weaponCategoryOf(id) !== undefined);
  }

  /** Dwa sloty mocy ma każdy; trzeci daje perk `thirdPower` z zakładki Rezonant. */
  get powerSlots(): number {
    return 2 + (this.hasPerk('thirdPower') ? 1 : 0);
  }

  /** Po utracie perka (reset talentów, stary zapis) nadmiarowe moce wypadają z ekwipunku. */
  private repairPowers(): void {
    const { loadout } = this.current;
    if (loadout.powers.length > this.powerSlots)
      loadout.powers = loadout.powers.slice(0, this.powerSlots);
  }

  private powerOffer(id: string): PowerShopEntry {
    const entry = (this.rules.powers ?? powerShop).get(id);
    if (!entry) throw new Error(format(copy.unknownUnlock, { id }));
    return entry;
  }

  /** Poziom posiadanego spella; 0, gdy gracz go nie ma. */
  powerLevel(id: string): PowerLevel | 0 {
    if (!this.isUnlocked(`power:${id}`)) return 0;
    return this.current.powerLevels?.[id] ?? 1;
  }

  /** Poziomy mocy z ekwipunku, zamrażane na starcie runu i misji. */
  runPowerLevels(): PowerLevels {
    return Object.fromEntries(
      this.current.loadout.powers.map((id) => [id, this.powerLevel(id) || 1]),
    );
  }

  private payForPower(id: string): void {
    const offer = nextPowerPrice(this.powerOffer(id), this.powerLevel(id));
    if (!offer) throw new Error(copy.powerMaxed);
    if (this.level < offer.minLevel)
      throw new Error(format(copy.level, { n: offer.minLevel }));
    if (this.current.data < offer.price) throw new Error(copy.data);
    this.current.data -= offer.price;
  }

  buyPower(id: string): void {
    this.powerOffer(id);
    if (this.isUnlocked(`power:${id}`)) throw new Error(copy.unlocked);
    this.payForPower(id);
    this.current.unlocks.push(`power:${id}`);
    this.events?.emit('unlock_purchased', { id: `power:${id}` });
    this.grantFlag(ACHIEVEMENT_IDS.firstPurchase);
  }

  /** Ulepsza posiadany spell o jeden poziom i zwraca nowy poziom. */
  upgradePower(id: string): PowerLevel {
    this.powerOffer(id);
    const owned = this.powerLevel(id);
    if (owned === 0) throw new Error(copy.purchase);
    this.payForPower(id);
    const level = owned === 1 ? 2 : 3;
    (this.current.powerLevels ??= {})[id] = level;
    this.events?.emit('power_upgraded', { power: id, level });
    this.grantFlag(ACHIEVEMENT_IDS.firstPurchase);
    return level;
  }

  /** Debug: spell na wskazanym poziomie bez opłaty i bez warunków. */
  debugSetPowerLevel(id: string, level: PowerLevel): void {
    this.powerOffer(id);
    if (!this.isUnlocked(`power:${id}`))
      this.current.unlocks.push(`power:${id}`);
    (this.current.powerLevels ??= {})[id] = level;
  }

  get moduleSlotsPerWeapon(): number {
    return this.rules.progression.moduleSlotsPerWeapon;
  }

  isUnlocked(id: string): boolean {
    return this.current.unlocks.includes(id);
  }

  private gearState(): GearState {
    return this.current.gear ?? { items: [], equipped: {}, nextId: 1, pity: 0 };
  }
  gearItems() {
    return structuredClone(this.gearState().items);
  }
  private gearById(uid: string) {
    const item = this.gearState().items.find((i) => i.uid === uid);
    if (!item) throw new Error('Nie znaleziono przedmiotu.');
    return item;
  }
  equipGear(uid: string) {
    const item = this.gearById(uid);
    this.gearState().equipped[gearDefinition(item.defId).slot] = uid;
  }
  unequipGear(slot: GearSlot) {
    if (!GEAR_SLOTS.includes(slot)) throw new Error('Nieznany slot.');
    delete this.gearState().equipped[slot];
  }
  lockGear(uid: string, locked: boolean) {
    if (typeof locked !== 'boolean') throw new Error('Nieprawidłowa blokada.');
    this.gearById(uid).locked = locked;
  }
  runGear(): GearItem[] {
    const state = this.gearState();
    return structuredClone(
      GEAR_SLOTS.flatMap((slot) => {
        const uid = state.equipped[slot];
        return uid ? [this.gearById(uid)] : [];
      }),
    );
  }
  private ingredients(uids: readonly string[]) {
    if (
      !Array.isArray(uids) ||
      !uids.length ||
      new Set(uids).size !== uids.length
    )
      throw new Error('Wybierz różne przedmioty.');
    const equipped = new Set(Object.values(this.gearState().equipped));
    return uids.map((uid) => {
      const item = this.gearById(uid);
      if (item.locked || equipped.has(uid))
        throw new Error('Przedmiot jest założony lub zablokowany.');
      return item;
    });
  }
  salvageGear(uids: readonly string[]) {
    const value = this.ingredients(uids).reduce(
      (sum, i) => sum + gearConfig.salvage[i.rarity - 1]!,
      0,
    );
    const gear = this.gearState();
    gear.items = gear.items.filter((i) => !uids.includes(i.uid));
    this.current.data += value;
    return value;
  }
  private insertGear(state: GearState, item: GearRoll) {
    if (!Number.isSafeInteger(state.nextId + 1))
      throw new Error('Wyczerpano identyfikatory przedmiotów.');
    const created = { ...item, uid: 'g' + state.nextId++, locked: false };
    state.items.push(created);
    return created;
  }
  mergeGear(uids: readonly string[]) {
    const gear = this.gearState();
    const result = mergeItems(
      this.ingredients(uids),
      new Rng('gear-merge:' + gear.nextId),
    );
    const next = {
      ...gear,
      items: gear.items.filter((i) => !uids.includes(i.uid)),
    };
    const created = this.insertGear(next, result);
    this.current.gear = next;
    return structuredClone(created);
  }
  debugGiveGear(defId: string | null, level: number, count = 1) {
    const rarity = gearRaritySchema.safeParse(level);
    const state = structuredClone(this.gearState());
    if (
      !rarity.success ||
      !Number.isInteger(count) ||
      count < 1 ||
      count + state.items.length > gearConfig.capacity
    )
      throw new Error('Sprawdź poziom, liczbę i miejsce w schowku.');
    const rng = new Rng('gear-debug:' + state.nextId);
    for (let i = 0; i < count; i++)
      this.insertGear(
        state,
        rollGear(
          defId ?? rng.pick([...gearDefinitions.keys()]),
          rarity.data,
          rng,
        ),
      );
    this.current.gear = state;
  }
  debugClearGear() {
    this.current.gear = { ...this.gearState(), items: [], equipped: {} };
  }

  get pendingRewardChoice(): PendingRewardChoice | null {
    const pending = structuredClone(this.current.pendingRewardChoice ?? null);
    if (pending && this.gearState().items.length >= gearConfig.capacity) {
      for (const card of pending.cards)
        if (card.kind === 'gear')
          card.salvageNox = gearConfig.salvage[card.item.rarity - 1]!;
    }
    return pending;
  }

  /**
   * Odbiera kartę z wyboru po runie: broń i dodatek trafiają do odblokowań, XP i NOX do salda.
   * Idempotentne: brak czekającego wyboru tego runu zwraca `null` bez zmian; nieznana karta to błąd.
   */
  claimRunRewardCard(runId: string, cardId: string): RewardCard | null {
    const pending = this.current.pendingRewardChoice;
    if (!pending || pending.runId !== runId) return null;
    const card = pending.cards.find((entry) => entry.id === cardId);
    if (!card) throw new Error(copy.unknownRewardCard);
    const levelBefore = this.level;
    const grant = claimRewardCard(card);
    const gear = this.gearState();
    if (grant.gear) {
      const parsed = gearRollSchema.safeParse(grant.gear);
      if (!parsed.success)
        throw new Error('Nieprawidłowy przedmiot na karcie.');
      if (gear.items.length >= gearConfig.capacity)
        grant.data = gearConfig.salvage[parsed.data.rarity - 1]!;
      else this.insertGear(gear, parsed.data);
    }
    gear.pity = grant.gear ? 0 : gear.pity + 1;
    this.current.gear = gear;
    if (grant.unlock && !this.isUnlocked(grant.unlock))
      this.current.unlocks.push(grant.unlock);
    // Litość Klasera: fragment zeruje licznik, każdy inny odebrany wybór go zwiększa.
    this.current.legendPity = grant.fragment
      ? 0
      : (this.current.legendPity ?? 0) + 1;
    if (grant.fragment)
      this.addLegendFragment(grant.fragment.legendId, grant.fragment.index);
    this.current.xp += grant.xp ?? 0;
    this.current.data += grant.data ?? 0;
    const { next = [], ...rest } = pending;
    const [cards, ...later] = next;
    // Trudny run: po pierwszej karcie czeka drugi wybór z innymi kartami.
    this.current.pendingRewardChoice = cards
      ? { ...rest, cards, round: (pending.round ?? 1) + 1, next: later }
      : null;
    for (let level = levelBefore + 1; level <= this.level; level += 1)
      this.events?.emit('level_up', { level });
    if (this.level >= ACHIEVEMENT_RULES.characterLevel)
      this.grantFlag(ACHIEVEMENT_IDS.level);
    this.events?.emit('reward_card_claimed', { runId, card });
    return structuredClone(card);
  }

  /** Zebrane fragmenty legendy (indeksy rosnąco). */
  legendFragmentsOf(legendId: string): number[] {
    return [...(this.current.legendFragments?.[legendId] ?? [])].sort(
      (a, b) => a - b,
    );
  }

  private trading = false;

  async saveLegendExchange(
    from: string,
    to: string,
    save: (draft: MetaManager) => Promise<void>,
  ): Promise<number | null> {
    if (this.trading) return null;
    const draft = new MetaManager(this.current, undefined, this.rules);
    const index = draft.exchangeLegendFragment(from, to);
    if (index === null) return null;
    this.trading = true;
    try {
      await save(draft);
      return this.exchangeLegendFragment(from, to);
    } finally {
      this.trading = false;
    }
  }

  exchangeLegendFragment(from: string, to: string): number | null {
    const source = legendaryDefinitions.get(from);
    const target = legendaryDefinitions.get(to);
    const s = this.current;
    const cost = runRewardsConfig.legendExchangeCost;
    const pieces = s.legendFragments?.[from];
    if (
      from === to ||
      !source?.available ||
      !target?.available ||
      !pieces?.length ||
      pieces.length >= source.fragments ||
      this.isUnlocked(source.unlock) ||
      this.isUnlocked(target.unlock) ||
      s.data < cost
    )
      return null;
    const owned = new Set(s.legendFragments?.[to]);
    // Nie wymieniaj na fragment już zaoferowany na nieodebranej karcie.
    for (const card of s.pendingRewardChoice?.cards ?? [])
      if (card.kind === 'legendFragment' && card.legendId === to)
        owned.add(card.index);
    let index = 0;
    while (owned.has(index)) index++;
    if (index >= target.fragments) return null;
    pieces.pop();
    s.data -= cost;
    this.addLegendFragment(to, index);
    this.events?.emit('legend_exchanged', { from, to, cost });
    return index;
  }

  /** Dopisuje fragment; komplet 16/16 odblokowuje broń legendy. Zwraca true, gdy fragment był nowy. */
  private addLegendFragment(legendId: string, index: number): boolean {
    const legend = legendaryDefinitions.get(legendId);
    if (!legend) throw new Error(`Nieznana legenda: ${legendId}`);
    const all = (this.current.legendFragments ??= {});
    const owned = (all[legendId] ??= []);
    if (owned.includes(index)) return false;
    owned.push(index);
    if (owned.length >= legend.fragments && legend.available) {
      for (const id of [legend.unlock, ...legend.extraUnlocks])
        if (!this.isUnlocked(id)) this.current.unlocks.push(id);
      const skin = legend.extraUnlocks
        .find((id) => id.startsWith('skin:'))
        ?.slice('skin:'.length);
      const weapon = legend.unlock.startsWith('weapon:')
        ? legend.unlock.slice('weapon:'.length)
        : null;
      if (skin && weapon && !this.current.loadout.skins[weapon])
        this.current.loadout.skins[weapon] = skin;
      this.events?.emit('legend_completed', {
        legendId,
        unlock: legend.unlock,
      });
    }
    return true;
  }

  /** Debug: dopisuje `count` brakujących fragmentów legendy (od najniższego indeksu). */
  debugGiveLegendFragments(legendId: string, count: number): number {
    const legend = legendaryDefinitions.get(legendId);
    if (!legend) throw new Error(`Nieznana legenda: ${legendId}`);
    let added = 0;
    for (let index = 0; index < legend.fragments && added < count; index += 1)
      if (this.addLegendFragment(legendId, index)) added += 1;
    return added;
  }

  /** Debug: kasuje fragmenty, litość i odblokowania legend (broń znika też z ekwipunku). */
  debugResetLegends(): void {
    const s = this.current;
    s.legendFragments = {};
    s.legendPity = 0;
    for (const legend of legendaryDefinitions.values()) {
      const ids = new Set([legend.unlock, ...legend.extraUnlocks]);
      s.unlocks = s.unlocks.filter((id) => !ids.has(id));
      if (legend.unlock === 'blade:' + s.loadout.blade)
        s.loadout.blade = 'plasmaBlade';
      const weapon = legend.unlock.startsWith('weapon:')
        ? legend.unlock.slice('weapon:'.length)
        : null;
      if (weapon) {
        const kept = s.loadout.weapons.filter((id) => id !== weapon);
        if (kept.length > 0) {
          s.loadout.weapons = kept;
          if (s.loadout.startWeapon === weapon) delete s.loadout.startWeapon;
        }
        delete s.loadout.skins[weapon];
      }
    }
  }

  /** Debug: losuje nowy wybór nagrody (zastępuje czekający) z bieżącego stanu meta. */
  debugRollRewardChoice(force = false): PendingRewardChoice {
    this.debugRewardRolls += 1;
    const s = this.current;
    const runId = `debug-reward:${s.stats.runs}:${this.debugRewardRolls}`;
    const level = this.rules.threat[s.threat.selected];
    const choice = rollRunRewardChoice(
      {
        unlocks: s.unlocks,
        outcome: 'victory',
        rewardMult: level?.rewardMult ?? 1,
        maxLevel: this.xpProgress.xpForNext === null,
        gear: { pity: s.gear?.pity ?? 0 },
        legend: {
          fragments: s.legendFragments ?? {},
          pity: s.legendPity ?? 0,
          force,
        },
      },
      new Rng(runId),
      runRewardsConfig,
    );
    s.pendingRewardChoice = { runId, ...choice! };
    return this.pendingRewardChoice!;
  }

  loadout(): Loadout {
    const { blade, weapons, powers, modules, startHeld, startWeapon } =
      this.current.loadout;
    return {
      id: 'custom',
      name: CUSTOM_LOADOUT_NAME,
      ...(this.isUnlocked('drone:base')
        ? {
            drone: {
              ...(this.current.drone ?? { core: droneBase.defaultCore }),
            },
          }
        : {}),
      blade,
      startHeld: startHeld ?? 'blade',
      ...(startWeapon !== undefined ? { startWeapon } : {}),
      weapons: [...weapons],
      powers: [...powers],
      tags: [],
      skins: { ...this.current.loadout.skins },
      bladeSkin: this.current.loadout.bladeSkin,
      weaponNeon: this.current.loadout.weaponNeon,
      modules: sanitizeModules(weapons, modules),
      cores: { ...this.current.loadout.cores },
    };
  }

  missionEquipment(timed = false) {
    return {
      gear: timed ? [] : this.runGear(),
      loadout: this.loadout(),
      talents: [...this.current.talents],
      powerLevels: this.runPowerLevels(),
      implants: [] as string[],
      threatLevel: this.current.threat.selected,
    };
  }

  applyRun(summary: RunSummary, runId: string): ApplyRunResult {
    const levelBefore = this.level;
    const s = this.current;
    if (s.appliedRunIds.includes(runId))
      return {
        applied: false,
        rewards: { xp: 0, data: 0 },
        levelBefore,
        levelAfter: levelBefore,
        threatUnlocked: false,
        achievements: [],
      };
    const entry = this.rules.threat[summary.threatLevel];
    if (!entry)
      throw new Error(`Nieznany Poziom zagrożenia: ${summary.threatLevel}.`);
    const mission = summary.missionId
      ? missionCatalog.get(summary.missionId)
      : undefined;
    const linearMission = !!mission?.level;
    const victory = summary.outcome === 'victory';
    const rewards =
      mission?.kind === 'side' ||
      (linearMission && (!victory || !summary.missionCompleted))
        ? { xp: 0, data: 0 }
        : computeRunRewards(summary, entry, this.rules.progression.rewards);
    // Odpadnięcie przed wyczyszczeniem 1. pokoju w zwykłym runie: tylko drobne NOX, bez kart dropu.
    if (
      !summary.missionId &&
      isEarlyDeathRun(
        { outcome: summary.outcome, roomsCleared: summary.roomsCleared },
        runRewardsConfig,
      )
    ) {
      const base =
        summary.kills > 0
          ? runRewardsConfig.scaling.earlyDeathData
          : runRewardsConfig.scaling.earlyDeathZeroKillData;
      rewards.data = Math.max(
        rewards.data,
        Math.round(base * entry.rewardMult),
      );
    }
    if (linearMission && s.campaign.completed.includes(mission.id)) {
      rewards.xp = Math.round(rewards.xp * runRewardsConfig.missionRepeatMult);
      rewards.data = Math.round(
        rewards.data * runRewardsConfig.missionRepeatMult,
      );
    }
    rewards.data += summary.bonusData ?? 0;
    if (victory && summary.missionCompleted && summary.missionId) {
      if (!mission) throw new Error(`Nieznana misja: ${summary.missionId}`);
      const completed =
        mission.kind === 'side'
          ? (s.sideMissions ??= { accepted: [], completed: [] }).completed
          : s.campaign.completed;
      if (!completed.includes(mission.id)) {
        rewards.data += mission.rewards.firstClear.data;
        completed.push(mission.id);
      }
      s.campaign.pendingDebrief = mission.id;
    }
    s.xp += rewards.xp;
    s.data += rewards.data;
    s.stats.runs += 1;
    if (victory) {
      s.stats.victories += 1;
      s.stats.bestVictoryS =
        s.stats.bestVictoryS === null
          ? summary.elapsedS
          : Math.min(s.stats.bestVictoryS, summary.elapsedS);
    } else s.stats.deaths += 1;
    s.stats.kills += summary.kills;
    const record: MetaRunRecord = {
      runId,
      outcome: summary.outcome,
      elapsedS: summary.elapsedS,
      layerReached: summary.layerReached,
      threatLevel: summary.threatLevel,
      rewards,
    };
    s.lastRuns = [record, ...s.lastRuns].slice(0, MAX_LAST_RUNS);
    this.applyAllyOutcome(summary.allies ?? [], summary.outcome, runId);
    let threatUnlocked = false;
    if (
      victory &&
      !linearMission &&
      summary.threatLevel === s.threat.max &&
      s.threat.max < this.rules.threat.length - 1
    ) {
      s.threat.max += 1;
      threatUnlocked = true;
    }
    // Postęp z podsumowania liczy tu `MetaManager`; tracker dostarcza tylko przyrosty ze zdarzeń
    // (tylko znane liczniki i flagi zdarzeniowe, ograniczone wartości).
    const tracked = summary.achievements;
    this.addBestiary(tracked?.bestiary);
    const achievements = this.addAchievementProgress(
      mergeProgress(summaryProgress(summary), {
        counters: tracked?.counters ?? {},
        flags: (tracked?.flags ?? []).filter((flag) =>
          (RUN_EVENT_FLAGS as readonly string[]).includes(flag),
        ),
      }),
      this.level >= ACHIEVEMENT_RULES.characterLevel
        ? [ACHIEVEMENT_IDS.level]
        : [],
    );
    if (achievements.length > 0)
      record.achievements = achievements.map((unlock) => unlock.id);
    // Misje fabularne nie dają wyboru; nieodebrany wybór z poprzedniego runu czeka pierwszy.
    if (!summary.missionId && !s.pendingRewardChoice) {
      const choice = rollRunRewardChoice(
        {
          unlocks: s.unlocks,
          outcome: summary.outcome,
          rewardMult: entry.rewardMult,
          roomsCleared: summary.roomsCleared,
          elitesCleared: summary.elitesCleared,
          maxLevel: this.xpProgress.xpForNext === null,
          gear: { pity: s.gear?.pity ?? 0 },
          legend: {
            fragments: s.legendFragments ?? {},
            pity: s.legendPity ?? 0,
          },
        },
        new Rng(summary.seed).fork(`rewardCards:${runId}`),
        runRewardsConfig,
      );
      if (choice) s.pendingRewardChoice = { runId, ...choice };
    }
    const levelAfter = this.level;
    this.events?.emit('meta_rewards', {
      runId,
      rewards,
      levelBefore,
      levelAfter,
    });
    for (let level = levelBefore + 1; level <= levelAfter; level += 1)
      this.events?.emit('level_up', { level });
    for (const unlock of achievements)
      this.events?.emit('achievement_unlocked', { id: unlock.id });
    return {
      applied: true,
      rewards,
      levelBefore,
      levelAfter,
      threatUnlocked,
      achievements,
    };
  }

  /**
   * Wypłaca premie za cele dodatkowe misji, każdą raz na zapis gry. Zwraca kwoty wypłacone teraz.
   * Wołać po udanym `applyRun`: kwota trafia też do ostatniego wpisu historii.
   */
  claimMissionBonuses(
    missionId: string,
    bonuses: readonly { id: string; data: number }[],
  ): ReadonlyMap<string, number> {
    const paid = (this.current.campaign.paidBonuses ??= []);
    const claimed = new Map<string, number>();
    for (const { id, data } of bonuses) {
      const key = `${missionId}:${id}`;
      if (paid.includes(key)) continue;
      paid.push(key);
      claimed.set(id, data);
      this.current.data += data;
      const last = this.current.lastRuns[0];
      if (last) last.rewards.data += data;
    }
    return claimed;
  }

  hasAchievement(id: string): boolean {
    return this.current.achievements.unlocked.includes(id);
  }

  /** Wspólny znacznik rozliczenia dla pełnych nagród i prób wynagradzających tylko drużynę. */
  applyAllyOutcome(
    members: readonly { id: string; kills: number }[],
    outcome: RunSummary['outcome'],
    attemptId: string,
  ): boolean {
    const state = this.current;
    if (state.appliedRunIds.includes(attemptId)) return false;
    const paid = new Set<string>();
    for (const { id, kills } of members) {
      if (
        paid.has(id) ||
        !allyDefinitions.has(id) ||
        !Number.isSafeInteger(kills) ||
        kills < 0
      )
        continue;
      this.addAllyXp(id, allyOutcomeXp(kills, outcome));
      paid.add(id);
    }
    state.appliedRunIds = [...state.appliedRunIds, attemptId].slice(
      -MAX_APPLIED_RUN_IDS,
    );
    return true;
  }

  private get achievementRules(): ReadonlyMap<string, AchievementDefinition> {
    return this.rules.achievements ?? achievementDefinitions;
  }

  /**
   * Dolicza przyrosty liczników i spełnione flagi, odblokowuje osiągnięcia i dolicza ich
   * jednorazowe nagrody. Idempotencję zapewnia wywołujący (`appliedRunIds`).
   */
  private addAchievementProgress(
    progress?: RunAchievementProgress,
    extraFlags: readonly string[] = [],
  ): AchievementUnlock[] {
    const state = this.current.achievements;
    for (const name of ACHIEVEMENT_COUNTERS) {
      const delta = progress?.counters[name];
      if (typeof delta === 'number' && Number.isFinite(delta) && delta > 0)
        state.counters[name] =
          (state.counters[name] ?? 0) +
          Math.min(MAX_RUN_COUNTER, Math.floor(delta));
    }
    const flags = new Set([...(progress?.flags ?? []), ...extraFlags]);
    const unlocks: AchievementUnlock[] = [];
    for (const def of this.achievementRules.values()) {
      if (state.unlocked.includes(def.id)) continue;
      const met =
        def.kind === 'counter'
          ? (state.counters[def.counter ?? ''] ?? 0) >= (def.target ?? Infinity)
          : flags.has(def.id);
      if (!met) continue;
      state.unlocked.push(def.id);
      this.grantItems(def);
      const reward = { data: def.reward.data ?? 0 };
      this.current.data += reward.data;
      unlocks.push({ id: def.id, reward });
    }
    return unlocks;
  }

  /** Flaga poza runem (zakup, poziom): odblokowuje i emituje zdarzenie. */
  private grantFlag(id: string): void {
    for (const unlock of this.addAchievementProgress(undefined, [id]))
      this.events?.emit('achievement_unlocked', { id: unlock.id });
  }

  /** Zamknięte kroki drobnej sprawy kryjówki (`src/world/hubFavors.ts`). */
  setHubFavor(id: string, steps: number): void {
    (this.current.hubFavors ??= {})[id] = steps;
  }

  /** Rekord zabawki kryjówki; niższy wynik niczego nie zmienia. */
  setHubRecord(id: string, score: number): void {
    const records = (this.current.hubRecords ??= {});
    records[id] = Math.max(records[id] ?? 0, score);
  }

  /** Dolicza spotkania i zabójstwa do bestiariusza. */
  addBestiary(tally: BestiaryTally | undefined): void {
    if (tally && Object.keys(tally).length > 0)
      addTally((this.current.bestiary ??= {}), tally);
  }

  /** Ustawia licznik jednego wroga (konsola debug). */
  debugSetBestiary(id: string, kills: number): void {
    (this.current.bestiary ??= {})[id] = kills;
  }

  /** Zeruje bestiariusz (konsola debug). */
  debugResetBestiary(): void {
    delete this.current.bestiary;
  }

  /** Podmienia kolejkę ostatnio granych map runów. */
  setRecentRooms(rooms: readonly string[]): void {
    this.current.recentRooms = [...rooms];
  }

  /** Zapamiętuje mapę bossa pokonanego w runie; powtórka niczego nie zmienia. */
  addDefeatedBoss(roomId: string): void {
    const bosses = (this.current.defeatedBosses ??= []);
    if (!bosses.includes(roomId)) bosses.push(roomId);
  }

  /** Kupuje następny stopień placówki kryjówki. */
  buyHideoutUpgrade(id: string): void {
    const facility = hideoutUpgrades.facilities.find((f) => f.id === id);
    if (!facility) throw new Error(format(copy.unknownUnlock, { id }));
    const { tier, next, lock } = hideoutOffer(
      this.current.hideout,
      facility,
      this.current.data,
    );
    if (!next) throw new Error(copy.unlocked);
    if (lock === 'level')
      throw new Error(format(copy.hideoutLevel, { n: next.level }));
    if (lock === 'cost') throw new Error(copy.data);
    this.current.data -= next.cost;
    const hideout = (this.current.hideout ??= {
      tiers: {},
      carry: 0,
      earned: 0,
    });
    hideout.tiers[id] = tier + 1;
    this.events?.emit('hideout_upgraded', {
      facility: id,
      tier: tier + 1,
      level: hideoutLevel(hideout),
    });
    this.grantFlag(ACHIEVEMENT_IDS.firstPurchase);
  }

  /** Wypłaca dochód kryjówki za podany czas; `null`, gdy nic nie zarabia. */
  collectHideout(time: {
    playMs: number;
    awayMs: number;
  }): HideoutPayout | null {
    const { hideout } = this.current;
    if (!hideout || hideoutIncome(hideout).play <= 0) return null;
    const payout = settleHideout(hideout, time);
    this.current.data += payout.total;
    if (payout.total > 0)
      this.events?.emit('hideout_income', { total: payout.total });
    return payout;
  }

  /** Debug: ustawia stopnie placówek bez opłaty. */
  setHideoutTiers(tiers: Record<string, number>): void {
    const { carry = 0, earned = 0 } = this.current.hideout ?? {};
    this.current.hideout = { tiers, carry, earned };
  }

  acceptContract(contact: string, completed: ReadonlySet<string>) {
    const mission = [...missionCatalog.values()].find(
      (m) => m.contract?.contact === contact && completed.has(m.contract.after),
    );
    if (!mission?.contract) return;
    const state = (this.current.sideMissions ??= {
      accepted: [],
      completed: [],
    });
    if (state.accepted.includes(mission.id)) return;
    state.accepted.push(mission.id);
    return mission.contract.offer;
  }

  clearDebrief(): void {
    this.current.campaign.pendingDebrief = null;
  }

  addAllyXp(id: string, amount: number): void {
    addAllyXp(this.current.allies, id, amount);
  }

  private checkAlly(id: string): void {
    const ally = allyDefinitions.get(id);
    if (!ally || !isAllyUnlocked(ally, this.current.campaign.completed))
      throw new Error(copy.ally);
  }

  buyAllyGear(id: string, gearId: string): void {
    this.checkAlly(id);
    const { cost } = gearFor(id, gearId);
    const key = `allyGear:${gearId}`;
    if (this.isUnlocked(key)) throw new Error(copy.unlocked);
    if (this.current.data < cost.data) throw new Error(copy.data);
    this.current.data -= cost.data;
    this.current.unlocks.push(key);
    this.events?.emit('unlock_purchased', { id: key });
    this.grantFlag(ACHIEVEMENT_IDS.firstPurchase);
  }

  equipOutfit(ally: string, id: string): void {
    this.checkAlly(ally);
    const outfit = allyOutfits.get(id);
    if (
      id &&
      (!outfit ||
        outfit.ally !== ally ||
        !this.hasAchievement(outfit.achievement))
    )
      throw new Error(workshopLabels.errors.skinUnavailable);
    const row = (this.current.allies[ally] ??= { xp: 0, gear: null });
    row.outfit = id;
  }

  equipAllyGear(id: string, gearId: string | null): void {
    this.checkAlly(id);
    setAllyGear(this.current.allies, id, gearId, (gear) => {
      if (!this.isUnlocked(`allyGear:${gear}`)) throw new Error(copy.purchase);
    });
  }

  setDebugAllyGear(id: string, gearId: string | null): void {
    setAllyGear(this.current.allies, id, gearId, (gear) => {
      const key = `allyGear:${gear}`;
      if (!this.isUnlocked(key)) this.current.unlocks.push(key);
    });
  }

  equipDroneModule(id: string): void {
    const module = droneModules.get(id);
    if (
      !module ||
      !this.isUnlocked('drone:base') ||
      !this.isUnlocked(`droneModule:${id}`)
    )
      throw new Error(copy.purchase);
    const selection: DroneSelection = {
      ...(this.current.drone ?? { core: droneBase.defaultCore }),
    };
    if (module.slot === 'core') {
      selection.core = roleSchema.parse(id);
      if (
        selection.weapon &&
        droneModules.get(selection.weapon)?.role !== selection.core
      )
        delete selection.weapon;
    } else {
      if (module.role && module.role !== selection.core)
        throw new Error(copy.purchase);
      selection[module.slot] = id;
    }
    this.current.drone = selection;
  }

  buyUnlock(id: string): void {
    if (id.startsWith('droneModule:') && !this.isUnlocked('drone:base'))
      throw new Error(copy.purchase);
    const def = this.rules.unlocks.get(id);
    if (
      !def &&
      id.startsWith('weapon:') &&
      weaponDefinitions.get(id.slice('weapon:'.length))?.source === 'drop'
    )
      throw new Error(copy.dropOnly);
    if (!def || !isWorkshopOffer(id, this.current.unlocks))
      throw new Error(format(copy.unknownUnlock, { id }));
    if (this.isUnlocked(id)) throw new Error(copy.unlocked);
    if (
      def.requiresAchievement &&
      !this.hasAchievement(def.requiresAchievement)
    ) {
      const required = this.achievementRules.get(def.requiresAchievement);
      throw new Error(
        format(copy.requiredPatch, {
          name: required?.title ?? def.requiresAchievement,
        }),
      );
    }
    if (def.minLevel !== undefined && this.level < def.minLevel)
      throw new Error(format(copy.level, { n: def.minLevel }));
    const { data } = def.cost;
    if (this.current.data < data) throw new Error(copy.data);
    this.current.data -= data;
    this.current.unlocks.push(id);
    if (id === 'drone:base') {
      this.current.drone = { core: droneBase.defaultCore };
      const starter = `droneModule:${droneBase.defaultCore}`;
      if (!this.isUnlocked(starter)) this.current.unlocks.push(starter);
    }
    this.events?.emit('unlock_purchased', { id });
    this.grantFlag(ACHIEVEMENT_IDS.firstPurchase);
  }

  saveBuild(slot: number, name: string): void {
    name = name.trim();
    if (!name || !Number.isInteger(slot) || slot < 1 || slot > 3)
      throw new Error(workshopLabels.builds.invalid);
    this.deleteBuild(slot);
    this.current.savedBuilds!.push({
      id: slot,
      name,
      loadout: structuredClone(this.current.loadout),
    });
  }

  applyBuild(slot: number): string[] {
    const saved = this.current.savedBuilds?.find((row) => row.id === slot);
    if (!saved) throw new Error(workshopLabels.builds.empty);
    // Zestaw z dwiema broniami głównymi bez perka traci drugą (jak przy wczytaniu zapisu).
    const weapons = repairWeaponLoadout(
      saved.loadout.weapons,
      weaponCategoryOf,
      this.dualPrimary,
    );
    const choice = {
      ...saved.loadout,
      weapons,
      powers: saved.loadout.powers.slice(0, this.powerSlots),
      modules: Object.fromEntries(
        Object.entries(saved.loadout.modules).filter(([id]) =>
          weapons.includes(id),
        ),
      ),
    };
    const required = [
      `blade:${choice.blade}`,
      ...choice.weapons.map((id) => `weapon:${id}`),
      ...choice.powers.map((id) => `power:${id}`),
      ...Object.values(choice.cores ?? {}).map((id) => `core:${id}`),
      ...Object.values(choice.skins).map((id) => `skin:${id}`),
      ...Object.values(choice.modules)
        .flat()
        .map((id) => `module:${id}`),
    ];
    const missing = [...new Set(required.filter((id) => !this.isUnlocked(id)))];
    for (const [weapon, ids] of Object.entries(choice.modules)) {
      for (const id of ids) {
        const def = moduleDefinitions.get(id);
        if (
          (!def || !moduleFitsWeapon(def, weapon)) &&
          !missing.includes(`module:${id}`)
        )
          missing.push(`module:${id}`);
      }
    }
    if (!missing.length) this.setLoadout(choice);
    return missing;
  }

  deleteBuild(slot: number): void {
    this.current.savedBuilds =
      this.current.savedBuilds?.filter((row) => row.id !== slot) ?? [];
  }

  setLoadout(choice: LoadoutChoiceInput & StartChoice): void {
    if (
      !isAvailableBlade(choice.blade) ||
      !this.isUnlocked(`blade:${choice.blade}`)
    )
      throw new Error(format(copy.lockedBlade, { id: choice.blade }));
    this.checkList(choice.weapons, 'weapon', copy.weapon, 3);
    const weaponIssue = weaponLoadoutIssue(
      choice.weapons,
      weaponCategoryOf,
      this.dualPrimary,
    );
    if (weaponIssue) throw new Error(copy.weaponSlots[weaponIssue]);
    this.checkList(choice.powers, 'power', copy.power, this.powerSlots);
    const modules: LoadoutChoice['modules'] = {};
    for (const [weaponId, installed] of Object.entries(choice.modules)) {
      const ids = installed.filter((id) => {
        const module = moduleDefinitions.get(id);
        return module !== undefined && moduleFitsWeapon(module, weaponId);
      });
      if (!choice.weapons.includes(weaponId))
        throw new Error(format(copy.outside, { weaponId }));
      if (ids.length > this.moduleSlotsPerWeapon)
        throw new Error(
          format(copy.moduleLimit, { n: this.moduleSlotsPerWeapon }),
        );
      if (new Set(ids).size !== ids.length)
        throw new Error(format(copy.duplicates, { weaponId }));
      const slots = new Set<string>();
      for (const id of ids) {
        const module = moduleDefinitions.get(id);
        if (!module || !this.isUnlocked(`module:${id}`))
          throw new Error(format(copy.lockedModule, { id }));
        if (slots.has(module.slot))
          throw new Error(
            format(copy.occupied, { slot: module.slot, weaponId }),
          );
        slots.add(module.slot);
      }
      modules[weaponId] = ids;
    }
    const { cores } = repairBladeLoadout({
      blade: choice.blade,
      cores: coreSlotsSchema.parse(choice.cores ?? this.current.loadout.cores),
    });
    for (const id of Object.values(cores))
      if (id && !this.isUnlocked(`core:${id}`))
        throw new Error(format(copy.lockedCore, { id }));
    const skins = { ...(choice.skins ?? this.current.loadout.skins) };
    for (const [weapon, id] of Object.entries(skins))
      if (!ownedSkins(this.current, weapon).some((s) => s.id === id))
        throw new Error(workshopLabels.errors.skinUnavailable);
    const bladeSkin = choice.bladeSkin ?? this.current.loadout.bladeSkin ?? '';
    const weaponNeon =
      choice.weaponNeon ?? this.current.loadout.weaponNeon ?? '';
    for (const [id, item] of [
      [bladeSkin, bladeSkins.get(bladeSkin)],
      [weaponNeon, weaponNeons.get(weaponNeon)],
    ] as const)
      if (id && (!item || !this.hasAchievement(item.achievement)))
        throw new Error(workshopLabels.errors.skinUnavailable);
    this.current.loadout = {
      ...(choice.startHeld ? { startHeld: choice.startHeld } : {}),
      ...(choice.startWeapon && choice.weapons.includes(choice.startWeapon)
        ? { startWeapon: choice.startWeapon }
        : {}),
      bladeSkin,
      weaponNeon,
      cores,
      skins,
      blade: choice.blade,
      weapons: normalizeWeaponOrder(choice.weapons, weaponCategoryOf),
      powers: [...choice.powers],
      modules,
    };
    this.events?.emit('loadout_changed', {
      loadout: structuredClone(this.current.loadout),
    });
  }

  private checkList(
    ids: readonly string[],
    kind: string,
    label: string,
    slots: number,
  ): void {
    if (ids.length < 1 || ids.length > slots)
      throw new Error(format(copy.slots, { label, slots }));
    if (new Set(ids).size !== ids.length)
      throw new Error(format(copy.duplicateItems, { label }));
    for (const id of ids)
      if (!this.isUnlocked(`${kind}:${id}`))
        throw new Error(format(copy.lockedItem, { label, id }));
  }

  selectThreat(level: number): void {
    if (
      !Number.isInteger(level) ||
      level < 0 ||
      level > this.current.threat.max
    )
      throw new Error(format(copy.threat, { max: this.current.threat.max }));
    this.current.threat.selected = level;
    this.events?.emit('threat_selected', { level });
  }

  /** Kupuje perk: poprzedni w ścieżce musi być kupiony, a wolnych punktów wystarczyć na koszt. */
  buyTalent(id: string): void {
    const { node, previous } = findTalent(id);
    if (this.current.talents.includes(id)) throw new Error(copy.bought);
    if (previous && !this.current.talents.includes(previous.id))
      throw new Error(format(copy.prerequisite, { required: previous.name }));
    if (this.freePoints < node.cost)
      throw new Error(format(copy.talentPoints, { cost: node.cost }));
    this.current.talents.push(id);
    this.events?.emit('talents_changed', {
      talents: [...this.current.talents],
    });
  }

  /** Darmowy reset: czyści wszystkie talenty, punkty wracają do puli. */
  resetTalents(): void {
    this.current.talents = [];
    this.repairWeapons();
    this.repairPowers();
    this.events?.emit('talents_changed', { talents: [] });
  }

  debugAddXp(amount: number): void {
    this.validateDebugAmount(amount);
    const before = this.level;
    this.current.xp += Math.max(0, Math.floor(amount));
    for (let level = before + 1; level <= this.level; level += 1)
      this.events?.emit('level_up', { level });
    if (this.level >= ACHIEVEMENT_RULES.characterLevel)
      this.grantFlag(ACHIEVEMENT_IDS.level);
  }

  /** Oznacza osiągnięcie jako zdobyte bez wypłaty waluty i bez sprawdzania warunku (konsola debug). */
  debugGrantAchievement(id: string): void {
    if (!this.achievementRules.has(id))
      throw new Error(`Nieznane osiągnięcie: ${id}.`);
    if (this.hasAchievement(id)) return;
    this.current.achievements.unlocked.push(id);
    this.grantItems(this.achievementRules.get(id));
    this.events?.emit('achievement_unlocked', { id });
  }

  /** Dodaje talent bez kosztu i bez sprawdzania kolejności (konsola debug). */
  debugGrantTalent(id: string): void {
    findTalent(id);
    if (this.current.talents.includes(id)) return;
    this.current.talents.push(id);
    this.events?.emit('talents_changed', {
      talents: [...this.current.talents],
    });
  }

  debugAddData(amount: number): void {
    this.validateDebugAmount(amount);
    this.current.data += Math.max(0, Math.floor(amount));
  }

  private validateDebugAmount(amount: number): void {
    if (!Number.isFinite(amount) || amount < 0)
      throw new Error('Wartość musi być skończoną liczbą ≥ 0.');
  }

  /** Ustawia najwyższy dostępny Poziom zagrożenia (konsola debug); wybrany poziom nie przekracza nowego limitu. */
  debugSetThreatMax(level: number): void {
    const max = Math.max(
      0,
      Math.min(Math.floor(level), this.rules.threat.length - 1),
    );
    this.current.threat.max = max;
    this.current.threat.selected = Math.min(this.current.threat.selected, max);
  }

  debugUnlockAll(): void {
    for (const item of [
      ...bladeSkins.values(),
      ...weaponNeons.values(),
      ...allyOutfits.values(),
      ...skinDefinitions.values(),
    ])
      if (item.achievement && this.achievementRules.has(item.achievement))
        this.debugGrantAchievement(item.achievement);
    for (const id of this.rules.unlocks.keys())
      if (isAvailableUnlock(id) && !this.isUnlocked(id))
        this.current.unlocks.push(id);
    // Bronie z dropu i dodatki bez ceny są poza `unlocks.json`; „wszystko” obejmuje i je.
    const unpriced = [
      ...[...weaponDefinitions.values()]
        .filter((weapon) => weapon.source === 'drop')
        .map((weapon) => `weapon:${weapon.id}`),
      ...[...moduleDefinitions.keys()].map((id) => `module:${id}`),
      ...[...(this.rules.powers ?? powerShop).keys()].map(
        (id) => `power:${id}`,
      ),
    ];
    for (const id of unpriced)
      if (!this.isUnlocked(id)) this.current.unlocks.push(id);
  }

  debugReset(): void {
    this.current = createStarterMetaState(this.rules.progression.starter);
  }
}
