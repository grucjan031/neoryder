import { Group, InstancedMesh, Matrix4, Mesh, Quaternion } from 'three';
import type { BufferGeometry, Object3D } from 'three';
import type { ScatterProps } from '../world/scatterProps';
import { batchInstancedTemplate } from './staticBatch';

/** Sztuki jednego modelu: wspólna geometria, macierz na sztukę. */
interface ScatterBatch {
  parts: { mesh: InstancedMesh; local: Matrix4 }[];
  slot: number;
}

/** Rysuje wywracalne dekoracje poza scaloną statyką: sztuki jednego modelu to jedno wywołanie na materiał. */
export class ScatterRenderer {
  readonly root = new Group();
  private readonly from = new Quaternion();
  private readonly to = new Quaternion();
  private readonly matrix = new Matrix4();
  private readonly geometries = new Set<BufferGeometry>();
  private readonly instanced = new Set<InstancedMesh>();
  /** `batches[i]` istnieje tylko dla modelu, który stoi na mapie więcej niż raz. */
  private readonly batches: (ScatterBatch | undefined)[] = [];

  /** `objects[i]` odpowiada dekoracji o indeksie `i` w `ScatterProps` (model z początkiem w środku podstawy). */
  constructor(
    private readonly system: ScatterProps,
    private readonly objects: readonly Object3D[],
  ) {
    this.root.name = 'scatter-props';
    const models = new Map<string, number[]>();
    system.forEach((index, view) => {
      const list = models.get(view.model);
      if (list) list.push(index);
      else models.set(view.model, [index]);
    });
    for (const indices of models.values()) this.addModel(indices);
  }

  private addModel(indices: readonly number[]): void {
    const template = this.objects[indices[0]!];
    if (!template) return;
    batchInstancedTemplate(template, this.geometries);
    const sources: Mesh[] = [];
    let plain = indices.length > 1;
    template.updateWorldMatrix(true, true);
    template.traverse((node) => {
      if (node instanceof Mesh) sources.push(node);
      else if ('isLine' in node || 'isPoints' in node || 'isSprite' in node)
        plain = false;
    });
    if (!plain) {
      for (const index of indices) {
        const object = this.objects[index];
        if (!object) continue;
        if (object !== template)
          batchInstancedTemplate(object, this.geometries);
        this.root.add(object);
      }
      return;
    }
    const inverse = template.matrixWorld.clone().invert();
    const parts = sources.map((source) => {
      const mesh = new InstancedMesh(
        source.geometry,
        source.material,
        indices.length,
      );
      mesh.name = source.name;
      mesh.userData = { ...source.userData };
      this.instanced.add(mesh);
      this.root.add(mesh);
      return { mesh, local: inverse.clone().multiply(source.matrixWorld) };
    });
    indices.forEach((index, slot) => {
      this.batches[index] = { parts, slot };
      this.place(index);
    });
  }

  private place(index: number): void {
    const batch = this.batches[index];
    const object = this.objects[index];
    if (!batch || !object) return;
    object.updateMatrix();
    for (const { mesh, local } of batch.parts) {
      mesh.setMatrixAt(
        batch.slot,
        this.matrix.copy(object.matrix).multiply(local),
      );
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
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
      this.place(index);
    });
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
    for (const mesh of this.instanced) mesh.dispose();
    this.instanced.clear();
    for (const geometry of this.geometries) geometry.dispose();
    this.geometries.clear();
  }
}
