import type { GameContext } from '../core/context';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import { Health } from '../combat/damage';
import { Stats } from '../core/stats';
import { EnemyBody } from './enemyBody';
import { deathDirection, deathDuration, heldDeath } from './enemyDeath';
import { turnToward, updateBodyPose } from './locomotion';
import { clearWorld, RouteNudge } from './tactics';
import type { EnemyDefinition } from './enemySchema';
import { chestOf } from './medicHeal';
import { pickFollowAnchor, pickShieldTarget } from './supportPick';
import type {
  AllyView,
  Enemy,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
  SupportSnapshot,
} from './types';

const epsilon = 1e-6;

/**
 * Wróg wsparcia (B-Z15): trzyma się z tyłu za frontem i robi jedno z czterech: tarcza na sojuszniku
 * (Osłaniacz), aura (Sygnalista), przyzwanie dronów (Wzywacz), rozkładanie wieżyczki (Inżynier).
 * Zasady wspólne: ucieka od gracza bliżej niż `support.panicRangeM`, nie atakuje wprost, nie ma
 * pocisków. Tarcze i aury żyją w `SupportHub` i znikają ze śmiercią źródła.
 */
export class Supporter implements Enemy {
  readonly id: number;
  readonly stats: Stats;
  readonly current: EnemySnapshot;
  previous: EnemySnapshot;
  removed = false;
  moveGoal?: Vec3;
  moveGoalFinal?: boolean;
  private readonly nudge = new RouteNudge();
  routeToPlayer?: boolean;
  private readonly body: EnemyBody;
  private readonly off: (() => void)[];
  private readonly rng;
  // Osłaniacz
  private shieldCooldownS = 0;
  private castS = 0;
  private castTarget: EntityId | null = null;
  private hadShield = false;
  // Wzywacz
  private summonTimerS: number;
  private summonProgressS = -1;
  private readonly minions: Enemy[] = [];
  // Inżynier
  private turret: Enemy | null = null;
  private turretCooldownS = 0;
  private plan: 'none' | 'cover' | 'deploy' = 'none';
  private coverGoal?: Vec3;
  private coverSearchS = 0;
  private deployS = 0;
  private deployTaken = 0;
  private deployAt?: Vec3;
  private stunS = 0;

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'tuning' | 'rng'>,
    private readonly deps: EnemyDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    this.id = deps.entities.create('support', 'enemy');
    this.rng = ctx.rng.fork('support');
    this.summonTimerS = definition.summonAllies?.firstDelayS ?? 0;
    this.stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.moveSpeed,
      damage: definition.damage,
    });
    for (const mod of deps.spawnModifiers ?? []) this.stats.add(mod);
    deps.damage.register(
      this.id,
      new Health(() => this.stats.get('maxHealth')),
      { stats: this.stats },
    );
    this.body = new EnemyBody(
      deps,
      this.id,
      definition.body!,
      position,
      definition,
    );
    this.current = {
      position: { ...position },
      state: 'idle',
      stateTimeS: 0,
      yaw: 0,
      speed: 0,
      distance: 0,
    };
    this.previous = { ...this.current };
    this.off = [
      ctx.bus.on('enemy_killed', ({ id, dir, tags }) => {
        if (id !== this.id) return;
        this.body.disableCollision();
        this.deps.support?.release(this.id);
        this.cancelActivity();
        delete this.current.support;
        this.current.death = {
          dir: deathDirection(dir),
          durationS: deathDuration(tags, ctx.tuning.enemies, this.definition),
          ...heldDeath(ctx.bus, this.id),
        };
        this.change('dead');
      }),
      ctx.bus.on('damage_dealt', (e) => {
        if (e.target !== this.id) return;
        if (this.plan === 'deploy') this.deployTaken += e.amount;
        if (e.killed || !e.dir || e.knockback <= 0) return;
        this.body.knockback(
          e.dir,
          e.knockback * (1 - definition.knockbackResist),
          ctx.tuning.enemies,
          { source: e.source, tags: e.tags },
        );
        if (e.knockback >= ctx.tuning.enemies.stunKnockback) {
          this.cancelActivity();
          this.change('stunned');
        }
      }),
    ];
  }

  private change(state: EnemyState): void {
    if (this.current.state !== state) {
      this.current.state = state;
      this.current.stateTimeS = 0;
    }
  }

  /** Przerywa zapowiedzi i stawianie (ogłuszenie, śmierć). */
  private cancelActivity(): void {
    this.castS = 0;
    this.castTarget = null;
    this.summonProgressS = -1;
    this.plan = 'none';
    this.deployS = 0;
    this.deployTaken = 0;
    this.coverGoal = undefined;
    this.deployAt = undefined;
  }

  /** Żywi przyzwani wrogowie tego Wzywacza. */
  private aliveMinions(): number {
    for (let i = this.minions.length - 1; i >= 0; i--) {
      const m = this.minions[i]!;
      if (m.removed || m.current.state === 'dead') this.minions.splice(i, 1);
    }
    return this.minions.length;
  }

  private turretAlive(): boolean {
    const t = this.turret;
    if (!t) return false;
    if (t.removed || t.current.state === 'dead') {
      this.turret = null;
      this.turretCooldownS = this.definition.deployTurret?.cooldownS ?? 0;
      return false;
    }
    return true;
  }

  /** Punkt za osłoną przed graczem (niewidoczny z jego pozycji), do którego dojdzie Inżynier. */
  private findCover(target: Vec3): Vec3 | undefined {
    const here = this.current.position,
      t = this.ctx.tuning.enemies,
      eye = { ...here, y: here.y + this.definition.muzzle!.y };
    const offset = this.rng.float(0, Math.PI * 2);
    for (let i = 0; i < t.coverSamples; i++) {
      const angle = offset + (2 * Math.PI * i) / t.coverSamples;
      const point = {
        x: eye.x + t.coverRadiusM * Math.sin(angle),
        y: eye.y,
        z: eye.z + t.coverRadiusM * Math.cos(angle),
      };
      if (
        clearWorld(this.deps, eye, point) &&
        !clearWorld(this.deps, point, target) &&
        !clearWorld(this.deps, point, {
          ...point,
          y: here.y - t.coverGroundProbeM,
        })
      )
        return { x: point.x, y: here.y, z: point.z };
    }
    return undefined;
  }

  private publish(support: SupportSnapshot | undefined): void {
    if (support) this.current.support = support;
    else delete this.current.support;
  }

  moveTo(feet: Vec3): void {
    this.body.teleport(feet);
  }

  step(dt: number): void {
    const s = this.current,
      d = this.definition,
      sup = d.support!;
    this.previous = { ...s, position: { ...s.position } };
    if (this.removed || !(dt > 0)) return;
    s.stateTimeS += dt;
    delete s.targetDistanceM;
    if (s.supportActionS !== undefined) {
      s.supportActionS += dt;
      if (s.supportActionS >= d.swingActiveS + d.recoveryS)
        delete s.supportActionS;
    }
    if (s.state === 'dead') {
      if (
        s.stateTimeS >=
        Math.max(
          this.ctx.tuning.enemies.corpseS,
          s.death ? s.death.durationS + dt : 0,
        )
      )
        this.dispose();
      return;
    }
    this.shieldCooldownS = Math.max(0, this.shieldCooldownS - dt);
    this.turretCooldownS = Math.max(0, this.turretCooldownS - dt);
    const allies = this.deps.allies?.() ?? [];
    const hub = this.deps.support;
    const origin = { ...s.position, y: s.position.y + d.muzzle!.y };
    const support: SupportSnapshot = {};

    // Aura jest bierna: działa także, gdy wróg jest ogłuszony albo nie widzi gracza.
    if (d.aura && hub)
      support.aura = {
        radiusM: d.aura.radiusM,
        targets: hub.tickAura(this.id, d.aura, s.position, allies),
      };

    const stunned =
      this.deps.statuses?.has(this.id, 'stunned') ||
      (s.state === 'stunned' && s.stateTimeS < d.stunOnHeavyS + this.stunS);
    const target = this.deps.getTarget();
    let vx = 0,
      vz = 0;
    let lookAt: Vec3 | undefined;
    if (stunned) {
      this.cancelActivity();
      this.change('stunned');
    } else if (!target) {
      this.cancelActivity();
      this.change('idle');
    } else {
      if (s.state === 'stunned') {
        this.change('idle');
        this.stunS = 0;
      }
      const dx = target.position.x - s.position.x,
        dz = target.position.z - s.position.z;
      const range = Math.hypot(dx, dz);
      const sight =
        !target.guessed && clearWorld(this.deps, origin, target.position);
      s.targetDistanceM = sight ? range : undefined;
      const near = d.preferredRange! - d.rangeTolerance!,
        far = d.preferredRange! + d.rangeTolerance!;
      let busy = false;
      let halted = false;
      let goal: Vec3 | undefined;
      const panic = range < sup.panicRangeM;
      if (panic) this.cancelActivity();

      // --- Osłaniacz
      if (d.shieldAlly?.variant === 'bubble' && hub) {
        const shield = hub.shieldBy(this.id);
        if (shield) {
          this.hadShield = true;
          const ally = allies.find((a) => a.id === shield.targetId);
          if (
            ally &&
            Math.hypot(
              ally.position.x - s.position.x,
              ally.position.z - s.position.z,
            ) <=
              d.shieldAlly.rangeM * 1.5
          )
            support.shield = {
              target: ally.id,
              to: chestOf(ally),
              feet: { ...ally.position },
              hp: shield.hp,
              maxHp: shield.maxHp,
            };
          else if (!ally) hub.dropShield(this.id, 'targetDied');
          else hub.dropShield(this.id, 'outOfRange');
        } else if (this.hadShield) {
          // Tarcza wyczerpana albo chroniony wróg zginął: odnowienie.
          this.hadShield = false;
          this.shieldCooldownS = d.shieldAlly.cooldownS;
        }
        if (!shield && !panic) {
          if (this.castTarget !== null) {
            const ally = allies.find((a) => a.id === this.castTarget);
            if (
              !ally ||
              hub.shieldOn(ally.id) ||
              Math.hypot(
                ally.position.x - s.position.x,
                ally.position.z - s.position.z,
              ) >
                d.shieldAlly.rangeM * 1.3
            )
              this.cancelActivity();
            else {
              this.castS += dt;
              busy = true;
              lookAt = chestOf(ally);
              support.shield = {
                target: ally.id,
                to: chestOf(ally),
                feet: { ...ally.position },
                hp: 0,
                maxHp: d.shieldAlly.shieldHp,
              };
              if (this.castS >= d.telegraphS) {
                hub.grantShield(this.id, ally.id, d.shieldAlly.shieldHp);
                this.hadShield = true;
                this.castS = 0;
                this.castTarget = null;
                busy = false;
              }
            }
          } else if (this.shieldCooldownS <= 0) {
            const pick = pickShieldTarget(
              { id: this.id, defId: d.id },
              origin,
              allies,
              d.shieldAlly,
              (id) => !!hub.shieldOn(id),
            );
            if (pick) {
              this.castTarget = pick.id;
              this.castS = 0;
              busy = true;
              this.ctx.bus.emit('enemy_telegraph', {
                id: this.id,
                kind: 'shield',
                durationS: d.telegraphS,
              });
            }
          }
        }
      }

      // --- Wzywacz
      const summon = d.summonAllies;
      if (summon && this.deps.spawnEnemy) {
        if (this.summonProgressS >= 0) {
          this.summonProgressS += dt;
          busy = true;
          lookAt = target.position;
          support.summon = {
            progress: Math.min(1, this.summonProgressS / summon.telegraphS),
          };
          if (this.summonProgressS >= summon.telegraphS) {
            this.summonNow(summon);
            s.supportActionS = 0;
            this.summonProgressS = -1;
            this.summonTimerS = summon.intervalS;
            busy = false;
            delete support.summon;
          }
        } else {
          this.summonTimerS = Math.max(0, this.summonTimerS - dt);
          if (
            !panic &&
            this.summonTimerS <= 0 &&
            this.aliveMinions() < summon.maxAlive
          ) {
            this.summonProgressS = 0;
            busy = true;
            this.ctx.bus.emit('enemy_telegraph', {
              id: this.id,
              kind: 'summon',
              durationS: summon.telegraphS,
            });
          }
        }
      }

      // --- Inżynier
      const deploy = d.deployTurret;
      if (deploy && !panic) {
        const turretUp = this.turretAlive();
        if (this.plan === 'none') {
          if (
            !turretUp &&
            this.turretCooldownS <= 0 &&
            sight &&
            range >= deploy.minRangeM &&
            range <= deploy.maxRangeM
          ) {
            this.coverGoal = this.findCover(target.position);
            this.coverSearchS = 0;
            this.plan = this.coverGoal ? 'cover' : 'deploy';
            this.deployS = 0;
            this.deployTaken = 0;
          }
        }
        if (this.plan === 'cover' && this.coverGoal) {
          this.coverSearchS += dt;
          const gap = Math.hypot(
            this.coverGoal.x - s.position.x,
            this.coverGoal.z - s.position.z,
          );
          if (
            gap < this.ctx.tuning.enemies.tacticArrivalM ||
            this.coverSearchS >= deploy.coverTimeoutS
          ) {
            this.plan = 'deploy';
            this.deployS = 0;
            this.deployTaken = 0;
          } else goal = this.coverGoal;
        }
        if (this.plan === 'deploy') {
          busy = true;
          lookAt = target.position;
          if (this.deployAt === undefined)
            this.deployAt = this.turretSpot(target.position, deploy);
          if (
            this.deployTaken >=
            deploy.interruptDamageFrac * this.stats.get('maxHealth')
          ) {
            // Za dużo obrażeń: postęp przepada, krótkie ogłuszenie, potem od zera.
            this.plan = 'none';
            this.deployS = 0;
            this.deployTaken = 0;
            this.deployAt = undefined;
            this.stunS = deploy.interruptStunS - d.stunOnHeavyS;
            this.change('stunned');
            this.ctx.bus.emit('enemy_stunned', {
              id: this.id,
              durationS: deploy.interruptStunS,
            });
            busy = false;
            halted = true;
          } else {
            if (this.deployS === 0)
              this.ctx.bus.emit('enemy_telegraph', {
                id: this.id,
                kind: 'deploy',
                durationS: deploy.deployS,
              });
            this.deployS += dt;
            support.deploy = {
              progress: Math.min(1, this.deployS / deploy.deployS),
              at: this.deployAt,
            };
            if (this.deployS >= deploy.deployS) {
              this.turret =
                this.deps.spawnEnemy?.(deploy.turretId, this.deployAt) ?? null;
              this.plan = 'none';
              this.deployS = 0;
              this.deployTaken = 0;
              this.deployAt = undefined;
              busy = false;
              delete support.deploy;
            }
          }
        }
      }

      // --- Ruch: z tyłu za frontem, z dala od gracza.
      s.yaw = turnToward(
        s.yaw,
        lookAt
          ? Math.atan2(lookAt.x - s.position.x, lookAt.z - s.position.z)
          : Math.atan2(dx, dz),
        d.turnRateDegS,
        dt,
      );
      if (halted) {
        // Przerwane stawianie: stoi ogłuszony, następna próba od zera po ogłuszeniu.
      } else if (busy) this.change('telegraph');
      else {
        if (!goal) {
          const length = range || 1;
          if (sight && range < near) {
            goal = {
              x: s.position.x - (range ? dx / length : Math.sin(s.yaw)) * near,
              y: s.position.y,
              z: s.position.z - (range ? dz / length : Math.cos(s.yaw)) * near,
            };
          } else {
            const anchor = pickFollowAnchor(
              { id: this.id, defId: d.id },
              s.position,
              allies,
            );
            const desired = anchor
              ? this.behind(anchor, target.position, sup.followM)
              : undefined;
            if (
              desired &&
              Math.hypot(desired.x - s.position.x, desired.z - s.position.z) >
                this.ctx.tuning.enemies.tacticArrivalM
            )
              // Sojusznik za ścianą: trasa do gracza prowadzi tam, gdzie idzie front.
              goal = clearWorld(this.deps, origin, { ...desired, y: origin.y })
                ? desired
                : (this.moveGoal ?? desired);
            else if (!anchor && (range > far || !sight))
              goal = this.moveGoal ?? target.position;
          }
        }
        if (goal) {
          this.change('reposition');
          const x = goal.x - s.position.x,
            z = goal.z - s.position.z,
            len = Math.hypot(x, z);
          if (len > epsilon) {
            const speed = Math.min(this.stats.get('moveSpeed'), len / dt);
            const straight = Math.atan2(x, z);
            const heading =
              goal === this.moveGoal
                ? this.nudge.heading(
                    straight,
                    dt,
                    s.position,
                    this.stats.get('moveSpeed'),
                    this.ctx.tuning.enemies.nudge,
                  )
                : straight;
            vx = Math.sin(heading) * speed;
            vz = Math.cos(heading) * speed;
          }
        } else this.change('cooldown');
      }
    }
    this.publish(
      support.shield || support.aura || support.summon || support.deploy
        ? support
        : undefined,
    );
    const move = this.body.move(dt, vx, vz, this.ctx.tuning);
    if (move.distance > 0)
      s.heading = Math.atan2(
        move.position.x - s.position.x,
        move.position.z - s.position.z,
      );
    s.position = move.position;
    s.speed = move.distance / dt;
    s.distance += move.distance;
    this.body.updatePose(s);
    updateBodyPose(
      this.previous,
      s,
      d.turnRateDegS,
      dt,
      this.ctx.tuning.enemies,
    );
  }

  /** Punkt `followM` za sojusznikiem, liczony od gracza. */
  private behind(anchor: AllyView, player: Vec3, followM: number): Vec3 {
    const x = anchor.position.x - player.x,
      z = anchor.position.z - player.z;
    const length = Math.hypot(x, z) || 1;
    return {
      x: anchor.position.x + (x / length) * followM,
      y: anchor.position.y,
      z: anchor.position.z + (z / length) * followM,
    };
  }

  /** Miejsce wieżyczki: `placeAheadM` od Inżyniera w stronę gracza, jeśli wolne, inaczej pod nim. */
  private turretSpot(
    target: Vec3,
    deploy: NonNullable<EnemyDefinition['deployTurret']>,
  ): Vec3 {
    const s = this.current.position;
    const dx = target.x - s.x,
      dz = target.z - s.z;
    const length = Math.hypot(dx, dz) || 1;
    const lift = this.definition.muzzle!.y;
    const spot = {
      x: s.x + (dx / length) * deploy.placeAheadM,
      y: s.y,
      z: s.z + (dz / length) * deploy.placeAheadM,
    };
    return clearWorld(
      this.deps,
      { ...s, y: s.y + lift },
      { ...spot, y: s.y + lift },
    )
      ? spot
      : { ...s };
  }

  private summonNow(
    summon: NonNullable<EnemyDefinition['summonAllies']>,
  ): void {
    const free = summon.maxAlive - this.aliveMinions();
    const count = Math.min(summon.count, free);
    const origin = this.current.position;
    const start = this.rng.float(0, Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const angle = start + (i * Math.PI * 2) / Math.max(1, count);
      const y = origin.y + summon.heightM;
      const side = {
        x: origin.x + Math.sin(angle) * summon.radiusM,
        y,
        z: origin.z + Math.cos(angle) * summon.radiusM,
      };
      const above = { x: origin.x, y, z: origin.z };
      // Przy ścianie punkt z okręgu wypadałby w murze albo w sąsiednim pokoju.
      const unit = this.deps.spawnEnemy!(
        summon.enemyId,
        clearWorld(this.deps, above, side) ? side : above,
      );
      this.minions.push(unit);
      this.ctx.bus.emit('enemy_summoned', {
        id: unit.id,
        sourceId: this.id,
        enemyId: summon.enemyId,
      });
    }
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    for (const off of this.off) off();
    this.deps.support?.release(this.id);
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.body.dispose();
  }
}
