import { Quaternion, Vector3, type Object3D } from 'three';
import { tuning } from '../../core/tuning';
import {
  Motion,
  smooth,
  rad,
  footSwing,
  footTravel,
  runSupport,
  swingHeight,
} from './motion';

const up = new Vector3(0, 1, 0),
  right = new Vector3(1, 0, 0);
const down = new Vector3(0, -1, 0);
const axis = new Vector3(),
  pole = new Vector3(),
  joint = new Vector3(),
  offset = new Vector3(),
  landing = new Vector3(),
  lateral = new Vector3();
const rotation = new Quaternion(),
  bend = new Quaternion(),
  inverse = new Quaternion();
const anchorHip = new Quaternion(),
  originalThigh = new Quaternion(),
  originalShin = new Quaternion(),
  originalFoot = new Quaternion(),
  originalToe = new Quaternion();

/** Rama kości skierowanej pionowo w dół, z zachowaniem skrętu z pozy wiązania. */
function vertical(bone: Object3D, child: Object3D) {
  const q = bone.getWorldQuaternion(new Quaternion());
  axis.copy(child.position).normalize().applyQuaternion(q);
  return q.premultiply(rotation.setFromUnitVectors(axis, down));
}

/** Kinematyka w metrach modelu, z osiami świata i początkiem u stóp. */
export class Leg {
  private readonly thigh: Object3D;
  private readonly shin: Object3D;
  private readonly foot: Object3D;
  private readonly toe: Object3D;
  private readonly upper: Quaternion;
  private readonly lower: Quaternion;
  private readonly flat: Quaternion;
  private readonly toeRest: Quaternion;
  /** Odległość kostki od podstawy palców i jej nachylenie w płaskiej stopie. */
  private readonly sole: number;
  private readonly arch: number;
  private readonly hip = new Vector3();
  private readonly target = new Vector3();
  private readonly orientation = new Quaternion();
  private readonly stance = new Vector3();
  private readonly stanceRotation = new Quaternion();
  private readonly last = new Vector3();
  private readonly lastRotation = new Quaternion();
  private wasMoving = false;
  private settling = false;
  private yaw = 0;
  private readonly start = new Vector3();
  private launchTime = Infinity;
  private push = false;
  private readonly plant = new Vector3();
  private planted = false;
  private heelOff = 0;
  constructor(
    model: Object3D,
    private readonly side: number,
  ) {
    const suffix = side > 0 ? 'L' : 'R';
    this.thigh = model.getObjectByName('DEF-thigh' + suffix)!;
    this.shin = model.getObjectByName('DEF-shin' + suffix)!;
    this.foot = model.getObjectByName('DEF-foot' + suffix)!;
    this.toe = model.getObjectByName('DEF-toe' + suffix)!;
    this.upper = vertical(this.thigh, this.shin);
    this.lower = vertical(this.shin, this.foot);
    this.flat = this.foot.getWorldQuaternion(new Quaternion());
    this.toeRest = this.toe.quaternion.clone();
    axis.copy(this.toe.position).applyQuaternion(this.flat);
    this.sole = Math.hypot(axis.y, axis.z);
    this.arch = Math.atan2(-axis.y, axis.z);
  }
  reset() {
    this.wasMoving = this.settling = false;
    this.launchTime = Infinity;
  }

  /** Przy wypadzie lewa noga przejmuje ciężar. Punkt kontaktu jest w świecie,
   * niezależnie od drogi skróconej przez kontroler kolizji. */
  plantLunge(
    swing: boolean,
    moving: boolean,
    weight: number,
    scale: number,
    yaw: number,
    floor: number,
    charge = false,
  ) {
    if (weight <= 0) {
      this.planted = false;
      return;
    }
    if (!this.planted) {
      if (!swing || !moving) return;
      this.foot.getWorldPosition(this.plant);
      this.plant.y =
        floor +
        (tuning.enemies.directionalGait.ankleHeightM +
          (charge ? tuning.enemies.directionalGait.chargeSoleM : 0)) *
          scale;
      this.orientation.setFromAxisAngle(up, yaw).multiply(this.flat);
      this.yaw = yaw;
      this.planted = true;
    }
    if (charge) {
      // Przeniesienie stopy po odbiciu odbywa się w świecie, bez zapadania
      // się kostki przy przenikaniu z niskiej pozycji startowej.
      this.foot.getWorldPosition(offset);
      offset.lerp(this.plant, weight);
      offset.y = Math.max(
        this.plant.y +
          (tuning.enemies.directionalGait.chargeLiftM *
            Math.sin(Math.PI * weight)) /
            2,
        offset.y,
      );
      this.thigh.getWorldPosition(this.hip);
      this.target.subVectors(offset, this.hip).multiplyScalar(1 / scale);
      const t = tuning.enemies.directionalGait;
      this.target.clampLength(0, t.legLengthM * t.reachFraction);
      this.orientation.slerp(
        rotation.setFromAxisAngle(up, yaw).multiply(this.flat),
        weight,
      );
      this.hip.setScalar(0);
      this.solve(this.thigh.parent!.getWorldQuaternion(anchorHip), 0);
      return;
    }
    this.thigh.getWorldPosition(this.hip);
    this.target.subVectors(this.plant, this.hip).multiplyScalar(1 / scale);
    this.hip.setScalar(0);
    // Po wyczerpaniu zasięgu odrywamy stopę zamiast rozciągać kości.
    const reach = this.shin.position.length() + this.foot.position.length();
    this.target.clampLength(0, reach);
    originalThigh.copy(this.thigh.quaternion);
    originalShin.copy(this.shin.quaternion);
    originalFoot.copy(this.foot.quaternion);
    originalToe.copy(this.toe.quaternion);
    this.solve(this.thigh.parent!.getWorldQuaternion(anchorHip), 0);
    this.thigh.quaternion.slerp(originalThigh, 1 - weight);
    this.shin.quaternion.slerp(originalShin, 1 - weight);
    this.foot.quaternion.slerp(originalFoot, 1 - weight);
    this.toe.quaternion.slerp(originalToe, 1 - weight);
  }
  // Przenikanie z warty miesza także nogi. Odtwórz pierwszy podpór
  // po przenikaniu, z ostatniej pozycji stopy w świecie.
  launch(m: Motion, scale: number, run: boolean, root: Vector3, dt: number) {
    if (!m.moving) {
      this.foot.getWorldPosition(this.start);
      if (m.turning && m.jog > 0 && !m.charge) {
        const t = tuning.enemies.directionalGait;
        const floor = root.y + (t.ankleHeightM + t.runSoleM) * scale;
        if (this.start.y < floor) {
          this.start.y = floor;
          this.foot.getWorldQuaternion(this.orientation);
          this.thigh.getWorldPosition(this.hip);
          this.target
            .subVectors(this.start, this.hip)
            .multiplyScalar(1 / scale);
          this.hip.setScalar(0);
          this.solve(this.thigh.parent!.getWorldQuaternion(anchorHip), 0);
        }
      }
      this.launchTime = 0;
      this.push = Math.cos(m.footPhase(this.side) * 2 * Math.PI) > 0;
      return;
    }
    const duration = tuning.enemies.enemyMotions.guardFadeS;
    if (!run || m.charge) this.launchTime = Infinity;
    if (this.launchTime >= duration) return;
    this.launchTime += dt;
    const t = tuning.enemies.directionalGait;
    const delay = this.push ? t.runPushFraction : 0;
    const progress = Math.min(1, this.launchTime / duration);
    const u = Math.max(0, (progress - delay) / (1 - delay));
    offset.copy(this.last).multiplyScalar(scale).add(root);
    this.foot
      .getWorldQuaternion(this.orientation)
      .slerp(this.lastRotation, smooth(u));
    this.target.copy(this.start).lerp(offset, smooth(u));
    this.target.y =
      Math.max(this.target.y, root.y + (t.ankleHeightM + t.runSoleM) * scale) +
      Math.sin(Math.PI * u) ** 2 * t.runStartLiftM * scale;
    this.thigh.getWorldPosition(this.hip);
    this.target
      .sub(this.hip)
      .multiplyScalar(1 / scale)
      .clampLength(0, t.legLengthM * t.reachFraction);
    this.hip.setScalar(0);
    this.solve(this.thigh.parent!.getWorldQuaternion(anchorHip), 0);
  }

  /** Zapamiętaj rozstaw w pozie spoczynkowej przed nałożeniem kroku. */
  rest(hips: Vector3, q: Quaternion, guard = false) {
    const stance = guard ? this.target : this.stance;
    const orientation = guard ? this.orientation : this.stanceRotation;
    rotation.copy(q);
    stance
      .copy(hips)
      .add(offset.copy(this.thigh.position).applyQuaternion(rotation));
    rotation.multiply(this.thigh.quaternion);
    stance.add(offset.copy(this.shin.position).applyQuaternion(rotation));
    rotation.multiply(this.shin.quaternion);
    stance.add(offset.copy(this.foot.position).applyQuaternion(rotation));
    orientation.copy(rotation).multiply(this.foot.quaternion);
  }

  plan(
    m: Motion,
    hips: Vector3,
    q: Quaternion,
    scale: number,
    guard = false,
    rigScale = scale,
  ) {
    const t = tuning.enemies.directionalGait;
    this.hip.copy(this.thigh.position).applyQuaternion(q).add(hips);
    this.yaw = m.footYaw(this.side);
    rotation.setFromAxisAngle(up, this.yaw);
    if (!guard) {
      this.target.copy(this.stance);
      this.orientation.copy(this.stanceRotation);
    }
    this.target.applyQuaternion(rotation);
    this.orientation.premultiply(rotation);
    /** Udział biegu; w chodzie miednica idzie za każdą nogą. */
    let running = 0;
    let support = { pull: 1, descent: 0, contact: 0 };
    let trailing = false;
    this.heelOff = 0;
    if (m.moving) {
      this.settling = false;
      const phase = m.footPhase(this.side);
      const swing = footSwing(phase, m.jog, m.charge);
      // Podczas podparcia pochodna po dystansie wynosi dokładnie -1.
      const run = m.charge ? 0 : m.jog;
      running = run * smooth(m.weight);
      const stride =
        m.stride / (run ? scale + (rigScale - scale) * run : scale);
      const along =
        footTravel(phase, swing, m.charge, stride, m.direction) * stride;
      const height = swingHeight(swing, m.charge);
      const lift = m.charge
        ? t.chargeLiftM
        : t.walkLiftM + (t.jogLiftM - t.walkLiftM) * m.jog;
      const width = t.stanceM * this.side;
      offset.set(
        width * Math.cos(this.yaw) + along * Math.sin(m.travel),
        t.ankleHeightM +
          height * lift +
          (m.charge ? t.chargeSoleM : run * t.runSoleM),
        -width * Math.sin(this.yaw) + along * Math.cos(m.travel),
      );
      this.target.lerp(offset, smooth(m.weight));
      const heel = m.charge
        ? t.chargeHeelDeg * (1 - smooth(swing.u))
        : t.toeDownDeg +
          (t.runHeelDeg * (1 - smooth(swing.u)) - t.toeDownDeg) * run;
      rotation
        .multiply(bend.setFromAxisAngle(right, height * height * heel * rad))
        .multiply(this.flat);
      this.orientation.slerp(rotation, smooth(m.weight));
      if (running) {
        trailing = phase < 0.5;
        support = runSupport(phase, swing);
        // Miejsce najbliższego lądowania względem korzenia.
        const reach = support.contact * stride;
        landing.set(
          width * Math.cos(this.yaw) + reach * Math.sin(m.travel),
          t.ankleHeightM + run * t.runSoleM,
          -width * Math.sin(this.yaw) + reach * Math.cos(m.travel),
        );
      }
    } else {
      if (this.wasMoving) this.settling = true;
      const u = m.turnProgress(this.side);
      if (this.settling) {
        this.target.lerp(this.last, 1 - smooth(u));
        this.orientation.slerp(this.lastRotation, 1 - smooth(u));
        if (u === 1) this.settling = false;
      }
      this.target.y += Math.sin(Math.PI * u) ** 2 * t.turnLiftM;
    }
    this.wasMoving = m.moving;
    const length =
      ((this.shin.position.length() + this.foot.position.length()) *
        t.reachFraction) /
      (m.moving && !m.charge
        ? 1 + m.jog * Math.max(0, rigScale / scale - 1)
        : 1);
    const missing = this.missing(this.target, length);
    if (!running) {
      if (m.moving) this.remember();
      return missing;
    }
    const { pull, descent } = support;
    const ahead = descent && descent * this.missing(landing, length);
    const drop =
      missing + (Math.max(missing * pull, ahead) - missing) * running;
    this.shorten(m, length, missing - drop, drop, trailing);
    this.remember();
    return drop;
  }
  private remember() {
    this.last.copy(this.target);
    this.lastRotation.copy(this.orientation);
  }

  /** O ile trzeba obniżyć biodro, żeby noga długości `length` sięgnęła do `foot`. */
  private missing(foot: Vector3, length: number) {
    const horizontal = (this.hip.x - foot.x) ** 2 + (this.hip.z - foot.z) ** 2;
    return Math.max(
      0,
      this.hip.y -
        foot.y -
        Math.sqrt(Math.max(0, length * length - horizontal)),
    );
  }

  /** Miednica nie schodzi za nogą, więc brakujący zasięg oddaje stopa: z tyłu
   * unosi się pięta nad palcami, z przodu stopa dotyka ziemi chwilę później. */
  private shorten(
    m: Motion,
    length: number,
    rise: number,
    drop: number,
    trailing: boolean,
  ) {
    if (rise <= 0) return;
    const t = tuning.enemies.directionalGait;
    this.target.y += rise;
    const facing = Math.cos(m.travel - this.yaw);
    if (trailing && facing > 0) {
      // Kostka krąży nad podstawą palców, która zostaje w miejscu.
      const height =
        Math.sin(this.arch) + (rise * t.runHeelOffShare) / this.sole;
      this.heelOff =
        Math.min(
          t.runHeelOffDeg * rad,
          Math.asin(Math.min(1, height)) - this.arch,
        ) * facing;
      const slide =
        this.sole * (Math.cos(this.arch) - Math.cos(this.arch + this.heelOff));
      this.target.x += slide * Math.sin(this.yaw);
      this.target.z += slide * Math.cos(this.yaw);
      this.orientation.premultiply(this.heelTurn(this.heelOff));
    }
    // Stopa poza zasięgiem w poziomie: bez tego kolano prostuje się w drugą stronę.
    axis.copy(this.hip);
    axis.y -= drop;
    this.target.sub(axis).clampLength(0, length).add(axis);
  }
  private heelTurn(angle: number) {
    lateral.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    return bend.setFromAxisAngle(lateral, angle);
  }

  /** Wysunięcie stopy w kierunku `dir` względem biodra, po `plan`. */
  along(dir: Vector3) {
    return offset.subVectors(this.target, this.hip).dot(dir);
  }

  /** Krok łapiący równowagę: przesuwa zaplanowaną stopę i zwraca brakujący zasięg. */
  catchStep(dir: Vector3, reach: number, lift: number) {
    this.target.addScaledVector(dir, reach);
    this.target.y += lift;
    const length =
      (this.shin.position.length() + this.foot.position.length()) *
      tuning.enemies.directionalGait.reachFraction;
    const horizontal =
      (this.hip.x - this.target.x) ** 2 + (this.hip.z - this.target.z) ** 2;
    return Math.max(
      0,
      this.hip.y -
        this.target.y -
        Math.sqrt(Math.max(0, length * length - horizontal)),
    );
  }

  solve(q: Quaternion, drop: number) {
    this.hip.y -= drop;
    axis.subVectors(this.target, this.hip);
    const reach = axis.length(),
      a = this.shin.position.length(),
      b = this.foot.position.length();
    axis.normalize();
    pole.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const along = (a * a - b * b + reach * reach) / (2 * reach);
    joint
      .copy(axis)
      .multiplyScalar(along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    rotation.setFromAxisAngle(up, this.yaw);
    bend
      .setFromUnitVectors(down, offset.copy(joint).normalize())
      .multiply(rotation)
      .multiply(this.upper);
    this.thigh.quaternion.copy(inverse.copy(q).invert()).multiply(bend);
    inverse.copy(bend).invert();
    axis.multiplyScalar(reach).sub(joint).normalize();
    bend.setFromUnitVectors(down, axis).multiply(rotation).multiply(this.lower);
    this.shin.quaternion.copy(inverse).multiply(bend);
    this.foot.quaternion.copy(bend.invert()).multiply(this.orientation);
    this.toe.quaternion.copy(this.toeRest);
    if (!this.heelOff) return;
    // Palce zostają płasko na ziemi pod uniesioną piętą.
    inverse.copy(this.orientation).invert();
    this.toe.quaternion.premultiply(this.orientation);
    this.toe.quaternion.premultiply(this.heelTurn(-this.heelOff));
    this.toe.quaternion.premultiply(inverse);
  }
}
