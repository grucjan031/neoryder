import {
  Vector3,
  IcosahedronGeometry,
  ConeGeometry,
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { BufferGeometry, Object3D } from 'three';
import { getMaterial } from '../render/materials';
import { droneFields } from './enemySchema';
import { loadEnemyModel } from './enemyView';
import { AimLaser } from './aimLaser';
import type { Enemy } from './types';
import type { EventBus } from '../core/events';
import { tuning } from '../core/tuning';
import { EnemyFlinch } from './enemyFlinch';
import { deathPose } from './enemyDeath';

/**
 * Widok drona (F2-13): model GLB z `definition.model` (węzły `eye` i `rotor*`) albo,
 * przy braku modelu lub błędzie ładowania, bryła z prymitywów: korpus, oko z przodu (+Z), cztery wirniki.
 */
export class DroneView {
  readonly root = new Group();
  private readonly tilt = new Group();
  private eye: Object3D;
  private rotors: Object3D[] = [];
  private disposed = false;
  private readonly geometries: BufferGeometry[] = [];
  private readonly flight;
  private spin = 0;
  private readonly antenna = new Group();
  private readonly laser?: AimLaser;
  private readonly flinch: EnemyFlinch;

  constructor(
    readonly enemy: Enemy,
    loadModels = true,
    bus?: EventBus,
  ) {
    this.flinch = new EnemyFlinch(enemy.id, bus);
    this.flight = droneFields.parse(enemy.definition.drone);
    const r = this.flight.radiusM;
    const hull = new OctahedronGeometry(r);
    const eye = new SphereGeometry(r * 0.3, 12, 8);
    const rotor = new CylinderGeometry(r * 0.45, r * 0.45, r * 0.06, 16);
    this.geometries.push(hull, eye, rotor);
    const body = new Mesh(hull, getMaterial('enemy'));
    body.name = 'hull';
    body.scale.y = 0.6;
    this.eye = new Mesh(eye, getMaterial('enemyGlow'));
    this.eye.name = 'eye';
    this.eye.position.z = r * 0.75;
    this.tilt.add(body, this.eye);
    for (const [x, z] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ] as const) {
      const mesh = new Mesh(rotor, getMaterial('enemy'));
      mesh.name = 'rotor';
      mesh.position.set(x * r * 1.1, r * 0.3, z * r * 1.1);
      this.rotors.push(mesh);
      this.tilt.add(mesh);
    }
    this.root.add(this.tilt);
    if (this.flight.look) this.buildLook(this.flight.look, r);
    if (this.flight.antenna) {
      // Haker: maszt z ciemnym talerzem, pierścieniem nadajnika i świecącym czubkiem (bez konturu).
      const mast = new CylinderGeometry(r * 0.06, r * 0.1, r * 1.4, 6);
      const dish = new CylinderGeometry(r * 0.72, r * 0.3, r * 0.16, 12);
      const ring = new TorusGeometry(r * 0.62, r * 0.05, 4, 20);
      const tip = new OctahedronGeometry(r * 0.13);
      const fins = new BoxGeometry(r * 0.9, r * 0.05, r * 0.08);
      this.geometries.push(mast, dish, ring, tip, fins);
      const stem = new Mesh(mast, getMaterial('enemyDark'));
      stem.position.y = r;
      const disk = new Mesh(dish, getMaterial('enemy'));
      disk.position.y = r * 1.6;
      const halo = new Mesh(ring, getMaterial('enemyGlow'));
      halo.position.y = r * 1.72;
      halo.rotation.x = Math.PI / 2;
      const beacon = new Mesh(tip, getMaterial('enemyGlow'));
      beacon.position.y = r * 2.05;
      halo.userData.noOutline = true;
      beacon.userData.noOutline = true;
      const crossbar = new Mesh(fins, getMaterial('enemyDark'));
      crossbar.position.y = r * 1.25;
      this.antenna.name = 'antenna';
      this.antenna.add(stem, disk, halo, beacon, crossbar);
      this.tilt.add(this.antenna);
    }
    if (enemy.definition.laserSight) {
      this.laser = new AimLaser(enemy, r * 0.04);
      this.root.add(this.laser.mesh);
    }
    if (loadModels && enemy.definition.model && !this.flight.look)
      void loadEnemyModel(enemy.definition.model).then((source) => {
        const eye = source?.getObjectByName('eye');
        if (!source || !eye || this.disposed) return;
        const model = source.clone(true);
        const rotors: Object3D[] = [];
        model.traverse((node) => {
          if (node.name.startsWith('rotor')) rotors.push(node);
        });
        this.tilt.clear();
        this.tilt.add(model);
        if (this.flight.antenna && !model.getObjectByName('antenna'))
          this.tilt.add(this.antenna);
        this.eye = model.getObjectByName('eye') ?? eye;
        this.rotors = rotors;
      });
  }

  /**
   * Bryły sług boss2: robot złomiarz (skrzynka z ramieniem spawalniczym) i dron kamikaze.
   * `bomb` (B-Z11): płaska rama z czterema wirnikami i beczką ładunku wiszącą pod spodem.
   * `screen` (B-Z15): szeroki płaski panel w czerwonej ramie z czterema wirnikami w rogach, przodem do gracza.
   * `swarm` (B-Z18): mała ciemna kula z trzema wirnikami na ramionach i dużym czerwonym okiem z przodu.
   */
  private buildLook(
    look: 'scrapBot' | 'kamikaze' | 'bomb' | 'screen' | 'swarm' | 'spore',
    r: number,
  ): void {
    this.tilt.clear();
    this.rotors = [];
    const add = (
      geometry: BufferGeometry,
      material: 'enemy' | 'enemyDark' | 'enemyGlow',
      x: number,
      y: number,
      z: number,
      name = '',
    ): Mesh => {
      this.geometries.push(geometry);
      const mesh = new Mesh(geometry, getMaterial(material));
      mesh.position.set(x, y, z);
      mesh.name = name;
      if (material === 'enemyGlow') mesh.userData.noOutline = true;
      this.tilt.add(mesh);
      return mesh;
    };
    if (look === 'scrapBot') {
      add(new BoxGeometry(r * 1.6, r * 1.1, r * 1.8), 'enemyDark', 0, 0, 0);
      add(
        new BoxGeometry(r * 1.2, r * 0.35, r * 1.2),
        'enemy',
        0,
        r * 0.7,
        -r * 0.1,
      );
      this.eye = add(
        new BoxGeometry(r * 0.9, r * 0.22, r * 0.12),
        'enemyGlow',
        0,
        r * 0.2,
        r * 0.92,
        'eye',
      );
      // Ramię spawalnicze i dysza.
      const arm = add(
        new BoxGeometry(r * 0.18, r * 0.18, r * 1.1),
        'enemy',
        r * 0.85,
        -r * 0.2,
        r * 0.6,
      );
      arm.rotation.x = 0.35;
      add(
        new CylinderGeometry(r * 0.12, r * 0.06, r * 0.3, 6),
        'enemyDark',
        r * 0.85,
        -r * 0.45,
        r * 1.15,
      ).rotation.x = Math.PI / 2;
      add(
        new CylinderGeometry(r * 0.04, r * 0.04, r * 1.2, 4),
        'enemyDark',
        -r * 0.5,
        r * 1.3,
        -r * 0.6,
      );
      add(
        new OctahedronGeometry(r * 0.1),
        'enemyGlow',
        -r * 0.5,
        r * 1.95,
        -r * 0.6,
      );
      // Dwie dysze nośne pod spodem (kręcą się jak wirniki).
      for (const x of [-1, 1]) {
        const ring = add(
          new TorusGeometry(r * 0.42, r * 0.08, 4, 12),
          'enemyDark',
          x * r * 0.55,
          -r * 0.62,
          0,
          'rotor',
        );
        ring.rotation.x = Math.PI / 2;
        this.rotors.push(ring);
      }
    } else if (look === 'bomb') {
      add(
        new BoxGeometry(r * 1.1, r * 0.35, r * 1.1),
        'enemyDark',
        0,
        0.2 * r,
        0,
      );
      for (const [x, z] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        const arm = add(
          new BoxGeometry(r * 1.5, r * 0.12, r * 0.14),
          'enemyDark',
          x * r * 0.75,
          r * 0.25,
          z * r * 0.75,
        );
        arm.rotation.y = Math.atan2(-z, x);
        const blade = add(
          new BoxGeometry(r * 1.7, r * 0.04, r * 0.22),
          'enemy',
          x * r * 1.45,
          r * 0.42,
          z * r * 1.45,
          'rotor',
        );
        this.rotors.push(blade);
      }
      // Beczka ładunku pod spodem, z pasami i świecącym zapalnikiem od przodu.
      add(
        new CylinderGeometry(r * 0.78, r * 0.78, r * 1.7, 10),
        'enemy',
        0,
        -r * 1.0,
        0,
      );
      add(new SphereGeometry(r * 0.78, 10, 6), 'enemy', 0, -r * 1.85, 0);
      for (const y of [-0.55, -1.45]) {
        const band = add(
          new CylinderGeometry(r * 0.83, r * 0.83, r * 0.14, 10),
          'enemyDark',
          0,
          y * r,
          0,
        );
        band.userData.noOutline = true;
      }
      this.eye = add(
        new SphereGeometry(r * 0.3, 8, 6),
        'enemyGlow',
        0,
        -r * 0.95,
        r * 0.74,
        'eye',
      );
    } else if (look === 'spore') {
      // Boss4: zarodnik Infernexa, czyli mały kapsyd z kolcami i jednym okiem.
      add(new IcosahedronGeometry(r, 0), 'enemyDark', 0, 0, 0);
      const spikes = new IcosahedronGeometry(1, 0).getAttribute('position');
      const seen = new Set<string>();
      for (let i = 0; i < spikes.count; i++) {
        const n = new Vector3().fromBufferAttribute(spikes, i);
        const key = n
          .toArray()
          .map((v) => v.toFixed(2))
          .join();
        if (seen.has(key)) continue;
        seen.add(key);
        const spike = add(
          new ConeGeometry(r * 0.16, r * 0.9, 5),
          'enemy',
          n.x * r * 1.3,
          n.y * r * 1.3,
          n.z * r * 1.3,
        );
        spike.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), n);
      }
      this.eye = add(
        new SphereGeometry(r * 0.5, 10, 8),
        'enemyGlow',
        0,
        0,
        r * 0.62,
        'eye',
      );
    } else if (look === 'swarm') {
      add(new SphereGeometry(r, 8, 6), 'enemyDark', 0, 0, 0);
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2;
        const arm = add(
          new BoxGeometry(r * 1.4, r * 0.14, r * 0.16),
          'enemy',
          Math.sin(angle) * r * 0.9,
          r * 0.45,
          Math.cos(angle) * r * 0.9,
        );
        arm.rotation.y = angle + Math.PI / 2;
        const blade = add(
          new BoxGeometry(r * 1.9, r * 0.05, r * 0.24),
          'enemy',
          Math.sin(angle) * r * 1.6,
          r * 0.55,
          Math.cos(angle) * r * 1.6,
          'rotor',
        );
        this.rotors.push(blade);
      }
      this.eye = add(
        new SphereGeometry(r * 0.55, 8, 6),
        'enemyGlow',
        0,
        0,
        r * 0.7,
        'eye',
      );
    } else if (look === 'screen') {
      // Panel tarczy (płaszczyzna XY, przód +Z) w czerwonej ramie z paskiem świecącym pośrodku.
      add(
        new BoxGeometry(r * 2.2, r * 1.7, r * 0.12),
        'enemyDark',
        0,
        0,
        r * 0.3,
      );
      for (const y of [-1, 1])
        add(
          new BoxGeometry(r * 2.4, r * 0.14, r * 0.26),
          'enemy',
          0,
          y * r * 0.9,
          r * 0.3,
        );
      for (const x of [-1, 1])
        add(
          new BoxGeometry(r * 0.14, r * 1.7, r * 0.26),
          'enemy',
          x * r * 1.15,
          0,
          r * 0.3,
        );
      this.eye = add(
        new BoxGeometry(r * 1.3, r * 0.16, r * 0.06),
        'enemyGlow',
        0,
        0,
        r * 0.4,
        'eye',
      );
      // Wirniki w czterech rogach na krótkich wysięgnikach.
      for (const [x, y] of [
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1],
      ] as const) {
        add(
          new BoxGeometry(r * 0.5, r * 0.1, r * 0.1),
          'enemyDark',
          x * r * 1.45,
          y * r * 0.9,
          r * 0.1,
        );
        const blade = add(
          new BoxGeometry(r * 0.95, r * 0.04, r * 0.14),
          'enemy',
          x * r * 1.75,
          y * r * 0.9,
          r * 0.1,
          'rotor',
        );
        this.rotors.push(blade);
      }
    } else {
      add(new SphereGeometry(r, 10, 8), 'enemyDark', 0, 0, 0);
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, -1],
      ] as const) {
        const spike = add(
          new CylinderGeometry(0, r * 0.22, r * 0.7, 4),
          'enemy',
          x * r,
          y * r,
          z * r,
        );
        spike.lookAt(x * 4 * r, y * 4 * r, z * 4 * r);
        spike.rotateX(Math.PI / 2);
      }
      this.eye = add(
        new SphereGeometry(r * 0.38, 8, 6),
        'enemyGlow',
        0,
        0,
        r * 0.85,
        'eye',
      );
      const blade = add(
        new BoxGeometry(r * 2.6, r * 0.05, r * 0.3),
        'enemy',
        0,
        r * 1.05,
        0,
        'rotor',
      );
      this.rotors.push(blade);
    }
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const { previous: a, current: b } = this.enemy;
    const t = Math.max(0, Math.min(1, alpha));
    this.root.position.set(
      a.position.x + (b.position.x - a.position.x) * t,
      a.position.y + (b.position.y - a.position.y) * t,
      a.position.z + (b.position.z - a.position.z) * t,
    );
    const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    this.root.rotation.y = a.yaw + delta * t;
    const death =
      b.state === 'dead' && b.death && b.stateTimeS < b.death.durationS
        ? b.death
        : null;
    this.root.visible =
      (b.state !== 'dead' || death !== null) && !this.enemy.removed;
    const stunned = b.state === 'stunned';
    const flinch =
      this.flinch.sample(frameDt, this.root.rotation.y) *
      tuning.vfx.droneFlinchTiltRad;
    this.tilt.rotation.x = flinch * this.flinch.pitch;
    this.tilt.rotation.z = stunned
      ? this.flight.stunTiltRad
      : (a.lean ?? 0) + ((b.lean ?? 0) - (a.lean ?? 0)) * t;
    this.tilt.rotation.z += flinch * this.flinch.roll;
    if (death) {
      const pose = deathPose(
        b.stateTimeS / death.durationS,
        true,
        tuning.enemies,
      );
      this.root.position.set(
        b.position.x + death.dir.x * pose.slide,
        b.position.y - pose.drop,
        b.position.z + death.dir.z * pose.slide,
      );
      this.flinch.setDirection(death.dir, this.root.rotation.y);
      this.tilt.rotation.set(
        pose.tilt * this.flinch.pitch,
        0,
        pose.tilt * this.flinch.roll,
      );
    }
    this.spin +=
      Math.PI * 2 * this.flight.rotorSpinHz * frameDt * (stunned ? 0.2 : 1);
    for (const rotor of this.rotors) rotor.rotation.y = this.spin;
    const pulse =
      b.state === 'aim'
        ? 1 +
          this.flight.pulseScale *
            (1 + Math.sin(b.stateTimeS * this.flight.pulseHz * Math.PI * 2))
        : 1;
    this.eye.scale.setScalar(
      this.flight.kamikaze
        ? 1 +
            this.flight.pulseScale *
              Math.max(
                0,
                Math.sin(b.stateTimeS * this.flight.pulseHz * Math.PI * 2),
              )
        : pulse,
    );
    // Dron-tarcza zagłuszony (EMP): pasek gaśnie i wirniki zwalniają.
    if (this.flight.look === 'screen')
      this.eye.visible = !b.support?.screen?.off;
    this.laser?.render(this.root);
  }

  dispose(): void {
    this.disposed = true;
    this.flinch.dispose();
    this.laser?.dispose();
    this.root.removeFromParent();
    this.root.clear();
    for (const geometry of this.geometries) geometry.dispose();
  }
}
