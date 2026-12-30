import copy from '../data/ui/rewards.pl.json';
import { format } from '../core/i18n';
import type { MetaManager } from '../progression/meta';
import text from '../data/ui/speedrun.pl.json';
import { medals, raceTime, speedrun, type Medal } from '../world/speedrun';
import { el, uniqueId } from './components/dom';
import { uiButton } from './components/button';
import { splitBadge } from './hudSpeedrun';
import { createRunPanel } from './runPanel';
import './runScreens.css';
import './speedrun.css';

type RaceResult = ReturnType<MetaManager['recordSpeedrun']>;
type RaceSummary = Pick<
  RaceResult,
  's' | 'previousS' | 'medal' | 'history' | 'reward' | 'rank'
> & {
  failure?: string;
  splits?: readonly RaceSplit[];
};
export interface RaceSplit {
  label: string;
  s: number;
  /** null: brak wcześniejszego międzyczasu tego celu. */
  deltaS: number | null;
}

export function medalBadge(medal: Medal | null): HTMLElement {
  const tier = medal ?? 'none';
  const badge = el('span', 'race-medal', text.medals[tier]);
  badge.dataset.medal = tier;
  return badge;
}

function leaderboard({ history, rank }: RaceSummary): HTMLElement {
  const scroll = el('div', 'endless-board-scroll ui-scroll');
  const table = el('table', 'endless-board');
  table.createCaption().textContent = text.board;
  const headers = table.createTHead().insertRow();
  for (const label of text.columns) {
    const th = el('th', undefined, label);
    th.scope = 'col';
    headers.append(th);
  }
  const body = table.createTBody();
  history.forEach(({ s, date }, index) => {
    const row = body.insertRow();
    if (rank === index + 1) row.setAttribute('aria-current', 'true');
    for (const value of [String(index + 1), raceTime(s), date.slice(0, 10)])
      row.insertCell().textContent = value;
  });
  if (!history.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = text.columns.length;
    cell.textContent = text.emptyBoard;
  }
  scroll.append(table);
  return scroll;
}

function splitTable(splits: readonly RaceSplit[]): HTMLElement {
  const scroll = el('div', 'endless-board-scroll ui-scroll');
  const table = el('table', 'endless-board race-splits');
  table.createCaption().textContent = text.splits;
  const headers = table.createTHead().insertRow();
  for (const label of text.splitColumns) {
    const th = el('th', undefined, label);
    th.scope = 'col';
    headers.append(th);
  }
  const body = table.createTBody();
  for (const { label, s, deltaS } of splits) {
    const row = body.insertRow();
    row.insertCell().textContent = label;
    row.insertCell().textContent = raceTime(s);
    const delta = row.insertCell();
    if (deltaS === null) delta.textContent = '—';
    else delta.append(splitBadge(deltaS));
  }
  scroll.append(table);
  return scroll;
}

export function showRaceSummary(
  mission: { id: string; title: string },
  result: RaceSummary,
  actions: { retry(): void; back(): void },
) {
  const dialog = el('dialog', 'run-screen race-summary');
  dialog.dataset.speedrunSummary = '';
  const { frame, body } = createRunPanel();
  const head = el('div', 'run-screen__head');
  const title = el('h2', 'ui-kicker', `${text.title}: ${mission.title}`);
  title.id = uniqueId('race-summary');
  dialog.setAttribute('aria-labelledby', title.id);
  head.append(title);
  const score = el('div', 'race-summary__score');
  score.append(
    el('strong', 'race-summary__time', raceTime(result.s)),
    medalBadge(result.medal),
  );
  body.append(head, score);

  if (result.failure) body.append(el('p', undefined, result.failure));
  else {
    const delta =
      result.previousS === null ? null : result.s - result.previousS;
    const sign = delta === null || delta === 0 ? '' : delta < 0 ? '−' : '+';
    const label =
      delta === null
        ? text.firstRecord
        : `${text.recordDelta} · ${sign}${raceTime(Math.abs(delta))}`;
    const line = el('p', 'race-summary__delta', label);
    if (delta !== null && delta < 0)
      line.classList.add('race-summary__delta--better');
    body.append(line);
  }

  const thresholds = speedrun.missions[mission.id];
  if (thresholds) {
    body.append(
      el(
        'p',
        'race-summary__thresholds',
        medals
          .map(
            (medal) =>
              `${text.medals[medal]} ≤ ${raceTime(thresholds[medal], 'seconds')}`,
          )
          .join(' · '),
      ),
    );
  }
  if (result.reward) {
    const { data } = result.reward;
    const reward = el('div', 'run-screen__rewards');
    reward.append(
      el(
        'p',
        undefined,
        format(copy.timeReward, { reward: text.reward, data }),
      ),
    );
    body.append(reward);
  }

  const buttons = el('div', 'run-screen__actions');
  const retry = uiButton({
    label: text.retry,
    variant: 'primary',
    onClick: () => dialog.close('retry'),
  });
  const back = uiButton({
    label: text.back,
    sound: 'back',
    onClick: () => dialog.close(),
  });
  buttons.append(retry, back);
  if (result.splits?.length) body.append(splitTable(result.splits));
  body.append(leaderboard(result), buttons);
  dialog.append(frame);
  dialog.addEventListener(
    'close',
    () => {
      if (dialog.returnValue === 'retry') actions.retry();
      else actions.back();
    },
    { once: true },
  );
  document.body.append(dialog);
  document.exitPointerLock?.();
  dialog.showModal();
  retry.focus();
  return () => dialog.remove();
}
