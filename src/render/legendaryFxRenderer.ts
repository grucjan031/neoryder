import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { EntityId, EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { markGlow } from './fppMaterials';

const UP = new Vector3(0, 1, 0);

interface Beam {
  readonly core: Mesh<CylinderGeometry, MeshBasicMaterial>;
  readonly glow: Mesh<CylinderGeometry, MeshBasicMaterial>;
  lifeS: number;
}

interface Hole {
  id: EntityId;
  readonly group: Group;
  readonly ring: Mesh<TorusGeometry, MeshBasicMaterial>;
  readonly outerRing: Mesh<TorusGeometry, MeshBasicMaterial>;
  readonly points: Points<BufferGeometry, PointsMaterial>;
  readonly seeds: Float32Array;
  radiusM: number;
  ageS: number;
  closingS: number;
  closing: boolean;
}

function glowMaterial(color: string): MeshBasicMaterial {
  const material = new MeshBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    side: DoubleSide,
    fog: false,
  });
  material.userData.bloom = true;
  return material;
}

/**
 * Kosmetyka legendarnych broni (Klaser): wiązki Halnego do głów (`head_beam`) i osobliwość
 * Grawitona (`singularity_opened` / `singularity_closed`): czarna kula z ciepło-białym pierścieniem
 * akrecji, delikatnym zniekształceniem i cząsteczkami ściąganymi do środka. Logika (obrażenia,
 * wciąganie) jest w symulacji — tu tylko obraz. Zegar z `advance(dt)`.
 */
export class LegendaryFxRenderer {
  readonly root = new Group();
  private readonly beams: Beam[] = [];
  private readonly holes: Hole[] = [];
  private readonly offs: (() => void)[] = [];
  private readonly beamGeometry = new CylinderGeometry(1, 1, 1, 6, 1, true);
  private readonly sphereGeometry = new SphereGeometry(1, 24, 16);
  private readonly sphereMaterial = new MeshBasicMaterial({
    color: '#000000',
    fog: false,
  });
  private readonly lensMaterial = new MeshBasicMaterial({
    color: '#0b0d12',
    transparent: true,
    opacity: tuning.legendary.singularity.lensOpacity,
    depthWrite: false,
    side: DoubleSide,
    fog: false,
  });

  constructor(bus: EventBus) {
    this.offs.push(
      bus.on('head_beam', ({ from, to }) => {
        for (const end of to) this.showBeam(from, end);
      }),
      bus.on('singularity_opened', ({ id, point, radiusM }) =>
        this.openHole(id, point, radiusM),
      ),
      bus.on('singularity_closed', ({ id }) => {
        const hole = this.holes.find((entry) => entry.id === id);
        if (hole) {
          hole.closing = true;
          hole.closingS = tuning.legendary.singularity.closeS;
        }
      }),
    );
  }

  get activeBeams(): number {
    return this.beams.filter((beam) => beam.core.visible).length;
  }

  get activeHoles(): number {
    return this.holes.length;
  }

  /** Wiązki powstają przy pierwszym użyciu, żeby scena bez Halnego nie płaciła za siatki. */
  private createBeam(): Beam {
    const cfg = tuning.legendary.headBeam;
    const core = new Mesh(this.beamGeometry, glowMaterial(cfg.coreColor));
    const glow = new Mesh(this.beamGeometry, glowMaterial(cfg.glowColor));
    core.visible = glow.visible = false;
    core.renderOrder = glow.renderOrder = 7;
    this.root.add(glow, core);
    markGlow(glow);
    markGlow(core);
    const beam = { core, glow, lifeS: 0 };
    this.beams.push(beam);
    return beam;
  }

  private showBeam(
    from: { x: number; y: number; z: number },
    to: { x: number; y: number; z: number },
  ): void {
    const cfg = tuning.legendary.headBeam;
    const beam =
      this.beams.find((entry) => !entry.core.visible) ??
      (this.beams.length < cfg.maxBeams
        ? this.createBeam()
        : this.beams.reduce((a, b) => (a.lifeS < b.lifeS ? a : b)));
    const start = new Vector3(from.x, from.y, from.z);
    const end = new Vector3(to.x, to.y, to.z);
    const length = Math.max(0.01, start.distanceTo(end));
    const quaternion = new Quaternion().setFromUnitVectors(
      UP,
      end.clone().sub(start).normalize(),
    );
    const mid = start.clone().add(end).multiplyScalar(0.5);
    for (const [mesh, width] of [
      [beam.core, cfg.widthM],
      [beam.glow, cfg.widthM * cfg.glowScale],
    ] as const) {
      mesh.position.copy(mid);
      mesh.quaternion.copy(quaternion);
      mesh.scale.set(width, length, width);
      mesh.visible = true;
    }
    beam.lifeS = cfg.lifeS;
  }

  private openHole(
    id: EntityId,
    point: { x: number; y: number; z: number },
    radiusM: number,
  ): void {
    const cfg = tuning.legendary.singularity;
    if (this.holes.length >= cfg.maxActive) this.removeHole(this.holes[0]!);
    const group = new Group();
    group.position.set(point.x, point.y + 0.6, point.z);
    const sphere = new Mesh(this.sphereGeometry, this.sphereMaterial);
    sphere.scale.setScalar(cfg.sphereRadiusM);
    const lens = new Mesh(this.sphereGeometry, this.lensMaterial);
    lens.scale.setScalar(cfg.sphereRadiusM * cfg.lensRadiusScale);
    const ring = new Mesh(
      new TorusGeometry(
        cfg.sphereRadiusM * cfg.ringRadiusScale,
        cfg.ringTubeM,
        8,
        48,
      ),
      glowMaterial(cfg.ringColor),
    );
    const outerRing = new Mesh(
      new TorusGeometry(
        cfg.sphereRadiusM * cfg.ringRadiusScale * 1.35,
        cfg.ringTubeM * 0.6,
        8,
        48,
      ),
      glowMaterial(cfg.outerRingColor),
    );
    ring.material.opacity = outerRing.material.opacity = 0.95;
    ring.rotation.x = outerRing.rotation.x = cfg.ringTiltRad;
    ring.renderOrder = outerRing.renderOrder = 7;
    const seeds = new Float32Array(cfg.particleCount * 3);
    for (let i = 0; i < cfg.particleCount; i += 1) {
      // Deterministyczny rozkład (kosmetyka): faza cyklu, kąt początkowy, wysokość.
      seeds[i * 3] = (i * 0.61803398875) % 1;
      seeds[i * 3 + 1] = ((i * 2.399963) % (Math.PI * 2)) + 0;
      seeds[i * 3 + 2] = Math.sin(i * 12.9898) * 0.5;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(cfg.particleCount * 3), 3),
    );
    const material = new PointsMaterial({
      color: cfg.particleColor,
      size: cfg.particleSizeM,
      transparent: true,
      opacity: 0.9,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    material.userData.bloom = true;
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    group.add(lens, sphere, ring, outerRing, points);
    markGlow(group);
    this.root.add(group);
    const hole: Hole = {
      id,
      group,
      ring,
      outerRing,
      points,
      seeds,
      radiusM,
      ageS: 0,
      closingS: 0,
      closing: false,
    };
    this.holes.push(hole);
    this.updateHole(hole, 0);
  }

  private updateHole(hole: Hole, dt: number): void {
    const cfg = tuning.legendary.singularity;
    hole.ageS += dt;
    hole.ring.rotation.z += cfg.ringSpinRadPerS * dt;
    hole.outerRing.rotation.z -= cfg.ringSpinRadPerS * 0.6 * dt;
    const positions = hole.points.geometry.getAttribute(
      'position',
    ) as BufferAttribute;
    const radius = Math.min(hole.radiusM, 12);
    for (let i = 0; i < cfg.particleCount; i += 1) {
      const phase = (hole.seeds[i * 3]! + hole.ageS / cfg.particleCycleS) % 1;
      // Cząsteczka spiralnie opada od krawędzi pola do środka i przyspiesza.
      const r = radius * (1 - phase) ** 1.6 + cfg.sphereRadiusM;
      const angle =
        hole.seeds[i * 3 + 1]! +
        hole.ageS * cfg.particleSwirlRadPerS * (1 + phase * 3);
      positions.setXYZ(
        i,
        Math.cos(angle) * r,
        hole.seeds[i * 3 + 2]! * r * 0.35,
        Math.sin(angle) * r,
      );
    }
    positions.needsUpdate = true;
    const scale = hole.closing
      ? Math.max(0, hole.closingS / cfg.closeS)
      : Math.min(1, hole.ageS / 0.25);
    hole.group.scale.setScalar(Math.max(0.001, scale));
  }

  advance(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const cfg = tuning.legendary.headBeam;
    for (const beam of this.beams) {
      if (!beam.core.visible) continue;
      beam.lifeS = Math.max(0, beam.lifeS - dt);
      const fade = beam.lifeS / cfg.lifeS;
      beam.core.material.opacity = fade;
      beam.glow.material.opacity = fade * 0.45;
      if (beam.lifeS <= 0) beam.core.visible = beam.glow.visible = false;
    }
    for (let i = this.holes.length - 1; i >= 0; i -= 1) {
      const hole = this.holes[i]!;
      if (hole.closing) hole.closingS -= dt;
      this.updateHole(hole, dt);
      if (hole.closing && hole.closingS <= 0) this.removeHole(hole);
    }
  }

  private removeHole(hole: Hole): void {
    hole.group.removeFromParent();
    hole.ring.geometry.dispose();
    hole.ring.material.dispose();
    hole.outerRing.geometry.dispose();
    hole.outerRing.material.dispose();
    hole.points.geometry.dispose();
    hole.points.material.dispose();
    this.holes.splice(this.holes.indexOf(hole), 1);
  }

  dispose(): void {
    for (const off of this.offs.splice(0)) off();
    for (const hole of [...this.holes]) this.removeHole(hole);
    for (const beam of this.beams) {
      beam.core.material.dispose();
      beam.glow.material.dispose();
    }
    this.beamGeometry.dispose();
    this.sphereGeometry.dispose();
    this.sphereMaterial.dispose();
    this.lensMaterial.dispose();
    this.root.removeFromParent();
    this.root.clear();
  }
}
