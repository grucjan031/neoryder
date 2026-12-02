import text from '../data/ui/speedrun.pl.json';
import { raceTime } from '../world/speedrun';
import { el } from './components/dom';

export class SpeedrunClock {
  readonly root = el('span', 'mission-race');
  private readonly time = el('span', 'mission-race__time');
  private readonly target = el('span', 'mission-race__target');

  constructor(private readonly goldS: number) {
    this.root.dataset.speedrunClock = '';
    this.root.append(
      el('span', 'mission-race__label', text.title),
      this.time,
      this.target,
    );
    this.update(0);
  }

  update(elapsedS: number): void {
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
