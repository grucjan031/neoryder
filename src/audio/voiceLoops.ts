import type { EntityId, EventBus } from '../core/events';
import { Rng } from '../core/rng';
import { spatialize } from './audioSystem';
import type { AudioSystemOptions } from './audioSystem';
import { ambienceAttenuation } from './ambience';
import type { LoopLibrary, RecordedGraph } from './loops';
import type { AudioBackend } from './synth';

/**
 * Pętle idące za kimś: buczenie ostrza w ręku gracza i silniki najbliższych dronów.
 * Tylko z nagrań; bez pliku jest cisza, tak jak przed ich dodaniem.
 */
export class VoiceLoops {
  private readonly rng: Rng;
  private readonly off: (() => void)[];
  private playerId: EntityId | null = null;
  private held = false;
  private thrown = false;
  private swungAt: number | null = null;
  private swing = false;
  private blade: RecordedGraph | null = null;
  private readonly drones = new Set<EntityId>();
  private readonly engines = new Map<EntityId, RecordedGraph>();

  constructor(
    bus: EventBus,
    private readonly opts: AudioSystemOptions,
  ) {
    this.rng = new Rng(`${opts.seed ?? 'audio'}:voices`);
    this.off = [
      bus.on('entity_spawned', ({ id, kind }) => {
        if (kind === 'player') {
          this.playerId = id;
          this.held = this.thrown = false;
        } else if (kind === 'drone') this.drones.add(id);
      }),
      bus.on('entity_despawned', ({ id }) => {
        this.drones.delete(id);
        if (id === this.playerId) this.held = false;
      }),
      bus.on('held_item_changed', ({ owner, held }) => {
        if (owner === this.playerId) this.held = held === 'blade';
      }),
      bus.on('blade_thrown', ({ owner }) => {
        if (owner === this.playerId) this.thrown = true;
      }),
      bus.on('blade_returned', ({ owner }) => {
        if (owner === this.playerId) this.thrown = false;
      }),
      bus.on('melee_swing', ({ attacker }) => {
        if (attacker === this.playerId) this.swing = true;
      }),
      bus.on('player_died', () => {
        this.held = false;
      }),
    ];
  }

  setBlade(held: boolean): void {
    this.held = held;
  }

  get wanted(): boolean {
    return (
      this.held || !!this.blade || !!this.drones.size || !!this.engines.size
    );
  }

  get active(): string[] {
    return [
      ...(this.blade ? ['blade'] : []),
      ...[...this.engines.keys()].map(() => 'drone'),
    ];
  }

  update(
    ctx: AudioBackend,
    out: AudioNode,
    loops: LoopLibrary,
    paused: boolean,
  ): void {
    const now = ctx.currentTime;
    this.updateBlade(now, out, loops, paused);
    this.updateDrones(now, out, loops, paused);
  }

  private updateBlade(
    now: number,
    out: AudioNode,
    loops: LoopLibrary,
    paused: boolean,
  ): void {
    const t = this.opts.tuning.audio.bladeHum;
    if (!this.held || paused) {
      this.blade?.dispose();
      this.blade = null;
      return;
    }
    if (!this.blade) {
      void loops.request('blade');
      this.blade = loops.create('blade', out, this.rng);
      if (!this.blade) return;
    }
    if (this.swing) this.swungAt = now;
    this.swing = false;
    const age = this.swungAt === null ? 1 : (now - this.swungAt) / t.swingS;
    const surge = age < 1 ? Math.sin(Math.PI * Math.max(0, age)) : 0;
    this.blade.gain.gain.setTargetAtTime(
      this.thrown ? 0 : t.gain * (1 + (t.swingGain - 1) * surge),
      now,
      t.fadeS / 3,
    );
    this.blade.source.playbackRate.setValueAtTime(
      1 + (t.swingRate - 1) * surge,
      now,
    );
  }

  private updateDrones(
    now: number,
    out: AudioNode,
    loops: LoopLibrary,
    paused: boolean,
  ): void {
    const a = this.opts.tuning.audio;
    const listener = this.opts.listener?.() ?? null;
    const near =
      paused || !listener
        ? []
        : [...this.drones]
            .map((id) => {
              const point = this.opts.locate?.(id) ?? null;
              const level = point
                ? ambienceAttenuation(
                    point,
                    listener.position,
                    a.droneHum.radiusM,
                  )
                : 0;
              return { id, point, level };
            })
            .filter((d) => d.level > 0)
            .sort((x, y) => y.level - x.level || x.id - y.id)
            .slice(0, Math.max(0, Math.floor(a.droneHum.max)));
    for (const [id, graph] of this.engines)
      if (!near.some((d) => d.id === id)) {
        graph.dispose();
        this.engines.delete(id);
      }
    if (!near.length) return;
    void loops.request('drone');
    for (const { id, point, level } of near) {
      const graph =
        this.engines.get(id) ?? loops.create('drone', out, this.rng);
      if (!graph) return;
      this.engines.set(id, graph);
      graph.gain.gain.setValueAtTime(a.droneHum.gain * level, now);
      graph.pan.pan.setValueAtTime(
        spatialize(point!, listener!, a.refDistance, a.maxPan).pan,
        now,
      );
    }
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
    this.blade?.dispose();
    this.blade = null;
    for (const graph of this.engines.values()) graph.dispose();
    this.engines.clear();
    this.drones.clear();
    this.held = false;
  }
}
