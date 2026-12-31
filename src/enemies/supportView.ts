import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import type { Enemy } from './types';

/** Zieleń i biel Orbisa/Helixa (tarcza), czerwień wroga (aura i zapowiedzi). */
const GREEN = 0x4dffa0;
const PALE = 0xe2fff0;
const RED = 0xff3028;
const MAX_MARKS = 12;
/** Punkt wylotu wiązki tarczy w układzie modelu Osłaniacza (dysk-emiter na plecach, z do przodu). */
const emitterAt = new Vector3(0, 1.62, -0.34);
/** Antena Wzywacza (stacja na plecach): czubek w układzie modelu. */
const antennaAt = new Vector3(0.12, 2.12, -0.3);

/** Półprzezroczysta kopuła z jasną krawędzią (Fresnel), błysk przy trafieniu. */
export function fresnelMaterial(color: number, rim: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      color: { value: new Color(color) },
      base: { value: 0.1 },
      rim: { value: rim },
      flash: { value: 0 },
    },
    vertexShader: `varying vec3 vN; varying vec3 vV;
void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 color; uniform float base; uniform float rim; uniform float flash; varying vec3 vN; varying vec3 vV;
void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5); vec3 c = mix(color, vec3(1.0), 0.35 * f + flash * 0.6); gl_FragColor = vec4(c, clamp(base + rim * f + flash * 0.35, 0.0, 1.0)); }`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    toneMapped: false,
  });
}

function flat<T extends Mesh>(mesh: T): T {
  mesh.userData.noOutline = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Efekty wsparcia (B-Z15), czysto renderowe — czytają tylko `enemy.current/previous.support`:
 * tarcza Osłaniacza (wiązka od emitera, otoczka na sojuszniku, pierścień u stóp), aura Sygnalisty
 * (pierścień z niską ścianką na ziemi i znaczniki nad wzmocnionymi), zapowiedź Wzywacza (żarząca
 * antena i zwężający się czerwony krąg) i pasek stawiania Inżyniera (czerwony, nad głową).
 * Wszystko czytelne z 20 m; bez cyanu i magenty.
 */
export class SupportView {
  private readonly geometries: { dispose(): void }[] = [];
  private readonly materials: MeshBasicMaterial[] = [];
  private readonly objects: Object3D[] = [];
  private ageS = 0;
  // tarcza
  private readonly beam?: Mesh;
  private readonly bubble?: Mesh;
  private readonly burst?: Mesh;
  private readonly burstRing?: Mesh;
  private burstT = 1;
  private lastShieldHp = 0;
  private flashT = 0;
  private readonly burstAt = new Vector3();
  private readonly shieldMaterials: ShaderMaterial[] = [];
  private readonly shieldRings: Mesh[] = [];
  private readonly emitterOrb?: Mesh;
  // aura
  private readonly auraRing?: Mesh;
  private readonly auraWall?: Mesh;
  private readonly auraPulse?: Mesh;
  private readonly marks: Mesh[] = [];
  private readonly markRings: Mesh[] = [];
  // przyzwanie
  private readonly beacon?: Mesh;
  private readonly callRing?: Mesh;
  private readonly callGround?: Mesh;
  // stawianie
  private readonly barBack?: Mesh;
  private readonly barFill?: Mesh;
  private readonly barRoot?: Object3D;
  private readonly deployRing?: Mesh;
  private readonly deployGhost?: Mesh;
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor(
    private readonly enemy: Enemy,
    private readonly root: Object3D,
    topM: number,
  ) {
    const d = enemy.definition;
    const ring = this.geometry(new RingGeometry(0.93, 1, 56));
    const sphere = this.geometry(new SphereGeometry(1, 20, 14));
    const unit = this.geometry(new CylinderGeometry(1, 1, 1, 10, 1, true));
    const flatRing = (mesh: Mesh) => {
      mesh.rotation.x = -Math.PI / 2;
      return mesh;
    };
    if (d.shieldAlly?.variant === 'bubble') {
      this.beam = this.add(flat(new Mesh(unit, this.material(GREEN, 0.85))));
      const dome = fresnelMaterial(GREEN, 0.85);
      const splash = fresnelMaterial(PALE, 0.9);
      this.shieldMaterials.push(dome, splash);
      this.bubble = this.add(flat(new Mesh(sphere, dome)));
      this.burst = this.add(flat(new Mesh(sphere, splash)));
      this.burstRing = this.add(
        flatRing(flat(new Mesh(ring, this.material(PALE, 0.9)))),
      );
      this.emitterOrb = this.add(
        flat(new Mesh(sphere, this.material(PALE, 1))),
      );
      this.emitterOrb.position.copy(emitterAt);
      this.emitterOrb.scale.setScalar(0.07);
      for (let i = 0; i < 2; i++)
        this.shieldRings.push(
          this.add(flatRing(flat(new Mesh(ring, this.material(GREEN, 0.9))))),
        );
    }
    if (d.aura) {
      this.auraRing = this.add(
        flatRing(flat(new Mesh(ring, this.material(RED, 0.95)))),
      );
      this.auraPulse = this.add(
        flatRing(flat(new Mesh(ring, this.material(RED, 0.5)))),
      );
      this.auraWall = this.add(flat(new Mesh(unit, this.material(RED, 0.12))));
      const diamond = this.geometry(new OctahedronGeometry(0.16));
      const markRing = this.geometry(new RingGeometry(0.5, 0.64, 24));
      for (let i = 0; i < MAX_MARKS; i++) {
        this.marks.push(
          this.add(flat(new Mesh(diamond, this.material(RED, 1)))),
        );
        this.markRings.push(
          this.add(
            flatRing(flat(new Mesh(markRing, this.material(RED, 0.85)))),
          ),
        );
      }
    }
    if (d.summonAllies) {
      this.beacon = this.add(flat(new Mesh(sphere, this.material(RED, 0.95))));
      this.callRing = this.add(
        flatRing(flat(new Mesh(ring, this.material(RED, 0.85)))),
      );
      this.callGround = this.add(
        flatRing(flat(new Mesh(ring, this.material(RED, 0.9)))),
      );
    }
    if (d.deployTurret) {
      const bar = new Object3D();
      this.barRoot = bar;
      bar.position.set(0, topM + 0.45, 0);
      const plane = this.geometry(new PlaneGeometry(1, 1));
      this.barBack = flat(new Mesh(plane, this.material(0x120808, 0.85)));
      this.barBack.scale.set(1.7, 0.24, 1);
      this.barFill = flat(new Mesh(plane, this.material(RED, 1)));
      this.barFill.position.z = 0.002;
      bar.add(this.barBack, this.barFill);
      const parentRotation = new Quaternion();
      const cameraRotation = new Quaternion();
      bar.onBeforeRender = (_renderer, _scene, camera) => {
        root.getWorldQuaternion(parentRotation);
        camera.getWorldQuaternion(cameraRotation);
        bar.quaternion.copy(parentRotation.invert()).multiply(cameraRotation);
        bar.updateMatrixWorld();
      };
      this.objects.push(bar);
      root.add(bar);
      this.deployRing = this.add(
        flatRing(flat(new Mesh(ring, this.material(RED, 0.95)))),
      );
      this.deployGhost = this.add(
        flat(
          new Mesh(
            this.geometry(new BoxGeometry(0.8, 1, 0.8)),
            this.material(RED, 0.22),
          ),
        ),
      );
    }
  }

  private add<T extends Object3D>(object: T): T {
    this.objects.push(object);
    this.root.add(object);
    return object;
  }

  private geometry<T extends { dispose(): void }>(geometry: T): T {
    this.geometries.push(geometry);
    return geometry;
  }

  private material(color: number, opacity: number): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.materials.push(material);
    return material;
  }

  /** Punkt świata (interpolowany między krokami) w układzie modelu wroga. */
  private local(
    from: { x: number; y: number; z: number } | undefined,
    to: { x: number; y: number; z: number },
    alpha: number,
    out: Vector3,
  ): Vector3 {
    const f = from ?? to;
    return this.root.worldToLocal(
      out.set(
        lerp(f.x, to.x, alpha),
        lerp(f.y, to.y, alpha),
        lerp(f.z, to.z, alpha),
      ),
    );
  }

  render(alpha: number, frameDt: number): void {
    this.ageS += Math.max(0, frameDt);
    const now = this.enemy.current.support;
    const before = this.enemy.previous.support;
    const alive = this.enemy.current.state !== 'dead';
    const pulse = 0.5 + 0.5 * Math.sin(this.ageS * 12);
    this.root.updateWorldMatrix(true, false);
    this.renderShield(now?.shield, before?.shield, alpha, alive, pulse);
    this.renderAura(now?.aura, alive, pulse);
    this.renderSummon(now?.summon, alive, pulse);
    this.renderDeploy(now?.deploy, before?.deploy, alpha, alive, pulse);
  }

  private renderShield(
    now: NonNullable<Enemy['current']['support']>['shield'],
    before: typeof now,
    alpha: number,
    alive: boolean,
    pulse: number,
  ): void {
    if (
      !this.beam ||
      !this.bubble ||
      !this.burst ||
      !this.burstRing ||
      !this.emitterOrb
    )
      return;
    const active = !!now && alive;
    this.emitterOrb.visible = alive;
    this.emitterOrb.scale.setScalar(0.07 * (active ? 1.4 + 0.5 * pulse : 1));
    for (const mesh of [this.beam, this.bubble, ...this.shieldRings])
      mesh.visible = active;
    const dt = 1 / 60;
    this.flashT = Math.max(0, this.flashT - dt * 5);
    if (this.burstT < 1) this.burstT = Math.min(1, this.burstT + dt * 2.5);
    const bursting = this.burstT < 1;
    this.burst.visible = this.burstRing.visible = bursting;
    if (bursting) {
      const t = this.burstT;
      this.burst.position.copy(this.burstAt);
      this.burst.scale.set(1.1 + 1.3 * t, 1.4 + 1.5 * t, 1.1 + 1.3 * t);
      const mat = this.shieldMaterials[1]!;
      mat.uniforms.base!.value = 0.12 * (1 - t);
      mat.uniforms.rim!.value = 0.9 * (1 - t);
      this.burstRing.position.set(
        this.burstAt.x,
        this.burstAt.y - 0.8,
        this.burstAt.z,
      );
      this.burstRing.scale.setScalar(0.8 + 2.2 * t);
      (this.burstRing.material as MeshBasicMaterial).opacity = 0.9 * (1 - t);
    }
    if (!now || !alive) {
      if (this.lastShieldHp > 0 && alive) this.burstT = 0;
      this.lastShieldHp = 0;
      return;
    }
    const sameTarget = before?.target === now.target ? before : undefined;
    const chest = this.local(sameTarget?.to, now.to, alpha, this.a);
    const feet = this.local(sameTarget?.feet, now.feet, alpha, this.b);
    const direction = this.c.copy(chest).sub(emitterAt);
    const length = direction.length();
    if (length > 1e-4) {
      direction.divideScalar(length);
      this.beam.position.copy(emitterAt).addScaledVector(direction, length / 2);
      this.beam.quaternion.setFromUnitVectors(this.up, direction);
      const casting = now.hp <= 0;
      const width = casting ? 0.03 + 0.03 * pulse : 0.05 + 0.02 * pulse;
      this.beam.scale.set(width, length, width);
    }
    const full = now.maxHp > 0 ? Math.max(0, now.hp / now.maxHp) : 0;
    const shielded = now.hp > 0;
    this.bubble.visible = shielded;
    if (shielded) {
      if (now.hp < this.lastShieldHp - 0.01) this.flashT = 1;
      this.burstAt.set(feet.x, feet.y + 0.95, feet.z);
      this.bubble.position.copy(this.burstAt);
      this.bubble.scale.set(1.1, 1.4, 1.1).multiplyScalar(1 + 0.025 * pulse);
      const mat = this.shieldMaterials[0]!;
      mat.uniforms.base!.value = 0.1 + 0.08 * full;
      mat.uniforms.rim!.value = 0.75 + 0.2 * pulse;
      mat.uniforms.flash!.value = this.flashT;
    } else if (this.lastShieldHp > 0) this.burstT = 0;
    this.lastShieldHp = now.hp;
    for (let i = 0; i < this.shieldRings.length; i++) {
      const ring = this.shieldRings[i]!;
      const phase = (this.ageS * 1.2 + i * 0.5) % 1;
      ring.position.set(feet.x, feet.y + 0.04 + phase * 0.35, feet.z);
      ring.scale.setScalar(0.55 + 0.45 * (1 - phase));
      (ring.material as MeshBasicMaterial).opacity = 0.9 * (1 - phase);
    }
  }

  private renderAura(
    now: NonNullable<Enemy['current']['support']>['aura'],
    alive: boolean,
    pulse: number,
  ): void {
    if (!this.auraRing || !this.auraPulse || !this.auraWall) return;
    const active = !!now && alive;
    this.auraRing.visible =
      this.auraPulse.visible =
      this.auraWall.visible =
        active;
    for (const m of [...this.marks, ...this.markRings]) m.visible = false;
    if (!now || !alive) return;
    const r = now.radiusM;
    this.auraRing.position.y = 0.05;
    this.auraRing.scale.setScalar(r);
    (this.auraRing.material as MeshBasicMaterial).opacity = 0.7 + 0.25 * pulse;
    const phase = (this.ageS * 0.5) % 1;
    this.auraPulse.position.y = 0.05;
    this.auraPulse.scale.setScalar(r * (0.35 + 0.65 * phase));
    (this.auraPulse.material as MeshBasicMaterial).opacity = 0.5 * (1 - phase);
    this.auraWall.position.y = 0.2;
    this.auraWall.scale.set(r, 0.4, r);
    const count = Math.min(MAX_MARKS, now.targets.length);
    for (let i = 0; i < count; i++) {
      const feet = this.root.worldToLocal(
        this.a.set(now.targets[i]!.x, now.targets[i]!.y, now.targets[i]!.z),
      );
      const mark = this.marks[i]!;
      mark.visible = true;
      mark.position.set(
        feet.x,
        feet.y + 2.35 + 0.08 * Math.sin(this.ageS * 4 + i),
        feet.z,
      );
      mark.rotation.y = this.ageS * 2;
      mark.scale.set(1, 1.5, 1);
      const footRing = this.markRings[i]!;
      footRing.visible = true;
      footRing.position.set(feet.x, feet.y + 0.06, feet.z);
      footRing.scale.setScalar(1 + 0.12 * pulse);
    }
  }

  private renderSummon(
    now: NonNullable<Enemy['current']['support']>['summon'],
    alive: boolean,
    pulse: number,
  ): void {
    if (!this.beacon || !this.callRing || !this.callGround) return;
    const active = !!now && alive;
    this.beacon.visible =
      this.callRing.visible =
      this.callGround.visible =
        active;
    if (!now || !alive) return;
    const p = now.progress;
    this.callRing.visible = false;
    this.beacon.position.copy(antennaAt);
    const flash = p > 0.85 ? 1 : 0;
    this.beacon.scale.setScalar(0.07 + 0.1 * p + 0.04 * pulse + 0.14 * flash);
    const cfg = this.enemy.definition.summonAllies;
    this.callGround.position.y = 0.05;
    this.callGround.scale.setScalar((cfg?.radiusM ?? 1.4) * (1.5 - 0.5 * p));
    (this.callGround.material as MeshBasicMaterial).opacity =
      0.4 + 0.5 * p + 0.1 * pulse;
  }

  private renderDeploy(
    now: NonNullable<Enemy['current']['support']>['deploy'],
    before: typeof now,
    alpha: number,
    alive: boolean,
    pulse: number,
  ): void {
    if (
      !this.barRoot ||
      !this.barBack ||
      !this.barFill ||
      !this.deployRing ||
      !this.deployGhost
    )
      return;
    const active = !!now && alive;
    this.barBack.visible = this.barFill.visible = active;
    this.deployRing.visible = this.deployGhost.visible = active;
    if (!now || !alive) return;
    const progress = lerp(
      before?.progress ?? now.progress,
      now.progress,
      alpha,
    );
    this.barFill.scale.set(Math.max(0.001, 1.62 * progress), 0.16, 1);
    this.barFill.position.x = -0.81 + 0.81 * progress;
    const at = this.root.worldToLocal(this.a.set(now.at.x, now.at.y, now.at.z));
    this.deployRing.position.set(at.x, at.y + 0.05, at.z);
    this.deployRing.scale.setScalar(0.55 + 0.05 * pulse);
    this.deployGhost.position.set(at.x, at.y + 0.1 + 0.4 * progress, at.z);
    this.deployGhost.scale.set(0.8, 0.2 + 0.8 * progress, 0.8);
  }

  dispose(): void {
    for (const object of this.objects) object.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
    for (const material of this.shieldMaterials) material.dispose();
  }
}
