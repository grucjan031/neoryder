import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  DynamicDrawUsage,
  Group,
  IcosahedronGeometry,
  Mesh,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  Quaternion,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { BufferGeometry, Material } from 'three';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { ProjectileSystem } from '../combat/weapons/projectiles';
import { tuning } from '../core/tuning';
import { TripwireView } from './tripwireView';
import { getMaterial } from './materials';

/** Kula ognia: rdzeń, płomień i ogon z malejących kłębów. */
const FIRE_PUFFS = 7;
const FIRE_MAX = 12;

/** Pocisk gracza: smukły sześciokątny bełt z grubszą głowicą z przodu (+Z) zamiast klocka. */
function boltGeometry(): CylinderGeometry {
  const geometry = new CylinderGeometry(0.032, 0.008, 0.55, 6);
  geometry.rotateX(Math.PI / 2);
  return geometry;
}

export class ProjectileRenderer {
  readonly root = new Group();
  private readonly geometry = new BoxGeometry(0.08, 0.08, 0.45);
  private enemyGeometry: BufferGeometry = this.geometry.clone();
  private readonly boltGeometry = boltGeometry();
  private disposed = false;
  private wires?: TripwireView;
  private readonly player: InstancedMesh;
  private readonly enemy: InstancedMesh;
  private readonly fireGeometry = new IcosahedronGeometry(0.1, 2);
  private readonly fireCore: InstancedMesh;
  private readonly flame: InstancedMesh;
  private readonly bladeCore: InstancedMesh;
  private readonly bladeGlow: InstancedMesh;
  private readonly bladeGeometries: BufferGeometry[];
  private time = 0;
  private frame = 0;
  private readonly transform = new Object3D();
  private readonly axis = new Vector3(0, 0, 1);
  private readonly direction = new Vector3();
  private readonly previous = new Map<EntityId, Vec3>();

  constructor(
    private readonly system: ProjectileSystem,
    capacity: number,
    loadModels = true,
  ) {
    this.player = new InstancedMesh(
      this.boltGeometry,
      getMaterial('player'),
      capacity,
    );
    this.enemy = new InstancedMesh(
      this.enemyGeometry,
      getMaterial('enemyGlow'),
      capacity,
    );
    const fire = (color: string, opacity: number, count: number) => {
      const mesh = new InstancedMesh(
        this.fireGeometry,
        new MeshBasicMaterial({
          color,
          opacity,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          blending: AdditiveBlending,
        }),
        count,
      );
      mesh.userData.noOutline = true;
      return mesh;
    };
    const colors = tuning.render.mutant;
    this.fireCore = fire(colors.fireCoreColor, 1, FIRE_MAX);
    this.flame = fire(colors.emberColor, 0.5, FIRE_MAX * FIRE_PUFFS);
    // Rzucone ostrze: krzyż z dwóch klingi obracany wokół osi lotu (+Z), biały rdzeń i czerwona poświata.
    const twin = tuning.render.twin;
    const cross = (width: number, length: number) => {
      const a = new BoxGeometry(width, length, width);
      const b = new BoxGeometry(length, width, width);
      const merged = mergeGeometries([a, b], false);
      a.dispose();
      b.dispose();
      return merged;
    };
    const coreGeometry = cross(twin.thrownBladeWidthM, twin.thrownBladeLengthM);
    const glowGeometry = cross(
      twin.thrownBladeWidthM * 3.4,
      twin.thrownBladeLengthM * 1.1,
    );
    this.bladeGeometries = [coreGeometry, glowGeometry];
    this.bladeCore = new InstancedMesh(
      coreGeometry,
      new MeshBasicMaterial({ color: twin.bladeCoreColor, toneMapped: false }),
      capacity,
    );
    this.bladeGlow = new InstancedMesh(
      glowGeometry,
      new MeshBasicMaterial({
        color: twin.bladeColor,
        opacity: twin.thrownBladeGlowOpacity,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        blending: AdditiveBlending,
      }),
      capacity,
    );
    this.bladeCore.userData.noOutline =
      this.bladeGlow.userData.noOutline = true;
    if (loadModels && typeof window !== 'undefined') void this.loadEnemyModel();
    for (const mesh of [
      this.player,
      this.enemy,
      this.fireCore,
      this.flame,
      this.bladeCore,
      this.bladeGlow,
    ]) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      this.root.add(mesh);
    }
  }

  private async loadEnemyModel(): Promise<void> {
    try {
      const { scene } = await new GLTFLoader().loadAsync(
        '/assets/models/enemy_projectile.glb',
      );
      scene.updateMatrixWorld(true);
      let geometry: BufferGeometry | undefined;
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      scene.traverse((node) => {
        if (!(node instanceof Mesh)) return;
        geometry ??= node.geometry.clone().applyMatrix4(node.matrixWorld);
        geometries.add(node.geometry);
        for (const m of Array.isArray(node.material)
          ? node.material
          : [node.material])
          materials.add(m);
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      if (!geometry) return;
      if (this.disposed) {
        geometry.dispose();
        return;
      }
      this.enemyGeometry.dispose();
      this.enemyGeometry = geometry;
      this.enemy.geometry = geometry;
    } catch {
      // Bryła zastępcza zachowuje czytelność bez assetu.
    }
  }

  capturePrevious(): void {
    this.previous.clear();
    this.system.forEachActive((id, pos) => this.previous.set(id, { ...pos }));
  }

  /** Pozycja z poprzedniego kroku (interpolacja pocisków spelli). */
  previousOf(id: EntityId): Vec3 | undefined {
    return this.previous.get(id);
  }

  render(alpha: number): void {
    const wires = this.system.tripwires;
    if (wires.length && !this.wires) {
      this.wires = new TripwireView();
      this.root.add(this.wires.root);
    }
    if (this.wires) {
      this.wires.root.visible = wires.length > 0;
      if (wires.length) this.wires.render(wires);
    }
    this.player.count = 0;
    this.enemy.count = 0;
    this.fireCore.count = this.flame.count = 0;
    this.bladeCore.count = this.bladeGlow.count = 0;
    this.frame++;
    this.time += 1 / 60;
    this.system.forEachActive(
      (id, pos, dir, team, visualScale, fireball, thrownBlade, spell) => {
        if (spell) return;
        const mesh = team === 'player' ? this.player : this.enemy;
        const previous = this.previous.get(id) ?? pos;
        this.transform.position.set(
          previous.x + (pos.x - previous.x) * alpha,
          previous.y + (pos.y - previous.y) * alpha,
          previous.z + (pos.z - previous.z) * alpha,
        );
        this.direction.set(dir.x, dir.y, dir.z);
        if (fireball && this.fireCore.count < FIRE_MAX) {
          this.fireball(visualScale);
          return;
        }
        if (thrownBlade) {
          this.thrownBlade(visualScale);
          return;
        }
        this.transform.quaternion.setFromUnitVectors(this.axis, this.direction);
        this.transform.scale.setScalar(
          (team === 'player' ? 1 : 1.6) * visualScale,
        );
        this.transform.updateMatrix();
        mesh.setMatrixAt(mesh.count++, this.transform.matrix);
      },
    );
    this.bladeCore.instanceMatrix.needsUpdate = true;
    this.bladeGlow.instanceMatrix.needsUpdate = true;
    this.player.instanceMatrix.needsUpdate = true;
    this.enemy.instanceMatrix.needsUpdate = true;
    this.fireCore.instanceMatrix.needsUpdate = true;
    this.flame.instanceMatrix.needsUpdate = true;
  }

  private thrownBlade(scale: number): void {
    const o = this.transform;
    const spin = new Quaternion().setFromAxisAngle(
      this.axis,
      this.time * tuning.render.twin.thrownBladeTurnsPerS * Math.PI * 2,
    );
    o.quaternion.setFromUnitVectors(this.axis, this.direction).multiply(spin);
    o.scale.setScalar(scale);
    o.updateMatrix();
    this.bladeCore.setMatrixAt(this.bladeCore.count++, o.matrix);
    this.bladeGlow.setMatrixAt(this.bladeGlow.count++, o.matrix);
  }

  private fireball(scale: number): void {
    const o = this.transform;
    const d = this.direction;
    const { x, y, z } = o.position;
    o.quaternion.identity();
    o.scale.setScalar(scale);
    o.updateMatrix();
    this.fireCore.setMatrixAt(this.fireCore.count++, o.matrix);
    for (let i = 0; i < FIRE_PUFFS; i++) {
      const back = i * 0.055 * scale;
      const wave = Math.sin(this.frame * 0.57 + i * 2.1) * 0.012 * i * scale;
      o.position.set(
        x - d.x * back + wave * d.z,
        y - d.y * back + Math.abs(wave),
        z - d.z * back - wave * d.x,
      );
      const flicker = 1 + 0.1 * Math.sin(this.frame * 0.78 + i * 1.7);
      o.scale.setScalar(scale * (1.75 - i * 0.2) * flicker);
      o.updateMatrix();
      this.flame.setMatrixAt(this.flame.count++, o.matrix);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.root.removeFromParent();
    this.wires?.dispose();
    this.player.dispose();
    this.enemy.dispose();
    for (const mesh of [
      this.fireCore,
      this.flame,
      this.bladeCore,
      this.bladeGlow,
    ]) {
      (mesh.material as Material).dispose();
      mesh.dispose();
    }
    for (const g of this.bladeGeometries) g.dispose();
    this.fireGeometry.dispose();
    this.geometry.dispose();
    this.boltGeometry.dispose();
    this.enemyGeometry.dispose();
    this.previous.clear();
  }
}
