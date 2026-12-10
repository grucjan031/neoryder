import {
  AdditiveBlending,
  Bone,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  RingGeometry,
  SkinnedMesh,
  Vector3,
} from 'three';
import type { Material } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';
import { EnemyFlinch } from '../enemies/enemyFlinch';
import type { Enemy, EnemySnapshot } from '../enemies/types';
import { getMaterial, gradientMap } from './materials';
import { clamp01, mutantPose, type Euler3 } from './mutantPose';
import { assetTexture } from './surfaceTextures';

const TAU = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const MODEL_URL = '/assets/models/enemy_goliat.glb';
/** Znaczniki nad podłogą, nad kałużami i kalkomaniami. */
const MARK_Y = 0.06;
const GLOWING = ['hot', 'serum', 'eye'];

interface Cloud {
  points: Points<BufferGeometry, PointsMaterial>;
  pos: Float32Array;
  vel: Float32Array;
  life: Float32Array;
  next: number;
  gravity: number;
}

/**
 * GOLIAT — mutant z laboratorium Kurogane (boss3). Model ze szkieletem z `tools/models/goliat.py`;
 * pozy liczy `mutantPose`, a widok dochodzi do nich wygładzaniem. Rysuje też znaczniki ataków na
 * podłodze (czerwień wroga) i pierścień Rezonansu (magenta). Tylko render.
 */
export class MutantView {
  readonly root = new Group();
  private readonly body = new Group();
  /** Znaczniki i cząstki w przestrzeni świata, dołączane obok `root`. */
  private readonly world = new Group();
  private readonly bones = new Map<string, Bone>();
  private readonly materials: Material[] = [];
  private readonly geometries: BufferGeometry[] = [];
  private readonly mats: Record<string, Material>;
  private readonly burnt: MeshToonMaterial;
  private readonly eye: MeshBasicMaterial;
  private readonly laneMaterial: MeshBasicMaterial;
  private readonly markMaterial: MeshBasicMaterial;
  private readonly ringMaterial: MeshBasicMaterial;
  private readonly orbMaterial: MeshBasicMaterial;
  private readonly lane: Mesh;
  private readonly disc: Mesh;
  private readonly rim: Mesh;
  private readonly ringWall: Mesh;
  private readonly ringFloor: Mesh;
  private readonly ball: Mesh;
  private readonly ballCore: Mesh;
  private readonly orb: Mesh;
  private readonly embers: Cloud;
  private readonly dust: Cloud;
  private readonly flinch: EnemyFlinch;
  private readonly off: (() => void)[] = [];
  private readonly hand = new Vector3();
  private hipsY = 0;
  private timeS = 0;
  private gait = 0;
  private drop = 0;
  private heat = 0;
  private phase = 1;
  private emberDebt = 0;
  private disposed = false;

  constructor(
    readonly enemy: Enemy,
    bus?: EventBus,
    id: EntityId = enemy.id,
  ) {
    const t = tuning.render.mutant;
    this.flinch = new EnemyFlinch(id, bus);
    const keep = <T extends Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };
    const toon = (color: string) =>
      keep(new MeshToonMaterial({ color, gradientMap, vertexColors: true }));
    const glow = (color: string | Color) =>
      keep(new MeshBasicMaterial({ color, toneMapped: false }));
    const skin = toon(t.skinColor);
    this.burnt = toon(t.burntColor);
    this.burnt.emissive.set(t.emberColor);
    this.burnt.emissiveIntensity = 0;
    assetTexture('surfaces', 'gol_skin', (map) => {
      if (this.disposed) return;
      skin.map = map;
      skin.needsUpdate = true;
    });
    assetTexture('surfaces', 'gol_hide_burnt', (map) => {
      if (this.disposed) return;
      this.burnt.map = this.burnt.emissiveMap = map;
      this.burnt.needsUpdate = true;
    });
    this.eye = glow(getMaterial('enemyGlow').color.clone());
    this.mats = {
      skin,
      burnt: this.burnt,
      cloth: toon(t.clothColor),
      metal: toon(t.metalColor),
      rubber: toon(t.rubberColor),
      plate: toon(t.plateColor),
      tooth: toon(t.toothColor),
      hot: glow(t.emberColor),
      serum: glow(t.serumColor),
      eye: this.eye,
    };
    this.root.add(this.body);

    const flat = (color: string | Color, opacity = 0) =>
      keep(
        new MeshBasicMaterial({
          color,
          opacity,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          toneMapped: false,
          blending: AdditiveBlending,
        }),
      );
    const add = (geometry: BufferGeometry, material: Material) => {
      this.geometries.push(geometry);
      const mesh = new Mesh(geometry, material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.userData.noOutline = true;
      mesh.renderOrder = 6;
      this.world.add(mesh);
      return mesh;
    };
    const red = getMaterial('enemyGlow').color;
    const power = getMaterial('power').color;
    this.markMaterial = flat(red.clone());
    this.laneMaterial = flat(red.clone());
    this.ringMaterial = flat(power.clone());
    this.orbMaterial = flat(power.clone());
    const down = -Math.PI / 2;
    // Tor szarży wzdłuż +Z od początku układu.
    this.lane = add(
      new PlaneGeometry(1, 1).rotateX(down).translate(0, 0, 0.5),
      this.laneMaterial,
    );
    this.disc = add(new CircleGeometry(1, 48).rotateX(down), this.laneMaterial);
    this.rim = add(
      new RingGeometry(0.93, 1, 56).rotateX(down),
      this.markMaterial,
    );
    this.ringWall = add(
      new CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0),
      this.ringMaterial,
    );
    this.ringFloor = add(
      new RingGeometry(0.86, 1, 72).rotateX(down),
      this.ringMaterial,
    );
    this.ball = add(new IcosahedronGeometry(0.46, 2), flat(t.emberColor, 0.55));
    this.ballCore = add(
      new IcosahedronGeometry(0.28, 2),
      flat(t.fireCoreColor, 1),
    );
    this.orb = add(new IcosahedronGeometry(1, 2), this.orbMaterial);
    this.embers = this.cloud(t.emberCount, t.emberColor, 0.05, true);
    this.dust = this.cloud(t.dustCount, t.dustColor, 0.16, false);

    if (typeof window !== 'undefined') void this.load();
    if (!bus) return;
    const spread = (k: number) => (Math.random() - 0.5) * k;
    this.off.push(
      bus.on('boss_phase', (e) => {
        if (e.id === id) this.phase = e.phase;
      }),
      bus.on('boss_landed', (e) => {
        if (e.id !== id) return;
        const at = { ...e.point, y: e.point.y + 0.15 };
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * TAU;
          const vel: Euler3 = [Math.sin(a) * 6, 1.2 + Math.random(), 0];
          vel[2] = Math.cos(a) * 6;
          this.spray(this.dust, at, vel, 0.8);
        }
      }),
      bus.on('boss_wall_impact', (e) => {
        if (e.id !== id) return;
        for (let i = 0; i < 46; i++)
          this.spray(
            this.dust,
            e.point,
            [spread(7), Math.random() * 4.5, spread(7)],
            0.6 + Math.random() * 0.6,
          );
      }),
    );
  }

  private cloud(
    count: number,
    color: string,
    size: number,
    fire: boolean,
  ): Cloud {
    const pos = new Float32Array(count * 3).fill(-999);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(pos, 3));
    this.geometries.push(geometry);
    const material = new PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: fire ? 1 : 0.55,
      depthWrite: false,
      toneMapped: !fire,
      ...(fire ? { blending: AdditiveBlending } : {}),
    });
    this.materials.push(material);
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    points.userData.noOutline = true;
    this.world.add(points);
    return {
      points,
      pos,
      vel: new Float32Array(count * 3),
      life: new Float32Array(count),
      next: 0,
      gravity: fire ? 1.5 : -5,
    };
  }

  private spray(c: Cloud, at: Vec3, vel: Euler3, life: number): void {
    const k = c.next;
    c.next = (k + 1) % c.life.length;
    c.pos.set([at.x, at.y, at.z], k * 3);
    c.vel.set(vel, k * 3);
    c.life[k] = life;
  }

  private tickCloud(c: Cloud, dt: number): void {
    for (let k = 0; k < c.life.length; k++) {
      if (c.life[k]! <= 0) continue;
      c.life[k]! -= dt;
      if (c.life[k]! <= 0) {
        c.pos[k * 3 + 1] = -999;
        continue;
      }
      c.vel[k * 3 + 1]! += c.gravity * dt;
      for (let i = k * 3; i < k * 3 + 3; i++) c.pos[i]! += c.vel[i]! * dt;
    }
    c.points.geometry.attributes.position!.needsUpdate = true;
  }

  private async load(): Promise<void> {
    try {
      const { scene } = await new GLTFLoader().loadAsync(MODEL_URL);
      if (this.disposed) return;
      scene.traverse((node) => {
        if (node instanceof Bone) this.bones.set(node.name, node);
        if (!(node instanceof SkinnedMesh)) return;
        const source = node.material as Material;
        node.material = this.mats[source.name] ?? this.mats.metal!;
        source.dispose();
        node.frustumCulled = false;
        if (GLOWING.includes(source.name)) node.userData.noOutline = true;
        this.geometries.push(node.geometry);
      });
      this.hipsY = this.bones.get('hips')?.position.y ?? 0;
      this.body.add(scene);
    } catch {
      console.warn(`Brak modelu ${MODEL_URL}; GOLIAT bez bryły.`);
    }
  }

  private handPoint(name: string): Vector3 {
    const bone = this.bones.get(name);
    if (!bone) return this.hand.copy(this.root.position).setY(3);
    return bone.localToWorld(this.hand.set(0, -0.3, 0.1));
  }

  render(alpha: number, frameDt = 1 / 60): void {
    const t = tuning.render.mutant;
    const dt = Math.max(0, Math.min(0.1, frameDt));
    const { previous: a, current: b } = this.enemy;
    const k = clamp01(alpha);
    const mix = (x: number, y: number) => x + (y - x) * k;
    const offset = this.enemy.definition.body?.controllerOffset ?? 0;
    const floor = mix(a.position.y, b.position.y) - offset;
    this.root.position.set(
      mix(a.position.x, b.position.x),
      floor + mix(a.airM ?? 0, b.airM ?? 0),
      mix(a.position.z, b.position.z),
    );
    this.root.rotation.y = a.yaw + wrap(b.yaw - a.yaw) * k;
    this.root.visible = !this.enemy.removed;
    if (!this.world.parent && this.root.parent)
      this.root.parent.add(this.world);
    this.timeS += dt;
    this.gait += (b.speed * dt * TAU) / t.strideM;
    this.tickCloud(this.embers, dt);
    this.tickCloud(this.dust, dt);

    const pose = mutantPose(b, this.timeS, this.gait);
    // Cios trafia w pozę od razu, zapowiedzi i powroty płyną.
    const running = b.speed > 0.4;
    const rate =
      b.state === 'swing' ? t.strikeRate : running ? t.runRate : t.easeRate;
    const ease = 1 - Math.exp(-rate * dt);
    for (const [name, bone] of this.bones) {
      const [x, y, z] =
        name === 'jaw'
          ? [pose.jaw, 0, 0]
          : name === 'hips'
            ? [pose.pitch, 0, 0]
            : (pose.bones[name] ?? [0, 0, 0]);
      const r = bone.rotation;
      r.x += (x - r.x) * ease;
      r.y += (y - r.y) * ease;
      r.z += (z - r.z) * ease;
    }
    this.drop += (pose.drop - this.drop) * ease;
    const hips = this.bones.get('hips');
    if (hips) hips.position.y = this.hipsY - this.drop;
    const flinch = this.flinch.sample(dt, this.root.rotation.y) * 0.08;
    this.body.rotation.x = flinch * this.flinch.pitch;
    this.body.rotation.z = flinch * this.flinch.roll;

    const dead = b.state === 'dead';
    const lead =
      b.state === 'telegraph' && b.attack
        ? clamp01(b.stateTimeS / Math.max(0.01, b.attack.telegraphS))
        : 0;
    const throwing = b.attack?.kind === 'fan' && b.state === 'telegraph';
    const heat = dead
      ? 0
      : t.heatBase + t.heatPerPhase * (this.phase - 1) + (throwing ? lead : 0);
    this.heat += (heat - this.heat) * (1 - Math.exp(-5 * dt));
    this.burnt.emissiveIntensity =
      this.heat * (1 + 0.18 * Math.sin(this.timeS * 5.3));
    this.eye.color
      .copy(getMaterial('enemyGlow').color)
      .multiplyScalar(dead ? 0.1 : 1 + 0.5 * lead);

    this.root.updateMatrixWorld(true);
    this.renderMarks(b, lead, floor);
    this.renderPower(b, lead);
    if (!dead) this.renderFire(dt, throwing, lead);
  }

  private renderMarks(s: EnemySnapshot, lead: number, floor: number): void {
    const warning = s.state === 'telegraph';
    const field =
      warning || (s.state === 'swing' && s.field?.kind === 'leap')
        ? s.field
        : undefined;
    const lane = field?.kind === 'charge' ? field : undefined;
    const area =
      field?.kind === 'leap' || field?.kind === 'swipe' ? field : undefined;
    const strength = warning ? lead : 1;
    this.lane.visible = !!lane;
    this.disc.visible = this.rim.visible = !!area;
    this.laneMaterial.opacity = 0.1 + 0.2 * strength;
    this.markMaterial.opacity = 0.35 + 0.6 * strength;
    if (lane) {
      this.lane.position.set(lane.center.x, floor + MARK_Y, lane.center.z);
      this.lane.rotation.y = lane.yaw;
      const grow = 0.25 + 0.75 * Math.min(1, strength * 1.6);
      this.lane.scale.set(lane.halfWidthM * 2, 1, lane.lengthM * grow);
    }
    if (area) {
      for (const mesh of [this.disc, this.rim])
        mesh.position.set(area.center.x, floor + MARK_Y, area.center.z);
      this.rim.scale.setScalar(area.radiusM);
      this.disc.scale.setScalar(area.radiusM * Math.max(0.05, strength));
    }
  }

  private renderPower(s: EnemySnapshot, lead: number): void {
    const ring = s.ring;
    this.ringWall.visible = this.ringFloor.visible = !!ring;
    if (ring) {
      this.ringMaterial.opacity = 0.25 + 0.55 * (1 - ring.radiusM / ring.maxM);
      for (const mesh of [this.ringWall, this.ringFloor])
        mesh.position.set(ring.center.x, ring.center.y + MARK_Y, ring.center.z);
      this.ringWall.scale.set(ring.radiusM, 0.5, ring.radiusM);
      this.ringFloor.scale.setScalar(ring.radiusM);
    }
    this.orb.visible = s.attack?.kind === 'wave' && s.state === 'telegraph';
    if (!this.orb.visible) return;
    const p = this.root.position;
    this.orb.position.set(p.x, p.y + 2.1, p.z);
    this.orb.scale.setScalar(
      2.9 - 1.6 * lead + 0.1 * Math.sin(this.timeS * 40),
    );
    this.orbMaterial.opacity = 0.08 + 0.26 * lead;
  }

  private renderFire(dt: number, throwing: boolean, lead: number): void {
    this.ball.visible = this.ballCore.visible = throwing;
    if (throwing) {
      const at = this.handPoint('handL');
      const size =
        (0.15 + 0.95 * lead) * (1 + 0.12 * Math.sin(this.timeS * 31));
      for (const mesh of [this.ball, this.ballCore]) {
        mesh.position.copy(at);
        mesh.scale.setScalar(size);
      }
    }
    // Żar z pięści: gęstszy z fazą i przy formowaniu kuli.
    this.emberDebt +=
      dt *
      tuning.render.mutant.emberPerS *
      (this.phase - 0.6 + (throwing ? 4 : 0));
    const r = () => (Math.random() - 0.5) * 0.5;
    for (; this.emberDebt >= 1; this.emberDebt--) {
      const p = this.handPoint(
        throwing || Math.random() < 0.5 ? 'handL' : 'handR',
      );
      this.spray(
        this.embers,
        { x: p.x + r(), y: p.y + r(), z: p.z + r() },
        [r(), 0.7 + Math.random(), r()],
        0.4 + Math.random() * 0.5,
      );
    }
  }

  dispose(): void {
    this.disposed = true;
    for (const off of this.off.splice(0)) off();
    this.flinch.dispose();
    this.world.removeFromParent();
    this.root.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
