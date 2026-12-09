import type { AllyOrder, AllySnapshot } from '../allies/ally';
import { playUiSound } from '../audio/uiSounds';
import type { EventBus } from '../core/events';
import text from '../data/ui/allies.pl.json';
import { setInputGlyph, setInputHint } from './inputGlyphs';
import './squadHud.css';
import { droneModules } from '../allies/drone/droneSchema';
import workshop from '../data/ui/workshop.pl.json';

interface Row {
  root: HTMLLIElement;
  status: HTMLSpanElement;
  hp: HTMLElement;
  bark: HTMLParagraphElement;
  barkUntilMs: number;
}

export interface SquadRevivePrompt {
  name: string;
  progress: number;
}

/**
 * Portrety drużyny przy lewej krawędzi (DOM nad canvasem): zdrowie, stan, rozkaz, dymki kwestii
 * (`ally_bark`) i podpowiedź podnoszenia powalonego.
 */
export class SquadHud {
  private readonly root = document.createElement('section');
  private readonly droneRow = document.createElement('p');
  setDrone(drone?: import('../allies/drone/allyDrone').AllyDrone): void {
    this.droneRow.hidden = !drone;
    if (!drone) return;
    const label = droneModules.get(drone.role)!.name;
    const value = drone.health.dead
      ? `${workshop.drone.repair} ${Math.ceil(drone.remainingS)} s`
      : `${Math.ceil(drone.health.current)}/${drone.health.max} HP`;
    const line = `${label} · ${value}`;
    if (this.droneRow.textContent !== line) this.droneRow.textContent = line;
  }
  private readonly orderName = document.createElement('span');
  private readonly orderAction = document.createElement('span');
  private readonly list = document.createElement('ul');
  private readonly revive = document.createElement('p');
  private readonly reviveLabel = document.createElement('span');
  private readonly reviveFill = document.createElement('i');
  private readonly rows = new Map<string, Row>();
  private readonly offOrder: () => void;
  private readonly off: () => void;

  constructor(
    bus: EventBus,
    private readonly barkShowS: () => number,
  ) {
    this.root.className = 'squad-hud';
    this.root.setAttribute('aria-label', text.title);
    this.root.hidden = true;
    const order = document.createElement('div');
    order.className = 'squad-hud__order';
    const current = document.createElement('p');
    current.className = 'squad-hud__order-current';
    current.append(`${text.title} // `, this.orderName);
    const hint = document.createElement('p');
    hint.className = 'squad-hud__order-hint';
    const key = document.createElement('kbd');
    key.className = 'ui-key';
    setInputGlyph(key, 'squadCommand');
    hint.append(key, ' ', this.orderAction);
    order.append(current, hint);
    this.list.className = 'squad-hud__list';
    this.revive.className = 'squad-hud__revive';
    this.revive.setAttribute('role', 'status');
    this.revive.hidden = true;
    const track = document.createElement('span');
    track.className = 'squad-hud__revive-track';
    track.append(this.reviveFill);
    this.revive.append(this.reviveLabel, track);
    this.droneRow.hidden = true;
    this.droneRow.className = 'squad-hud__drone';
    this.root.append(order, this.list, this.droneRow, this.revive);
    document.body.append(this.root);
    this.offOrder = bus.on('ally_order', () => playUiSound('confirm'));
    this.off = bus.on('ally_bark', ({ ally, text: line }) => {
      const row = this.rows.get(ally);
      if (!row) return;
      row.bark.textContent = line;
      row.bark.hidden = false;
      row.barkUntilMs = performance.now() + this.barkShowS() * 1000;
    });
  }

  update(
    allies: readonly AllySnapshot[],
    order: AllyOrder,
    next: AllyOrder,
    revive: SquadRevivePrompt | null,
  ): void {
    this.root.hidden = allies.length === 0 && this.droneRow.hidden;
    this.orderName.parentElement!.parentElement!.hidden = allies.length === 0;
    if (this.root.hidden) return;
    const orderName = text.orders[order];
    const orderAction = text.hints[next];
    if (this.orderName.textContent !== orderName)
      this.orderName.textContent = orderName;
    if (this.orderAction.textContent !== orderAction)
      this.orderAction.textContent = orderAction;
    const now = performance.now();
    const seen = new Set<string>();
    for (const ally of allies) {
      seen.add(ally.id);
      const row = this.rows.get(ally.id) ?? this.createRow(ally);
      const state = ally.evacuated ? 'evacuated' : ally.state;
      if (row.root.dataset.state !== state) {
        row.root.dataset.state = state;
        row.status.textContent = text.states[state];
      }
      const width = `${Math.round((ally.maxHp > 0 ? ally.hp / ally.maxHp : 0) * 100)}%`;
      if (row.hp.style.width !== width) row.hp.style.width = width;
      if (!row.bark.hidden && now >= row.barkUntilMs) row.bark.hidden = true;
    }
    for (const [id, row] of this.rows)
      if (!seen.has(id)) {
        row.root.remove();
        this.rows.delete(id);
      }
    this.revive.hidden = revive === null;
    if (revive) {
      setInputHint(
        this.reviveLabel,
        text.revive
          .replace('{key}', '[{power2}]')
          .replace('{name}', revive.name),
      );
      this.reviveFill.style.width = `${Math.round(revive.progress * 100)}%`;
    }
  }

  dispose(): void {
    this.off();
    this.offOrder();
    this.root.remove();
  }

  private createRow(ally: AllySnapshot): Row {
    const root = document.createElement('li');
    root.className = 'squad-hud__member';
    root.dataset.ally = ally.id;
    const portrait = document.createElement('span');
    portrait.className = 'squad-hud__portrait';
    portrait.setAttribute('aria-hidden', 'true');
    portrait.textContent = ally.name.charAt(0);
    const body = document.createElement('div');
    const name = document.createElement('span');
    name.className = 'squad-hud__name';
    const status = document.createElement('span');
    status.className = 'squad-hud__status';
    name.append(ally.name, status);
    const track = document.createElement('span');
    track.className = 'squad-hud__hp';
    track.setAttribute('aria-label', text.hp);
    const hp = document.createElement('i');
    track.append(hp);
    body.append(name, track);
    const bark = document.createElement('p');
    bark.className = 'squad-hud__bark';
    bark.hidden = true;
    root.append(portrait, body, bark);
    this.list.append(root);
    const row: Row = { root, status, hp, bark, barkUntilMs: 0 };
    this.rows.set(ally.id, row);
    return row;
  }
}
