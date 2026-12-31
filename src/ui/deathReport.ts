import {
  latestDeathReport,
  type DamageDirection,
  type DeathReport,
} from '../combat/damage/damageLog';
import text from '../data/ui/deathReport.pl.json';
import { el } from './components/dom';
import './deathReport.css';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DIRECTIONS = ['front', 'left', 'right', 'back'] as const;
/** Układ wykresu w jednostkach SVG. */
const CHART_WIDTH = 100;
const CHART_HEIGHT = 40;

/** Bez choćby jednego znanego kierunku rozetka pokazywałaby same zera. */
const hasDirections = ({ directions }: DeathReport): boolean =>
  DIRECTIONS.some((key) => directions[key] > 0);

const amountText = (amount: number): string =>
  String(Math.max(1, Math.round(amount)));

function lastHitText({ lastHit }: DeathReport): string {
  const details = [text.attacks[lastHit.attack]];
  if (lastHit.direction)
    details.push(text.directions[lastHit.direction].toLowerCase());
  return `${text.ui.lastHit}: ${lastHit.label}, ${amountText(lastHit.amount)} (${details.join(', ')})`;
}

/** Pełna treść raportu dla czytnika ekranu; grafiki są przed nim ukryte. */
export function describeDeathReport(report: DeathReport): string {
  const sources = report.sources
    .map(({ label, percent }) => `${label} ${percent}%`)
    .join(', ');
  const directions = DIRECTIONS.map(
    (key) => `${text.directions[key]} ${report.directions[key]}%`,
  ).join(', ');
  return [
    text.ui.title.replace('{n}', String(report.windowS)),
    text.ui.total.replace('{n}', amountText(report.total)),
    `${text.ui.sources}: ${sources}`,
    ...(hasDirections(report) ? [`${text.ui.directions}: ${directions}`] : []),
    text.ui.burst.replace('{n}', amountText(report.burst)),
    lastHitText(report),
    `${text.ui.advice}: ${report.advice.text}`,
  ]
    .map((line) => line.replace(/\.$/, ''))
    .join('. ');
}

function sourceList(report: DeathReport): HTMLElement {
  const list = el('ul', 'death-report__sources');
  for (const { key, label, percent } of report.sources) {
    const row = el('li', 'death-report__source');
    row.dataset.source = key;
    const bar = el('span', 'death-report__bar');
    bar.style.width = `${percent}%`;
    const track = el('span', 'death-report__track');
    track.append(bar);
    row.append(
      el('span', 'death-report__name', label),
      el('span', 'death-report__percent', `${percent}%`),
      track,
    );
    list.append(row);
  }
  return list;
}

function compass(directions: Record<DamageDirection, number>): HTMLElement {
  const rose = el('div', 'death-report__compass');
  for (const key of DIRECTIONS) {
    const cell = el('div', 'death-report__direction');
    cell.dataset.direction = key;
    cell.style.setProperty('--share', String(directions[key] / 100));
    cell.append(
      el('small', undefined, text.directions[key]),
      el('b', undefined, `${directions[key]}%`),
    );
    rose.append(cell);
  }
  rose.append(el('span', 'death-report__you', text.ui.you));
  return rose;
}

function healthChart(report: DeathReport): HTMLElement {
  const x = (agoS: number): string =>
    (Math.max(0, 1 + agoS / report.windowS) * (CHART_WIDTH - 1)).toFixed(2);
  const y = (ratio: number): string =>
    (1 + (1 - ratio) * (CHART_HEIGHT - 2)).toFixed(2);
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  const line = document.createElementNS(SVG_NS, 'polyline');
  line.setAttribute('class', 'death-report__line');
  line.setAttribute(
    'points',
    report.health.map(({ agoS, ratio }) => `${x(agoS)},${y(ratio)}`).join(' '),
  );
  const marker = document.createElementNS(SVG_NS, 'line');
  marker.setAttribute('class', 'death-report__final');
  marker.setAttribute('x1', x(0));
  marker.setAttribute('x2', x(0));
  marker.setAttribute('y1', '0');
  marker.setAttribute('y2', String(CHART_HEIGHT));
  svg.append(line, marker);
  const chart = el('div', 'death-report__chart');
  chart.append(
    el('span', 'death-report__caption', text.ui.health),
    svg,
    el('span', 'death-report__final-label', lastHitText(report)),
  );
  return chart;
}

export function createDeathReport(report: DeathReport): HTMLElement {
  const title = text.ui.title.replace('{n}', String(report.windowS));
  const node = el('section', 'death-report');
  node.setAttribute('aria-label', title);
  node.dataset.rule = report.advice.rule;

  const visual = el('div', 'death-report__visual');
  visual.setAttribute('aria-hidden', 'true');
  const head = el('div', 'death-report__head');
  head.append(
    el('span', 'death-report__title', title),
    el(
      'span',
      'death-report__total',
      `${text.ui.total.replace('{n}', amountText(report.total))} · ${text.ui.burst.replace('{n}', amountText(report.burst))}`,
    ),
  );
  const columns = el('div', 'death-report__columns');
  columns.append(sourceList(report));
  if (hasDirections(report)) columns.append(compass(report.directions));
  visual.append(head, columns, healthChart(report));

  const advice = el('p', 'death-report__advice');
  advice.setAttribute('aria-hidden', 'true');
  advice.append(el('b', undefined, `${text.ui.advice}: `), report.advice.text);
  node.append(
    el('p', 'death-report__sr', describeDeathReport(report)),
    visual,
    advice,
  );
  return node;
}

/** Dokłada raport z ostatniej śmierci; przy pustym dzienniku nic nie zmienia. */
export function appendDeathReport(host: HTMLElement, cause?: string): void {
  const report = latestDeathReport(cause);
  if (report) host.append(createDeathReport(report));
}
