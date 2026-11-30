import {
  AdditiveBlending,
  BufferGeometry,
  ConeGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PointLight,
  Points,
  PointsMaterial,
} from 'three';

/** Łuna pod podłogą trzeciej windy, widoczna od chwili zerwania hamulca. */
export class IdaGlowView {
  readonly root = new Group();
  // Łuna ma bić z dołu szybu: słup kończy się pod pokładem, a światło jest krótkie,
  // żeby kamera na platformie nie stała w poświacie (kadr zalany magentą).
  private readonly light = new PointLight(0xff00ae, 0, 14);
  private readonly shaft = new Mesh(
    new ConeGeometry(3, 1, 24, 1, true),
    new MeshBasicMaterial({
      color: 0xff00aa,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
    }),
  );
  private readonly dust = new Points(
    new BufferGeometry(),
    new PointsMaterial({
      color: 0xff42cc,
      size: 0.12,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  private time = 0;
  constructor(
    x: number,
    z: number,
    private readonly shaftBottom: number,
  ) {
    this.root.position.set(x, 0, z);
    this.shaft.visible = this.dust.visible = false;
    this.shaft.rotation.z = Math.PI;
    this.light.position.y = -3.5;
    const positions = Array.from({ length: 90 }, (_, i) => [
      Math.sin(i * 2.4) * 3,
      -(i % 30),
      Math.cos(i * 2.4) * 3,
    ]).flat();
    this.dust.geometry.setAttribute(
      'position',
      new Float32BufferAttribute(positions, 3),
    );
    this.root.add(this.light, this.shaft, this.dust);
  }
  update(y: number, active: boolean, dt: number) {
    this.shaft.visible = this.dust.visible = active;
    if (!active) {
      this.light.intensity = 0;
      this.time = 0;
      return;
    }
    this.time += dt;
    this.root.position.y = y;
    const top = y - 1.5;
    const height = Math.max(1, top - this.shaftBottom);
    this.shaft.scale.y = height;
    this.shaft.position.y = this.shaftBottom + height / 2 - y;
    const gain = Math.min(1, this.time);
    this.light.intensity = 6 * gain;
    this.shaft.material.opacity =
      gain * (0.1 + 0.035 * Math.sin(Math.PI * this.time));
    const pos = this.dust.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++)
      pos.setY(i, -31.5 + ((i + this.time * 1.6) % 30));
    pos.needsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    this.dust.geometry.dispose();
    this.dust.material.dispose();
    this.shaft.geometry.dispose();
    this.shaft.material.dispose();
    this.light.dispose();
  }
}
