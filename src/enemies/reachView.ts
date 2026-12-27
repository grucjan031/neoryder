import {
  AdditiveBlending,
  BoxGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { tuning } from '../core/tuning';
import type { Vec3 } from '../core/math';
import type { Enemy } from './types';

const RED = 0xff3028;
/** Rdzeń ognia przy dyszy (wartości > 1: tryb addytywny bez mapowania tonów daje biel). */
const FIRE_CORE = new Color(3, 2.5, 1.3);
const FIRE_MID = new Color(2.8, 1.25, 0.18);
const FIRE_TIP = new Color(2.6, 0.22, 0.04);
const SMOKE = new Color(0x1c1816);
const lift = 0.05;
const QUARTER = new Matrix4().makeRotationZ(Math.PI / 2);
const LINK_TINTS = [new Color(1, 1, 1), new Color(0.5, 0.46, 0.46)] as const;

const basic = (color: number, opacity: number): MeshBasicMaterial =>
  new MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });

/** Pseudolosowa liczba 0..1 z dwóch liczb całkowitych: kosmetyka cząstek bez `Math.random`. */
function hash(i: number, j: number): number {
  const x = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Zapowiedzi i efekty mechanik partii 6 (B-Z19), czysto renderowe: linia i łańcuch haka Łańcuchowca,
 * krąg i pierścień fali Miażdżyciela, znacznik włazu z iskrami Szczura, stożek i cząstki ognia Miotacza,
 * sieć w locie Łapacza. Czyta `current.move` i `current.reach`; wszystko rysuje w układzie świata
 * (grupa z odwrotną macierzą korzenia wroga) i niczego nie symuluje.
 */
export class ReachView {
  private readonly frame = new Group();
  private readonly ground: Mesh;
  private readonly groundFill: Mesh;
  private readonly wave: Mesh;
  private readonly line: Mesh;
  private readonly chain: InstancedMesh;
  private readonly link = new Matrix4();
  private readonly linkPos = new Matrix4();
  private readonly hookHead = new Group();
  private readonly glow: Mesh;
  private hand?: Object3D;
  private held?: Object3D;
  private tip?: Object3D;
  private readonly cone: Mesh;
  private readonly net: Mesh;
  private readonly sparks: InstancedMesh;
  private readonly flame: InstancedMesh;
  private readonly smoke: InstancedMesh;
  private camKnown = false;
  private readonly cam = new Vector3();
  private readonly materials: MeshBasicMaterial[] = [];
  private readonly geometries: { dispose(): void }[] = [];
  private readonly inverse = new Matrix4();
  private readonly dummy = new Object3D();
  private readonly color = new Color();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private ageS = 0;

  constructor(
    private readonly enemy: Enemy,
    private readonly root: Object3D,
  ) {
    const k = tuning.enemies.reach;
    const ring = new RingGeometry(0.93, 1, 56);
    const fill = new CircleGeometry(1, 40);
    const wall = new CylinderGeometry(1, 1, 0.4, 48, 1, true);
    const box = new BoxGeometry(1, 1, 1);
    const cone = new ConeGeometry(1, 1, 24, 1, true);
    const netGeometry = new IcosahedronGeometry(0.5, 1);
    const spark = new SphereGeometry(0.035, 6, 4);
    const puff = new BoxGeometry(1, 1, 1);
    const puffSmoke = new SphereGeometry(0.5, 8, 6);
    this.geometries.push(
      ring,
      fill,
      wall,
      box,
      cone,
      netGeometry,
      spark,
      puff,
      puffSmoke,
    );
    const red = this.mat(RED, 1);
    const redFill = this.mat(RED, 0.22);
    const wallMat = this.mat(RED, 0.4);
    const lineMat = this.mat(RED, 0.35);
    const chainMat = this.mat(0x6b1511, 0.95);
    const headMat = this.mat(RED, 1);
    const coneMat = this.mat(0xff6a1a, 0.025);
    coneMat.blending = AdditiveBlending;
    const netMat = new MeshBasicMaterial({
      color: 0xffb0a0,
      wireframe: true,
      transparent: true,
      opacity: 0.95,
      toneMapped: false,
    });
    this.materials.push(netMat);
    const sparkMat = this.mat(0xffe6a0, 1);
    const puffMat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      toneMapped: false,
      blending: AdditiveBlending,
    });
    const smokeMat = new MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.push(puffMat, smokeMat);
    this.ground = this.flat(ring, red);
    this.groundFill = this.flat(fill, redFill);
    this.wave = new Mesh(wall, wallMat);
    this.line = new Mesh(box, lineMat);
    // Ogniwo leży w płaszczyźnie XZ i jest wydłużone wzdłuż łańcucha; co drugie obraca się o 90 stopni.
    const link = new TorusGeometry(k.linkRadiusM, k.linkRadiusM * 0.3, 4, 10);
    link.rotateX(Math.PI / 2);
    link.scale(1, 1, 1.6);
    this.geometries.push(link);
    const reachM = this.enemy.definition.pull?.maxRangeM ?? 0;
    this.chain = new InstancedMesh(
      link,
      chainMat,
      reachM ? Math.ceil((reachM + k.linkSpareM) / k.linkPitchM) : 2,
    );
    for (let i = 0; i < this.chain.count; i++)
      this.chain.setColorAt(i, LINK_TINTS[i % 2]!);
    this.line.name = 'hookAim';
    this.chain.name = 'hookChain';
    this.hookHead.name = 'hookAnchor';
    const shaft = new Mesh(box, headMat);
    shaft.scale.set(0.026, 0.026, 0.16);
    this.hookHead.add(shaft);
    for (const sign of [-1, 1]) {
      const arm = new Mesh(box, headMat);
      arm.scale.set(0.024, 0.024, 0.1);
      arm.rotation.y = (-sign * Math.PI) / 4;
      arm.position.set(sign * 0.035, 0, 0.038);
      this.hookHead.add(arm);
    }
    this.hookHead.traverse((node) => {
      node.userData.noOutline = true;
    });
    const glowMat = this.mat(RED, 0.7);
    glowMat.blending = AdditiveBlending;
    glowMat.userData.bloom = true;
    this.glow = new Mesh(fill, glowMat);
    this.glow.name = 'hookGlow';
    this.glow.scale.setScalar(0.055);
    cone.translate(0, -0.5, 0);
    cone.rotateX(-Math.PI / 2);
    this.cone = new Mesh(cone, coneMat);
    this.net = new Mesh(netGeometry, netMat);
    this.sparks = new InstancedMesh(spark, sparkMat, k.sparkCount);
    this.flame = new InstancedMesh(puff, puffMat, k.flameParticles);
    this.smoke = new InstancedMesh(
      puffSmoke,
      smokeMat,
      Math.max(1, Math.round(k.flameParticles / 4)),
    );
    for (const m of [this.sparks, this.flame, this.smoke, this.chain]) {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
    }
    this.flame.instanceColor = null;
    this.smoke.renderOrder = 3;
    this.flame.renderOrder = 4;
    // Z bliska ogień blaknie, żeby nie zalewał ekranu; pozycję kamery zapamiętujemy przy rysowaniu.
    const fade = (
      _r: unknown,
      _s: unknown,
      camera: { getWorldPosition(v: Vector3): Vector3 },
    ) => {
      camera.getWorldPosition(this.cam);
      this.camKnown = true;
    };
    this.flame.onBeforeRender = fade;
    this.smoke.onBeforeRender = fade;
    for (const mesh of [
      this.ground,
      this.groundFill,
      this.wave,
      this.line,
      this.chain,
      this.glow,
      this.hookHead,
      this.cone,
      this.net,
      this.sparks,
      this.flame,
      this.smoke,
    ]) {
      mesh.userData.noOutline = true;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.frame.add(mesh);
    }
    this.ground.renderOrder = this.groundFill.renderOrder = 2;
    this.frame.matrixAutoUpdate = false;
    root.add(this.frame);
  }

  private mat(color: number, opacity: number): MeshBasicMaterial {
    const m = basic(color, opacity);
    this.materials.push(m);
    return m;
  }

  private flat(geometry: RingGeometry | CircleGeometry, m: MeshBasicMaterial) {
    const mesh = new Mesh(geometry, m);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }

  /** Odcinek `from`–`to` jako rozciągnięty prostopadłościan o grubości `w`. */
  private segment(mesh: Mesh, from: Vec3, to: Vec3, w: number): void {
    this.a.set(from.x, from.y, from.z);
    this.b.set(to.x, to.y, to.z);
    const length = Math.max(this.a.distanceTo(this.b), 1e-3);
    mesh.position.copy(this.a).add(this.b).multiplyScalar(0.5);
    mesh.scale.set(w, w, length);
    mesh.lookAt(this.b);
    mesh.visible = true;
  }

  /**
   * Ogniwa od dłoni do haka. Siatka ma skalę Z równą długości łańcucha (jak zwykły odcinek), a macierz każdego
   * ogniwa ją znosi, więc ogniwa się nie rozciągają. Zwis i fala gasną na obu końcach.
   */
  private links(from: Vec3, to: Vec3): void {
    const k = tuning.enemies.reach;
    const { chain, link, linkPos } = this;
    this.segment(chain, from, to, 1);
    const length = chain.scale.z;
    const max = chain.instanceMatrix.count;
    const n = Math.min(max, Math.max(2, Math.round(length / k.linkPitchM) + 1));
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      const loose = 4 * u * (1 - u);
      const wave = Math.sin(u * length * 2.4 - this.ageS * 34);
      linkPos.makeScale(1, 1, 1 / length);
      linkPos.setPosition(
        wave * loose * k.chainWaveM,
        -loose * length * k.chainSag,
        u - 0.5,
      );
      link.copy(linkPos);
      if (i % 2) link.multiply(QUARTER);
      chain.setMatrixAt(i, link);
    }
    chain.count = n;
    chain.instanceMatrix.needsUpdate = true;
  }

  render(alpha: number, frameDt: number): void {
    const { previous: a, current: s } = this.enemy;
    this.ageS += Math.max(0, frameDt);
    const hide = () => {
      for (const m of this.frame.children) m.visible = false;
    };
    hide();
    if (this.held) this.held.visible = true;
    if (s.state === 'dead' || this.enemy.removed) return;
    this.root.updateWorldMatrix(true, false);
    this.inverse.copy(this.root.matrixWorld).invert();
    this.frame.matrix.copy(this.inverse);
    this.frame.matrixWorldNeedsUpdate = true;
    const t = Math.max(0, Math.min(1, alpha));
    const pos: Vec3 = {
      x: a.position.x + (s.position.x - a.position.x) * t,
      y: a.position.y + (s.position.y - a.position.y) * t,
      z: a.position.z + (s.position.z - a.position.z) * t,
    };
    const move = s.move;
    if (move) this.renderMove(move, pos, s.yaw);
    if (s.reach?.flame?.on) this.renderFlame(s.reach.flame);
    const net = s.reach?.net?.flight;
    if (net) {
      this.net.position.set(net.x, net.y, net.z);
      this.net.rotation.set(this.ageS * 6, this.ageS * 4, 0);
      this.net.visible = true;
    }
  }

  private renderMove(
    move: NonNullable<Enemy['current']['move']>,
    pos: Vec3,
    yaw: number,
  ): void {
    const progress = Math.min(1, move.t / Math.max(move.durationS, 1e-6));
    if (move.kind === 'pull') {
      // Przed załadowaniem GLB bryła zastępcza ma własny węzeł dłoni.
      if (this.hand?.name !== 'DEF-handR') {
        this.hand =
          this.root.getObjectByName('DEF-handR') ??
          this.root.getObjectByName('hand_R');
        this.held = this.hand?.getObjectByName('baton');
        this.tip = this.held?.getObjectByName('baton_tip');
      }
      if (!this.hand) return;
      const origin = this.hand.getWorldPosition(this.a);
      if (move.phase === 'windup') {
        if (this.tip) {
          this.tip.getWorldPosition(this.glow.position);
          this.tip.getWorldQuaternion(this.glow.quaternion);
          this.glow.visible = true;
        }
        const dir = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
        this.segment(
          this.line,
          origin,
          {
            x: origin.x + dir.x * 12,
            y: origin.y - 0.15,
            z: origin.z + dir.z * 12,
          },
          0.03 + 0.03 * progress,
        );
        return;
      }
      const end = move.hook;
      if (!end) return;
      if (this.held) this.held.visible = false;
      this.links(origin, end);
      this.hookHead.position.set(end.x, end.y, end.z);
      const previous = this.enemy.previous.move?.hook;
      if (previous) this.b.copy(end).sub(previous);
      if (!previous || this.b.lengthSq() < 1e-10)
        this.b.set(Math.sin(yaw), 0, Math.cos(yaw));
      this.hookHead.quaternion.setFromUnitVectors(
        this.a.set(0, 0, 1),
        this.b.normalize(),
      );
      this.hookHead.visible = true;
      return;
    }
    if (move.kind === 'shockwave') {
      const radius = move.radiusM ?? 5;
      this.ground.position.set(pos.x, pos.y + lift, pos.z);
      this.groundFill.position.set(pos.x, pos.y + lift, pos.z);
      this.ground.visible = this.groundFill.visible = true;
      if (move.phase === 'windup') {
        this.ground.scale.setScalar(radius);
        this.groundFill.scale.setScalar(radius * (0.2 + 0.8 * progress));
        (this.ground.material as MeshBasicMaterial).opacity =
          0.45 + 0.4 * progress;
        return;
      }
      const wave = Math.max(0.05, move.waveM ?? 0);
      this.ground.scale.setScalar(wave);
      this.groundFill.visible = false;
      (this.ground.material as MeshBasicMaterial).opacity = 1;
      this.wave.position.set(pos.x, pos.y + 0.2, pos.z);
      this.wave.scale.set(wave, 1, wave);
      this.wave.visible = true;
      return;
    }
    if (move.kind === 'burrow' && move.to && move.phase === 'gone') {
      const hatch = move.to;
      this.ground.position.set(hatch.x, hatch.y + lift, hatch.z);
      this.groundFill.position.set(hatch.x, hatch.y + lift, hatch.z);
      this.ground.scale.setScalar(0.9);
      this.groundFill.scale.setScalar(0.9 * (0.3 + 0.7 * progress));
      (this.ground.material as MeshBasicMaterial).opacity =
        0.6 + 0.4 * progress;
      this.ground.visible = this.groundFill.visible = true;
      const n = this.sparks.count;
      for (let i = 0; i < n; i++) {
        const life = (this.ageS * (1.2 + hash(i, 1)) + hash(i, 2)) % 1;
        const angle = hash(i, 3) * Math.PI * 2;
        const r = 0.15 + hash(i, 4) * 0.6;
        this.dummy.position.set(
          hatch.x + Math.cos(angle) * r * (0.6 + life * 0.5),
          hatch.y +
            lift +
            life * tuning.enemies.reach.sparkRiseM * (0.5 + hash(i, 5)),
          hatch.z + Math.sin(angle) * r * (0.6 + life * 0.5),
        );
        this.dummy.scale.setScalar(1 - life * 0.7);
        this.dummy.updateMatrix();
        this.sparks.setMatrixAt(i, this.dummy.matrix);
      }
      this.sparks.instanceMatrix.needsUpdate = true;
      this.sparks.visible = true;
    }
  }

  private renderFlame(
    flame: NonNullable<NonNullable<Enemy['current']['reach']>['flame']>,
  ): void {
    const half = (flame.halfAngleDeg * Math.PI) / 180;
    const radius = Math.tan(half) * flame.rangeM;
    this.cone.position.set(flame.origin.x, flame.origin.y, flame.origin.z);
    this.cone.rotation.set(0, flame.yaw, 0);
    this.cone.scale.set(radius, flame.rangeM, radius);
    this.cone.visible = true;
    const n = this.flame.count;
    for (let i = 0; i < n; i++) {
      const life = (this.ageS * 2.6 + hash(i, 3) * 0.35 + i / n) % 1;
      const spread = (hash(i, 7) * 2 - 1) * half * 0.85 * (0.25 + life * 0.75);
      const lateral = (hash(i, 8) * 2 - 1) * half * 0.35;
      const yaw = flame.yaw + spread;
      const dist = 0.15 + life * flame.rangeM * 0.95;
      const rise = life * life * 0.5 + lateral * dist * 0.35;
      const x = flame.origin.x + Math.sin(yaw) * dist;
      const y = flame.origin.y - 0.1 + rise;
      const z = flame.origin.z + Math.cos(yaw) * dist;
      this.dummy.position.set(x, y, z);
      // Wydłużony kwadrat wzdłuż strugi: kierunek ruchu cząstki (wprzód i lekko w górę).
      this.a.set(x + Math.sin(yaw), y + 0.12 + life * 0.25, z + Math.cos(yaw));
      this.dummy.lookAt(this.a);
      const width = 0.08 + life * 0.32;
      const near = this.nearFade(x, y, z);
      this.dummy.scale.set(
        width * near,
        width * near,
        (0.35 + (1 - life) * 0.55) * (0.3 + 0.7 * near),
      );
      this.dummy.updateMatrix();
      this.flame.setMatrixAt(i, this.dummy.matrix);
      if (life < 0.3) this.color.copy(FIRE_CORE).lerp(FIRE_MID, life / 0.3);
      else this.color.copy(FIRE_MID).lerp(FIRE_TIP, (life - 0.3) / 0.7);
      // Szybko gaśnie: jasność maleje do zera na końcu stożka.
      this.color.multiplyScalar(Math.pow(1 - life, 0.35) * near * near);
      this.flame.setColorAt(i, this.color);
    }
    this.flame.instanceMatrix.needsUpdate = true;
    if (this.flame.instanceColor) this.flame.instanceColor.needsUpdate = true;
    this.flame.visible = true;
    const m = this.smoke.count;
    for (let i = 0; i < m; i++) {
      const life = (this.ageS * 1.1 + i / m) % 1;
      const yaw = flame.yaw + (hash(i, 21) * 2 - 1) * half * 0.6;
      const dist = flame.rangeM * (0.55 + life * 0.5);
      this.dummy.position.set(
        flame.origin.x + Math.sin(yaw) * dist,
        flame.origin.y + 0.1 + life * 0.9,
        flame.origin.z + Math.cos(yaw) * dist,
      );
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.setScalar(
        (0.3 + life * 0.7) *
          this.nearFade(
            this.dummy.position.x,
            this.dummy.position.y,
            this.dummy.position.z,
          ),
      );
      this.dummy.updateMatrix();
      this.smoke.setMatrixAt(i, this.dummy.matrix);
      this.color.copy(SMOKE).multiplyScalar(1 - life * 0.5);
      this.smoke.setColorAt(i, this.color);
    }
    this.smoke.instanceMatrix.needsUpdate = true;
    if (this.smoke.instanceColor) this.smoke.instanceColor.needsUpdate = true;
    this.smoke.visible = true;
  }

  /** 0..1: ogień gaśnie w promieniu ~3 m od kamery (limit krycia z bliska). */
  private nearFade(x: number, y: number, z: number): number {
    if (!this.camKnown) return 1;
    const d = Math.hypot(x - this.cam.x, y - this.cam.y, z - this.cam.z);
    return Math.max(0, Math.min(1, (d - 1.2) / 1.8));
  }

  dispose(): void {
    if (this.held) this.held.visible = true;
    this.frame.removeFromParent();
    this.sparks.dispose();
    this.flame.dispose();
    this.smoke.dispose();
    this.chain.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
