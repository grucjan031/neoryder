import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  AdditiveBlending,
  Color,
} from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { getMaterial } from '../render/materials';
import { tuning } from '../core/tuning';
import { AimLaser } from './aimLaser';
import { deathPose } from './enemyDeath';
import { loadEnemyModel } from './enemyView';
import { RoverChassis } from './roverChassis';
import type { Enemy, EnemyVisual } from './types';

type Kind = 'enemy' | 'enemyDark' | 'enemyGlow' | 'helixShell';

const UP = new Vector3(0, 1, 0);
const TWO_PI = Math.PI * 2;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Prymitywy jednej maszyny: geometrie do zwolnienia i wspólny konstruktor siatek. */
class Parts {
  readonly geometries: BufferGeometry[] = [];
  readonly materials: Material[] = [];

  mesh(
    geometry: BufferGeometry,
    kind: Kind,
    parent: Object3D,
    position: [number, number, number] = [0, 0, 0],
    rotation: [number, number, number] = [0, 0, 0],
    name = '',
  ): Mesh {
    this.geometries.push(geometry);
    const part = new Mesh(geometry, getMaterial(kind));
    part.position.set(...position);
    part.rotation.set(...rotation);
    part.name = name;
    if (kind === 'enemyGlow') part.userData.noOutline = true;
    parent.add(part);
    return part;
  }

  /** Własny materiał (świecenie zmienne w czasie); zwalniany razem z widokiem. */
  basic(color: number, opacity = 1, additive = false): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color,
      transparent: opacity < 1 || additive,
      opacity,
      toneMapped: false,
      depthWrite: !additive && opacity >= 1,
      ...(additive ? { blending: AdditiveBlending } : {}),
    });
    this.materials.push(material);
    return material;
  }

  glow(
    geometry: BufferGeometry,
    material: Material,
    parent: Object3D,
    position: [number, number, number] = [0, 0, 0],
    rotation: [number, number, number] = [0, 0, 0],
  ): Mesh {
    this.geometries.push(geometry);
    const part = new Mesh(geometry, material);
    part.position.set(...position);
    part.rotation.set(...rotation);
    part.userData.noOutline = true;
    parent.add(part);
    return part;
  }

  dispose(): void {
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}

/** Walec jednostkowy (wysokość 1 wzdłuż Y) rozpięty między dwoma punktami. */
function stretch(mesh: Mesh, a: Vector3, b: Vector3, thickness: number): void {
  const length = a.distanceTo(b);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(thickness, Math.max(length, 1e-4), thickness);
  mesh.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
}

/** Kolano dwuczłonowej nogi (dwa odcinki o długościach l1, l2) wygięte w stronę `bend`. */
function kneeOf(
  hip: Vector3,
  foot: Vector3,
  l1: number,
  l2: number,
  bend: Vector3,
): Vector3 {
  const delta = foot.clone().sub(hip);
  const d = Math.min(Math.max(delta.length(), 1e-3), l1 + l2 - 1e-3);
  const dir = delta.normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const side = bend
    .clone()
    .sub(dir.clone().multiplyScalar(bend.dot(dir)))
    .normalize();
  return hip.clone().add(dir.multiplyScalar(a)).add(side.multiplyScalar(h));
}

function interpolate(enemy: Enemy, alpha: number, root: Group): void {
  const { previous: a, current: b } = enemy;
  const t = Math.max(0, Math.min(1, alpha));
  root.position.set(
    lerp(a.position.x, b.position.x, t),
    lerp(a.position.y, b.position.y, t),
    lerp(a.position.z, b.position.z, t),
  );
  const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  root.rotation.y = a.yaw + delta * t;
}

/** Upadek po śmierci: przechył i zsuw w kierunku trafienia (jak u humanoidów, bez zapadania w podłoże). */
function collapse(enemy: Enemy, root: Group, inner: Group): boolean {
  const b = enemy.current;
  const death =
    b.state === 'dead' && b.death && b.stateTimeS < b.death.durationS
      ? b.death
      : null;
  root.visible = (b.state !== 'dead' || death !== null) && !enemy.removed;
  inner.quaternion.identity();
  if (!death) return false;
  const pose = deathPose(b.stateTimeS / death.durationS, false, tuning.enemies);
  root.position.x = b.position.x + death.dir.x * pose.slide;
  root.position.z = b.position.z + death.dir.z * pose.slide;
  const axis = new Vector3(death.dir.z, 0, -death.dir.x)
    .applyAxisAngle(UP, -root.rotation.y)
    .normalize();
  inner.quaternion.setFromAxisAngle(axis, pose.tilt);
  return true;
}

const walkPhase = (enemy: Enemy, alpha: number, stride: number): number => {
  const { previous: a, current: b } = enemy;
  return (lerp(a.distance, b.distance, alpha) / stride) * TWO_PI;
};

/** Pusty widok gniazda roju: samo gniazdo nie ma bryły, widać tylko jego kule. */
export class NullView {
  readonly root = new Group();
  render(): void {}
  dispose(): void {
    this.root.removeFromParent();
  }
}

/**
 * Pająk (B-Z18): czworonożny robot ~0,9 m z szerokim rozstawem nóg i odwłokiem z działkiem.
 * Nogi chodzą procedurą (droga stóp z `current.distance`, dwa człony z kolanem), skok pokazuje przysiad,
 * podkulone nogi w locie i przysiad po lądowaniu. Odwłok (słaby punkt) ma świecącą płytę z góry.
 */
export class SpiderView {
  readonly root = new Group();
  private readonly inner = new Group();
  private readonly body = new Group();
  private readonly parts = new Parts();
  private readonly legs: {
    hip: Vector3;
    rest: Vector3;
    phase: number;
    thigh: Mesh;
    shin: Mesh;
    foot: Mesh;
  }[] = [];
  private readonly eyes: Mesh[] = [];
  private readonly barrel: Mesh;
  private readonly plate: Mesh;

  constructor(private readonly enemy: Enemy) {
    const p = this.parts;
    this.root.add(this.inner);
    this.inner.add(this.body);
    // Przedtułów z oczami, odwłok z działkiem i płytą słabego punktu.
    p.mesh(
      new BoxGeometry(0.42, 0.22, 0.46),
      'enemyDark',
      this.body,
      [0, 0.5, 0.2],
    );
    p.mesh(
      new SphereGeometry(0.3, 10, 8),
      'enemy',
      this.body,
      [0, 0.6, -0.28],
      [0, 0, 0],
      'abdomen',
    ).scale.set(1.05, 0.95, 1.5);
    this.plate = p.mesh(
      new BoxGeometry(0.3, 0.05, 0.42),
      'enemyGlow',
      this.body,
      [0, 0.88, -0.28],
      [0, 0, 0],
      'weakPlate',
    );
    this.barrel = p.mesh(
      new CylinderGeometry(0.035, 0.045, 0.55, 6),
      'enemyDark',
      this.body,
      [0, 0.72, 0.28],
      [Math.PI / 2, 0, 0],
      'barrel',
    );
    p.mesh(
      new BoxGeometry(0.16, 0.14, 0.2),
      'enemy',
      this.body,
      [0, 0.72, 0],
      [0, 0, 0],
    );
    for (const x of [-0.11, 0.11])
      for (const y of [0.53, 0.47])
        this.eyes.push(
          p.mesh(new SphereGeometry(0.035, 6, 4), 'enemyGlow', this.body, [
            x,
            y,
            0.44,
          ]),
        );
    const stance = (x: number, z: number): Vector3 =>
      new Vector3(x * 0.62, 0, z * 0.5);
    for (const [x, z, phase] of [
      [1, 1, 0],
      [-1, 1, Math.PI],
      [1, -1, Math.PI],
      [-1, -1, 0],
    ] as const) {
      this.legs.push({
        hip: new Vector3(x * 0.2, 0.5, z * 0.2),
        rest: stance(x, z),
        phase,
        thigh: p.mesh(
          new CylinderGeometry(0.5, 0.5, 1, 5),
          'enemyDark',
          this.body,
        ),
        shin: p.mesh(new CylinderGeometry(0.35, 0.5, 1, 5), 'enemy', this.body),
        foot: p.mesh(new SphereGeometry(0.05, 5, 4), 'enemyGlow', this.body),
      });
    }
  }

  render(alpha: number, frameDt = 1 / 60): void {
    void frameDt;
    const { enemy } = this;
    const b = enemy.current;
    interpolate(enemy, alpha, this.root);
    const move = b.move?.kind === 'hop' ? b.move : null;
    const phase = walkPhase(enemy, alpha, 1.15);
    const moving = Math.min(1, b.speed / 1.2);
    // Przysiad: zapowiedź skoku i bezbronność po lądowaniu; w locie nogi są podkulone.
    let crouch = 0;
    let tuck = 0;
    if (move) {
      const u = Math.min(1, move.t / Math.max(move.durationS, 1e-3));
      if (move.phase === 'windup') crouch = u;
      else if (move.phase === 'air') tuck = Math.sin(u * Math.PI);
      else crouch = 1 - u * 0.6;
    }
    this.body.position.y = -0.17 * crouch + 0.04 * tuck;
    this.body.rotation.x =
      move?.phase === 'air'
        ? -0.35 * Math.sin(Math.min(1, move.t / move.durationS) * Math.PI)
        : 0;
    for (const leg of this.legs) {
      const foot = leg.rest.clone();
      const swing = Math.sin(phase + leg.phase);
      foot.z += swing * 0.26 * moving;
      foot.y += Math.max(0, Math.cos(phase + leg.phase)) * 0.14 * moving;
      foot.x *= 1 + 0.25 * crouch;
      foot.lerp(new Vector3(leg.rest.x * 0.55, 0.38, leg.rest.z * 0.55), tuck);
      const hip = leg.hip.clone();
      hip.y += this.body.position.y;
      const bend = new Vector3(Math.sign(leg.rest.x) * 0.5, 1, 0.1);
      const knee = kneeOf(hip, foot, 0.55, 0.62, bend);
      stretch(leg.thigh, hip, knee, 0.045);
      stretch(leg.shin, knee, foot, 0.035);
      leg.foot.position.copy(foot);
    }
    // Zapowiedź i seria: oczy i płyta słabego punktu rozżarzone, lufa cofa się po strzale.
    const aiming = b.state === 'aim' || b.state === 'burst';
    const pulse = aiming ? 1.5 + Math.sin(b.stateTimeS * 40) * 0.4 : 1;
    for (const eye of this.eyes) eye.scale.setScalar(pulse);
    this.plate.scale.set(1, 1, aiming ? 1.1 : 1);
    this.barrel.position.z =
      0.28 - (b.shotTimeS !== undefined && b.shotTimeS < 0.1 ? 0.05 : 0);
    collapse(enemy, this.root, this.inner);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
    this.parts.dispose();
  }
}

/**
 * Mech-strażnik (B-Z18): dwunożny, ~3 m. Pancerz biały na grafitowej ramie, kokpit z czerwoną szybą,
 * karabin w prawej ręce, wyrzutnia rakiet na lewym ramieniu (unosi się przy zapowiedzi salwy), dwie
 * chłodnice z wentylatorami na plecach — świecą rozgrzane, po zniszczeniu gasną i czernieją. Przegrzany
 * mech klęka (pochył tułowia) i dymi. Budowa z prymitywów jak mech Złomiarza, bez szkieletu.
 */
export class SentinelMechView {
  readonly root = new Group();
  private readonly inner = new Group();
  private readonly body = new Group();
  private readonly torso = new Group();
  private readonly pod = new Group();
  private readonly parts = new Parts();
  private readonly legs: {
    hip: Vector3;
    rest: Vector3;
    phase: number;
    thigh: Mesh;
    shin: Mesh;
    foot: Mesh;
  }[] = [];
  private readonly radiators: {
    group: Group;
    blades: Mesh;
    glow: Mesh;
    material: MeshBasicMaterial;
    halo: Mesh;
  }[] = [];
  private readonly visor: Mesh;
  private readonly laser?: AimLaser;
  private spin = 0;
  private readonly cool = new Color(0x3a1408);
  private readonly hot = new Color(0xff6a2c);

  constructor(private readonly enemy: Enemy) {
    const p = this.parts;
    this.root.add(this.inner);
    this.inner.add(this.body);
    this.body.add(this.torso);
    // Miednica i biodra.
    p.mesh(
      new BoxGeometry(1.0, 0.32, 0.7),
      'enemyDark',
      this.body,
      [0, 1.42, 0],
    );
    // Tułów: biały pancerz z grafitowym karkiem.
    p.mesh(
      new BoxGeometry(1.35, 0.95, 0.95),
      'helixShell',
      this.torso,
      [0, 2.05, 0],
    );
    p.mesh(
      new BoxGeometry(1.1, 0.5, 0.6),
      'enemyDark',
      this.torso,
      [0, 1.7, 0.05],
    );
    // Kokpit: skośny daszek i czerwona szyba, zwrócone do przodu.
    p.mesh(
      new BoxGeometry(0.78, 0.34, 0.5),
      'helixShell',
      this.torso,
      [0, 2.7, 0.2],
    );
    this.visor = p.mesh(
      new BoxGeometry(0.62, 0.17, 0.08),
      'enemyGlow',
      this.torso,
      [0, 2.7, 0.47],
      [0.18, 0, 0],
      'cockpit',
    );
    // Prawe ramię z karabinem (lufa do przodu, +Z).
    p.mesh(
      new BoxGeometry(0.3, 0.7, 0.34),
      'enemyDark',
      this.torso,
      [0.86, 2.0, 0.1],
    );
    p.mesh(
      new BoxGeometry(0.22, 0.26, 0.9),
      'helixShell',
      this.torso,
      [0.86, 1.72, 0.6],
    );
    p.mesh(
      new CylinderGeometry(0.05, 0.06, 0.7, 6),
      'enemyDark',
      this.torso,
      [0.86, 1.74, 1.25],
      [Math.PI / 2, 0, 0],
    );
    // Lewe ramię: bark i wyrzutnia 3 rakiet na obrotowej ramie.
    p.mesh(
      new BoxGeometry(0.34, 0.5, 0.5),
      'enemyDark',
      this.torso,
      [-0.88, 2.2, 0],
    );
    this.torso.add(this.pod);
    this.pod.position.set(-0.9, 2.62, 0.05);
    p.mesh(
      new BoxGeometry(0.46, 0.3, 0.8),
      'helixShell',
      this.pod,
      [0, 0, 0.3],
    );
    for (const x of [-0.12, 0, 0.12])
      p.mesh(
        new CylinderGeometry(0.07, 0.07, 0.85, 8),
        'enemyDark',
        this.pod,
        [x, 0.04, 0.45],
        [Math.PI / 2, 0, 0],
      );
    p.mesh(
      new BoxGeometry(0.36, 0.06, 0.16),
      'enemyGlow',
      this.pod,
      [0, 0.18, 0.1],
    );
    // Plecy: dwie chłodnice (obudowa, obrotowy wentylator, rozżarzony dysk).
    const points = enemy.definition.radiators?.points ?? [];
    for (const point of points) {
      const group = new Group();
      group.position.set(point.x, point.y, point.z);
      this.body.add(group);
      p.mesh(
        new CylinderGeometry(0.34, 0.34, 0.18, 14),
        'enemyDark',
        group,
        [0, 0, 0.06],
        [Math.PI / 2, 0, 0],
        'radiatorHousing',
      );
      const material = p.basic(0x3a1408);
      const glow = p.glow(
        new CylinderGeometry(0.29, 0.29, 0.04, 14),
        material,
        group,
        [0, 0, -0.05],
        [Math.PI / 2, 0, 0],
      );
      const blades = p.mesh(
        new BoxGeometry(0.5, 0.04, 0.07),
        'enemy',
        group,
        [0, 0, -0.1],
        [0, 0, 0],
        'fan',
      );
      p.mesh(new BoxGeometry(0.07, 0.04, 0.5), 'enemy', blades, [0, 0, 0]);
      const halo = p.glow(
        new TorusGeometry(0.36, 0.03, 4, 18),
        p.basic(0xff7a38, 0.6, true),
        group,
        [0, 0, -0.04],
      );
      this.radiators.push({ group, blades, glow, material, halo });
    }
    // Nogi: dwa człony (udo, goleń) i stopa.
    for (const [x, phase] of [
      [1, 0],
      [-1, Math.PI],
    ] as const)
      this.legs.push({
        hip: new Vector3(x * 0.42, 1.38, 0),
        rest: new Vector3(x * 0.48, 0.08, 0),
        phase,
        thigh: p.mesh(
          new CylinderGeometry(0.5, 0.42, 1, 6),
          'helixShell',
          this.body,
        ),
        shin: p.mesh(
          new CylinderGeometry(0.34, 0.5, 1, 6),
          'enemyDark',
          this.body,
        ),
        foot: p.mesh(new BoxGeometry(0.46, 0.16, 0.8), 'enemy', this.body),
      });
    if (enemy.definition.laserSight) {
      this.laser = new AimLaser(enemy, 0.02);
      this.root.add(this.laser.mesh);
    }
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const { enemy } = this;
    const b = enemy.current;
    interpolate(enemy, alpha, this.root);
    const phase = walkPhase(enemy, alpha, 2.4);
    const moving = Math.min(1, b.speed / 1.2);
    const machine = b.machine?.radiators;
    const overheated = (machine?.overheatS ?? 0) > 0;
    // Przegrzany mech klęka: tułów pochyla się do przodu, ciało opada.
    const kneel = overheated ? 1 : 0;
    this.body.position.y =
      Math.abs(Math.sin(phase)) * 0.05 * moving - 0.22 * kneel;
    this.torso.rotation.x = 0.28 * kneel;
    for (const leg of this.legs) {
      const foot = leg.rest.clone();
      foot.z += Math.sin(phase + leg.phase) * 0.5 * moving;
      foot.y += Math.max(0, Math.cos(phase + leg.phase)) * 0.28 * moving;
      if (kneel) foot.z += leg.rest.x > 0 ? 0.35 : -0.15;
      const hip = leg.hip.clone();
      const knee = kneeOf(hip, foot, 0.9, 0.98, new Vector3(0, 0, 1));
      stretch(leg.thigh, hip, knee, 0.2);
      stretch(leg.shin, knee, foot, 0.17);
      leg.foot.position.set(foot.x, foot.y + 0.05, foot.z + 0.1);
    }
    const salvo = machine?.salvo ?? false;
    this.pod.rotation.x = lerp(this.pod.rotation.x, salvo ? -0.55 : 0, 0.2);
    this.visor.scale.y = b.state === 'aim' ? 1.5 : 1;
    const heat = machine?.heat ?? 0;
    this.spin += frameDt * (2 + heat * 14);
    for (const [index, radiator] of this.radiators.entries()) {
      const alive = machine?.alive[index] ?? true;
      radiator.blades.visible = alive;
      radiator.halo.visible = alive && heat > 0.5;
      radiator.blades.rotation.z = this.spin * (index % 2 ? 1 : -1);
      radiator.material.color.copy(
        alive ? this.cool.clone().lerp(this.hot, heat) : new Color(0x0c0806),
      );
      radiator.glow.scale.setScalar(alive ? 1 : 0.8);
    }
    this.laser?.render(this.root);
    collapse(enemy, this.root, this.inner);
  }

  dispose(): void {
    this.laser?.dispose();
    this.root.removeFromParent();
    this.root.clear();
    this.parts.dispose();
  }
}

/**
 * Wieżyczka laserowa (B-Z18): trzy nogi (stanowisko stałe) albo podwozie z modelu `enemy_laser_rover`
 * (`drive`), kolumna i biała kopuła Helixy z dużą soczewką. Głowica obraca się
 * wraz z kierunkiem wiązki. Zapowiedź to cienka czerwona linia, wiązka — jasny walec (rdzeń i poświata)
 * na wysokości soczewki, do pierwszej przeszkody; soczewka rozżarza się z nagrzaniem i stygnie w przerwie.
 */
export class LaserTurretView {
  readonly root = new Group();
  private readonly parts = new Parts();
  private readonly head = new Group();
  private readonly beam = new Group();
  private readonly core: Mesh;
  private readonly aura: Mesh;
  private readonly line: Mesh;
  private readonly lensMaterial: MeshBasicMaterial;
  private readonly ringMaterial: MeshBasicMaterial;
  private readonly cool = new Color(0x2a0c08);
  private readonly hot = new Color(0xff5030);
  private readonly lensZ = 0.36;
  /** Nogi, kolumna i kopuła z prymitywów; znikają po wczytaniu modelu z podwoziem. */
  private readonly stand: Object3D[] = [];
  private chassis: RoverChassis | null = null;
  private disposed = false;

  constructor(
    private readonly enemy: EnemyVisual,
    loadModels = true,
  ) {
    const p = this.parts;
    const def = enemy.definition;
    const height = def.beam?.heightM ?? 1.1;
    this.root.add(this.head);
    // Podstawa: trzy nogi i kolumna.
    this.stand.push(
      p.mesh(new CylinderGeometry(0.16, 0.2, 0.7, 8), 'enemyDark', this.root, [
        0,
        height * 0.45,
        0,
      ]),
    );
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * TWO_PI + Math.PI / 6;
      const leg = p.mesh(
        new CylinderGeometry(0.5, 0.5, 1, 5),
        'helixShell',
        this.root,
      );
      stretch(
        leg,
        new Vector3(0, height * 0.6, 0),
        new Vector3(Math.sin(angle) * 0.7, 0, Math.cos(angle) * 0.7),
        0.07,
      );
      this.stand.push(
        leg,
        p.mesh(new SphereGeometry(0.07, 6, 4), 'enemyDark', this.root, [
          Math.sin(angle) * 0.7,
          0.03,
          Math.cos(angle) * 0.7,
        ]),
      );
    }
    // Głowica: kopuła, pierścień i soczewka (+Z).
    this.head.position.y = height;
    const housing = p.mesh(
      new CylinderGeometry(0.3, 0.34, 0.14, 14),
      'enemyDark',
      this.head,
      [0, 0, 0.3],
    );
    housing.rotation.x = Math.PI / 2;
    this.stand.push(
      housing,
      p.mesh(
        new SphereGeometry(0.42, 14, 10),
        'helixShell',
        this.head,
        [0, 0, -0.04],
      ),
    );
    this.ringMaterial = p.basic(0x2a0c08);
    p.glow(
      new TorusGeometry(0.29, 0.035, 6, 22),
      this.ringMaterial,
      this.head,
      [0, 0, this.lensZ - 0.02],
    );
    this.lensMaterial = p.basic(0x2a0c08);
    p.glow(
      new CylinderGeometry(0.22, 0.2, 0.06, 18),
      this.lensMaterial,
      this.head,
      [0, 0, this.lensZ - 0.01],
      [Math.PI / 2, 0, 0],
    );
    // Wiązka: walec jednostkowy wzdłuż +Z, skalowany długością i grubością.
    this.head.add(this.beam);
    this.beam.position.z = this.lensZ;
    this.beam.rotation.x = Math.PI / 2;
    const radius = def.beam?.radiusM ?? 0.05;
    this.core = p.glow(
      new CylinderGeometry(radius * 0.5, radius * 0.5, 1, 8, 1, true),
      p.basic(0xfff0e6, 1),
      this.beam,
    );
    this.aura = p.glow(
      new CylinderGeometry(radius * 1.7, radius * 1.7, 1, 10, 1, true),
      p.basic(0xff2418, 0.55, true),
      this.beam,
    );
    this.line = p.glow(
      new CylinderGeometry(0.012, 0.012, 1, 5, 1, true),
      p.basic(0xff3a2a, 0.8),
      this.beam,
    );
    for (const mesh of [this.core, this.aura, this.line]) mesh.visible = false;
    if (loadModels && def.drive && def.model)
      void loadEnemyModel(def.model).then((source) => {
        if (source && !this.disposed) this.useRover(source.clone(true), height);
      });
  }

  private useRover(model: Object3D, height: number): void {
    const head = model.getObjectByName('turret_head');
    const chassis = RoverChassis.from(
      model,
      this.enemy.definition.drive!.wheelRadiusM,
    );
    if (!head || !chassis) return;
    for (const part of this.stand) part.removeFromParent();
    this.chassis = chassis;
    this.root.add(chassis.root);
    // Soczewka i wiązka zostają z kodu; bryła głowicy ma pivot na ziemi, a ten widok na wysokości soczewki.
    head.position.y = -height;
    this.head.add(head);
    chassis.headMount.add(this.head);
  }

  render(alpha: number): void {
    const { enemy } = this;
    const b = enemy.current;
    const a = enemy.previous;
    const t = Math.max(0, Math.min(1, alpha));
    this.root.position.set(
      lerp(a.position.x, b.position.x, t),
      lerp(a.position.y, b.position.y, t),
      lerp(a.position.z, b.position.z, t),
    );
    const delta = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    const yaw = a.yaw + delta * t;
    if (this.chassis && b.chassis)
      this.chassis.render(a.chassis ?? b.chassis, b.chassis, t, this.head, yaw);
    else this.head.rotation.y = yaw;
    this.root.visible = !enemy.removed;
    const beam = b.machine?.beam;
    const length = Math.max(0.1, (beam?.lengthM ?? 0) - this.lensZ);
    const on = beam?.on ?? false;
    const warning = beam?.warning ?? false;
    const flicker = on ? 0.9 + Math.sin(b.stateTimeS * 90) * 0.1 : 1;
    this.core.visible = on;
    this.aura.visible = on;
    this.line.visible = warning;
    for (const mesh of [this.core, this.aura, this.line]) {
      mesh.scale.y = length;
      mesh.position.y = length / 2;
    }
    this.aura.scale.x = this.aura.scale.z = flicker;
    const heat = beam?.heat ?? 0;
    const glow = this.cool.clone().lerp(this.hot, on || warning ? 1 : heat);
    this.lensMaterial.color.copy(glow);
    this.ringMaterial.color.copy(glow);
    if (enemy.dormant)
      for (const material of [this.lensMaterial, this.ringMaterial])
        material.color.setHex(0x1a1416);
  }

  dispose(): void {
    this.disposed = true;
    this.root.removeFromParent();
    this.root.clear();
    this.parts.dispose();
  }
}
