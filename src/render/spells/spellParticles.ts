import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
} from 'three';
import type { Vec3 } from '../../core/math';
import { particleMaterial } from './spellMaterials';

export interface SparkOptions {
  speed: number;
  lifeS: number;
  sizeM: number;
  color: Color;
  /** Kierunek przewagi; bez niego rozlot kulisty. */
  dir?: Vec3;
  /** 0 = wszystkie wzdłuż `dir`, 1 = pełny rozlot. */
  spread?: number;
  gravity?: number;
  drag?: number;
  stretch?: number;
  /** Promień rozrzutu punktu startu. */
  jitterM?: number;
}

/** Jedna pula iskier wszystkich spelli: jedno wywołanie rysowania, bez alokacji w klatce. */
export class SpellParticles {
  readonly mesh: Mesh<
    InstancedBufferGeometry,
    ReturnType<typeof particleMaterial>
  >;
  private readonly position: Float32Array;
  private readonly velocity: Float32Array;
  private readonly color: Float32Array;
  /** wiek, życie, grawitacja, opór na iskrę. */
  private readonly state: Float32Array;
  private readonly size: Float32Array;
  private readonly attributes: InstancedBufferAttribute[];
  private count = 0;

  constructor(private readonly capacity: number) {
    const quad = new PlaneGeometry(1, 1);
    const geometry = new InstancedBufferGeometry();
    geometry.index = quad.index;
    geometry.setAttribute('position', quad.getAttribute('position'));
    this.position = new Float32Array(capacity * 4);
    this.velocity = new Float32Array(capacity * 4);
    this.color = new Float32Array(capacity * 4);
    this.state = new Float32Array(capacity * 4);
    this.size = new Float32Array(capacity);
    this.attributes = (
      [
        ['iPosition', this.position],
        ['iVelocity', this.velocity],
        ['iColor', this.color],
      ] as const
    ).map(([name, array]) => {
      const attribute = new InstancedBufferAttribute(array, 4);
      attribute.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return attribute;
    });
    geometry.instanceCount = 0;
    this.mesh = new Mesh(geometry, particleMaterial());
    this.mesh.name = 'spell-particles';
    this.mesh.frustumCulled = false;
    this.mesh.userData.noOutline = true;
    this.mesh.userData.vfxPool = true;
    this.mesh.renderOrder = 4;
  }

  get active(): number {
    return this.count;
  }

  emit(point: Vec3, count: number, o: SparkOptions): void {
    const spread = o.dir ? (o.spread ?? 0.35) : 1;
    const jitter = o.jitterM ?? 0;
    for (let n = 0; n < count; n++) {
      // Pełna pula: nowa iskra zastępuje przypadkową starą.
      const i =
        this.count < this.capacity
          ? this.count++
          : Math.floor(Math.random() * this.capacity);
      const z = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - z * z);
      const rx = Math.cos(a) * r;
      const rz = Math.sin(a) * r;
      const speed = o.speed * (0.45 + Math.random() * 0.75);
      const k = i * 4;
      const shift = jitter * Math.random();
      this.position[k] = point.x + rx * shift;
      this.position[k + 1] = point.y + z * shift;
      this.position[k + 2] = point.z + rz * shift;
      this.velocity[k] = ((o.dir?.x ?? 0) * (1 - spread) + rx * spread) * speed;
      this.velocity[k + 1] =
        ((o.dir?.y ?? 0) * (1 - spread) + z * spread) * speed;
      this.velocity[k + 2] =
        ((o.dir?.z ?? 0) * (1 - spread) + rz * spread) * speed;
      this.velocity[k + 3] = o.stretch ?? 0.35;
      this.color[k] = o.color.r;
      this.color[k + 1] = o.color.g;
      this.color[k + 2] = o.color.b;
      this.size[i] = o.sizeM * (0.6 + Math.random() * 0.7);
      this.state[k] = 0;
      this.state[k + 1] = o.lifeS * (0.6 + Math.random() * 0.6);
      this.state[k + 2] = o.gravity ?? 0;
      this.state[k + 3] = o.drag ?? 0;
    }
  }

  advance(dt: number): void {
    if (this.count === 0) {
      this.mesh.visible = false;
      return;
    }
    const { position, velocity, color, state } = this;
    for (let i = 0; i < this.count; i++) {
      let k = i * 4;
      state[k]! += dt;
      while (state[k]! >= state[k + 1]!) {
        // Miejsce martwej iskry zajmuje ostatnia.
        const last = --this.count;
        if (last <= i) {
          k = -1;
          break;
        }
        const l = last * 4;
        for (let c = 0; c < 4; c++) {
          position[k + c] = position[l + c]!;
          velocity[k + c] = velocity[l + c]!;
          color[k + c] = color[l + c]!;
          state[k + c] = state[l + c]!;
        }
        this.size[i] = this.size[last]!;
        state[k]! += dt;
      }
      if (k < 0) break;
      const life = state[k]! / state[k + 1]!;
      const keep = Math.max(0, 1 - state[k + 3]! * dt);
      velocity[k]! *= keep;
      velocity[k + 1] = velocity[k + 1]! * keep - state[k + 2]! * dt;
      velocity[k + 2]! *= keep;
      position[k]! += velocity[k]! * dt;
      position[k + 1]! += velocity[k + 1]! * dt;
      position[k + 2]! += velocity[k + 2]! * dt;
      position[k + 3] = this.size[i]! * (1 - life * life);
      color[k + 3] = Math.min(1, (1 - life) * 2.2);
    }
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const attribute of this.attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * 4);
      attribute.needsUpdate = true;
    }
  }

  clear(): void {
    this.count = 0;
    this.mesh.visible = false;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
