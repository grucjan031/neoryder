import type { EntityId, GameEvents } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { distance } from '../../core/math';
import { DERIVED_DAMAGE_TAG } from '../damage/types';
import type { SoulBindPowerDefinition } from './powerSchema';
import type { PushTarget } from './push';
import { SpellPower } from './spellBase';

export const SOUL_BIND_TAG = '#soulbind';

interface Link {
  id: EntityId;
  position: Vec3;
  /** 1 → 0 po przeniesieniu obrażeń (obraz). */
  flash: number;
}

/** Więź: udział w obrażeniach między powiązanymi wrogami, liczony z faktycznie zadanych ran. */
export class SoulBindPower extends SpellPower<SoulBindPowerDefinition> {
  private readonly linked: Link[] = [];
  private remainingS = 0;
  private readonly off: (() => void)[] = [];

  override get active(): boolean {
    return this.remainingS > 0;
  }

  get links(): readonly Readonly<Link>[] {
    return this.linked;
  }

  protected override canActivate(): boolean {
    return this.pick().length > 0 ? true : this.deny('out_of_range');
  }

  /** Pierwszy cel najbliżej celownika, kolejne najbliżej już powiązanych. */
  private pick(): PushTarget[] {
    const { def } = this;
    const { origin, dir } = this.deps.aim();
    const targets = this.hostiles();
    const offAxis = (target: PushTarget): number => {
      const dx = target.position.x - origin.x;
      const dy = target.position.y - origin.y;
      const dz = target.position.z - origin.z;
      const length = Math.hypot(dx, dy, dz) || 1;
      return -(dx * dir.x + dy * dir.y + dz * dir.z) / length;
    };
    const first = targets
      .filter((target) => this.inCone(target.position, def.rangeM, def.coneDeg))
      .sort((a, b) => offAxis(a) - offAxis(b) || a.id - b.id)[0];
    if (!first) return [];
    const chosen = [first];
    while (chosen.length < def.maxTargets) {
      let best: PushTarget | null = null;
      let bestM = def.linkRangeM;
      for (const target of targets) {
        if (chosen.includes(target)) continue;
        for (const link of chosen) {
          const reach = distance(link.position, target.position);
          if (reach < bestM) {
            best = target;
            bestM = reach;
          }
        }
      }
      if (!best) break;
      chosen.push(best);
    }
    return chosen;
  }

  protected override activate(strength = 1): number {
    const chosen = this.pick();
    if (chosen.length === 0) return 0;
    const { origin } = this.deps.aim();
    this.linked.length = 0;
    this.remainingS = this.def.durationS * strength;
    for (const target of chosen) {
      this.linked.push({
        id: target.id,
        position: { ...target.position },
        flash: 1,
      });
      this.emitEffect('mark', target.position);
      // Samo spięcie lekko rani: budzi wroga i przenosi spowolnienie przez zwykły kanał statusów.
      this.strike(target, 1, origin, {
        tags: [...this.def.tags, SOUL_BIND_TAG],
        ...(this.def.slowS
          ? { statuses: [{ id: 'slowed', durationS: this.def.slowS }] }
          : {}),
      });
    }
    if (this.off.length === 0)
      this.off.push(
        this.deps.bus.on('damage_dealt', (event) => this.share(event)),
      );
    this.emitActive(this.remainingS);
    this.castFeedback();
    return chosen.length;
  }

  private share(event: GameEvents['damage_dealt']): void {
    if (!this.active || event.tags.includes(SOUL_BIND_TAG)) return;
    const hit = this.linked.find(({ id }) => id === event.target);
    if (!hit) return;
    hit.flash = 1;
    const { bossShareScale } = this.deps.tuning.powers;
    const tags = [...this.def.tags, SOUL_BIND_TAG, DERIVED_DAMAGE_TAG];
    const { share, deathDamage } = this.def;
    const amount =
      event.amount * share + (event.killed ? (deathDamage ?? 0) : 0);
    // Kopia: śmierć przeniesiona dalej może zmienić listę w trakcie pętli.
    for (const link of [...this.linked]) {
      if (link === hit) continue;
      const target = { id: link.id, position: link.position };
      const dealt = this.strike(
        target,
        amount * (this.isBoss(link.id) ? bossShareScale : 1),
        hit.position,
        { tags },
      );
      if (dealt > 0) link.flash = 1;
    }
    if (event.killed) {
      this.emitEffect('break', hit.position);
      const index = this.linked.indexOf(hit);
      if (index >= 0) this.linked.splice(index, 1);
    }
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    if (!this.active) return;
    const targets = this.hostiles();
    for (let i = this.linked.length - 1; i >= 0; i--) {
      const link = this.linked[i]!;
      link.flash = Math.max(0, link.flash - dt * 4);
      const target = targets.find(({ id }) => id === link.id);
      if (target) Object.assign(link.position, target.position);
      else this.linked.splice(i, 1);
    }
    this.remainingS = Math.max(0, this.remainingS - dt);
    if (this.remainingS <= 1e-9 || this.linked.length === 0) this.end();
  }

  private end(): void {
    const wasActive = this.remainingS > 0 || this.linked.length > 0;
    this.remainingS = 0;
    this.linked.length = 0;
    for (const off of this.off.splice(0)) off();
    if (wasActive) this.emitActive(0);
  }

  protected override resetEffect(): void {
    this.end();
  }
}
