import {
  AdditiveBlending,
  AnimationMixer,
  type AnimationClip,
  Color,
  ShaderMaterial,
  Vector2,
  Vector4,
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  DoubleSide,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { tuning } from '../core/tuning';
import { SIM_DT } from '../core/loop';
import { angleDelta } from './locomotion';
import type { Vec3 } from '../core/math';
import type { Enemy } from './types';
import { motionClips } from './animation/motionPlayer';
import metadata from '../data/enemyMotions.json';
import { clamp, smooth } from './animation/motion';
import { crateGeometry, crateMaterial } from '../vfx/crateMesh';

const grips = new WeakMap<
  AnimationClip,
  { time: number; mid: Vector3; yaw: number }
>();
const unit = (u: number) => Math.min(1, Math.max(0, u));

/** Próbkujemy osobny szkielet, żeby nie naruszyć pozy ani wag miksera widoku. */
function crateGrip(clip: AnimationClip, root: Object3D, hand: Object3D) {
  const cached = grips.get(clip);
  if (cached) return cached;
  let model = hand;
  while (model.parent && model.parent !== root) model = model.parent;
  const copy = model.clone(true);
  const mixer = new AnimationMixer(copy);
  mixer.clipAction(clip).play();
  const left = copy.getObjectByName('DEF-handL')!;
  const right = copy.getObjectByName('DEF-handR')!;
  const a = new Vector3(),
    b = new Vector3();
  const end = clip.duration * metadata.Throw_Crate.windup;
  const grip = { time: 0, mid: new Vector3(0, Infinity, 0), yaw: 0 };
  const sample = (t: number) => {
    mixer.setTime(t);
    left.getWorldPosition(a);
    right.getWorldPosition(b);
    const y = (a.y + b.y) / 2;
    if (y < grip.mid.y) {
      grip.time = t / end;
      grip.mid.copy(a).lerp(b, 0.5);
      grip.yaw = Math.atan2(b.z - a.z, a.x - b.x);
    }
    return y;
  };
  // Najniższy klucz, potem minimum między sąsiednimi kluczami.
  const times =
    clip.tracks.find((track) => track.name === 'DEF-handR.quaternion')?.times ??
    clip.tracks[0]!.times;
  let best = 0;
  for (let i = 0; i < times.length && times[i]! <= end; i++) {
    const min = grip.mid.y;
    if (sample(times[i]!) < min) best = i;
  }
  let lo = times[best - 1] ?? 0,
    hi = times[best + 1] ?? end;
  while (hi - lo > 1e-5) {
    const third = (hi - lo) / 3;
    if (sample(lo + third) < sample(hi - third)) hi -= third;
    else lo += third;
  }
  mixer.stopAllAction();
  grips.set(clip, grip);
  return grip;
}

const RED = 0xff3028;
export function groundRingGeometry() {
  return new RingGeometry(0.93, 1, 56);
}
/** Bariera Orbis: biel i zieleń (akcent frakcji), bez cyanu. */
const SHIELD = 0x8dffb4;
const lift = 0.05;

const PANEL_VERTEX = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vView;
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = normalize(cameraPosition - world.xyz);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Półprzezroczysta tarcza: jaśniejsza krawędź (Fresnel), heksy, linie skanu i rozbłyski w punktach trafień. */
const PANEL_FRAGMENT = `
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uEdge;
uniform vec2 uSize;
uniform vec4 uHits[4];
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec3 vView;
float hexDist(vec2 p) {
  p = abs(p);
  return max(dot(p, normalize(vec2(1.0, 1.7320508))), p.x);
}
void main() {
  float fres = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 2.0);
  vec2 p = vec2(vUv.x * uSize.x, vUv.y * uSize.y) * 3.2;
  vec2 r = vec2(1.0, 1.7320508);
  vec2 h = r * 0.5;
  vec2 a = mod(p, r) - h;
  vec2 b = mod(p - h, r) - h;
  vec2 gv = dot(a, a) < dot(b, b) ? a : b;
  float hex = smoothstep(0.43, 0.5, hexDist(gv));
  float scan = 0.5 + 0.5 * sin(vUv.y * uSize.y * 28.0 - uTime * 2.5);
  float edge = smoothstep(0.08, 0.0, min(vUv.y, 1.0 - vUv.y) * uSize.y)
    + smoothstep(0.06, 0.0, min(vUv.x, 1.0 - vUv.x) * uSize.x);
  float flash = 0.0;
  for (int i = 0; i < 4; i++) {
    float age = uHits[i].w;
    float d = distance(vWorld, uHits[i].xyz);
    flash += exp(-d * d * 5.0) * max(0.0, 1.0 - age / 0.45);
  }
  float alpha = 0.16 + 0.1 * hex + 0.05 * scan + 0.45 * fres + 0.5 * edge + 0.9 * flash;
  vec3 col = mix(uColor, uEdge, clamp(fres + edge + flash, 0.0, 1.0));
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}
`;

const basic = (color: number, opacity: number, additive = false) =>
  new MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
    ...(additive ? { blending: AdditiveBlending } : {}),
  });

/**
 * Efekty mechanik partii 7 (B-Z20), czysto renderowe: łuk bariery i emiter Bastionu, laser Znacznika, kopuła
 * i krąg Zagłuszacza, poświata zbiornika i krąg wybuchu Pochłaniacza, bryła Kolosa nad głową w zapowiedzi rzutu.
 * Czyta `current.zone` i `current.move`; rysuje w układzie świata (grupa z odwrotną macierzą korzenia wroga).
 */
export class ZoneView {
  private readonly frame = new Group();
  private readonly prop = new Group();
  private readonly panel: Mesh;
  private readonly panelMaterial: ShaderMaterial;
  private readonly emitter: Mesh;
  private readonly laser: Mesh;
  private readonly dot: Mesh;
  private readonly dome: Mesh;
  private readonly ring: Mesh;
  private readonly fill: Mesh;
  private readonly halo: Mesh;
  private readonly crate: Mesh;
  private readonly crateEdges: LineSegments;
  private left?: Object3D;
  private right?: Object3D;
  private groundYaw?: number;
  private readonly groundCenter = new Vector3();
  private readonly materials: (
    MeshBasicMaterial | LineBasicMaterial | ShaderMaterial
  )[] = [];
  private readonly geometries: { dispose(): void }[] = [];
  private readonly inverse = new Matrix4();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly edge = new Vector3();
  private readonly offset = new Vector3();
  private ageS = 0;

  constructor(
    private readonly enemy: Enemy,
    private readonly root: Object3D,
  ) {
    const k = tuning.enemies.zone;
    const d = enemy.definition;
    const mat = (color: number, opacity: number, additive = false) => {
      const m = basic(color, opacity, additive);
      this.materials.push(m);
      return m;
    };
    // Łuk bariery: pas od y = 0 do heightM, końce cofnięte o sagM (jak kolidery Bastionu).
    const barrier = d.barrier;
    const w = barrier?.widthM ?? 1;
    const h = barrier?.heightM ?? 1;
    const sag = barrier?.sagM ?? 0;
    const stand = barrier?.standoffM ?? 1;
    const n = k.barrierSegments;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      const x = (u * w) / 2;
      const z = stand - sag * u * u;
      // Normalna łuku: prostopadła do stycznej (1, dz/dx) w płaszczyźnie XZ.
      const slope = (-2 * sag * u) / (w / 2) / 1;
      const len = Math.hypot(slope, 1);
      positions.push(x, 0, z, x, h, z);
      normals.push(-slope / len, 0, 1 / len, -slope / len, 0, 1 / len);
      uvs.push(i / n, 0, i / n, 1);
      if (i > 0) {
        const o = (i - 1) * 2;
        indices.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    }
    const panelGeometry = new BufferGeometry();
    panelGeometry.setAttribute(
      'position',
      new Float32BufferAttribute(positions, 3),
    );
    panelGeometry.setAttribute(
      'normal',
      new Float32BufferAttribute(normals, 3),
    );
    panelGeometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    panelGeometry.setIndex(indices);
    const ring = groundRingGeometry();
    const fill = new CircleGeometry(1, 40);
    const dome = new SphereGeometry(
      1,
      k.domeSegments,
      Math.max(6, Math.round(k.domeSegments / 3)),
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    const ball = new SphereGeometry(1, 14, 10);
    const box = new BoxGeometry(1, 1, 1);
    const boxEdges = new EdgesGeometry(box);
    this.geometries.push(panelGeometry, ring, fill, dome, ball, box, boxEdges);
    this.panelMaterial = new ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new Color(SHIELD) },
        uEdge: { value: new Color(0xe8fff0) },
        uSize: { value: new Vector2(w, h) },
        uHits: { value: Array.from({ length: 4 }, () => new Vector4()) },
      },
      vertexShader: PANEL_VERTEX,
      fragmentShader: PANEL_FRAGMENT,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      toneMapped: false,
    });
    this.panel = new Mesh(panelGeometry, this.panelMaterial);
    this.materials.push(this.panelMaterial);
    this.emitter = new Mesh(ball, mat(RED, 0.9, true));
    this.laser = new Mesh(box, mat(RED, 0.8));
    this.dot = new Mesh(ball, mat(RED, 1));
    this.dome = new Mesh(dome, mat(RED, 0.1, true));
    this.ring = new Mesh(ring, mat(RED, 1));
    this.ring.rotation.x = -Math.PI / 2;
    this.fill = new Mesh(fill, mat(RED, 0.18));
    this.fill.rotation.x = -Math.PI / 2;
    this.halo = new Mesh(ball, mat(RED, 0.5, true));
    // Beton w szarościach, czerwona jest tylko krawędź zapowiedzi.
    const crate = crateGeometry();
    const crateMat = crateMaterial();
    this.geometries.push(crate);
    this.materials.push(crateMat);
    this.crate = new Mesh(crate, crateMat);
    const edgeMat = new LineBasicMaterial({
      color: RED,
      toneMapped: false,
    });
    this.materials.push(edgeMat);
    this.crateEdges = new LineSegments(boxEdges, edgeMat);
    for (const mesh of [
      this.panel,
      this.emitter,
      this.laser,
      this.dot,
      this.dome,
      this.ring,
      this.fill,
      this.halo,
    ]) {
      mesh.userData.noOutline = true;
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.frame.add(mesh);
    }
    // Rzucana bryła jest w układzie wroga (dziecko korzenia), więc zawsze trzyma się jego rąk.
    this.crateEdges.userData.noOutline = true;
    this.prop.add(this.crate, this.crateEdges);
    this.prop.name = 'heldCrate';
    this.prop.visible = false;
    root.add(this.prop);
    this.fill.renderOrder = this.ring.renderOrder = 2;
    this.frame.matrixAutoUpdate = false;
    root.add(this.frame);
  }

  render(alpha: number, frameDt: number): void {
    const { previous: a, current: s } = this.enemy;
    this.ageS += Math.max(0, frameDt);
    for (const m of this.frame.children) m.visible = false;
    this.prop.visible = false;
    if (s.move?.kind !== 'throw') this.groundYaw = undefined;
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
    const zone = s.zone;
    if (zone?.barrier) this.renderBarrier(zone.barrier, pos);
    if (zone?.laser?.on) this.renderLaser(zone.laser);
    if (zone?.nullZone) this.renderNullZone(zone.nullZone, pos);
    if (zone?.absorb) this.renderAbsorb(zone.absorb, pos, s.yaw);
    const move = s.move;
    if (move?.kind === 'throw') this.renderProp(move);
    if (move?.kind === 'release') this.renderRelease(move, pos);
  }

  private renderBarrier(
    barrier: NonNullable<NonNullable<Enemy['current']['zone']>['barrier']>,
    pos: Vec3,
  ): void {
    const flicker = 0.75 + 0.25 * Math.sin(this.ageS * 11);
    if (barrier.active) {
      this.panel.position.set(pos.x, pos.y, pos.z);
      this.panel.rotation.set(0, this.enemy.current.yaw, 0);
      this.panel.visible = true;
      const u = this.panelMaterial.uniforms;
      u.uTime!.value = this.ageS;
      const hits = u.uHits!.value as Vector4[];
      for (let i = 0; i < hits.length; i++) {
        const hit = barrier.hits[i];
        if (hit) hits[i]!.set(hit.at.x, hit.at.y, hit.at.z, hit.ageS);
        else hits[i]!.set(0, 0, 0, 99);
      }
    }
    // Emiter na plecach to cel: czerwone, pulsujące światło; po zniszczeniu przygasa i iskrzy.
    const e = barrier.emitter;
    this.emitter.position.set(e.at.x, e.at.y, e.at.z);
    const down = barrier.downS > 0;
    const m = this.emitter.material as MeshBasicMaterial;
    m.color.setHex(RED);
    m.opacity = down
      ? 0.1 + 0.3 * (Math.sin(this.ageS * 30) > 0.6 ? 1 : 0)
      : 0.6 + 0.4 * flicker * (0.4 + 0.6 * e.health);
    this.emitter.scale.setScalar(
      e.radiusM * (down ? 0.4 : 0.6 + 0.25 * flicker),
    );
    this.emitter.visible = true;
  }

  private renderLaser(
    laser: NonNullable<NonNullable<Enemy['current']['zone']>['laser']>,
  ): void {
    const k = tuning.enemies.zone;
    const w = k.laserCoreM + (k.laserLockM - k.laserCoreM) * laser.progress;
    this.a.set(laser.from.x, laser.from.y, laser.from.z);
    this.b.set(laser.to.x, laser.to.y, laser.to.z);
    const length = Math.max(this.a.distanceTo(this.b), 1e-3);
    this.laser.position.copy(this.a).add(this.b).multiplyScalar(0.5);
    this.laser.scale.set(w, w, length);
    this.laser.lookAt(this.b);
    (this.laser.material as MeshBasicMaterial).opacity =
      laser.progress >= 1 ? 1 : 0.45 + 0.4 * laser.progress;
    this.laser.visible = true;
    this.dot.position.copy(this.b);
    this.dot.scale.setScalar(0.07 + 0.08 * laser.progress);
    this.dot.visible = true;
  }

  private renderNullZone(
    zone: NonNullable<NonNullable<Enemy['current']['zone']>['nullZone']>,
    pos: Vec3,
  ): void {
    const r = zone.radiusM;
    const pulse = 0.5 + 0.5 * Math.sin(this.ageS * 5);
    const flicker = Math.sin(this.ageS * 37) > 0.6 ? 0.5 : 1;
    this.ring.position.set(pos.x, pos.y + lift, pos.z);
    this.fill.position.copy(this.ring.position);
    this.ring.scale.setScalar(r);
    this.fill.scale.setScalar(r);
    this.dome.position.set(pos.x, pos.y, pos.z);
    this.dome.scale.setScalar(r);
    const on = zone.active ? 1 : 0.2;
    (this.ring.material as MeshBasicMaterial).opacity =
      (0.5 + 0.3 * pulse) * on * flicker;
    (this.fill.material as MeshBasicMaterial).opacity =
      (zone.inside ? 0.1 : 0.05) * on;
    (this.dome.material as MeshBasicMaterial).opacity =
      (0.05 + 0.06 * pulse + (zone.inside ? 0.05 : 0)) * on * flicker;
    this.ring.visible = this.fill.visible = this.dome.visible = true;
  }

  private renderAbsorb(
    absorb: NonNullable<NonNullable<Enemy['current']['zone']>['absorb']>,
    pos: Vec3,
    yaw: number,
  ): void {
    const k = tuning.enemies.zone;
    if (absorb.charge <= 0) return;
    const pulse = 0.75 + 0.25 * Math.sin(this.ageS * (6 + 14 * absorb.charge));
    this.halo.position.set(
      pos.x + Math.sin(yaw) * 0.25,
      pos.y + k.haloY,
      pos.z + Math.cos(yaw) * 0.25,
    );
    this.halo.scale.setScalar(k.haloBaseM + k.haloGrowM * absorb.charge);
    (this.halo.material as MeshBasicMaterial).opacity =
      (0.2 + 0.6 * absorb.charge) * pulse;
    this.halo.visible = true;
  }

  private renderRelease(
    move: NonNullable<Enemy['current']['move']>,
    pos: Vec3,
  ): void {
    const progress = Math.min(1, move.t / Math.max(move.durationS, 1e-6));
    const r = move.radiusM ?? 3.5;
    this.ring.position.set(pos.x, pos.y + lift, pos.z);
    this.fill.position.copy(this.ring.position);
    this.ring.scale.setScalar(r);
    this.fill.scale.setScalar(r * (0.15 + 0.85 * progress));
    (this.ring.material as MeshBasicMaterial).opacity = 0.5 + 0.5 * progress;
    (this.fill.material as MeshBasicMaterial).opacity = 0.12 + 0.3 * progress;
    this.ring.visible = this.fill.visible = true;
  }

  /** Przy pełnym skręcie prognozujemy kierunek chwytu z uwzględnieniem
   * wykładniczego wygładzania obrotu korzenia w EnemyView. */
  private placeOnFloor(
    move: NonNullable<Enemy['current']['move']>,
    grip: ReturnType<typeof crateGrip>,
    initial: number,
  ) {
    if (this.groundYaw === undefined) {
      const { current, previous, definition } = this.enemy;
      const time = grip.time * move.durationS - move.t;
      const tau = tuning.enemies.gaitMotion.yawSmoothS;
      const lag = 1 - Math.exp(-time / tau);
      const rate = angleDelta(previous.yaw, current.yaw) / SIM_DT;
      const turning =
        Math.abs(rate) >= (definition.turnRateDegS * Math.PI) / 180 - 1e-6;
      const facing = this.root.rotation.y;
      const predicted =
        facing +
        angleDelta(facing, current.yaw) * lag +
        (turning ? rate * (time - tau * lag) : 0);
      this.groundYaw = predicted + grip.yaw;
      this.groundCenter.copy(grip.mid);
      this.groundCenter.y = definition.throw!.crateM / 2;
      this.groundCenter.z += tuning.enemies.zone.propGripM * Math.cos(initial);
      this.groundCenter
        .applyAxisAngle(this.a.set(0, 1, 0), predicted)
        .add(move.from ?? current.position);
    }
    this.prop.position.copy(this.groundCenter).applyMatrix4(this.inverse);
    this.prop.rotation.set(0, this.groundYaw - this.root.rotation.y, 0, 'YXZ');
  }

  private renderProp(move: NonNullable<Enemy['current']['move']>): void {
    const k = tuning.enemies.zone;
    const d = this.enemy.definition;
    const size = d.throw!.crateM;
    this.prop.scale.setScalar(size);
    this.prop.visible = true;
    this.crate.visible = this.crateEdges.visible = true;
    const progress = unit(move.t / move.durationS);
    const clip = motionClips.get('Throw_Crate');
    this.left ??= this.root.getObjectByName('DEF-handL');
    this.right ??= this.root.getObjectByName('DEF-handR');
    const mid = this.prop.position;
    if (clip && this.left && this.right) {
      const grip = crateGrip(clip, this.root, this.left);
      const radius = k.propGripM;
      const initial = Math.asin(clamp((size / 2 - grip.mid.y) / radius, 1));
      if (progress < grip.time) return this.placeOnFloor(move, grip, initial);
      this.left.getWorldPosition(this.a).applyMatrix4(this.inverse);
      this.right.getWorldPosition(this.b).applyMatrix4(this.inverse);
      mid.copy(this.a).lerp(this.b, 0.5);
      const yaw = Math.atan2(this.b.z - this.a.z, this.a.x - this.b.x);
      // Nadgarstki podnoszą tylną krawędź. Przechodząc nad hełmem
      // podpierają spód. Obrót w poziomie wyznacza rozstaw dłoni.
      const head = d.body!.headY;
      const lift = smooth(unit((mid.y - grip.mid.y) / (head - grip.mid.y)));
      const above =
        smooth(
          unit(
            (k.propOverheadFromM - mid.z) /
              (k.propOverheadFromM - k.propOverheadToM),
          ),
        ) * lift;
      let angle =
        initial +
        (k.propLiftRad - initial) * lift +
        (k.propOverheadRad - k.propLiftRad) * above;
      // Dociągnięcie do wylotu z stepThrow po tym samym okręgu chwytu.
      const release = smooth(
        unit(1 - (move.durationS - move.t) / k.propReleaseS),
      );
      const target = Math.atan2(head + 0.4 - mid.y, 0.5 - mid.z);
      angle += (Math.max(target, k.propReleaseMinRad) - angle) * release;
      const pickup = 1 - smooth(unit((mid.y - grip.mid.y) / size));
      // Gdy kontroler osiada na podłożu, utrzymaj dolną krawędź nad ziemią.
      if (this.groundYaw !== undefined && pickup > 0) {
        const floor = this.groundCenter.y - this.root.position.y;
        angle = Math.max(angle, Math.asin(clamp((floor - mid.y) / radius, 1)));
      }
      const shake =
        progress > 0.8 ? Math.sin(this.ageS * 60) * k.propShakeM : 0;
      mid.x += shake;
      // Dłonie w wyrzucie nie są na jednej wysokości: skrzynia zostaje prostopadle do ich osi.
      const axis = this.edge.copy(this.b).sub(this.a).normalize();
      this.offset.set(0, radius * Math.sin(angle), radius * Math.cos(angle));
      mid.add(
        this.offset
          .addScaledVector(axis, -this.offset.dot(axis) * lift)
          .setLength(radius),
      );
      if (this.groundYaw !== undefined && pickup > 0) {
        // Po zmianie kierunku przed chwytem dopasuj miejsce podparcia
        // wzdłuż krawędzi, tylko w granicach wolnego miejsca po bokach dłoni.
        const margin = Math.max(0, (size - this.a.distanceTo(this.b)) / 2);
        const edge = this.a.set(Math.cos(yaw), 0, -Math.sin(yaw));
        const delta = this.b
          .copy(this.groundCenter)
          .applyMatrix4(this.inverse)
          .sub(mid);
        mid.addScaledVector(edge, pickup * clamp(delta.dot(edge), margin));
      } else this.groundYaw = undefined;
      this.prop.rotation.set((-lift * Math.PI) / 2, yaw, 0, 'YXZ');
    } else {
      mid.set(0, size / 2, size);
    }
  }

  dispose(): void {
    this.frame.removeFromParent();
    this.prop.removeFromParent();
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
