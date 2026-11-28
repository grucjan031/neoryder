import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { MissionObjective } from './missionSchema';

export type UplinkObjective = Extract<MissionObjective, { kind: 'uplink' }>;
type Hooks = {
  signal(trigger: string): void;
  reinforce(wave: string, key: string): void;
};
const distance = (a: Vec3, b: Vec3) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Uplink {
  state: 'idle' | 'starting' | 'running' | 'done' | 'failed' = 'idle';
  progress = 0;
  maxDownAtOnce = 0;
  graceRemainingS = 0;
  private heldS = 0;
  private downS = 0;
  private repairing?: string;
  private launched = new Set<number>();
  readonly nodes;
  constructor(
    readonly objective: UplinkObjective,
    readonly tuning: Tuning['missions']['uplink'],
    private hooks: Hooks,
  ) {
    this.nodes = objective.nodes.map((n) => ({
      ...n,
      hp: tuning.nodeHp,
      state: 'up' as 'up' | 'down',
    }));
  }
  damage(id: string, amount: number) {
    const n = this.nodes.find((node) => node.id === id);
    if (
      this.state !== 'running' ||
      !n ||
      n.state === 'down' ||
      !Number.isFinite(amount) ||
      amount <= 0
    )
      return;
    n.hp = Math.max(0, n.hp - amount);
    if (n.hp === 0) {
      n.state = 'down';
      this.maxDownAtOnce = Math.max(
        this.maxDownAtOnce,
        this.nodes.filter((node) => node.state === 'down').length,
      );
      this.hooks.signal(`uplink:${id}:down`);
    }
  }
  nearRepair(player: Vec3) {
    return this.nodes.find(
      (n) =>
        n.state === 'down' &&
        distance(n.position, player) <= this.tuning.repairRadiusM,
    );
  }
  step(
    dt: number,
    player: Vec3,
    held: boolean,
    buffered: boolean,
    consoleRadius: number,
  ) {
    if (
      !Number.isFinite(dt) ||
      dt <= 0 ||
      this.state === 'done' ||
      this.state === 'failed'
    )
      return;
    const o = this.objective;
    if (this.state !== 'running') {
      if (!held || distance(player, o.position) > consoleRadius) {
        this.heldS = 0;
        this.state = 'idle';
        return;
      }
      this.state = 'starting';
      this.heldS += dt;
      if (this.heldS + 1e-9 < o.holdS) return;
      dt = Math.max(0, this.heldS - o.holdS);
      this.heldS = 0;
      this.state = 'running';
      this.graceRemainingS = o.graceS + (buffered ? (o.bufferBonusS ?? 0) : 0);
      this.hooks.signal(`objective:${o.id}:started`);
      this.hooks.signal(`objective:${o.id}:progress:0`);
    }
    const active = this.nodes.filter((n) => n.state === 'up').length;
    this.downS = active ? 0 : this.downS + dt;
    if (this.downS > o.failAllDownS + 1e-9) {
      this.state = 'failed';
      return;
    }
    this.graceRemainingS = Math.max(0, this.graceRemainingS - dt);
    this.advance(
      this.progress + (dt * this.tuning.rates[active]!) / o.durationS,
    );
    const node = held ? this.nearRepair(player) : undefined;
    if (node?.id !== this.repairing || !node) this.heldS = 0;
    this.repairing = node?.id;
    if (node && this.state === 'running') {
      this.heldS += dt;
      if (this.heldS + 1e-9 >= o.repairHoldS) {
        node.hp = this.tuning.nodeHp;
        node.state = 'up';
        this.heldS = 0;
        this.downS = 0;
        this.hooks.signal(`uplink:${node.id}:up`);
      }
    }
  }
  advance(value: number) {
    if (
      this.state !== 'running' ||
      !Number.isFinite(value) ||
      value < this.progress
    )
      return;
    const previous = this.progress;
    this.progress = value >= 1 - 1e-9 ? 1 : value;
    for (const [i, w] of (this.objective.waves ?? []).entries()) {
      if (
        this.graceRemainingS <= 1e-9 &&
        this.progress >= w.atProgress &&
        !this.launched.has(i)
      ) {
        this.launched.add(i);
        this.hooks.reinforce(w.wave, `${this.objective.id}:${i}`);
      }
    }
    for (
      let p = Math.floor(previous * 100) + 1;
      p <= 100 && p <= this.progress * 100;
      p++
    )
      this.hooks.signal(`objective:${this.objective.id}:progress:${p}`);
    if (this.progress === 1) {
      this.state = 'done';
      this.hooks.signal(`objective:${this.objective.id}:done`);
    }
  }
  restore(progress: number, maxDown: number) {
    this.progress = progress;
    this.maxDownAtOnce = maxDown;
    this.state = progress === 1 ? 'done' : progress > 0 ? 'running' : 'idle';
    this.graceRemainingS = this.heldS = this.downS = 0;
    this.repairing = undefined;
    this.launched.clear();
    (this.objective.waves ?? []).forEach((w, i) => {
      if (w.atProgress < progress) this.launched.add(i);
    });
    for (const n of this.nodes) {
      n.state = 'up';
      n.hp = this.tuning.nodeHp;
    }
  }
}
