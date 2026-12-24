import { format, getLanguage } from '../../core/i18n';
import text from '../../data/ui/hideout.pl.json';
import { hideoutUpgrades } from '../../progression/hideout';
import type { HideoutPayout } from '../../progression/hideout';
import { uiButton } from '../components/button';
import { el, uniqueId } from '../components/dom';
import { trapFocus } from '../components/modal';
import { uiLayers } from '../layers';
import './hideoutReport.css';

const number = (n: number) =>
  new Intl.NumberFormat(getLanguage(), { maximumFractionDigits: 0 }).format(n);
function duration(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000);
  const h = Math.floor(minutes / 60);
  return format(h > 0 ? text.report.hours : text.report.minutes, {
    h: number(h),
    m: number(minutes % 60),
  });
}

export function showHideoutReport(options: {
  payout: HideoutPayout;
  level: number;
  line: (count: number) => number;
  parent?: HTMLElement;
  onClose?: () => void;
}): { dispose(): void } {
  const { payout } = options;
  const dialog = el('dialog', 'hideout-report ui-scope');
  dialog.dataset.hideoutReport = '';
  dialog.setAttribute('aria-modal', 'true');
  const title = el('h2', 'ui-title', text.report.title);
  title.id = uniqueId('hideout-report-title');
  dialog.setAttribute('aria-labelledby', title.id);
  const panel = el('div', 'hideout-report__panel ui-panel');
  panel.append(
    el('p', 'ui-kicker', text.report.kicker),
    title,
    el(
      'p',
      'hideout-report__level',
      format(text.panel.level, { level: number(options.level) }),
    ),
    el(
      'p',
      undefined,
      format(text.report.away, { time: duration(payout.awayMs) }),
    ),
    el(
      'p',
      undefined,
      format(text.report.play, { time: duration(payout.playMs) }),
    ),
  );
  if (payout.awayMs >= hideoutUpgrades.income.awayCapH * 3_600_000)
    panel.append(
      el(
        'p',
        'hideout-report__cap',
        format(text.report.capped, {
          h: number(hideoutUpgrades.income.awayCapH),
        }),
      ),
    );
  const list = el('ul', 'hideout-report__list');
  for (const facility of hideoutUpgrades.facilities) {
    const amount = payout.byFacility[facility.id] ?? 0;
    if (amount <= 0) continue;
    const copy = text.facilities[facility.id as keyof typeof text.facilities];
    const row = el('li', 'hideout-report__row');
    row.append(
      el('strong', undefined, copy.name),
      el('strong', 'ui-num', format(text.report.row, { n: number(amount) })),
      el(
        'p',
        undefined,
        copy.report[options.line(copy.report.length)] ?? copy.report[0],
      ),
    );
    list.append(row);
  }
  const total = el('strong', 'hideout-report__total ui-num');
  total.setAttribute('aria-hidden', 'true');
  const accessibleTotal = el(
    'p',
    'hideout-report__accessible-total',
    format(text.report.total, { n: number(payout.total) }),
  );
  let disposed = false;
  let frame = 0;
  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    dialog.remove();
    removeLayer();
  };
  const close = (): void => {
    if (disposed) return;
    dispose();
    options.onClose?.();
  };
  const button = uiButton({
    label: text.report.collect,
    variant: 'primary',
    onClick: close,
  });
  button.dataset.padBack = '';
  const foot = el('div', 'hideout-report__foot');
  foot.append(total, accessibleTotal, button);
  panel.append(list, foot);
  dialog.append(panel);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  });
  trapFocus(dialog);
  if (document.pointerLockElement) document.exitPointerLock?.();
  (options.parent ?? document.body).append(dialog);
  const removeLayer = uiLayers.push(dialog, close);
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  button.focus();
  const reduced =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    document.documentElement.dataset.reduceMotion === 'true';
  total.textContent = format(text.report.total, {
    n: number(reduced ? payout.total : 0),
  });
  if (!reduced) {
    const start = performance.now();
    const tick = (now: number): void => {
      if (disposed) return;
      const progress = Math.min(1, (now - start) / 800);
      total.textContent = format(text.report.total, {
        n: number(Math.floor(payout.total * progress)),
      });
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  return { dispose };
}

export function showHideoutToast(
  total: number,
  parent: HTMLElement = document.body,
): { dispose(): void } {
  const toast = el(
    'div',
    'hideout-toast ui-scope',
    format(text.report.toast, { n: number(total) }),
  );
  toast.setAttribute('role', 'status');
  toast.dataset.hideoutToast = '';
  parent.append(toast);
  const dispose = (): void => {
    window.clearTimeout(timer);
    toast.remove();
  };
  const timer = window.setTimeout(dispose, 4000);
  return { dispose };
}
