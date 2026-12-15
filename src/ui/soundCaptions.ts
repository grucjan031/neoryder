import { z } from 'zod';
import data from '../data/ui/soundCaptions.json';
import type { EventBus, EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import './soundCaptions.css';

export const captionSchema = z.record(
  z.string(),
  z
    .object({
      text: z.string().min(1),
      priority: z.number().int().nonnegative(),
      durationMs: z.number().int().positive(),
      direction: z.boolean(),
    })
    .strict(),
);
export const captions = captionSchema.parse(data);
interface Line {
  key: string;
  expires: number;
  point?: Vec3 | null;
}

export class CaptionQueue {
  lines: Line[] = [];
  expire(now: number): void {
    this.lines = this.lines.filter((line) => line.expires > now);
  }
  push(key: string, now: number, point?: Vec3 | null): void {
    const cue = captions[key];
    if (!cue) return;
    this.expire(now);
    this.lines = [
      { key, expires: now + cue.durationMs, point: point && { ...point } },
      ...this.lines.filter((line) => line.key !== key),
    ]
      .sort((a, b) => captions[b.key]!.priority - captions[a.key]!.priority)
      .slice(0, 3);
  }
}

export class SoundCaptions {
  readonly root = document.createElement('div');
  private readonly stack = document.createElement('div');
  private queue = new CaptionQueue();
  private bosses = new Set<EntityId>();
  private off: (() => void)[];
  private rendered = '';
  constructor(
    bus: EventBus,
    private enabled: () => boolean,
    private locate: (id: EntityId) => Vec3 | null,
    private listener: () => { position: Vec3; yaw: number },
  ) {
    this.root.className = 'sound-captions';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');
    this.stack.className = 'caption-stack';
    this.stack.append(this.root);
    document.body.append(this.stack);
    this.off = [
      bus.on('run_started', () => {
        this.queue.lines = [];
        this.bosses.clear();
      }),
      bus.on('boss_spawned', ({ id }) => {
        this.bosses.add(id);
      }),
      bus.on('entity_despawned', ({ id }) => {
        this.bosses.delete(id);
      }),
      bus.on('chorus:warning', () => this.show('chorusWarning')),
      bus.on('chorus:pulse', () => this.show('chorusPulse')),
      bus.on('alarm_raised', () => this.show('alarm')),
      bus.on('mission_audio', ({ stealth }) => {
        if (stealth) this.show('stealth');
      }),
      bus.on('mission_cue', ({ kind, point }) => this.show(kind, point)),
      bus.on('ally_downed', ({ point }) => this.show('allyDown', point)),
      bus.on('ally_revived', ({ point }) => this.show('allyRevived', point)),
    ];
  }
  show(sound: string, point?: Vec3 | null, actor?: EntityId | null): void {
    if (!this.enabled() || !Object.hasOwn(captions, sound)) return;
    const key =
      actor != null &&
      this.bosses.has(actor) &&
      (sound === 'telegraph' || sound === 'telegraphAim')
        ? 'bossSpecial'
        : sound;
    this.queue.push(
      key,
      performance.now(),
      captions[key]!.direction
        ? (point ?? (actor != null ? this.locate(actor) : null))
        : null,
    );
    this.render();
  }
  render(): void {
    if (!this.queue.lines.length && !this.rendered) return;
    if (!this.enabled()) this.queue.lines = [];
    else this.queue.expire(performance.now());
    const { position, yaw } = this.listener();
    const lines = this.queue.lines.map(({ key, point }) => {
      let arrow = '';
      if (point) {
        const dx = point.x - position.x,
          dz = point.z - position.z;
        const angle = Math.atan2(
          dx * Math.cos(yaw) - dz * Math.sin(yaw),
          -dx * Math.sin(yaw) - dz * Math.cos(yaw),
        );
        arrow =
          ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'][
            (Math.round(angle / (Math.PI / 4)) + 8) % 8
          ] ?? '';
      }
      return { key, text: (arrow ? arrow + ' ' : '') + captions[key]!.text };
    });
    const signature = lines.map((line) => line.text).join('\n');
    if (signature === this.rendered) return;
    this.rendered = signature;
    this.root.replaceChildren(
      ...lines.map(({ key, text }) => {
        const row = document.createElement('div');
        row.dataset.cue = key;
        row.textContent = text;
        return row;
      }),
    );
  }
  dispose(): void {
    this.off.forEach((off) => off());
    this.stack.remove();
  }
}
