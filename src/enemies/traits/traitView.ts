import {
  Group,
  InstancedMesh,
  CylinderGeometry,
  MeshBasicMaterial,
  Mesh,
  Object3D,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three';
import { tuning } from '../../core/tuning';
import { loadSettings } from '../../core/save';
import { groundRingGeometry } from '../zoneView';
import { fresnelMaterial } from '../supportView';
import type { TraitSystem } from './traitSystem';
import type { EntityId } from '../../core/events';

const red = 0xff3028;
export class TraitView {
  readonly root = new Group();
  private readonly glow = { value: 0 };
  private readonly variants = new Map<Material, Material>();
  private readonly brush = new Object3D();
  private readonly up = new Vector3(0, 1, 0);
  private readonly axis = new Vector3();
  private readonly material = new MeshBasicMaterial({
    color: red,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  private readonly lines = new InstancedMesh(
    new CylinderGeometry(1, 1, 1, 5),
    this.material,
    tuning.arena.maxEnemies ** 2,
  );
  private readonly ring = groundRingGeometry();
  private readonly sphere = new SphereGeometry(1, 20, 14);
  private readonly dome = fresnelMaterial(red, 0.85);
  private readonly effects: Mesh[] = [];
  private readonly settings = loadSettings();
  constructor() {
    this.dome.forceSinglePass = true;
    this.lines.frustumCulled = false;
    this.root.add(this.lines);
  }
  private variant = (m: Material) => {
    if (
      !m.customProgramCacheKey().startsWith('enemyRim') ||
      m.userData.traitRim
    )
      return m;
    let copy = this.variants.get(m);
    if (!copy) {
      // Ten sam program co oryginał (pancerz, kombinezon, skóra Chimery), własna tylko siła poświaty.
      copy = m.clone();
      copy.userData.traitRim = true;
      copy.customProgramCacheKey = m.customProgramCacheKey;
      copy.onBeforeCompile = (shader, renderer) => {
        m.onBeforeCompile(shader, renderer);
        shader.uniforms.enemyRimStrength = this.glow;
      };
      this.variants.set(m, copy);
    }
    return copy;
  };
  private highlight = (node: Object3D) => {
    if (node instanceof Mesh) {
      if (Array.isArray(node.material)) {
        const materials: Material[] = node.material;
        if (
          materials.some(
            (m) =>
              !m.userData.traitRim &&
              m.customProgramCacheKey().startsWith('enemyRim'),
          )
        )
          node.material = materials.map(this.variant);
      } else node.material = this.variant(node.material as Material);
    }
  };
  render(
    system: TraitSystem,
    views: ReadonlyMap<EntityId, { root: Object3D }>,
  ) {
    const k = tuning.enemies.traits;
    let n = 0,
      age = 0;
    this.lines.count = 0;
    for (const a of system.active) {
      const e = a.def.effect,
        p = a.enemy.current.position;
      age = Math.max(age, a.age);
      if (!a.dead && a.enemy.traits?.[0] === a.def.id)
        views.get(a.id)?.root.traverse(this.highlight);
      for (const ally of a.links) {
        if (this.lines.count >= this.lines.instanceMatrix.count) break;
        const q = ally.current.position,
          d = this.axis.set(q.x - p.x, q.y - p.y, q.z - p.z);
        const b = this.brush;
        b.position.set((p.x + q.x) / 2, (p.y + q.y) / 2 + 1, (p.z + q.z) / 2);
        b.scale.set(k.lineWidthM / 2, d.length(), k.lineWidthM / 2);
        b.quaternion.setFromUnitVectors(this.up, d.normalize());
        b.updateMatrix();
        this.lines.setMatrixAt(this.lines.count++, b.matrix);
      }
      const shield = e.kind === 'warded' && !!a.shield;
      if (!shield && !a.pending) continue;
      let mesh = this.effects[n++];
      if (!mesh) {
        mesh = new Mesh(this.ring, this.material);
        mesh.userData.noOutline = true;
        this.root.add(mesh);
        this.effects.push(mesh);
      }
      mesh.visible = true;
      mesh.geometry = shield ? this.sphere : this.ring;
      mesh.material = shield ? this.dome : this.material;
      mesh.rotation.x = shield ? 0 : -Math.PI / 2;
      if (shield) {
        mesh.position.set(p.x, p.y + 1, p.z);
        mesh.scale.set(1.1, 1.4, 1.1);
      } else if (e.kind === 'volatile' || e.kind === 'beacon') {
        const pos = e.kind === 'volatile' ? a.point : p;
        mesh.position.set(pos.x, pos.y + 0.04, pos.z);
        const u = Math.min(1, a.elapsed / e.delayS);
        mesh.scale.setScalar(e.kind === 'volatile' ? e.radiusM * u : 1 - u);
      }
    }
    for (; n < this.effects.length; n++) this.effects[n]!.visible = false;
    this.lines.visible = this.lines.count > 0;
    if (this.lines.visible) this.lines.instanceMatrix.needsUpdate = true;
    const pulse =
      this.settings.reduceMotion || !this.settings.flashes
        ? 0
        : Math.sin(age * 2 * Math.PI * k.pulseHz) * k.pulseAmount;
    this.glow.value =
      tuning.render.enemyRimStrength +
      (k.rimBoost + pulse) * Math.min(1, age / Math.max(0.001, k.riseS));
  }
  dispose() {
    this.lines.dispose();
    this.lines.geometry.dispose();
    this.material.dispose();
    this.dome.dispose();
    this.sphere.dispose();
    this.ring.dispose();
    for (const m of this.variants.values()) m.dispose();
    this.root.removeFromParent();
  }
}
