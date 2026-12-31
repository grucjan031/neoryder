import text from '../data/ui/rematch.pl.json';
import { format } from '../core/i18n';
import { raceTime } from '../world/speedrun';
import { el } from './components/dom';
import './rematch.css';

export interface RematchIntro {
  boss: string;
  twist?: { name: string; description: string };
  condition?: { name: string; description: string };
}

/** Licznik rewanży i czas; na wejściu nazwa bossa ze zwrotem. Czas trwania pilnuje scena. */
export class RematchHud {
  private readonly root = el('div', 'rematch-hud');
  private readonly counter = el('span', 'rematch-hud__counter');
  private readonly clock = el('strong', 'rematch-hud__clock');
  private readonly condition = el('span', 'rematch-hud__condition');
  private readonly intro = el('div', 'rematch-hud__intro');

  constructor() {
    const status = el('div', 'rematch-hud__status ui-panel');
    this.condition.hidden = true;
    status.append(this.counter, this.clock, this.condition);
    this.intro.setAttribute('role', 'status');
    this.intro.hidden = true;
    this.root.hidden = true;
    this.root.append(status, this.intro);
    (document.querySelector('#app') ?? document.body).append(this.root);
  }

  start(number: number, intro: RematchIntro): void {
    this.counter.textContent = format(text.counter, { n: number });
    this.condition.textContent = intro.condition?.name ?? '';
    this.condition.hidden = !intro.condition;
    this.intro.replaceChildren(
      el('h2', 'rematch-hud__boss', intro.boss),
      ...(intro.twist
        ? [
            el('p', 'rematch-hud__twist', intro.twist.name),
            el('p', 'rematch-hud__detail', intro.twist.description),
          ]
        : []),
      // Przypomnienie na wejściu do pierwszej walki; dalej wystarcza nazwa przy zegarze.
      ...(intro.condition && number === 1
        ? [
            el(
              'p',
              'rematch-hud__detail',
              `${intro.condition.name}: ${intro.condition.description}`,
            ),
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
