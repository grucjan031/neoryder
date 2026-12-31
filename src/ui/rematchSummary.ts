import text from '../data/ui/rematch.pl.json';
import { format } from '../core/i18n';
import { raceTime } from '../world/speedrun';
import type { MetaManager } from '../progression/meta';
import { el, uniqueId } from './components/dom';
import { uiButton } from './components/button';
import { appendDeathReport } from './deathReport';
import { createRunPanel } from './runPanel';
import './runScreens.css';
import './speedrun.css';

export interface RematchSummaryView {
  tier: number;
  s: number;
  bosses: number;
  completed: boolean;
  /** Nazwa warunku walki, jeśli próba go miała. */
  condition?: string;
  status: 'saving' | 'saved' | 'error' | 'practice';
  result?: ReturnType<MetaManager['recordRematch']>;
}

/** Podsumowanie próby w stylu ekranu „Na czas”; ponowne wywołanie zastępuje poprzednie okno. */
export function showRematchSummary(
  view: RematchSummaryView,
  actions: { retry(): void; back(): void; save(): void },
): () => void {
  const dialog = el('dialog', 'run-screen race-summary rematch-summary');
  dialog.dataset.rematchSummary = view.status;
  const { frame, body } = createRunPanel();
  const head = el('div', 'run-screen__head');
  const title = el(
    'h2',
    'ui-kicker',
    [text.title, format(text.tier, { n: view.tier }), view.condition]
      .filter(Boolean)
      .join(' · '),
  );
  title.id = uniqueId('rematch-summary');
  dialog.setAttribute('aria-labelledby', title.id);
  head.append(title);
  const score = el('div', 'race-summary__score');
  score.append(el('strong', 'race-summary__time', raceTime(view.s)));
  body.append(
    head,
    el('h3', 'ui-title', view.completed ? text.summaryWin : text.summaryDeath),
    score,
    el('p', undefined, format(text.defeated, { n: view.bosses })),
  );
  if (!view.completed) appendDeathReport(body);

  const { result } = view;
  if (result?.bestS !== undefined && result.bestS !== null) {
    const better =
      view.completed &&
      (result.previousS === null || view.s < result.previousS);
    const line = el(
      'p',
      'race-summary__delta',
      !better
        ? format(text.record, { time: raceTime(result.bestS) })
        : result.previousS === null
          ? text.firstRecord
          : format(text.newRecord, { time: raceTime(result.previousS) }),
    );
    if (better) line.classList.add('race-summary__delta--better');
    body.append(line);
  }
  if (view.condition && view.completed && result)
    body.append(
      el(
        'p',
        'race-summary__delta',
        format(result.marked ? text.conditionMarked : text.conditionAgain, {
          name: view.condition,
        }),
      ),
    );
  if (result?.reward) {
    const reward = el('div', 'run-screen__rewards');
    reward.append(
      el('p', undefined, format(text.gained, { n: result.reward })),
    );
    body.append(reward);
  }
  const note = {
    saving: text.saving,
    error: text.saveError,
    practice: text.practice,
    saved: '',
  }[view.status];
  if (note) {
    const line = el('p', undefined, note);
    line.setAttribute('role', view.status === 'error' ? 'alert' : 'status');
    body.append(line);
  }

  const buttons = el('div', 'run-screen__actions');
  const failed = view.status === 'error';
  const save = failed
    ? uiButton({
        label: text.saveRetry,
        variant: 'primary',
        onClick: actions.save,
      })
    : null;
  if (save) buttons.append(save);
  const retry = uiButton({
    label: text.retry,
    variant: failed ? undefined : 'primary',
    onClick: actions.retry,
  });
  const back = uiButton({
    label: text.back,
    sound: 'back',
    onClick: actions.back,
  });
  back.dataset.padBack = '';
  if (view.status === 'saving') retry.disabled = back.disabled = true;
  buttons.append(retry, back);
  body.append(buttons);
  dialog.append(frame);
  // Escape nie zamyka okna bez wyboru: za nim nie ma już walki.
  dialog.addEventListener('cancel', (event) => event.preventDefault());
  document.body.append(dialog);
  document.exitPointerLock?.();
  dialog.showModal();
  (save ?? retry).focus();
  return () => dialog.remove();
}
