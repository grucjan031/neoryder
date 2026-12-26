import { GunnerPerks } from './gunnerPerks';
import { MeleePerks } from './bladePerks';
import { ResonancePerks } from './resonancePerks';
import { emptyPerkCounters } from './counters';
import type { PerkCounters } from './counters';
import type { PerkContext } from './runtime';
import { PerkRuntime } from './runtime';

/**
 * Perki talentów w walce: jedna instancja na scenę. Słucha `EventBus`, a do mocy, broni, ostrza
 * i egzekucji podaje małe zaczepy (`spells`, `weapon`, `blade`). Stałe modyfikatory nakłada
 * `TalentSystem`. Liczby pochodzą z `src/data/talents/*.json`.
 */
export class PerkSystem {
  readonly spells: ResonancePerks;
  readonly weapon: GunnerPerks;
  readonly blade: MeleePerks;
  private readonly rt: PerkRuntime;
  private readonly off: (() => void)[];

  constructor(ctx: PerkContext, owned: (id: string) => boolean) {
    const { bus, user, damage } = ctx;
    this.rt = new PerkRuntime(ctx, owned);
    this.spells = new ResonancePerks(this.rt);
    this.weapon = new GunnerPerks(this.rt);
    this.blade = new MeleePerks(this.rt);
    this.off = [
      damage.addOutgoingModifier(
        user,
        (target, hit) =>
          this.spells.outgoing(target, hit) *
          this.weapon.outgoing(target, hit) *
          this.blade.outgoing(target, hit),
      ),
      bus.on('damage_dealt', (event) => {
        if (event.target === user) {
          this.spells.hurt();
          return;
        }
        if (event.source !== user || !damage.canDamage(user, event.target))
          return;
        if (event.killed) {
          this.spells.finished(event);
          this.weapon.finished(event);
        }
        this.spells.dealt(event);
        this.weapon.dealt(event);
        this.blade.dealt(event);
      }),
      bus.on('enemy_killed', (event) => {
        if (event.killer !== user) return;
        this.spells.killed(event);
        this.weapon.killed(event);
        this.blade.killed(event);
      }),
      bus.on('projectile_reflected', (event) => {
        if (event.newOwner !== user) return;
        this.spells.reflected();
        this.blade.reflected(event);
      }),
      bus.on('parry_success', ({ defender }) => {
        if (defender === user) this.blade.parried();
      }),
      bus.on('melee_swing', (event) => {
        if (event.attacker === user) this.blade.swung(event);
      }),
      bus.on('weapon_fired', ({ owner }) => {
        if (owner === user) this.weapon.fired();
      }),
      bus.on('dash_used', (event) => {
        if (event.user !== user) return;
        this.weapon.dashed();
        this.blade.dashed();
      }),
      bus.on('held_item_changed', ({ owner, held }) => {
        if (owner !== user) return;
        this.weapon.held(held);
        this.blade.held();
      }),
    ];
    this.attach();
  }

  /** Po rejestracji gracza w `DamageSystem` i po zmianie zestawu talentów. */
  attach(): void {
    const { damage, user, held } = this.rt.ctx;
    damage.setLastStand(user, this.blade.lastStand);
    this.weapon.held(held());
  }

  /** Liczniki do zapisu; brak, gdy wszystkie są zerowe. */
  get counters(): PerkCounters | undefined {
    const { carry } = this.rt;
    return carry.casts || carry.spentEnergy || carry.sparkKills
      ? { ...carry }
      : undefined;
  }

  /** Stan z zapisu runu albo punktu kontrolnego; po utworzeniu HUD, który pokaże gotowy ładunek. */
  restoreCounters(counters?: PerkCounters): void {
    Object.assign(this.rt.carry, emptyPerkCounters(), counters);
    this.weapon.rearm();
  }

  get invulnerable(): boolean {
    return this.blade.invulnerable;
  }

  /** Czas gracza, po ruchu, ostrzu i mocach. */
  step(dt: number): void {
    if (!(dt > 0)) return;
    this.rt.step(dt);
    this.spells.step(dt);
    this.weapon.step(dt);
    this.blade.step(dt);
  }

  /** Nowe podejście w tej samej scenie: bez premii, liczników i ładunków. */
  reset(): void {
    this.spells.reset();
    this.weapon.reset();
    this.blade.reset();
    this.rt.reset();
    Object.assign(this.rt.carry, emptyPerkCounters());
    this.attach();
  }

  dispose(): void {
    for (const off of this.off.splice(0)) off();
    this.rt.ctx.damage.setLastStand(this.rt.ctx.user, null);
    this.rt.setModifiers('gunRapidLock', []);
    this.rt.setModifiers('melRhythm', []);
    this.rt.reset();
  }
}
