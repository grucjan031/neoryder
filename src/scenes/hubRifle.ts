import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  Quaternion,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tuning } from '../core/tuning';
import { gradientMap } from '../render/materials';
import { loadWeaponScene } from '../render/weaponModelLoader';
import { findArms, solveArm } from './hubArms';
import type { Arm } from './hubArms';

/**
 * Karabiny straży Iskry: model broni gracza w barwach z warsztatu (oliwka, drewno, bursztynowa taśma),
 * bez zarezerwowanego cyanu. Jedna siatka z kolorami wierzchołków na model.
 */
const PAINT: readonly (readonly [RegExp, string])[] = [
  [/^trim/, '#62666d'],
  [/^grip/, '#6e4f30'],
  [/^heat/, '#c8841c'],
  [/./, '#4a5247'],
];
const STRAP_COLOR = '#6b5a3c';
const BAND_COLOR = '#ffae1a';

export interface HubRifleModel {
  geometry: BufferGeometry;
  /** Punkt podparcia lewą dłonią (układ broni: lufa −Z, chwyt w zerze). */
  support: Vector3;
  /** Odległość wylotu lufy od chwytu (m). */
  reach: number;
}

/** Scalona siatka broni z kolorami części; `null`, gdy modelu nie ma. */
export async function loadHubRifle(
  name: string,
): Promise<HubRifleModel | null> {
  const scene = await loadWeaponScene(name).catch(() => null);
  if (!scene) return null;
  scene.updateMatrixWorld(true);
  const parts: BufferGeometry[] = [];
  const color = new Color();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const owner = node.name || node.parent?.name || '';
    const source = node.geometry as BufferGeometry;
    const part = source.index ? source.toNonIndexed() : source.clone();
    for (const key of Object.keys(part.attributes))
      if (key !== 'position' && key !== 'normal') part.deleteAttribute(key);
    part.applyMatrix4(node.matrixWorld);
    color.set(PAINT.find(([match]) => match.test(owner))![1]);
    const count = part.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    part.setAttribute('color', new BufferAttribute(colors, 3));
    parts.push(part);
  });
  const geometry = parts.length ? mergeGeometries(parts) : null;
  for (const part of parts) part.dispose();
  if (!geometry) return null;
  const support = new Vector3(0, 0.012, -0.2);
  scene.getObjectByName('support')?.getWorldPosition(support);
  const muzzle = scene.getObjectByName('muzzle');
  const reach = muzzle ? -muzzle.getWorldPosition(new Vector3()).z : 0;
  return { geometry, support, reach };
}

export interface HubRifleMaterials {
  gun: Material;
  strap: Material;
  band: Material;
}

/** Materiały wspólne dla całej straży. */
export function hubRifleMaterials(): HubRifleMaterials {
  return {
    band: new MeshToonMaterial({
      color: BAND_COLOR,
      emissive: BAND_COLOR,
      emissiveIntensity: 0.35,
      gradientMap,
      side: DoubleSide,
    }),
    gun: new MeshToonMaterial({ vertexColors: true, gradientMap }),
    strap: new MeshBasicMaterial({
      color: new Color(STRAP_COLOR).multiplyScalar(0.42),
    }),
  };
}

/** Uchwyt dłoni w układzie broni: nadgarstek, knykcie, strona wnętrza dłoni, łokieć (układ postaci). */
interface Grip {
  wrist: Vector3;
  knuckle: Vector3;
  palm: Vector3;
  elbow: Vector3;
  /** Zgięcie palców od wskazującego do małego (rad na staw). */
  curl: readonly (readonly [number, number, number])[];
}
const CURL_GRIP = [1.05, 1.25, 0.7] as const;
const CURL_FORE = [0.75, 0.95, 0.5] as const;
const RIGHT: Grip = {
  wrist: new Vector3(0.022, -0.052, 0.098),
  knuckle: new Vector3(0.03, -0.036, 0.004),
  palm: new Vector3(-1, 0, 0),
  elbow: new Vector3(-0.75, -0.75, -0.35),
  // Palec wskazujący leży wzdłuż komory, poza spustem.
  curl: [[0.12, 0.2, 0.1], CURL_GRIP, CURL_GRIP, CURL_GRIP],
};
/** Względem punktu podparcia. */
const LEFT: Grip = {
  wrist: new Vector3(-0.062, -0.07, 0.062),
  knuckle: new Vector3(-0.002, -0.05, -0.008),
  palm: new Vector3(0.12, 1, 0),
  elbow: new Vector3(0.7, -0.8, -0.1),
  curl: [CURL_FORE, CURL_FORE, CURL_FORE, CURL_FORE],
};
const FINGERS = ['f_index', 'f_middle', 'f_ring', 'f_pinky'] as const;

interface GripHand {
  arm: Arm;
  /** +1 lewa, −1 prawa: strona, po której wypada wnętrze dłoni. */
  side: 1 | -1;
  grip: Grip;
  index: Object3D;
  pinky: Object3D;
  fingers: { bone: Object3D; rest: Quaternion; curl: number }[];
}

function gripHand(
  root: Object3D,
  arm: Arm,
  side: 1 | -1,
  grip: Grip,
): GripHand | null {
  const bone = (name: string, joint: number): Object3D | undefined =>
    root.getObjectByName(`DEF-${name}0${joint}${side === 1 ? 'L' : 'R'}`);
  const index = bone('f_index', 1);
  const pinky = bone('f_pinky', 1);
  if (!index || !pinky) return null;
  const fingers = FINGERS.flatMap((name, i) =>
    [1, 2, 3].flatMap((joint) => {
      const found = bone(name, joint);
      return found
        ? [
            {
              bone: found,
              rest: found.quaternion.clone(),
              curl: grip.curl[i]![joint - 1]!,
            },
          ]
        : [];
    }),
  );
  return { arm, side, grip, index, pinky, fingers };
}

const chestWorld = new Quaternion();
const rootWorld = new Quaternion();
const body = new Quaternion();
const gun = new Quaternion();
const parentWorld = new Quaternion();
const spin = new Quaternion();
const scale = new Vector3();
const place = new Vector3();
const offset = new Vector3();
const aim = new Vector3();
const up = new Vector3();
const side = new Vector3();
const wrist = new Vector3();
const knuckle = new Vector3();
const pole = new Vector3();
const along = new Vector3();
const across = new Vector3();
const goal = new Vector3();
const tmp = new Vector3();
const basis = new Matrix4();
const world = new Matrix4();
const inverse = new Matrix4();

/** Obraca kość wokół osi świata. */
function turn(bone: Object3D, axis: Vector3, angle: number): void {
  bone.parent!.getWorldQuaternion(parentWorld);
  spin.setFromAxisAngle(axis, angle);
  bone.quaternion
    .premultiply(parentWorld)
    .premultiply(spin)
    .premultiply(parentWorld.invert())
    .normalize();
  bone.updateMatrixWorld(true);
}

/** Pas nośny: punkty na tułowiu w układzie postaci (bark, kark, plecy, bok); końce trzyma broń. */
const STRAP_BODY: readonly Vector3[] = [
  new Vector3(0.1, 1.27, 0.195),
  new Vector3(0.115, 1.4, 0.165),
  new Vector3(0.13, 1.51, 0.075),
  new Vector3(0.125, 1.525, -0.03),
  new Vector3(0.085, 1.45, -0.15),
  new Vector3(-0.06, 1.3, -0.19),
  new Vector3(-0.17, 1.2, -0.13),
  new Vector3(-0.235, 1.18, -0.01),
];
const STRAP_HALF_M = 0.017;
/** Opaska straży na lewym ramieniu (wzdłuż kości); promień rośnie z grubością rąk postaci. */
const BAND = { alongM: 0.13, radiusM: 0.088, widthM: 0.05 };

/**
 * Karabin trzymany oburącz na pasie: broń idzie za klatką piersiową, a dłonie za bronią. Nakładka na
 * każdą animację (postój, marsz, rozmowa). Czysta kosmetyka.
 */
export class HubRifle {
  private readonly rest: Quaternion;
  private readonly pivot = new Vector3();
  private readonly strap: BufferGeometry;
  private readonly strapMesh: Mesh;
  private readonly mesh: Mesh;
  private readonly band: Mesh;
  /** 0 = gotowość na posterunku, 1 = lufa w dół (rozmowa). */
  private low = 0;
  /** 0 = postój, 1 = marsz. */
  private march = 0;

  private constructor(
    private readonly root: Object3D,
    private readonly chest: Object3D,
    private readonly hands: readonly [GripHand, GripHand],
    private readonly model: HubRifleModel,
    materials: HubRifleMaterials,
    private readonly t: Tuning['hub'],
    armGirth: number,
  ) {
    root.updateMatrixWorld(true);
    // Szkielet stoi w pozie spoczynkowej: zapamiętany obrót klatki daje układ postaci w ruchu.
    root.getWorldQuaternion(rootWorld);
    chest.getWorldQuaternion(chestWorld);
    this.rest = chestWorld.clone().invert().multiply(rootWorld);
    root.worldToLocal(chest.getWorldPosition(this.pivot));
    this.mesh = new Mesh(model.geometry, materials.gun);
    this.mesh.name = 'hubRifle';
    this.mesh.matrixAutoUpdate = false;
    this.strap = strapGeometry(STRAP_BODY.length + 2);
    this.strapMesh = new Mesh(this.strap, materials.strap);
    this.strapMesh.name = 'hubRifleStrap';
    this.strapMesh.userData.noOutline = true;
    // Siatki idą za kośćmi; o widoczności decyduje cała postać.
    this.mesh.frustumCulled = this.strapMesh.frustumCulled = false;
    const holder = new Group();
    holder.name = 'hubRifleHolder';
    holder.add(this.mesh, this.strapMesh);
    root.add(holder);
    this.band = new Mesh(
      new CylinderGeometry(
        BAND.radiusM * armGirth,
        BAND.radiusM * armGirth * 1.04,
        BAND.widthM,
        14,
        1,
        true,
      ),
      materials.band,
    );
    this.band.name = 'hubGuardBand';
    this.band.position.y = BAND.alongM;
    hands[1].arm.upper.add(this.band);
  }

  /** Wywoływać przed pierwszą klatką animacji; `null`, gdy szkielet nie ma potrzebnych kości. */
  static attach(
    root: Object3D,
    model: HubRifleModel,
    materials: HubRifleMaterials,
    t: Tuning['hub'],
    armGirth = 1,
  ): HubRifle | null {
    const arms = findArms(root);
    const chest = root.getObjectByName('DEF-spine003');
    if (!arms || !chest) return null;
    const left = gripHand(root, arms[0], 1, LEFT);
    const right = gripHand(root, arms[1], -1, RIGHT);
    return left && right
      ? new HubRifle(root, chest, [right, left], model, materials, t, armGirth)
      : null;
  }

  /** Po aktualizacji miksera, przed `skeleton.update()`. */
  pose(dt: number, talking: boolean, moving: boolean): void {
    const { t, root } = this;
    this.low = MathUtils.damp(this.low, talking ? 1 : 0, t.rifleFadeRate, dt);
    this.march = MathUtils.damp(
      this.march,
      moving ? 1 : 0,
      t.rifleFadeRate,
      dt,
    );
    this.placeGun();
    for (const hand of this.hands) this.hold(hand);
    this.placeStrap();
    root.updateMatrixWorld(true);
  }

  /** Punkt układu postaci (stopy w zerze, przód +Z, lewa ręka +X) przeniesiony ruchem klatki piersiowej. */
  private onBody(point: Vector3, target: Vector3): Vector3 {
    return target
      .copy(point)
      .sub(this.pivot)
      .multiply(scale)
      .applyQuaternion(body)
      .add(this.chest.getWorldPosition(tmp));
  }

  private get talkPose() {
    const { talk, talkLong, longReachM } = this.t.rifleCarry;
    return this.model.reach > longReachM ? talkLong : talk;
  }

  private placeGun(): void {
    const { t, root, low, march } = this;
    this.chest.getWorldQuaternion(body).multiply(this.rest);
    root.getWorldScale(scale);
    const mix = (key: 'grip' | 'aim', out: Vector3): Vector3 =>
      out
        .fromArray(t.rifleCarry.post[key])
        .lerp(tmp.fromArray(t.rifleCarry.march[key]), march)
        .lerp(tmp.fromArray(this.talkPose[key]), low);
    mix('grip', offset);
    this.onBody(offset, place);
    mix('aim', aim).normalize().applyQuaternion(body);
    // Lufa to −Z broni; góra możliwie pionowa, z lekkim odchyleniem od ciała.
    up.set(0, 1, t.rifleCant).applyQuaternion(body);
    aim.negate();
    side.crossVectors(up, aim).normalize();
    up.crossVectors(aim, side).normalize();
    basis.makeBasis(side, up, aim);
    gun.setFromRotationMatrix(basis);
    offset.setScalar(scale.y);
    world.compose(place, gun, offset);
    const parent = this.mesh.parent!;
    this.mesh.matrix.multiplyMatrices(
      inverse.copy(parent.matrixWorld).invert(),
      world,
    );
    this.mesh.matrixWorld.copy(world);
  }

  private hold(hand: GripHand): void {
    const { arm, grip } = hand;
    const base = hand.side === 1 ? this.model.support : null;
    const point = (from: Vector3, out: Vector3): Vector3 => {
      out.copy(from);
      if (base) out.add(base);
      return out.applyMatrix4(world);
    };
    for (const { bone, rest } of hand.fingers) bone.quaternion.copy(rest);
    point(grip.wrist, wrist);
    point(grip.knuckle, knuckle);
    solveArm(
      arm,
      wrist,
      knuckle,
      pole.copy(grip.elbow).normalize().applyQuaternion(body),
    );
    // Skręt dłoni tak, by jej wnętrze przylegało do broni; połowę przejmuje przedramię.
    const twist = this.twist(hand);
    along
      .copy(arm.hand.getWorldPosition(tmp))
      .sub(arm.fore.getWorldPosition(offset))
      .normalize();
    turn(arm.fore, along, twist * 0.5);
    solveHand(arm, knuckle);
    const left = this.twist(hand);
    turn(arm.hand, along, left);
    // Palce zginają się ku wnętrzu dłoni.
    this.palm(hand, goal);
    across.crossVectors(along, goal).normalize();
    for (const { bone, curl } of hand.fingers) turn(bone, across, curl);
  }

  /** Oś dłoni trafia do `along`, wnętrze dłoni do `out`. */
  private palm(hand: GripHand, out: Vector3): Vector3 {
    hand.arm.hand.getWorldPosition(tmp);
    along.copy(hand.arm.finger.getWorldPosition(offset)).sub(tmp).normalize();
    across
      .copy(hand.index.getWorldPosition(offset))
      .sub(hand.pinky.getWorldPosition(tmp));
    return out
      .crossVectors(along, across)
      .multiplyScalar(hand.side)
      .normalize();
  }

  /** Kąt między obecnym a żądanym wnętrzem dłoni wokół jej osi (`along`). */
  private twist(hand: GripHand): number {
    this.palm(hand, goal);
    pole.copy(hand.grip.palm).applyQuaternion(gun);
    pole.addScaledVector(along, -pole.dot(along)).normalize();
    across.crossVectors(goal, pole);
    return Math.atan2(across.dot(along), goal.dot(pole));
  }

  private placeStrap(): void {
    const position = this.strap.getAttribute('position') as BufferAttribute;
    inverse.copy(this.strapMesh.parent!.matrixWorld).invert();
    const last = STRAP_BODY.length + 1;
    const t = this.t.rifleStrap;
    const node = (i: number, out: Vector3): Vector3 =>
      i === 0
        ? out.fromArray(t.front).applyMatrix4(world)
        : i === last
          ? out.fromArray(t.rear).applyMatrix4(world)
          : this.onBody(STRAP_BODY[i - 1]!, out);
    for (let i = 0; i <= last; i++) {
      node(i, place);
      node(Math.max(0, i - 1), goal);
      node(Math.min(last, i + 1), pole);
      along.copy(pole).sub(goal).normalize();
      // Płaska taśma: szerokość w poprzek biegu, przodem na zewnątrz ciała.
      across.copy(place).sub(this.chest.getWorldPosition(tmp)).normalize();
      side.crossVectors(along, across).normalize().multiplyScalar(STRAP_HALF_M);
      for (const [k, sign] of [
        [0, -1],
        [1, 1],
      ] as const) {
        wrist.copy(place).addScaledVector(side, sign).applyMatrix4(inverse);
        position.setXYZ(i * 2 + k, wrist.x, wrist.y, wrist.z);
      }
    }
    position.needsUpdate = true;
  }

  dispose(): void {
    this.strap.dispose();
    this.band.geometry.dispose();
    this.band.removeFromParent();
    this.mesh.parent?.removeFromParent();
  }
}

/** Ponownie kieruje dłoń na knykcie po skręcie przedramienia. */
function solveHand(arm: Arm, target: Vector3): void {
  arm.hand.getWorldPosition(offset);
  along.copy(arm.finger.getWorldPosition(tmp)).sub(offset).normalize();
  goal.copy(target).sub(offset).normalize();
  across.crossVectors(along, goal);
  const sin = across.length();
  if (sin < 1e-5) return;
  turn(arm.hand, across.divideScalar(sin), Math.atan2(sin, along.dot(goal)));
}

/** Dwustronna wstęga o stałej liczbie przekrojów. */
function strapGeometry(rings: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(new Float32Array(rings * 2 * 3), 3),
  );
  const index: number[] = [];
  for (let i = 0; i < rings - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    index.push(a, a + 2, a + 1, a + 2, a + 3, a + 1);
  }
  geometry.setIndex(index);
  return geometry;
}
