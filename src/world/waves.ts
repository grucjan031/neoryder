import { z } from 'zod';
import { traits as traitDefinitions } from '../enemies/traits/traitSchema';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { pickWaveSpawnByDistance } from './arenaSpawns';
import { enemyMaxPerWave } from './sectorSchema';
import {
  combatDifficulty,
  difficulties,
  type DifficultyId,
} from './difficulty';

const point = z.object({
  x: z.number().finite(),
  y: z.number().finite().optional(),
  z: z.number().finite(),
});

export const wavesSchema = z.object({
  id: z.string().min(1),
  /** Przerwa przed pierwszą falą (s). */
  firstBreakS: z.number().finite().nonnegative(),
  /** Przerwa między falami (s). */
  breakS: z.number().finite().nonnegative(),
  emptyBreakCapS: z.number().finite().nonnegative().optional(),
  /**
   * Zazębianie fal: gdy cała fala weszła i zostało z niej najwyżej tylu żywych, po `breakS` wchodzi
   * następna. 0 = kolejna fala dopiero po śmierci ostatniego wroga.
   */
  overlapAlive: z.number().int().nonnegative().default(0),
  /** Limit wrogów żywych naraz (reszta czeka w kolejce). */
  maxAlive: z.number().int().positive(),
  /** Punkt spawnu bliżej gracza niż to jest pomijany, jeśli jest inny. */
  minSpawnDistance: z.number().finite().nonnegative(),
  spawnPoints: z.array(point).min(1),
  waves: z
    .array(
      z.object({
        spawnIntervalS: z.number().finite().positive(),
        groups: z
          .array(
            z
              .object({
                enemy: z.string().min(1),
                count: z.number().int().positive(),
                traits: z
                  .array(z.string().refine((id) => traitDefinitions.has(id)))
                  .min(1)
                  .max(2)
                  .optional(),
              })
              .refine(
                (g) =>
                  !g.traits ||
                  (g.count === 1 && new Set(g.traits).size === g.traits.length),
              ),
          )
          .min(1),
      }),
    )
    .min(1),
});
type ParsedWaves = z.infer<typeof wavesSchema>;
export type WavesDefinition = Omit<ParsedWaves, 'overlapAlive'> &
  Partial<Pick<ParsedWaves, 'overlapAlive'>>;

export function loadWaves(data: unknown): WavesDefinition {
  const result = wavesSchema.safeParse(data);
  if (!result.success)
    throw new Error(`Nieprawidłowe dane fal: ${result.error.message}`);
  return result.data;
}

/** Liczebność grupy na danym poziomie trudności (co najmniej 1). */
export const scaledCount = (count: number, difficulty: DifficultyId): number =>
  Math.max(1, Math.round(count * difficulties[difficulty].count));

/**
 * Liczności grup jednej fali na danym poziomie trudności. Ułamki przechodzą na następną grupę, więc
 * fala z samych pojedynczych wrogów też rośnie. Jednostki z `maxPerWave` zostają bez zmian.
 */
export function scaledCounts(
  groups: readonly { enemy: string; count: number; traits?: string[] }[],
  difficulty: DifficultyId,
): number[] {
  const { count: scale } = difficulties[difficulty];
  if (scale <= 1)
    return groups.map((group) => scaledCount(group.count, difficulty));
  let carry = 0;
  return groups.map(({ enemy, count, traits }) => {
    if (traits) return 1;
    carry += count * (scale - 1);
    if (enemyMaxPerWave(enemy) !== undefined) return count;
    const extra = Math.floor(carry + 0.5);
    carry -= extra;
    return count + extra;
  });
}

/** Limit żywych naraz na danym poziomie trudności (co najmniej 1). */
export const scaledMaxAlive = (
  maxAlive: number,
  difficulty: DifficultyId,
): number =>
  Math.max(1, Math.round(maxAlive * difficulties[difficulty].maxAlive));

export type WavePhase = 'break' | 'spawning' | 'fighting' | 'done' | 'stopped';

export interface WaveDirectorDeps {
  difficulty?: DifficultyId | (() => DifficultyId);
  endlessWave?(
    wave: number,
    countScale: number,
  ): WavesDefinition['waves'][number];
  /** Tworzy wroga danego archetypu w punkcie; zwraca id encji albo null (np. limit ciał). */
  spawn(enemy: string, position: Vec3, traits?: string[]): EntityId | null;
  playerPosition(): Vec3;
  selectSpawn?(
    points: WavesDefinition['spawnPoints'],
    minDistance: number,
    rng: Rng,
  ): Vec3 | null;
}

/**
 * Reżyser fal areny: kolejka wrogów fali w kolejności losowanej przez Rng (seed runu),
 * spawn co spawnIntervalS z limitem maxAlive, punkt spawnu z dala od gracza.
 * Fala kończy się, gdy kolejka jest pusta i zginął ostatni jej wróg: emituje
 * wave_last_kill (spowolnienie, FeelSystem) i wave_cleared, potem przerwa breakS.
 * Przy `overlapAlive` > 0 przerwa zaczyna się już, gdy z fali zostanie tylu wrogów, więc niedobitki
 * dołączają do następnej fali (samo wave_cleared, bez spowolnienia).
 * Po ostatniej zdefiniowanej fali — faza 'done'.
 */
export class WaveDirector {
  private difficulty: DifficultyId = 'normal';
  private phase: WavePhase = 'stopped';
  private waveIndex = -1;
  private timerS = 0;
  private spawnIntervalS = 0;
  private queue: { enemy: string; traits?: string[] }[] = [];
  private readonly alive = new Set<EntityId>();
  /** Spawny bieżącego runu w kolejności (debug, testy powtarzalności). */
  readonly spawnLog: { wave: number; enemy: string; x: number; z: number }[] =
    [];
  private readonly off: () => void;

  constructor(
    private readonly def: WavesDefinition,
    private readonly deps: WaveDirectorDeps,
    private readonly bus: EventBus,
    private rng: Rng,
  ) {
    this.off = bus.on('enemy_killed', ({ id }) => this.onKilled(id));
  }

  /** Numer bieżącej fali od 1 (0 przed pierwszą). */
  get wave(): number {
    return this.waveIndex + 1;
  }

  get currentPhase(): WavePhase {
    return this.phase;
  }

  trackReinforcement(id: EntityId): void {
    if (this.phase === 'spawning' || this.phase === 'fighting')
      this.alive.add(id);
  }

  get aliveCount(): number {
    return this.alive.size;
  }

  get queued(): number {
    return this.queue.length;
  }

  get totalWaves(): number {
    return this.deps.endlessWave ? Infinity : this.def.waves.length;
  }

  /**
   * Start od fali `wave` (1..n) po przerwie firstBreakS. `rng` — świeży strumień nowego runu
   * (np. ctx.rng.fork('waves')): ten sam seed daje wtedy ten sam przebieg także po „Jeszcze raz”.
   */
  start(wave = 1, rng?: Rng): void {
    const choice = this.deps.difficulty;
    this.difficulty =
      typeof choice === 'function'
        ? choice()
        : (choice ?? combatDifficulty(this.bus));
    if (rng) this.rng = rng;
    this.spawnLog.length = 0;
    this.alive.clear();
    this.queue = [];
    this.waveIndex = Math.max(0, Math.min(this.totalWaves, wave) - 1) - 1;
    this.phase = 'break';
    this.timerS = this.def.firstBreakS;
  }

  /** Natychmiastowy skok do fali (komenda debug). Żywi wrogowie zostają poza licznikiem. */
  goto(wave: number): void {
    this.alive.clear();
    this.waveIndex = Math.max(1, Math.min(this.totalWaves, wave)) - 2;
    this.beginNextWave();
  }

  stop(): void {
    this.phase = 'stopped';
    this.queue = [];
    this.alive.clear();
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    if (this.phase === 'break') {
      this.timerS -= dt;
      if (this.timerS <= 0) this.beginNextWave();
      return;
    }
    if (this.phase === 'fighting') {
      if (
        this.waveIndex + 1 >= this.totalWaves ||
        this.alive.size > (this.def.overlapAlive ?? 0)
      )
        return;
      this.timerS -= dt;
      if (this.timerS > 0) return;
      this.bus.emit('wave_cleared', { wave: this.wave });
      this.beginNextWave();
      return;
    }
    if (this.phase !== 'spawning') return;
    this.timerS -= dt;
    while (
      this.timerS <= 0 &&
      this.queue.length > 0 &&
      this.alive.size < scaledMaxAlive(this.def.maxAlive, this.difficulty)
    ) {
      const { enemy, traits } = this.queue[0]!;
      const point = this.pickSpawnPoint();
      if (!point) {
        this.timerS = this.spawnIntervalS;
        break;
      }
      const id = traits
        ? this.deps.spawn(enemy, point, traits)
        : this.deps.spawn(enemy, point);
      if (id === null) break; // limit świata — spróbuj w następnym kroku
      this.spawnLog.push({ wave: this.wave, enemy, x: point.x, z: point.z });
      this.queue.shift();
      this.alive.add(id);
      this.timerS += this.spawnIntervalS;
    }
    if (this.timerS < 0) this.timerS = 0;
    if (this.queue.length === 0) {
      this.phase = 'fighting';
      this.timerS = this.def.breakS;
    }
  }

  dispose(): void {
    this.off();
  }

  private currentWave() {
    return this.def.waves[
      Math.max(0, this.waveIndex)
    ] as WavesDefinition['waves'][number];
  }

  private beginNextWave(): void {
    if (this.waveIndex + 1 >= this.totalWaves) {
      this.phase = 'done';
      return;
    }
    this.waveIndex++;
    if (this.deps.endlessWave) this.spawnLog.length = 0;
    const wave =
      this.deps.endlessWave?.(this.wave, difficulties[this.difficulty].count) ??
      this.currentWave();
    this.spawnIntervalS = wave.spawnIntervalS;
    const queue: { enemy: string; traits?: string[] }[] = [];
    const counts = this.deps.endlessWave
      ? wave.groups.map((group) => group.count)
      : scaledCounts(wave.groups, this.difficulty);
    wave.groups.forEach((group, g) => {
      for (let i = 0; i < counts[g]!; i++) queue.push(group);
    });
    this.queue = this.rng.shuffle(queue);
    this.phase = 'spawning';
    this.timerS = 0;
    // Niedobitki poprzedniej fali doliczają się do licznika pozostałych.
    this.bus.emit('wave_started', {
      wave: this.wave,
      count: queue.length + this.alive.size,
    });
  }

  private onKilled(id: EntityId): void {
    if (!this.alive.delete(id)) return;
    if (
      this.alive.size === 0 &&
      this.queue.length === 0 &&
      (this.phase === 'fighting' || this.phase === 'spawning')
    ) {
      this.bus.emit('wave_last_kill', { wave: this.wave, id });
      this.bus.emit('wave_cleared', { wave: this.wave });
      if (this.waveIndex + 1 >= this.totalWaves) this.phase = 'done';
      else {
        // Przerwa zaczęta przy niedobitkach liczy się do przerwy między falami.
        this.timerS =
          this.phase === 'fighting' && this.def.overlapAlive
            ? this.timerS
            : this.def.breakS;
        if (this.def.emptyBreakCapS !== undefined)
          this.timerS = Math.min(this.timerS, this.def.emptyBreakCapS);
        this.phase = 'break';
      }
    }
  }

  /** Losowy punkt spawnu, z preferencją punktów dalej niż minSpawnDistance od gracza. */
  private pickSpawnPoint(): Vec3 | null {
    const { spawnPoints, minSpawnDistance } = this.def;
    const selected = this.deps.selectSpawn?.(
      spawnPoints,
      minSpawnDistance,
      this.rng,
    );
    if (selected) return selected;
    const point = pickWaveSpawnByDistance(
      spawnPoints,
      this.deps.playerPosition(),
      minSpawnDistance,
      this.rng,
    );
    return point ? { x: point.x, y: point.y ?? 0, z: point.z } : null;
  }
}
