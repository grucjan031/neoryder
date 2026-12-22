import {
  AdditiveBlending,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Sprite,
  SpriteMaterial,
  Vector3,
} from 'three';
import type { Object3D } from 'three';
import type { Tuning } from '../core/tuning';
import { cloneCityModel } from '../render/cityModels';
import { FERRY_DAVIT, FERRY_QUAY } from '../world/hubFerry';
import type { HubFerry } from '../world/hubFerry';
import { radialTexture } from './hubNightTrainView';

/** Punkty modeli z `kz_ferry.py`: latarnia i podest na łodzi, dłonie przewoźnika, zaczepy kleszczy. */
const LAMP = { x: -1.74, y: 1.56, z: 0.13 };
const DECK = { x: 1.72, y: 0.345, z: 0.15 };
const HAND = new Vector3(0.38, 1.34, 0.27);
const POLE_UP = new Vector3(-0.07, 0.34, -0.03).normalize();
const TONGS_GRIP_Y = 0.27;
const TONGS_RING_Y = 0.56;
const CRATES = [
  'kz_ferry_crate_roots',
  'kz_ferry_crate_roots',
  'kz_ferry_crate_jars',
] as const;
const FACE_WEST = -Math.PI / 2;

/** Łódź z zaopatrzeniem, przewoźnik i żurawik. Ramię żurawika widać o każdej porze, łódź tylko w czasie kursu. */
export class HubFerryView {
  readonly root = new Group();
  private readonly boat = new Group();
  private readonly ferryman = new Group();
  private readonly pole = new Group();
  private readonly arm = new Group();
  private readonly trolley = new Group();
  private readonly tongs = new Group();
  private readonly crates = CRATES.map(() => new Group());
  private readonly rope: Mesh;
  private readonly ropeMaterial = new MeshBasicMaterial({ color: 0x0b1020 });
  private readonly glow: SpriteMaterial;
  private turn = 0;
  private stroke = 0;

  /** `ferry` null = pora bez dostawy: tylko zaparkowany żurawik. */
  constructor(
    private readonly ferry: HubFerry | null,
    private readonly t: Tuning['hub'],
  ) {
    this.root.name = 'hub-ferry';
    this.rope = new Mesh(
      new CylinderGeometry(0.012, 0.012, 1, 6),
      this.ropeMaterial,
    );
    this.rope.userData.noOutline = true;
    this.arm.position.set(FERRY_DAVIT.x, FERRY_DAVIT.armY, FERRY_DAVIT.z);
    this.glow = new SpriteMaterial({
      map: radialTexture(),
      color: t.ferryLanternColor,
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
      opacity: t.ferryLanternOpacity,
    });
    const halo = new Sprite(this.glow);
    halo.position.set(LAMP.x, LAMP.y, LAMP.z);
    halo.scale.setScalar(t.ferryGlowM);
    halo.userData.noOutline = true;
    this.ferryman.position.set(DECK.x, DECK.y, DECK.z);
    this.pole.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), POLE_UP);
    this.ferryman.add(this.pole);
    this.boat.add(halo, this.ferryman);
    this.boat.visible = false;
    for (const crate of this.crates) crate.visible = false;
    this.arm.add(this.trolley);
    this.root.add(this.boat, this.arm, this.tongs, this.rope, ...this.crates);
  }

  async load(): Promise<void> {
    const parts: [Object3D, string][] = [
      [this.arm, 'kz_davit_arm'],
      [this.trolley, 'kz_davit_trolley'],
      [this.tongs, 'kz_davit_tongs'],
    ];
    if (this.ferry)
      parts.push(
        [this.boat, 'kz_ferry'],
        [this.ferryman, 'kz_ferryman'],
        [this.pole, 'kz_ferry_pole'],
        ...this.crates.map((crate, i): [Object3D, string] => [
          crate,
          CRATES[i]!,
        ]),
      );
    const models = await Promise.all(parts.map(([, id]) => cloneCityModel(id)));
    models.forEach((model, i) => model && parts[i]![0].add(model));
  }

  update(alpha: number, dt: number): void {
    const { ferry, t } = this;
    const pose = ferry?.pose(alpha);
    const tongs = pose?.tongs ?? { x: 16.1, y: 1.15, z: FERRY_DAVIT.z };
    this.tongs.position.set(tongs.x, tongs.y + TONGS_GRIP_Y, tongs.z);
    const dx = tongs.x - FERRY_DAVIT.x;
    const dz = tongs.z - FERRY_DAVIT.z;
    this.arm.rotation.y = Math.atan2(dz, -dx);
    this.trolley.position.x = -Math.hypot(dx, dz);
    const top = FERRY_DAVIT.armY;
    const ring = tongs.y + TONGS_GRIP_Y + TONGS_RING_Y;
    this.rope.position.set(tongs.x, (top + ring) / 2, tongs.z);
    this.rope.scale.y = Math.max(0.01, top - ring);
    if (!ferry || !pose) return;
    this.boat.visible = ferry.active;
    this.crates.forEach((crate, i) => {
      crate.visible = ferry.active || ferry.delivered;
      const at = pose.crates[i]!;
      crate.position.set(at.x, at.y, at.z);
      // Na łodzi skrzynki skręcają razem z kadłubem, na peronie stoją lekko krzywo.
      crate.rotation.y =
        at.y === FERRY_QUAY[i]!.y && at.x === FERRY_QUAY[i]!.x
          ? t.ferryCrateSkewRad * (i - 1)
          : pose.boatYaw;
    });
    if (!ferry.active) return;
    const { boat } = pose;
    this.boat.position.set(boat.x, boat.y, boat.z);
    this.boat.rotation.y = pose.boatYaw;
    const sway = Math.sin(boat.x * 0.9 + boat.y * 40) * t.ferryRollRad;
    this.boat.rotation.x = sway;
    // Na postoju przewoźnik obraca się w stronę peronu.
    const want = ferry.phase === 'unload' ? -t.ferryTurnRad : 0;
    this.turn += (want - this.turn) * (1 - Math.exp(-dt * t.ferryTurnRate));
    this.stroke += dt * pose.poling;
    const push = Math.cos((this.stroke / t.ferryStrokeS) * Math.PI * 2);
    const work = pose.poling;
    this.ferryman.rotation.set(0, FACE_WEST + this.turn, 0);
    this.ferryman.rotateX(t.ferryLeanRad * push * work);
    const grip =
      t.ferryPoleGripM - t.ferryPoleLiftM * work * (0.5 - 0.5 * push);
    this.pole.position.copy(HAND).addScaledVector(POLE_UP, -grip);
  }

  dispose(): void {
    this.rope.geometry.dispose();
    this.ropeMaterial.dispose();
    this.glow.map?.dispose();
    this.glow.dispose();
  }
}
