import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RingGeometry,
} from 'three';
import type { Material } from 'three';
import type { Vec3 } from '../core/math';
import type { EnemySnapshot } from '../enemies/types';
import { getMaterial } from './materials';

/** Znaczniki nad podłogą, nad kałużami i kalkomaniami. */
export const MARK_Y = 0.06;
const FLAT = -Math.PI / 2;

/** Półprzezroczysta, świecąca powierzchnia efektu bossa. */
export function glowSurface(color: string | Color, opacity = 0) {
  return new MeshBasicMaterial({
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
    blending: AdditiveBlending,
  });
}

/** Siatka efektu: bez konturu, ukryta do pierwszego użycia. */
export function fxMesh(geometry: BufferGeometry, material: Material): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.userData.noOutline = true;
  mesh.renderOrder = 6;
  return mesh;
}

/** Czerwone pola ataków bossów 3 i 4: tor szarży oraz krąg ciosu albo lądowania. */
export class BossMarks {
  readonly root = new Group();
  private readonly fill = glowSurface(getMaterial('enemyGlow').color.clone());
  private readonly edge = glowSurface(getMaterial('enemyGlow').color.clone());
  private readonly lane: Mesh;
  private readonly disc: Mesh;
  private readonly rim: Mesh;

  constructor() {
    // Tor wzdłuż +Z od początku układu.
    this.lane = fxMesh(
      new PlaneGeometry(1, 1).rotateX(FLAT).translate(0, 0, 0.5),
      this.fill,
    );
    this.disc = fxMesh(new CircleGeometry(1, 48).rotateX(FLAT), this.fill);
    this.rim = fxMesh(new RingGeometry(0.93, 1, 56).rotateX(FLAT), this.edge);
    this.root.add(this.lane, this.disc, this.rim);
  }

  /** `lead` 0..1 to postęp zapowiedzi. */
  render(s: EnemySnapshot, lead: number, floor: number): void {
    const warning = s.state === 'telegraph';
    const field =
      warning || (s.state === 'swing' && s.field?.kind === 'leap')
        ? s.field
        : undefined;
    const lane = field?.kind === 'charge' ? field : undefined;
    const area =
      field?.kind === 'leap' || field?.kind === 'swipe' ? field : undefined;
    const strength = warning ? lead : 1;
    this.lane.visible = !!lane;
    this.disc.visible = this.rim.visible = !!area;
    this.fill.opacity = 0.1 + 0.2 * strength;
    this.edge.opacity = 0.35 + 0.6 * strength;
    if (lane) {
      this.lane.position.set(lane.center.x, floor + MARK_Y, lane.center.z);
      this.lane.rotation.y = lane.yaw;
      const grow = 0.25 + 0.75 * Math.min(1, strength * 1.6);
      this.lane.scale.set(lane.halfWidthM * 2, 1, lane.lengthM * grow);
    }
    if (area) {
      for (const mesh of [this.disc, this.rim])
        mesh.position.set(area.center.x, floor + MARK_Y, area.center.z);
      this.rim.scale.setScalar(area.radiusM);
      this.disc.scale.setScalar(area.radiusM * Math.max(0.05, strength));
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const mesh of [this.lane, this.disc, this.rim])
      mesh.geometry.dispose();
    this.fill.dispose();
    this.edge.dispose();
  }
}

/** Pula punktowych cząstek (żar, pył) w przestrzeni świata. */
export class BossParticles {
  readonly points: Points<BufferGeometry, PointsMaterial>;
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private next = 0;

  constructor(
    count: number,
    color: string,
    size: number,
    private readonly gravity: number,
    fire: boolean,
  ) {
    this.pos = new Float32Array(count * 3).fill(-999);
    this.vel = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.points = new Points(
      geometry,
      new PointsMaterial({
        color,
        size,
        transparent: true,
        opacity: fire ? 1 : 0.55,
        depthWrite: false,
        toneMapped: !fire,
        ...(fire ? { blending: AdditiveBlending } : {}),
      }),
    );
    this.points.frustumCulled = false;
    this.points.userData.noOutline = true;
  }

  spray(at: Vec3, vel: [number, number, number], life: number): void {
    const k = this.next;
    this.next = (k + 1) % this.life.length;
    this.pos.set([at.x, at.y, at.z], k * 3);
    this.vel.set(vel, k * 3);
    this.life[k] = life;
  }

  step(dt: number): void {
    for (let k = 0; k < this.life.length; k++) {
      if (this.life[k]! <= 0) continue;
      this.life[k]! -= dt;
      if (this.life[k]! <= 0) {
        this.pos[k * 3 + 1] = -999;
        continue;
      }
      this.vel[k * 3 + 1]! += this.gravity * dt;
      for (let i = k * 3; i < k * 3 + 3; i++) this.pos[i]! += this.vel[i]! * dt;
    }
    this.points.geometry.attributes.position!.needsUpdate = true;
  }

  dispose(): void {
    this.points.removeFromParent();
    this.points.geometry.dispose();
    this.points.material.dispose();
  }
}
