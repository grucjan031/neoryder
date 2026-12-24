import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { distance } from '../../core/math';
import type { PowerInput } from './power';
import type { TimeRewindPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

export interface TrailSample {
  /** Środek kapsuły stojącego gracza. */
  position: Vec3;
  yaw: number;
  hp: number;
  /** Czas próbki na zegarze mocy (s). */
  atS: number;
}

interface Travel {
  /** Od miejsca rzucenia do punktu powrotu. */
  route: TrailSample[];
  elapsedS: number;
  hp: number;
  strength: number;
  cut: Set<EntityId>;
}

/**
 * Prąd czasowy: pamięta własny ślad gracza i cofa go po nim. Cofa tylko gracza: pokój, wrogowie
 * i misja zostają. Trasa kończy się przed pierwszym odcinkiem, który dziś blokuje geometria
 * (zamknięte drzwi, przesunięta winda), więc powrót nie wyrzuca za zamkniętą bramę.
 */
export class TimeRewindPower extends SpellPower<TimeRewindPowerDefinition> {
  private readonly samples: TrailSample[] = [];
  private clockS = 0;
  private travel: Travel | null = null;
  private echo: { position: Vec3; yaw: number; remainingS: number } | null =
    null;
  private offGuard: (() => void) | null = null;

  /** Ślad od najstarszej próbki (obraz). */
  get trail(): readonly TrailSample[] {
    return this.samples;
  }

  /** Punkt powrotu widoczny jako duch. */
  get ghost(): TrailSample | null {
    return this.travel ? null : (this.samples[0] ?? null);
  }

  get departed(): Readonly<{
    position: Vec3;
    yaw: number;
    remainingS: number;
  }> | null {
    return this.echo;
  }

  /** Trwa przelot po śladzie. */
  override get active(): boolean {
    return this.travel !== null;
  }

  override step(dt: number, input: PowerInput, worldDt = dt): void {
    super.step(
      dt,
      { ...input, pressed: input.pressed && !this.active },
      worldDt,
    );
  }

  protected override canActivate(): boolean {
    if (this.ownerDead || !this.deps.world || this.active) return false;
    return this.route().length > 1 ? true : this.deny('no_space');
  }

  private standing(): Vec3 {
    const body = this.deps.world!.body();
    const { capsuleHeight } = this.deps.tuning.player;
    return {
      ...body.position,
      y: body.position.y - body.height / 2 + capsuleHeight / 2,
    };
  }

  /** Najdalsza dostępna dziś część śladu, zaczynając od gracza. */
  private route(): TrailSample[] {
    const world = this.deps.world!;
    const { yaw } = world.body();
    const here = this.standing();
    const route: TrailSample[] = [
      { position: here, yaw, hp: 0, atS: this.clockS },
    ];
    let end = 0;
    for (let i = this.samples.length - 1; i >= 0; i--) {
      const sample = this.samples[i]!;
      if (!world.clear(route[route.length - 1]!.position, sample.position))
        break;
      route.push(sample);
      if (world.fits(sample.position)) end = route.length - 1;
    }
    return route.slice(0, end + 1);
  }

  protected override activate(strength = 1): number {
    const route = this.route();
    const from = route[0]!;
    const to = route[route.length - 1]!;
    const health = this.deps.damage.health(this.deps.owner);
    // Najwyższe zdrowie na trasie: liczy się strata w oknie, a nie tylko na jego początku.
    const peak = route
      .slice(1)
      .reduce((hp, sample) => Math.max(hp, sample.hp), 0);
    const lost = Math.max(0, peak - (health?.current ?? 0));
    this.travel = {
      route,
      elapsedS: 0,
      hp:
        Math.min(this.def.maxRestore, lost * this.def.restoreFraction) *
        strength,
      strength,
      cut: new Set(),
    };
    this.offGuard ??= this.deps.damage.addGuard(this.deps.owner, () => 0);
    if (this.def.departure)
      this.echo = {
        position: { ...from.position },
        yaw: from.yaw,
        remainingS: this.deps.tuning.powers.rewindTravelS + 0.25,
      };
    this.emitEffect('depart', from.position, {
      dir: {
        x: to.position.x - from.position.x,
        y: to.position.y - from.position.y,
        z: to.position.z - from.position.z,
      },
    });
    this.emitActive(this.deps.tuning.powers.rewindTravelS);
    this.castFeedback();
    return 0;
  }

  /** Rdzeń Echo: sama fala, bez drugiego cofnięcia. */
  override repeat(strength: number): void {
    if (!this.ownerDead)
      this.burst(this.deps.aim().origin, this.def.arrival, strength);
  }

  protected override stepEffect(dt: number): void {
    this.clockS += dt;
    if (this.ownerDead) {
      this.resetEffect();
      return;
    }
    if (this.travel) this.stepTravel(this.travel, dt);
    else this.record();
  }

  private record(): void {
    const { world } = this.deps;
    if (!world) return;
    const { rewindSampleS, rewindBreakM } = this.deps.tuning.powers;
    const last = this.samples[this.samples.length - 1];
    const position = this.standing();
    // Daleki teleport (winda, punkt kontrolny, nowy etap) urywa ślad. Krótki, jak Skok fazowy,
    // zostaje: `route()` i tak sprawdza każdy odcinek.
    if (last && distance(last.position, position) > rewindBreakM)
      this.samples.length = 0;
    else if (last && this.clockS - last.atS + 1e-9 < rewindSampleS) return;
    const oldest = this.clockS - this.def.rewindS;
    // Próbka zdjęta z początku wraca na koniec, więc ślad nie tworzy śmieci co krok.
    let sample: TrailSample | undefined;
    while (this.samples.length > 0 && this.samples[0]!.atS < oldest - 1e-9)
      sample = this.samples.shift();
    sample ??= { position: { x: 0, y: 0, z: 0 }, yaw: 0, hp: 0, atS: 0 };
    Object.assign(sample.position, position);
    sample.yaw = world.body().yaw;
    sample.hp = this.deps.damage.health(this.deps.owner)?.current ?? 0;
    sample.atS = this.clockS;
    this.samples.push(sample);
  }

  private stepTravel(travel: Travel, dt: number): void {
    const { world, tuning } = this.deps;
    const before = travel.elapsedS;
    travel.elapsedS += dt;
    const duration = tuning.powers.rewindTravelS;
    const last = travel.route.length - 1;
    const at = (timeS: number): number => {
      const k = Math.min(1, timeS / duration);
      return k * k * (3 - 2 * k) * last;
    };
    const index = at(travel.elapsedS);
    if (this.def.trail) this.cutTrail(travel, at(before), index);
    const low = Math.min(last, Math.floor(index));
    const a = travel.route[low]!.position;
    const b = travel.route[Math.min(last, low + 1)]!.position;
    const k = index - low;
    world!.teleport({
      x: a.x + (b.x - a.x) * k,
      y: a.y + (b.y - a.y) * k,
      z: a.z + (b.z - a.z) * k,
    });
    if (travel.elapsedS + 1e-9 < duration) return;
    this.arrive(travel);
  }

  private cutTrail(travel: Travel, from: number, to: number): void {
    const { damage, widthM } = this.def.trail!;
    for (let i = Math.floor(from); i <= Math.ceil(to); i++) {
      const point =
        travel.route[Math.min(travel.route.length - 1, i)]!.position;
      for (const target of this.hostiles()) {
        if (
          travel.cut.has(target.id) ||
          distance(target.position, point) > widthM ||
          this.blocked(point, target.position)
        )
          continue;
        travel.cut.add(target.id);
        if (this.strike(target, damage * travel.strength, point) > 0)
          this.emitEffect('hit', target.position);
      }
    }
  }

  private arrive(travel: Travel): void {
    this.travel = null;
    this.offGuard?.();
    this.offGuard = null;
    this.samples.length = 0;
    const { damage, owner, bus } = this.deps;
    const health = damage.health(owner);
    if (health && travel.hp > 0) {
      health.heal(travel.hp);
      bus.emit('health_changed', {
        id: owner,
        current: health.current,
        max: health.max,
      });
    }
    const end = travel.route[travel.route.length - 1]!.position;
    this.emitActive(0);
    this.emitEffect('arrive', end, { radiusM: this.def.arrival.radiusM });
    this.burst(end, this.def.arrival, travel.strength);
  }

  protected override stepWorld(dt: number): void {
    if (!this.echo) return;
    this.echo.remainingS -= dt;
    if (this.echo.remainingS > 0) return;
    const { position } = this.echo;
    this.echo = null;
    if (this.def.departure) this.burst(position, this.def.departure);
  }

  protected override resetEffect(): void {
    if (this.travel) this.emitActive(0);
    this.travel = null;
    this.echo = null;
    this.samples.length = 0;
    this.offGuard?.();
    this.offGuard = null;
  }
}
