import { tuning } from '../core/tuning';

type Phase =
  'waiting' | 'rising' | 'stalled' | 'dropping' | 'holding' | 'arrived';

/** Steruje wysokością istniejącej kabiny w stałym kroku symulacji. */
export class MissionLift {
  phase: Phase = 'waiting';
  y: number;
  hp = tuning.missions.pion.consoleHp;
  speedScale = 1;
  snapped = false;
  peakProgress = 0;
  private elapsed = 0;
  private dropFrom = 0;
  constructor(
    readonly bottom: number,
    readonly top: number,
    readonly speed: number,
    readonly brake: boolean,
  ) {
    this.y = bottom;
  }
  get progress() {
    return (this.y - this.bottom) / (this.top - this.bottom);
  }
  start() {
    if (this.phase === 'waiting') this.phase = 'rising';
  }
  damage(amount: number) {
    if (this.brake || this.phase !== 'rising' || amount <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    if (!this.hp) {
      this.phase = 'stalled';
      this.elapsed = 0;
    }
  }
  restart(dt: number, interacting: boolean) {
    if (this.phase !== 'stalled') return;
    this.elapsed = interacting ? this.elapsed + dt : 0;
    if (this.elapsed + 1e-9 >= tuning.missions.pion.restartS) {
      this.hp =
        tuning.missions.pion.consoleHp * tuning.missions.pion.restartFraction;
      this.phase = 'rising';
    }
  }
  snap() {
    if (!this.brake || this.snapped || this.phase !== 'rising') return false;
    this.snapped = true;
    this.phase = 'dropping';
    this.dropFrom = this.y;
    this.elapsed = 0;
    return true;
  }
  reset(arrived: boolean) {
    this.phase = arrived ? 'arrived' : 'waiting';
    this.y = arrived ? this.top : this.bottom;
    this.snapped = false;
    this.peakProgress = arrived ? 1 : 0;
    this.hp = tuning.missions.pion.consoleHp;
    this.elapsed = 0;
    this.speedScale = 1;
  }
  step(dt: number) {
    if (!Number.isFinite(dt) || !(this.speedScale > 0)) return;
    const t = tuning.missions.pion;
    while (dt > 0) {
      if (this.phase === 'dropping' || this.phase === 'holding') {
        const dropping = this.phase === 'dropping';
        const duration = dropping ? t.dropS : t.pauseS;
        const used = Math.min(duration - this.elapsed, dt);
        this.elapsed += used;
        dt -= used;
        if (dropping)
          this.y =
            this.dropFrom -
            (Math.min(t.dropM, this.dropFrom - this.bottom) * this.elapsed) /
              duration;
        if (this.elapsed < duration) return;
        this.elapsed = 0;
        this.phase = dropping ? 'holding' : 'rising';
      } else if (this.phase === 'rising') {
        const beforeSnap = this.brake && !this.snapped;
        const target = beforeSnap
          ? this.bottom + (this.top - this.bottom) * t.snapProgress
          : this.top;
        const speed =
          this.speed * this.speedScale * (this.snapped ? t.heldSpeed : 1);
        const remaining = (target - this.y) / speed;
        if (dt < remaining) {
          this.y += dt * speed;
          this.peakProgress = Math.max(this.peakProgress, this.progress);
          return;
        }
        this.y = target;
        this.peakProgress = Math.max(this.peakProgress, this.progress);
        dt -= remaining;
        if (beforeSnap) this.snap();
        else this.phase = 'arrived';
      } else return;
    }
  }
}
