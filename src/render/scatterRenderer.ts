import { Group, Quaternion } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { ScatterProps } from '../world/scatterProps';
import { batchInstancedTemplate } from './staticBatch';

/** Rysuje wywracalne dekoracje poza scaloną statyką: każda jest osobna, z jedną siatką na materiał. */
export class ScatterRenderer {
  readonly root = new Group();
  private readonly from = new Quaternion();
  private readonly to = new Quaternion();
  private readonly geometries = new Set<BufferGeometry>();

  /** `objects[i]` odpowiada dekoracji o indeksie `i` w `ScatterProps` (model z początkiem w środku podstawy). */
  constructor(
    private readonly system: ScatterProps,
    private readonly objects: readonly Object3D[],
  ) {
    this.root.name = 'scatter-props';
    for (const object of objects) {
      batchInstancedTemplate(object, this.geometries);
      this.root.add(object);
    }
  }

  render(alpha: number): void {
    const a = Math.max(0, Math.min(1, alpha));
    this.system.forEach((index, view) => {
      const object = this.objects[index];
      if (!object || !view.moving) return;
      const p = view.previousPosition;
      const c = view.position;
      object.position.set(
        p.x + (c.x - p.x) * a,
        p.y + (c.y - p.y) * a,
        p.z + (c.z - p.z) * a,
      );
      this.from.set(
        view.previousQuat.x,
        view.previousQuat.y,
        view.previousQuat.z,
        view.previousQuat.w,
      );
      this.to.set(view.quat.x, view.quat.y, view.quat.z, view.quat.w);
      object.quaternion.copy(this.from.slerp(this.to, a));
    });
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.clear();
  }
}
