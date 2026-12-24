import type { Vec3 } from '../../core/math';
import type { PhaseStepPowerDefinition } from './powerSchema';
import type { PowerWorld } from './powerWorld';
import { SpellPower } from './spellBase';

interface Echo {
  position: Vec3;
  yaw: number;
  height: number;
  remainingS: number;
  strength: number;
}

/**
 * Skok fazowy: przesuwa kapsułę małymi krokami wzdłuż poziomego kierunku wzroku. Każdy krok musi
 * się zmieścić i mieć pod sobą podłogę, więc gracz nie przejdzie przez ścianę ani poza mapę.
 */
export class PhaseStepPower extends SpellPower<PhaseStepPowerDefinition> {
  private readonly echoes: Echo[] = [];
  private secondS = 0;
  private free = false;
  private target: Vec3 | null = null;

  /** Odbicia czekające na wybuch (obraz). */
  get reflections(): readonly Echo[] {
    return this.echoes;
  }

  /** Otwarte okno drugiego skoku. */
  override get active(): boolean {
    return this.secondS > 0;
  }

  override use(): number | null {
    if (
      !(this.secondS > 0) ||
      this.deps.statuses?.has(this.deps.owner, 'jammed')
    )
      return super.use();
    if (this.ownerDead || !this.canActivate()) return null;
    this.secondS = 0;
    this.free = true;
    this.startCooldown();
    this.emitActive(0);
    this.deps.bus.emit('power_used', {
      power: this.def.id,
      user: this.deps.owner,
    });
    const hits = this.activate();
    this.free = false;
    return hits;
  }

  protected override get cooldownOnActivation(): boolean {
    return this.def.secondStepS === undefined;
  }

  protected override canActivate(): boolean {
    if (this.ownerDead) return false;
    const { world } = this.deps;
    this.target = world ? this.destination(world) : null;
    return this.target ? true : this.deny('no_space');
  }

  private destination(world: PowerWorld): Vec3 | null {
    const t = this.deps.tuning;
    const { dir } = this.deps.aim();
    const body = world.body();
    const flat = Math.hypot(dir.x, dir.z);
    const forward =
      flat > 1e-3
        ? { x: dir.x / flat, z: dir.z / flat }
        : { x: -Math.sin(body.yaw), z: -Math.cos(body.yaw) };
    const { capsuleHeight } = t.player;
    // Kucający gracz ląduje na stojąco, więc liczymy od stóp.
    const start = {
      ...body.position,
      y: body.position.y - body.height / 2 + capsuleHeight / 2,
    };
    const { phaseSweepM, phaseHopM, phaseHopStepM, phaseMaxDropM, phaseMinM } =
      t.powers;
    let last = start;
    let best: Vec3 | null = null;
    for (
      let reach = phaseSweepM;
      reach <= this.def.distanceM + 1e-6;
      reach += phaseSweepM
    ) {
      let next: Vec3 | null = null;
      // Najpierw wysokość startu, potem coraz wyżej: schody, próg, niska osłona.
      for (let hop = 0; hop <= phaseHopM + 1e-6; hop += phaseHopStepM) {
        const candidate = {
          x: start.x + forward.x * reach,
          y: start.y + hop,
          z: start.z + forward.z * reach,
        };
        if (!world.fits(candidate) || !world.clear(last, candidate)) continue;
        next = candidate;
        break;
      }
      if (!next) break;
      last = next;
      if (reach + 1e-6 < phaseMinM) continue;
      const floor = world.ground(next, capsuleHeight / 2 + phaseMaxDropM);
      if (floor === null) continue;
      // Na podłodze ląduje się od razu; wyższe spadki zostawiamy grawitacji.
      const standing = floor + capsuleHeight / 2 + t.powers.teleportSkinM;
      const drop = next.y - standing;
      const settled = { ...next, y: standing };
      best =
        drop > 0 && drop <= phaseHopM + 0.4 && world.fits(settled)
          ? settled
          : next;
    }
    return best;
  }

  protected override activate(strength = 1): number {
    const { world } = this.deps;
    const target = this.target;
    this.target = null;
    if (!world || !target) return 0;
    const body = world.body();
    const from = body.position;
    this.emitEffect('depart', from, {
      dir: { x: target.x - from.x, y: target.y - from.y, z: target.z - from.z },
    });
    if (this.def.echo)
      this.echoes.push({
        position: { ...from },
        yaw: body.yaw,
        height: body.height,
        remainingS: this.def.echo.delayS,
        strength,
      });
    world.teleport(target);
    this.emitEffect('arrive', target, { radiusM: this.def.arrival.radiusM });
    if (this.def.secondStepS !== undefined && !this.free) {
      this.secondS = this.def.secondStepS;
      this.emitActive(this.secondS);
    }
    return this.burst(target, this.def.arrival, strength);
  }

  /** Rdzeń Echo powtarza samą falę: drugi, niezamówiony skok myliłby gracza. */
  override repeat(strength: number): void {
    this.burst(this.deps.aim().origin, this.def.arrival, strength);
  }

  protected override stepEffect(dt: number): void {
    if (!(this.secondS > 0)) return;
    this.secondS = Math.max(0, this.secondS - dt);
    if (this.secondS > 1e-9) return;
    this.secondS = 0;
    this.startCooldown();
    this.emitActive(0);
  }

  protected override stepWorld(dt: number): void {
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const echo = this.echoes[i]!;
      echo.remainingS -= dt;
      if (echo.remainingS > 1e-9) continue;
      this.echoes.splice(i, 1);
      if (this.def.echo)
        this.burst(echo.position, this.def.echo, echo.strength);
    }
  }

  protected override resetEffect(): void {
    if (this.secondS > 0) this.emitActive(0);
    this.echoes.length = 0;
    this.secondS = 0;
    this.free = false;
    this.target = null;
  }
}
