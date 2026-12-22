import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';

export interface TurnstileDef {
  /** Punkt podłogi pod słupkiem; ramiona sięgają w stronę +Z. */
  x: number;
  y: number;
  z: number;
}

/**
 * Dawne bramki biletowe w śluzie. Nie zatrzymują nikogo: przejście obok słupka obraca trójnóg o jeden ząb
 * w kierunku ruchu i podbija licznik przejść od wejścia do kryjówki.
 */
export class HubTurnstiles {
  /** Docelowy i płynny obrót każdego trójnogu (rad). */
  readonly target: number[];
  readonly angle: number[];
  readonly previousAngle: number[];
  passes = 0;
  private last: Vec3 | null = null;

  constructor(
    readonly gates: readonly TurnstileDef[],
    private readonly t: Tuning['hub'],
    private readonly bus: EventBus,
  ) {
    this.target = gates.map(() => 0);
    this.angle = gates.map(() => 0);
    this.previousAngle = gates.map(() => 0);
  }

  step(dt: number, player: Vec3): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const from = this.last;
    this.last = { ...player };
    if (from) this.cross(from, player);
    const pull = 1 - Math.exp(-this.t.turnstileRate * dt);
    this.angle.forEach((angle, i) => {
      this.previousAngle[i] = angle;
      this.angle[i] = angle + (this.target[i]! - angle) * pull;
    });
  }

  private cross(from: Vec3, to: Vec3): void {
    // Skok przez pół stacji (komenda, wczytanie) to nie przejście.
    if (Math.hypot(to.x - from.x, to.z - from.z) > this.t.turnstileMaxStepM)
      return;
    for (const [i, gate] of this.gates.entries()) {
      if ((from.x - gate.x) * (to.x - gate.x) > 0 || from.x === to.x) continue;
      if (to.x === gate.x) continue;
      const side = to.z - gate.z;
      if (side <= 0 || side > this.t.turnstileReachM) continue;
      if (Math.abs(to.y - gate.y) > 1) continue;
      this.target[i]! += (Math.sign(gate.x - to.x) * Math.PI * 2) / 3;
      this.passes++;
      this.bus.emit('hub_toy', {
        kind: 'turnstile',
        point: { x: gate.x, y: gate.y + 0.86, z: gate.z },
      });
      return;
    }
  }
}
