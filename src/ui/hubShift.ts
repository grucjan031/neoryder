import './hubShift.css';

export interface HubShiftCaption {
  clock: string;
  caption: string;
}

/** Godzina po wejściu na stację oraz ściemnienie, gdy gracz kładzie się spać. */
export class HubShiftUi {
  private readonly root = document.createElement('div');
  private readonly nap = document.createElement('div');

  constructor(
    { clock, caption }: HubShiftCaption,
    parent: Element = document.querySelector('#app') ?? document.body,
  ) {
    this.root.className = 'hub-shift';
    this.root.setAttribute('role', 'status');
    const time = document.createElement('span');
    time.className = 'hub-shift__clock';
    time.textContent = clock;
    const text = document.createElement('span');
    text.className = 'hub-shift__caption';
    text.textContent = caption;
    this.root.append(time, text);
    this.nap.className = 'hub-nap';
    this.nap.setAttribute('aria-hidden', 'true');
    parent.append(this.root, this.nap);
  }

  /** `nap` 0..1: zaciemnienie ekranu przy zasypianiu. */
  update(open: boolean, nap: number): void {
    this.root.classList.toggle('is-open', open && nap === 0);
    this.nap.style.opacity = String(Math.max(0, Math.min(1, nap)));
  }

  setNapText(text: string): void {
    this.nap.textContent = text;
  }

  dispose(): void {
    this.root.remove();
    this.nap.remove();
  }
}
