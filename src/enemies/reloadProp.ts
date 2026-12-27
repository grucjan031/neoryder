import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tuning } from '../core/tuning';
import { getMaterial } from '../render/materials';
import { smooth } from './animation/motion';
import type { MotionSample } from './animation/motionSet';

const up = new Vector3(0, 1, 0);
const inward = new Vector3(0, 0, -1);
// Klip prowadzi dłoń w osi gniazda, więc magazynek stoi w chwycie prosto, ku kciukowi.
const magAxis = new Vector3(0, 0, 1);
const rocketAxis = new Vector3(0.2859, -0.7424, -0.6058).normalize();
const longAxis = new Vector3(-0.3429, -0.7004, -0.626).normalize();
// Dłuższa lufa rakietnika zasłaniałaby pocisk już w połowie podnoszenia.
const reachArm = new Quaternion(0.109, 0, 0.3858, 0.9161).normalize();
const reachElbow = new Quaternion(
  -0.5947,
  -0.1203,
  -0.0823,
  0.7906,
).normalize();

function geometry(id: string, launcher: boolean) {
  const body: BufferGeometry[] = [],
    accents: BufferGeometry[] = [];
  if (launcher) {
    if (id === 'rocketeer') {
      body.push(
        new CylinderGeometry(0.036, 0.036, 0.28, 12).translate(0, -0.04, 0),
      );
      for (let i = 0; i < 4; i++)
        body.push(
          new BoxGeometry(0.025, 0.065, 0.005)
            .translate(0.045, -0.146, 0)
            .rotateY((i * Math.PI) / 2),
        );
      accents.push(
        new CylinderGeometry(0.006, 0.036, 0.08, 12).translate(0, 0.14, 0),
      );
    } else {
      body.push(new CylinderGeometry(0.036, 0.036, 0.16, 12));
      accents.push(
        new CylinderGeometry(0.037, 0.037, 0.014, 12).translate(0, 0.056, 0),
      );
    }
  } else if (id === 'shotgunner') {
    for (const z of [-0.014, 0.014]) {
      body.push(
        new CylinderGeometry(0.012, 0.012, 0.07, 10).translate(0, 0, z),
      );
      accents.push(
        new CylinderGeometry(0.013, 0.013, 0.012, 10).translate(0, -0.03, z),
      );
    }
  } else {
    body.push(
      new BoxGeometry(0.035, 0.09, 0.06).translate(0, 0.04, 0),
      new BoxGeometry(0.035, 0.085, 0.06)
        .rotateX(-0.15)
        .translate(0, -0.042, 0.006),
    );
    // Świecące okna naboi.
    accents.push(
      new BoxGeometry(0.039, 0.06, 0.018).translate(0, 0.036, 0),
      new BoxGeometry(0.039, 0.05, 0.018)
        .rotateX(-0.15)
        .translate(0, -0.032, 0.005),
      new BoxGeometry(0.037, 0.014, 0.062)
        .rotateX(-0.15)
        .translate(0, -0.069, 0.01),
    );
  }
  return mergeGeometries(
    [mergeGeometries(body), mergeGeometries(accents)],
    true,
  );
}

// W obu karabinach magazynek jest fragmentem ramy. Wersja bez niego
// zachowuje kabłąk spustu i nie modyfikuje geometrii wspólnej dla klonów.
function emptyRifle(rifle: Object3D) {
  const frame = rifle.getObjectByName('rifle_frame');
  if (!(frame instanceof Mesh)) return;
  const full: BufferGeometry = frame.geometry;
  const { index } = full;
  if (!index) return;
  const p = full.getAttribute('position');
  const inside = (i: number) => {
    const x = Math.abs(p.getX(i));
    return (
      x > 0.009 &&
      x < 0.018 &&
      p.getY(i) < -0.01 &&
      p.getZ(i) > 0.068 &&
      p.getZ(i) < 0.215
    );
  };
  const keep: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (!inside(a) || !inside(b) || !inside(c)) keep.push(a, b, c);
  }
  if (keep.length === index.count) return;
  return { frame, full, empty: full.clone().setIndex(keep) };
}

export class ReloadProp {
  private readonly receiver;
  private readonly mesh;
  private readonly hand;
  private readonly rifle;
  private readonly muzzle;
  private readonly arm;
  private readonly elbow;
  private readonly turn = new Quaternion();
  private readonly target = new Vector3();
  private mag?: BufferGeometry;
  private round?: BufferGeometry;

  constructor(
    model: Object3D,
    private readonly id: string,
    launcher: boolean,
  ) {
    this.hand = model.getObjectByName('DEF-handL')!;
    this.rifle = model.getObjectByName('rifle')!;
    if (id === 'gunner' || id === 'sniper')
      this.receiver = emptyRifle(this.rifle);
    this.muzzle = this.rifle.getObjectByName('muzzle')!;
    this.arm = model.getObjectByName('DEF-upper_armL')!;
    this.elbow = model.getObjectByName('DEF-forearmL')!;
    this.mesh = new Mesh(this.shape(launcher), [
      // Czerwony i ciemny korpus giną na tle zbroi; bursztyn jest już na pasach rakietnika.
      getMaterial('neon_amber'),
      getMaterial('enemyGlow'),
    ]);
    this.mesh.name = 'reloadProp';
    this.hand.add(this.mesh);
  }
  private shape(launcher: boolean) {
    return launcher
      ? (this.round ??= geometry(this.id, true))
      : (this.mag ??= geometry(this.id, false));
  }
  hide() {
    this.mesh.visible = false;
    if (this.receiver) this.receiver.frame.geometry = this.receiver.full;
  }
  private reach(arm: Quaternion, elbow: Quaternion, progress: number) {
    const weight = smooth(Math.max(0, Math.min(1, progress)));
    this.arm.quaternion.multiply(this.turn.identity().slerp(arm, weight));
    this.elbow.quaternion.multiply(this.turn.identity().slerp(elbow, weight));
  }
  update({ clip, time: seconds }: MotionSample) {
    // Po odjęciu czasu odrzutu 0,30 s może wypaść o kilka ulp za wcześnie.
    const time = seconds + 1e-10;
    const t = tuning.enemies.enemyMotions.reload;
    const mesh = this.mesh;
    const launcher = clip === 'Launcher_Reload';
    mesh.geometry = this.shape(launcher);
    if (!launcher) {
      if (this.receiver && time >= t.magOutS && time < t.magSeatS)
        this.receiver.frame.geometry = this.receiver.empty;
      mesh.visible =
        (time >= t.magOutS && time < t.magStowS) ||
        (time >= t.magDrawS && time < t.magSeatS);
      // Dłoń trzyma dolną połowę, żeby magazynek wystawał z chwytu.
      mesh.position.set(0.033, 0.071, 0.04);
      mesh.quaternion.setFromUnitVectors(up, magAxis);
      if (this.id === 'shotgunner') mesh.position.set(0.031, 0.106, -0.05);
      return;
    }
    this.loadRound(time);
  }
  private loadRound(time: number) {
    const t = tuning.enemies.enemyMotions.reload;
    const mesh = this.mesh;
    mesh.visible = time >= t.rocketDrawS && time < t.rocketSeatS;
    if (time < t.rocketDrawS || time > t.rocketSeatS + 1e-10) return;
    const long = this.id === 'rocketeer';
    const u = Math.min(
      1,
      (time - t.rocketInsertS) / (t.rocketSeatS - t.rocketInsertS),
    );
    if (long) {
      this.reach(
        reachArm,
        reachElbow,
        u < 0 ? 1 + (time - t.rocketInsertS) / t.rocketReachS : 1 - u,
      );
      mesh.position.set(0.0647, 0.0471, -0.0057);
    } else if (this.id === 'mortarman')
      mesh.position.set(0.0293, 0.0749, 0.0078);
    else mesh.position.set(-0.0341, 0.0886, -0.0389);
    mesh.quaternion.setFromUnitVectors(up, long ? longAxis : rocketAxis);
    if (time < t.rocketInsertS) return;
    const axis = this.muzzle.position;
    const end = long ? 0.05 : this.id === 'netter' ? 0.18 : 0.04;
    // Położenie chwytu wzdłuż lufy w 1,40 s klipu.
    const start = long ? 0.64 : 0.346;
    // Moździerz ma osobny chwyt i podaje granat z dołu.
    const mortar = this.id === 'mortarman';
    this.target.set(axis.x, axis.y, mortar ? end : start + (end - start) * u);
    this.hand.worldToLocal(this.rifle.localToWorld(this.target));
    mesh.position.lerp(this.target, mortar ? u : 1);
    this.target
      .copy(inward)
      .transformDirection(this.rifle.matrixWorld)
      .applyQuaternion(this.hand.getWorldQuaternion(this.turn).invert());
    mesh.quaternion.setFromUnitVectors(up, this.target);
  }
  dispose() {
    this.hide();
    this.receiver?.empty.dispose();
    this.mesh.removeFromParent();
    this.mag?.dispose();
    this.round?.dispose();
  }
}
