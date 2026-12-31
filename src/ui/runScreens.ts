import type { SectorDefinition } from '../world/sectorSchema';
import { progression } from '../progression/progressionSchema';
import { getLanguage } from '../core/i18n';
import copy from '../data/ui/gameplay.pl.json';
import { implantDefinitions } from '../progression/implants';
import type { ApplyRunResult } from '../progression/meta';
import type { MapNode, Rarity, RunState, RunSummary } from '../core/runTypes';
import type { RunScreen } from '../world/run';
import { z } from 'zod';
import textData from '../data/ui/run.pl.json';
import metaTextData from '../data/ui/meta.pl.json';
import './runScreens.css';
import { MapScreen } from './mapScreen';
import {
  appendRunEffects,
  renderRunEvent,
  type RunEventView,
} from './runEventScreen';
import { createRunPanel } from './runPanel';
import { createActionBar } from './components/actionBar';
import { bindUiFeedback } from './components/feedback';
import { uiConfirm } from './components/modal';
import { playUiSound } from '../audio/uiSounds';
import { el } from './components/dom';
import { splashPosition, splashUrl, type SplashArt } from './splash';
import { getLiteFx } from '../render/fxMode';
import { createLoadingTip } from './loadingTipView';
import { createAchievementIcon } from './achievementIcons';
import { achievementText, fill, rewardLabel } from './achievementText';
import { achievementDefinitions } from '../progression/achievementsSchema';
import { defeatMessage } from './runHud';
import { appendDeathReport } from './deathReport';
import { challengeText } from './challengeText';
import { showRunRewardChoice } from './runRewardChoice';
import type { RewardChoiceHandle } from './runRewardChoice';
import type { PendingRewardChoice, RewardCard } from '../core/metaTypes';

const text = z
  .object({
    titles: z.object({
      event: z.string(),
      map: z.string(),
      room: z.string(),
      reward: z.string(),
      shop: z.string(),
      rest: z.string(),
      summary: z.string(),
    }),
    types: z.object({
      event: z.string(),
      combat: z.string(),
      elite: z.string(),
      shop: z.string(),
      rest: z.string(),
      boss: z.string(),
    }),
    kickers: z.object({
      event: z.string(),
      map: z.string(),
      room: z.string(),
      reward: z.string(),
      shop: z.string(),
      rest: z.string(),
      summary: z.string(),
    }),
    hints: z.object({ pick: z.string(), confirm: z.string() }),
    buyConfirm: z.object({
      title: z.string(),
      message: z.string(),
      confirm: z.string(),
      cancel: z.string(),
    }),
    cooldown: z.string(),
    dice: z.string(),
    reroll: z.string(),
    noRewards: z.string(),
    placeholder: z.string(),
    next: z.string(),
    menu: z.string(),
    loading: z.string(),
    victory: z.string(),
    death: z.string(),
    keys: z.string(),
    hp: z.string(),
    credits: z.string(),
    price: z.string(),
    layer: z.string(),
    kills: z.string(),
    headshots: z.string(),
    headshotData: z.string(),
    time: z.string(),
    heal: z.string(),
    healAmount: z.string(),
    healFull: z.string(),
    tags: z.record(z.string(), z.string()),
    upgrade: z.string(),
    rooms: z.string(),
    implants: z.string(),
    damage: z.string(),
    seed: z.string(),
    newRun: z.string(),
    rewardSaveError: z.string(),
    rewardApplyError: z.string(),
    retrySave: z.string(),
    rewardPending: z.string(),
    rewardAlreadySaved: z.string(),
    abandonReward: z.string(),
    abandonConfirm: z.string(),
    leaving: z.string(),
    noImplants: z.string(),
    synergies: z.string(),
    nextRarity: z.string(),
    leave: z.string(),
    rarities: z.object({
      common: z.string(),
      rare: z.string(),
      epic: z.string(),
    }),
    paths: z.object({
      melee: z.string(),
      power: z.string(),
      gun: z.string(),
      other: z.string(),
    }),
  })
  .parse(textData);

const metaText = z
  .object({
    summary: z.object({
      rewards: z.string(),
      xp: z.string(),
      data: z.string(),
      levelUp: z.string(),
      threatUnlocked: z.string(),
      backToHub: z.string(),
    }),
  })
  .parse(metaTextData).summary;

/** Wynik `MetaManager.applyRun` pokazywany w podsumowaniu (ADR 0007 pkt 2). */
export type RunMetaView = Pick<
  ApplyRunResult,
  'rewards' | 'levelBefore' | 'levelAfter' | 'threatUnlocked'
> & {
  /** Nowe naszywki Iskry z tego runu (S4b-01); brak = sekcja nie jest pokazywana. */
  achievements?: ApplyRunResult['achievements'];
};

export interface RunScreenView {
  event?: RunEventView;
  screen: RunScreen;
  state: RunState;
  nodes: readonly MapNode[];
  /** Zestaw wrogów węzła do zapowiedzi elity; brak = sektor runu. */
  enemySector?: (node: MapNode) => SectorDefinition;
  summary: RunSummary | null;
  dailyChallenge?: boolean;
  /** Przyczyna z run_ended; brak w starym zapisie daje uczciwy komunikat zastępczy. */
  cause?: string;
  /** Nagrody meta za zakończony run (brak = sekcja nie jest pokazywana). */
  meta?: RunMetaView;
  /** Nagroda nie trafiła do zapisu (`save`) albo nie dała się naliczyć (`apply`). */
  rewardError?: 'save' | 'apply' | null;
  /** Rozliczenie nagrody trwa (nagrody pokazujemy dopiero po potwierdzonym zapisie). */
  rewardPending?: boolean;
  /** Czekający wybór nagrody po runie (podsumowanie pokazuje nakładkę z kartami). */
  rewardChoice?: PendingRewardChoice;
  /** Nagroda była już zapisana wcześniej, a jej kwot nie da się odtworzyć. */
  rewardAlreadySaved?: boolean;
  /** Wyjście z podsumowania czeka na zapis: przyciski nawigacji wyłączone. */
  leaving?: boolean;
  busy: boolean;
  /** Splashart tła ekranu ładowania pokoju (`busy`); brak = ekran jak dotąd. */
  splash?: SplashArt;
  error: string | null;
  canReroll?: boolean;
  offers?: readonly {
    id: string;
    label: string;
    price?: number;
    description?: string;
    rarity?: Rarity;
    tags?: string[];
    nextRarity?: Rarity;
    evolution?: string;
    synergies?: string[];
  }[];
  healPrice?: number;
  /** Ile zdrowia przywróci leczenie na tym ekranie; 0 = zdrowie pełne. */
  healAmount?: number;
  fallbackCredits?: number;
}

export interface RunScreenActions {
  chooseEvent?(choiceId: string): void;
  selectNode(id: string): void;
  next(): void;
  chooseReward?(id?: string): void;
  reroll?(id: string): void;
  buy?(id: string): void;
  rest?(choice: 'heal' | 'upgrade', id?: string): void;
  menu(): void;
  newRun?(): void;
  history?(): void;
  /** Odbiór karty nagrody po runie; odrzucenie (np. błąd zapisu) pozwala wybrać ponownie. */
  exchange?: import('./runRewardChoice').RewardChoiceOptions['exchange'];
  claimRewardCard?(runId: string, cardId: string): Promise<void>;
  /** Powrót do kryjówki (`?scene=hub`); przycisk pokazywany tylko, gdy akcja jest podana. */
  hub?(): void;
  /** Ponowienie zapisu nagrody po błędzie; przycisk tylko, gdy akcja jest podana. */
  retrySave?(): void;
  /** Porzucenie nienaliczalnej nagrody (drugie kliknięcie potwierdza). */
  abandonReward?(): void;
}

export interface RunScreens {
  show(view: RunScreenView, actions: RunScreenActions): void;
  hide(): void;
  dispose(): void;
}

/** Mapa sektora i ekrany przejść runu (pozostałe nakładki: F3-14). */
export class HtmlRunScreens implements RunScreens {
  private readonly root = document.createElement('section');
  private readonly frame: HTMLElement;
  private readonly panel: HTMLElement;
  /** Element, do którego trafiają linie i grupy bieżącego ekranu (podsumowanie ma kolumny). */
  private host: HTMLElement;
  private buttons: HTMLButtonElement[] = [];
  private splashFile: string | null = null;
  private tipKey: string | null = null;
  private tip: ReturnType<typeof createLoadingTip> | undefined;
  private rewardChoice: { key: string; handle: RewardChoiceHandle } | null =
    null;
  private readonly map: MapScreen;
  private readonly onKey = (event: KeyboardEvent): void => {
    if (
      this.root.hidden ||
      this.root.dataset.screen === 'map' ||
      event.repeat ||
      event.ctrlKey ||
      event.altKey ||
      event.metaKey
    )
      return;
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.closest('dialog, .ui-select, .ui-select__list'))
    )
      return;
    // Okno potwierdzenia (zakup) i otwarta lista przechwytują klawisze same.
    if (
      document.querySelector(
        'dialog[open], .ui-select__list:not([hidden]), .reward-choice',
      )
    )
      return;
    const index = ['Digit1', 'Digit2', 'Digit3'].indexOf(event.code);
    const focused = document.activeElement;
    if (
      this.root.dataset.screen === 'reward' &&
      focused instanceof HTMLButtonElement &&
      this.panel.contains(focused) &&
      event.code === 'Enter'
    ) {
      event.preventDefault();
      focused.click();
      return;
    }
    const button =
      index >= 0
        ? this.buttons[index]
        : event.code === 'Enter'
          ? (this.buttons.find((entry) => entry === focused) ?? this.buttons[0])
          : undefined;
    if (!button) return;
    event.preventDefault();
    button.click();
  };

  constructor(parent = document.querySelector('#app') ?? document.body) {
    this.root.className = 'run-screen';
    this.root.setAttribute('aria-label', copy.expedition);
    const { frame, body } = createRunPanel();
    this.frame = frame;
    this.panel = body;
    this.host = body;
    this.root.append(this.frame);
    this.map = new MapScreen(this.panel);
    parent.append(this.root);
    window.addEventListener('keydown', this.onKey);
  }

  /** Nakładka wyboru nagrody: jedna na run, znika razem z danymi widoku (odebranie, zmiana ekranu). */
  private syncRewardChoice(
    view: RunScreenView,
    actions: RunScreenActions,
  ): void {
    const choice =
      view.screen === 'summary' && actions.claimRewardCard
        ? view.rewardChoice
        : undefined;
    const key = choice && `${choice.runId}#${choice.round ?? 1}`;
    if (this.rewardChoice && this.rewardChoice.key !== key) {
      this.rewardChoice.handle.dispose();
      this.rewardChoice = null;
    }
    if (!choice || !key || this.rewardChoice) return;
    const claim = actions.claimRewardCard!;
    const handle = showRunRewardChoice({
      exchange: actions.exchange,
      ...choice,
      claim: async (card: RewardCard) => {
        await claim(choice.runId, card.id);
        // Odświeżenie w trakcie zapisu mogło już pokazać drugi wybór tego runu.
        if (this.rewardChoice?.key === key) this.rewardChoice = null;
      },
    });
    this.rewardChoice = { key, handle };
  }

  show(view: RunScreenView, actions: RunScreenActions): void {
    this.syncRewardChoice(view, actions);
    // Animacja wejścia tylko przy zmianie ekranu — odświeżenia (np. Kredyty) nie migają.
    const entering =
      this.root.hidden !== false || this.root.dataset.screen !== view.screen;
    this.root.classList.toggle('run-screen--enter', entering);
    this.root.hidden = false;
    this.root.dataset.screen = view.screen;
    this.buttons = [];
    this.map.hide();
    if (!(
      view.busy &&
      !view.error &&
      !getLiteFx() &&
      view.splash?.file === this.splashFile
    ))
      this.clearSplash();
    this.panel.replaceChildren();
    this.host = this.panel;
    const head = el('div', 'run-screen__head');
    const titles = el('div');
    const heading = el('h1', 'ui-title');
    const title = view.event?.definition.title ?? text.titles[view.screen];
    heading.textContent = view.dailyChallenge
      ? `${challengeText.title} · ${title}`
      : title;
    titles.append(
      el(
        'p',
        'ui-kicker',
        fill(text.kickers[view.screen], {
          n: view.event
            ? (view.state.map.layers
                .flat()
                .find((node) => node.id === view.state.currentNodeId)?.layer ??
              view.state.visited.length)
            : '',
        }),
      ),
      heading,
    );
    head.append(titles);
    this.panel.append(head);
    this.vitals(head, view.state.hp, view.state.credits);
    if (document.pointerLockElement) document.exitPointerLock?.();
    if (view.error) {
      this.line(view.error);
      this.button(text.menu, actions.menu);
    } else if (view.busy) {
      if (view.splash && !getLiteFx())
        this.showSplash(
          view.splash,
          `run:${view.state.seed}:${view.state.currentNodeId ?? ''}`,
        );
      this.line(text.loading).classList.add('run-screen__loading');
    } else if (view.screen === 'map') {
      appendRunEffects(this.panel, view.state);
      this.panel.append(this.map.root);
      this.map.show(view.state, actions.selectNode, view.enemySector);
    } else if (view.screen === 'event' && view.event) {
      renderRunEvent(
        this.panel,
        head,
        view.event,
        view.state,
        this.button.bind(this),
        actions,
      );
      this.buttons
        .find((button) => !button.disabled)
        ?.focus({ preventScroll: true });
    } else if (view.screen === 'summary') {
      const summary = view.summary;
      const layout = this.group('run-summary');
      const main = el('div', 'run-summary__main');
      const side = el('div', 'run-summary__side');
      layout.append(main, side);
      this.host = main;
      if (summary) {
        const seconds = Math.floor(summary.elapsedS);
        const outcome = this.line(text[summary.outcome]);
        outcome.className = 'run-screen__outcome';
        outcome.dataset.outcome = summary.outcome;
        this.frame.dataset.outcome = summary.outcome;
        if (summary.outcome === 'death') {
          const message = defeatMessage(view.cause);
          this.line(message.cause).className = 'run-screen__cause';
          this.line(message.tip).className = 'run-screen__tip';
          appendDeathReport(this.host, view.cause);
        }
        const stats = document.createElement('div');
        stats.className = 'run-screen__stats';
        const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
        for (const [label, value] of [
          [text.time, time],
          [text.kills, String(summary.kills)],
          [
            text.headshots,
            summary.headshotKills
              ? fill(text.headshotData, {
                  n: summary.headshotKills,
                  data:
                    summary.headshotKills *
                    progression.rewards.dataPerHeadshotKill,
                })
              : '0',
          ],
          [text.rooms, String(summary.roomsCleared)],
          [text.layer, String(summary.layerReached)],
        ] as const)
          stats.append(this.stat(label, value));
        main.append(stats);
        this.line(`${text.seed}: ${summary.seed}`).className =
          'run-screen__meta-line';
        this.line(
          `${text.implants}: ${summary.implants.map((id) => implantDefinitions.get(id)?.name ?? id).join(', ') || text.noImplants}`,
        ).className = 'run-screen__meta-line';
        this.line(text.damage).className = 'run-screen__section';
        const max = Math.max(0, ...Object.values(summary.damage));
        const damage = this.group('run-screen__damage-grid');
        for (const path of ['melee', 'power', 'gun', 'other'] as const) {
          const row = document.createElement('div');
          row.className = 'run-screen__damage';
          row.dataset.path = path;
          const label = document.createElement('span');
          label.textContent = `${text.paths[path]}: ${Math.round(summary.damage[path])}`;
          const track = document.createElement('div');
          track.className = 'run-screen__track';
          const bar = document.createElement('div');
          bar.className = 'run-screen__bar';
          bar.style.width = `${max > 0 ? (summary.damage[path] / max) * 100 : 0}%`;
          track.append(bar);
          row.append(label, track);
          damage.append(row);
        }
      }
      this.host = side;
      if (view.meta) this.metaRewards(view.meta, summary?.threatLevel ?? 0);
      if (view.rewardError) {
        const box = this.group('run-screen__reward-error');
        box.setAttribute('role', 'alert');
        const message = document.createElement('p');
        message.textContent = view.dailyChallenge
          ? challengeText.saveError
          : view.rewardError === 'save'
            ? text.rewardSaveError
            : text.rewardApplyError;
        box.append(message);
        const retry = actions.retrySave;
        if (retry)
          this.button(
            view.dailyChallenge ? challengeText.retry : text.retrySave,
            retry,
            box,
          );
        const abandon = actions.abandonReward;
        if (abandon) {
          // Dwa kroki: pierwsze kliknięcie pyta, drugie porzuca nagrodę.
          const button = this.button(
            text.abandonReward,
            () => {
              if (button.dataset.confirm === '1') abandon();
              else {
                button.dataset.confirm = '1';
                button.textContent = text.abandonConfirm;
              }
            },
            box,
          );
        }
      } else if (view.rewardPending) {
        const pending = this.line(
          view.dailyChallenge ? challengeText.saving : text.rewardPending,
        );
        pending.className = 'run-screen__reward-pending';
        pending.setAttribute('role', 'status');
      } else if (view.rewardAlreadySaved && !view.meta) {
        this.line(text.rewardAlreadySaved).className =
          'run-screen__reward-pending';
      }
      this.host = layout;
      const row = this.group('run-screen__actions');
      const hub = actions.hub;
      const nav: HTMLButtonElement[] = [];
      if (actions.history) {
        const history = this.button(
          challengeText.history,
          actions.history,
          row,
        );
        this.primary(history);
        nav.push(history);
      } else if (hub) {
        const back = this.button(metaText.backToHub, hub, row);
        this.primary(back);
        nav.push(back);
      }
      if (!view.dailyChallenge) {
        const again = this.button(text.newRun, () => actions.newRun?.(), row);
        if (!hub) this.primary(again);
        nav.push(again);
      }
      nav.push(this.button(text.menu, actions.menu, row));
      if (view.leaving) {
        for (const button of nav) button.disabled = true;
        const leaving = this.line(text.leaving);
        leaving.className = 'run-screen__reward-pending';
        leaving.setAttribute('role', 'status');
      }
    } else if (view.screen === 'reward') {
      const choose = (id?: string) => {
        if (id !== undefined) actions.chooseReward?.(id);
        else actions.chooseReward?.();
      };
      const cards = this.group('run-screen__offers');
      if (view.offers?.length && actions.reroll) {
        const counter = el(
          'span',
          'run-screen__dice',
          fill(text.dice, { n: view.state.implantDice ?? 0 }),
        );
        counter.setAttribute('role', 'status');
        head.append(counter);
      }
      for (const [index, offer] of (view.offers ?? []).entries()) {
        const slot = el('div', 'run-screen__slot');
        cards.append(slot);
        const card = this.offer(offer, () => choose(offer.id), slot);
        if (actions.reroll) {
          const swap = el(
            'button',
            'ui-button ui-interactive run-screen__swap',
            text.reroll,
          );
          swap.type = 'button';
          swap.setAttribute('aria-label', text.reroll + ' · ' + offer.label);
          swap.disabled = !view.canReroll;
          bindUiFeedback(swap, 'confirm');
          swap.addEventListener('click', () => {
            actions.reroll?.(offer.id);
            const replacement = this.buttons[index];
            replacement?.classList.add('run-screen__card--new');
            replacement?.focus();
          });
          slot.append(swap);
        }
        if (entering) card.classList.add('run-screen__card--new');
      }
      if (!view.offers?.length) {
        cards.remove();
        this.line(text.noRewards);
        this.primary(
          this.button(
            `${text.next} — ${text.credits}: +${view.fallbackCredits ?? 0}`,
            () => (actions.chooseReward ? choose() : actions.next()),
          ),
        );
      }
      if (view.offers?.length) this.barHint();
    } else if (view.screen === 'shop') {
      const cards = this.group('run-screen__offers');
      for (const offer of view.offers ?? []) {
        const price = offer.price ?? 0;
        const button = this.offer(
          offer,
          () =>
            void this.confirmBuy(offer.label, price, view, () =>
              actions.buy?.(offer.id),
            ),
          cards,
        );
        button.disabled = view.state.credits < price;
      }
      const row = this.group('run-screen__actions');
      const heal = this.button(
        `${this.healLabel(view)} — ${fill(text.price, { n: view.healPrice ?? 0 })}`,
        () =>
          void this.confirmBuy(text.heal, view.healPrice ?? 0, view, () =>
            actions.buy?.('heal'),
          ),
        row,
      );
      heal.classList.add('run-screen__heal');
      heal.disabled =
        view.state.credits < (view.healPrice ?? 0) || view.healAmount === 0;
      this.button(text.leave, () => actions.next(), row);
      this.barHint();
    } else if (view.screen === 'rest') {
      const heal = this.button(this.healLabel(view), () =>
        actions.rest?.('heal'),
      );
      heal.classList.add('run-screen__heal');
      // Przy pełnym zdrowiu lepszym wyborem jest ulepszenie, więc leczenie nie jest wyróżnione.
      if (view.healAmount !== 0 || !view.offers?.length) this.primary(heal);
      const cards = this.group('run-screen__offers');
      for (const offer of view.offers ?? [])
        this.offer(
          offer,
          () => actions.rest?.('upgrade', offer.id),
          cards,
          true,
        );
      if (!view.offers?.length) cards.remove();
      this.barHint();
    } else {
      this.line(text.placeholder);
      this.button(text.next, () => actions.next());
    }
  }

  private healLabel({ healAmount }: RunScreenView): string {
    if (healAmount === undefined) return text.heal;
    return healAmount > 0
      ? fill(text.healAmount, { n: healAmount })
      : text.healFull;
  }

  private clearSplash(): void {
    this.tip?.dispose();
    this.tip = undefined;
    this.tipKey = null;
    this.splashFile = null;
    this.root.classList.remove('run-screen--splash');
    this.root.querySelector('.run-screen__splash')?.remove();
  }

  /** Dekoracyjne tło ekranu ładowania; błąd ładowania obrazu przywraca ekran bez tła. */
  private showSplash(splash: SplashArt, key: string): void {
    if (this.splashFile === splash.file && this.tipKey === key) return;
    this.clearSplash();
    this.splashFile = splash.file;
    this.tipKey = key;
    const backdrop = document.createElement('div');
    backdrop.className = 'run-screen__splash';
    backdrop.setAttribute('aria-hidden', 'true');
    const image = document.createElement('img');
    image.className = 'run-screen__splash-img';
    image.alt = '';
    image.decoding = 'async';
    image.addEventListener('load', () => image.classList.add('is-loaded'));
    image.addEventListener('error', () => {
      // Błąd starego obrazu nie może zdjąć nowego tła.
      if (image.isConnected && this.splashFile === splash.file)
        this.clearSplash();
    });
    image.style.objectPosition = splashPosition(splash);
    image.src = splashUrl(splash);
    const caption = document.createElement('span');
    caption.className = 'run-screen__splash-title';
    caption.textContent = splash.title;
    const copy = document.createElement('div');
    copy.className = 'loading-copy';
    this.tip = createLoadingTip(key);
    copy.append(caption, this.tip.root);
    backdrop.append(image, copy);
    this.root.prepend(backdrop);
    this.root.classList.add('run-screen--splash');
  }

  /** Zdrowie i Kredyty jako odczyt wizjera; tekst zostaje „Zdrowie: N · Kredyty: N”. */
  private vitals(parent: HTMLElement, hp: number, credits: number): void {
    const line = document.createElement('p');
    line.className = 'run-screen__vitals';
    const part = (kind: string, label: string, value: number): HTMLElement => {
      const node = document.createElement('span');
      node.className = 'run-screen__vital';
      node.dataset.kind = kind;
      const name = document.createElement('small');
      name.textContent = label;
      const colon = document.createElement('span');
      colon.className = 'run-screen__sr';
      colon.textContent = ': ';
      name.append(colon);
      const strong = document.createElement('b');
      strong.textContent = String(Math.ceil(value));
      node.append(name, strong);
      return node;
    };
    const separator = document.createElement('span');
    separator.className = 'run-screen__sep';
    separator.setAttribute('aria-hidden', 'true');
    separator.textContent = ' · ';
    line.append(
      part('hp', text.hp, hp),
      separator,
      part('credits', text.credits, credits),
    );
    parent.append(line);
  }

  private stat(label: string, value: string): HTMLElement {
    const tile = document.createElement('span');
    tile.className = 'run-screen__stat';
    const name = document.createElement('small');
    name.textContent = label;
    const colon = document.createElement('span');
    colon.className = 'run-screen__sr';
    colon.textContent = ': ';
    name.append(colon);
    const strong = document.createElement('b');
    strong.textContent = value;
    tile.append(name, strong, ' ');
    return tile;
  }

  private group(className: string): HTMLElement {
    const node = document.createElement('div');
    node.className = className;
    this.host.append(node);
    return node;
  }

  private primary(button: HTMLButtonElement): HTMLButtonElement {
    button.classList.add('run-screen__primary', 'ui-button--primary');
    button.classList.remove('ui-button--secondary');
    return button;
  }

  /** Podpowiedź klawiszy pod kartami (tylko do odczytu; przyciski robią to samo). */
  private barHint(): void {
    const bar = createActionBar([
      {
        keys: '{choice1} {choice2} {choice3}',
        padKeys: '{navigate}',
        label: text.hints.pick,
        decorative: true,
      },
      { keys: '{confirm}', label: text.hints.confirm, decorative: true },
    ]);
    const wrap = el('div', 'run-screen__bar-hint');
    wrap.append(bar.root);
    this.panel.append(wrap);
  }

  /** Zakup w runie zawsze przez okno potwierdzenia z ceną i stanem po zakupie. */
  private async confirmBuy(
    name: string,
    price: number,
    view: RunScreenView,
    buy: () => void,
  ): Promise<void> {
    const ok = await uiConfirm({
      title: text.buyConfirm.title,
      message: fill(text.buyConfirm.message, {
        name,
        price,
        left: Math.max(0, view.state.credits - price),
      }),
      confirmLabel: text.buyConfirm.confirm,
      cancelLabel: text.buyConfirm.cancel,
    });
    if (!ok) return;
    playUiSound('purchase');
    buy();
  }

  private metaRewards(meta: RunMetaView, runThreat: number): void {
    const box = document.createElement('div');
    box.className = 'run-screen__rewards';
    box.dataset.testid = 'run-meta-rewards';
    const title = document.createElement('h2');
    title.textContent = metaText.rewards;
    box.append(title);
    const rows: [string, string, number][] = [
      ['xp', metaText.xp, meta.rewards.xp],
      ['data', metaText.data, meta.rewards.data],
    ];
    for (const [key, label, value] of rows) {
      const row = document.createElement('p');
      row.dataset.reward = key;
      row.textContent = `${label}: +${value}`;
      box.append(row);
    }
    if (meta.levelAfter > meta.levelBefore) {
      const row = document.createElement('p');
      row.className = 'run-screen__levelup';
      row.textContent = metaText.levelUp
        .replace('{from}', String(meta.levelBefore))
        .replace('{to}', String(meta.levelAfter));
      box.append(row);
    }
    if (meta.threatUnlocked) {
      const row = document.createElement('p');
      row.className = 'run-screen__levelup';
      row.textContent = metaText.threatUnlocked.replace(
        '{level}',
        String(runThreat + 1),
      );
      box.append(row);
    }
    this.host.append(box);
    if (meta.achievements?.length) this.achievementList(meta.achievements);
  }

  private achievementList(
    unlocks: NonNullable<RunMetaView['achievements']>,
  ): void {
    const box = document.createElement('div');
    box.className = 'run-screen__rewards run-screen__patches';
    box.dataset.testid = 'run-achievements';
    const title = document.createElement('h2');
    title.textContent = achievementText.summary.heading;
    box.append(title);
    for (const unlock of unlocks) {
      const def = achievementDefinitions.get(unlock.id);
      const row = document.createElement('p');
      row.className = 'run-screen__patch';
      row.dataset.achievement = unlock.id;
      const icon = document.createElement('span');
      icon.className = 'run-screen__patch-icon';
      icon.append(createAchievementIcon(def?.icon ?? 'spark'));
      const label = document.createElement('span');
      const reward = rewardLabel({
        ...(unlock.reward.data ? { data: unlock.reward.data } : {}),
      });
      label.textContent = fill(
        reward
          ? achievementText.summary.line
          : achievementText.summary.lineNoReward,
        { title: def?.title ?? unlock.id, reward },
      );
      row.append(icon, label);
      box.append(row);
    }
    this.host.append(box);
  }

  private offer(
    offer: NonNullable<RunScreenView['offers']>[number],
    action: () => void,
    parent: HTMLElement,
    upgrade = false,
  ): HTMLButtonElement {
    const button = this.button('', action, parent);
    button.classList.remove('ui-button', 'ui-button--secondary');
    button.classList.add('run-screen__card');
    const implant = implantDefinitions.get(offer.id);
    if (!upgrade && implant) {
      const art = el('img', 'run-screen__art');
      art.src = '/assets/implants/' + offer.id + '.webp';
      art.alt = '';
      art.draggable = false;
      button.append(art);
    }
    if (offer.rarity) {
      button.dataset.rarity = offer.rarity;
      const rarity = document.createElement('span');
      rarity.className = 'run-screen__rarity';
      rarity.textContent = text.rarities[offer.rarity];
      button.append(rarity);
    }
    const name = document.createElement('strong');
    name.className = 'run-screen__name';
    if (upgrade) {
      const prefix = document.createElement('span');
      prefix.className = 'run-screen__upgrade';
      prefix.textContent = `${text.upgrade}: `;
      name.append(prefix);
    }
    name.append(offer.label);
    button.append(name);
    if (offer.description) this.detail(button, offer.description, 'desc');
    if (offer.nextRarity && upgrade) {
      const next = this.detail(
        button,
        offer.evolution
          ? `→ ${text.rarities[offer.nextRarity]} · ${offer.evolution}`
          : `${text.nextRarity}: ${text.rarities[offer.nextRarity]}`,
        'next',
      );
      next.dataset.rarity = offer.nextRarity;
    }
    const result =
      upgrade && implant?.upgradesTo
        ? implantDefinitions.get(implant.upgradesTo)
        : implant;
    const cooldown = result?.triggers?.[0]?.cooldownS;
    if (cooldown)
      this.detail(
        button,
        fill(text.cooldown, { n: cooldown.toLocaleString(getLanguage()) }),
        'cooldown',
      );
    const tagList = offer.tags ?? [];
    if (tagList.length > 0) {
      const tags = document.createElement('span');
      tags.className = 'run-screen__tags';
      tagList.forEach((tag, index) => {
        const chip = document.createElement('span');
        chip.className = 'run-screen__tag';
        const path = tag.replace(/^#/, '');
        chip.dataset.tag = path;
        if (path === 'melee' || path === 'power' || path === 'gun') {
          chip.dataset.path = path;
          const label = document.createElement('b');
          label.textContent = text.paths[path];
          chip.append(label);
        } else chip.append(text.tags[path] ?? path);
        tags.append(chip);
        if (index < tagList.length - 1) tags.append(' ');
      });
      button.append(tags);
    }
    if (offer.synergies?.length)
      this.detail(
        button,
        `${text.synergies}: ${offer.synergies.join(', ')}`,
        'synergy',
      );
    if (offer.price !== undefined)
      this.detail(
        button,
        fill(text.price, { n: offer.price }),
        'price',
      ).dataset.disabledHint = copy.insufficient;
    return button;
  }

  private detail(
    button: HTMLElement,
    value: string,
    kind: string,
  ): HTMLElement {
    const line = document.createElement('span');
    line.className = `run-screen__detail run-screen__detail--${kind}`;
    line.textContent = value;
    button.append(line);
    return line;
  }

  private line(value: string): HTMLParagraphElement {
    const line = document.createElement('p');
    line.textContent = value;
    this.host.append(line);
    return line;
  }

  private button(
    label: string,
    action: () => void,
    parent: HTMLElement = this.host,
  ): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ui-button ui-interactive ui-button--secondary';
    button.textContent = label;
    button.addEventListener('click', action);
    bindUiFeedback(button, 'confirm');
    // Podpowiedź klawisza 1/2/3 rysuje CSS (attr bez wpływu na nazwę dostępną).
    if (this.buttons.length < 3)
      button.dataset.key = String(this.buttons.length + 1);
    button.style.setProperty('--i', String(this.buttons.length));
    this.buttons.push(button);
    parent.append(button);
    return button;
  }

  hide(): void {
    this.rewardChoice?.handle.dispose();
    this.rewardChoice = null;
    this.map.hide();
    this.clearSplash();
    this.root.hidden = true;
    this.buttons = [];
  }

  dispose(): void {
    this.rewardChoice?.handle.dispose();
    this.rewardChoice = null;
    this.clearSplash();
    window.removeEventListener('keydown', this.onKey);
    this.map.dispose();
    this.root.remove();
    this.buttons = [];
  }
}
