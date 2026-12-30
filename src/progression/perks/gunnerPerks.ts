import type { DamageInfo } from '../../combat/damage/types';
import type { ShotBoost, WeaponPerks } from '../../combat/weapons/weapon';
import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { DamageDealt, EnemyKilled, PerkRuntime } from './runtime';
import { byGun, isTick, PERK_TAG } from './runtime';

/** Od tego postępu celowania gracz naprawdę patrzy przez celownik. */
const AIMED = 0.95;
/** Zimna krew: tyle oddanych strzałów może jeszcze czekać na trafienie. */
const PENDING_SHOTS = 2;
const REFRESH_S = 0.5;

/** Perki zakładki Strzelec. */
export class GunnerPerks implements WeaponPerks {
  private pendingShots = 0;
  private aimedS = 0;
  private charged = false;
  private loaded = false;
  private overdriveCooldownS = 0;
  private readonly blasts: { point: Vec3; delayS: number }[] = [];

  constructor(private readonly rt: PerkRuntime) {}

  /** Naładowany strzał krytyczny lub wybuchowy (HUD, testy). */
  get armed(): { critical: boolean; explosive: boolean } {
    return { critical: this.charged, explosive: this.loaded };
  }

  shot(): ShotBoost | null {
    this.aimedS = 0;
    const deadeye = this.charged ? this.rt.get('gunDeadeye') : null;
    const spark = this.loaded ? this.rt.get('gunSparkArsenal') : null;
    if (this.charged) this.rt.notify('gunDeadeye', 0);
    if (this.loaded) this.rt.notify('gunSparkArsenal', 0);
    if (this.loaded) this.rt.carry.sparkKills = 0;
    this.charged = this.loaded = false;
    if (!deadeye && !spark) return null;
    return {
      damage: 1 + (deadeye?.damage ?? 0),
      critical: !!deadeye,
      blast: spark ? { damage: spark.damage, radiusM: spark.radiusM } : null,
    };
  }

  pierce(): { targets: number; falloff: number } | null {
    return this.rt.get('gunPierce');
  }

  blast(point: Vec3, blast: { damage: number; radiusM: number }): void {
    this.rt.blast('gunSparkArsenal', point, { ...blast, tags: ['#gun'] });
  }

  overdrive(): { durationS: number; endHeat: number } | null {
    const params = this.rt.get('gunOverdrive');
    if (!params || this.overdriveCooldownS > 0) return null;
    this.overdriveCooldownS = params.durationS + params.cooldownS;
    this.rt.notify('gunOverdrive', params.durationS);
    return params;
  }

  /** Oddany strzał: jedno trafienie w głowę może oddać jego ciepło. */
  fired(): void {
    this.pendingShots = Math.min(PENDING_SHOTS, this.pendingShots + 1);
  }

  /** Szybkostrzelność tylko z bronią palną w ręce: `attackSpeed` dotyczy też ostrza. */
  held(kind: 'blade' | 'gun'): void {
    const rapid = kind === 'gun' ? this.rt.get('gunRapidLock') : null;
    this.rt.setModifiers(
      'gunRapidLock',
      rapid
        ? [{ stat: 'attackSpeed', type: 'percent', value: rapid.attackSpeed }]
        : [],
    );
  }

  outgoing(_target: EntityId, hit: DamageInfo): number {
    let scale = 1;
    const gun = hit.tags.includes('#gun');
    const weak = this.rt.get('gunWeakSpot');
    if (weak && gun && hit.headshot) scale *= 1 + weak.damage;
    const hot = this.rt.get('gunHotBarrel');
    if (hot && gun && !hit.tags.includes(PERK_TAG)) {
      const weapon = this.rt.ctx.weapon();
      if (weapon && weapon.definition.id === hit.weaponId)
        scale *= 1 + hot.damage * weapon.heat.fraction;
    }
    const shrapnel = this.rt.get('gunShrapnel');
    if (shrapnel && hit.tags.includes('#explosion'))
      scale *= 1 + shrapnel.damage;
    return scale;
  }

  dealt(event: DamageDealt): void {
    if (!byGun(event)) return;
    const { rt } = this;
    const { statuses, user } = rt.ctx;
    if (event.headshot) this.headshot(event);
    // Kolejność ma znaczenie: pierwszy strzał podpala, dopiero następny razi sąsiada.
    if (statuses.has(event.target, 'burning'))
      rt.arc('gunArcRelay', event, ['#gun']);
    const thermal = rt.get('gunThermal');
    if (
      thermal &&
      !event.killed &&
      statuses.remaining(event.target, 'burning') <
        thermal.durationS - REFRESH_S
    ) {
      statuses.apply(
        event.target,
        { id: 'burning', durationS: thermal.durationS },
        user,
      );
      rt.notify('gunThermal');
    }
  }

  private headshot(event: DamageDealt): void {
    const { rt } = this;
    const cold = rt.get('gunColdBlood');
    const weapon = rt.ctx.weapon();
    if (cold && weapon && weapon.definition.id === event.weaponId) {
      const beam = weapon.definition.fireMode === 'beam';
      const heat = weapon.shotHeat * cold.heatShare;
      if (heat > 0 && !weapon.overheated && (beam || this.pendingShots > 0)) {
        if (!beam) this.pendingShots--;
        weapon.vent(heat);
        rt.notify('gunColdBlood');
      }
    }
    if (cold && event.killed && rt.heal(cold.health) > 0)
      rt.notify('gunColdBlood');
    const mark = rt.get('gunDeathMark');
    const from = rt.target(event.target)?.position ?? event.point;
    if (!mark || !event.killed || !from) return;
    const marked = rt
      .nearest(from, mark.rangeM, event.target)
      .slice(0, mark.targets);
    for (const target of marked)
      rt.ctx.statuses.apply(
        target.id,
        { id: 'marked', durationS: mark.durationS },
        rt.ctx.user,
      );
    if (marked.length) rt.notify('gunDeathMark');
  }

  /** Płonący wróg ginie: status jeszcze jest, bo `StatusSystem` czyści go przy `enemy_killed`. */
  finished(event: DamageDealt): void {
    const chain = this.rt.get('gunChainReaction');
    if (!chain || !this.rt.ctx.statuses.has(event.target, 'burning')) return;
    const point = this.rt.target(event.target)?.position ?? event.point;
    if (point) this.blasts.push({ point: { ...point }, delayS: chain.delayS });
  }

  killed(event: EnemyKilled): void {
    const spark = this.rt.get('gunSparkArsenal');
    if (
      !spark ||
      this.loaded ||
      !event.tags.includes('#gun') ||
      event.tags.includes(PERK_TAG) ||
      isTick(event.tags)
    )
      return;
    this.rt.carry.sparkKills++;
    this.rearm();
  }

  /** Pełny licznik ładuje strzał wybuchowy, także po wejściu do pokoju i po wznowieniu z dysku. */
  rearm(): void {
    const spark = this.rt.get('gunSparkArsenal');
    if (!spark || this.loaded || this.rt.carry.sparkKills < spark.kills) return;
    this.loaded = true;
    this.rt.notify('gunSparkArsenal', Infinity);
  }

  dashed(): void {
    const run = this.rt.get('gunRunCool');
    if (!run) return;
    this.rt.buff(
      'gunRunCool',
      [{ stat: 'damageTaken', type: 'mult', value: 1 - run.guard }],
      run.guardS,
    );
    const weapon = this.rt.ctx.weapon();
    if (!weapon || weapon.heat.current <= 0) return;
    weapon.vent(weapon.heat.max * run.heatShare);
    this.rt.notify('gunRunCool');
  }

  step(dt: number): void {
    this.overdriveCooldownS = Math.max(0, this.overdriveCooldownS - dt);
    const deadeye = this.rt.get('gunDeadeye');
    const aimed =
      deadeye && this.rt.ctx.held() === 'gun' && this.rt.ctx.aim() >= AIMED;
    if (!aimed) {
      this.aimedS = 0;
      if (this.charged) this.rt.notify('gunDeadeye', 0);
      this.charged = false;
    } else if (!this.charged) {
      this.aimedS += dt;
      if (this.aimedS + 1e-9 >= deadeye.chargeS) {
        this.charged = true;
        this.rt.notify('gunDeadeye', Infinity);
      }
    }
    const chain = this.rt.get('gunChainReaction');
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const entry = this.blasts[i]!;
      entry.delayS -= dt;
      if (entry.delayS > 1e-9) continue;
      this.blasts.splice(i, 1);
      if (!chain) continue;
      this.rt.notify('gunChainReaction');
      this.rt.blast('gunChainReaction', entry.point, {
        damage: chain.damage,
        radiusM: chain.radiusM,
        tags: ['#gun', '#fire'],
        statuses: [{ id: 'burning', durationS: chain.burnS }],
      });
    }
  }

  reset(): void {
    if (this.charged) this.rt.notify('gunDeadeye', 0);
    if (this.loaded) this.rt.notify('gunSparkArsenal', 0);
    this.pendingShots = this.aimedS = this.overdriveCooldownS = 0;
    this.charged = this.loaded = false;
    this.blasts.length = 0;
  }
}
