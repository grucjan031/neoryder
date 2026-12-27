import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';

export interface CoverPoseTuning {
  /** Ugięcie jako ułamek długości nogi (0 = prosta, 1 = biodra na wysokości kostek). */
  poseDrop: number;
  poseLeanDeg: number;
  poseArmsDeg: number;
  /** Wysunięcie przedniej kostki i wysokość tylnego kolana w metrach modelu. */
  poseStanceM: number;
  poseKneeM: number;
  poseHeelDeg: number;
  poseToeM: number;
}

interface Leg {
  thigh: Object3D;
  shin: Object3D;
  foot: Object3D;
  /** Lewa noga idzie w przód, prawa w tył. */
  stance: number;
  ankle: Vector3;
  footWorld: Quaternion;
  flat: Quaternion;
  height: number;
  pole: Vector3;
}

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const forward = new Vector3();
const lateral = new Vector3();
const hip = new Vector3();
const knee = new Vector3();
const world = new Quaternion();
const base = new Quaternion();
const target = new Vector3();
const parent = new Quaternion();
const turn = new Quaternion();
const up = new Vector3(0, 1, 0);

/** Obraca kość o `delta` zadane w przestrzeni świata. */
function rotateWorld(node: Object3D, delta: Quaternion): void {
  node.getWorldQuaternion(world).premultiply(delta);
  setWorld(node, world);
}
function setWorld(node: Object3D, target: Quaternion): void {
  node.parent!.getWorldQuaternion(parent).invert();
  node.quaternion.copy(parent.multiply(target));
  node.updateWorldMatrix(false, true);
}
/** Kieruje odcinek `node` → `end` w stronę punktu `to`. */
function pointAt(node: Object3D, end: Object3D, to: Vector3): void {
  node.getWorldPosition(a);
  end.getWorldPosition(b).sub(a).normalize();
  c.copy(to).sub(a).normalize();
  rotateWorld(node, turn.setFromUnitVectors(b, c));
}

/**
 * Przysiad przy niskiej osłonie, nakładany na pozę z klipu: biodra w dół, stopy na ziemi
 * (kinematyka dwóch kości), tułów w przód, głowa prosto. Zgodny z obniżonymi hurtboxami.
 */
export class CoverPose {
  private readonly saved: { node: Object3D; animated: Quaternion }[];
  private readonly hipsPosition = new Vector3();
  private applied = false;

  private constructor(
    private readonly model: Object3D,
    private readonly hips: Object3D,
    private readonly spine: Object3D,
    private readonly neck: Object3D,
    private readonly arms: Object3D[],
    private readonly legs: Leg[],
  ) {
    this.saved = [
      hips,
      spine,
      neck,
      ...arms,
      ...legs.flatMap(({ thigh, shin, foot }) => [thigh, shin, foot]),
    ].map((node) => ({ node, animated: new Quaternion() }));
  }

  /** null, gdy model nie ma szkieletu humanoida. */
  static of(model: Object3D): CoverPose | null {
    const find = (name: string) => model.getObjectByName(name);
    const hips = find('DEF-hips');
    const spine = find('DEF-spine001');
    const neck = find('DEF-neck');
    const arms = ['L', 'R'].flatMap(
      (side) => find('DEF-upper_arm' + side) ?? [],
    );
    const legs: Leg[] = [];
    for (const [side, stance] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      const thigh = find('DEF-thigh' + side);
      const shin = find('DEF-shin' + side);
      const foot = find('DEF-foot' + side);
      if (thigh && shin && foot)
        legs.push({
          thigh,
          shin,
          foot,
          stance,
          ankle: new Vector3(),
          footWorld: new Quaternion(),
          flat: model
            .getWorldQuaternion(new Quaternion())
            .invert()
            .multiply(foot.getWorldQuaternion(new Quaternion())),
          height: model.worldToLocal(foot.getWorldPosition(new Vector3())).y,
          pole: new Vector3(),
        });
    }
    return hips?.parent && spine && neck && legs.length === 2
      ? new CoverPose(model, hips, spine, neck, arms, legs)
      : null;
  }

  restore(): void {
    if (!this.applied) return;
    this.applied = false;
    for (const { node, animated } of this.saved) node.quaternion.copy(animated);
    this.hips.position.copy(this.hipsPosition);
  }

  apply(amount: number, t: CoverPoseTuning, deferLegs = false): void {
    if (amount <= 0) return;
    this.applied = true;
    for (const { node, animated } of this.saved) animated.copy(node.quaternion);
    this.hipsPosition.copy(this.hips.position);
    this.model.updateWorldMatrix(true, true);
    this.model.getWorldQuaternion(base);
    forward.set(0, 0, 1).applyQuaternion(base);
    lateral.set(1, 0, 0).applyQuaternion(base);
    for (const leg of this.legs) {
      leg.foot.getWorldPosition(leg.ankle);
      leg.foot.getWorldQuaternion(leg.footWorld);
      leg.thigh.getWorldPosition(hip);
      const axis = a.subVectors(leg.ankle, hip).normalize();
      const pole = leg.shin.getWorldPosition(leg.pole).sub(hip);
      pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    }
    const first = this.legs[0]!;
    const legM =
      first.thigh
        .getWorldPosition(a)
        .distanceTo(first.shin.getWorldPosition(b)) +
      b.distanceTo(first.foot.getWorldPosition(c));
    this.hips.getWorldPosition(hip);
    hip.addScaledVector(up, -t.poseDrop * legM * amount);
    this.hips.position.copy(this.hips.parent!.worldToLocal(hip));
    this.hips.updateWorldMatrix(false, true);

    const lean = (t.poseLeanDeg * Math.PI * amount) / 180;
    rotateWorld(this.spine, turn.setFromAxisAngle(lateral, lean));
    rotateWorld(this.neck, turn.setFromAxisAngle(lateral, -lean));
    // Barki leżą na osi obrotu, więc chwyt broni oburącz się nie rozjeżdża.
    turn.setFromAxisAngle(lateral, (-t.poseArmsDeg * Math.PI * amount) / 180);
    for (const arm of this.arms) rotateWorld(arm, turn);
    if (!deferLegs) this.plant(amount, t);
  }

  plant(amount: number, t: CoverPoseTuning): void {
    const floor = this.model.getWorldPosition(a).y;
    const scale = this.model.getWorldScale(a).y;
    for (const leg of this.legs) this.bend(leg, amount, t, floor, scale);
  }

  private bend(
    { thigh, shin, foot, ankle, footWorld, flat, height, stance, pole }: Leg,
    amount: number,
    t: CoverPoseTuning,
    floor: number,
    scale: number,
  ): void {
    thigh.getWorldPosition(hip);
    const upper = hip.distanceTo(shin.getWorldPosition(a));
    const lower = a.distanceTo(foot.getWorldPosition(b));
    const rear = stance < 0;
    const angle = rear ? (t.poseHeelDeg * Math.PI) / 180 : 0;
    const y =
      floor + scale * (height * Math.cos(angle) + t.poseToeM * Math.sin(angle));
    const kneeY = floor + t.poseKneeM * scale;
    // Rzuty uda i goleni wyznaczają cofnięcie kostki w klęku.
    const fullHipY = hip.y - (1 - amount) * t.poseDrop * (upper + lower);
    const offset = rear
      ? Math.sqrt(Math.max(0, upper ** 2 - (fullHipY - kneeY) ** 2)) -
        Math.sqrt(Math.max(0, lower ** 2 - (y - kneeY) ** 2))
      : t.poseStanceM * scale;
    target.copy(hip).addScaledVector(forward, offset);
    target.y = y;
    target.lerp(ankle, 1 - amount * amount * (3 - 2 * amount));
    const reach = Math.min(hip.distanceTo(target), (upper + lower) * 0.999);
    const dir = b.copy(target).sub(hip).normalize();
    // Kolano wychyla się w przód, prostopadle do linii biodro–kostka.
    const bend = c.copy(pole).lerp(forward, amount);
    bend.addScaledVector(dir, -bend.dot(dir)).normalize();
    const along = (upper * upper - lower * lower + reach * reach) / (2 * reach);
    const side = Math.sqrt(Math.max(0, upper * upper - along * along));
    knee.copy(hip).addScaledVector(dir, along).addScaledVector(bend, side);
    pointAt(thigh, shin, knee);
    pointAt(shin, foot, target);
    turn
      .setFromAxisAngle(lateral, angle)
      .multiply(base)
      .multiply(flat)
      .slerp(footWorld, 1 - amount);
    setWorld(foot, turn);
  }
}
