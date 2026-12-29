import {
  AdditiveBlending,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  Vector3,
} from 'three';
import type { Tripwire } from '../combat/weapons/projectiles';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';
import { palette } from './palette';

export class TripwireView {
  readonly root = new Group();
  private readonly axis = new Vector3(0, 1, 0);
  private readonly delta = new Vector3();
  private readonly pose = new Object3D();
  private readonly pin = new IcosahedronGeometry(1, 1);
  private readonly line = new CylinderGeometry(1, 1, 1, 8);
  private readonly core = new MeshBasicMaterial({
    color: '#e4ffff',
    toneMapped: false,
  });
  private readonly aura = new MeshBasicMaterial({
    color: palette.cyan,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  });
  private readonly capacity = tuning.weapons.maxTripwires;
  private readonly points = new InstancedMesh(
    this.pin,
    this.core,
    this.capacity * 3 + 1,
  );
  private readonly halos = new InstancedMesh(
    this.pin,
    this.aura,
    this.capacity * 3 + 1,
  );
  private readonly beams = new InstancedMesh(
    this.line,
    this.core,
    this.capacity,
  );
  private readonly glows = new InstancedMesh(
    this.line,
    this.aura,
    this.capacity,
  );
  private readonly meshes = [this.points, this.halos, this.beams, this.glows];

  constructor() {
    for (const mesh of this.meshes) {
      mesh.userData.noOutline = true;
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
  }

  private anchor(at: Vec3, size: number) {
    const p = this.pose;
    p.position.copy(at);
    p.scale.setScalar(size);
    p.updateMatrix();
    this.points.setMatrixAt(this.points.count++, p.matrix);
    p.scale.multiplyScalar(2);
    p.updateMatrix();
    this.halos.setMatrixAt(this.halos.count++, p.matrix);
  }

  render(wires: readonly Tripwire[]) {
    const t = tuning.weapons.wireView;
    for (const mesh of this.meshes) mesh.count = 0;
    for (const wire of wires) {
      const { from, to, remainingS } = wire;
      const strength =
        Math.min(1, remainingS / t.fadeS) * (1 + wire.flashS / t.rippleS);
      const phase = remainingS / t.rippleS;
      const size = t.anchorM * strength;
      this.anchor(
        from,
        to ? size : size * (1.3 + 0.3 * Math.cos(phase * Math.PI)),
      );
      if (!to) continue;
      this.anchor(to, size);
      this.delta.subVectors(to, from);
      const p = this.pose;
      p.position.copy(from).lerp(to, phase % 1);
      this.anchor(p.position, size * 0.6);
      p.position.copy(from).lerp(to, 0.5);
      const radius = t.radiusM * strength;
      p.scale.set(radius, this.delta.length(), radius);
      p.quaternion.setFromUnitVectors(this.axis, this.delta.normalize());
      p.updateMatrix();
      this.beams.setMatrixAt(this.beams.count++, p.matrix);
      p.scale.x = p.scale.z = radius * 4;
      p.updateMatrix();
      this.glows.setMatrixAt(this.glows.count++, p.matrix);
    }
    for (const mesh of this.meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const mesh of this.meshes) mesh.dispose();
    this.core.dispose();
    this.aura.dispose();
    this.line.dispose();
    this.pin.dispose();
    this.root.removeFromParent();
  }
}
