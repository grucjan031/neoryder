import { SpellPower } from './spellBase';
import type { PowerInput } from './power';
import type { FocusPowerDefinition } from './powerSchema';

/** Fala przy końcu osiąga pełną siłę po tylu sekundach Skupienia. */
const FULL_RELEASE_S = 1.5;

export class FocusPower extends SpellPower<FocusPowerDefinition> {
  private remainingS = 0;
  private freeTailS = 0;
  private echoOnly = false;
  private stopQueued = false;
  private elapsedS = 0;
  private offKill: (() => void) | null = null;

  override get active(): boolean {
    return this.remainingS > 0;
  }

  override use(): number | null {
    if (this.active) {
      this.end();
      return 0;
    }
    return super.use();
  }

  override step(dt: number, input: PowerInput, worldDt = dt): void {
    if (input.pressed && this.active) this.stopQueued = true;
    super.step(
      dt,
      { ...input, pressed: input.pressed && !this.stopQueued },
      worldDt,
    );
    if (dt > 0 && this.stopQueued) {
      this.stopQueued = false;
      if (this.active) this.end();
    }
  }

  protected override get cooldownOnActivation(): boolean {
    return false;
  }

  protected override activate(strength = 1): number {
    this.remainingS = this.def.durationS * strength;
    // Mocniejsze rzucenie wydłuża Skupienie, ale nie jego rachunek za energię.
    this.freeTailS = Math.max(0, this.remainingS - this.def.durationS);
    this.elapsedS = 0;
    this.emitFocus();
    const { killExtendS } = this.def;
    if (killExtendS)
      this.offKill ??= this.deps.bus.on('enemy_killed', ({ killer }) => {
        if (killer !== this.deps.owner || !this.active) return;
        this.remainingS += killExtendS;
        // Przedłużenie jest premią: nie pobiera energii.
        this.freeTailS += killExtendS;
        this.emitFocus();
      });
    return 0;
  }

  private emitFocus(): void {
    this.deps.bus.emit('focus', {
      worldScale: this.def.worldScale,
      durationS: this.remainingS,
    });
    this.emitActive(this.remainingS);
  }

  override repeat(strength: number): void {
    const duration = this.def.durationS * strength;
    this.echoOnly = !this.active;
    this.remainingS += duration;
    this.freeTailS += duration;
    this.emitFocus();
  }

  protected override stepEffect(dt: number): void {
    if (!this.active) return;
    const elapsed = Math.min(dt, this.remainingS);
    this.elapsedS += elapsed;
    const paid = Math.min(
      elapsed,
      Math.max(0, this.remainingS - this.freeTailS),
    );
    const drain = this.def.drainPerS * paid;
    if (drain > 0 && !this.deps.energy.spend(drain)) {
      this.deps.energy.spend(this.deps.energy.current);
      if (this.freeTailS > 0) this.remainingS = this.freeTailS;
      else this.end();
      return;
    }
    this.remainingS = Math.max(0, this.remainingS - elapsed);
    if (this.remainingS <= 1e-9) this.end();
  }

  protected override resetEffect(): void {
    if (this.active) this.emitEnd();
    this.remainingS = 0;
    this.stopQueued = false;
    this.freeTailS = 0;
    this.echoOnly = false;
  }

  private end(): void {
    this.remainingS = 0;
    this.freeTailS = 0;
    if (!this.echoOnly) this.startCooldown();
    this.echoOnly = false;
    this.emitEnd();
    if (this.def.release && !this.ownerDead)
      // Przerwane od razu Skupienie nie zebrało siły na falę.
      this.burst(
        this.deps.aim().origin,
        this.def.release,
        Math.min(1, this.elapsedS / FULL_RELEASE_S),
      );
  }

  private emitEnd(): void {
    this.offKill?.();
    this.offKill = null;
    this.emitActive(0);
    this.deps.bus.emit('focus', {
      worldScale: this.def.worldScale,
      durationS: 0,
    });
  }
}
