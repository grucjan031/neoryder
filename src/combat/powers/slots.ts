import type { InputSnapshot } from '../../core/input';
import { echo, feedbackLoop } from '../../progression/coreDefinitions';
import { PowerBase, type Power, type PowerDeps } from './power';
import { BarrierPower } from './barrier';
import { createPowerFromDefinition, powerDefinitions } from './registry';
import type { PowerDefinition } from './powerSchema';

/** Akcje wejścia kolejnych slotów mocy. */
export const POWER_ACTIONS = ['power', 'power2', 'power3'] as const;

export class PowerSlots {
  private readonly slots: readonly (Power | null)[];
  private readonly corePowers: PowerBase[];
  private core?: string;
  private casts = 0;
  private publishOnStep = false;
  private readonly pending: { power: PowerBase; delay: number }[] = [];

  readonly barrier?: BarrierPower;
  static fromDefinitions(
    definitions: readonly PowerDefinition[],
    deps: PowerDeps,
  ): PowerSlots {
    const slots = definitions.map((def) =>
      createPowerFromDefinition(def, deps),
    );
    const equipped = slots.find(
      (power): power is BarrierPower => power instanceof BarrierPower,
    );
    if (equipped) return new PowerSlots(slots, equipped);
    const def = powerDefinitions.get('barrier');
    if (def?.kind !== 'barrier') throw new Error('Brak definicji Bariery');
    return new PowerSlots(slots, new BarrierPower(def, deps));
  }

  constructor(slots: readonly (Power | null)[], barrier?: BarrierPower) {
    this.barrier = barrier;
    this.slots = slots.slice(0, POWER_ACTIONS.length);
    this.corePowers = this.slots.filter(
      (p): p is PowerBase => p instanceof PowerBase,
    );
  }

  get echoCharge(): number | null {
    if (this.core !== echo.id) return null;
    return this.pending.length && !this.casts ? echo.casts : this.casts;
  }

  get storedEchoCharge(): number {
    return this.casts;
  }

  restoreEchoCharge(charge: number): void {
    if (this.core !== echo.id) return;
    this.casts =
      Number.isInteger(charge) && charge >= 0 && charge < echo.casts
        ? charge
        : 0;
    this.emitCharge();
  }

  setCore(id: string | undefined): void {
    if (this.core === id) return;
    this.core = id;
    this.publishOnStep = id === echo.id;
    this.clearCharge();
    const ctx = this.corePowers[0]?.coreContext;
    if (!ctx) return;
    ctx.energy.onPowerKill =
      id === feedbackLoop.id
        ? (powerId) => {
            const source = this.corePowers.find(
              (power) => power.def.id === powerId,
            );
            if (!source) return;
            ctx.energy.add(source.def.cost * feedbackLoop.refund);
            source.reduceCooldown(feedbackLoop.cooldownReduction);
          }
        : undefined;
    for (const power of this.corePowers)
      power.onCast =
        id === echo.id
          ? () => {
              this.casts++;
              if (this.casts === echo.casts) {
                this.casts = 0;
                this.pending.push({ power, delay: echo.delay });
              }
              this.emitCharge();
            }
          : undefined;
  }

  private emitCharge(): void {
    const ctx = this.corePowers[0]?.coreContext;
    ctx?.bus.emit('power_echo_charge', {
      user: ctx.owner,
      charge: this.echoCharge,
      total: echo.casts,
    });
  }

  private clearCharge(): void {
    this.pending.length = 0;
    this.casts = 0;
    this.emitCharge();
  }

  /** Moce w slotach po kolei; ta sama tablica co klatkę (render nie alokuje). */
  get all(): readonly (Power | null)[] {
    return this.slots;
  }

  get(slot: number): Power | null {
    return this.slots[slot] ?? null;
  }

  step(dt: number, input: InputSnapshot, worldDt?: number): void {
    if (this.publishOnStep) {
      this.publishOnStep = false;
      this.emitCharge();
    }
    if (dt > 0) {
      for (const pending of this.pending) pending.delay -= dt;
      while (this.pending.length && this.pending[0]!.delay <= 1e-9) {
        this.pending.shift()!.power.repeat(echo.strength);
        this.emitCharge();
      }
    }
    if (this.barrier?.active && !this.slots.includes(this.barrier))
      this.barrier.step(dt, { pressed: false, held: false, released: false });
    for (const [slot, action] of POWER_ACTIONS.entries()) {
      const powerInput = {
        pressed: input.pressed.has(action),
        held: input.held.has(action),
        released: input.released.has(action),
      };
      const power = this.get(slot);
      if (worldDt === undefined) power?.step(dt, powerInput);
      else power?.step(dt, powerInput, worldDt);
    }
  }

  interrupt(): void {
    this.pending.length = 0;
    if (this.core === echo.id) this.emitCharge();
    if (this.barrier && !this.slots.includes(this.barrier))
      this.barrier.interrupt();
    for (const power of this.slots) {
      if (power?.interrupt) power.interrupt();
      else power?.reset();
    }
  }

  reset(): void {
    if (this.core === echo.id) this.clearCharge();
    if (this.barrier && !this.slots.includes(this.barrier))
      this.barrier.reset();
    for (const power of this.slots) power?.reset();
  }
}
