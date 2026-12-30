import text from '../data/ui/rematch.pl.json';
import { format } from '../core/i18n';
import { raceTime } from '../world/speedrun';
import { el } from './components/dom';
import './rematch.css';

export interface RematchIntro {
  boss: string;
  twist?: { name: string; description: string };
}

/** Licznik rewanży i czas; na wejściu nazwa bossa ze zwrotem. Czas trwania pilnuje scena. */
export class RematchHud {
  private readonly root = el('div', 'rematch-hud');
  private readonly counter = el('span', 'rematch-hud__counter');
  private readonly clock = el('strong', 'rematch-hud__clock');
  private readonly intro = el('div', 'rematch-hud__intro');

  constructor() {
    const status = el('div', 'rematch-hud__status ui-panel');
    status.append(this.counter, this.clock);
    this.intro.setAttribute('role', 'status');
    this.intro.hidden = true;
    this.root.hidden = true;
    this.root.append(status, this.intro);
    (document.querySelector('#app') ?? document.body).append(this.root);
  }

  start(number: number, intro: RematchIntro): void {
    this.counter.textContent = format(text.counter, { n: number });
    this.intro.replaceChildren(
      el('h2', 'rematch-hud__boss', intro.boss),
      ...(intro.twist
        ? [
            el('p', 'rematch-hud__twist', intro.twist.name),
            el('p', 'rematch-hud__detail', intro.twist.description),
          ]
        : []),
    );
    this.intro.hidden = false;
    this.root.hidden = false;
  }

  update(elapsedS: number, introVisible: boolean): void {
    const time = raceTime(elapsedS);
    if (this.clock.textContent !== time) this.clock.textContent = time;
    this.intro.hidden = !introVisible;
  }

  hide(): void {
    this.root.hidden = true;
  }

  dispose(): void {
    this.root.remove();
  }
}
