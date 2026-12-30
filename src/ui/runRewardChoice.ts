import {
  gearDefinition,
  gearModifiers,
  gearTrigger,
} from '../progression/gear';
import {
  describeGearModifier,
  describeGearTrigger,
  gearSetInfo,
} from '../progression/gearText';
import { z } from 'zod';
import textData from '../data/ui/runRewardChoice.pl.json';
import { format } from '../core/i18n';
import type { RewardCard, RewardCardKind } from '../core/metaTypes';
import { weaponDefinitions } from '../combat/weapons/weaponSchema';
import { moduleDefinitions } from '../progression/moduleSchema';
import { legendaryDefinitions } from '../progression/legendarySchema';
import gearText from '../data/ui/gear.pl.json';
import { createGearIcon } from './gearIcon';
import { createFragmentGlyph } from './klaser/fragmentGlyph';
import { loadKlaserStateFromSave, openKlaser } from './klaser/klaser';
import { WeaponPreview, canCreateWeaponPreview } from '../render/weaponPreview';
import { createActionBar } from './components/actionBar';
import { el } from './components/dom';
import { playUiSound } from '../audio/uiSounds';
import './runRewardChoice.css';
import './klaser/klaser.css';

const text = z
  .object({
    gear: z.object({
      kind: z.string(),
      rarities: z.array(z.string()).length(5),
      slots: z.record(z.string(), z.string()),
      full: z.string(),
    }),
    kicker: z.string(),
    title: z.string(),
    hint: z.string(),
    stages: z.array(z.string()).length(4),
    round: z.string(),
    roundFirst: z.string(),
    roundLast: z.string(),
    rarity: z.object({
      weapon: z.string(),
      module: z.string(),
      xp: z.string(),
      data: z.string(),
      legendFragment: z.string(),
    }),
    legendFragmentName: z.string(),
    legendFragmentDescription: z.string(),
    weaponFallback: z.string(),
    fits: z.string(),
    fitsMore: z.string(),
    slots: z.object({
      muzzle: z.string(),
      cell: z.string(),
      optic: z.string(),
      grip: z.string(),
    }),
    xpName: z.string(),
    xpDescription: z.string(),
    dataName: z.string(),
    dataDescription: z.string(),
    amount: z.string(),
    choose: z.string(),
    claiming: z.string(),
    claimed: z.string(),
    saveError: z.string(),
    keys: z.string(),
    select: z.string(),
    confirm: z.string(),
    debugNone: z.string(),
    debugEmpty: z.string(),
    debugUsage: z.string(),
  })
  .parse(textData);

export const rewardChoiceText = text;

/** Teksty karty: nazwa, opis, dodatkowa linia i duża liczba. Nowy rodzaj karty = nowa gałąź. */
export interface RewardCardView {
  kind: RewardCardKind;
  rarity: string;
  name: string;
  description: string;
  detail?: string;
  /** Duża liczba na karcie (XP, NOX). */
  amount?: string;
  /** Fragment legendy: pozycja w siatce (rysowany kontur puzzla zamiast podglądu). */
  fragment?: { legendId: string; index: number };
  /** Broń do podglądu 3D i dodatki założone na niej. */
  preview?: { weaponId: string; moduleIds: string[] };
}

function weaponNames(ids: readonly string[]): string {
  const names = ids.map((id) => weaponDefinitions.get(id)?.name ?? id);
  const shown = names.slice(0, 2).join(', ');
  return names.length > 2
    ? format(text.fitsMore, { weapons: shown, n: names.length - 2 })
    : shown;
}

export function rewardCardView(card: RewardCard): RewardCardView {
  switch (card.kind) {
    case 'gear': {
      const { item } = card;
      const def = gearDefinition(item.defId);
      const labels = text.gear;
      const [main, ...extras] = gearModifiers(item, '').map(
        describeGearModifier,
      );
      const trigger = gearTrigger(item);
      return {
        kind: card.kind,
        rarity: [
          labels.kind,
          labels.rarities[item.rarity - 1],
          labels.slots[def.slot],
        ].join(' · '),
        name: def.name,
        description: [
          format(gearText.item.set, { name: gearSetInfo(def.set).name }),
          main,
          ...(trigger ? [describeGearTrigger(trigger)] : []),
        ].join(' · '),
        detail:
          [
            ...(card.salvageNox !== undefined
              ? [format(labels.full, { n: card.salvageNox })]
              : []),
            ...extras,
          ].join(' · ') || undefined,
      };
    }
    case 'weapon': {
      const weapon = weaponDefinitions.get(card.weaponId);
      return {
        kind: card.kind,
        rarity: text.rarity.weapon,
        name: weapon?.name ?? card.weaponId,
        description: weapon?.role ?? text.weaponFallback,
        preview: { weaponId: card.weaponId, moduleIds: [] },
      };
    }
    case 'module': {
      const module = moduleDefinitions.get(card.moduleId);
      const fit = card.fits[0];
      return {
        kind: card.kind,
        rarity: text.rarity.module,
        name: module?.name ?? card.moduleId,
        description: module?.description ?? '',
        detail: `${module ? text.slots[module.slot] + ' · ' : ''}${format(text.fits, { weapons: weaponNames(card.fits) })}`,
        preview: fit
          ? { weaponId: fit, moduleIds: [card.moduleId] }
          : undefined,
      };
    }
    case 'xp':
      return {
        kind: card.kind,
        rarity: text.rarity.xp,
        name: text.xpName,
        description: text.xpDescription,
        amount: format(text.amount, { n: card.amount }),
      };
    case 'data':
      return {
        kind: card.kind,
        rarity: text.rarity.data,
        name: text.dataName,
        description: text.dataDescription,
        amount: format(text.amount, { n: card.amount }),
      };
    case 'legendFragment': {
      const legend = legendaryDefinitions.get(card.legendId);
      return {
        kind: card.kind,
        rarity: text.rarity.legendFragment,
        name: format(text.legendFragmentName, {
          name: legend?.name ?? card.legendId,
        }),
        description: format(text.legendFragmentDescription, {
          n: card.index + 1,
        }),
        fragment: { legendId: card.legendId, index: card.index },
      };
    }
    default: {
      const unknown: never = card;
      throw new Error(`Nieznana karta nagrody: ${JSON.stringify(unknown)}`);
    }
  }
}

export interface RewardChoiceOptions {
  exchange?: () => NonNullable<
    import('./klaser/klaser').KlaserOptions['exchange']
  >;
  cards: readonly RewardCard[];
  /** Stopień jakości 1–4 (nagłówek i liczba kresek). */
  stage?: number;
  /** Który to wybór z ilu; przy jednym nic nie pokazuje. */
  round?: number;
  rounds?: number;
  /** Odbiera kartę (zapis meta); odrzucenie pokazuje błąd i pozwala wybrać ponownie. */
  claim(card: RewardCard): Promise<void>;
  parent?: HTMLElement;
}

export interface RewardChoiceHandle {
  readonly root: HTMLElement;
  dispose(): void;
}

/**
 * Nakładka wyboru nagrody po runie: karty obok siebie, mysz, klawisze 1/2/3 + Enter i pad
 * (przez nawigację ekranów). Nie ma przycisku zamknięcia: wybór jest zawsze do odebrania.
 */
export function showRunRewardChoice(
  options: RewardChoiceOptions,
): RewardChoiceHandle {
  const root = el('div', 'reward-choice ui-scope');
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.dataset.testid = 'reward-choice';
  const panel = el('div', 'reward-choice__panel ui-panel');
  const head = el('div', 'reward-choice__head');
  const title = el('h2', 'ui-title reward-choice__title', text.title);
  title.id = 'reward-choice-title';
  root.setAttribute('aria-labelledby', title.id);
  const stage = options.stage;
  const kicker = el('p', 'ui-kicker', text.kicker);
  if (stage) {
    root.dataset.stage = String(stage);
    const pips = el('span', 'reward-choice__pips');
    pips.setAttribute('aria-hidden', 'true');
    for (let i = 1; i <= text.stages.length; i += 1)
      pips.append(
        el('i', i <= stage ? 'reward-choice__pip--on' : 'reward-choice__pip'),
      );
    kicker.append(` · ${text.stages[stage - 1]} `, pips);
  }
  head.append(kicker, title);
  const round = options.round ?? 1;
  const rounds = options.rounds ?? 1;
  if (rounds > 1) {
    const badge = el(
      'p',
      'reward-choice__round',
      `${format(text.round, { n: round, total: rounds })} · ${round < rounds ? text.roundFirst : text.roundLast}`,
    );
    badge.dataset.testid = 'reward-round';
    head.append(badge);
  }
  const hint = el('p', 'reward-choice__hint', text.hint);
  const grid = el('div', 'reward-choice__grid');
  const status = el('p', 'reward-choice__status');
  status.setAttribute('role', 'status');
  panel.append(head, hint, grid, status);
  const bar = createActionBar([
    {
      keys: text.keys,
      padKeys: '{navigate}',
      label: text.select,
      decorative: true,
    },
    { keys: '{confirm}', label: text.confirm, decorative: true },
  ]);
  const barWrap = el('div', 'reward-choice__bar');
  barWrap.append(bar.root);
  panel.append(barWrap);
  root.append(panel);

  const previews: WeaponPreview[] = [];
  const buttons: HTMLButtonElement[] = [];
  let busy = false;
  let disposed = false;
  let selected = 0;

  const lock = (value: boolean): void => {
    busy = value;
    for (const button of buttons) button.disabled = value;
  };

  const claim = async (
    card: RewardCard,
    view: RewardCardView,
  ): Promise<void> => {
    if (busy || disposed) return;
    lock(true);
    status.textContent = text.claiming;
    try {
      await options.claim(card);
    } catch (error) {
      console.warn('Nie można odebrać nagrody po runie.', error);
      if (disposed) return;
      lock(false);
      status.textContent = text.saveError;
      buttons[selected]?.focus();
      return;
    }
    status.textContent = format(text.claimed, { name: view.name });
    handle.dispose();
    // Fragment legendy otwiera Klaser: stan z potwierdzonego zapisu, nowy fragment wlatuje na miejsce.
    if (card.kind === 'legendFragment') {
      const exchange = options.exchange?.();
      openKlaser({
        state: () =>
          exchange
            ? { fragments: exchange.manager.state.legendFragments ?? {} }
            : loadKlaserStateFromSave(),
        exchange,
        focus: { legendId: card.legendId, newIndex: card.index },
      });
    }
  };

  options.cards.forEach((card, index) => {
    const view = rewardCardView(card);
    const button = el('button', `reward-card reward-card--${view.kind}`);
    button.type = 'button';
    button.dataset.testid = 'reward-card';
    button.dataset.cardId = card.id;
    button.dataset.kind = card.kind;
    button.style.setProperty('--reveal-index', String(index));
    button.setAttribute(
      'aria-label',
      [
        `${format(text.choose, { n: index + 1 })}: ${view.name}`,
        ...(card.kind === 'gear'
          ? [view.rarity, view.description, view.detail]
          : []),
      ]
        .filter(Boolean)
        .join(' · '),
    );
    const art = el('div', 'reward-card__art');
    if (view.fragment) art.append(createFragmentGlyph(view.fragment));
    else if (card.kind === 'gear') {
      const { slot, set } = gearDefinition(card.item.defId);
      button.dataset.rarity = String(card.item.rarity);
      art.append(createGearIcon(slot, set, card.item.rarity));
    } else if (view.preview && canCreateWeaponPreview()) {
      try {
        const canvas = el('canvas', 'reward-card__canvas');
        art.append(canvas);
        const preview = new WeaponPreview(canvas);
        previews.push(preview);
        void preview.show(view.preview.weaponId, view.preview.moduleIds);
      } catch {
        art.replaceChildren(
          el('span', 'reward-card__glyph', view.name.slice(0, 3)),
        );
      }
    } else if (view.amount)
      art.append(el('span', 'reward-card__amount', view.amount));
    else art.append(el('span', 'reward-card__glyph', view.name.slice(0, 3)));
    const body = el('div', 'reward-card__body');
    body.append(
      el('span', 'reward-card__rarity', view.rarity),
      el('span', 'reward-card__name', view.name),
      el('span', 'reward-card__desc', view.description),
    );
    if (view.detail)
      body.append(el('span', 'reward-card__detail', view.detail));
    button.append(el('span', 'reward-card__key', String(index + 1)), art, body);
    button.addEventListener('click', () => {
      selected = index;
      playUiSound('confirm');
      void claim(card, view);
    });
    button.addEventListener('focus', () => {
      selected = index;
    });
    buttons.push(button);
    grid.append(button);
  });

  const onKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    // Klaser otwarty po pierwszej karcie leży nad drugim wyborem i sam obsługuje klawisze.
    if (document.querySelector('dialog[open].klaser')) return;
    const index = ['Digit1', 'Digit2', 'Digit3'].indexOf(event.code);
    if (index >= 0 && buttons[index]) {
      event.preventDefault();
      event.stopImmediatePropagation();
      buttons[index]!.focus();
      return;
    }
    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      event.stopImmediatePropagation();
      // Fokus na karcie: Enter robi natywny klik; bez fokusu potwierdza ostatnio wybraną.
      if (!buttons.includes(document.activeElement as HTMLButtonElement)) {
        event.preventDefault();
        buttons[selected]?.click();
      }
    }
  };
  window.addEventListener('keydown', onKey, true);

  const handle: RewardChoiceHandle = {
    root,
    dispose() {
      if (disposed) return;
      disposed = true;
      window.removeEventListener('keydown', onKey, true);
      for (const preview of previews) preview.dispose();
      root.remove();
    },
  };
  (options.parent ?? document.body).append(root);
  document.exitPointerLock?.();
  buttons[0]?.focus();
  return handle;
}
