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
  private readonly chain: Mesh;
  private readonly hookHead: Mesh;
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
    const head = new SphereGeometry(0.14, 10, 8);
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
      head,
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
    this.chain = new Mesh(box, chainMat);
    this.hookHead = new Mesh(head, headMat);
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
    for (const m of [this.sparks, this.flame, this.smoke]) {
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

  render(alpha: number, frameDt: number): void {
    const { previous: a, current: s } = this.enemy;
    this.ageS += Math.max(0, frameDt);
    const hide = () => {
      for (const m of this.frame.children) m.visible = false;
    };
    hide();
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
      const origin = {
        x: pos.x + Math.sin(yaw) * 0.5,
        y: pos.y + tuning.enemies.reach.hookOriginM,
        z: pos.z + Math.cos(yaw) * 0.5,
      };
      const end = move.hook ?? origin;
      if (move.phase === 'windup') {
        // Czerwona linia celownicza do gracza, hak kręci się nad ręką.
        const swing = this.ageS * 14;
        this.hookHead.position.set(
          origin.x + Math.cos(swing) * 0.35,
          origin.y + 0.15,
          origin.z + Math.sin(swing) * 0.35,
        );
        this.hookHead.visible = true;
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
      this.segment(this.chain, origin, end, 0.05);
      this.hookHead.position.set(end.x, end.y, end.z);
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
    this.frame.removeFromParent();
    this.sparks.dispose();
    this.flame.dispose();
    this.smoke.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
