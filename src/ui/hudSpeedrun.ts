import text from '../data/ui/speedrun.pl.json';
import { tuning } from '../core/tuning';
import { raceTime } from '../world/speedrun';
import { el } from './components/dom';

/** Różnica do najlepszej próby: znak, ikona i słowo, nie sam kolor. */
export function splitDelta(deltaS: number) {
  const tenths = Math.round(deltaS * 10);
  const pace = tenths < 0 ? 'faster' : tenths > 0 ? 'slower' : 'even';
  const sign = { faster: '−', slower: '+', even: '±' }[pace];
  const value = (Math.abs(tenths) / 10).toFixed(1).replace('.', text.decimal);
  return {
    pace,
    label: text.pace[pace],
    value: `${sign}${value} s`,
  } as const;
}

export function splitBadge(deltaS: number): HTMLElement {
  const { pace, label, value } = splitDelta(deltaS);
  const badge = el('span', 'race-split', value);
  badge.dataset.pace = pace;
  badge.title = label;
  badge.setAttribute('aria-label', `${value}, ${label}`);
  return badge;
}

export class SpeedrunClock {
  readonly root = el('span', 'mission-race');
  private readonly time = el('span', 'mission-race__time');
  private readonly target = el('span', 'mission-race__target');
  private readonly delta = el('output', 'mission-race__split');
  private splitUntilS = 0;

  constructor(private readonly goldS: number) {
    this.root.dataset.speedrunClock = '';
    this.delta.hidden = true;
    this.root.append(
      el('span', 'mission-race__label', text.title),
      this.time,
      this.target,
      this.delta,
    );
    this.update(0);
  }

  split(deltaS: number, elapsedS: number): void {
    this.delta.replaceChildren(splitBadge(deltaS));
    this.delta.hidden = false;
    this.splitUntilS = elapsedS + tuning.ghost.splitShowS;
  }

  update(elapsedS: number): void {
    if (!this.delta.hidden && elapsedS >= this.splitUntilS) {
      this.delta.hidden = true;
      this.delta.replaceChildren();
    }
    const time = raceTime(elapsedS);
    const left = this.goldS - elapsedS;
    const target =
      left < 0
        ? text.goldPassed
        : `${text.goldRemaining} ${raceTime(Math.ceil(left), 'seconds')}`;
    if (this.time.textContent !== time) this.time.textContent = time;
    if (this.target.textContent !== target) {
      this.target.textContent = target;
      this.target.classList.toggle('mission-race__target--passed', left < 0);
    }
  }
}
