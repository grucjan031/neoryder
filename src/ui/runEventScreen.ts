import { format, getLanguage } from '../core/i18n';
import type { RunState } from '../core/runTypes';
import text from '../data/ui/runEvent.pl.json';
import run from '../data/ui/run.pl.json';
import { describeGearModifier } from '../progression/gearText';
import { implantDefinitions } from '../progression/implants';
import { choiceStatus, type EventResult } from '../progression/runEvents';
import { runBoons, type RunEvent } from '../world/runEventSchema';
import { el } from './components/dom';
import type { RunScreenActions } from './runScreens';
import './runEventScreen.css';

export interface RunEventView {
  definition: RunEvent;
  maxHp: number;
  result?: EventResult;
}

const images = new Set(
  Object.keys(import.meta.glob('/public/assets/ui/events/*.webp')),
);
const signed = (n: number) =>
  (n < 0 ? '−' : n > 0 ? '+' : '') +
  Math.abs(n).toLocaleString(getLanguage(), { maximumFractionDigits: 2 });

function badge(label: string, gain?: boolean) {
  const item = el('span', 'run-event__badge', label);
  if (gain !== undefined) {
    item.dataset.tone = gain ? 'gain' : 'cost';
    const icon = el('b', undefined, gain ? '✓' : '✕');
    icon.setAttribute('aria-hidden', 'true');
    item.prepend(icon);
  }
  return item;
}

function appendEffects(
  row: HTMLElement,
  effects: EventResult['effects'],
  maxHp: number,
  hp?: number,
) {
  if (!effects.length) row.append(badge(text.none));
  for (const effect of effects) {
    switch (effect.kind) {
      case 'health': {
        const planned = effect.amountApplied ?? effect.fraction * maxHp;
        // Zapowiedź wyboru pokazuje tylko tyle, ile naprawdę przybędzie.
        const delta =
          hp === undefined
            ? planned
            : Math.min(planned, Math.max(0, maxHp - hp));
        row.append(
          delta === 0
            ? badge(text.none)
            : badge(signed(delta) + ' ' + text.health, delta > 0),
        );
        break;
      }
      case 'credits':
        row.append(
          badge(signed(effect.amount) + ' ' + text.credits, effect.amount > 0),
        );
        break;
      case 'boon': {
        const boon = runBoons.find((b) => b.id === effect.id);
        if (!boon) break;
        row.append(badge(boon.name));
        for (const mod of boon.modifiers) {
          const positive = mod.value > (mod.type === 'mult' ? 1 : 0);
          row.append(
            badge(
              describeGearModifier(mod),
              mod.stat === 'damageTaken' ? !positive : positive,
            ),
          );
        }
        break;
      }
      case 'nextFight': {
        const { budgetMult = 1, creditsMult = 1, rarityUp } = effect;
        row.append(badge(text.fight));
        if (budgetMult !== 1)
          row.append(
            badge(
              signed((budgetMult - 1) * 100) + '% ' + text.enemies,
              budgetMult < 1,
            ),
          );
        if (creditsMult !== 1)
          row.append(
            badge(
              signed((creditsMult - 1) * 100) + '% ' + text.credits,
              creditsMult > 1,
            ),
          );
        if (rarityUp) row.append(badge(text.reward, true));
        break;
      }
      default: {
        const implant = effect.implantId
          ? implantDefinitions.get(effect.implantId)
          : undefined;
        const gain = effect.kind !== 'loseImplant';
        const label =
          effect.kind === 'implant'
            ? format(text.implant, {
                rarity: run.rarities[effect.rarity].toLowerCase(),
              })
            : gain
              ? text.upgrade
              : text.lose;
        row.append(badge(label + (implant ? ' · ' + implant.name : ''), gain));
        if (implant)
          row.append(el('span', 'run-event__description', implant.description));
      }
    }
  }
}

export function appendRunEffects(
  parent: HTMLElement,
  state: Pick<RunState, 'boons' | 'nextFight'>,
) {
  const effects: EventResult['effects'] = (state.boons ?? []).map((id) => ({
    kind: 'boon',
    id,
  }));
  if (state.nextFight) effects.push({ kind: 'nextFight', ...state.nextFight });
  if (!effects.length) return;
  const row = el('div', 'run-event__row run-event__active');
  appendEffects(row, effects, 0);
  parent.append(row);
}

export function renderRunEvent(
  panel: HTMLElement,
  head: HTMLElement,
  { definition, maxHp, result }: RunEventView,
  state: RunState,
  button: (
    label: string,
    action: () => void,
    parent: HTMLElement,
  ) => HTMLButtonElement,
  actions: RunScreenActions,
) {
  const layout = el('div', 'run-event');
  const art = el('div', 'run-event__art', run.map.symbols.event);
  art.setAttribute('aria-hidden', 'true');
  const url = '/assets/ui/events/' + definition.id + '.webp';
  if (images.has('/public' + url)) {
    const image = el('img');
    image.alt = '';
    image.src = url;
    art.replaceChildren(image);
  }
  const content = el('div', 'run-event__content');
  content.append(
    head,
    el('p', 'run-event__story', result?.text ?? definition.text),
  );
  layout.append(art, content);
  panel.append(layout);
  if (result) {
    const row = el('div', 'run-event__row run-event__result');
    appendEffects(row, result.effects, maxHp);
    content.append(row);
    button(run.next, () => actions.next(), content).classList.add(
      'ui-button--primary',
    );
    return;
  }
  for (const choice of definition.choices) {
    const { available, reason } = choiceStatus(choice, state, maxHp);
    const option = button(
      '',
      () => {
        if (available) actions.chooseEvent?.(choice.id);
      },
      content,
    );
    option.classList.add('run-event__option');
    option.dataset.choice = choice.id;
    option.disabled = !available;
    option.setAttribute('aria-disabled', String(!available));
    option.append(el('span', 'ui-button__label', choice.label));
    const total = choice.outcomes.reduce((sum, o) => sum + o.weight, 0);
    for (const outcome of choice.outcomes) {
      const row = el('span', 'run-event__row');
      if (choice.outcomes.length > 1)
        row.append(
          el(
            'strong',
            undefined,
            Math.round((100 * outcome.weight) / total) + '%',
          ),
        );
      appendEffects(row, outcome.effects, maxHp, state.hp);
      option.append(row);
    }
    if (reason) option.append(el('span', 'run-event__reason', reason));
  }
}
