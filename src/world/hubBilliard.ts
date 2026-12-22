import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Wymiary modelu `kz_billiard` (m, bez skali): sukno, bile, łuzy. Stół stoi dłuższym bokiem wzdłuż X. */
export const BILLIARD_TABLE = {
  scale: 0.9,
  topY: 0.8465,
  halfX: 1.155,
  halfZ: 0.565,
  ballR: 0.031,
  pocketX: [-1.25, 0, 1.25],
  pocketZ: 0.66,
  /** Pół szerokości przerwy w bandzie: przy łuzie środkowej i w narożniku. */
  gapMid: 0.085,
  gapCorner: 0.11,
  captureR: 0.115,
} as const;

/** Barwy bil: pierwsza to biała. */
export const BILLIARD_COLORS = [
  '#efe6d2',
  '#d9992c',
  '#3a4f8f',
  '#7a4a9c',
  '#4f8a4a',
  '#1d2026',
  '#c9b27c',
  '#5f7fae',
  '#8a5526',
  '#b9a6e0',
] as const;

export interface BilliardBall {
  x: number;
  z: number;
  previousX: number;
  previousZ: number;
  vx: number;
  vz: number;
  /** Numer kolejny wpadnięcia do łuzy; `null` = na stole. */
  potted: number | null;
}

export type BilliardOutcome = 'pot' | 'foul' | 'clear' | 'miss';

const T = BILLIARD_TABLE;
const HEAD_X = -0.7;
const RACK_X = 0.5;

/**
 * Bilard w barze: płaska symulacja bil w układzie stołu (metry modelu). Uderza się w kierunku patrzenia,
 * dopiero gdy wszystko stoi. Zegar symulacji i `Rng` stacji; widok i dźwięk odczytują stan.
 */
export class HubBilliard {
  readonly balls: BilliardBall[];
  private pots = 0;
  private potsThisShot = 0;
  private foulThisShot = false;
  private rerackS: number | null = null;
  private rolling = false;

  constructor(
    /** Środek stołu na podłodze. */
    readonly center: Vec3,
    private readonly t: Tuning['hub'],
    private readonly rng: Rng,
    private readonly bus: EventBus,
  ) {
    this.balls = BILLIARD_COLORS.map(() => ({
      x: 0,
      z: 0,
      previousX: 0,
      previousZ: 0,
      vx: 0,
      vz: 0,
      potted: null,
    }));
    this.rack();
  }

  /** Można uderzać: bile stoją, a stół nie czeka na ponowne ustawienie. */
  get ready(): boolean {
    return !this.rolling && this.rerackS === null;
  }

  get left(): number {
    return this.balls.slice(1).filter((b) => b.potted === null).length;
  }

  rack(): void {
    this.pots = 0;
    this.rerackS = null;
    this.rolling = false;
    const gap = T.ballR * 2.04;
    let index = 1;
    // Romb z dziewięciu bil, jak do gry w dziewiątkę.
    [1, 2, 3, 2, 1].forEach((count, row) => {
      for (let i = 0; i < count; i++)
        this.place(
          index++,
          RACK_X + row * gap * 0.87,
          (i - (count - 1) / 2) * gap,
        );
    });
    this.place(0, HEAD_X, 0);
  }

  private place(index: number, x: number, z: number): void {
    const ball = this.balls[index]!;
    ball.x = ball.previousX = x;
    ball.z = ball.previousZ = z;
    ball.vx = ball.vz = 0;
    ball.potted = null;
  }

  /** Uderzenie białej w kierunku patrzenia (`yaw` kamery: 0 = −Z). */
  strike(yaw: number): boolean {
    if (!this.ready) return false;
    const speed = this.rng.float(
      this.t.billiardCueSpeedMS.min,
      this.t.billiardCueSpeedMS.max,
    );
    const cue = this.balls[0]!;
    cue.vx = -Math.sin(yaw) * speed;
    cue.vz = -Math.cos(yaw) * speed;
    this.rolling = true;
    this.potsThisShot = 0;
    this.foulThisShot = false;
    this.emit('cue', cue.x, cue.z);
    return true;
  }

  /** Dokąd doleci biała bez zderzeń dalej: do pierwszej bili albo bandy (układ stołu). */
  aim(yaw: number): { x: number; z: number; hit: boolean } {
    const cue = this.balls[0]!;
    const dx = -Math.sin(yaw);
    const dz = -Math.cos(yaw);
    let best = Infinity;
    const limitX = T.halfX - T.ballR;
    const limitZ = T.halfZ - T.ballR;
    if (dx !== 0) best = Math.min(best, (Math.sign(dx) * limitX - cue.x) / dx);
    if (dz !== 0) best = Math.min(best, (Math.sign(dz) * limitZ - cue.z) / dz);
    let hit = false;
    for (const ball of this.balls.slice(1)) {
      if (ball.potted !== null) continue;
      const along = (ball.x - cue.x) * dx + (ball.z - cue.z) * dz;
      if (along <= 0) continue;
      const side = Math.abs((ball.x - cue.x) * dz - (ball.z - cue.z) * dx);
      const reach = (2 * T.ballR) ** 2 - side * side;
      if (reach <= 0) continue;
      const distance = along - Math.sqrt(reach);
      if (distance >= best) continue;
      best = Math.max(0, distance);
      hit = true;
    }
    return { x: cue.x + dx * best, z: cue.z + dz * best, hit };
  }

  /** Zwraca wynik uderzenia w kroku, w którym ostatnia bila staje. */
  step(dt: number): BilliardOutcome | null {
    if (!(dt > 0) || !Number.isFinite(dt)) return null;
    for (const ball of this.balls) {
      ball.previousX = ball.x;
      ball.previousZ = ball.z;
    }
    if (this.rerackS !== null) {
      this.rerackS -= dt;
      if (this.rerackS <= 0) this.rack();
      return null;
    }
    if (!this.rolling) return null;
    const steps = this.t.billiardSubsteps;
    for (let i = 0; i < steps; i++) this.substep(dt / steps);
    if (this.balls.some((b) => b.vx !== 0 || b.vz !== 0)) return null;
    this.rolling = false;
    if (this.foulThisShot) this.respotCue();
    if (this.left === 0) {
      this.rerackS = this.t.billiardRerackS;
      return 'clear';
    }
    if (this.foulThisShot) return 'foul';
    return this.potsThisShot > 0 ? 'pot' : 'miss';
  }

  /** Biała wraca na pole startowe, a gdy jest zajęte, tuż obok. */
  private respotCue(): void {
    for (let i = 0; i < 12; i++) {
      const z = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * T.ballR * 2.2;
      const free = this.balls
        .slice(1)
        .every(
          (b) =>
            b.potted !== null ||
            Math.hypot(b.x - HEAD_X, b.z - z) > T.ballR * 2.1,
        );
      if (!free) continue;
      this.place(0, HEAD_X, z);
      return;
    }
    this.place(0, HEAD_X, 0);
  }

  private substep(dt: number): void {
    const drop = this.t.billiardFrictionMS2 * dt;
    for (const ball of this.balls) {
      if (ball.potted !== null) continue;
      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed <= drop) {
        ball.vx = ball.vz = 0;
        continue;
      }
      const keep = (speed - drop) / speed;
      ball.vx *= keep;
      ball.vz *= keep;
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
    }
    this.collide();
    for (const [index, ball] of this.balls.entries())
      if (ball.potted === null) this.contain(ball, index);
  }

  private collide(): void {
    const reach = T.ballR * 2;
    for (let i = 0; i < this.balls.length; i++)
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i]!;
        const b = this.balls[j]!;
        if (a.potted !== null || b.potted !== null) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= reach) continue;
        const nx = distance > 1e-6 ? dx / distance : 1;
        const nz = distance > 1e-6 ? dz / distance : 0;
        const push = (reach - distance) / 2;
        a.x -= nx * push;
        a.z -= nz * push;
        b.x += nx * push;
        b.z += nz * push;
        const closing = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        if (closing <= 0) continue;
        // Równe masy: składowa wzdłuż osi zderzenia przechodzi z bili na bilę.
        const impulse = (closing * (1 + this.t.billiardBounce)) / 2;
        a.vx -= nx * impulse;
        a.vz -= nz * impulse;
        b.vx += nx * impulse;
        b.vz += nz * impulse;
        if (closing > this.t.billiardClickMinMS) this.emit('click', b.x, b.z);
      }
  }

  /** Łuza, przerwa w bandzie albo odbicie. */
  private contain(ball: BilliardBall, index: number): void {
    for (const px of T.pocketX)
      for (const side of [-1, 1]) {
        if (Math.hypot(ball.x - px, ball.z - side * T.pocketZ) > T.captureR)
          continue;
        ball.vx = ball.vz = 0;
        ball.potted = ++this.pots;
        if (index === 0) this.foulThisShot = true;
        else this.potsThisShot++;
        this.emit('pocket', px, side * T.pocketZ);
        return;
      }
    const limitX = T.halfX - T.ballR;
    const limitZ = T.halfZ - T.ballR;
    const nearCornerX = Math.abs(ball.x) > T.halfX - T.gapCorner;
    const nearCornerZ = Math.abs(ball.z) > T.halfZ - T.gapCorner;
    const bounce = this.t.billiardCushionBounce;
    let speed = 0;
    if (
      Math.abs(ball.z) > limitZ &&
      ball.z * ball.vz > 0 &&
      !nearCornerX &&
      Math.abs(ball.x) > T.gapMid
    ) {
      speed = Math.abs(ball.vz);
      ball.z = Math.sign(ball.z) * limitZ;
      ball.vz *= -bounce;
    }
    if (Math.abs(ball.x) > limitX && ball.x * ball.vx > 0 && !nearCornerZ) {
      speed = Math.max(speed, Math.abs(ball.vx));
      ball.x = Math.sign(ball.x) * limitX;
      ball.vx *= -bounce;
    }
    // Nic nie wyleci ze stołu: za łuzą stoi drewniana rama.
    const frameX = T.halfX + 0.1;
    const frameZ = T.halfZ + 0.1;
    if (Math.abs(ball.x) > frameX) {
      ball.x = Math.sign(ball.x) * frameX;
      ball.vx *= -bounce;
    }
    if (Math.abs(ball.z) > frameZ) {
      ball.z = Math.sign(ball.z) * frameZ;
      ball.vz *= -bounce;
    }
    if (speed > this.t.billiardClickMinMS) this.emit('cushion', ball.x, ball.z);
  }

  /** Punkt stołu w świecie, na wysokości środka bili. */
  world(x: number, z: number): Vec3 {
    return {
      x: this.center.x + x * T.scale,
      y: this.center.y + (T.topY + T.ballR) * T.scale,
      z: this.center.z + z * T.scale,
    };
  }

  private emit(
    kind: 'cue' | 'click' | 'cushion' | 'pocket',
    x: number,
    z: number,
  ): void {
    this.bus.emit('hub_toy', { kind, point: this.world(x, z) });
  }
}
