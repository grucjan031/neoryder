import { Rng } from '../core/rng';
import { tuning } from '../core/tuning';
import arena from '../data/waves/arena.json';
import {
  endlessProfiles,
  endlessMutators,
  endlessRewardRooms,
  endlessImplantOffers,
  endlessEvent,
  endlessSpawnModifiers,
  planEndlessWave,
  threatTier,
} from '../world/endless';
import { measureWave, reportSettings } from './missionBalance';
import { runBalance } from './simulator';

const hour = 3600;
const choiceS = 8;
export const varietySeeds = Array.from({ length: 10 }, (_, i) => `F6-${i + 1}`);

export function simulateHourSet() {
  const balance = runBalance();
  return varietySeeds.map((seed) => ({
    before: simulateFreeplay(seed, balance, endlessProfiles.get('weekly')!),
    after: simulateFreeplay(seed, balance),
  }));
}

export function simulateFreeplay(
  seed: string,
  balance = runBalance(),
  profile = endlessProfiles.get('freeplay')!,
) {
  const rng = new Rng(seed);
  const seenEnemies = new Set<string>(),
    seenImplants = new Set<string>(),
    seenMutators = new Set<string>(),
    combinations = new Set<string>();
  const owned: string[] = [];
  let previousTypes = new Set<string>(),
    previousGroup = '',
    previousCombo = '',
    streak = 0;
  let elapsed = 0,
    lastNovelty = 0,
    gap = 0,
    waves = 0,
    identical = 0,
    jaccardSum = 0,
    maxStreak = 0,
    repeats = 0,
    offers = 0,
    repeatedOffers = 0,
    lightChanges = 0,
    dark = false;
  const novelty = (at: number) => {
    gap = Math.max(gap, at - lastNovelty);
    lastNovelty = at;
  };
  let active = endlessMutators(1, rng, profile);
  for (let wave = 1; elapsed < hour; wave++) {
    const start =
      elapsed +
      (wave === 1 ? tuning.endless.firstBreakS : tuning.endless.breakS);
    if (start >= hour) break;
    const plan = planEndlessWave(
      wave,
      rng.fork(`endless:wave:${wave}`),
      tuning.endless.spawnIntervalS,
      1,
      profile,
    );
    const count = plan.groups.reduce((n, g) => n + g.count, 0);
    const measured = measureWave(
      { ...arena, waves: [plan] },
      arena.maxAlive,
      balance,
      { ...reportSettings, approachS: 0 },
    );
    const hp = endlessSpawnModifiers(wave, profile).find(
      (m) => m.stat === 'maxHealth',
    )!.value;
    const clear =
      start +
      plan.spawnIntervalS * count +
      Math.min(...measured.times) * hp +
      count * reportSettings.approachS;
    const types = new Set(plan.groups.map((g) => g.enemy));
    const group = plan.groups
      .map((g) => g.enemy + '=' + g.count)
      .sort()
      .join(',');
    const combo = active
      .map((m) => m.id)
      .sort()
      .join(',');
    const newCombo = combo !== '' && !combinations.has(combo);
    if (
      newCombo ||
      [...types].some((id) => !seenEnemies.has(id)) ||
      endlessEvent(wave, profile) ||
      (wave > 1 && threatTier(wave, profile)! > threatTier(wave - 1, profile)!)
    )
      novelty(start);
    if (clear > hour) break;
    waves++;
    if (wave > 1) {
      identical += Number(group === previousGroup);
      jaccardSum +=
        [...types].filter((id) => previousTypes.has(id)).length /
        new Set([...types, ...previousTypes]).size;
    }
    streak = wave > 1 && previousCombo === combo ? streak + 1 : 1;
    maxStreak = Math.max(maxStreak, streak);
    if (
      combo &&
      (wave % profile.mutatorEveryWaves === 0 ||
        wave === profile.stackMutatorsFromWave)
    ) {
      repeats += Number(combinations.has(combo));
    }
    if (combo) combinations.add(combo);
    for (const m of active) seenMutators.add(m.id);
    const nextDark = active.some((m) => m.effect.stat === 'arenaLightScale');
    lightChanges += Number(dark !== nextDark);
    dark = nextDark;
    for (const id of types) seenEnemies.add(id);
    previousGroup = group;
    previousTypes = types;
    previousCombo = combo;
    active = endlessMutators(wave + 1, rng, profile);
    const offer = endlessImplantOffers(wave, owned, rng, profile);
    if (offer.length) {
      offers++;
      repeatedOffers += Number(offer.some((m) => seenImplants.has(m.id)));
      if (offer.some((m) => !seenImplants.has(m.id))) novelty(clear);
      for (const m of offer) seenImplants.add(m.id);
      owned.push(offer[0]!.id);
    }
    const rooms =
      endlessRewardRooms(wave, profile) - endlessRewardRooms(wave - 1, profile);
    elapsed = clear + choiceS * (Number(offer.length > 0) + rooms);
  }
  return {
    seed,
    waves,
    identical,
    jaccard: jaccardSum / (waves - 1),
    gapMin: Math.max(gap, hour - lastNovelty) / 60,
    mutators: seenMutators.size,
    repeats,
    maxStreak,
    offers,
    repeatedOffers,
    lightChanges,
  };
}
