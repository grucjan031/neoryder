import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh } from 'three';
import type { Vector3 } from 'three';
import type { Vec3 } from '../../core/math';
import { ribbonMaterial } from './spellMaterials';

/** Wstęga o stałej pojemności: punkty wpisywane co klatkę bez alokacji. */
export class SpellRibbon {
  readonly mesh: Mesh<BufferGeometry, ReturnType<typeof ribbonMaterial>>;
  private readonly points: Float32Array;
  private readonly position: Float32Array;
  private readonly data: Float32Array;
  private count = 0;

  constructor(private readonly capacity: number) {
    const geometry = new BufferGeometry();
    this.points = new Float32Array(capacity * 4);
    this.position = new Float32Array(capacity * 6);
    this.data = new Float32Array(capacity * 6);
    geometry.setAttribute(
      'position',
      new BufferAttribute(this.position, 3).setUsage(DynamicDrawUsage),
    );
    geometry.setAttribute(
      'aData',
      new BufferAttribute(this.data, 3).setUsage(DynamicDrawUsage),
    );
    const index = new Uint16Array((capacity - 1) * 6);
    for (let i = 0; i < capacity - 1; i++)
      index.set(
        [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2],
        i * 6,
      );
    geometry.setIndex(new BufferAttribute(index, 1));
    this.mesh = new Mesh(geometry, ribbonMaterial());
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    this.mesh.userData.noOutline = true;
    this.mesh.userData.vfxPool = true;
  }

  begin(): void {
    this.count = 0;
  }

  add(x: number, y: number, z: number, fade: number): void {
    if (this.count >= this.capacity) return;
    this.points.set([x, y, z, fade], this.count++ * 4);
  }

  /** Zwisająca nić między punktami. */
  strand(a: Vec3, b: Vec3, sagM: number, fade: number): void {
    this.begin();
    const steps = Math.min(this.capacity - 1, 14);
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      this.add(
        a.x + (b.x - a.x) * k,
        a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * sagM,
        a.z + (b.z - a.z) * k,
        fade,
      );
    }
  }

  end(
    eye: Vector3,
    widthM: number,
    look: number,
    opacity: number,
    timeS: number,
  ): void {
    const { points, position, data, count } = this;
    this.mesh.visible = count > 1 && opacity > 0.004;
    if (!this.mesh.visible) return;
    let travelled = 0;
    for (let i = 0; i < count; i++) {
      const k = i * 4;
      const p = Math.max(0, i - 1) * 4;
      const n = Math.min(count - 1, i + 1) * 4;
      const tx = points[n]! - points[p]!;
      const ty = points[n + 1]! - points[p + 1]!;
      const tz = points[n + 2]! - points[p + 2]!;
      const ex = eye.x - points[k]!;
      const ey = eye.y - points[k + 1]!;
      const ez = eye.z - points[k + 2]!;
      let sx = ty * ez - tz * ey;
      let sy = tz * ex - tx * ez;
      let sz = tx * ey - ty * ex;
      const length = Math.hypot(sx, sy, sz) || 1;
      sx *= widthM / length;
      sy *= widthM / length;
      sz *= widthM / length;
      if (i > 0)
        travelled += Math.hypot(
          points[k]! - points[k - 4]!,
          points[k + 1]! - points[k - 3]!,
          points[k + 2]! - points[k - 2]!,
        );
      const o = i * 6;
      position[o] = points[k]! + sx;
      position[o + 1] = points[k + 1]! + sy;
      position[o + 2] = points[k + 2]! + sz;
      position[o + 3] = points[k]! - sx;
      position[o + 4] = points[k + 1]! - sy;
      position[o + 5] = points[k + 2]! - sz;
      data[o] = data[o + 3] = travelled;
      data[o + 1] = 1;
      data[o + 4] = -1;
      data[o + 2] = data[o + 5] = points[k + 3]!;
    }
    const { geometry, material } = this.mesh;
    geometry.setDrawRange(0, (count - 1) * 6);
    geometry.getAttribute('position').needsUpdate = true;
    geometry.getAttribute('aData').needsUpdate = true;
    material.uniforms.uOpacity!.value = opacity;
    material.uniforms.uLook!.value = look;
    material.uniforms.uTime!.value = timeS;
  }

  hide(): void {
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
