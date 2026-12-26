import { Box3, Group, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { LevelGateLook } from '../world/levelSchema';
import { cloneCityModel } from './cityModels';

/**
 * Wygląd bramy misji: modele zamiast jednolitej płyty. Sama zapora (kolizja) otwiera się od razu,
 * widok dojeżdża w `openS` sekund, żeby gracz widział, co się odblokowało.
 */
export class LevelGateView {
  readonly root = new Group();
  /** 0 = zamknięta, 1 = otwarta. */
  private amount = 0;
  private target = 0;
  private settled = false;
  private readonly leaves: { object: Object3D; top: number; y: number }[] = [];
  private travel = 0;

  constructor(
    private readonly look: LevelGateLook,
    private readonly openS: number,
  ) {
    this.root.name = 'level-gate';
  }

  async load(): Promise<boolean> {
    const models = await Promise.all(
      this.look.models.map(async (def) => {
        const object = await cloneCityModel(def.model);
        if (!object) return false;
        object.position.copy(def.position);
        object.rotation.y = def.yaw ?? 0;
        object.scale.setScalar(def.scale ?? 1);
        this.root.add(object);
        const box = new Box3().setFromObject(object);
        this.leaves.push({ object, top: box.max.y, y: def.position.y });
        return true;
      }),
    );
    const size = new Box3().setFromObject(this.root).getSize(new Vector3());
    this.travel = this.look.travelM ?? size.y + 0.1;
    this.apply();
    return models.some(Boolean);
  }

  /** Pierwsze ustawienie jest natychmiastowe (wznowienie z punktu kontrolnego). */
  set(open: boolean): boolean {
    const changed = this.settled && this.target !== (open ? 1 : 0);
    this.target = open ? 1 : 0;
    if (!this.settled) this.amount = this.target;
    this.settled = true;
    this.apply();
    return changed;
  }

  update(dt: number): void {
    if (this.amount === this.target) return;
    const step = dt / this.openS;
    this.amount =
      this.target > this.amount
        ? Math.min(this.target, this.amount + step)
        : Math.max(this.target, this.amount - step);
    this.apply();
  }

  private apply(): void {
    const t = this.amount * this.amount * (3 - 2 * this.amount);
    this.root.visible = this.amount < 1;
    const { open, axis } = this.look;
    if (open === 'roll') {
      // Pancerz nawija się pod nadproże: dół idzie w górę, góra zostaje.
      for (const { object, top, y } of this.leaves) {
        const rest = 1 - 0.97 * t;
        object.scale.y = object.scale.x * rest;
        object.position.y = top - (top - y) * rest;
      }
      return;
    }
    const shift = this.travel * t;
    this.root.position.set(
      open === 'slide' && axis !== 'z' ? shift : 0,
      open === 'sink' ? -shift : open === 'lift' ? shift : 0,
      open === 'slide' && axis === 'z' ? shift : 0,
    );
  }
}
