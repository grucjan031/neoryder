import { ProjectileSystem } from '../combat/weapons/projectiles';
import {
  Box3,
  Vector3,
  SkinnedMesh,
  AmbientLight,
  CapsuleGeometry,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type Scene as ThreeScene,
} from 'three';
import { World } from '@dimforge/rapier3d-compat';
import { DamageSystem, Hurtboxes } from '../combat/damage';
import type { GameContext } from '../core/context';
import { EntityRegistry } from '../core/entities';
import { createEnemy } from '../enemies/registry';
import { Gunner } from '../enemies/gunner';
import { EnemyView, loadEnemyModel } from '../enemies/enemyView';
import { knockdownTiming } from '../enemies/enemyKnockdown';
import { initPhysics } from '../physics';
import type { Scene } from './index';

const poses = ['stand', 'walk', 'crouch', 'left', 'right', 'lie'];
export class HitboxTest implements Scene {
  readonly id = 'hitbox-test';
  private root = new Group();
  private wires = new Group();
  private views: EnemyView[] = [];
  private world?: World;
  private off?: () => void;
  async init(ctx: GameContext, three: ThreeScene) {
    await initPhysics();
    const world = (this.world = new World({ x: 0, y: 0, z: 0 }));
    const entities = new EntityRegistry(),
      hurtboxes = new Hurtboxes();
    const damage = new DamageSystem(ctx.bus, entities);
    const projectiles = new ProjectileSystem(
      world,
      entities,
      hurtboxes,
      damage,
      ctx.bus,
      ctx.tuning,
    );
    const deps = {
      world,
      entities,
      hurtboxes,
      damage,
      projectiles,
      getTarget: () => null,
    };
    const selected = new URLSearchParams(location.search).get('pose');
    const list = selected && poses.includes(selected) ? [selected] : poses;
    await loadEnemyModel('enemy_gunner');
    for (const [index, pose] of list.entries()) {
      const position = { x: (index - (list.length - 1) / 2) * 2.6, y: 0, z: 0 };
      const enemy = createEnemy(ctx, deps, 'gunner', position);
      if (!(enemy instanceof Gunner)) throw Error('Brak strzelca testowego');
      const s = enemy.current;
      s.stateTimeS = 0.3;
      if (pose === 'walk') {
        s.state = 'reposition';
        s.speed = enemy.definition.moveSpeed / 2;
        s.distance = 0.4;
      }
      if (pose === 'left' || pose === 'right')
        s.lean = pose === 'left' ? 0.28 : -0.28;
      if (pose === 'crouch' || pose === 'lie') {
        s.state = 'stunned';
        s.knockdown = { x: 1, z: 0 };
        const t = knockdownTiming(
          ctx.tuning.enemies.knockdownStunS,
          ctx.tuning.vfx.enemyKnockdown,
        );
        s.stateTimeS = pose === 'lie' ? t.fallS + t.lieS / 2 : t.landAtS;
      }
      Object.assign(enemy.previous, s);
      enemy.syncHurtboxes();
      const view = new EnemyView(enemy, true);
      this.views.push(view);
      this.root.add(view.root);
    }
    world.step();
    for (const box of hurtboxes.values()) {
      const c = world.getCollider(box.colliderHandle);
      const g = box.headshot
        ? new SphereGeometry(c.radius(), 16, 10)
        : new CapsuleGeometry(c.radius(), 2 * c.halfHeight(), 4, 12);
      const mat = new MeshBasicMaterial({
        color: box.headshot ? 0xffdc70 : 0x68d2bb,
        wireframe: true,
        transparent: true,
        opacity: 0.6,
        depthTest: false,
      });
      const mesh = new Mesh(g, mat);
      mesh.position.copy(c.translation());
      mesh.quaternion.copy(c.rotation());
      mesh.name = box.zone ?? '';
      mesh.renderOrder = 10;
      this.wires.add(mesh);
    }
    this.off = ctx.commands?.register(
      'hitbox show',
      'hitbox show — pokaż strefy',
      () => {
        this.wires.visible = true;
        return 'Strefy widoczne';
      },
    );
    this.root.add(this.wires, new AmbientLight(0xffffff, 2));
    const key = new DirectionalLight(0xffffff, 3);
    key.position.set(1, 4, 4);
    this.root.add(key);
    three.add(this.root);
    ctx.camera?.position.set(0, 1.35, list.length === 1 ? 3.2 : 14);
    ctx.camera?.lookAt(0, 0.9, 0);
    this.render();
  }
  step() {}
  render() {
    for (const v of this.views) v.render(1, 0);
  }
  query(name: string) {
    if (name === 'headDeviation')
      return this.views.map((view, i) => {
        const head = view.root.getObjectByName('DEF-head');
        const wire = this.wires.children.filter((c) => c.name === 'head')[i];
        if (!head || !wire) return null;
        const bounds = new Box3().setFromObject(head, true);
        view.root.traverse((skin) => {
          if (!(skin instanceof SkinnedMesh)) return;
          const { skinIndex, skinWeight } = skin.geometry.attributes;
          const indices = new Set<number>();
          head.traverse((node) => {
            const idx = skin.skeleton.bones.findIndex((b) => b === node);
            if (idx >= 0) indices.add(idx);
          });
          if (!indices.size || !skinIndex || !skinWeight) return;
          const v = new Vector3();
          for (let i = 0; i < skinIndex.count; i++) {
            for (let j = 0; j < 4; j++)
              if (
                indices.has(skinIndex.getComponent(i, j)) &&
                skinWeight.getComponent(i, j) > 0.5
              ) {
                bounds.expandByPoint(
                  skin.localToWorld(skin.getVertexPosition(i, v)),
                );
                break;
              }
          }
        });
        const center = bounds.getCenter(new Vector3());
        return {
          delta: center.clone().sub(wire.position).toArray(),
          distance: center.distanceTo(wire.position),
        };
      });
    return name === 'hitboxes' ? this.wires.children.length : null;
  }
  dispose() {
    this.off?.();
    this.root.removeFromParent();
    for (const v of this.views) v.dispose();
    for (const mesh of this.wires.children)
      if (mesh instanceof Mesh) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    this.world?.free();
  }
}
