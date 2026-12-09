import type { DamageInfo } from '../combat/damage';
import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';

export type RadiatorsConfig = NonNullable<EnemyDefinition['radiators']>;

interface Pose {
  position: Vec3;
  yaw: number;
}

/**
 * Chłodnice Mecha-strażnika (B-Z18): kule trafień przypięte do korpusu w układzie wroga (x w prawo,
 * y w górę, z do przodu). Każda ma własne HP. Trafienie w żywą mnoży obrażenia (słaby punkt), a po
 * zniszczeniu wszystkich wróg się przegrzewa — `overheatS` ogłuszenia i mnożnik obrażeń w tym czasie.
 */
export class RadiatorSet {
  readonly hp: number[];
  overheatS = 0;
  private spent = false;

  constructor(readonly cfg: RadiatorsConfig) {
    this.hp = cfg.points.map(() => cfg.hp);
  }

  alive(): boolean[] {
    return this.hp.map((hp) => hp > 0);
  }

  get allDown(): boolean {
    return this.hp.every((hp) => hp <= 0);
  }

  /** Środek chłodnicy `index` w świecie przy pozie wroga. */
  worldPoint(index: number, pose: Pose): Vec3 {
    const p = this.cfg.points[index]!;
    const sin = Math.sin(pose.yaw);
    const cos = Math.cos(pose.yaw);
    return {
      x: pose.position.x + cos * p.x + sin * p.z,
      y: pose.position.y + p.y,
      z: pose.position.z - sin * p.x + cos * p.z,
    };
  }

  /** Najbliższa żywa chłodnica w promieniu trafienia albo -1. */
  hit(pose: Pose, point: Vec3): number {
    let best = -1;
    let bestDistance = this.cfg.radiusM;
    for (const [index, hp] of this.hp.entries()) {
      if (hp <= 0) continue;
      const c = this.worldPoint(index, pose);
      const distance = Math.hypot(c.x - point.x, c.y - point.y, c.z - point.z);
      if (distance <= bestDistance) {
        best = index;
        bestDistance = distance;
      }
    }
    return best;
  }

  /** Mnożnik z przegrzania (1 poza nim). */
  get heatMultiplier(): number {
    return this.overheatS > 0 ? this.cfg.overheatDamageMult : 1;
  }

  /** Mnożnik obrażeń słabego punktu dla `DamageSystem.setWeakPoint`; undefined, gdy 1. */
  multiplier(
    pose: Pose,
    info: Pick<DamageInfo, 'point' | 'dir'>,
  ): number | undefined {
    const weak = info.point && this.hit(pose, info.point) >= 0;
    const value = (weak ? this.cfg.multiplier : 1) * this.heatMultiplier;
    return value > 1 ? value : undefined;
  }

  /** Odejmuje HP chłodnicy; true, gdy właśnie padła ostatnia i zaczyna się przegrzanie. */
  damage(index: number, amount: number): boolean {
    if (this.hp[index]! <= 0 || !(amount > 0)) return false;
    this.hp[index] = Math.max(0, this.hp[index]! - amount);
    if (this.hp[index]! > 0 || !this.allDown || this.spent) return false;
    this.spent = true;
    this.overheatS = this.cfg.overheatS;
    return true;
  }

  tick(dt: number): void {
    this.overheatS = Math.max(0, this.overheatS - dt);
  }
}
