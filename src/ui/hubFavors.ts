import type { HubFavorTexts } from '../world/hubFavors';
import './hubFavors.css';

/** Karta po zmianie sprawy; sama znika. Lista zaczętych spraw jest na planie stacji (`HubMap.setFavors`). */
export class HubFavorsUi {
  private readonly card = document.createElement('div');
  private leftS = 0;

  constructor(
    private readonly text: HubFavorTexts['ui'],
    parent: Element = document.querySelector('#app') ?? document.body,
  ) {
    this.card.className = 'hub-favor';
    this.card.setAttribute('role', 'status');
    parent.append(this.card);
  }

  /** `note` = `null`: sprawa zamknięta. */
  announce(title: string, note: string | null, seconds: number): void {
    const kicker = document.createElement('span');
    kicker.className = 'hub-favor__kicker';
    kicker.textContent = note === null ? this.text.done : this.text.kicker;
    const name = document.createElement('strong');
    name.textContent = title;
    this.card.replaceChildren(kicker, name);
    if (note !== null) {
      const line = document.createElement('span');
      line.className = 'hub-favor__note';
      line.textContent = note;
      this.card.append(line);
    }
    this.card.classList.toggle('is-done', note === null);
    this.leftS = seconds;
  }

  update(dt: number, mapOpen: boolean): void {
    this.leftS = Math.max(0, this.leftS - dt);
    this.card.classList.toggle('is-open', this.leftS > 0 && !mapOpen);
  }

  dispose(): void {
    this.card.remove();
  }
}
