import { tuning } from '../core/tuning';
import type { MissionCheckpoint } from './missionCheckpoint';
import type { Vec3 } from '../core/math';
import { isOptional } from './missionSchema';
import type { RunState } from '../core/runTypes';
import type { MissionDefinition, MissionObjective } from './missionSchema';

export type Shutdown = Extract<MissionObjective, { kind: 'shutdown' }>;
export interface ShutdownHostile {
  id: number;
  position: Vec3;
  stats?: import('../core/stats').Stats;
}
const distance = (a: Vec3, b: Vec3) =>
  Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export interface ObjectiveHooks {
  signal(trigger: string): void;
  explode(objective: Extract<MissionObjective, { kind: 'sabotage' }>): void;
  fuseArmed?(position: Vec3): void;
  reinforce?(wave: string, key: string): void;
}

/** Czysta symulacja celów; host obsługuje obrażenia, fale i prezentację. */
export class MissionObjectives {
  readonly objectives: NonNullable<RunState['objectives']>;
  readonly progress: Record<string, number>;
  readonly fuses: Record<string, number> = {};
  defendInterrupted?: (id: string) => boolean;
  interactHeld?: (id: string) => boolean;
  readonly paused: Record<string, boolean> = {};
  readonly remainingS: Record<string, number> = {};
  shutdownHeld = false;
  shutdownEnemies: () => ShutdownHostile[] = () => [];
  shutdownTuning = tuning.missions.shutdown;
  shutdownSpark?: (enemy: ShutdownHostile) => void;
  readonly interruptions: Record<string, number> = {};
  private readonly contacts = new Map<number, number>();
  private readonly suppressed = new Map<
    NonNullable<ShutdownHostile['stats']>,
    number
  >();
  activeShutdown?: Shutdown;
  private readonly connection = new Map<string, number>();
  failed: string | null = null;
  wipe?: MissionCheckpoint['wipe'];

  dropPickup(id: string, position: Vec3): void {
    this.wipe = { id, position: { ...position }, elapsedS: 0 };
    this.hooks.signal(`objective:${id}:started`);
  }

  pickedWithin(id: string, seconds: number): boolean {
    const pickup = this.mission.objectives.find((o) => o.id === id);
    return (
      pickup?.kind === 'pickup' &&
      this.wipe?.id === id &&
      this.objectives[id] === 'done' &&
      this.wipe.elapsedS <=
        Math.min(seconds, pickup.bonusWithinS ?? seconds) + 1e-9
    );
  }
  /** Host może blokować ukończenie (np. osłoną), zachowując widoczny kierunek celu. */
  blockedByEncounter: (objective: MissionObjective) => boolean = () => false;
  canComplete: (objective: MissionObjective) => boolean = () => true;
  /** Misje z okresową osłoną mogą wznowić walkę po utracie okna pojmania. */
  retryCapture?: (id: string) => boolean;
  parallelOptional = false;
  optionalAvailable: (objective: MissionObjective) => boolean = () => true;
  private readonly pauseAnnounced = new Set<string>();
  private readonly started = new Set<string>();
  constructor(
    readonly mission: Pick<MissionDefinition, 'objectives' | 'bonuses'>,
    readonly ids: readonly string[],
    state: Pick<RunState, 'objectives' | 'objectiveProgress'>,
    private readonly hooks: ObjectiveHooks,
    private readonly radiusM: number,
    private readonly pickupRadiusM: number,
    private readonly sequence?: readonly string[],
  ) {
    this.objectives = { ...state.objectives };
    this.progress = { ...state.objectiveProgress };
    for (const id of ids) {
      this.objectives[id] ??= 'active';
      const objective = mission.objectives.find((o) => o.id === id);
      if (
        objective?.kind === 'sabotage' &&
        this.objectives[id] !== 'done' &&
        this.progress[id] === 1
      )
        this.fuses[id] = objective.fuseS;
    }
  }
  position(objective: MissionObjective): Vec3 | null {
    if ('position' in objective) return objective.position;
    if (objective.kind !== 'pickup') return null;
    if (this.wipe?.id === objective.id) return this.wipe.position;
    const parent = this.mission.objectives.find(
      (o) => o.id === objective.spawnAfter,
    );
    const origin = parent ? this.position(parent) : null;
    if (!origin) return null;
    return {
      x: origin.x + objective.offset.x,
      y: origin.y + objective.offset.y,
      z: origin.z + objective.offset.z,
    };
  }
  unlocked(objective: MissionObjective): boolean {
    const window = objective.availableWhileGroup;
    if (window && this.groupDone(window.group) !== window.count) return false;
    if (isOptional(objective) && !this.optionalAvailable(objective))
      return false;
    if (
      this.sequence &&
      !objective.parallel &&
      !(this.parallelOptional && isOptional(objective))
    ) {
      const index = this.sequence.indexOf(objective.id);
      if (
        index < 0 ||
        this.sequence.slice(0, index).some((id) => !this.satisfied(id))
      )
        return false;
    }
    return objective.kind === 'pickup'
      ? this.objectives[objective.spawnAfter] === 'done'
      : 'unlockAfter' in objective
        ? objective.unlockAfter.every((id) => this.satisfied(id))
        : true;
  }
  groupDone(group: string): number {
    return this.mission.objectives.filter(
      (o) => o.group === group && this.objectives[o.id] === 'done',
    ).length;
  }
  private satisfied(id: string): boolean {
    return (
      this.objectives[id] === 'done' ||
      isOptional(this.mission.objectives.find((o) => o.id === id))
    );
  }
  get complete(): boolean {
    return this.ids.every((id) => this.satisfied(id));
  }
  done(id: string): boolean {
    const objective = this.mission.objectives.find((o) => o.id === id);
    if (
      !objective ||
      this.failed !== null ||
      !this.canComplete(objective) ||
      !this.ids.includes(id) ||
      this.objectives[id] === 'done' ||
      !this.unlocked(objective)
    )
      return false;
    if (objective.kind === 'killBoss' && objective.timeoutS) {
      // Przy wcześniejszym rozbiciu oddziału radio nadal domyka scenę ekstrakcji.
      for (
        let percent = Math.floor((this.progress[id] ?? 0) * 100) + 1;
        percent <= 100;
        percent++
      )
        this.hooks.signal(`objective:${id}:progress:${percent}`);
    }
    this.objectives[id] = 'done';
    this.progress[id] = 1;
    delete this.fuses[id];
    delete this.remainingS[id];
    if (objective.kind === 'shutdown') {
      delete this.paused[id];
      this.activeShutdown = undefined;
      this.contacts.clear();
      this.connection.clear();
      for (const enemy of this.shutdownEnemies()) {
        if (
          !enemy.stats ||
          distance(enemy.position, objective.position) >
            objective.suppressRadiusM
        )
          continue;
        enemy.stats.removeBySource('shutdown');
        enemy.stats.add({
          stat: 'damageTaken',
          type: 'mult',
          value: this.shutdownTuning.suppressDamageMult,
          source: 'shutdown',
        });
        this.suppressed.set(enemy.stats, objective.suppressS);
        this.shutdownSpark?.(enemy);
      }
    }
    if (objective.kind === 'sabotage') this.hooks.explode(objective);
    this.hooks.signal(`objective:${id}:done`);
    if (objective.group) {
      const count = this.groupDone(objective.group);
      this.hooks.signal(`group:${objective.group}:${count}`);
    }
    if (this.wipe?.id === id) this.wipe = undefined;
    if (
      !isOptional(objective) &&
      this.mission.objectives.every((o) => this.satisfied(o.id))
    )
      this.hooks.signal('objectivesDone');
    return true;
  }
  step(dt: number, player: Vec3): void {
    if (!Number.isFinite(dt) || dt <= 0 || this.failed !== null) return;
    for (const [stats, seconds] of this.suppressed) {
      if (seconds > dt + 1e-9) this.suppressed.set(stats, seconds - dt);
      else {
        stats.removeBySource('shutdown');
        this.suppressed.delete(stats);
      }
    }
    for (const objective of this.mission.objectives) {
      if (
        objective.kind !== 'subdue' ||
        !this.ids.includes(objective.id) ||
        this.objectives[objective.id] !== 'done'
      )
        continue;
      if (this.objectives[objective.neutralizeWith] === 'done') {
        delete this.remainingS[objective.id];
        continue;
      }
      this.remainingS[objective.id] = Math.max(
        0,
        (this.remainingS[objective.id] ?? objective.timeLimitS) - dt,
      );
      if (this.remainingS[objective.id]! <= 1e-9) {
        if (this.retryCapture?.(objective.id)) {
          this.objectives[objective.id] = 'pending';
          delete this.progress[objective.id];
          delete this.progress[objective.neutralizeWith];
          delete this.remainingS[objective.id];
          continue;
        }
        this.failed = objective.id;
        return;
      }
    }
    for (const objective of this.mission.objectives) {
      const { id } = objective;
      if (objective.kind === 'uplink') continue;
      if (
        !this.ids.includes(id) ||
        this.objectives[id] === 'done' ||
        !this.unlocked(objective)
      )
        continue;
      if (objective.kind === 'killBoss' && objective.timeoutS) {
        const before = this.progress[id] ?? 0;
        const next = Math.min(1, before + dt / objective.timeoutS);
        this.progress[id] = next;
        for (
          let percent = Math.floor(before * 100) + 1;
          percent <= Math.floor(next * 100);
          percent++
        )
          this.hooks.signal(`objective:${id}:progress:${percent}`);
        if (next >= 1 - 1e-9) this.done(id);
        continue;
      }
      if (objective.kind === 'reach') {
        const remaining = this.remainingS[id] ?? objective.timeLimitS;
        if (!this.started.has(id)) {
          this.started.add(id);
          this.hooks.signal(`objective:${id}:started`);
        }
        if (remaining !== undefined) {
          this.remainingS[id] = Math.max(0, remaining - dt);
          if (this.remainingS[id]! <= 1e-9) {
            this.failed = id;
            return;
          }
        }
        if (
          Math.hypot(
            player.x - objective.position.x,
            player.z - objective.position.z,
          ) <= objective.radiusM &&
          Math.abs(player.y - objective.position.y) <= objective.radiusM &&
          this.done(id)
        )
          return;
        // Podczas marszu równoległe cele opcjonalne nadal mogą reagować.
        if (!this.parallelOptional) return;
        continue;
      }
      const fuse = this.fuses[id];
      if (fuse !== undefined) {
        this.fuses[id] = Math.max(0, fuse - dt);
        if (this.fuses[id]! <= 1e-9) this.done(id);
        continue;
      }
      const position = this.position(objective);
      if (
        objective.kind === 'pickup' &&
        (objective.wipeS ||
          objective.bonusWithinS ||
          objective.dropAtKill ||
          this.mission.bonuses?.some(
            (b) => b.kind === 'pickupWithin' && b.objective === id,
          ))
      ) {
        if (!this.wipe && position) this.dropPickup(id, position);
        if (this.wipe?.id !== id) continue;
        this.wipe.elapsedS += dt;
        if (objective.wipeS && this.wipe.elapsedS >= objective.wipeS - 1e-9) {
          this.failed = id;
          return;
        }
      }
      const radius =
        objective.kind === 'pickup'
          ? this.pickupRadiusM
          : objective.kind === 'defend'
            ? objective.radiusM
            : this.radiusM;
      const inside =
        position !== null &&
        Math.hypot(player.x - position.x, player.z - position.z) <= radius &&
        Math.abs(player.y - position.y) <= radius;
      if (objective.kind === 'shutdown') {
        this.stepShutdown(objective, dt, inside);
        continue;
      }
      if (objective.kind === 'defend') {
        this.stepDefend(
          objective,
          dt,
          inside &&
            !this.defendInterrupted?.(id) &&
            (!objective.withEscort || this.canComplete(objective)),
        );
        continue;
      }
      if (
        this.blockedByEncounter(objective) ||
        (objective.parallel && (!inside || !this.canComplete(objective)))
      ) {
        delete this.progress[id];
        continue;
      }
      if (
        !inside ||
        (objective.kind === 'exit' &&
          objective.withEscort &&
          !this.canComplete(objective))
      )
        continue;
      if (!this.started.has(id) && this.wipe?.id !== id) {
        this.started.add(id);
        this.hooks.signal(`objective:${id}:started`);
      }
      if (objective.kind === 'pickup') {
        this.done(id);
        continue;
      }
      if (
        objective.kind === 'killBoss' ||
        objective.kind === 'escortPayload' ||
        objective.kind === 'subdue'
      )
        continue;
      if (
        objective.kind === 'interact' &&
        this.interactHeld &&
        !this.interactHeld(id)
      ) {
        delete this.progress[id];
        continue;
      }
      const duration = objective.holdS;
      this.progress[id] = Math.min(1, (this.progress[id] ?? 0) + dt / duration);
      if (this.progress[id]! < 1 - 1e-9) continue;
      this.progress[id] = 1;
      if (objective.kind === 'sabotage') {
        this.fuses[id] = objective.fuseS;
        this.hooks.fuseArmed?.(objective.position);
      } else this.done(id);
    }
  }

  shutdownBonus(ids: readonly string[]): 'failed' | 'done' | undefined {
    if (ids.some((id) => this.interruptions[id])) return 'failed';
    if (ids.every((id) => this.objectives[id] === 'done')) return 'done';
    return undefined;
  }

  interruptShutdown(id: string): boolean {
    const o = this.activeShutdown;
    if (!o || o.id !== id) return false;
    this.progress[id] = (this.progress[id] ?? 0) * (1 - o.interruptPenalty);
    this.interruptions[id] = (this.interruptions[id] ?? 0) + 1;
    this.paused[id] = true;
    this.hooks.signal(`objective:${id}:interrupted`);
    return true;
  }

  private stepShutdown(o: Shutdown, dt: number, inside: boolean) {
    const id = o.id;
    let started = false;
    if (!this.activeShutdown) {
      if (!inside || !this.shutdownHeld) {
        this.connection.delete(id);
        return;
      }
      const held = (this.connection.get(id) ?? 0) + dt;
      this.connection.set(id, held);
      if (held + 1e-9 < o.holdS) return;
      dt = Math.max(0, held - o.holdS);
      this.connection.clear();
      this.activeShutdown = o;
      started = true;
      this.hooks.signal(`objective:${id}:started`);
    }
    if (this.activeShutdown.id !== id) return;
    const nearby = this.shutdownEnemies().filter(
      (e) => distance(e.position, o.position) <= o.interruptRadiusM,
    );
    for (const previous of this.contacts.keys())
      if (!nearby.some((e) => e.id === previous))
        this.contacts.delete(previous);
    let interrupted = false;
    for (const e of nearby) {
      const time = this.contacts.get(e.id) ?? 0;
      const next = time + dt;
      this.contacts.set(e.id, next);
      if (
        time + 1e-9 < o.interruptS &&
        next + 1e-9 >= o.interruptS &&
        !this.paused[id]
      )
        interrupted = true;
    }
    if (interrupted) this.interruptShutdown(id);
    if (this.paused[id] && nearby.length) return;
    this.paused[id] = false;
    const previous = this.progress[id] ?? 0;
    const next = Math.min(1, previous + dt / o.stabilizeS);
    this.progress[id] = next;
    for (const [i, w] of (o.waves ?? []).entries())
      if (
        (previous < w.atProgress || (started && w.atProgress === 0)) &&
        next >= w.atProgress
      )
        this.hooks.reinforce?.(w.wave, `${id}:${i}`);
    if (next >= 1 - 1e-9) this.done(id);
  }

  resetTimers(): void {
    for (const o of this.mission.objectives) {
      if (
        (o.kind === 'shutdown' || (o.kind === 'killBoss' && o.timeoutS)) &&
        this.objectives[o.id] !== 'done'
      ) {
        delete this.progress[o.id];
        delete this.paused[o.id];
      }
    }
    this.activeShutdown = undefined;
    this.contacts.clear();
    this.connection.clear();
    for (const stats of this.suppressed.keys())
      stats.removeBySource('shutdown');
    this.suppressed.clear();
    this.failed = null;
    for (const id of Object.keys(this.remainingS)) delete this.remainingS[id];
    for (const objective of this.mission.objectives)
      if (
        objective.kind === 'reach' &&
        this.objectives[objective.id] !== 'done'
      )
        this.started.delete(objective.id);
  }

  private stepDefend(
    objective: Extract<MissionObjective, { kind: 'defend' }>,
    dt: number,
    inside: boolean,
  ): void {
    const { id, holdS, durationS } = objective;
    const connectionKey = `${id}:connection`;
    const connected =
      (this.progress[connectionKey] ?? 0) >= 1 || (this.progress[id] ?? 0) > 0;
    this.paused[id] = !inside && connected;
    if (this.paused[id] && !this.pauseAnnounced.has(id)) {
      this.pauseAnnounced.add(id);
      this.hooks.signal(`objective:${id}:paused`);
    }
    if (!inside) {
      if (connected && objective.checkpoints) {
        const previous = this.progress[id] ?? 0;
        this.progress[id] = objective.checkpoints.reduce(
          (checkpoint, value) => (value <= previous ? value : checkpoint),
          0,
        );
      }
      return;
    }
    let transferDt = dt;
    if (!connected) {
      const remaining = holdS * (1 - (this.progress[connectionKey] ?? 0));
      this.progress[connectionKey] =
        holdS === 0
          ? 1
          : Math.min(1, (this.progress[connectionKey] ?? 0) + dt / holdS);
      if (remaining > dt + 1e-9) return;
      this.progress[connectionKey] = 1;
      transferDt = Math.max(0, dt - remaining);
      this.hooks.signal(`objective:${id}:started`);
      this.hooks.signal(`objective:${id}:progress:0`);
    }
    const previous = this.progress[id] ?? 0;
    const next = Math.min(1, previous + transferDt / durationS);
    this.progress[id] = next >= 1 - 1e-9 ? 1 : next;
    for (const [index, entry] of (objective.waves ?? []).entries()) {
      if (previous < entry.atProgress && this.progress[id]! >= entry.atProgress)
        this.hooks.reinforce?.(entry.wave, `${id}:${index}`);
    }
    for (let percent = 1; percent <= 100; percent++) {
      if (previous < percent / 100 && this.progress[id]! >= percent / 100)
        this.hooks.signal(`objective:${id}:progress:${percent}`);
    }
    if (this.progress[id] === 1) this.done(id);
  }
}

export class MissionCountdown {
  remainingS: number;
  running = false;
  private started = false;
  private readonly warningThresholds: number[];
  constructor(
    readonly config: NonNullable<MissionDefinition['countdown']>,
    private readonly emit: (trigger: string) => void,
    saved?: MissionCheckpoint['countdown'],
  ) {
    this.warningThresholds = [...config.warnAtS].sort((a, b) => b - a);
    this.remainingS = config.limitS;
    if (saved?.id === config.id) {
      this.started = true;
      this.remainingS = saved.remainingS;
      this.running = saved.running;
    }
  }
  signal(trigger: string): void {
    if (trigger === this.config.startOn && !this.started) {
      this.running = this.started = true;
      this.emit('countdown:' + this.config.id + ':started');
    }
    if (
      (trigger === this.config.stopOn ||
        trigger === 'objective:' + this.config.stopOn + ':done') &&
      this.running
    ) {
      this.running = false;
      this.emit('countdown:' + this.config.id + ':stopped');
    }
  }
  step(dt: number): boolean {
    if (!this.running || !Number.isFinite(dt) || dt <= 0) return false;
    const before = this.remainingS;
    this.remainingS = Math.max(0, before - dt);
    for (const s of this.warningThresholds)
      if (before > s && this.remainingS <= s)
        this.emit('countdown:' + this.config.id + ':' + s);
    if (this.remainingS > 0) return false;
    this.running = false;
    return true;
  }
  snapshot() {
    return this.started
      ? {
          id: this.config.id,
          remainingS: this.remainingS,
          running: this.running,
        }
      : undefined;
  }
}
