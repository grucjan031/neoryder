import type { EntityId, EventBus, Team } from '../../core/events';
import { distance, normalize, sub } from '../../core/math';
import type { Vec3 } from '../../core/math';
import type { DamageSystem } from '../damage';
import type { ProjectileSystem } from './projectiles';
import type { WeaponDefinition } from './weaponSchema';

/** Wysokość środka osobliwości nad punktem zatrzymania kuli (m). */
export const CENTER_LIFT_M = 0.6;

type LobDefinition = Extract<WeaponDefinition, { fireMode: 'lob' }>;
/** Definicja `lob` z blokiem `singularity` (Grawiton). */
export type SingularityWeapon = LobDefinition & {
  singularity: NonNullable<LobDefinition['singularity']>;
};

export function isSingularityWeapon(
  definition: WeaponDefinition,
): definition is SingularityWeapon {
  return definition.fireMode === 'lob' && definition.singularity !== undefined;
}

interface ActiveSingularity {
  /** Id pocisku (kuli) — jest też id osobliwości w zdarzeniach. */
  id: EntityId;
  owner: EntityId;
  def: SingularityWeapon;
  phase: 'flying' | 'pulling';
  point: Vec3;
  /** Czas od zatrzymania kuli (s) i niewykorzystana część kroku do ticków. */
  openS: number;
  tickS: number;
}

export interface SingularityDeps {
  bus: Pick<EventBus, 'emit'>;
  projectiles: Pick<
    ProjectileSystem,
    'spawn' | 'inspect' | 'setRemainingS' | 'nearbyTargets' | 'wallBetween'
  >;
  damage: Pick<DamageSystem, 'deal'>;
}

/**
 * Osobliwość Grawitona: rzucona kula (`lob`, `timed`) zatrzymuje się na ścianie lub podłodze,
 * przez `pull.durationS` wciąga wrogów w promieniu `pull.radiusM` (odrzut ku środkowi przez
 * `DamageInfo.knockback`, więc ruch wrogów zostaje po ich stronie) i zadaje ciągłe obrażenia
 * zgniatania, a na koniec wybucha (wybuch robi `ProjectileSystem`). Bez Three.js.
 */
export class SingularitySystem {
  private readonly active: ActiveSingularity[] = [];

  constructor(private readonly deps: SingularityDeps) {}

  get count(): number {
    return this.active.length;
  }

  launch(
    def: SingularityWeapon,
    owner: EntityId,
    team: Team,
    origin: Vec3,
    dir: Vec3,
  ): EntityId {
    const id = this.deps.projectiles.spawn({
      owner,
      team,
      origin,
      dir,
      weaponId: def.id,
      speed: def.projectileSpeed,
      damage: 0,
      tags: def.tags,
      lifetimeS: def.projectileLifetimeS,
      gravity: def.gravity,
      timed: true,
      explode: {
        enemiesOnly: true,
        radiusM: def.radiusM,
        damage: def.explosionDamage,
        tags: def.tags,
      },
    });
    this.active.push({
      id,
      owner,
      def,
      phase: 'flying',
      point: { ...origin },
      openS: 0,
      tickS: 0,
    });
    return id;
  }

  step(dt: number): void {
    if (!(dt > 0)) return;
    for (let i = this.active.length - 1; i >= 0; i -= 1) {
      const entry = this.active[i]!;
      const state = this.deps.projectiles.inspect(entry.id);
      if (!state) {
        if (entry.phase === 'pulling')
          this.deps.bus.emit('singularity_closed', {
            id: entry.id,
            point: { ...entry.point },
          });
        this.active.splice(i, 1);
        continue;
      }
      // Środek unosi się nad powierzchnią, żeby promień do wrogów nie startował we wnętrzu podłogi.
      entry.point = { ...state.pos, y: state.pos.y + CENTER_LIFT_M };
      const pull = entry.def.singularity.pull;
      if (entry.phase === 'flying') {
        if (state.speed > 0) continue;
        entry.phase = 'pulling';
        this.deps.projectiles.setRemainingS(entry.id, pull.durationS);
        this.deps.bus.emit('singularity_opened', {
          id: entry.id,
          owner: entry.owner,
          point: { ...state.pos },
          radiusM: pull.radiusM,
          durationS: pull.durationS,
        });
      }
      entry.openS += dt;
      entry.tickS += dt;
      const interval = 1 / pull.tickHz;
      while (entry.tickS + Number.EPSILON * 16 >= interval) {
        entry.tickS -= interval;
        this.pull(entry, interval);
      }
    }
  }

  private pull(entry: ActiveSingularity, intervalS: number): void {
    const { pull } = entry.def.singularity;
    const seen = new Set<EntityId>();
    const targets = (
      this.deps.projectiles.nearbyTargets?.(
        entry.point,
        pull.radiusM,
        entry.owner,
      ) ?? []
    )
      .filter((target) => {
        if (seen.has(target.id)) return false;
        seen.add(target.id);
        return true;
      })
      .sort(
        (a, b) =>
          distance(entry.point, a.position) -
            distance(entry.point, b.position) || a.id - b.id,
      );
    for (const target of targets) {
      if (this.deps.projectiles.wallBetween?.(entry.point, target.position))
        continue;
      this.deps.damage.deal(target.id, {
        source: entry.owner,
        weaponId: entry.def.id,
        amount: pull.crushDps * intervalS,
        tags: entry.def.tags,
        point: { ...target.position },
        dir: normalize(sub(entry.point, target.position)),
        distanceM: distance(entry.point, target.position),
        knockback: pull.knockback,
      });
    }
  }

  /** Zamyka aktywne osobliwości bez wybuchu (koniec sceny); kule sprząta `ProjectileSystem`. */
  dispose(): void {
    for (const entry of this.active.splice(0))
      if (entry.phase === 'pulling')
        this.deps.bus.emit('singularity_closed', {
          id: entry.id,
          point: { ...entry.point },
        });
  }
}
