import type { Vec3 } from '../core/math';
import type { Tuning } from '../core/tuning';
import type { RoomDefinition } from './roomSchema';

/**
 * Siatka bezpieczeństwa: pamięta kolejne miejsca, w których gracz stał, i oddaje ostatnie z nich, gdy
 * spadnie pod całą mapę. Na mapach z siatką tras liczą się tylko bloki `walkable`, więc szczyt ściany ani
 * dach poza grą nie są miejscem powrotu. Kolejny upadek zaraz po powrocie cofa o kilka miejsc dalej.
 */
export class Footing {
  private readonly floors: RoomDefinition['blocks'] | null;
  private readonly voidY: number;
  private readonly start: Vec3;
  private readonly places: Vec3[] = [];
  private checkS = 0;
  private sinceReturnS = Infinity;

  constructor(
    room: Pick<RoomDefinition, 'blocks' | 'playerSpawn' | 'arena'>,
    private readonly tuning: Tuning,
  ) {
    const floors = room.arena
      ? room.blocks.filter(
          (b) => b.walkable && !b.rotation?.x && !b.rotation?.z,
        )
      : [];
    this.floors = floors.length ? floors : null;
    const lowest = this.floors
      ? this.floors.map((b) => b.position.y + b.size.y / 2)
      : room.blocks.map((b) => b.position.y - b.size.y / 2);
    this.voidY =
      Math.min(room.playerSpawn.y, ...lowest) - tuning.player.footing.voidM;
    this.start = { ...room.playerSpawn };
  }

  /** `feet` to stopy gracza. Zwraca miejsce powrotu, gdy gracz jest już pod mapą. */
  step(dt: number, feet: Vec3, grounded: boolean): Vec3 | null {
    const t = this.tuning.player.footing;
    this.sinceReturnS += dt;
    if (feet.y < this.voidY) {
      if (this.sinceReturnS < t.againS)
        this.places.length = Math.max(0, this.places.length - t.stepBack);
      this.sinceReturnS = 0;
      return { ...(this.places.at(-1) ?? this.start) };
    }
    this.checkS -= dt;
    if (!grounded || this.checkS > 0) return null;
    this.checkS = t.checkS;
    const last = this.places.at(-1);
    if (
      last &&
      Math.hypot(feet.x - last.x, feet.y - last.y, feet.z - last.z) < t.apartM
    )
      return null;
    if (!this.onFloor(feet)) return null;
    this.places.push({ ...feet });
    if (this.places.length > t.remembered) this.places.shift();
    return null;
  }

  private onFloor(feet: Vec3): boolean {
    if (!this.floors) return true;
    const { toleranceM } = this.tuning.player.footing;
    return this.floors.some(({ position, size, rotation }) => {
      if (Math.abs(feet.y - position.y - size.y / 2) > toleranceM) return false;
      const turn = rotation?.y ?? 0;
      const dx = feet.x - position.x,
        dz = feet.z - position.z;
      return (
        Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) <= size.x / 2 &&
        Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) <= size.z / 2
      );
    });
  }
}
