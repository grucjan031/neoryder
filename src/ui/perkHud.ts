import type { EntityId, EventBus } from '../core/events';
import { talentIndex } from '../progression/talentSchema';
import './perkHud.css';

/** Obrazek perka z `public/assets/ui/perks/<id>.webp`. */
export function perkImage(id: string): string {
  return `/assets/ui/perks/${id}.webp`;
}

const MAX_CHIPS = 5;
/** Jak długo zostaje znacznik jednorazowego odpalenia (s). */
const FLASH_S = 1.3;

interface Chip {
  readonly perk: string;
  readonly node: HTMLElement;
  /** Pozostały czas; `Infinity` = naładowany do zużycia. */
  leftS: number;
  totalS: number;
  /** Trwający efekt wygrywa z jednorazowymi, gdy brakuje miejsca. */
  lasting: boolean;
  shown: string;
}

/** Dyskretne znaczniki perków, które właśnie działają: obrazek, nazwa i ubywający czas. */
export class PerkHud {
  readonly node = document.createElement('div');
  private readonly chips: Chip[] = [];
  private readonly off: () => void;

  constructor(bus: EventBus, playerId: EntityId) {
    this.node.className = 'perk-hud';
    this.node.dataset.testid = 'perk-hud';
    this.node.setAttribute('aria-hidden', 'true');
    this.off = bus.on('perk_triggered', ({ perk, user, activeS }) => {
      if (user !== playerId) return;
      if (activeS === 0) this.remove(perk);
      else this.show(perk, activeS);
    });
  }

  private show(perk: string, activeS?: number): void {
    const place = talentIndex.get(perk);
    if (!place) return;
    const lasting = activeS !== undefined;
    const seconds = activeS ?? FLASH_S;
    const current = this.chips.find((chip) => chip.perk === perk);
    if (current) {
      current.leftS = current.totalS = seconds;
      current.lasting = lasting;
      current.node.classList.toggle('perk-hud__chip--lasting', lasting);
      // Ponowne odpalenie: krótki błysk od nowa.
      current.node.classList.toggle('perk-hud__chip--again');
      return;
    }
    if (this.chips.length >= MAX_CHIPS) {
      const spare = this.chips.find((chip) => !chip.lasting) ?? this.chips[0]!;
      this.remove(spare.perk);
    }
    const node = document.createElement('div');
    node.className = `perk-hud__chip${lasting ? ' perk-hud__chip--lasting' : ''}`;
    node.dataset.tree = place.tree.tree;
    node.dataset.perk = perk;
    const icon = document.createElement('span');
    icon.className = 'perk-hud__icon';
    icon.style.backgroundImage = `url("${perkImage(perk)}")`;
    const name = document.createElement('span');
    name.className = 'perk-hud__name';
    name.textContent = place.node.name;
    node.append(icon, name);
    this.node.append(node);
    this.chips.push({
      perk,
      node,
      leftS: seconds,
      totalS: seconds,
      lasting,
      shown: '',
    });
  }

  step(dt: number): void {
    for (const chip of [...this.chips]) {
      chip.leftS -= dt;
      if (chip.leftS <= 0) {
        this.remove(chip.perk);
        continue;
      }
      if (!chip.lasting) continue;
      const left = Number.isFinite(chip.totalS)
        ? (chip.leftS / chip.totalS).toFixed(2)
        : '1';
      if (left === chip.shown) continue;
      chip.shown = left;
      chip.node.style.setProperty('--left', left);
    }
  }

  private remove(perk: string): void {
    const index = this.chips.findIndex((chip) => chip.perk === perk);
    if (index < 0) return;
    this.chips.splice(index, 1)[0]!.node.remove();
  }

  dispose(): void {
    this.off();
    this.chips.length = 0;
    this.node.remove();
  }
}
