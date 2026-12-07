import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { Enemy } from './types';

export type HuntTuning = Tuning['enemies']['hunt'];

export interface HuntTarget {
  id: EntityId;
  position: Vec3;
  velocity?: Vec3;
  height?: number;
}

export interface HuntDeps {
  /** Rzeczywisty gracz (nie sojusznik). */
  target(): HuntTarget | null;
  enemies(): readonly Enemy[];
  /** Czysta linia wzroku przez geometrię świata. */
  clear(from: Vec3, to: Vec3): boolean;
}

/**
 * Wspólna wiedza oddziału o graczu (docs/systems/enemies.md, „Polowanie”).
 * Dopóki ktokolwiek widzi gracza (albo go słyszy), wszyscy znają jego pozycję — oddział ma łączność.
 * Po utracie kontaktu wrogowie idą w przewidziane miejsce ucieczki, potem przeszukują okolicę
 * po rozchodzących się punktach (każdy w inną stronę), a po `giveUpS` znów „namierzają” gracza.
 * Czysta symulacja: bez losowości i bez DOM; kąty przeszukania zależą od ID wroga.
 */
export class HuntTracker {
  private sinceContactS = 0;
  private checkS = 0;
  private cursor = 0;
  private lastKnown: Vec3 | null = null;
  private lastVelocity: Vec3 = { x: 0, y: 0, z: 0 };
  private anchor: Vec3 | null = null;
  private readonly searches = new Map<
    EntityId,
    { point: number; goal: Vec3; leftS: number }
  >();
  private readonly off: (() => void)[] = [];

  constructor(
    private readonly t: HuntTuning,
    private readonly deps: HuntDeps,
    bus?: EventBus,
  ) {
    if (!bus) return;
    this.off.push(
      bus.on('weapon_fired', ({ owner }) => {
        const target = deps.target();
        if (!target || owner !== target.id) return;
        if (this.nearestEnemyM(target.position) <= t.hearShotM) this.contact();
      }),
      bus.on('damage_dealt', ({ source, target: victim }) => {
        const target = deps.target();
        if (!target) return;
        // Trafiony wróg wie, skąd padł strzał; ranny gracz zdradza pozycję atakującemu.
        if (source === target.id || victim === target.id) this.contact();
      }),
    );
  }

  /** true, gdy oddział stracił gracza i działa na przypuszczeniach. */
  get lost(): boolean {
    return this.t.enabled && this.sinceContactS >= this.t.loseS;
  }

  get state(): 'contact' | 'chase' | 'search' {
    if (!this.lost) return 'contact';
    return this.sinceContactS < this.t.loseS + this.t.chaseS
      ? 'chase'
      : 'search';
  }

  /** Punkt, wokół którego oddział szuka gracza (null przy kontakcie). */
  get searchAnchor(): Vec3 | null {
    return this.lost ? (this.anchor ?? this.lastKnown) : null;
  }

  /** Przypuszczalny punkt gracza dla wroga albo null, gdy oddział zna prawdziwą pozycję. */
  believed(enemy: { id: EntityId; position: Vec3 }): Vec3 | null {
    if (!this.lost || !this.lastKnown) return null;
    const anchor = this.anchor ?? this.lastKnown;
    if (this.state === 'chase') return anchor;
    const search = this.searches.get(enemy.id);
    if (search) return search.goal;
    const goal = this.searchGoal(enemy.id, 0, anchor);
    this.searches.set(enemy.id, {
      point: 0,
      goal,
      leftS: this.t.searchPointS,
    });
    return goal;
  }

  contact(): void {
    const target = this.deps.target();
    if (!target) return;
    this.sinceContactS = 0;
    this.lastKnown = { ...target.position };
    this.lastVelocity = target.velocity
      ? { ...target.velocity }
      : { x: 0, y: 0, z: 0 };
    this.anchor = null;
    this.searches.clear();
  }

  step(dt: number): void {
    if (!this.t.enabled) return;
    const target = this.deps.target();
    if (!target) return;
    if (!this.lastKnown) this.contact();
    this.sinceContactS += dt;
    this.checkS -= dt;
    if (this.checkS <= 0) {
      this.checkS = this.t.checkIntervalS;
      if (this.sees(target)) this.contact();
    }
    if (this.sinceContactS >= this.t.loseS && !this.anchor && this.lastKnown)
      this.anchor = this.predict(this.lastKnown, this.lastVelocity);
    if (this.sinceContactS >= this.t.giveUpS) this.contact();
    const anchor = this.anchor ?? this.lastKnown;
    if (!anchor) return;
    // Pierwszy na miejscu ucieczki nikogo nie zastał: oddział od razu przechodzi do przeszukania.
    if (
      this.state === 'chase' &&
      this.deps
        .enemies()
        .some(
          (enemy) =>
            !enemy.removed &&
            Math.hypot(
              anchor.x - enemy.current.position.x,
              anchor.z - enemy.current.position.z,
            ) <= this.t.arriveM,
        )
    )
      this.sinceContactS = this.t.loseS + this.t.chaseS;
    if (this.state !== 'search') return;
    for (const enemy of this.deps.enemies()) {
      const search = this.searches.get(enemy.id);
      if (!search) continue;
      search.leftS -= dt;
      const p = enemy.current.position;
      const arrived =
        Math.hypot(search.goal.x - p.x, search.goal.z - p.z) <= this.t.arriveM;
      if (!arrived && search.leftS > 0) continue;
      search.point++;
      search.goal = this.searchGoal(enemy.id, search.point, anchor);
      search.leftS = this.t.searchPointS;
    }
  }

  dispose(): void {
    for (const off of this.off) off();
    this.off.length = 0;
  }

  private sees(target: HuntTarget): boolean {
    const enemies = this.deps.enemies();
    const count = enemies.length;
    if (count === 0) return false;
    const eye = {
      ...target.position,
      y: target.position.y + (target.height ?? 1.7) * 0.4,
    };
    if (this.nearestEnemyM(target.position) <= this.t.hearM) return true;
    for (let i = 0; i < Math.min(count, this.t.raysPerCheck); i++) {
      const enemy = enemies[(this.cursor + i) % count]!;
      if (enemy.removed || enemy.current.state === 'dead') continue;
      const p = enemy.current.position;
      const distance = Math.hypot(eye.x - p.x, eye.z - p.z);
      if (distance > this.t.visionM) continue;
      const from = {
        x: p.x,
        y: p.y + (enemy.definition.body?.headY ?? 0.5),
        z: p.z,
      };
      if (this.deps.clear(from, eye)) {
        this.cursor = (this.cursor + i) % count;
        return true;
      }
    }
    this.cursor = (this.cursor + this.t.raysPerCheck) % count;
    return false;
  }

  private nearestEnemyM(position: Vec3): number {
    let best = Infinity;
    for (const enemy of this.deps.enemies()) {
      if (enemy.removed || enemy.current.state === 'dead') continue;
      const p = enemy.current.position;
      best = Math.min(best, Math.hypot(position.x - p.x, position.z - p.z));
    }
    return best;
  }

  /** Miejsce, dokąd gracz najpewniej uciekł: ostatnia pozycja plus ruch, jeśli droga jest wolna. */
  private predict(position: Vec3, velocity: Vec3): Vec3 {
    const dx = velocity.x * this.t.predictS,
      dz = velocity.z * this.t.predictS;
    const length = Math.hypot(dx, dz);
    if (length <= 1e-3) return { ...position };
    const scale = Math.min(1, this.t.predictMaxM / length);
    const goal = {
      x: position.x + dx * scale,
      y: position.y,
      z: position.z + dz * scale,
    };
    const lift = { x: 0, y: 0.6, z: 0 };
    return this.deps.clear(
      { x: position.x, y: position.y + lift.y, z: position.z },
      { x: goal.x, y: goal.y + lift.y, z: goal.z },
    )
      ? goal
      : { ...position };
  }

  /** Kolejne punkty przeszukania: każdy wróg zaczyna w innym kierunku, promień rośnie. */
  private searchGoal(id: EntityId, point: number, anchor: Vec3): Vec3 {
    if (point === 0) return { ...anchor };
    const golden = 2.399963;
    const angle = id * golden + point * (Math.PI / 2 + 0.35);
    const radius = Math.min(
      this.t.searchMaxRadiusM,
      this.t.searchRadiusM * (1 + (point - 1) * this.t.searchGrowth),
    );
    const goal = {
      x: anchor.x + Math.cos(angle) * radius,
      y: anchor.y,
      z: anchor.z + Math.sin(angle) * radius,
    };
    const lift = 0.6;
    return this.deps.clear(
      { x: anchor.x, y: anchor.y + lift, z: anchor.z },
      { x: goal.x, y: goal.y + lift, z: goal.z },
    )
      ? goal
      : { ...anchor };
  }
}
