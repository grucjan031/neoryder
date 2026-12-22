import type { EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import type { Tuning } from '../core/tuning';

/** Nurt w kanale: spod pomostu przy bramie (x zachód) do tunelu (x wschód). */
export const BOAT_STREAM = { fromX: -26, toX: 33 } as const;

export interface PaperBoat {
  id: number;
  position: Vec3;
  previous: Vec3;
  yaw: number;
  previousYaw: number;
  /** 0..1: łódka i jej świeczka gasną w tunelu. */
  light: number;
  ageS: number;
  lane: number;
  phase: number;
  /** Łódka gracza zjeżdża z nabrzeża na wodę. */
  from: Vec3 | null;
}

/**
 * Papierowe łódki ze świeczkami: puszcza je gracz z nabrzeża, a co jakiś czas przypływa cudza spod pomostu.
 * Zegar symulacji i `Rng` stacji; stan serializowalny.
 */
export class HubBoats {
  readonly boats: PaperBoat[] = [];
  private nextId = 0;
  private cooldownS = 0;
  private strayS: number;

  constructor(
    private readonly waterY: number,
    private readonly t: Tuning['hub'],
    private readonly rng: Rng,
    private readonly bus: EventBus,
  ) {
    this.strayS = rng.float(t.boatStrayS.min, t.boatStrayS.max);
    for (let i = 0; i < t.boatInitialCount; i++)
      this.add(null, rng.float(BOAT_STREAM.fromX + 8, BOAT_STREAM.toX - 14));
  }

  /** `quay` = krawędź, z której łódka ześlizguje się na wodę. */
  launch(quay: Vec3): boolean {
    if (this.cooldownS > 0) return false;
    this.cooldownS = this.t.boatCooldownS;
    if (this.boats.length >= this.t.boatMax) this.boats.shift();
    this.add({ ...quay }, quay.x);
    this.bus.emit('hub_toy', { kind: 'boat', point: { ...quay } });
    return true;
  }

  private add(from: Vec3 | null, x: number): void {
    const lane = this.rng.float(-this.t.boatLaneM, this.t.boatLaneM);
    const position = from ? { ...from } : { x, y: this.waterY, z: lane };
    this.boats.push({
      id: this.nextId++,
      position,
      previous: { ...position },
      yaw: 0,
      previousYaw: 0,
      light: 1,
      ageS: 0,
      lane,
      phase: this.rng.float(0, Math.PI * 2),
      from,
    });
  }

  step(dt: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.cooldownS = Math.max(0, this.cooldownS - dt);
    this.strayS -= dt;
    if (this.strayS <= 0) {
      this.strayS = this.rng.float(
        this.t.boatStrayS.min,
        this.t.boatStrayS.max,
      );
      if (this.boats.length < this.t.boatMax) this.add(null, BOAT_STREAM.fromX);
    }
    for (const boat of this.boats) this.move(boat, dt);
    for (let i = this.boats.length - 1; i >= 0; i--)
      if (this.boats[i]!.position.x >= BOAT_STREAM.toX) this.boats.splice(i, 1);
  }

  private move(boat: PaperBoat, dt: number): void {
    const { position, from } = boat;
    const t = this.t;
    boat.previous = { ...position };
    boat.previousYaw = boat.yaw;
    boat.ageS += dt;
    const drop = from ? Math.min(1, boat.ageS / t.boatDropS) : 1;
    const wave =
      Math.sin(boat.ageS * t.boatBobHz * Math.PI * 2 + boat.phase) * t.boatBobM;
    if (from && drop < 1) {
      // Łuk z nabrzeża na wodę.
      position.z = from.z + (t.boatShoreZ - from.z) * drop;
      position.y =
        from.y +
        (this.waterY - from.y) * drop * drop +
        Math.sin(drop * Math.PI) * t.boatHopM;
      return;
    }
    // Prąd rozpędza świeżą łódkę powoli i znosi ją na jej tor.
    const settle = from
      ? Math.min(1, (boat.ageS - t.boatDropS) / t.boatSettleS)
      : 1;
    position.x += t.boatSpeedMS * (0.25 + 0.75 * settle) * dt;
    const lane =
      boat.lane + Math.sin(position.x * 0.35 + boat.phase) * t.boatWanderM;
    position.z += (lane - position.z) * (1 - Math.exp(-t.boatPull * dt));
    position.y = this.waterY + wave;
    boat.yaw = Math.sin(boat.ageS * 0.45 + boat.phase) * t.boatYawRad;
    boat.light = Math.max(
      0,
      Math.min(1, (BOAT_STREAM.toX - position.x) / t.boatFadeM),
    );
  }
}
