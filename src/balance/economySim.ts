import bot from '../../docs/bot-misje.json';
import {
  droneModules,
  droneSelectionSchema,
} from '../allies/drone/droneSchema';
import { Rng } from '../core/rng';
import { achievementDefinitions } from '../progression/achievementsSchema';
import type { RunSummary } from '../core/runTypes';
import { defaultMetaRules, MetaManager } from '../progression/meta';
import { createStarterMetaState } from '../progression/progressionSchema';
import { nextPowerPrice, powerShop } from '../progression/powerShop';
import { talentIndex } from '../progression/talentSchema';
import {
  isWorkshopOffer,
  type UnlockDefinition,
} from '../progression/unlocksSchema';
import {
  endlessProfiles,
  endlessRewardRooms,
  endlessWaveData,
} from '../world/endless';
import { missionCatalog } from '../world/missionCatalog';
import { speedrun } from '../world/speedrun';
import { weeklyChallenge, weeklyRules } from '../world/weekly';
import { TYPICAL_RUNS, typicalSummary } from './metaSim';

export const settings = {
  seed: 'R28-Z3',
  runs: 130,
  baseWin: 0.2,
  gain: 0.025,
  cap: 0.65,
  human: 1.5,
  killsPerMinute: 4,
  parries: 3,
  rotations: ['gun', 'melee', 'power'] as const,
  week: '2026-W01',
  freeplayWave: 15,
  waveS: 45,
  arenaEvery: 10,
};
export const rifles = [
  'rifle',
  'ar19',
  'ak94',
  'augA9',
  'scarX',
  'famasF3',
].map((id) => 'weapon:' + id);
export const profiles = ['Strzelec', 'Kolekcjoner', 'Ostrze/Moc'] as const;
type Profile = (typeof profiles)[number];
type Wallet = { data: number };
const wallet = (): Wallet => ({ data: 0 });
function add(to: Wallet, amount: Wallet) {
  to.data += amount.data;
}
const talents = [...talentIndex.values()]
  .map(({ node }) => node)
  .sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id));
function train(meta: MetaManager) {
  while (meta.freePoints > 0) {
    const owned = meta.state.talents;
    const bought = talents.some((node) => {
      if (owned.includes(node.id) || node.cost > meta.freePoints) return false;
      try {
        meta.buyTalent(node.id);
        return true;
      } catch {
        return false;
      } // Brak poprzednika na ścieżce.
    });
    if (!bought) break;
  }
}

function priority(profile: Profile, id: string) {
  if (profile === 'Strzelec') {
    if (rifles.includes(id)) return 0;
    if (id.startsWith('module:')) return 1;
    if (id.startsWith('drone')) return 2;
    return 3;
  }
  if (profile === 'Ostrze/Moc' && !/^(blade|power|core|slot):/.test(id))
    return 1;
  return 0;
}
type Offer = Pick<
  UnlockDefinition,
  'id' | 'cost' | 'minLevel' | 'requiresAchievement'
>;
const price = ({ cost }: Offer) => cost.data;
const modules = [...droneModules.values()];
const sets = modules
  .filter((m) => m.slot === 'core')
  .flatMap((core) =>
    modules
      .filter((m) => m.slot === 'weapon')
      .flatMap((weapon) =>
        modules
          .filter(
            (m) =>
              m.slot === 'utility' &&
              droneSelectionSchema.safeParse({
                core: core.id,
                weapon: weapon.id,
                utility: m.id,
              }).success,
          )
          .map((m) => [core, weapon, m].map((x) => 'droneModule:' + x.id)),
      ),
  );
const campaign = [...missionCatalog.values()].sort((a, b) =>
  a.id.localeCompare(b.id),
);
function duration(id: string) {
  const row = bot.normal.find((m) => m.id === id && m.success);
  if (!row) throw new Error('Brak czasu bota dla ' + id);
  return row.time * settings.human;
}

interface Options {
  runs?: number;
  seed?: string;
  f4?: boolean;
  specialist?: boolean;
  rifleScale?: number;
  shopScale?: number;
}
export function simulateEconomy(profile: Profile, options: Options = {}) {
  const { runs = settings.runs, seed = settings.seed, f4 = false } = options;
  const rng = new Rng(seed);
  const unlocks = new Map(defaultMetaRules.unlocks);
  for (const [id, item] of unlocks) {
    const scale = rifles.includes(id) ? options.rifleScale : options.shopScale;
    if (scale && item.cost.data && !id.startsWith('core:'))
      unlocks.set(id, {
        ...item,
        cost: { ...item.cost, data: Math.round(item.cost.data * scale) },
      });
  }
  const meta = new MetaManager(createStarterMetaState(), undefined, {
    ...defaultMetaRules,
    unlocks,
  });
  const order = (a: Offer, b: Offer) =>
    priority(profile, a.id) - priority(profile, b.id) ||
    price(a) - price(b) ||
    a.id.localeCompare(b.id);
  const catalog = [...unlocks.values()]
    .filter((x) => !f4 || !x.id.startsWith('skin:'))
    .sort(order);
  const offers = (owned: readonly string[]) =>
    catalog.filter((x) => isWorkshopOffer(x.id, owned));
  // Mentor: każdy spell to trzy kolejne pozycje (zakup i dwa ulepszenia).
  const spells = f4 ? [] : [...powerShop.keys()];
  const spellSteps = 3 * spells.length;
  const ownedSteps = () =>
    spells.reduce((sum, id) => sum + meta.powerLevel(id), 0);
  const nextSpells = (): Offer[] =>
    spells.flatMap((id) => {
      const offer = nextPowerPrice(powerShop.get(id)!, meta.powerLevel(id));
      return offer
        ? [
            {
              id: `power:${id}`,
              cost: { data: offer.price },
              minLevel: offer.minLevel,
            },
          ]
        : [];
    });
  let shop = offers(meta.state.unlocks);
  const income = {
    run: wallet(),
    story: wallet(),
    side: wallet(),
    card: wallet(),
    medal: wallet(),
    achievement: wallet(),
    weekly: wallet(),
    freeplay: wallet(),
  };
  const spent = wallet();
  const marks: Partial<
    Record<'first' | 'six' | 'drone' | 'path' | 'half' | 'all', number>
  > = {};
  const rows: {
    hours: number;
    level: number;
    session: string;
    owned: number;
    bought: string[];
    data: number;
    blocked: string;
  }[] = [];
  const cards: string[] = [];
  let elapsed = 0;
  function settle(session: string, seconds: number, play: () => void) {
    const before = new Set(meta.state.achievements.unlocked);
    play();
    elapsed += seconds;
    const hours = elapsed / 3600;
    train(meta);
    const bought: string[] = [];
    let balance = meta.state;
    let blocked = '';
    while (true) {
      shop = offers(balance.unlocks);
      const spellOffers = nextSpells();
      const items: Offer[] = shop.filter((x) => !meta.isUnlocked(x.id));
      const available = [...items, ...spellOffers].filter(
        (x) =>
          meta.level >= (x.minLevel ?? 1) &&
          (!x.requiresAchievement ||
            meta.hasAchievement(x.requiresAchievement)) &&
          (!x.id.startsWith('droneModule:') || meta.isUnlocked('drone:base')),
      );
      if (spells.length) available.sort(order);
      const next = available.find(
        (x) =>
          priority(profile, x.id) === priority(profile, available[0]!.id) &&
          x.cost.data <= balance.data,
      );
      if (!next) {
        const target = available[0];
        if (target) blocked = 'NOX';
        break;
      }
      const spell = next.id.startsWith('power:') ? next.id.slice(6) : null;
      if (!spell) meta.buyUnlock(next.id);
      else if (meta.powerLevel(spell)) meta.upgradePower(spell);
      else meta.buyPower(spell);
      bought.push(next.id);
      if (rifles.includes(next.id)) marks.first ??= hours;
      add(spent, next.cost);
      balance = meta.state;
    }
    // Obejmuje też naszywki za pierwszy zakup i złoty medal.
    for (const id of balance.achievements.unlocked) {
      if (before.has(id)) continue;
      const { reward } = achievementDefinitions.get(id)!;
      add(income.achievement, { data: reward.data ?? 0 });
    }
    const has = (id: string) => meta.isUnlocked(id);
    const owned = shop.filter((x) => has(x.id)).length + ownedSteps();
    const total = shop.length + spellSteps;
    if (rifles.every(has)) marks.six ??= hours;
    if (has('drone:base')) {
      marks.drone ??= hours;
      if (!marks.path && sets.some((set) => set.every(has))) marks.path = hours;
    }
    if (owned >= total / 2) marks.half ??= hours;
    if (owned === total) marks.all ??= hours;
    rows.push({
      hours,
      session,
      level: meta.level,
      owned,
      bought,
      data: balance.data,
      blocked: blocked || (owned < total ? 'warunek' : ''),
    });
  }

  function apply(
    source: 'run' | 'story' | 'side' | 'freeplay',
    summary: RunSummary,
  ) {
    const id = source + ':' + rows.length;
    settle(source, summary.elapsedS, () => {
      const result = meta.applyRun({ ...summary, seed: seed + id }, id);
      add(income[source], result.rewards);
      if (f4) return;
      for (;;) {
        const choice = meta.pendingRewardChoice;
        if (!choice) return;
        const card =
          choice.cards.find((c) => c.kind === 'weapon') ??
          choice.cards.find((c) => c.kind === 'data') ??
          choice.cards.find((c) => c.kind === 'module') ??
          choice.cards[0]!;
        if (!meta.claimRunRewardCard(choice.runId, card.id))
          throw new Error('Nieodebrana karta');
        cards.push(card.kind);
        if (card.kind === 'data') income.card.data += card.amount;
      }
    });
  }
  const deaths = TYPICAL_RUNS.filter((r) => r.outcome === 'death');
  const empty = { melee: 0, power: 0, gun: 0, other: 0 };
  for (let i = 0; i < runs; i++) {
    const chance = Math.min(
      settings.cap,
      settings.baseWin + (meta.level - 1) * settings.gain,
    );
    const spec =
      TYPICAL_RUNS[i] ??
      (rng.chance(chance) ? TYPICAL_RUNS[2]! : rng.pick(deaths));
    const summary = typicalSummary(spec);
    if (!f4) {
      const path = options.specialist
        ? 'gun'
        : settings.rotations[i % settings.rotations.length]!;
      summary.damage = { ...empty, [path]: 1 };
      summary.achievements = {
        flags: ['pierwsza-krew'],
        counters: {
          ['kills_' + path]: summary.kills,
          parry_success: options.specialist ? 0 : settings.parries,
        },
      };
    }
    apply('run', summary);
    if (f4) continue;
    const mission = campaign[i];
    if (mission) {
      const side = mission.kind === 'side';
      const elapsedS = duration(side ? mission.level! : mission.id);
      apply(side ? 'side' : 'story', {
        ...summary,
        missionId: mission.id,
        missionCompleted: true,
        outcome: 'victory',
        elapsedS,
        kills: Math.round((elapsedS * settings.killsPerMinute) / 60),
        roomsCleared: 0,
        elitesCleared: 0,
        layerReached: 0,
        damage: empty,
        achievements: { flags: [], counters: {} },
      });
    } else {
      const race = campaign[i - campaign.length];
      if (race && speedrun.missions[race.id]) {
        const time = duration(race.id);
        settle('medal', time, () => {
          const reward = meta.recordSpeedrun(
            race.id,
            time,
            '2026-01-01',
          ).reward;
          if (reward) add(income.medal, reward);
        });
      }
    }
    if ((i + 1) % settings.arenaEvery === 0) {
      const wave = settings.freeplayWave;
      apply('freeplay', {
        ...summary,
        outcome: 'death',
        kills: 0,
        roomsCleared: endlessRewardRooms(
          wave,
          endlessProfiles.get('freeplay')!,
        ),
        bonusData: endlessWaveData(wave, endlessProfiles.get('freeplay')!),
        elitesCleared: 0,
        layerReached: wave,
        elapsedS: wave * settings.waveS,
        damage: empty,
        achievements: { flags: [], counters: {} },
      });
    }
    if (i + 1 === settings.arenaEvery) {
      const { goal } = weeklyChallenge(settings.week);
      settle('weekly', goal * settings.waveS, () => {
        if (meta.claimWeekly(settings.week, goal))
          add(income.weekly, weeklyRules.reward);
      });
    }
  }
  return {
    profile,
    marks,
    rows,
    income,
    spent,
    cards,
    total: shop.length + spellSteps,
    missing: [
      ...shop.filter((x) => !meta.isUnlocked(x.id)).map((x) => x.id),
      ...nextSpells().map(({ id }) => id),
    ],
  };
}
