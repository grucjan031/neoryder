import type { RigidBody, Vector } from '@dimforge/rapier3d-compat';
import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import type { Rng } from '../../core/rng';
import type { Tuning } from '../../core/tuning';
import type { EnemySnapshot } from '../types';
import type { CoverMap, CoverPoint } from './coverMap';
import {
  pickCover,
  type CoverDeps,
  type CoverQuery,
  type CoverReservations,
} from './coverSelect';
import {
  CoverTactics,
  type CoverCommand,
  type CoverInput,
  type CoverPhase,
} from './coverTactics';

export interface SharedCover {
  map: CoverMap;
  reservations: CoverReservations;
}

/** Warunki wyboru osłony zależne od broni wroga. */
export interface CoverAim {
  preferredRangeM: number;
  muzzleM: number;
  peekOutS: number;
  peekHoldS: number;
}

interface Squashed {
  index: number;
  halfHeight: number | null;
  offset: Vector;
}

/**
 * Osłona jednego wroga: rezerwacja punktu, taktyka, widoczność z osłony,
 * przysiad w snapshotcie i obniżone hurtboxy.
 */
export class CoverUser {
  private tactics: CoverTactics | null = null;
  private crouch = 0;
  private checkS = 0;
  private exposed = false;
  private view: { height: 'low' | 'high'; yaw: number } | null = null;
  private readonly squashed: Squashed[] = [];
  private body: RigidBody | null = null;

  constructor(
    private readonly shared: SharedCover,
    private readonly id: EntityId,
    private readonly tuning: Tuning['enemies'],
    private readonly rng: Rng,
  ) {}

  get active(): boolean {
    return !!this.tactics?.phase;
  }
  get phase(): CoverPhase | null {
    return this.tactics?.phase ?? null;
  }
  get point(): CoverPoint | null {
    return this.tactics?.point ?? null;
  }

  take(
    query: Omit<CoverQuery, 'owner' | 'radiusM'>,
    aim: CoverAim,
    deps: CoverDeps,
  ): CoverPoint | null {
    const c = this.tuning.cover;
    const { map, reservations } = this.shared;
    const choice = pickCover(
      map,
      reservations,
      { ...query, owner: this.id, radiusM: c.searchRadiusM },
      deps,
      {
        ...c.weights,
        preferredRangeM: aim.preferredRangeM,
        crouchEyeM: c.crouchEyeM,
        standEyeM: aim.muzzleM,
      },
      this.rng,
    );
    if (!choice || !reservations.reserve(choice.point.id, this.id)) return null;
    this.tactics = new CoverTactics(
      { ...c, blindFireChance: 0, blindFireS: 0 },
      map.config,
    );
    this.tactics.start(choice, this.rng, {
      peekOutS: aim.peekOutS,
      peekHoldS: aim.peekHoldS,
    });
    this.checkS = 0;
    this.exposed = false;
    const { normal, height } = choice.point;
    this.view = { height, yaw: Math.atan2(-normal.x, -normal.z) };
    return choice.point;
  }

  peekDue(dt: number): boolean {
    return this.tactics?.peekDue(dt) ?? false;
  }

  /** Widoczność zagrożenia z punktu; promień najwyżej co `coverCheckS`. */
  threatVisible(
    dt: number,
    threat: Vec3,
    muzzleM: number,
    clear: (from: Vec3, to: Vec3) => boolean,
  ): boolean {
    const point = this.point;
    if (!point) return false;
    this.checkS -= dt;
    if (this.checkS <= 1e-6) {
      this.checkS = this.tuning.coverCheckS;
      const eye =
        point.height === 'low' ? this.tuning.cover.crouchEyeM : muzzleM;
      const { x, y, z } = point.position;
      this.exposed = clear({ x, y: y + eye, z }, threat);
    }
    return this.exposed;
  }

  step(dt: number, input: CoverInput): CoverCommand | null {
    return this.tactics?.step(dt, input) ?? null;
  }

  cancel(): void {
    this.tactics?.cancel();
    this.tactics = null;
    this.shared.reservations.release(this.id);
  }

  /** Przysiad narasta i opada w `crouchS`; snapshot znika po wstaniu poza osłoną. */
  publish(dt: number, snapshot: EnemySnapshot, crouching: boolean): void {
    const step = dt / this.tuning.cover.crouchS;
    this.crouch = crouching
      ? Math.min(1, this.crouch + step)
      : Math.max(0, this.crouch - step);
    const view = this.view;
    if (!view || (!this.active && this.crouch === 0)) {
      this.view = null;
      delete snapshot.cover;
      return;
    }
    snapshot.cover = {
      phase: this.tactics?.phase ?? 'leave',
      phaseT: this.tactics?.phaseT ?? 1,
      height: view.height,
      side: this.tactics?.side ?? null,
      crouch: this.crouch,
      yaw: view.yaw,
    };
  }

  /** Natychmiast na nogi (śmierć, chwyt). */
  reset(snapshot: EnemySnapshot): void {
    this.restore();
    this.cancel();
    this.crouch = 0;
    this.view = null;
    delete snapshot.cover;
  }

  /** Przywraca hurtboxy sprzed przysiadu; wołać przed ich kolejną aktualizacją. */
  restore(): void {
    const body = this.body;
    if (!body) return;
    for (const s of this.squashed) {
      const collider = body.collider(s.index);
      if (s.halfHeight !== null) collider.setHalfHeight(s.halfHeight);
      collider.setTranslationWrtParent(s.offset);
    }
    this.squashed.length = 0;
    this.body = null;
  }

  /**
   * Ściska hurtboxy (sensory) pionowo od stóp; kapsuła ruchu zostaje.
   * `centerM` to wysokość środka ciała nad stopami.
   */
  squash(body: RigidBody, centerM: number): void {
    if (this.crouch <= 0) return;
    const k = 1 - this.crouch * (1 - this.tuning.cover.crouchHeight);
    this.body = body;
    for (let index = 0; index < body.numColliders(); index++) {
      const collider = body.collider(index);
      const offset = collider.isSensor()
        ? collider.translationWrtParent()
        : null;
      if (!offset) continue;
      const radius = collider.radius();
      // Kula nie ma połowy wysokości.
      const halfHeight = (collider.halfHeight() as number | undefined) || null;
      const half = halfHeight ?? 0;
      const top = (centerM + offset.y + half + radius) * k;
      const bottom = (centerM + offset.y - half - radius) * k;
      const next = Math.max(0, (top - bottom) / 2 - radius);
      this.squashed.push({
        index,
        halfHeight,
        offset: { x: offset.x, y: offset.y, z: offset.z },
      });
      if (halfHeight !== null) collider.setHalfHeight(next);
      collider.setTranslationWrtParent({
        x: offset.x,
        y: Math.max(radius, top - radius - (halfHeight ? next : 0)) - centerM,
        z: offset.z,
      });
    }
  }
}
