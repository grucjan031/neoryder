import {
  BufferAttribute,
  BufferGeometry,
  AdditiveBlending,
  DoubleSide,
  Sprite,
  SpriteMaterial,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from 'three';
import { Rng } from '../core/rng';
import type { EventBus } from '../core/events';
import type { Weapon } from '../combat/weapons/weapon';
import type { Vec3 } from '../core/math';
import { tuning } from '../core/tuning';
import { getMaterial } from './materials';
import { fppGlowMaterial, fppGlowTexture, markGlow } from './fppMaterials';

/**
 * Warstwy wiązki względem promienia z tuning. Tylko biały rdzeń jest bryłą z zapisem głębi;
 * cyan (główny walec) i poświaty są przezroczyste bez zapisu głębi, więc rdzeń widać
 * przez nie z każdej strony.
 */
const LAYERS: readonly { scale: number; color: string; opacity: number }[] = [
  { scale: 0.45, color: '#f2feff', opacity: 1 },
  { scale: 2.6, color: '#00e5ff', opacity: 0.38 },
  { scale: 6, color: '#3fd8ff', opacity: 0.12 },
];
/** Krycie głównego cyjanowego walca (nad rdzeniem daje jasny cyan, na tle pełny kolor). */
const MAIN_OPACITY = 0.6;
/** Najdłuższy krok zegara pulsowania (s): po przestoju pulsowanie nie przeskakuje. */
const MAX_STEP_S = 0.1;

// Limit puli efektu kosmetycznego. Obecny Łukomiot łączy najwyżej cztery cele.
const ARC_POINTS = 16;
const ARC_STEPS = 32;
const ARC_VERTICES = (ARC_POINTS - 1) * ARC_STEPS + 1;

function arcRibbon(core: boolean) {
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(new Float32Array(ARC_VERTICES * 6), 3);
  const indices = [];
  for (let i = 0; i < ARC_VERTICES - 1; i++) {
    const v = i * 2;
    indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
  }
  geometry.setAttribute('position', positions);
  geometry.setIndex(indices);
  const material = new MeshBasicMaterial({
    color: core ? '#d9ffff' : '#00e5ff',
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    side: DoubleSide,
    ...(core ? {} : { blending: AdditiveBlending }),
  });
  material.userData.bloom = true;
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = core ? 3 : 2;
  markGlow(mesh);
  return { mesh, positions, jitter: new Float32Array(ARC_VERTICES * 3) };
}

class ArcFlash {
  readonly root = new Group();
  readonly ribbons = [arcRibbon(true), arcRibbon(false), arcRibbon(false)];
  private readonly impacts: Sprite[] = [];
  private readonly impactMaterial = new SpriteMaterial({
    map: fppGlowTexture(),
    color: '#00e5ff',
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  private readonly rng = new Rng('weapon-arc-vfx');
  private readonly centers = Array.from(
    { length: ARC_VERTICES },
    () => new Vector3(),
  );
  private readonly tangent = new Vector3();
  private readonly side = new Vector3();
  private readonly view = new Vector3();
  private points: readonly Vec3[] = [];
  private steps = 1;
  private life = 0;
  private fresh = false;

  constructor() {
    this.root.visible = false;
    for (const ribbon of this.ribbons) this.root.add(ribbon.mesh);
    this.impactMaterial.userData.bloom = true;
    for (let i = 0; i < ARC_POINTS; i++) {
      const sprite = new Sprite(this.impactMaterial);
      sprite.userData.noOutline = true;
      sprite.renderOrder = 4;
      this.root.add(sprite);
      this.impacts.push(sprite);
    }
  }

  strike(points: readonly Vec3[]) {
    this.points = points;
    const count = Math.min(ARC_POINTS, points.length);
    this.steps = Math.min(
      ARC_STEPS,
      Math.max(1, Math.floor(tuning.vfx.arcSegments)),
    );
    const segments = (count - 1) * this.steps;
    for (const ribbon of this.ribbons) {
      ribbon.mesh.geometry.setDrawRange(0, Math.max(0, segments) * 6);
      ribbon.mesh.material.opacity = 1;
      for (let i = 0; i < 3 * (segments + 1); i++) {
        ribbon.jitter[i] = this.rng.float(
          -tuning.vfx.arcJitterM,
          tuning.vfx.arcJitterM,
        );
      }
    }
    for (let i = 0; i < this.impacts.length; i++) {
      const sprite = this.impacts[i]!;
      sprite.visible = i < count;
      if (sprite.visible) {
        sprite.position.copy(points[i]!);
        sprite.scale.setScalar(tuning.vfx.arcFlashSizeM);
      }
    }
    this.impactMaterial.opacity = 1;
    this.root.visible = count >= 2;
    this.life = tuning.vfx.arcLifeS;
    this.fresh = true;
  }

  advance(dt: number) {
    if (this.fresh) {
      this.fresh = false;
      return;
    }
    if (!this.root.visible || !Number.isFinite(dt) || dt <= 0) return;
    this.life = Math.max(0, this.life - dt);
    this.root.visible = this.life > 0;
    this.impactMaterial.opacity = this.life / tuning.vfx.arcLifeS;
    for (const ribbon of this.ribbons)
      ribbon.mesh.material.opacity = this.impactMaterial.opacity;
  }

  render(from: Vec3 | undefined, camera: Vec3 | undefined) {
    if (!this.root.visible) return;
    const count = Math.min(ARC_POINTS, this.points.length);
    const origin = from ?? this.points[0]!;
    this.impacts[0]!.position.copy(origin);
    const last = (count - 1) * this.steps;
    for (let r = 0; r < this.ribbons.length; r++) {
      const ribbon = this.ribbons[r]!;
      const halfWidth =
        (r === 0 ? tuning.vfx.arcCoreWidthM : tuning.vfx.arcSideWidthM) / 2;
      for (let i = 0; i <= last; i++) {
        const link = Math.min(count - 2, Math.floor(i / this.steps));
        const start = link === 0 ? origin : this.points[link]!;
        const end = this.points[link + 1]!;
        const t = i / this.steps - link;
        const center = this.centers[i]!.copy(start).lerp(end, t);
        if (t > 0 && t < 1) {
          const j = i * 3;
          const base = this.ribbons[0]!.jitter;
          center.x += base[j]!;
          center.y += base[j + 1]!;
          center.z += base[j + 2]!;
          if (r > 0) {
            // Boczne nitki biegną po obu stronach wspólnego zygzaka.
            this.tangent.subVectors(end, start);
            if (camera) this.view.copy(camera).sub(center);
            else this.view.set(0, 0, 1);
            this.side.crossVectors(this.tangent, this.view).normalize();
            center.addScaledVector(
              this.side,
              (r === 1 ? -1 : 1) * tuning.vfx.arcCoreWidthM,
            );
            center.x += ribbon.jitter[j]! * 0.35;
            center.y += ribbon.jitter[j + 1]! * 0.35;
            center.z += ribbon.jitter[j + 2]! * 0.35;
          }
        }
      }
      for (let i = 0; i <= last; i++) {
        const c = this.centers[i]!;
        this.tangent.subVectors(
          this.centers[Math.min(last, i + 1)]!,
          this.centers[Math.max(0, i - 1)]!,
        );
        if (camera) this.view.copy(camera).sub(c);
        else this.view.set(0, 0, 1);
        this.side.crossVectors(this.tangent, this.view);
        if (this.side.lengthSq() < 1e-10)
          this.side.crossVectors(this.tangent, this.view.set(0, 1, 0));
        if (this.side.lengthSq() < 1e-10) this.side.set(1, 0, 0);
        const s = this.side.normalize().multiplyScalar(halfWidth);
        ribbon.positions.setXYZ(i * 2, c.x + s.x, c.y + s.y, c.z + s.z);
        ribbon.positions.setXYZ(i * 2 + 1, c.x - s.x, c.y - s.y, c.z - s.z);
      }
      ribbon.positions.needsUpdate = true;
    }
  }

  dispose() {
    for (const ribbon of this.ribbons) {
      ribbon.mesh.geometry.dispose();
      ribbon.mesh.material.dispose();
    }
    this.impactMaterial.dispose();
  }
}

export class BeamRenderer {
  readonly root = new Group();
  private readonly geometry = new CylinderGeometry(1, 1, 1, 8);
  /** Własny materiał: wiązka ma `noOutline`, a współdzielonego materiału gracza nie zwalniamy. */
  private readonly material = new MeshBasicMaterial({
    color: getMaterial('player').color,
    toneMapped: false,
    transparent: true,
    opacity: MAIN_OPACITY,
    depthWrite: false,
  });
  private readonly mesh = new Mesh(this.geometry, this.material);
  private readonly layers: Mesh[] = [];
  private readonly direction = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  private time = 0;

  private readonly arc?: ArcFlash;
  private readonly off?: () => void;

  constructor(bus?: EventBus) {
    if (bus) {
      const arc = new ArcFlash();
      this.arc = arc;
      this.off = bus.on('weapon_arc', ({ points }) => arc.strike(points));
    }
    this.material.userData.bloom = true;
    this.root.add(this.mesh);
    if (this.arc) this.root.add(this.arc.root);
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
    for (const layer of LAYERS) {
      const material =
        layer.opacity >= 1
          ? new MeshBasicMaterial({ color: layer.color, toneMapped: false })
          : fppGlowMaterial(layer.color, layer.opacity);
      material.userData.bloom = true;
      const mesh = new Mesh(this.geometry, material);
      mesh.scale.set(layer.scale, 1.002, layer.scale);
      // Rdzeń przed cyanem i poświatami (kolejność przezroczystych warstw).
      mesh.renderOrder = layer.opacity >= 1 ? 0 : 2;
      this.layers.push(mesh);
      this.mesh.add(mesh);
    }
    // Kontur na cienkim walcu rysował wiązkę jako czarną kreskę.
    markGlow(this.mesh);
  }

  /** Zegar pulsowania: czas klatki (s), niezależnie od liczby wywołań `render`. */
  advance(frameDt: number): void {
    this.arc?.advance(frameDt);
    if (Number.isFinite(frameDt) && frameDt > 0)
      this.time += Math.min(frameDt, MAX_STEP_S);
  }

  /** Grubość poświaty względem bazowej (dla testów i kosmetyki). */
  get flicker(): number {
    return (
      1 + 0.12 * Math.sin(this.time * 47) + 0.06 * Math.sin(this.time * 113)
    );
  }

  render(
    beam: Weapon['beam'],
    from: Vec3 | undefined = beam?.from,
    camera?: Vec3,
  ): void {
    this.arc?.render(from, camera);
    this.mesh.visible = beam?.active ?? false;
    if (!beam?.active || !from) return;
    this.direction.set(
      beam.to.x - from.x,
      beam.to.y - from.y,
      beam.to.z - from.z,
    );
    const length = this.direction.length();
    this.mesh.position.set(
      (from.x + beam.to.x) / 2,
      (from.y + beam.to.y) / 2,
      (from.z + beam.to.z) / 2,
    );
    this.mesh.scale.set(tuning.vfx.beamRadiusM, length, tuning.vfx.beamRadiusM);
    // Drganie grubości poświaty (kosmetyka, zegar z `advance`).
    const flicker = this.flicker;
    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i]!;
      const base = LAYERS[i]!.scale;
      const s = i === 0 ? base : base * flicker;
      layer.scale.set(s, 1.002, s);
    }
    if (length > 0)
      this.mesh.quaternion.setFromUnitVectors(
        this.up,
        this.direction.divideScalar(length),
      );
  }

  dispose(): void {
    this.off?.();
    this.arc?.dispose();
    this.root.removeFromParent();
    this.root.clear();
    for (const layer of this.layers)
      (layer.material as MeshBasicMaterial).dispose();
    this.material.dispose();
    this.geometry.dispose();
  }
}
