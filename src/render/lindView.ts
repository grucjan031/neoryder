import {
  AdditiveBlending,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import type { Boss } from '../enemies/boss';

/** Wspólna dla areny i misji oprawa Akordu. Geometrie są tworzone raz na widok. */
export class LindView {
  readonly root = new Group();
  private readonly red = new MeshBasicMaterial({
    color: 0xff3037,
    toneMapped: false,
    transparent: true,
    opacity: 0.8,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  private readonly charge = new Mesh(new SphereGeometry(0.09, 10, 8), this.red);
  private readonly beam = new Mesh(
    new CylinderGeometry(0.026, 0.015, 1, 8),
    this.red,
  );
  private readonly shield = new Mesh(
    new SphereGeometry(1, 24, 12, (-Math.PI * 5) / 6, (Math.PI * 2) / 3),
    this.red.clone(),
  );
  private readonly wave: Mesh<RingGeometry, MeshBasicMaterial>;
  private readonly sparks = new LineSegments(
    new BufferGeometry().setFromPoints([
      new Vector3(0.12, 1.65, 0.03),
      new Vector3(0.27, 1.76, 0.11),
      new Vector3(0.27, 1.76, 0.11),
      new Vector3(0.24, 1.82, 0.08),
      new Vector3(0.24, 1.82, 0.08),
      new Vector3(0.4, 1.89, 0.16),
      new Vector3(-0.25, 1.1, 0.1),
      new Vector3(-0.4, 1.25, 0.2),
      new Vector3(-0.4, 1.25, 0.2),
      new Vector3(-0.55, 1.15, 0.23),
    ]),
    new LineBasicMaterial({ color: 0xff383b, toneMapped: false }),
  );
  private readonly end = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  constructor(private readonly boss: Boss) {
    const push = boss.definition
      .boss!.phases.flatMap((p) => p.patterns)
      .find((p) => p.kind === 'push');
    const angle = ((push?.coneDeg ?? 0) * Math.PI) / 180;
    this.wave = new Mesh(
      new RingGeometry(0.87, 1, 30, 1, (Math.PI - angle) / 2, angle),
      this.red,
    );
    this.root.add(this.charge, this.beam, this.shield, this.wave, this.sparks);
    this.root.traverse((node) => {
      node.userData.noOutline = true;
    });
    this.shield.scale.set(1.1, 1.25, 1);
    this.shield.rotation.y = Math.PI;
    this.shield.material.opacity = 0.28;
    this.shield.position.y = 1.05;
    this.wave.rotation.x = Math.PI / 2;
    this.wave.position.y = 0.7;
  }
  update(model: Object3D) {
    const s = this.boss.current;
    const charging = s.state === 'telegraph';
    this.root.rotation.y = s.yaw - this.root.parent!.rotation.y;
    const hand =
      model.getObjectByName('DEF-handL') ?? model.getObjectByName('hand_L');
    if (hand)
      this.root.worldToLocal(hand.getWorldPosition(this.charge.position));
    const jitter =
      s.state === 'stunned' ? Math.abs(Math.sin(s.stateTimeS * 37)) : 0;
    this.sparks.visible = jitter > 0.45;
    this.sparks.scale.x = Math.sin(s.stateTimeS * 42) > 0 ? 1 : -1;
    this.sparks.rotation.y = 0.45 * jitter;
    this.charge.visible = charging || jitter > 0.3;
    this.charge.scale.setScalar(
      charging
        ? 0.4 + (2 * s.stateTimeS) / (s.attack?.telegraphS ?? 1)
        : 2 * jitter,
    );
    this.shield.visible = s.shieldUp === true;
    this.beam.visible = charging && s.attack?.kind === 'grab' && !!s.aim;
    if (this.beam.visible && s.aim) {
      this.root.worldToLocal(this.end.copy(s.aim));
      this.beam.position.copy(this.charge.position).lerp(this.end, 0.5);
      this.end.sub(this.charge.position);
      this.beam.scale.y = this.end.length();
      this.beam.quaternion.setFromUnitVectors(this.up, this.end.normalize());
    }
    this.wave.visible = s.attack?.kind === 'push' && s.state === 'swing';
    if (this.wave.visible) {
      const pattern = this.boss.currentPattern;
      this.wave.rotation.set(Math.PI / 2, this.boss.castYaw - s.yaw, 0, 'YXZ');
      if (pattern?.kind === 'push')
        this.wave.scale.setScalar(
          Math.max(
            0.1,
            (s.stateTimeS / this.boss.definition.swingActiveS) * pattern.rangeM,
          ),
        );
    }
    const implant = model.getObjectByName('temple_implant');
    if (implant) implant.visible = s.state !== 'dead';
  }
  dispose() {
    for (const mesh of [this.charge, this.beam, this.wave, this.shield])
      mesh.geometry.dispose();
    this.red.dispose();
    this.shield.material.dispose();
    this.sparks.geometry.dispose();
    this.sparks.material.dispose();
  }
}
