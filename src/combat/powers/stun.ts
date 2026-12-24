import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { StatusApplication } from '../damage/types';
import type { StunPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

interface Charged {
  id: EntityId;
  position: Vec3;
  remainingS: number;
}

/** Ogłuszenie: natychmiastowy impuls w stożku; poziom 3 zostawia ładunek na trafionych. */
export class StunPower extends SpellPower<StunPowerDefinition> {
  private readonly charged: Charged[] = [];

  /** Cele, które wyładują się po ogłuszeniu (obraz). */
  get charges(): readonly { id: EntityId; position: Vec3 }[] {
    return this.charged;
  }

  protected override activate(strength = 1): number {
    const { def } = this;
    const { origin, dir } = this.deps.aim();
    let hits = 0;
    for (const target of this.hostiles()) {
      if (!this.inCone(target.position, def.rangeM, def.coneDeg)) continue;
      const stunS =
        (this.isBoss(target.id) ? def.bossStunS : def.stunS) * strength;
      const statuses: StatusApplication[] = [
        { id: 'stunned', durationS: stunS },
        ...(def.exposedS ? [{ id: 'exposed', durationS: def.exposedS }] : []),
      ];
      if (this.strike(target, def.damage * strength, origin, { statuses }) <= 0)
        continue;
      hits++;
      this.emitEffect('hit', target.position);
      if (def.aftershock)
        this.charged.push({
          id: target.id,
          position: { ...target.position },
          remainingS: stunS,
        });
    }
    this.emitEffect('pulse', origin, { dir, radiusM: def.rangeM });
    const t = this.deps.tuning.powers;
    this.shake(t.burstShake * 0.6, t.burstShakeS);
    if (hits > 0) this.deps.bus.emit('hitstop', { ms: t.burstHitstopMs });
    return hits;
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    if (this.charged.length === 0) return;
    const targets = this.hostiles();
    for (let i = this.charged.length - 1; i >= 0; i--) {
      const charge = this.charged[i]!;
      const target = targets.find((entry) => entry.id === charge.id);
      // Zabity wcześniej wróg też się wyładowuje, w miejscu śmierci.
      if (target) Object.assign(charge.position, target.position);
      charge.remainingS -= dt;
      if (charge.remainingS > 0) continue;
      this.charged.splice(i, 1);
      if (this.def.aftershock)
        this.burst(charge.position, this.def.aftershock, 1, charge.id);
    }
  }

  protected override resetEffect(): void {
    this.charged.length = 0;
  }
}
