import type { Vec3 } from '../../core/math';
import type { Tuning } from '../../core/tuning';
import type { HuntTarget } from '../hunt';

export class CampMemory {
  private readonly origin: Vec3 = { x: 0, y: 0, z: 0 };
  readonly last = {
    id: -1,
    position: { x: 0, y: 0, z: 0 },
    height: undefined as number | undefined,
  };
  private ageS = 0;
  private seen = false;
  private restS = 0;
  leftS = 0;
  used = false;
  visible = false;

  constructor(
    private readonly t: Tuning['enemies']['tactics'],
    private readonly thresholdS: number,
  ) {}

  reset(): void {
    this.visible = false;
    this.leftS = this.restS = this.ageS = 0;
    this.seen = this.used = false;
  }

  finish(): void {
    this.leftS = 0;
    this.restS = this.t.flushRestS;
  }

  step(
    dt: number,
    player: HuntTarget,
    visible: boolean,
    allowed: boolean,
  ): boolean {
    const p = player.position,
      o = this.origin;
    if (
      !this.ageS ||
      Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) > this.t.campRadiusM
    ) {
      Object.assign(o, p);
      this.ageS = 0;
      this.seen = false;
    }
    this.ageS += dt;
    if (visible) {
      this.seen = true;
      this.last.id = player.id;
      Object.assign(this.last.position, p);
      this.last.height = player.height;
    }
    if (this.leftS > 0) {
      this.leftS -= dt;
      if (this.leftS <= 1e-6) this.finish();
      return false;
    }
    this.restS -= dt;
    if (
      !allowed ||
      !this.seen ||
      this.restS > 1e-6 ||
      this.ageS <= this.thresholdS + 1e-6
    )
      return false;
    this.leftS = this.t.flushS;
    this.seen = this.used = false;
    this.ageS = 0;
    return true;
  }
}
