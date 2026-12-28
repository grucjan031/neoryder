import type { DamageInfo, DamageSystem } from '../combat/damage';
import type { EntityRegistry } from '../core/entities';
import type { EntityId, EventBus } from '../core/events';
import type { Vec3 } from '../core/math';
import { applyAura, hasAuraFromOther, removeAura } from './supportAura';
import type { AuraParams } from './supportAura';
import type { AllyView } from './types';

export type ShieldDownReason =
  'broken' | 'sourceDied' | 'targetDied' | 'outOfRange';

export interface ShieldEntry {
  sourceId: EntityId;
  targetId: EntityId;
  hp: number;
  maxHp: number;
  onHit?: () => void;
  off: () => void;
}

interface AuraEntry {
  buffed: Map<EntityId, AllyView['stats']>;
}

/**
 * Wspólny stan wsparcia (B-Z15): tarcze Osłaniacza (przez `DamageSystem.addGuard`, nie przez zapis HP),
 * aury Sygnalisty (modyfikatory `Stats`) i przypisania dronów-tarcz do sojuszników.
 * Wszystko znika razem ze źródłem: `enemy_killed` albo `release`.
 */
export class SupportHub {
  private readonly shields = new Map<EntityId, ShieldEntry>();
  private readonly bySource = new Map<EntityId, EntityId>();
  private readonly auras = new Map<EntityId, AuraEntry>();
  private readonly screens = new Map<EntityId, EntityId>();
  private readonly off: () => void;

  constructor(
    private readonly bus: EventBus,
    private readonly damage: DamageSystem,
    private readonly entities: EntityRegistry,
  ) {
    this.off = bus.on('enemy_killed', ({ id }) => this.onKilled(id));
  }

  // ---------------------------------------------------------------- tarcze

  /** Tarcza na wrogu `targetId` (jedna na wroga). */
  shieldOn(targetId: EntityId): Readonly<ShieldEntry> | undefined {
    return this.shields.get(targetId);
  }

  /** Tarcza nałożona przez `sourceId`. */
  shieldBy(sourceId: EntityId): Readonly<ShieldEntry> | undefined {
    const target = this.bySource.get(sourceId);
    return target === undefined ? undefined : this.shields.get(target);
  }

  /**
   * Nakłada tarczę o wytrzymałości `hp`. Pochłania obrażenia zadane przez drużynę gracza
   * (wprost, bez mnożników celu); zwraca false, gdy cel ma już tarczę albo źródło już jedną trzyma.
   */
  grantShield(
    sourceId: EntityId,
    targetId: EntityId,
    hp: number,
    onHit?: () => void,
  ): boolean {
    if (this.shields.has(targetId) || this.bySource.has(sourceId)) return false;
    const entry: ShieldEntry = {
      sourceId,
      targetId,
      hp,
      maxHp: hp,
      ...(onHit ? { onHit } : {}),
      off: () => {},
    };
    entry.off = this.damage.addGuard(targetId, (info) =>
      this.absorb(entry, info),
    );
    this.shields.set(targetId, entry);
    this.bySource.set(sourceId, targetId);
    this.bus.emit('enemy_shielded', { id: targetId, sourceId, amount: hp });
    return true;
  }

  refillShield(sourceId: EntityId): void {
    const target = this.bySource.get(sourceId);
    if (target === undefined) return;
    const shield = this.shields.get(target);
    if (!shield) return;
    shield.hp = shield.maxHp;
    this.bus.emit('enemy_shielded', {
      id: target,
      sourceId,
      amount: shield.hp,
    });
  }

  private absorb(entry: ShieldEntry, info: DamageInfo): number {
    if (entry.hp <= 0 || !(info.amount > 0)) return 1;
    if (
      info.source === null ||
      this.entities.team(info.source) !== 'player' ||
      info.tags.includes('#status') ||
      info.tags.includes('#hazard')
    )
      return 1;
    const taken = Math.min(entry.hp, info.amount);
    entry.hp -= taken;
    this.bus.emit('enemy_shield_hit', {
      id: entry.targetId,
      point: info.point ? { ...info.point } : null,
    });
    entry.onHit?.();
    if (entry.hp <= 1e-9) this.dropEntry(entry, 'broken');
    return 1 - taken / info.amount;
  }

  /** Zdejmuje tarczę nałożoną przez `sourceId` (np. przy śmierci albo despawnie Osłaniacza). */
  dropShield(
    sourceId: EntityId,
    reason: ShieldDownReason = 'sourceDied',
  ): void {
    const entry = this.shieldBy(sourceId);
    if (entry) this.dropEntry(entry, reason);
  }

  private dropEntry(entry: ShieldEntry, reason: ShieldDownReason): void {
    if (this.shields.get(entry.targetId) !== entry) return;
    entry.off();
    this.shields.delete(entry.targetId);
    this.bySource.delete(entry.sourceId);
    this.bus.emit('enemy_shield_down', {
      id: entry.targetId,
      sourceId: entry.sourceId,
      reason,
    });
  }

  // ------------------------------------------------------------------ aura

  /**
   * Odświeża aurę źródła: wrogowie w `radiusM` (poziomo) dostają modyfikatory, ci, którzy odeszli
   * poza `radiusM + exitMarginM` albo zginęli, tracą je. Zwraca stopy wzmocnionych (do widoku).
   * Pomija bossów, samo źródło i wrogów wzmocnionych przez inną aurę.
   */
  tickAura(
    sourceId: EntityId,
    params: AuraParams,
    center: Vec3,
    allies: readonly AllyView[],
  ): Vec3[] {
    const entry = this.auras.get(sourceId) ?? { buffed: new Map() };
    this.auras.set(sourceId, entry);
    const live = new Map(allies.map((ally) => [ally.id, ally]));
    for (const [id, stats] of entry.buffed) {
      const ally = live.get(id);
      const far =
        !ally ||
        Math.hypot(ally.position.x - center.x, ally.position.z - center.z) >
          params.radiusM + params.exitMarginM;
      if (far) {
        if (stats) removeAura(stats, sourceId);
        entry.buffed.delete(id);
      }
    }
    for (const ally of allies) {
      if (
        ally.id === sourceId ||
        ally.boss ||
        !ally.stats ||
        entry.buffed.has(ally.id) ||
        Math.hypot(ally.position.x - center.x, ally.position.z - center.z) >
          params.radiusM ||
        hasAuraFromOther(ally.stats, sourceId)
      )
        continue;
      applyAura(ally.stats, sourceId, params);
      entry.buffed.set(ally.id, ally.stats);
    }
    const feet: Vec3[] = [];
    for (const id of entry.buffed.keys()) {
      const ally = live.get(id);
      if (ally) feet.push({ ...ally.position });
    }
    return feet;
  }

  /** Czy wróg `id` jest teraz wzmocniony aurą źródła `sourceId`. */
  isBuffed(sourceId: EntityId, id: EntityId): boolean {
    return this.auras.get(sourceId)?.buffed.has(id) ?? false;
  }

  dropAura(sourceId: EntityId): void {
    const entry = this.auras.get(sourceId);
    if (!entry) return;
    for (const stats of entry.buffed.values())
      if (stats) removeAura(stats, sourceId);
    this.auras.delete(sourceId);
  }

  // ------------------------------------------------------------- dron-tarcza

  /** Przypisuje dron-tarczę do sojusznika; false, gdy ktoś go już osłania. */
  claimScreen(droneId: EntityId, allyId: EntityId): boolean {
    for (const [drone, ally] of this.screens)
      if (ally === allyId && drone !== droneId) return false;
    this.screens.set(droneId, allyId);
    return true;
  }

  screenOf(droneId: EntityId): EntityId | undefined {
    return this.screens.get(droneId);
  }

  isScreened(allyId: EntityId): boolean {
    for (const ally of this.screens.values()) if (ally === allyId) return true;
    return false;
  }

  releaseScreen(droneId: EntityId): void {
    this.screens.delete(droneId);
  }

  // --------------------------------------------------------------- cykl życia

  /** Zdejmuje wszystko, co trzyma źródło (śmierć albo despawn). */
  release(sourceId: EntityId): void {
    this.dropShield(sourceId, 'sourceDied');
    this.dropAura(sourceId);
    this.releaseScreen(sourceId);
  }

  private onKilled(id: EntityId): void {
    this.release(id);
    const entry = this.shields.get(id);
    if (entry) this.dropEntry(entry, 'targetDied');
  }

  clear(): void {
    for (const entry of [...this.shields.values()])
      this.dropEntry(entry, 'sourceDied');
    for (const id of [...this.auras.keys()]) this.dropAura(id);
    this.screens.clear();
  }

  dispose(): void {
    this.clear();
    this.off();
  }
}
