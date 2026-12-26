import {
  AdditiveBlending,
  EdgesGeometry,
  LineBasicMaterial,
  LineSegments,
  CanvasTexture,
  CircleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import type { OrdnanceItem, OrdnanceSystem } from '../enemies/ordnance';
import { crateGeometry, crateMaterial } from './crateMesh';

const RED = 0xff3028;
const DARK = 0x2b1012;
const HOT = 0xffd8bd;
/** Migotanie diody (Hz) granatu przed wybuchem i miny w kolejnych fazach. */
const grenadeBlinkHz = [3, 16] as const;
const armedBlinkHz = 1.6;
const beepBlinkHz = 18;
const up = new Vector3(0, 1, 0);
/** Mina: korpus ~0,28 m, dioda i czerwona poświata na ziemi czytelne z 6 m. */
const MINE_RADIUS_M = 0.14;
const MINE_GLOW_RADIUS_M = 0.95;
const MINE_RIM = 0x6b5a5e;
const MINE_DIODE_SCALE = 1.7;
const MINE_ARMING_HZ = 8;

interface Slot {
  root: Group;
  ring: Mesh;
  fill: Mesh;
  trigger: Mesh;
  ball: Mesh;
  crate: Mesh;
  disc: Mesh;
  rocket: Group;
  trail: Mesh;
  shell: Group;
  diode: Mesh;
  rim: Mesh;
  glow: Mesh;
  beam: Mesh;
  ringMat: MeshBasicMaterial;
  fillMat: MeshBasicMaterial;
  triggerMat: MeshBasicMaterial;
  trailMat: MeshBasicMaterial;
  glowMat: MeshBasicMaterial;
  beamMat: MeshBasicMaterial;
}

function basic(color: number, opacity: number): MeshBasicMaterial {
  return new MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    side: DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
}

/**
 * Rysuje ładunki wrogów (granat, pocisk moździerza, rakieta, mina) i ich zapowiedzi na ziemi:
 * czerwony krąg o promieniu wybuchu, narastające wypełnienie, migającą diodę i smugę rakiety.
 * Czyta tylko stan z `OrdnanceSystem`; nie ma własnej logiki rozgrywki.
 */
export class OrdnanceView {
  readonly root = new Group();
  private readonly slots: Slot[] = [];
  private readonly geometries: { dispose(): void }[] = [];
  private readonly darkMat = new MeshBasicMaterial({ color: DARK });
  private readonly redMat = new MeshBasicMaterial({
    color: RED,
    toneMapped: false,
  });
  private readonly diodeMat = new MeshBasicMaterial({
    color: RED,
    toneMapped: false,
  });
  private readonly ringGeo = new RingGeometry(0.93, 1, 56);
  private readonly fillGeo = new CircleGeometry(1, 40);
  private readonly ballGeo = new SphereGeometry(0.11, 10, 8);
  private readonly crateGeo = crateGeometry();
  private readonly crateEdgeGeo = new EdgesGeometry(this.crateGeo);
  /** Skrzynia Kolosa: szary beton z czerwoną krawędzią zapowiedzi. */
  private readonly crateMat = crateMaterial();
  private readonly crateEdgeMat = new LineBasicMaterial({
    color: RED,
    toneMapped: false,
  });
  private readonly rocketGeo = new CylinderGeometry(0.075, 0.075, 0.6, 8);
  private readonly noseGeo = new ConeGeometry(0.075, 0.22, 8);
  private readonly trailGeo = new CylinderGeometry(0.02, 0.1, 1, 8, 1, true);
  private readonly shellGeo = new ConeGeometry(0.09, 0.45, 8);
  private readonly diodeGeo = new SphereGeometry(0.055, 8, 6);
  private readonly mineBodyGeo = new CylinderGeometry(
    MINE_RADIUS_M * 0.92,
    MINE_RADIUS_M,
    0.07,
    18,
  );
  private readonly mineRimGeo = new CylinderGeometry(
    MINE_RADIUS_M * 1.04,
    MINE_RADIUS_M * 1.04,
    0.018,
    18,
  );
  private readonly mineBeamGeo = new ConeGeometry(0.2, 0.55, 14, 1, true);
  private readonly rimMat = new MeshBasicMaterial({ color: MINE_RIM });
  private glowTexture: CanvasTexture | null = null;
  private readonly scratch = new Vector3();
  private readonly heading = new Vector3();
  private readonly quat = new Quaternion();

  constructor(
    private readonly sim: OrdnanceSystem,
    private readonly limit: number,
  ) {
    this.geometries.push(
      this.ringGeo,
      this.fillGeo,
      this.ballGeo,
      this.crateGeo,
      this.crateEdgeGeo,
      this.rocketGeo,
      this.noseGeo,
      this.trailGeo,
      this.shellGeo,
      this.diodeGeo,
      this.mineBodyGeo,
      this.mineRimGeo,
      this.mineBeamGeo,
    );
    this.root.name = 'ordnance';
  }

  private slot(index: number): Slot {
    let slot = this.slots[index];
    if (slot) return slot;
    const ringMat = basic(RED, 1);
    const fillMat = basic(RED, 0.2);
    const triggerMat = basic(RED, 0.3);
    const trailMat = basic(HOT, 0.35);
    const flat = (mesh: Mesh): Mesh => {
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData.noOutline = true;
      mesh.renderOrder = 2;
      mesh.visible = false;
      return mesh;
    };
    const ring = flat(new Mesh(this.ringGeo, ringMat));
    const fill = flat(new Mesh(this.fillGeo, fillMat));
    const trigger = flat(new Mesh(this.ringGeo, triggerMat));
    const ball = new Mesh(this.ballGeo, this.darkMat);
    const crate = new Mesh(this.crateGeo, this.crateMat);
    crate.add(new LineSegments(this.crateEdgeGeo, this.crateEdgeMat));
    const disc = new Mesh(this.mineBodyGeo, this.darkMat);
    const rocket = new Group();
    const nose = new Mesh(this.noseGeo, this.redMat);
    nose.position.set(0, 0.41, 0);
    rocket.add(new Mesh(this.rocketGeo, this.darkMat), nose);
    const trail = new Mesh(this.trailGeo, trailMat);
    trail.userData.noOutline = true;
    const shell = new Group();
    const tip = new Mesh(this.diodeGeo, this.redMat);
    tip.position.set(0, 0.26, 0);
    shell.add(new Mesh(this.shellGeo, this.darkMat), tip);
    const diode = new Mesh(this.diodeGeo, this.diodeMat);
    diode.userData.noOutline = true;
    const rim = new Mesh(this.mineRimGeo, this.rimMat);
    const glowMat = this.additive(RED, 0.55, true);
    const glow = flat(new Mesh(this.fillGeo, glowMat));
    const beamMat = this.additive(RED, 0.22, false);
    const beam = new Mesh(this.mineBeamGeo, beamMat);
    beam.userData.noOutline = true;
    beam.renderOrder = 2;
    for (const part of [
      ball,
      crate,
      disc,
      rocket,
      trail,
      shell,
      diode,
      rim,
      beam,
    ])
      part.visible = false;
    const root = new Group();
    root.add(
      ring,
      fill,
      trigger,
      glow,
      ball,
      crate,
      disc,
      rocket,
      trail,
      shell,
      diode,
      rim,
      beam,
    );
    root.visible = false;
    this.root.add(root);
    slot = {
      root,
      ring,
      fill,
      trigger,
      ball,
      crate,
      disc,
      rocket,
      trail,
      shell,
      diode,
      rim,
      glow,
      beam,
      ringMat,
      fillMat,
      triggerMat,
      trailMat,
      glowMat,
      beamMat,
    };
    this.slots[index] = slot;
    return slot;
  }

  private additive(
    color: number,
    opacity: number,
    textured: boolean,
  ): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    if (textured) {
      const map = this.radialTexture();
      if (map) material.map = map;
    }
    return material;
  }

  /** Miękki gradient poświaty (biały, barwę daje materiał); bez DOM (testy w Node) zostaje jednolity krąg. */
  private radialTexture(): CanvasTexture | null {
    if (this.glowTexture) return this.glowTexture;
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d');
    if (!context) return null;
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.5, 'rgba(255,255,255,0.4)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    this.glowTexture = new CanvasTexture(canvas);
    return this.glowTexture;
  }

  private lerp(item: OrdnanceItem, alpha: number): Vector3 {
    const t = Math.max(0, Math.min(1, alpha));
    return this.scratch.set(
      item.previous.x + (item.position.x - item.previous.x) * t,
      item.previous.y + (item.position.y - item.previous.y) * t,
      item.previous.z + (item.position.z - item.previous.z) * t,
    );
  }

  render(alpha: number): void {
    const items = this.sim.items;
    const count = Math.min(items.length, this.limit);
    for (let i = 0; i < count; i++) this.draw(this.slot(i), items[i]!, alpha);
    for (let i = count; i < this.slots.length; i++)
      this.slots[i]!.root.visible = false;
  }

  private draw(slot: Slot, item: OrdnanceItem, alpha: number): void {
    const progress = Math.min(1, item.ageS / Math.max(item.durationS, 1e-6));
    const at = this.lerp(item, alpha);
    const x = at.x,
      y = at.y,
      z = at.z;
    slot.root.visible = true;
    for (const part of [
      slot.ring,
      slot.fill,
      slot.trigger,
      slot.ball,
      slot.crate,
      slot.disc,
      slot.rocket,
      slot.trail,
      slot.shell,
      slot.diode,
      slot.rim,
      slot.glow,
      slot.beam,
    ])
      part.visible = false;
    slot.diode.scale.setScalar(1);
    const zone = (cx: number, cy: number, cz: number, radius: number) => {
      slot.ring.position.set(cx, cy, cz);
      slot.fill.position.set(cx, cy, cz);
      slot.ring.scale.setScalar(radius);
      slot.ring.visible = slot.fill.visible = true;
    };
    const blast = item.blast.radiusM;
    if (item.kind === 'grenade') {
      zone(item.to.x, item.groundY, item.to.z, blast);
      const crate = item.crateM > 0;
      if (crate) {
        // Rzucona bryła Kolosa: skrzynia obracająca się w locie.
        slot.crate.position.set(x, y, z);
        slot.crate.scale.setScalar(item.crateM);
        slot.crate.rotation.set(item.ageS * 3.1, item.ageS * 2.3, 0);
        slot.crate.visible = true;
      } else {
        slot.ball.position.set(x, y, z);
        slot.ball.visible = true;
      }
      const fuse = item.phase === 'fuse' ? progress : 0;
      slot.fill.scale.setScalar(blast * (0.12 + 0.88 * fuse));
      slot.ringMat.opacity = item.phase === 'fuse' ? 0.55 + 0.45 * fuse : 0.35;
      slot.fillMat.opacity = 0.08 + 0.32 * fuse;
      const hz =
        grenadeBlinkHz[0] + (grenadeBlinkHz[1] - grenadeBlinkHz[0]) * fuse;
      slot.diode.position.set(x, y + 0.12 + (crate ? item.crateM / 2 : 0), z);
      slot.diode.visible =
        item.phase === 'flight' ||
        Math.sin(item.ageS * hz * Math.PI * 2) > -0.2;
    } else if (item.kind === 'shell') {
      zone(item.to.x, item.groundY, item.to.z, blast);
      slot.fill.scale.setScalar(blast * Math.max(0.05, progress));
      slot.ringMat.opacity = 0.5 + 0.5 * progress;
      slot.fillMat.opacity = 0.1 + 0.35 * progress;
      // Pocisk spada dziobem w dół: oś stożka wzdłuż toru (poprzednia -> bieżąca pozycja).
      slot.shell.position.set(x, y, z);
      this.quat.setFromUnitVectors(
        up,
        this.heading
          .set(
            item.position.x - item.previous.x,
            item.position.y - item.previous.y,
            item.position.z - item.previous.z,
          )
          .normalize(),
      );
      slot.shell.quaternion.copy(this.quat);
      slot.shell.visible = true;
    } else if (item.kind === 'rocket') {
      slot.rocket.position.set(x, y, z);
      this.quat.setFromUnitVectors(up, item.dir);
      slot.rocket.quaternion.copy(this.quat);
      slot.rocket.visible = true;
      // Smuga: stożek za rakietą, zwężony przy ogonie, długi na ok. 2,2 m.
      const trail = 2.2;
      slot.trail.position.set(
        x - item.dir.x * (0.3 + trail / 2),
        y - item.dir.y * (0.3 + trail / 2),
        z - item.dir.z * (0.3 + trail / 2),
      );
      slot.trail.quaternion.copy(this.quat);
      slot.trail.scale.set(1, trail, 1);
      slot.trailMat.opacity = 0.3 + 0.1 * Math.sin(item.ageS * 40);
      slot.trail.visible = true;
      slot.diode.position.set(x, y, z);
      slot.diode.visible = true;
    } else {
      slot.disc.position.set(x, item.groundY + 0.035, z);
      slot.disc.visible = true;
      slot.rim.position.set(x, item.groundY + 0.075, z);
      slot.rim.visible = true;
      slot.diode.position.set(x, item.groundY + 0.1, z);
      slot.diode.scale.setScalar(MINE_DIODE_SCALE);
      let on = true;
      if (item.phase === 'arming')
        on =
          Math.sin(item.ageS * MINE_ARMING_HZ * Math.PI * 2) > 0.2 &&
          progress > 0.05;
      else if (item.phase === 'armed') {
        on = Math.sin(item.ageS * armedBlinkHz * Math.PI * 2) > -0.6;
        slot.trigger.position.set(x, item.groundY, z);
        slot.trigger.scale.setScalar(item.triggerM);
        slot.triggerMat.opacity = 0.22;
        slot.trigger.visible = true;
      } else if (item.phase === 'beep') {
        on = Math.sin(item.ageS * beepBlinkHz * Math.PI * 2) > 0;
        zone(x, item.groundY, z, blast);
        slot.fill.scale.setScalar(blast * Math.max(0.2, progress));
        slot.ringMat.opacity = 1;
        slot.fillMat.opacity = 0.2 + 0.3 * progress;
      }
      // Czerwona poświata na ziemi i krótki stożek światła nad diodą migają razem z nią.
      slot.glow.position.set(x, item.groundY + 0.02, z);
      slot.glow.scale.setScalar(MINE_GLOW_RADIUS_M);
      slot.glowMat.opacity = on ? 0.7 : 0.18;
      slot.glow.visible = true;
      slot.beam.position.set(x, item.groundY + 0.1 + 0.275, z);
      slot.beamMat.opacity = on ? 0.3 : 0;
      slot.beam.visible = on;
      slot.diode.visible = on;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const slot of this.slots) {
      slot.ringMat.dispose();
      slot.fillMat.dispose();
      slot.triggerMat.dispose();
      slot.trailMat.dispose();
      slot.glowMat.dispose();
      slot.beamMat.dispose();
    }
    this.glowTexture?.dispose();
    this.rimMat.dispose();
    this.darkMat.dispose();
    this.redMat.dispose();
    this.crateMat.dispose();
    this.crateEdgeMat.dispose();
    this.diodeMat.dispose();
    this.slots.length = 0;
  }
}
