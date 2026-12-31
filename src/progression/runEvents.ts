import { format, plural } from '../core/i18n';
import { Rng } from '../core/rng';
import { RARITIES, type RunState } from '../core/runTypes';
import reasons from '../data/ui/runEventReasons.pl.json';
import type { RunManager } from '../world/run';
import {
  runEvents,
  type EventChoice,
  type EventEffect,
  type RunEvent,
} from '../world/runEventSchema';
import { implantDefinitions } from './implants';
import { upgradeOptions } from './rest';
import type { RunEconomy } from './runEconomy';

export interface EventResult {
  text: string;
  effects: (EventEffect & { implantId?: string; amountApplied?: number })[];
}

export function pickEvent(
  state: Readonly<RunState>,
  sectorId: string,
): RunEvent {
  const layer = state.map.layers
    .flat()
    .find((node) => node.id === state.currentNodeId)!.layer;
  const pool = runEvents.filter(
    (event) =>
      (event.minLayer ?? 1) <= layer &&
      (!event.sectors || event.sectors.includes(sectorId)),
  );
  const fresh = pool.filter((event) => !state.events?.includes(event.id));
  return new Rng(state.seed)
    .fork(`event:${state.currentNodeId}`)
    .pick(fresh.length ? fresh : pool);
}

const tags: Record<string, string> = {
  '#melee': reasons.melee,
  '#power': reasons.power,
  '#gun': reasons.gun,
};
function missing(reason: string) {
  return { available: false, reason };
}
export function choiceStatus(
  choice: EventChoice,
  state: Readonly<RunState>,
  maxHp: number,
  definitions = implantDefinitions,
): { available: boolean; reason?: string } {
  const req = choice.requires;
  if (!req) return { available: true };
  if (req.credits && state.credits < req.credits)
    return missing(
      format(plural(req.credits, reasons.credits), { n: req.credits }),
    );
  if (req.healthAbove !== undefined && state.hp / maxHp <= req.healthAbove)
    return missing(
      format(reasons.health, { n: Math.round(req.healthAbove * 100) }),
    );
  if (req.upgradable && !upgradeOptions(state, definitions).length)
    return missing(reasons.upgradable);
  if (req.implants && state.implants.length < req.implants)
    return missing(
      format(plural(req.implants, reasons.implants), {
        n: req.implants,
        tag: '',
      }),
    );
  const tag = req.tag;
  if (
    tag &&
    req.count &&
    state.implants.filter((id) => definitions.get(id)?.tags.includes(tag))
      .length < req.count
  )
    return missing(
      format(plural(req.count, reasons.implants), {
        n: req.count,
        tag: ' ' + (tags[tag] ?? tag),
      }),
    );
  return { available: true };
}

function applyEffect(
  effect: EventEffect,
  run: RunManager,
  economy: RunEconomy,
  rng: Rng,
): EventResult['effects'][number] | undefined {
  const { definitions } = economy;
  const { hp, implants, nextFight } = run.state;
  switch (effect.kind) {
    case 'health': {
      const max = economy.maxHealth();
      run.setHp(Math.max(1, hp + max * effect.fraction), max);
      return { ...effect, amountApplied: run.state.hp - hp };
    }
    case 'credits':
      if (effect.amount < 0) run.spendCredits(-effect.amount);
      else run.addCredits(effect.amount);
      return effect;
    case 'boon':
      return economy.addBoon(effect.id) ? effect : undefined;
    case 'nextFight':
      run.setNextFight({
        budgetMult: (nextFight?.budgetMult ?? 1) * (effect.budgetMult ?? 1),
        creditsMult: (nextFight?.creditsMult ?? 1) * (effect.creditsMult ?? 1),
        rarityUp: !!(nextFight?.rarityUp || effect.rarityUp),
      });
      return effect;
    case 'implant': {
      const pool = [...definitions.values()].filter(
        (item) => !implants.includes(item.id),
      );
      for (let i = RARITIES.indexOf(effect.rarity); i >= 0; i--) {
        const rarity = RARITIES[i]!;
        const ids = pool
          .filter((item) => item.rarity === rarity)
          .map((item) => item.id)
          .sort();
        if (ids.length) {
          const implantId = rng.pick(ids);
          economy.acquire(implantId, 'event');
          return { ...effect, rarity, implantId };
        }
      }
      const amount = economy.sector.economy?.emptyRewardCredits ?? 0;
      run.addCredits(amount);
      return { kind: 'credits', amount };
    }
    case 'loseImplant': {
      const best = RARITIES.at(-1);
      const ordinary = implants.filter(
        (id) => definitions.get(id)?.rarity !== best,
      );
      const implantId = rng.pick(ordinary.length ? ordinary : implants);
      return economy.loseImplant(implantId)
        ? { ...effect, implantId }
        : undefined;
    }
    case 'upgradeImplant': {
      const options = economy.upgradeOptions();
      if (!options.length) return;
      const from = rng.pick(options);
      return economy.upgrade(from, 'event')
        ? { ...effect, implantId: definitions.get(from)!.upgradesTo! }
        : undefined;
    }
  }
}

export function resolveChoice(
  choice: EventChoice,
  run: RunManager,
  economy: RunEconomy,
): EventResult {
  const state = run.state;
  const status = choiceStatus(
    choice,
    state,
    economy.maxHealth(),
    economy.definitions,
  );
  if (!status.available) throw new Error(status.reason);
  const rng = new Rng(state.seed).fork(
    `event:${state.currentNodeId}:${choice.id}`,
  );
  let roll = rng.float(
    0,
    choice.outcomes.reduce((sum, o) => sum + o.weight, 0),
  );
  const outcome =
    choice.outcomes.find((o) => (roll -= o.weight) < 0) ??
    choice.outcomes.at(-1)!;
  const effects: EventResult['effects'] = [];
  for (const effect of outcome.effects) {
    const actual = applyEffect(effect, run, economy, rng);
    if (actual) effects.push(actual);
  }
  return { text: outcome.text, effects };
}
