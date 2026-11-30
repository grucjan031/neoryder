import { CircleGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import type { Tuning } from '../core/tuning';
import type { Enemy } from '../enemies/types';
import type { LevelDefinition } from '../world/levelSchema';
import { getMaterial } from './materials';

/** Wycinki leżą na posadzce piętra patrolu, także gdy dron zmienia wysokość. */
export class MissionStealthView {
  readonly root = new Group();
  private readonly floorByGroup = new Map<string, number>();
  private readonly geometries = new Map<number, CircleGeometry>();
  private readonly pool: Mesh<CircleGeometry, MeshBasicMaterial>[] = [];
  private used = 0;

  constructor(
    encounters: LevelDefinition['encounters'],
    private readonly style: Tuning['render']['stealthCone'],
  ) {
    for (const encounter of encounters) {
      if (!encounter.stealth?.visibleCone) continue;
      this.floorByGroup.set(
        encounter.stealth.alarmGroup ?? encounter.id,
        encounter.spawnHeightM ?? encounter.spawnPoints[0]?.y ?? 0,
      );
    }
  }

  beginFrame(): void {
    for (let i = 0; i < this.used; i++) this.pool[i]!.visible = false;
    this.used = 0;
  }

  show(enemy: Enemy, alpha: number): void {
    const p = enemy.perception;
    if (
      !p ||
      !('visibleCone' in p.spawn && p.spawn.visibleCone === true) ||
      enemy.definition.id !== 'drone' ||
      enemy.removed ||
      enemy.current.state === 'dead'
    )
      return;
    const groupFloor = this.floorByGroup.get(p.spawn.groupId);
    if (groupFloor === undefined) return;
    let geometry = this.geometries.get(p.angle);
    if (!geometry) {
      const arc = (p.angle * Math.PI) / 180;
      geometry = new CircleGeometry(1, 40, -Math.PI / 2 - arc / 2, arc);
      geometry.rotateX(-Math.PI / 2);
      this.geometries.set(p.angle, geometry);
    }
    let mesh = this.pool[this.used++];
    if (!mesh) {
      mesh = new Mesh(
        geometry,
        new MeshBasicMaterial({
          color: getMaterial('enemyGlow').color,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.userData.noOutline = true;
      this.root.add(mesh);
      this.pool.push(mesh);
    }
    const a = enemy.previous,
      b = enemy.current;
    const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    mesh.position.set(
      a.position.x + (b.position.x - a.position.x) * alpha,
      (p.spawn.patrol?.points[0]?.y ?? groupFloor) + this.style.floorOffsetM,
      a.position.z + (b.position.z - a.position.z) * alpha,
    );
    mesh.rotation.y = a.yaw + turn * alpha;
    mesh.geometry = geometry;
    mesh.scale.setScalar(p.range);
    mesh.material.opacity =
      p.state === 'suspicious'
        ? this.style.suspiciousOpacity
        : this.style.opacity;
    mesh.visible = true;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.clear();
    for (const mesh of this.pool) mesh.material.dispose();
    for (const geometry of this.geometries.values()) geometry.dispose();
  }
}
