import { z } from 'zod';
import type {
  BoardResult,
  EndlessEntry,
  EndlessScore,
} from '../core/endlessSave';
import { allyDefinitions } from '../allies/allySchema';
import { itemName } from './hub/workshopState';
import text from '../data/ui/endless.pl.json';
import inventoryText from '../data/ui/inventory.pl.json';
import settingsText from '../data/ui/settings.pl.json';
import type { ImplantDefinition } from '../progression/implantSchema';
import type { RunRewards } from '../core/metaTypes';
import { fill } from './achievementText';
import { el } from './components/dom';
import { bindUiFeedback } from './components/feedback';
import { createRunPanel } from './runPanel';
import './runScreens.css';
import { appendDeathReport } from './deathReport';

export function endlessRecordLabel(best: EndlessScore | null): string {
  return best
    ? fill(text.record, { wave: best.wave, time: scoreTime(best.elapsedS) })
    : text.noRecord;
}

export const freeplayText = z
  .strictObject({
    title: z.string(),
    description: z.string(),
    locked: z.string(),
    threat: z.string(),
    board: z.string(),
    rank: z.string(),
    outside: z.string(),
  })
  .parse(text.freeplay);

export function scoreTime(seconds: number): string {
  const whole = Math.floor(seconds + 1e-9);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export function rankLabel(rank: number | null): string {
  return rank === null
    ? freeplayText.outside
    : fill(freeplayText.rank, { rank });
}

export function equipmentLabel(build: EndlessEntry['build']) {
  const full = build
    ? [
        itemName('blade', build.blade),
        ...build.weapons.map((id) => itemName('weapon', id)),
      ]
        .filter(Boolean)
        .join(' · ')
    : '';
  return {
    full,
    short: full.length > 28 ? full.slice(0, 27).trimEnd() + '…' : full || '—',
  };
}

function romanTier(tier: number): string {
  if (tier >= 4000) return String(tier);
  let roman = '';
  for (const [value, symbol] of [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ] as const) {
    roman += symbol.repeat(Math.floor(tier / value));
    tier %= value;
  }
  return roman;
}

export function threatLabel(tier: number): string {
  return fill(freeplayText.threat, { tier: romanTier(tier) });
}

function leaderboard({ board, rank }: BoardResult): HTMLElement {
  const scroll = el('div', 'endless-board-scroll ui-scroll');
  const table = el('table', 'endless-board');
  table.createCaption().textContent = freeplayText.board;
  const headers = table.createTHead().insertRow();
  for (const label of text.columns) {
    const th = el('th', undefined, label);
    th.scope = 'col';
    headers.append(th);
  }
  const body = table.createTBody();
  board.forEach((entry, index) => {
    const row = body.insertRow();
    if (rank === index + 1) row.setAttribute('aria-current', 'true');
    const gear = equipmentLabel(entry.build);
    const names = entry.squad.map((id) => allyDefinitions.get(id)?.name ?? id);
    const date = entry.date ? new Date(entry.date) : null;
    for (const value of [
      String(index + 1),
      String(entry.wave),
      entry.threatTier === null ? '—' : romanTier(entry.threatTier),
      scoreTime(entry.elapsedS),
    ])
      row.insertCell().textContent = value;
    const equipment = row.insertCell();
    equipment.textContent = gear.short;
    equipment.title = gear.full;
    const squad = row.insertCell();
    squad.textContent =
      names
        .map((name) =>
          name
            .split(/\s+/)
            .map((part) => part.charAt(0))
            .join(''),
        )
        .join(' · ') || '—';
    squad.title = names.join(', ');
    row.insertCell().textContent = date
      ? [date.getDate(), date.getMonth() + 1]
          .map((n) => String(n).padStart(2, '0'))
          .join('.')
      : '—';
  });
  scroll.append(table);
  return scroll;
}

function primary(button: HTMLButtonElement): HTMLButtonElement {
  button.classList.replace('ui-button--secondary', 'ui-button--primary');
  return button;
}

type SettlementView =
  | { status: 'saving' | 'error' | 'practice' }
  | { status: 'saved'; rewards?: RunRewards; result?: BoardResult };

/** Nakładki trybu nieskończonego: wybór implantu między falami i podsumowanie strefy. */
export class EndlessScreens {
  private readonly root = document.createElement('section');
  private readonly frame: HTMLElement;
  private readonly panel: HTMLElement;

  constructor(private readonly title = text.title) {
    this.root.className = 'run-screen endless-screen';
    const { frame, body } = createRunPanel();
    this.frame = frame;
    this.panel = body;
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', this.title);
    this.root.append(this.frame);
    (document.querySelector('#app') ?? document.body).append(this.root);
  }

  offer(
    offers: readonly ImplantDefinition[],
    choose: (id?: string) => void,
  ): void {
    this.show('reward', text.intermission, this.title);
    const cards = document.createElement('div');
    cards.className = 'run-screen__offers';
    for (const { id, name, description, rarity, tags } of offers) {
      const card = this.button('', () => choose(id), undefined, 'card');
      card.dataset.rarity = rarity;
      card.classList.add('run-screen__card--new');
      const art = el('img', 'run-screen__art');
      art.src = '/assets/implants/' + id + '.webp';
      art.alt = '';
      art.draggable = false;
      card.append(art);
      for (const [content, cssClass] of [
        [inventoryText.rarities[rarity], 'run-screen__rarity'],
        [name, 'run-screen__name'],
        [description, 'run-screen__detail run-screen__detail--desc'],
        [tags.join(' '), 'run-screen__tags'],
      ] as const) {
        if (!content) continue;
        const line = document.createElement('span');
        line.className = cssClass;
        line.textContent = content;
        card.append(line);
      }
      cards.append(card);
    }
    // Esc i „wstecz” na padzie nic tu nie robią: przypadkowe pominięcie jest nieodwracalne.
    this.panel.append(
      cards,
      this.button(text.skip, () => choose(), 'skip'),
    );
    cards.querySelector('button')?.focus();
  }

  summary(
    score: EndlessEntry,
    result: SettlementView,
    actions: {
      retry(): void;
      build?(): void;
      save(): void;
      leave(hub: boolean): void;
    },
  ): void {
    const open = !this.root.hidden;
    const focused = document.activeElement;
    const action =
      focused instanceof HTMLElement && this.root.contains(focused)
        ? focused.dataset.action
        : undefined;
    this.show('summary', this.title, text.summaryKicker);
    const stats = el('div', 'endless-score');
    stats.append(
      el('strong', undefined, String(score.wave)),
      el('span', undefined, text.waves),
      el('b', undefined, scoreTime(score.elapsedS)),
    );
    if (score.threatTier !== null)
      stats.append(el('span', undefined, threatLabel(score.threatTier)));
    this.panel.append(stats);
    appendDeathReport(this.panel);
    if (result.status === 'saved' && result.result) {
      const { rank } = result.result;
      const place = el('div', 'endless-place', rankLabel(rank));
      if (rank === 1)
        place.append(el('span', 'endless-record', text.newRecord));
      this.panel.append(place, leaderboard(result.result));
    }
    const buttons = document.createElement('div');
    buttons.className = 'run-screen__actions';
    if (result.status === 'saving')
      this.line(text.savePending, 'status', 'run-screen__reward-pending');
    if (result.status === 'practice')
      this.line(text.debugResult, undefined, 'run-screen__meta-line');
    const failed = result.status === 'error';
    if (failed) {
      this.line(text.saveError, 'alert', 'run-screen__reward-error');
      buttons.append(
        primary(this.button(text.saveRetry, actions.save, 'save')),
      );
    }
    if (result.status === 'saved' && result.rewards) {
      const box = el('div', 'run-screen__rewards');
      box.append(
        el(
          'p',
          undefined,
          fill(text.reward, {
            xp: result.rewards.xp,
            data: result.rewards.data,
          }),
        ),
      );
      this.panel.append(box);
    }
    const retry = this.button(text.retry, actions.retry, 'retry');
    // Nowa próba porzuca niezapisany wynik, więc po błędzie główny jest ponowny zapis.
    if (!failed) primary(retry);
    buttons.append(
      retry,
      ...(actions.build
        ? [this.button(text.build, actions.build, 'build')]
        : []),
      this.button(settingsText.hub, () => actions.leave(true), 'hub'),
      this.button(settingsText.menu, () => actions.leave(false), 'menu'),
    );
    this.panel.append(buttons);
    if (result.status === 'saving')
      buttons.querySelectorAll('button').forEach((button) => {
        button.disabled = true;
      });
    if (!open || action || focused === document.body) {
      const next = [
        ...buttons.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
      ];
      (
        next.find((button) => button.dataset.action === action) ?? next[0]
      )?.focus();
    }
  }

  hide(): void {
    this.root.hidden = true;
  }

  dispose(): void {
    this.root.remove();
  }

  private show(
    screen: 'reward' | 'summary',
    title: string,
    kicker: string,
  ): void {
    const head = el('div', 'run-screen__head');
    const titles = el('div');
    titles.append(el('p', 'ui-kicker', kicker), el('h1', 'ui-title', title));
    head.append(titles);
    this.root.dataset.screen = screen;
    this.root.hidden = false;
    this.panel.replaceChildren(head);
  }

  private line(content: string, role?: string, className?: string): void {
    const node = document.createElement('p');
    if (role) node.setAttribute('role', role);
    if (className) node.className = className;
    node.textContent = content;
    this.panel.append(node);
  }

  private button(
    content: string,
    action: () => void,
    id?: string,
    kind: 'button' | 'card' = 'button',
  ): HTMLButtonElement {
    const node = document.createElement('button');
    node.type = 'button';
    node.className =
      kind === 'card'
        ? 'run-screen__card ui-interactive'
        : 'ui-button ui-interactive ui-button--secondary';
    if (id) node.dataset.action = id;
    if (id === 'hub') node.dataset.padBack = '';
    node.textContent = content;
    node.addEventListener('click', action);
    bindUiFeedback(node, 'confirm');
    return node;
  }
}
