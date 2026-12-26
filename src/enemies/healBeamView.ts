import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Enemy } from './types';
import { tuning } from '../core/tuning';

const green = 0x22d478;
const pale = 0xcaffe0;
/** Punkt wylotu wiązki i zbiornik w układzie modelu (z do przodu). */
const emitterAt = new Vector3(0.27, 1.6, -0.04);
const tankAt = new Vector3(0, 1.3, -0.27);

function flat<T extends Mesh>(mesh: T): T {
  mesh.userData.noOutline = true;
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Wygląd leczenia Sanitariusza: zielony zbiornik z emiterem na plecach (odróżnia go od
 * Truciciela z 20 m), pulsująca wiązka do rannego i pierścień pod leczonym wrogiem.
 * Czysto renderowy: czyta tylko `enemy.current/previous.healBeam`.
 */
export class HealBeamView {
  private static readonly byRoot = new WeakMap<Object3D, HealBeamView>();
  static setHand(root: Object3D, point: Vector3) {
    const view = this.byRoot.get(root);
    if (view) view.origin.copy(point);
  }
  private readonly origin = emitterAt.clone();
  private readonly beam: Mesh;
  private readonly core: Mesh;
  private readonly glow: Mesh;
  private readonly rings: Mesh[] = [];
  private readonly orb: Mesh;
  private readonly hose: Mesh;
  private readonly tank = new Group();
  private readonly geometries: { dispose(): void }[] = [];
  private readonly materials: MeshBasicMaterial[] = [];
  private ageS = 0;
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor(
    private readonly enemy: Enemy,
    private readonly root: Object3D,
    private readonly style: Pick<
      typeof tuning.enemies.enemyMotions,
      'healWidth' | 'healTaper' | 'healOpacity'
    > = tuning.enemies.enemyMotions,
  ) {
    HealBeamView.byRoot.set(root, this);
    const lit = this.material(green, 1);
    const white = this.material(0xe4e9e2, 1);
    const grey = this.material(0x6f7873, 1);
    const beamMaterial = this.material(green, 0.85 * style.healOpacity);
    const coreMaterial = this.material(pale, 0.95 * style.healOpacity);
    const unit = this.geometry(
      new CylinderGeometry(1, style.healTaper, 1, 10, 1, true),
    );
    const sphere = this.geometry(new SphereGeometry(1, 12, 8));
    // Mały biały zbiornik Helixa na łopatkach (ok. 0,25 × 0,45 m) z zielonym okienkiem.
    const body = new Mesh(
      this.geometry(new CylinderGeometry(0.125, 0.125, 0.45, 16)),
      white,
    );
    const cap = this.geometry(new CylinderGeometry(0.13, 0.13, 0.04, 16));
    const top = new Mesh(cap, grey);
    top.position.y = 0.23;
    const bottom = new Mesh(cap, grey);
    bottom.position.y = -0.23;
    const window = new Mesh(
      this.geometry(new BoxGeometry(0.08, 0.26, 0.02)),
      lit,
    );
    window.position.set(0, 0, -0.122);
    this.tank.add(body, top, bottom, window);
    this.tank.position.copy(tankAt);
    // Rurka od zbiornika do emitera na ramieniu.
    const from = new Vector3(0.05, 0.25, 0.02).add(tankAt);
    const hose = (this.hose = new Mesh(
      this.geometry(new CylinderGeometry(0.014, 0.014, 1, 6)),
      grey,
    ));
    const along = emitterAt.clone().sub(from);
    hose.position.copy(from).addScaledVector(along, 0.5);
    hose.quaternion.setFromUnitVectors(this.up, along.clone().normalize());
    hose.scale.y = along.length();
    this.orb = new Mesh(sphere, lit);
    this.orb.scale.setScalar(0.045);
    this.orb.position.copy(emitterAt);
    for (const mesh of [body, top, bottom, window, hose, this.orb]) flat(mesh);
    root.add(this.tank, hose, this.orb);
    this.beam = flat(new Mesh(unit, beamMaterial));
    this.core = flat(new Mesh(unit, coreMaterial));
    this.beam.name = this.core.name = 'healRay';
    this.glow = flat(new Mesh(sphere, beamMaterial));
    const ring = this.geometry(new RingGeometry(0.88, 1, 40));
    for (let i = 0; i < 2; i++) {
      const mesh = flat(new Mesh(ring, this.material(green, 0.9)));
      mesh.rotation.x = -Math.PI / 2;
      this.rings.push(mesh);
    }
    for (const mesh of [this.beam, this.core, this.glow, ...this.rings]) {
      mesh.visible = false;
      root.add(mesh);
    }
  }

  private geometry<T extends { dispose(): void }>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private material(color: number, opacity: number): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.push(material);
    return material;
  }

  render(alpha: number, frameDt: number): void {
    this.ageS += Math.max(0, frameDt);
    const now = this.enemy.current.healBeam;
    const before = this.enemy.previous.healBeam ?? now;
    const active = !!now && this.enemy.current.state !== 'dead';
    const pulse = 0.5 + 0.5 * Math.sin(this.ageS * 14);
    this.orb.scale.setScalar(0.045 * (active ? 1.5 + 0.6 * pulse : 1));
    for (const mesh of [this.beam, this.core, this.glow, ...this.rings])
      mesh.visible = active;
    if (!active || !now || !before) return;
    this.root.updateWorldMatrix(true, false);
    // Cel w układzie modelu wroga (root ma tylko pozycję i obrót wokół Y).
    const chest = this.root.worldToLocal(
      this.a.set(
        before.to.x + (now.to.x - before.to.x) * alpha,
        before.to.y + (now.to.y - before.to.y) * alpha,
        before.to.z + (now.to.z - before.to.z) * alpha,
      ),
    );
    const feet = this.root.worldToLocal(
      this.b.set(
        before.feet.x + (now.feet.x - before.feet.x) * alpha,
        before.feet.y + (now.feet.y - before.feet.y) * alpha,
        before.feet.z + (now.feet.z - before.feet.z) * alpha,
      ),
    );
    const direction = this.c.copy(chest).sub(this.origin);
    const length = direction.length();
    if (length < 1e-4) return;
    direction.divideScalar(length);
    const place = (mesh: Mesh, radius: number) => {
      mesh.position.copy(this.origin).addScaledVector(direction, length / 2);
      mesh.quaternion.setFromUnitVectors(this.up, direction);
      mesh.scale.set(radius, length, radius);
    };
    place(this.beam, (0.1 + 0.05 * pulse) * this.style.healWidth);
    place(this.core, (0.04 + 0.016 * pulse) * this.style.healWidth);
    this.glow.position.copy(chest);
    this.glow.scale.setScalar(0.34 + 0.16 * pulse);
    for (let i = 0; i < this.rings.length; i++) {
      const ring = this.rings[i]!;
      const phase = (this.ageS * 1.4 + i * 0.5) % 1;
      ring.position.set(feet.x, feet.y + 0.04 + phase * 0.5, feet.z);
      ring.scale.setScalar(0.7 + 0.4 * (1 - phase));
      (ring.material as MeshBasicMaterial).opacity = 0.9 * (1 - phase);
    }
  }

  dispose(): void {
    HealBeamView.byRoot.delete(this.root);
    this.tank.removeFromParent();
    this.hose.removeFromParent();
    for (const mesh of [
      this.orb,
      this.beam,
      this.core,
      this.glow,
      ...this.rings,
    ])
      mesh.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
