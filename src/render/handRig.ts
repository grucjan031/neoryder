import {
  BoxGeometry,
  Euler,
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { applyStyle, getMaterial } from './materials';
import { fppMaterial, surfaceFor } from './fppMaterials';
import { bladeGrip, handNodes, handPoses } from './handPoses';
import type { HandPose, HandSocket } from './handPoses';
import { tuning } from '../core/tuning';

// Przybliżona geometria zastępcza; przeguby i gniazda w tych samych miejscach co w GLB (metry,
// układ roota dłoni; build_player_arm w tools/blender/build_assets.py).
const FINGERS = [
  {
    name: 'index',
    x: 0.03,
    z: -0.09,
    lengths: [0.041, 0.026, 0.021],
    spread: -0.065,
  },
  {
    name: 'middle',
    x: 0.009,
    z: -0.095,
    lengths: [0.045, 0.029, 0.023],
    spread: -0.012,
  },
  {
    name: 'ring',
    x: -0.012,
    z: -0.091,
    lengths: [0.042, 0.027, 0.022],
    spread: 0.035,
  },
  {
    name: 'pinky',
    x: -0.031,
    z: -0.082,
    lengths: [0.034, 0.022, 0.018],
    spread: 0.105,
  },
  {
    name: 'thumb',
    x: 0.033,
    z: -0.036,
    lengths: [0.03, 0.027, 0.023],
    spread: 0,
  },
] as const;
const SOCKETS = {
  socket_blade: { pos: bladeGrip.socketPosition, q: [-0.5, -0.5, 0.5, 0.5] },
  // Obrót −90° wokół Z, potem −0,05 rad wokół X (jak gun_rotation w generatorze).
  socket_gun: {
    pos: [0.04, 0.0425, -0.094],
    q: [-0.017676, 0.017676, -0.70689, 0.706889],
  },
  socket_support: {
    pos: [0.0042, 0.0215, -0.10321],
    q: [0, 0.4617486, 0, 0.8870108],
  },
} as const;
const GLOW_RADIUS_M = 0.012;
const cache = new Map<string, Promise<Object3D | null>>();

/**
 * Rękawica, płyty karwasza i reszta czarnych części dłoni dostają materiały widoku FPP
 * (fppMaterials.ts): grafit z chłodną krawędzią, niezależny od motywu (w neonie
 * `mat_interactive` jest jasny). `plate_*` to pancerz, `trim_*` jasna stal.
 */
function applyHandMaterials(root: Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh) || node.material !== getMaterial('interactive'))
      return;
    node.material = fppMaterial(
      node.name === 'resonance_mount' ? 'grip' : surfaceFor(node.name),
    );
  });
}

function modelFor(side: 'R' | 'L'): Promise<Object3D | null> {
  let pending = cache.get(side);
  if (!pending) {
    pending = new GLTFLoader()
      .loadAsync(`/assets/models/player_arm_${side}.glb`)
      .then(({ scene }) => {
        applyStyle(scene);
        applyHandMaterials(scene);
        return scene;
      })
      .catch(() => null);
    cache.set(side, pending);
  }
  return pending;
}

function fallbackHand(side: 'R' | 'L'): Group {
  const root = new Group();
  const sign = side === 'R' ? 1 : -1;
  const forearm = new Group();
  forearm.name = 'forearm';
  root.add(forearm);
  const box = (
    parent: Object3D,
    name: string,
    size: [number, number, number],
    pos: [number, number, number],
  ) => {
    const node = new Mesh(new BoxGeometry(...size), getMaterial('interactive'));
    node.name = name;
    node.position.set(...pos);
    parent.add(node);
    return node;
  };
  box(forearm, 'armor', [0.085, 0.07, 0.3], [0, 0, 0.18]);
  const wrist = new Group();
  wrist.name = 'wrist';
  forearm.add(wrist);
  const palm = box(wrist, 'palm', [0.08, 0.035, 0.1], [0, 0, 0]);
  // Geometria dłoni biegnie od pivotu nadgarstka w -Z.
  palm.geometry.translate(0, 0, -0.05);
  for (const finger of FINGERS) {
    let parent: Object3D = palm;
    for (let i = 0; i < 3; i++) {
      const joint = new Group();
      joint.name = `${finger.name}_${i + 1}`;
      if (i === 0) {
        joint.position.set(
          sign * finger.x,
          finger.name === 'thumb' ? 0.008 : 0,
          finger.z,
        );
        joint.rotation.y = finger.spread * sign;
        if (finger.name === 'thumb')
          joint.quaternion.set(-0.1, -0.3 * sign, 0.3 * sign, 0.9).normalize();
      } else joint.position.z = -finger.lengths[i - 1]!;
      parent.add(joint);
      const length = finger.lengths[i]!;
      box(
        joint,
        `${finger.name}_phalanx_${i + 1}`,
        [0.016, 0.018, length],
        [0, 0, -length / 2],
      );
      parent = joint;
    }
  }
  for (const [name, transform] of Object.entries(SOCKETS)) {
    const node = new Group();
    node.name = name;
    const [x, y, z] = transform.pos;
    node.position.set(x * sign, y, z);
    const [qx, qy, qz, qw] = transform.q;
    node.quaternion.set(qx, qy * sign, qz * sign, qw).normalize();
    palm.add(node);
  }
  const core = box(
    palm,
    'resonance_core',
    [0.025, 0.009, 0.025],
    [0, -0.028, -0.047],
  );
  core.material = getMaterial('power');
  const center = new Group();
  center.name = 'palm_center';
  center.position.set(0, 0.018, -0.049);
  center.rotation.x = Math.PI / 2;
  palm.add(center);
  return root;
}

/** Oś przedramienia w układzie dłoni (jak w generatorze: łokieć w +Z). */
const FOREARM = new Vector3(0, 0, 1);
const IDENTITY = new Quaternion();
const CLOSE_GRIPS = new Set<HandPose>([
  'gripBlade',
  'looseBlade',
  'gripGun',
  'gripGunFire',
  'gripPistol',
  'gripPistolFire',
  'supportPistol',
]);

/** Sztywne przeguby; orientacje póz zawsze względem zapamiętanego spoczynku. */
export class HandRig {
  readonly root = new Group();
  private model!: Object3D;
  private fallback = true;
  private disposed = false;
  private generation = 0;
  private readonly joints = new Map<
    (typeof handNodes)[number],
    { node: Object3D; rest: Quaternion }
  >();
  private readonly accent = getMaterial('player').clone();
  private readonly glowMaterial = getMaterial('power').clone();
  private readonly glowGeometry = new SphereGeometry(GLOW_RADIUS_M, 8, 6);
  private readonly glow = new Mesh(this.glowGeometry, this.glowMaterial);
  private from: HandPose = 'relaxed';
  private to: HandPose = 'relaxed';
  private mix = 0;
  private readonly a = new Quaternion();
  private readonly b = new Quaternion();
  private readonly e = new Euler(0, 0, 0, 'XYZ');
  /** Obrót przedramienia w spoczynku względem korzenia dłoni i kość ramienia (tylko model GLB). */
  private readonly forearmRest = new Quaternion();
  private upper: {
    node: Object3D;
    rest: Quaternion;
    parent: Quaternion;
  } | null = null;
  private readonly ik = {
    camera: new Matrix4(),
    hand: new Quaternion(),
    bend: new Quaternion(),
    wrist: new Vector3(),
    shoulder: new Vector3(),
    elbow: new Vector3(),
    axis: new Vector3(),
    pole: new Vector3(),
    scale: new Vector3(),
    q: new Quaternion(),
    m: new Matrix4(),
  };

  constructor(readonly side: 'R' | 'L') {
    this.root.name = `hand_${side}`;
    this.root.matrixAutoUpdate = false;
    this.install(fallbackHand(side), true);
    this.setGlow(0);
  }

  async load(loadModels = true): Promise<void> {
    const generation = ++this.generation;
    if (this.disposed) return;
    if (!loadModels) {
      if (!this.fallback) this.install(fallbackHand(this.side), true);
      return;
    }
    if (!this.fallback) return;
    const model = await modelFor(this.side);
    if (model && !this.disposed && generation === this.generation)
      this.install(cloneSkinned(model), false);
  }

  private releaseModel(): void {
    this.glow.removeFromParent();
    if (this.fallback)
      this.model?.traverse((node) => {
        if (node instanceof Mesh) node.geometry.dispose();
      });
    this.model?.removeFromParent();
  }

  private install(model: Object3D, fallback: boolean): void {
    for (const name of handNodes) {
      if (!model.getObjectByName(name))
        throw new Error(`Brak węzła dłoni: ${name}`);
    }
    this.releaseModel();
    this.model = model;
    this.fallback = fallback;
    this.joints.clear();
    this.root.add(model);
    const player = getMaterial('player');
    model.traverse((node) => {
      // Granice skinu liczone z pozy spoczynkowej; po zgięciu palców bywają zbyt małe.
      if (node instanceof Mesh) {
        node.frustumCulled = false;
        if (node.material === player) node.material = this.accent;
      }
    });
    for (const name of handNodes) {
      const node = model.getObjectByName(name)!;
      this.joints.set(name, { node, rest: node.quaternion.clone() });
    }
    this.rotationIn(model.getObjectByName('forearm')!, this.forearmRest);
    const upper = model.getObjectByName('upperarm');
    this.upper = upper
      ? {
          node: upper,
          rest: upper.quaternion.clone(),
          parent: this.rotationIn(upper.parent!, new Quaternion()),
        }
      : null;
    model.getObjectByName('resonance_core')!.traverse((node) => {
      if (node instanceof Mesh) node.material = this.glowMaterial;
    });
    model.getObjectByName('palm_center')!.add(this.glow);
    this.setPose(this.from, this.to, this.mix);
  }

  setPose(from: HandPose, to: HandPose, t: number): void {
    this.from = from;
    this.to = to;
    this.mix = Math.max(0, Math.min(1, t));
    // Kciuk zamyka się po przeciwnej stronie chwytu. Odbicie pozy wokół X
    // zmienia znaki obrotu Y i Z, bez odbijania geometrii dłoni.
    const fromSign =
      this.side === 'L' &&
      (from === 'gripBlade' || from === 'looseBlade' || from === 'bowHandle')
        ? -1
        : 1;
    const toSign =
      this.side === 'L' &&
      (to === 'gripBlade' || to === 'looseBlade' || to === 'bowHandle')
        ? -1
        : 1;
    for (const [name, { node, rest }] of this.joints) {
      const anglesA = handPoses[from][name];
      const anglesB = handPoses[to][name];
      this.a
        .copy(rest)
        .multiply(newRotation(anglesA, this.e, this.b, fromSign));
      newRotation(anglesB, this.e, this.b, toSign).premultiply(rest);
      node.quaternion.copy(this.a).slerp(this.b, this.mix);
    }
  }

  socketMatrix(name: HandSocket): Matrix4 {
    const socket = this.model.getObjectByName(name)!;
    // Lokalne macierze — wynik niezależny od położenia i rodzica root.
    const chain: Object3D[] = [];
    for (
      let node: Object3D | null = socket;
      node && node !== this.root;
      node = node.parent
    )
      chain.push(node);
    const matrix = new Matrix4();
    for (const node of chain.reverse()) {
      node.updateMatrix();
      matrix.multiply(node.matrix);
    }
    return matrix;
  }

  /** Obrót węzła względem korzenia dłoni (w pozie, w której jest teraz). */
  private rotationIn(node: Object3D, target: Quaternion): Quaternion {
    target.identity();
    for (
      let current: Object3D | null = node;
      current && current !== this.root;
      current = current.parent
    )
      target.premultiply(current.quaternion);
    return target;
  }

  /** `camera` włącza zgięcie nadgarstka i łokcia: przedramię schodzi do barku, nie wisi w kadrze. */
  placeAt(itemMatrix: Matrix4, socket: HandSocket, camera?: Matrix4): void {
    this.straighten();
    this.root.matrix
      .copy(itemMatrix)
      .multiply(this.socketMatrix(socket).invert());
    if (camera) this.reach(camera);
    this.root.matrixWorldNeedsUpdate = true;
  }

  /** Cofa zgięcie z poprzedniej klatki: nadgarstek wraca do kąta z pozy. */
  straighten(): void {
    this.setPose(this.from, this.to, this.mix);
    if (this.upper) this.upper.node.quaternion.copy(this.upper.rest);
  }

  /**
   * Dłoń zostaje tam, gdzie stoi, a przedramię i ramię układają się do barku poza kadrem.
   * Wołać po ustawieniu `root.matrix` z wyprostowanym nadgarstkiem (`straighten`).
   */
  reach(camera: Matrix4): void {
    if (!this.upper) return;
    const t = tuning.hands.arm;
    const { hand, bend, wrist, shoulder, elbow, axis, pole, scale, q, m } =
      this.ik;
    const sign = this.side === 'R' ? 1 : -1;
    m.copy(this.ik.camera.copy(camera).invert()).multiply(this.root.matrix);
    m.decompose(wrist, hand, scale);
    shoulder.set(t.shoulder[0] * sign, t.shoulder[1], t.shoulder[2]);
    // Dwie kości: łokieć na łuku między nadgarstkiem a barkiem, odchylony w dół i na zewnątrz.
    axis.copy(shoulder).sub(wrist);
    const distance = Math.max(axis.length(), 1e-4);
    axis.divideScalar(distance);
    const reach = Math.min(distance, t.forearmM + t.upperarmM - 1e-3);
    const along =
      (t.forearmM ** 2 - t.upperarmM ** 2 + reach ** 2) / (2 * reach);
    const out = Math.sqrt(Math.max(0, t.forearmM ** 2 - along ** 2));
    pole.set(t.elbowPole[0] * sign, t.elbowPole[1], t.elbowPole[2]);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    elbow.copy(wrist).addScaledVector(axis, along).addScaledVector(pole, out);
    // Kierunek przedramienia w układzie dłoni; nadgarstek ma granicę zgięcia.
    axis.copy(elbow).sub(wrist).normalize();
    axis.applyQuaternion(q.copy(hand).invert());
    bend.setFromUnitVectors(FOREARM, axis);
    const angle = 2 * Math.acos(Math.min(1, Math.abs(bend.w)));
    // Podczas gestu ograniczenie zmienia się razem z pozą palców.
    const from = CLOSE_GRIPS.has(this.from) ? t.gripWristMaxRad : t.wristMaxRad;
    const to = CLOSE_GRIPS.has(this.to) ? t.gripWristMaxRad : t.wristMaxRad;
    const limit = Math.min(t.wristMaxRad, from + (to - from) * this.mix);
    if (angle > limit) bend.slerp(IDENTITY, 1 - limit / angle);
    const joint = this.joints.get('wrist')!;
    // Korzeń obraca się z przedramieniem, a nadgarstek odkręca dłoń na miejsce.
    this.root.matrix.multiply(m.makeRotationFromQuaternion(bend));
    q.copy(this.forearmRest).invert().multiply(bend.invert());
    joint.node.quaternion.premultiply(q.multiply(this.forearmRest));
    bend.invert();
    axis.copy(FOREARM).applyQuaternion(bend).applyQuaternion(hand);
    elbow.copy(wrist).addScaledVector(axis, t.forearmM);
    axis.copy(shoulder).sub(elbow);
    // Przy wyciągniętej ręce rękaw sięga dalej, żeby jego koniec został za kamerą.
    this.upper.node.scale.y = Math.max(1, axis.length() / t.upperarmM);
    axis.normalize();
    axis.applyQuaternion(q.copy(hand).multiply(bend).invert());
    bend.setFromUnitVectors(FOREARM, axis);
    q.copy(this.upper.parent).invert().multiply(bend);
    this.upper.node.quaternion
      .copy(this.upper.rest)
      .premultiply(q.multiply(this.upper.parent));
  }

  setAccent(color: string): void {
    this.accent.color.set(color);
    if (!this.glow.visible) this.setGlow(0);
  }

  setGlow(amount: number, gain = 1): void {
    this.glowMaterial.color
      .copy(amount > 0 ? getMaterial('power').color : this.accent.color)
      .multiplyScalar(1 + amount * gain);
    this.glow.visible = amount > 0;
  }

  dispose(): void {
    this.disposed = true;
    this.releaseModel();
    this.glowGeometry.dispose();
    this.accent.dispose();
    this.glowMaterial.dispose();
    this.root.removeFromParent();
  }
}

function newRotation(
  angles: readonly [number, number, number] | undefined,
  e: Euler,
  q: Quaternion,
  sign: number,
): Quaternion {
  e.set(
    angles?.[0] ?? 0,
    sign * (angles?.[1] ?? 0),
    sign * (angles?.[2] ?? 0),
    'XYZ',
  );
  return q.setFromEuler(e);
}
