import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  Vector3,
} from 'three';
import { Rng } from '../core/rng';
import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';
import { fppImpactMaterial, markGlow } from './fppMaterials';

/** Wierzchołki jednego punktu łuku: dwie skrzyżowane wstęgi po 2 wierzchołki. */
const VERTS_PER_POINT = 4;

interface Ribbon {
  mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  positions: BufferAttribute;
}

interface Bolt {
  root: Group;
  core: Ribbon;
  glow: Ribbon;
  impact: Sprite;
  from: Vector3;
  to: Vector3;
}

function ribbon(points: number, color: string, glow: boolean): Ribbon {
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(
    new Float32Array(points * VERTS_PER_POINT * 3),
    3,
  );
  const indices: number[] = [];
  for (let i = 0; i < points - 1; i++)
    for (let strip = 0; strip < 2; strip++) {
      const a = i * VERTS_PER_POINT + strip * 2;
      const b = (i + 1) * VERTS_PER_POINT + strip * 2;
      indices.push(a, a + 1, b, b, a + 1, b + 1);
    }
  geometry.setAttribute('position', positions);
  geometry.setIndex(indices);
  const material = new MeshBasicMaterial({
    color,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    side: DoubleSide,
    ...(glow ? { blending: AdditiveBlending } : {}),
  });
  material.userData.bloom = true;
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = glow ? 2 : 3;
  return { mesh, positions };
}

/**
 * Błyskawica paralizatora PZ-10 (kosmetyka): zygzakowaty łuk cyan z białym rdzeniem od wylotu
 * do celu i do kolejnych celów łańcucha. Zdarzenie `gadget_stun_bolt`; zegar z `advance(dt)`.
 */
export class StunArcRenderer {
  readonly root = new Group();
  private readonly bolts: Bolt[] = [];
  private readonly impactMaterial = fppImpactMaterial();
  private readonly rng = new Rng('gadget-stun-arc-vfx');
  private readonly tangent = new Vector3();
  private readonly sideA = new Vector3();
  private readonly sideB = new Vector3();
  private readonly point = new Vector3();
  private readonly off: () => void;
  private life = 0;
  private flickerS = 0;
  private active = 0;

  constructor(bus: EventBus) {
    const cfg = tuning.gadgets.stunArc;
    const points = Math.max(2, Math.floor(cfg.segments)) + 1;
    for (let i = 0; i < cfg.maxSegments; i++) {
      const root = new Group();
      const core = ribbon(points, cfg.coreColor, false);
      const glow = ribbon(points, cfg.glowColor, true);
      const impact = new Sprite(this.impactMaterial);
      impact.userData.noOutline = true;
      impact.renderOrder = 4;
      root.add(glow.mesh, core.mesh, impact);
      root.visible = false;
      this.root.add(root);
      this.bolts.push({
        root,
        core,
        glow,
        impact,
        from: new Vector3(),
        to: new Vector3(),
      });
    }
    this.root.visible = false;
    markGlow(this.root);
    this.off = bus.on('gadget_stun_bolt', ({ segments }) =>
      this.strike(segments),
    );
  }

  get visible(): boolean {
    return this.root.visible;
  }

  private strike(segments: readonly { from: Vec3; to: Vec3 }[]): void {
    const cfg = tuning.gadgets.stunArc;
    this.active = Math.min(this.bolts.length, segments.length);
    this.bolts.forEach((bolt, index) => {
      const segment = segments[index];
      bolt.root.visible = segment !== undefined && index < this.active;
      if (!segment || !bolt.root.visible) return;
      bolt.from.set(segment.from.x, segment.from.y, segment.from.z);
      bolt.to.set(segment.to.x, segment.to.y, segment.to.z);
      bolt.impact.position.copy(bolt.to);
      bolt.impact.scale.setScalar(cfg.impactSizeM);
    });
    this.life = cfg.lifeS;
    this.flickerS = 0;
    this.root.visible = this.active > 0;
    this.impactMaterial.opacity = 1;
    this.rebuild();
  }

  /** Nowy zygzak (migotanie) i ułożenie wstęg w układzie świata. */
  private rebuild(): void {
    const cfg = tuning.gadgets.stunArc;
    const points = Math.max(2, Math.floor(cfg.segments)) + 1;
    for (let b = 0; b < this.active; b++) {
      const bolt = this.bolts[b]!;
      this.tangent.subVectors(bolt.to, bolt.from);
      const length = this.tangent.length();
      if (length < 1e-6) {
        bolt.root.visible = false;
        continue;
      }
      this.tangent.divideScalar(length);
      this.sideA.set(0, 1, 0).cross(this.tangent);
      if (this.sideA.lengthSq() < 1e-6) this.sideA.set(1, 0, 0);
      this.sideA.normalize();
      this.sideB.crossVectors(this.tangent, this.sideA).normalize();
      for (const [ribbonIndex, item] of [bolt.core, bolt.glow].entries()) {
        const half = (ribbonIndex === 0 ? cfg.coreWidthM : cfg.glowWidthM) / 2;
        for (let i = 0; i < points; i++) {
          const t = i / (points - 1);
          // Zygzak znika na końcach, żeby łuk zaczynał się w wylocie i kończył w celu.
          const envelope = Math.sin(Math.PI * t);
          // Rdzeń i poświata dzielą zygzak (te same losowania w jednym kroku).
          const jitterA =
            ribbonIndex === 0 ? this.rng.float(-1, 1) : this.last[i * 2]!;
          const jitterB =
            ribbonIndex === 0 ? this.rng.float(-1, 1) : this.last[i * 2 + 1]!;
          if (ribbonIndex === 0) {
            this.last[i * 2] = jitterA;
            this.last[i * 2 + 1] = jitterB;
          }
          this.point
            .copy(bolt.from)
            .addScaledVector(this.tangent, length * t)
            .addScaledVector(this.sideA, jitterA * cfg.jitterM * envelope)
            .addScaledVector(this.sideB, jitterB * cfg.jitterM * envelope);
          const base = i * VERTS_PER_POINT;
          const p = this.point;
          item.positions.setXYZ(
            base,
            p.x + this.sideA.x * half,
            p.y + this.sideA.y * half,
            p.z + this.sideA.z * half,
          );
          item.positions.setXYZ(
            base + 1,
            p.x - this.sideA.x * half,
            p.y - this.sideA.y * half,
            p.z - this.sideA.z * half,
          );
          item.positions.setXYZ(
            base + 2,
            p.x + this.sideB.x * half,
            p.y + this.sideB.y * half,
            p.z + this.sideB.z * half,
          );
          item.positions.setXYZ(
            base + 3,
            p.x - this.sideB.x * half,
            p.y - this.sideB.y * half,
            p.z - this.sideB.z * half,
          );
        }
        item.positions.needsUpdate = true;
      }
    }
  }

  private readonly last = new Float32Array(2 * 64);

  advance(dt: number): void {
    if (!this.root.visible || !Number.isFinite(dt) || dt <= 0) return;
    const cfg = tuning.gadgets.stunArc;
    this.life = Math.max(0, this.life - dt);
    this.flickerS += dt;
    if (this.flickerS >= 0.05 && this.life > 0) {
      this.flickerS = 0;
      this.rebuild();
    }
    const fade = this.life / cfg.lifeS;
    this.impactMaterial.opacity = fade;
    for (const bolt of this.bolts) {
      bolt.core.mesh.material.opacity = fade;
      bolt.glow.mesh.material.opacity = fade * 0.55;
    }
    if (this.life <= 0) this.root.visible = false;
  }

  dispose(): void {
    this.off();
    for (const bolt of this.bolts)
      for (const item of [bolt.core, bolt.glow]) {
        item.mesh.geometry.dispose();
        item.mesh.material.dispose();
      }
    this.impactMaterial.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
