import { Mesh, Object3D, Vector3 } from 'three';
import { tuning } from '../../core/tuning';
import type { Enemy } from '../types';
import { motionSet } from './motionSet';
import { weaponEdge, WeaponTrail } from './weaponTrail';

// Ostrze jest zapisane w wierzchołkach w przestrzeni kości. Przed scaleniem
// ze skórą zostawiamy w szablonie oś od nasady do czubka ostrza.
export function markLeftBlade(model: Object3D) {
  const hand = model.getObjectByName('DEF-handL');
  const blade = hand?.getObjectByName('blade_L');
  if (!hand || !(blade instanceof Mesh)) return;
  const positions = blade.geometry.getAttribute('position');
  const near = new Vector3(),
    far = new Vector3(),
    point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    hand.worldToLocal(
      blade.localToWorld(point.fromBufferAttribute(positions, i)),
    );
    if (!i || point.lengthSq() < near.lengthSq()) near.copy(point);
    if (point.lengthSq() > far.lengthSq()) far.copy(point);
  }
  const edge = new Object3D();
  edge.name = 'leftBladeAxis';
  edge.position.copy(near);
  edge.userData.lengthM = far.sub(near).length();
  edge.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), far.normalize());
  hand.add(edge);
}

export class EnemyTrails {
  private readonly last = new Vector3();
  private readonly trails: WeaponTrail[] = [];
  private readonly settings = { ...tuning.enemies.enemyMotions.trail };
  private readonly tune = () => this.settings;

  static of(enemy: Enemy, root: Object3D, model: Object3D) {
    const set = motionSet(enemy.definition);
    if (!set || !['melee', 'hammer', 'shield', 'twin', 'boss'].includes(set))
      return;
    const right = weaponEdge(model.getObjectByName('hand_R'));
    if (!right) return;
    const group = new EnemyTrails();
    group.last.copy(root.position);
    group.trails.push(new WeaponTrail(root, right, group.tune));
    const left = model.getObjectByName('leftBladeAxis');
    if (left)
      group.trails.push(
        new WeaponTrail(
          root,
          { hand: left, lengthM: left.userData.lengthM },
          group.tune,
        ),
      );
    return group;
  }

  update(
    dt: number,
    position: Vector3,
    swinging: boolean,
    clear: boolean,
    reduced: boolean,
  ) {
    const t = tuning.enemies.enemyMotions;
    const teleport =
      this.last.distanceToSquared(position) > t.trailTeleportM ** 2;
    this.last.copy(position);
    if (clear || teleport) {
      for (const trail of this.trails) trail.clear();
      if (clear) return;
    }
    if (dt <= 0) return;
    this.settings.lifeS = t.trail.lifeS;
    this.settings.innerFrac = t.trail.innerFrac;
    this.settings.opacity = t.trail.opacity * (reduced ? 0.5 : 1);
    for (const trail of this.trails) trail.update(dt, swinging);
  }

  dispose() {
    for (const trail of this.trails) trail.dispose();
  }
}
