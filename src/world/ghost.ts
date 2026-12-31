import {
  GHOST_SAMPLE_S,
  GHOST_STATES,
  GHOST_STRIDE,
  GHOST_VERSION,
  type GhostRun,
  type GhostState,
} from '../core/ghostSave';
import type { Vec3 } from '../core/math';
import { hashSeed } from '../core/rng';

/** Część stanu gracza potrzebna do próbki; `position` to środek kapsuły. */
export interface GhostPlayer {
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  height: number;
  grounded: boolean;
  sliding: boolean;
  dashS: number;
}

export interface GhostLimits {
  limitS: number;
  /** Przesunięcie w jednym kroku uznawane za skok pozycji (m). */
  breakStepM: number;
  /** Prędkość pozioma, od której postać biegnie (m/s). */
  runMinMps: number;
}

const code = (state: GhostState) => GHOST_STATES.indexOf(state);

function stateCode(p: GhostPlayer, runMinMps: number): number {
  if (p.dashS > 0) return code('dash');
  if (p.sliding) return code('slide');
  if (!p.grounded) return code('jump');
  const { x, z } = p.velocity;
  return code(x * x + z * z > runMinMps * runMinMps ? 'run' : 'idle');
}

/** Skrót liczb mapy; teksty pominięte, więc język gry nie zmienia wyniku. */
export function ghostMapHash(level: unknown): number {
  return hashSeed(
    JSON.stringify(level, (_key, value: unknown) =>
      typeof value === 'string' ? undefined : value,
    ),
  );
}

/** Nagranie próby. Krok nie alokuje poza powiększeniem bufora. */
export class GhostRecorder {
  private data = new Int32Array(GHOST_STRIDE * 600);
  private count = 0;
  private readonly breaks: number[] = [];
  private broken = false;
  private lastX = NaN;
  private lastY = 0;
  private lastZ = 0;
  private readonly splits: { id: string; ms: number }[] = [];
  private readonly done = new Set<string>();

  constructor(private readonly limits: GhostLimits) {}

  get samples(): number {
    return this.count;
  }

  /** `timeS` to czas misji; próbka powstaje, gdy minie kolejna dziesiąta część sekundy. */
  step(timeS: number, player: GhostPlayer, footOffsetM: number): void {
    const { x, z } = player.position;
    const y = player.position.y - player.height / 2 - footOffsetM;
    const dx = x - this.lastX,
      dy = y - this.lastY,
      dz = z - this.lastZ;
    if (dx * dx + dy * dy + dz * dz > this.limits.breakStepM ** 2)
      this.broken = true;
    this.lastX = x;
    this.lastY = y;
    this.lastZ = z;
    // Tolerancja na sumowanie kroków w zmiennym przecinku.
    while (
      this.count * GHOST_SAMPLE_S <= timeS + 1e-6 &&
      this.count * GHOST_SAMPLE_S <= this.limits.limitS
    )
      this.push(x, y, z, player);
  }

  private push(x: number, y: number, z: number, player: GhostPlayer): void {
    const at = this.count * GHOST_STRIDE;
    if (at === this.data.length) {
      const grown = new Int32Array(this.data.length * 2);
      grown.set(this.data);
      this.data = grown;
    }
    this.data[at] = Math.round(x * 100);
    this.data[at + 1] = Math.round(y * 100);
    this.data[at + 2] = Math.round(z * 100);
    this.data[at + 3] = Math.round((player.yaw * 180) / Math.PI);
    this.data[at + 4] = stateCode(player, this.limits.runMinMps);
    if (this.broken && this.count) this.breaks.push(this.count);
    this.broken = false;
    this.count++;
  }

  /** Pierwsze ukończenie celu; powtórne zgłoszenia są ignorowane. */
  split(id: string, timeS: number): boolean {
    if (this.done.has(id)) return false;
    this.done.add(id);
    this.splits.push({ id, ms: Math.round(timeS * 1000) });
    return true;
  }

  has(id: string): boolean {
    return this.done.has(id);
  }

  get times(): readonly { id: string; ms: number }[] {
    return this.splits;
  }

  run(missionId: string, map: number, timeS: number): GhostRun {
    const data = new Array<number>(this.count * GHOST_STRIDE);
    for (let i = 0; i < data.length; i++) {
      const k = i % GHOST_STRIDE;
      const previous = i < GHOST_STRIDE ? 0 : this.data[i - GHOST_STRIDE]!;
      let value = this.data[i]!;
      if (k < 3) value -= previous;
      else if (k === 3) value = wrapDeg(value - previous);
      data[i] = value;
    }
    return {
      ghostVersion: GHOST_VERSION,
      missionId,
      map,
      ms: Math.round(timeS * 1000),
      splits: this.splits.map((s) => ({ ...s })),
      data,
      breaks: [...this.breaks],
    };
  }
}

const wrapDeg = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

export interface GhostTrack {
  count: number;
  /** x, y, z (m) na próbkę. */
  position: Float32Array;
  yawDeg: Float32Array;
  state: Uint8Array;
  broken: Uint8Array;
}

export function ghostTrack(run: GhostRun): GhostTrack {
  const count = run.data.length / GHOST_STRIDE;
  const track: GhostTrack = {
    count,
    position: new Float32Array(count * 3),
    yawDeg: new Float32Array(count),
    state: new Uint8Array(count),
    broken: new Uint8Array(count),
  };
  let x = 0,
    y = 0,
    z = 0,
    yaw = 0;
  for (let i = 0; i < count; i++) {
    const at = i * GHOST_STRIDE;
    x += run.data[at]!;
    y += run.data[at + 1]!;
    z += run.data[at + 2]!;
    yaw += run.data[at + 3]!;
    track.position[i * 3] = x / 100;
    track.position[i * 3 + 1] = y / 100;
    track.position[i * 3 + 2] = z / 100;
    track.yawDeg[i] = wrapDeg(yaw);
    track.state[i] = run.data[at + 4]!;
  }
  for (const i of run.breaks) if (i < count) track.broken[i] = 1;
  return track;
}

export interface GhostPose {
  x: number;
  y: number;
  z: number;
  /** Obrót w konwencji gracza (rad). */
  yaw: number;
  state: GhostState;
  /** Sekundy od końca nagrania; 0, dopóki duch biegnie. */
  overS: number;
}

export const ghostPose = (): GhostPose => ({
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  state: 'idle',
  overS: 0,
});

/** Poza w chwili `timeS`; przed przerwą duch czeka na miejscu i przeskakuje. */
export function sampleGhost(
  track: GhostTrack,
  timeS: number,
  out: GhostPose,
): GhostPose | null {
  if (!track.count) return null;
  const at = Math.max(0, timeS) / GHOST_SAMPLE_S;
  const last = track.count - 1;
  const i = Math.min(last, Math.floor(at));
  const next = Math.min(last, i + 1);
  const t = i === next || track.broken[next] ? 0 : at - i;
  const p = track.position;
  out.x = p[i * 3]! + (p[next * 3]! - p[i * 3]!) * t;
  out.y = p[i * 3 + 1]! + (p[next * 3 + 1]! - p[i * 3 + 1]!) * t;
  out.z = p[i * 3 + 2]! + (p[next * 3 + 2]! - p[i * 3 + 2]!) * t;
  const from = track.yawDeg[i]!;
  out.yaw = ((from + wrapDeg(track.yawDeg[next]! - from) * t) * Math.PI) / 180;
  out.state = GHOST_STATES[track.state[i]!]!;
  out.overS = Math.max(0, timeS - last * GHOST_SAMPLE_S);
  return out;
}

/** Duch debugowy: bieg ze stałą prędkością wzdłuż odcinków trasy. */
export function fakeGhost(options: {
  missionId: string;
  map: number;
  speedMps: number;
  /** Odcinki do kolejnych celów; `jump` oznacza brak przejścia po ziemi. */
  legs: readonly { id: string; points: readonly Vec3[]; jump?: boolean }[];
  start: Vec3;
  limits: GhostLimits;
}): GhostRun {
  const recorder = new GhostRecorder(options.limits);
  const player: GhostPlayer = {
    position: { ...options.start },
    velocity: { x: options.speedMps, y: 0, z: 0 },
    yaw: 0,
    height: 0,
    grounded: true,
    sliding: false,
    dashS: 0,
  };
  const dt = 1 / 60;
  let time = 0;
  recorder.step(0, player, 0);
  for (const leg of options.legs) {
    for (const [i, target] of leg.points.entries()) {
      const from = { ...player.position };
      const dx = target.x - from.x,
        dy = target.y - from.y,
        dz = target.z - from.z;
      const steps = Math.ceil(Math.hypot(dx, dy, dz) / (options.speedMps * dt));
      if (dx || dz) player.yaw = Math.atan2(-dx, -dz);
      if (leg.jump && i === 0) {
        Object.assign(player.position, target);
        continue;
      }
      for (let k = 1; k <= steps; k++) {
        player.position.x = from.x + (dx * k) / steps;
        player.position.y = from.y + (dy * k) / steps;
        player.position.z = from.z + (dz * k) / steps;
        time += dt;
        recorder.step(time, player, 0);
      }
    }
    recorder.split(leg.id, time);
  }
  return recorder.run(options.missionId, options.map, time);
}
