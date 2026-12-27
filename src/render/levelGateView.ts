import { Box3, Group, Vector3 } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { LevelGateLook } from '../world/levelSchema';
import { cloneCityModel } from './cityModels';
import { batchStaticGeometry, stackStaticMaterials } from './staticBatch';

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
  /** Skrzydła o wspólnej górnej krawędzi zwijają się razem, więc są jedną siatką na materiał. */
  private readonly leaves = new Map<number, { holder: Group; top: number }>();
  private readonly geometries = new Set<BufferGeometry>();
  private travel = 0;

  constructor(
    private readonly look: LevelGateLook,
    private readonly openS: number,
  ) {
    this.root.name = 'level-gate';
  }

  async load(): Promise<boolean> {
    const models = await Promise.all(
      this.look.models.map((def) => cloneCityModel(def.model)),
    );
    models.forEach((object, i) => {
      if (!object) return;
      const def = this.look.models[i]!;
      object.position.copy(def.position);
      object.rotation.y = def.yaw ?? 0;
      object.scale.setScalar(def.scale ?? 1);
      this.leafFor(object).add(object);
    });
    for (const { holder } of this.leaves.values()) {
      batchStaticGeometry(holder, this.geometries, { shareMaterials: true });
      stackStaticMaterials(holder, this.geometries);
    }
    const size = new Box3().setFromObject(this.root).getSize(new Vector3());
    this.travel = this.look.travelM ?? size.y + 0.1;
    this.apply();
    return models.some(Boolean);
  }

  private leafFor(object: Object3D): Group {
    const top =
      this.look.open === 'roll' ? new Box3().setFromObject(object).max.y : 0;
    const key = Math.round(top * 100);
    let leaf = this.leaves.get(key);
    if (!leaf) {
      leaf = { holder: new Group(), top };
      this.leaves.set(key, leaf);
      this.root.add(leaf.holder);
    }
    return leaf.holder;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.clear();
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
      const rest = 1 - 0.97 * t;
      for (const { holder, top } of this.leaves.values()) {
        holder.scale.y = rest;
        holder.position.y = top * (1 - rest);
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
