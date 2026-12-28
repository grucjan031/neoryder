import {
  cloneMove,
  inChargePath,
  leapLanding,
  leapPosition,
} from './assaulterMoves';
import type { EnemyMoveState } from './assaulterMoves';
import { ChimeraBehavior } from './chimera';
import {
  footsteps,
  newCloakState,
  shadeVisible,
  snapshotOf,
  tickCloak,
} from './cloak';
import type { CloakState } from './cloak';
import { pickLanding, playerForward, playerLooksAt } from './blink';
import { Flight } from './flight';
import {
  aimOffsetDeg,
  inWaveBand,
  pickDodgeDir,
  pickHatch,
} from './reachMoves';
import { deathDirection, deathDuration, heldDeath } from './enemyDeath';
import { AbsorbTank } from './absorb';
import { detonateBlast } from './explosion';
import { inNullZone } from './nullZone';
import type { BlastTarget } from './explosion';
import { arrivalSpeed, turnToward, updateBodyPose } from './locomotion';
import type { GrabTarget } from '../combat/powers/grabTypes';
import { Cuboid } from '@dimforge/rapier3d-compat';
import {
  FRIENDLY_FIRE_TAG,
  Health,
  Hitbox,
  PIERCE_BLOCK_TAG,
  queryHurtboxes,
} from '../combat/damage';
import type { DamageInfo } from '../combat/damage';
import { STUNNED } from '../combat/status/statusSystem';
import type { GameContext } from '../core/context';
import type { GameEvents } from '../core/events';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { CollisionGroup, interactionGroups } from '../physics';
import type { EnemyDefinition } from './enemySchema';
import { EnemyBody } from './enemyBody';
import { resolveWallSlam } from './enemyWallImpact';
import { canKnockDown, knockdownFrame, stunDuration } from './enemyKnockdown';
import { clearWorld, playerThreatens } from './tactics';
import { attackRate } from './supportAura';
import { physicsArena } from './lindPatterns';
import type { LindArena } from './lindPatterns';
import type {
  Enemy,
  EnemyCarry,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
} from './types';

const copy = (s: EnemySnapshot): EnemySnapshot => ({
  ...s,
  position: { ...s.position },
  ...(s.move ? { move: cloneMove(s.move)! } : {}),
});
// Rapier przechowuje pozycje w float32.
const epsilon = 1e-6;

/** Pozycja spawnu i snapshotów oznacza stopy; świat krokuje właściciel managera. */
export class Assaulter implements Enemy {
  readonly id: number;
  readonly stats: Stats;
  previous: EnemySnapshot;
  current: EnemySnapshot;
  removed = false;
  moveGoal?: Vec3;
  moveGoalFinal?: boolean;
  routeToPlayer?: boolean;
  tacticalGoal?: Vec3;
  orders?: Enemy['orders'];
  private tacticS = 0;
  private flanking = false;
  private tacticRetryS = 0;
  private carry: EnemyCarry | null = null;
  private readonly body: EnemyBody;
  private readonly off: (() => void)[] = [];
  private readonly geometry;
  private readonly rng;
  private readonly chimera?: ChimeraBehavior;
  private cooldown = 0;
  private stunS = 0;
  private shieldDownS = 0;
  private parryCooldownS = 0;
  private probeS = 0;
  private avoid = 0;
  private hitbox?: Hitbox;
  /** Token ataku wręcz od dyrektora (F2-12). */
  private token = false;
  /** B-Z11: odnowienie mechaniki specjalnej (doskok, szarża) i flagi pomocnicze kroku. */
  private moveCooldownS = 0;
  private detonated = false;
  private moveVelocity: { x: number; z: number } | null = null;
  /** B-Z17: kamuflaż Cienia, odnowienie teleportu Mignięcia i jego przezroczystość. */
  private cloakState?: CloakState;
  private blinkCooldownS = 0;
  private blinkAlpha = 1;
  private airPosition: Vec3 | null = null;
  /** Odrzut gracza po trafieniu szarżą: ten sam mechanizm przesuwania co `push` bossa Linda. */
  private push: {
    id: number;
    velocity: { x: number; z: number };
    remaining: number;
  } | null = null;
  private pushArena?: LindArena;
  /** B-Z19: hak Łańcuchowca i obrażenia zebrane w zapowiedzi rzutu. */
  private hook: Flight | null = null;
  private hookTaken = 0;
  /** B-Z19: Mnich — jak długo celownik gracza leży na wrogu i czy padł strzał w jego stronę. */
  private dodgeAimS = 0;
  private dodgeShot = false;
  /** B-Z19: Szczur — czas bez kontaktu, czy już wyszedł z włazu i pauza po nieudanym wyborze punktu. */
  private contactS = 0;
  private burrowSeen = false;
  private burrowRetryS = 0;
  private waveHit = false;
  /** B-Z20: zbiornik Pochłaniacza (guard w DamageSystem) i rozpad Matki roju po śmierci. */
  private absorbTank?: AbsorbTank;
  private absorbOff?: () => void;
  private splitPending = false;

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    private readonly deps: EnemyDependencies,
    public definition: EnemyDefinition,
    position: Vec3,
  ) {
    if (!definition.body) throw new Error('Szturmowiec wymaga danych body.');
    this.geometry = definition.body;
    this.id = deps.entities.create(definition.kind, 'enemy');
    // ctx.rng to strumień konkretnego spawnu (EnemyManager) — bez ID encji w etykiecie.
    this.rng = ctx.rng.fork('ai');
    if (definition.chimera)
      this.chimera = new ChimeraBehavior(
        definition.chimera,
        ctx.rng.fork('chimera'),
        this.geometry.headY,
      );
    this.stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.moveSpeed,
      damage: definition.damage,
    });
    for (const mod of deps.spawnModifiers ?? []) this.stats.add(mod);
    deps.damage.register(
      this.id,
      new Health(() => this.stats.get('maxHealth')),
      {
        stats: this.stats,
        ...(definition.shield || definition.parry
          ? { guard: (info: DamageInfo) => this.guard(info) }
          : {}),
        // Pod ziemią (zapowiedź włazu) Szczur nie przyjmuje obrażeń.
        ...(definition.burrow
          ? {
              invulnerable: () =>
                this.current.move?.kind === 'burrow' &&
                this.current.move.phase === 'gone',
            }
          : {}),
      },
    );
    if (definition.absorb) {
      const tank = new AbsorbTank(definition.absorb);
      this.absorbTank = tank;
      this.absorbOff = deps.damage.addGuard(this.id, (info) => {
        if (this.current.state === 'dead') return 1;
        const from = info.source;
        return tank.guard(
          info,
          from !== null && deps.entities.team(from) === 'player',
        );
      });
    }
    this.body = new EnemyBody(
      deps,
      this.id,
      this.geometry,
      position,
      definition,
    );
    this.current = {
      position: { ...position },
      yaw: 0,
      speed: 0,
      state: 'idle',
      stateTimeS: 0,
      distance: 0,
    };
    this.updateShield();
    this.previous = copy(this.current);
    if (definition.cloak) {
      this.cloakState = newCloakState();
      this.off.push(
        ctx.bus.on('damage_dealt', ({ target }) => {
          if (target === this.id && this.cloakState)
            this.cloakState.hitRevealS = definition.cloak!.hitRevealS;
        }),
      );
    }
    this.off.push(
      ctx.bus.on('damage_dealt', (event) => this.onReachDamage(event)),
      ctx.bus.on('weapon_fired', ({ owner }) => this.onShotFired(owner)),
    );
    this.off.push(
      ctx.bus.on('melee_swing', ({ attacker, stage }) => {
        const t = ctx.tuning.enemies;
        if (
          this.chimera ||
          stage !== 'heavy' ||
          attacker !== deps.getTarget()?.id ||
          !['idle', 'chase', 'telegraph'].includes(this.current.state) ||
          this.current.move ||
          this.current.controlled ||
          this.isStunned() ||
          !playerThreatens(
            deps,
            this.id,
            this.current.position,
            t.evadeRangeM,
            t.threatFacingDot,
          ) ||
          !this.rng.chance(deps.difficulty?.heavyDodgeChance ?? 0)
        )
          return;
        const target = deps.getTarget()!;
        const yaw = Math.atan2(
          this.current.position.x - target.position.x,
          this.current.position.z - target.position.z,
        );
        this.transition('chase');
        this.tacticalGoal = {
          x:
            this.current.position.x +
            Math.sin(yaw) * this.stats.get('moveSpeed') * t.evadeS,
          y: this.current.position.y,
          z:
            this.current.position.z +
            Math.cos(yaw) * this.stats.get('moveSpeed') * t.evadeS,
        };
        this.tacticS = t.evadeS;
        this.flanking = false;
      }),
      ctx.bus.on('damage_dealt', (event) => {
        if (
          event.target !== this.id ||
          this.current.state === 'dead' ||
          this.current.controlled ||
          event.killed
        )
          return;
        const target = deps.getTarget();
        const dir =
          event.dir ??
          (target?.id === event.source
            ? {
                x: this.current.position.x - target.position.x,
                y: 0,
                z: this.current.position.z - target.position.z,
              }
            : null);
        if (dir)
          this.body.knockback(
            dir,
            event.knockback * (1 - definition.knockbackResist),
            ctx.tuning.enemies,
            event,
          );
        const heavy = event.knockback >= ctx.tuning.enemies.stunKnockback;
        // Doskok w locie jest nie do przerwania; mocny cios przerywa zapowiedź i szarżę.
        if (
          (event.tags.includes(PIERCE_BLOCK_TAG) || heavy) &&
          !(
            this.current.move?.kind === 'leap' &&
            this.current.move.phase === 'air'
          )
        ) {
          this.transition('stunned');
          const length = dir ? Math.hypot(dir.x, dir.z) : 0;
          if (heavy && dir && length > 1e-6 && canKnockDown(definition))
            this.current.knockdown = { x: dir.x / length, z: dir.z / length };
          this.stunS = stunDuration(
            definition,
            this.current,
            ctx.tuning.enemies.knockdownStunS,
          );
          ctx.bus.emit('enemy_stunned', { id: this.id, durationS: this.stunS });
        }
      }),
      ctx.bus.on('melee_parried', ({ defender, attacker, perfect }) => {
        if (
          attacker !== this.id ||
          this.current.state === 'dead' ||
          this.current.controlled
        )
          return;
        const target = deps.getTarget();
        if (target?.id === defender)
          this.body.knockback(
            {
              x: this.current.position.x - target.position.x,
              y: 0,
              z: this.current.position.z - target.position.z,
            },
            ctx.tuning.melee.meleeParryKnockback *
              (1 - definition.knockbackResist),
            ctx.tuning.enemies,
            { source: defender, tags: [] },
          );
        this.stunS =
          ctx.tuning.melee.meleeParryStunS *
          (perfect ? ctx.tuning.melee.perfectParryStunMult : 1);
        this.transition('stunned');
        ctx.bus.emit('enemy_stunned', { id: this.id, durationS: this.stunS });
      }),
      ctx.bus.on('enemy_killed', ({ id, dir, tags }) => {
        if (id !== this.id || this.current.state === 'dead') return;
        // Kamikadze zabity w trakcie zapowiedzi wybucha w miejscu; zabity wcześniej pada bez wybuchu.
        if (this.current.move?.kind === 'fuse' && !this.detonated)
          this.explode();
        // Pochłaniacz zabity w trakcie oddawania ładunku wybucha; Matka roju rozpadnie się w pierwszym kroku po śmierci.
        if (this.current.move?.kind === 'release') this.releaseBlast();
        if (this.definition.splitOnDeath) this.splitPending = true;
        this.absorbOff?.();
        this.absorbOff = undefined;
        delete this.current.zone;
        this.body.disableCollision();
        this.current.death = {
          dir: deathDirection(dir),
          durationS: deathDuration(tags, ctx.tuning.enemies, this.definition),
          ...heldDeath(ctx.bus, this.id),
        };
        this.transition('dead');
      }),
    );
  }

  private isStunned(): boolean {
    return (
      this.current.state === 'stunned' ||
      (this.deps.statuses?.has(this.id, STUNNED) ?? false)
    );
  }

  private updateShield(): void {
    if (this.definition.shield)
      this.current.shieldUp =
        this.shieldDownS <= epsilon &&
        !this.isStunned() &&
        this.current.state !== 'dead' &&
        !this.current.controlled &&
        !this.deps.statuses?.has(this.id, 'overload');
  }

  private guard(info: DamageInfo): number {
    if (info.tags.includes('#execute')) return 1;
    // Zaskoczony strażnik nie paruje ciosu, którego nie widzi.
    if (
      this.deps.vulnerableToBlade &&
      info.tags.includes('#melee') &&
      this.deps.vulnerableToBlade(info.source)
    )
      return 1;
    const { shield, parry } = this.definition;
    const heavy = info.tags.includes(PIERCE_BLOCK_TAG);
    this.updateShield();
    if (shield && this.current.shieldUp && info.dir) {
      const length = Math.hypot(info.dir.x, info.dir.y, info.dir.z);
      const dot =
        -info.dir.x * Math.sin(this.current.yaw) -
        info.dir.z * Math.cos(this.current.yaw);
      const front =
        length > 0 &&
        dot / length + epsilon >= Math.cos((shield.arcDeg * Math.PI) / 360);
      if (front && heavy) {
        this.shieldDownS = shield.downS;
        this.updateShield();
      } else if (
        front &&
        info.tags.some((tag) => shield.blocksTags.includes(tag))
      ) {
        this.blocked(info);
        return 0;
      }
    }
    if (
      parry &&
      !this.current.controlled &&
      !heavy &&
      info.tags.includes('#melee') &&
      this.parryCooldownS <= epsilon &&
      !this.isStunned() &&
      (this.current.state === 'idle' || this.current.state === 'chase')
    ) {
      this.parryCooldownS = parry.cooldownS;
      const target = this.deps.getTarget();
      if (target) {
        const dx = target.position.x - this.current.position.x;
        const dz = target.position.z - this.current.position.z;
        if (
          Math.hypot(dx, dz) <= this.definition.attackRange + epsilon &&
          this.deps.attackGate?.(this.id, this.definition.telegraphS) !==
            false &&
          this.engage(
            Math.hypot(dx, dz),
            this.definition.flankDistanceM ?? this.definition.attackRange,
          )
        ) {
          this.current.yaw = Math.atan2(dx, dz);
          this.transition('telegraph');
        }
      }
      this.blocked(info);
      return 0;
    }
    return 1;
  }

  private blocked(info: DamageInfo): void {
    this.ctx.bus.emit('melee_blocked', {
      defender: this.id,
      attacker: info.source,
      amount: info.amount,
    });
  }

  resetCombat(): void {
    this.transition('idle');
  }

  private transition(state: EnemyState): void {
    const interrupted = this.current.move;
    this.current.finishedMove =
      state === 'recovery' || state === 'stunned'
        ? interrupted?.kind
        : undefined;
    if (interrupted) {
      this.current.move = undefined;
      this.airPosition = null;
      if (interrupted.kind === 'blink')
        this.blinkCooldownS = this.definition.blink?.cooldownS ?? 0;
      if (interrupted.kind !== 'fuse' && interrupted.kind !== 'blink')
        this.moveCooldownS = this.specialCooldownS();
      this.hook = null;
    }
    this.current.state = state;
    this.chimera?.transition(this.current, this.deps);
    this.current.stateTimeS = 0;
    delete this.current.knockdown;
    this.body.resetHurtboxes();
    this.hitbox = undefined;
    this.updateShield();
    // Token trzyma tylko zapowiedź i wymach; regeneracja po ciosie oddaje go następnemu.
    if (state !== 'telegraph' && state !== 'swing') this.releaseToken();
    if (state === 'telegraph')
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind: this.definition.attackTags?.includes(PIERCE_BLOCK_TAG)
          ? 'heavy'
          : 'swing',
        durationS: this.definition.telegraphS,
      });
    if (state === 'swing') this.deps.onAttackStart?.(this.id);
    if (state === 'swing')
      this.hitbox = new Hitbox({
        owner: this.id,
        team: 'enemy',
        damage: this.stats.get('damage'),
        tags: this.chimera?.friendlyStrike
          ? ['#melee', FRIENDLY_FIRE_TAG]
          : (this.definition.attackTags ?? ['#melee']),
        lifetimeS: this.definition.swingActiveS,
      });
    if (state === 'recovery')
      this.cooldown = this.definition.cooldownS / attackRate(this.stats);
  }

  /**
   * Dystans, z którego wolno zacząć zapowiedź zwykłego ciosu. Wypad liczy się z prędkością zbliżania
   * gracza: na szarżę wróg odpowiada wcześniej, zamiast czekać, aż gracz stanie przed nim.
   */
  private strikeRange(): number {
    const { lunge, attackRange } = this.definition;
    const target = this.deps.getTarget();
    if (!lunge || !target) return attackRange;
    const { x, z } = this.current.position;
    const dx = x - target.position.x,
      dz = z - target.position.z;
    const t = this.ctx.tuning.enemies.lunge;
    const v = target.velocity;
    const closing = v
      ? (v.x * dx + v.z * dz) / Math.max(Math.hypot(dx, dz), epsilon)
      : 0;
    return (
      lunge.rangeM +
      Math.min(t.anticipateM, Math.max(0, closing) * t.anticipateS)
    );
  }

  /** Wypad tylko po równym i wolnym odcinku: nie przez ścianę ani w górę schodów. */
  private lungeClear(target: Vec3): boolean {
    const { x, y, z } = this.current.position;
    const lift = this.geometry.centerY;
    return (
      Math.abs(target.y - (y + lift)) <= this.ctx.tuning.enemies.lunge.levelM &&
      clearWorld(this.deps, { x, y: y + lift, z }, { ...target, y: y + lift })
    );
  }

  /**
   * Gracz w zasięgu ciosu, choć trasa się nie kończy: stoi na stole, skrzyni albo barierce.
   * Bez tego mebel chronił go przed każdym atakiem wręcz.
   */
  private atHand(target: Vec3): boolean {
    const { x, y, z } = this.current.position;
    const chest = { x, y: y + this.geometry.centerY, z };
    return (
      Math.hypot(target.x - x, target.z - z) <= this.definition.attackRange &&
      Math.abs(target.y - chest.y) <=
        this.geometry.attackHalfHeight + this.ctx.tuning.enemies.reachUpM &&
      clearWorld(this.deps, chest, target)
    );
  }

  private releaseToken(): void {
    this.deps.director?.releaseToken(this.id);
    this.token = false;
  }

  /** Bez dyrektora zawsze true. Z dyrektorem: token prosi wróg w zasięgu krążenia + ciosu. */
  private engage(distance: number, flank: number, ready = false): boolean {
    if (this.current.shaken || this.orders?.moving) {
      this.releaseToken();
      return false;
    }
    if (
      this.chimera &&
      (this.chimera.friendlyStrike ||
        distance > this.definition.attackRange + epsilon ||
        this.cooldown > epsilon)
    ) {
      this.releaseToken();
      return true;
    }
    if (this.tacticalGoal) {
      this.releaseToken();
      return false;
    }
    const director = this.deps.director;
    if (!director) return true;
    // Gracz poza zasięgiem krążenia + ciosu albo cios się odnawia: token wraca do kolejki,
    // wróg wraca do slotu (po ataku odstępuje, zamiast blokować token na odnowieniu).
    if (
      distance > flank + this.definition.attackRange + epsilon ||
      this.cooldown > epsilon
    ) {
      this.releaseToken();
      return false;
    }
    this.token = director.requestToken(this.id, 'melee');
    if (this.token)
      this.token =
        director.requestGroupToken?.(
          this.id,
          ready && distance <= this.strikeRange() + epsilon,
        ) ?? this.token;
    return this.token;
  }

  /** Status 'stunned' (F2-02) działa jak ogłuszenie ciosem i trwa, dopóki trwa status. */
  private holdStun(): void {
    const remaining = this.deps.statuses?.remaining(this.id, STUNNED) ?? 0;
    if (!(remaining > 0)) return;
    if (this.current.state !== 'stunned') {
      this.transition('stunned');
      this.stunS = remaining;
      this.ctx.bus.emit('enemy_stunned', { id: this.id, durationS: remaining });
    } else
      this.stunS = Math.max(this.stunS, this.current.stateTimeS + remaining);
  }

  moveTo(feet: Vec3): void {
    this.body.teleport(feet);
  }

  syncControlled(): void {
    if (!this.removed && this.current.controlled)
      this.current.position = this.body.position();
  }

  grabTarget(): GrabTarget {
    return {
      id: this.id,
      body: this.body.body,
      enemy: true,
      controlled: this.current.controlled ?? false,
      grabbable: this.definition.grabbable ?? false,
      massKg: this.body.body.mass(),
      setControlled: (controlled) => {
        if (this.removed) return;
        this.current.controlled = controlled;
        this.deps.director?.releaseToken(this.id);
        this.token = false;
        this.body.clearMotion();
        this.current.position = this.body.position();
        if (this.current.state !== 'dead') {
          this.transition('idle');
          const remaining =
            this.deps.statuses?.remaining(this.id, STUNNED) ?? 0;
          if (!controlled && remaining > 0) {
            this.stunS = remaining;
            this.transition('stunned');
          }
        }
      },
    };
  }

  setCarry(carry: EnemyCarry | null): void {
    if (
      carry?.speedMultiplier === this.carry?.speedMultiplier &&
      carry?.defendRangeM === this.carry?.defendRangeM
    )
      return;
    this.carry = carry ? { ...carry } : null;
    this.stats.removeBySource('heistCarry');
    if (carry)
      this.stats.add({
        stat: 'moveSpeed',
        type: 'mult',
        value: carry.speedMultiplier,
        source: 'heistCarry',
      });
  }

  step(dt: number): void {
    if (this.removed) return;
    this.previous = copy(this.current);
    if (!(dt > 0)) return;
    const s = this.current;
    const d = this.definition;
    s.stateTimeS += dt;
    s.speed = 0;
    if (s.state === 'dead') {
      if (this.splitPending) this.split();
      if (this.cloakState && d.cloak)
        s.cloak = snapshotOf(1, 0, d.cloak.hiddenAlpha);
      if (d.burrow) s.cloak = snapshotOf(1, 0, 0.1);
      if (
        s.stateTimeS + epsilon >=
        Math.max(
          this.ctx.tuning.enemies.corpseS,
          s.death ? s.death.durationS + dt : 0,
        )
      )
        this.dispose();
      return;
    }
    if (s.controlled) {
      s.position = this.body.position();
      if (this.cloakState && d.cloak)
        s.cloak = snapshotOf(1, 0, d.cloak.hiddenAlpha);
      if (d.burrow) s.cloak = snapshotOf(1, 0, 0.1);
      return;
    }
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.moveCooldownS = Math.max(0, this.moveCooldownS - dt);
    this.blinkCooldownS = Math.max(0, this.blinkCooldownS - dt);
    this.resetStepMotion();
    this.tickPush(dt);
    this.tacticS = Math.max(0, this.tacticS - dt);
    this.tacticRetryS = Math.max(0, this.tacticRetryS - dt);
    if (
      this.tacticalGoal &&
      (this.tacticS <= epsilon ||
        Math.hypot(
          this.tacticalGoal.x - s.position.x,
          this.tacticalGoal.z - s.position.z,
        ) <= this.ctx.tuning.enemies.tacticArrivalM)
    )
      this.tacticalGoal = undefined;
    this.shieldDownS = Math.max(0, this.shieldDownS - dt);
    this.parryCooldownS = Math.max(0, this.parryCooldownS - dt);
    this.holdStun();
    this.updateShield();
    this.stepZones(dt);
    const previousMode = s.chimeraMode;
    this.chimera?.tick(dt, s, this.deps);
    if (d.chimera && previousMode !== s.chimeraMode)
      this.stats.setBase(
        'moveSpeed',
        s.chimeraMode === 'sprint' ? d.chimera.sprintSpeed : d.moveSpeed,
      );
    const lost = s.chimeraMode === 'lost';
    const target = lost
      ? null
      : this.chimera
        ? this.chimera.target(this.deps)
        : this.deps.getTarget();
    const march = this.orders?.moving
      ? this.moveGoal
      : !lost &&
          !this.chimera?.friendlyStrike &&
          this.moveGoal &&
          (!target ||
            (this.routeToPlayer &&
              (target.guessed ||
                (this.moveGoalFinal === false &&
                  !this.atHand(target.position)))) ||
            Math.hypot(
              target.position.x - s.position.x,
              target.position.z - s.position.z,
            ) >
              (this.carry?.defendRangeM ??
                this.ctx.tuning.modes.conquest.detectRangeM))
        ? this.moveGoal
        : undefined;
    const dx = target ? target.position.x - s.position.x : 0;
    const dz = target ? target.position.z - s.position.z : 0;
    const distance = Math.hypot(dx, dz);
    s.targetDistanceM = target && !target.guessed ? distance : undefined;
    const flank = d.flankDistanceM ?? d.attackRange;
    if (
      !this.chimera &&
      !march &&
      !s.role &&
      !s.shaken &&
      target &&
      !this.tacticalGoal &&
      this.tacticRetryS <= epsilon &&
      ['idle', 'chase'].includes(s.state)
    )
      this.tryFlank(target.position, flank);
    if (target && !this.chimera) this.watchReach(dt, target, distance);
    let engaged = true;
    if (s.state === 'stunned') {
      if (s.stateTimeS + epsilon >= this.stunS)
        this.transition(target ? 'chase' : 'idle');
    } else if (s.move) {
      this.stepMove(dt, target, distance, dx, dz);
      if ((s.state as EnemyState) === 'dead') return;
    } else if (march && this.carry) {
      this.releaseToken();
      if (s.state !== 'chase') this.transition('chase');
    } else if (s.state === 'telegraph') {
      if (s.stateTimeS + epsilon >= d.telegraphS) this.transition('swing');
    } else if (s.state === 'swing') {
      if (s.stateTimeS + epsilon >= d.swingActiveS) this.transition('recovery');
    } else if (s.state === 'recovery') {
      if (s.stateTimeS + epsilon >= d.recoveryS)
        this.transition(target ? 'chase' : 'idle');
    } else if (march || s.shaken) {
      this.releaseToken();
      if (s.state !== 'chase') this.transition('chase');
      engaged = false;
    } else if (!target) {
      if (!this.chimera || s.state !== 'idle') this.transition('idle');
    } else {
      if (s.state === 'idle') this.transition('chase');
      const yaw = Math.atan2(dx, dz);
      const delta = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
      const turn = ((d.turnRateDegS * Math.PI) / 180) * dt;
      s.yaw += Math.max(-turn, Math.min(turn, delta));
      const special =
        d.explode ||
        d.leap ||
        d.charge ||
        d.blink ||
        d.pull ||
        d.shockwave ||
        d.throw
          ? this.tryStartMove(distance, Math.abs(delta) <= turn + epsilon)
          : 'no';
      if (special === 'no')
        engaged = this.engage(
          distance,
          flank,
          Math.abs(delta) <= turn + epsilon,
        );
      else engaged = special === 'started';
      if (
        !s.move &&
        engaged &&
        distance <= this.strikeRange() + epsilon &&
        this.cooldown <= epsilon &&
        Math.abs(delta) <= turn + epsilon &&
        (distance <= d.attackRange + epsilon ||
          this.lungeClear(target.position)) &&
        this.deps.attackGate?.(this.id, d.telegraphS) !== false
      )
        this.transition('telegraph');
    }
    const braking =
      this.ctx.tuning.enemies.brakingMps2 * (d.body?.locomotionScale ?? 1);
    let vx = 0;
    let vz = 0;
    let heading: number | null = null;
    let speed = 0;
    if (s.move) {
      if (this.moveVelocity) {
        vx = this.moveVelocity.x;
        vz = this.moveVelocity.z;
      }
    } else if (
      d.lunge &&
      target &&
      (s.state === 'telegraph' || s.state === 'swing')
    ) {
      const { approachScale, trackDegS, lockS, speedMS } = d.lunge;
      const winding = s.state === 'telegraph';
      if (winding && s.stateTimeS < d.telegraphS - lockS)
        s.yaw = turnToward(s.yaw, Math.atan2(dx, dz), trackDegS, dt);
      const gap =
        distance - d.attackRange * this.ctx.tuning.enemies.lunge.stopFrac;
      if (gap > 0) {
        const v = Math.min(
          winding ? this.stats.get('moveSpeed') * approachScale : speedMS,
          gap / dt,
        );
        vx = Math.sin(s.yaw) * v;
        vz = Math.cos(s.yaw) * v;
      }
    } else if (march && s.state === 'chase') {
      const gx = march.x - s.position.x,
        gz = march.z - s.position.z;
      const gap = Math.hypot(gx, gz);
      const final = this.moveGoalFinal !== false;
      if (
        gap >
        (final
          ? this.orders?.moving
            ? this.ctx.tuning.enemies.tacticArrivalM
            : this.ctx.tuning.modes.conquest.goalStopM
          : epsilon)
      ) {
        heading = Math.atan2(gx, gz);
        s.yaw = turnToward(s.yaw, heading, d.turnRateDegS, dt);
        speed = final ? arrivalSpeed(gap, braking, dt) : Infinity;
      }
    } else if (s.state === 'chase' && target) {
      if (this.tacticalGoal) {
        let goal = this.tacticalGoal;
        if (this.flanking) {
          this.deps.director?.slot(this.id, 'melee', flank);
          const angle = Math.atan2(
            s.position.x - target.position.x,
            s.position.z - target.position.z,
          );
          const end = Math.atan2(
            goal.x - target.position.x,
            goal.z - target.position.z,
          );
          const delta = Math.atan2(
            Math.sin(end - angle),
            Math.cos(end - angle),
          );
          // Cel flanki podąża za graczem: przybycie liczymy względem bieżącego punktu.
          this.tacticalGoal = {
            x: target.position.x + Math.sin(end) * flank,
            y: goal.y,
            z: target.position.z + Math.cos(end) * flank,
          };
          const limit =
            (this.ctx.tuning.enemies.flankArcStepDeg * Math.PI) / 180;
          const next = angle + Math.max(-limit, Math.min(limit, delta));
          goal = {
            x: target.position.x + Math.sin(next) * flank,
            y: goal.y,
            z: target.position.z + Math.cos(next) * flank,
          };
        }
        heading = Math.atan2(goal.x - s.position.x, goal.z - s.position.z);
        speed = arrivalSpeed(
          Math.hypot(goal.x - s.position.x, goal.z - s.position.z),
          braking,
          dt,
        );
      } else if (engaged) {
        if (distance > d.attackRange) {
          heading = s.yaw;
          speed = arrivalSpeed(distance - d.attackRange, braking, dt);
        }
      } else if (
        distance > d.attackRange + epsilon ||
        !this.deps.difficulty?.groupAttack
      ) {
        // Bez tokenu: krążenie w slocie dyrektora, twarzą do celu.
        const goal = this.deps.director?.slot(this.id, 'melee', flank) ?? {
          x: target.position.x - (dx / Math.max(distance, epsilon)) * flank,
          z: target.position.z - (dz / Math.max(distance, epsilon)) * flank,
        };
        const gx = goal.x - s.position.x;
        const gz = goal.z - s.position.z;
        const gap = Math.hypot(gx, gz);
        if (gap > epsilon) {
          heading = Math.atan2(gx, gz);
          speed = arrivalSpeed(gap, braking, dt);
        }
      }
    }
    if (heading !== null) {
      this.probeS -= dt;
      if (this.probeS <= 0) {
        const hit = this.body.wallAhead(
          heading,
          this.ctx.tuning.enemies.wallProbe,
        );
        this.avoid = hit ? (this.rng.chance(0.5) ? 1 : -1) : 0;
        this.probeS =
          this.ctx.tuning.enemies.wallProbe / this.stats.get('moveSpeed') +
          this.rng.float(0, d.repathJitter);
      }
      const yaw =
        march && this.orders?.moving && this.moveGoalFinal === false
          ? heading
          : heading + (this.avoid * Math.PI) / 2;
      const v = Math.min(this.stats.get('moveSpeed'), speed);
      vx = Math.sin(yaw) * v;
      vz = Math.cos(yaw) * v;
    }
    for (const neighbor of this.deps.getLocalNeighbors?.() ??
      this.deps.getNeighbors?.() ??
      []) {
      if (neighbor.id === this.id || neighbor.current.state === 'dead')
        continue;
      let x = s.position.x - neighbor.current.position.x;
      let z = s.position.z - neighbor.current.position.z;
      const length = Math.hypot(x, z);
      const radius = this.ctx.tuning.enemies.separationRadius;
      if (length >= radius) continue;
      if (length <= epsilon) {
        x = this.id < neighbor.id ? -1 : 1;
        z = 0;
      } else {
        x /= length;
        z /= length;
      }
      const strength =
        ((radius - length) / radius) * this.stats.get('moveSpeed');
      vx += x * strength;
      vz += z * strength;
    }
    const air = this.airPosition;
    let movement: ReturnType<EnemyBody['move']>;
    if (air) {
      // Lot doskoku: położenie z paraboli, bez kontrolera postaci (kolizje sprawdzono przy wybiciu).
      movement = {
        position: air,
        distance: Math.hypot(air.x - s.position.x, air.z - s.position.z),
        wallSlam: null,
      };
      this.body.teleport(air);
    } else movement = this.body.move(dt, vx, vz, this.ctx.tuning);
    if (movement.distance > 0)
      s.heading = Math.atan2(
        movement.position.x - s.position.x,
        movement.position.z - s.position.z,
      );
    s.position = movement.position;
    s.speed = movement.distance / dt;
    s.distance += movement.distance;
    this.publishCloak(dt, movement.distance);
    if (s.move?.kind === 'charge' && s.move.phase === 'run') {
      this.afterChargeStep(movement.distance, dt);
      if (this.deps.damage.health(this.id)?.dead) return;
    }
    const knockdownTuning = this.ctx.tuning.vfx.enemyKnockdown;
    this.body.updateKnockdown(
      s,
      knockdownFrame(
        d,
        s,
        knockdownTuning,
        this.ctx.tuning.enemies.knockdownStunS,
      ),
      knockdownTuning,
    );
    if (movement.wallSlam) {
      const extra = this.ctx.tuning.enemies.wallSlamExtraStunS;
      if (extra > 0) {
        if (s.state !== 'stunned') {
          this.stunS = 0;
          this.transition('stunned');
        }
        this.stunS = Math.max(this.stunS, s.stateTimeS) + extra;
        this.ctx.bus.emit('enemy_stunned', {
          id: this.id,
          durationS: this.stunS - s.stateTimeS,
        });
      }
      resolveWallSlam(this.ctx, this.deps.damage, this.id, movement.wallSlam);
      if (this.deps.damage.health(this.id)?.dead) return;
    }
    updateBodyPose(
      this.previous,
      s,
      d.turnRateDegS,
      dt,
      this.ctx.tuning.enemies,
    );
    if (this.hitbox) {
      this.strike();
      // strike() może przerwać cios (sparowanie → stunned zeruje hitbox).
      this.hitbox?.step(dt);
    }
  }

  /** Obrażenia z danych mechaniki przeskalowane jak obrażenia zwykłego ciosu (poziom, trudność). */
  private scaled(value: number): number {
    const base = this.definition.damage;
    return base > 0 ? (value * this.stats.get('damage')) / base : value;
  }

  private resetStepMotion(): void {
    this.moveVelocity = null;
    this.airPosition = null;
  }

  private startMove(move: EnemyMoveState, state: EnemyState): void {
    const s = this.current;
    // Stan ustawiamy bez transition(): ten czyści mechanikę, a tu ona dopiero się zaczyna.
    s.state = state;
    s.stateTimeS = 0;
    s.move = move;
    this.hitbox = undefined;
    if (move.phase === 'windup')
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind:
          move.kind === 'fuse'
            ? 'fuse'
            : move.kind === 'blink'
              ? 'blink'
              : move.kind === 'pull'
                ? 'aim'
                : 'heavy',
        ...(move.kind === 'fuse' || move.kind === 'blink'
          ? {}
          : { style: move.kind }),
        durationS: move.durationS,
        ...(move.kind === 'blink' ? { point: { ...s.position } } : {}),
      });
  }

  private setPhase(
    phase: EnemyMoveState['phase'],
    durationS: number,
    state: EnemyState,
  ): void {
    const s = this.current;
    s.move!.phase = phase;
    s.move!.t = 0;
    s.move!.durationS = durationS;
    s.state = state;
    s.stateTimeS = 0;
  }

  /**
   * Rozpoczyna wybuch, doskok albo szarżę, gdy cel jest w zasięgu mechaniki. `waiting`: spełnione
   * warunki, brak tokenu ataku — wróg czeka w kolejce zamiast wracać do zwykłego ciosu.
   */
  private tryStartMove(
    distance: number,
    aimed: boolean,
  ): 'started' | 'waiting' | 'no' {
    const d = this.definition;
    const s = this.current;
    const target = this.deps.getTarget();
    if (!target || this.chimera) return 'no';
    const lift = this.geometry.centerY;
    if (d.explode) {
      if (distance > d.explode.armRangeM + epsilon) return 'no';
      this.startMove(
        {
          kind: 'fuse',
          phase: 'windup',
          t: 0,
          durationS: d.explode.fuseS,
          radiusM: d.explode.radiusM,
        },
        'telegraph',
      );
      return 'started';
    }
    if (d.blink) return this.tryStartBlink(distance, target);
    if (d.pull) return this.tryStartPull(distance, aimed, target);
    if (d.shockwave) return this.tryStartWave(distance, target);
    if (d.throw) return this.tryStartThrow(distance, target);
    const block = d.leap ?? d.charge;
    if (
      !block ||
      this.moveCooldownS > epsilon ||
      distance < block.minRangeM ||
      distance > block.maxRangeM ||
      !aimed ||
      Math.abs(target.position.y - s.position.y) > 1.5
    )
      return 'no';
    if (d.leap) {
      const from = { ...s.position };
      const to = leapLanding(from, target.position, d.leap.maxRangeM);
      if (
        !clearWorld(
          this.deps,
          { ...from, y: from.y + lift },
          { ...to, y: to.y + lift },
        )
      )
        return 'no';
      if (!this.requestMoveToken()) return 'waiting';
      this.startMove(
        {
          kind: 'leap',
          phase: 'windup',
          t: 0,
          durationS: d.leap.windupS,
          from,
          to,
          radiusM: d.leap.hitRadiusM,
        },
        'telegraph',
      );
      return 'started';
    }
    const c = d.charge!;
    const dx = target.position.x - s.position.x;
    const dz = target.position.z - s.position.z;
    const length = Math.hypot(dx, dz);
    const dir = { x: dx / length, z: dz / length };
    const end = {
      x: s.position.x + dir.x * c.maxDistanceM,
      y: s.position.y + lift,
      z: s.position.z + dir.z * c.maxDistanceM,
    };
    // Szarża zaczyna się tylko, gdy jest gdzie biec (min. połowa drogi wolna od ścian).
    const half = {
      x: s.position.x + dir.x * (c.maxDistanceM / 2),
      y: s.position.y + lift,
      z: s.position.z + dir.z * (c.maxDistanceM / 2),
    };
    if (!clearWorld(this.deps, { ...s.position, y: s.position.y + lift }, half))
      return 'no';
    void end;
    if (!this.requestMoveToken()) return 'waiting';
    this.startMove(
      {
        kind: 'charge',
        phase: 'windup',
        t: 0,
        durationS: c.windupS,
        dir,
        travelledM: 0,
        lengthM: c.maxDistanceM,
      },
      'telegraph',
    );
    return 'started';
  }

  /** Mignięcie: zaczyna zapowiedź, gdy gracz patrzy (albo jest daleko) i za jego plecami jest wolne miejsce. */
  private tryStartBlink(
    distance: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): 'started' | 'waiting' | 'no' {
    const d = this.definition;
    const b = d.blink!;
    const s = this.current;
    const k = this.ctx.tuning.enemies.concealment;
    if (this.blinkCooldownS > epsilon || distance > b.maxRangeM) return 'no';
    const forward = playerForward(this.deps, target);
    if (!forward) return 'no';
    const lift = this.geometry.centerY;
    const looking =
      playerLooksAt(forward, target.position, s.position, b.gazeDot) &&
      clearWorld(
        this.deps,
        {
          // Pozycja celu to środek kapsuły; oko leży w jej górnej części.
          x: target.position.x,
          y: target.position.y + (target.height ?? 1.8) * 0.35,
          z: target.position.z,
        },
        { ...s.position, y: s.position.y + lift },
      );
    if (!looking && distance <= b.minRangeM) return 'no';
    if (!this.landingFor(target, forward)) {
      this.blinkCooldownS = k.blinkRetryS;
      return 'no';
    }
    if (!this.requestMoveToken()) return 'waiting';
    this.startMove(
      {
        kind: 'blink',
        phase: 'windup',
        t: 0,
        durationS: b.windupS,
        from: { ...s.position },
      },
      'telegraph',
    );
    return 'started';
  }

  private landingFor(
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
    forward: { x: number; z: number },
  ): Vec3 | null {
    const k = this.ctx.tuning.enemies.concealment;
    // Pozycja celu to środek kapsuły; punkt lądowania liczymy od jego stóp.
    const feet = {
      x: target.position.x,
      y: target.position.y - (target.height ?? 1.8) / 2,
      z: target.position.z,
    };
    return pickLanding(
      this.deps,
      feet,
      forward,
      this.definition.blink!.behindM,
      {
        anglesDeg: k.landingAnglesDeg,
        shrink: k.landingShrink,
        groundProbeM: k.landingProbeM,
        riseM: k.landingRiseM,
        radiusM: this.geometry.radius,
        centerY: this.geometry.centerY,
        heightM: this.geometry.height,
      },
    );
  }

  /** Zapowiedź (ładowanie), teleport za plecy gracza, krótkie ukrycie i cios ze zwykłą zapowiedzią. */
  private stepBlink(
    move: EnemyMoveState,
    target: ReturnType<EnemyDependencies['getTarget']>,
    dx: number,
    dz: number,
    turnTo: (yaw: number) => void,
  ): void {
    const s = this.current;
    const b = this.definition.blink!;
    if (move.phase === 'windup') {
      if (target) turnTo(Math.atan2(dx, dz));
      if (move.t + epsilon < move.durationS) return;
      const forward = target ? playerForward(this.deps, target) : null;
      const landing =
        target && forward ? this.landingFor(target, forward) : null;
      if (!target || !landing) {
        // Brak miejsca za plecami (gracz przy ścianie, wąskie przejście): zapowiedź przepada.
        this.transition(target ? 'chase' : 'idle');
        this.blinkCooldownS = this.ctx.tuning.enemies.concealment.blinkRetryS;
        return;
      }
      this.body.teleport(landing);
      s.position = { ...landing };
      s.yaw = Math.atan2(
        target.position.x - landing.x,
        target.position.z - landing.z,
      );
      move.to = { ...landing };
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind: 'blinkArrive',
        durationS: b.goneS,
        point: { ...landing },
      });
      this.setPhase('gone', Math.max(b.goneS, epsilon), 'telegraph');
      return;
    }
    if (target)
      s.yaw = Math.atan2(
        target.position.x - s.position.x,
        target.position.z - s.position.z,
      );
    if (move.t + epsilon >= move.durationS) this.transition('telegraph');
  }

  /** B-Z17: widoczność modelu i kroki Cienia; przezroczystość Mignięcia w zapowiedzi i po teleporcie. */
  private publishCloak(dt: number, movedM: number): void {
    const s = this.current;
    const d = this.definition;
    if (d.cloak && this.cloakState) {
      const visible =
        shadeVisible(
          d.cloak,
          s.state,
          s.stateTimeS,
          d.telegraphS,
          this.cloakState.hitRevealS,
        ) ||
        (s.controlled ?? false);
      if (!visible && this.cloakState.alpha === 1)
        this.ctx.bus.emit('enemy_telegraph', {
          id: this.id,
          kind: 'cloak',
          durationS: d.cloak.fadeOutS,
          point: { ...s.position },
        });
      s.cloak = tickCloak(this.cloakState, d.cloak, dt, visible);
      const steps = footsteps(this.cloakState, movedM, d.cloak.stepM);
      for (let i = 0; i < steps; i++)
        this.ctx.bus.emit('enemy_footstep', {
          id: this.id,
          point: { ...s.position },
        });
      return;
    }
    if (d.burrow) {
      const move = s.move?.kind === 'burrow' ? s.move : undefined;
      const progress = move
        ? Math.min(1, move.t / Math.max(move.durationS, epsilon))
        : 1;
      const alpha =
        !move || move.phase === 'emerge'
          ? move
            ? progress
            : 1
          : move.phase === 'dive'
            ? 1 - progress
            : 0;
      s.cloak = snapshotOf(alpha, 0, 0.1);
      return;
    }
    if (!d.blink) return;
    const k = this.ctx.tuning.enemies.concealment;
    const move = s.move?.kind === 'blink' ? s.move : undefined;
    let glitch = 0;
    if (move?.phase === 'windup') {
      glitch = Math.min(1, move.t / Math.max(move.durationS, epsilon));
      this.blinkAlpha = 1 - k.blinkWindupFade * glitch;
    } else if (move?.phase === 'gone') {
      glitch = 1;
      this.blinkAlpha = 0;
    } else this.blinkAlpha = Math.min(1, this.blinkAlpha + dt / k.blinkFadeInS);
    s.cloak = snapshotOf(this.blinkAlpha, glitch, 0.1);
  }

  // ------------------------------------------------------------------ B-Z20

  private tryStartThrow(
    distance: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): 'started' | 'waiting' | 'no' {
    const t = this.definition.throw!;
    const s = this.current;
    if (
      this.moveCooldownS > epsilon ||
      !this.deps.ordnance ||
      distance < t.minRangeM ||
      distance > t.maxRangeM ||
      Math.abs(target.position.y - s.position.y) > 3
    )
      return 'no';
    if (!this.requestMoveToken()) return 'waiting';
    this.startMove(
      {
        kind: 'throw',
        phase: 'windup',
        t: 0,
        durationS: t.windupS,
        from: { ...s.position },
      },
      'telegraph',
    );
    return 'started';
  }

  /** Zapowiedź (Kolos unosi bryłę nad głowę), potem rzut po łuku jako ładunek `ordnance`. */
  private stepThrow(
    move: EnemyMoveState,
    target: ReturnType<EnemyDependencies['getTarget']>,
    dx: number,
    dz: number,
    turnTo: (yaw: number) => void,
  ): void {
    const t = this.definition.throw!;
    if (target) turnTo(Math.atan2(dx, dz));
    if (move.t + epsilon < move.durationS) return;
    const s = this.current;
    const origin = {
      x: s.position.x + Math.sin(s.yaw) * 0.5,
      y: s.position.y + this.geometry.headY + 0.4,
      z: s.position.z + Math.cos(s.yaw) * 0.5,
    };
    const launched =
      !!target &&
      !!this.deps.ordnance?.throwGrenade(
        this.id,
        this.rng,
        origin,
        {
          position: { ...target.position },
          ...(target.velocity ? { velocity: target.velocity } : {}),
          ...(target.height !== undefined ? { height: target.height } : {}),
        },
        t,
        this.scaled(t.damage),
      );
    this.finishMove();
    // Nieudany rzut (zasłonięty tor, poza zasięgiem) ponawia po krótkiej przerwie.
    this.moveCooldownS = launched ? t.cooldownS : Math.min(t.cooldownS, 1);
  }

  /** Strefy i zbiornik: odświeżanie `jammed` w strefie Zagłuszacza, pochłanianie i oddawanie ładunku Pochłaniacza. */
  private stepZones(dt: number): void {
    const d = this.definition;
    const s = this.current;
    const z = d.nullZone;
    const tank = this.absorbTank;
    if (!z && !tank) return;
    if (z) {
      const target = this.deps.getTarget();
      const active =
        !this.isStunned() &&
        !(this.deps.statuses?.has(this.id, 'jammed') ?? false);
      const inside =
        active &&
        !!target &&
        inNullZone(z, s.position, target.position, target.height);
      if (inside && !s.zone?.nullZone?.inside)
        this.ctx.bus.emit('enemy_telegraph', {
          id: this.id,
          kind: 'nullZone',
          durationS: z.refreshS * 2,
          point: { ...s.position },
        });
      if (
        inside &&
        target &&
        (this.deps.statuses?.remaining(target.id, 'jammed') ?? 0) < z.refreshS
      )
        this.deps.statuses?.apply?.(
          target.id,
          { id: 'jammed', durationS: z.refreshS * 2 },
          this.id,
        );
      s.zone = {
        nullZone: {
          radiusM: z.radiusM,
          heightM: z.heightM,
          inside,
          active,
        },
      };
    }
    if (tank && d.absorb) {
      tank.step(dt);
      const move = s.move?.kind === 'release' ? s.move : undefined;
      s.zone = {
        absorb: {
          charge: tank.level,
          releasing: move ? Math.min(1, move.t / move.durationS) : 0,
        },
      };
      if (
        tank.due &&
        tank.charge > 0 &&
        !s.move &&
        !s.controlled &&
        !this.isStunned() &&
        ['idle', 'chase', 'recovery'].includes(s.state)
      )
        this.startMove(
          {
            kind: 'release',
            phase: 'windup',
            t: 0,
            durationS: d.absorb.releaseWindupS,
            radiusM: d.absorb.radiusM,
          },
          'telegraph',
        );
    }
  }

  /** Wybuch zbiornika Pochłaniacza: obrażenia zależne od ładunku w `radiusM`, potem zbiornik pusty. */
  private releaseBlast(): void {
    const a = this.definition.absorb;
    const tank = this.absorbTank;
    if (!a || !tank) return;
    const s = this.current;
    const damage = this.scaled(tank.blastDamage());
    const target = this.deps.getTarget();
    tank.discharge();
    if (!(damage > 0)) return;
    detonateBlast(
      this.ctx.bus,
      this.deps.damage,
      {
        point: {
          x: s.position.x,
          y: s.position.y + this.geometry.centerY,
          z: s.position.z,
        },
        radiusM: a.radiusM,
        damage,
        falloff: a.falloff,
        owner: this.id,
        tags: ['#explosion', '#absorber'],
      },
      target
        ? [
            {
              id: target.id,
              point: {
                x: target.position.x,
                y: target.position.y + (target.height ?? 1.7) / 2,
                z: target.position.z,
              },
            },
          ]
        : [],
    );
  }

  /** Rozpad Matki roju: `count` jednostek w łuku przed nią; powstają poza pulą fali (bez nagrody za falę). */
  private split(): void {
    this.splitPending = false;
    const sp = this.definition.splitOnDeath;
    const spawn = this.deps.spawnEnemy;
    if (!sp || !spawn) return;
    const s = this.current;
    const arc = (sp.arcDeg * Math.PI) / 180;
    const centerY = s.position.y + this.geometry.centerY;
    for (let i = 0; i < sp.count; i++) {
      const k = sp.count > 1 ? i / (sp.count - 1) - 0.5 : 0;
      const angle = s.yaw + k * arc;
      let r = sp.radiusM;
      const at = (radius: number) => ({
        x: s.position.x + Math.sin(angle) * radius,
        y: s.position.y,
        z: s.position.z + Math.cos(angle) * radius,
      });
      if (
        !clearWorld(
          this.deps,
          { x: s.position.x, y: centerY, z: s.position.z },
          { ...at(r), y: centerY },
        )
      )
        r = 0;
      const unit = spawn(sp.enemyId, at(r));
      this.ctx.bus.emit('enemy_summoned', {
        id: unit.id,
        sourceId: this.id,
        enemyId: sp.enemyId,
      });
    }
  }

  // ------------------------------------------------------------------ B-Z19

  /** Przerwanie rzutu haka (obrażenia ≥ `interruptFrac` maxHP w zapowiedzi) i kontakt Szczura. */
  private onReachDamage(event: GameEvents['damage_dealt']): void {
    const d = this.definition;
    if (this.current.state === 'dead') return;
    if (d.burrow && (event.target === this.id || event.source === this.id))
      this.contactS = 0;
    const move = this.current.move;
    if (
      !d.pull ||
      event.target !== this.id ||
      event.killed ||
      move?.kind !== 'pull' ||
      move.phase !== 'windup'
    )
      return;
    this.hookTaken += event.amount;
    if (
      this.hookTaken + epsilon >=
      d.pull.interruptFrac * this.stats.get('maxHealth')
    ) {
      this.releaseToken();
      this.transition('recovery');
    }
  }

  /** Strzał gracza w stronę Mnicha liczy się jako zapowiedź uniku (`shotConeDeg`). */
  private onShotFired(owner: number): void {
    const d = this.definition;
    const target = this.deps.getTarget();
    if (!d.dodge || !target || owner !== target.id) return;
    const off = aimOffsetDeg(
      playerForward(this.deps, target),
      target.position,
      this.current.position,
    );
    if (off <= d.dodge.shotConeDeg) this.dodgeShot = true;
  }

  /** Obserwacja gracza przez Mnicha (unik) i Szczura (właz); może rozpocząć mechanikę w tym kroku. */
  private watchReach(
    dt: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
    distance: number,
  ): void {
    const d = this.definition;
    const s = this.current;
    this.burrowRetryS = Math.max(0, this.burrowRetryS - dt);
    if (s.move || s.controlled || this.isStunned() || s.state === 'dead')
      return;
    if (d.dodge) this.watchDodge(dt, target, distance);
    if (d.burrow && !s.move) this.watchBurrow(dt, target, distance);
  }

  private watchDodge(
    dt: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
    distance: number,
  ): void {
    const dg = this.definition.dodge!;
    const s = this.current;
    const shot = this.dodgeShot;
    this.dodgeShot = false;
    if (
      this.moveCooldownS > epsilon ||
      distance < dg.minRangeM ||
      distance > dg.maxRangeM ||
      s.state === 'swing'
    ) {
      this.dodgeAimS = 0;
      return;
    }
    const off = aimOffsetDeg(
      playerForward(this.deps, target),
      target.position,
      s.position,
    );
    const sees = clearWorld(
      this.deps,
      {
        x: target.position.x,
        y: target.position.y + (target.height ?? 1.8) * 0.35,
        z: target.position.z,
      },
      { ...s.position, y: s.position.y + this.geometry.centerY },
    );
    this.dodgeAimS = off <= dg.aimConeDeg && sees ? this.dodgeAimS + dt : 0;
    if (!sees || (!shot && this.dodgeAimS + epsilon < dg.aimHoldS)) return;
    const dir = pickDodgeDir(
      this.deps,
      this.rng,
      s.position,
      target.position,
      dg.distanceM,
      this.ctx.tuning.enemies.reach.dodgeProbeM,
      this.geometry.centerY,
    );
    if (!dir) return;
    this.dodgeAimS = 0;
    this.releaseToken();
    this.startMove(
      { kind: 'dodge', phase: 'run', t: 0, durationS: dg.dodgeS, dir },
      'chase',
    );
  }

  /** Zryw w bok z `dodge.distanceM` w `dodgeS`; po nim odnowienie i powrót do pościgu. */
  private stepDodge(
    move: EnemyMoveState,
    target: ReturnType<EnemyDependencies['getTarget']>,
    dx: number,
    dz: number,
    turnTo: (yaw: number) => void,
  ): void {
    const dg = this.definition.dodge!;
    if (target) turnTo(Math.atan2(dx, dz));
    if (move.t + epsilon >= move.durationS) {
      this.transition('chase');
      return;
    }
    const speed = dg.distanceM / dg.dodgeS;
    this.moveVelocity = { x: move.dir!.x * speed, z: move.dir!.z * speed };
  }

  private watchBurrow(
    dt: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
    distance: number,
  ): void {
    const b = this.definition.burrow!;
    const s = this.current;
    if (this.burrowRetryS > epsilon || !['idle', 'chase'].includes(s.state))
      return;
    if (distance <= b.contactRangeM) this.contactS = 0;
    else this.contactS += dt;
    if (this.burrowSeen && this.contactS + epsilon < b.hideAfterS) return;
    const first = !this.burrowSeen;
    if (first) {
      const hatch = this.hatchFor(target);
      if (!hatch) {
        this.burrowRetryS = b.retryS;
        return;
      }
      this.burrowSeen = true;
      this.enterHatch(hatch, 'start');
      return;
    }
    this.startMove(
      { kind: 'burrow', phase: 'dive', t: 0, durationS: b.diveS },
      'idle',
    );
  }

  private hatchFor(
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): Vec3 | null {
    const k = this.ctx.tuning.enemies;
    return pickHatch(
      this.deps,
      this.rng,
      this.definition.burrow!,
      {
        x: target.position.x,
        y: target.position.y - (target.height ?? 1.8) / 2,
        z: target.position.z,
      },
      k.reach.hatchSamples,
      k.reach.hatchRings,
      {
        groundProbeM: k.concealment.landingProbeM,
        riseM: k.concealment.landingRiseM,
        radiusM: this.geometry.radius,
        centerY: this.geometry.centerY,
        heightM: this.geometry.height,
      },
    );
  }

  /** Przenosi Szczura pod ziemię do włazu: znacznik, iskry i dźwięk metalu na `warnS` przed wyjściem. */
  private enterHatch(hatch: Vec3, from: 'start' | 'dive'): void {
    const b = this.definition.burrow!;
    const s = this.current;
    this.body.teleport(hatch);
    s.position = { ...hatch };
    const gone: EnemyMoveState = {
      kind: 'burrow',
      phase: 'gone',
      t: 0,
      durationS: b.warnS,
      to: { ...hatch },
      radiusM: 0.9,
    };
    if (from === 'dive') {
      s.move = gone;
      s.state = 'idle';
      s.stateTimeS = 0;
    } else this.startMove(gone, 'idle');
    this.ctx.bus.emit('enemy_telegraph', {
      id: this.id,
      kind: 'hatch',
      durationS: b.warnS,
      point: { ...hatch },
    });
  }

  private stepBurrow(
    move: EnemyMoveState,
    target: ReturnType<EnemyDependencies['getTarget']>,
    dx: number,
    dz: number,
    turnTo: (yaw: number) => void,
  ): void {
    const b = this.definition.burrow!;
    if (target) turnTo(Math.atan2(dx, dz));
    if (move.t + epsilon < move.durationS) return;
    if (move.phase === 'dive') {
      const hatch = target ? this.hatchFor(target) : null;
      if (!hatch) {
        this.burrowRetryS = b.retryS;
        this.contactS = 0;
        this.transition('chase');
        return;
      }
      this.enterHatch(hatch, 'dive');
      return;
    }
    if (move.phase === 'gone') {
      this.setPhase('emerge', b.emergeS, 'idle');
      return;
    }
    this.contactS = 0;
    this.transition('chase');
  }

  private tryStartPull(
    distance: number,
    aimed: boolean,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): 'started' | 'waiting' | 'no' {
    const p = this.definition.pull!;
    const s = this.current;
    if (
      this.moveCooldownS > epsilon ||
      distance < p.minRangeM ||
      distance > p.maxRangeM ||
      !aimed ||
      Math.abs(target.position.y - s.position.y) >
        1.5 + (target.height ?? 1.8) / 2
    )
      return 'no';
    if (!clearWorld(this.deps, this.hookOrigin(), target.position)) return 'no';
    if (!this.requestMoveToken()) return 'waiting';
    this.hookTaken = 0;
    this.startMove(
      {
        kind: 'pull',
        phase: 'windup',
        t: 0,
        durationS: p.windupS,
        from: { ...s.position },
        hook: this.hookOrigin(),
      },
      'telegraph',
    );
    return 'started';
  }

  private hookOrigin(): Vec3 {
    const { position: p, yaw } = this.current;
    return {
      x: p.x + Math.sin(yaw) * 0.5,
      y: p.y + this.ctx.tuning.enemies.reach.hookOriginM,
      z: p.z + Math.cos(yaw) * 0.5,
    };
  }

  /** Zapowiedź (kręcenie haka), lot haka, przyciąganie gracza do `pullToM` i zaraz cios. */
  private stepPull(
    dt: number,
    move: EnemyMoveState,
    target: ReturnType<EnemyDependencies['getTarget']>,
    dx: number,
    dz: number,
    turnTo: (yaw: number) => void,
  ): void {
    const p = this.definition.pull!;
    const s = this.current;
    if (!target) {
      this.finishMove();
      return;
    }
    if (move.phase === 'windup') {
      turnTo(Math.atan2(dx, dz));
      move.hook = this.hookOrigin();
      if (move.t + epsilon < move.durationS) return;
      this.hook = new Flight({
        from: this.hookOrigin(),
        to: { ...target.position },
        speedMS: p.hookSpeedMS,
        apexM: 0,
        overshootM: 1.5,
        hitRadiusM: p.hookRadiusM,
      });
      this.setPhase('hook', (p.maxRangeM + 3) / p.hookSpeedMS, 'swing');
      move.hook = { ...this.hook.position };
      return;
    }
    if (move.phase === 'hook') {
      const hook = this.hook;
      if (!hook) {
        this.finishMove();
        return;
      }
      const height = target.height ?? 1.8;
      const result = hook.step(
        dt,
        {
          center: target.position,
          radiusM: 0.35,
          halfHeightM: height / 2,
        },
        (a, b) => !clearWorld(this.deps, a, b),
      );
      move.hook = { ...hook.position };
      if (result === 'flying') return;
      this.hook = null;
      if (result !== 'hit') {
        this.finishMove();
        return;
      }
      if (p.hookDamage > 0)
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.scaled(p.hookDamage),
          tags: this.definition.attackTags ?? ['#melee'],
          point: { ...hook.position },
          dir: { x: Math.sin(s.yaw), y: 0, z: Math.cos(s.yaw) },
        });
      this.setPhase('pull', p.pullS, 'swing');
      return;
    }
    // Przyciąganie: gracz jedzie po prostej do wroga, aż stanie `pullToM` od niego.
    move.hook = { ...target.position };
    const gap = Math.hypot(dx, dz);
    const want = gap - p.pullToM;
    const left = Math.max(move.durationS - move.t + dt, dt);
    if (want > this.ctx.tuning.enemies.reach.pullArriveM) {
      const step = want * Math.min(1, dt / left);
      this.pushArena ??= physicsArena(
        this.deps.world,
        this.deps.entities,
        this.ctx.tuning.player.controllerOffset,
      );
      const blocked = this.pushArena.moveTarget(target.id, {
        x: (-dx / gap) * step,
        y: 0,
        z: (-dz / gap) * step,
      });
      if (!blocked && move.t + epsilon < move.durationS) return;
    }
    // Koniec przyciągania: od razu cios z normalną zapowiedzią.
    this.cooldown = 0;
    this.transition('telegraph');
  }

  private tryStartWave(
    distance: number,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): 'started' | 'waiting' | 'no' {
    const w = this.definition.shockwave!;
    const s = this.current;
    if (
      this.moveCooldownS > epsilon ||
      distance < w.minRangeM ||
      distance > w.maxRangeM ||
      Math.abs(target.position.y - s.position.y) > 3
    )
      return 'no';
    if (!this.requestMoveToken()) return 'waiting';
    this.startMove(
      {
        kind: 'shockwave',
        phase: 'windup',
        t: 0,
        durationS: w.windupS,
        radiusM: w.radiusM,
        waveM: 0,
      },
      'telegraph',
    );
    return 'started';
  }

  /** Zapowiedź (młot w górze), pierścień fali rosnący `waveSpeedMS`; gracz w powietrzu go przeskakuje. */
  private stepWave(
    move: EnemyMoveState,
    target: ReturnType<EnemyDependencies['getTarget']>,
    dx: number,
    dz: number,
    turnTo: (yaw: number) => void,
  ): void {
    const w = this.definition.shockwave!;
    const s = this.current;
    if (move.phase === 'windup') {
      if (target) turnTo(Math.atan2(dx, dz));
      if (move.t + epsilon < move.durationS) return;
      this.waveHit = false;
      this.ctx.bus.emit('camera_shake', {
        intensity: 0.25,
        durationS: 0.2,
        dir: { x: 0, y: 1, z: 0 },
      });
      this.setPhase('wave', w.radiusM / w.waveSpeedMS, 'swing');
      move.waveM = 0;
      return;
    }
    move.waveM = Math.min(w.radiusM, w.waveSpeedMS * move.t);
    if (target && !this.waveHit) {
      const feet = target.position.y - (target.height ?? 1.8) / 2;
      const grounded = feet - s.position.y <= w.heightM;
      if (
        grounded &&
        inWaveBand(s.position, target.position, move.waveM, w.bandM)
      ) {
        this.waveHit = true;
        const length = Math.hypot(dx, dz) || 1;
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.scaled(w.damage),
          tags: this.definition.attackTags ?? ['#melee'],
          point: { ...target.position },
          dir: { x: dx / length, y: 0, z: dz / length },
        });
        this.deps.control?.apply(
          target.id,
          'slow',
          w.slowScale,
          w.slowS,
          this.id,
        );
      }
    }
    if (move.t + epsilon >= move.durationS) this.finishMove();
  }

  private requestMoveToken(): boolean {
    const director = this.deps.director;
    if (!director) return true;
    this.token = director.requestToken(this.id, 'melee');
    return this.token;
  }

  private stepMove(
    dt: number,
    target: ReturnType<EnemyDependencies['getTarget']>,
    distance: number,
    dx: number,
    dz: number,
  ): void {
    const s = this.current;
    const d = this.definition;
    const move = s.move!;
    move.t += dt;
    const turnTo = (yaw: number) => {
      s.yaw = turnToward(s.yaw, yaw, d.turnRateDegS, dt);
    };
    if (move.kind === 'fuse') {
      // Zapalnik pali się w biegu: Kamikadze dalej dopada gracza, więc trzeba uciec albo zrobić unik.
      if (target) {
        const yaw = Math.atan2(dx, dz);
        turnTo(yaw);
        if (distance > 0.9)
          this.moveVelocity = {
            x: Math.sin(s.yaw) * this.stats.get('moveSpeed'),
            z: Math.cos(s.yaw) * this.stats.get('moveSpeed'),
          };
      }
      if (move.t + epsilon >= move.durationS) this.explode();
      return;
    }
    if (move.kind === 'leap') {
      const l = d.leap!;
      if (move.phase === 'windup') {
        if (target) {
          turnTo(Math.atan2(dx, dz));
          move.to = leapLanding(move.from!, target.position, l.maxRangeM);
        }
        if (move.t + epsilon >= move.durationS) {
          // Lądowanie zablokowane w chwili wybicia: gracz może jeszcze zejść z kręgu.
          move.from = { ...s.position };
          s.yaw = Math.atan2(
            move.to!.x - move.from.x,
            move.to!.z - move.from.z,
          );
          this.setPhase('air', l.airS, 'swing');
        }
        return;
      }
      if (move.phase === 'air') {
        this.airPosition = leapPosition(
          move.from!,
          move.to!,
          move.t,
          l.airS,
          l.apexM,
        );
        if (move.t + epsilon >= l.airS) {
          this.airPosition = { ...move.to! };
          this.land();
          if (l.landRecoverS > epsilon)
            this.setPhase('recover', l.landRecoverS, 'recovery');
          else this.finishMove();
        }
        return;
      }
      if (move.t + epsilon >= move.durationS) this.finishMove();
      return;
    }
    if (move.kind === 'blink') {
      this.stepBlink(move, target, dx, dz, turnTo);
      return;
    }
    if (move.kind === 'pull') {
      this.stepPull(dt, move, target, dx, dz, turnTo);
      return;
    }
    if (move.kind === 'dodge') {
      this.stepDodge(move, target, dx, dz, turnTo);
      return;
    }
    if (move.kind === 'burrow') {
      this.stepBurrow(move, target, dx, dz, turnTo);
      return;
    }
    if (move.kind === 'shockwave') {
      this.stepWave(move, target, dx, dz, turnTo);
      return;
    }
    if (move.kind === 'throw') {
      this.stepThrow(move, target, dx, dz, turnTo);
      return;
    }
    if (move.kind === 'release') {
      if (move.t + epsilon >= move.durationS) {
        this.releaseBlast();
        this.finishMove();
      }
      return;
    }
    const c = d.charge!;
    const dir = move.dir!;
    if (move.phase === 'windup') {
      turnTo(Math.atan2(dir.x, dir.z));
      if (move.t + epsilon >= move.durationS) {
        s.yaw = Math.atan2(dir.x, dir.z);
        this.setPhase('run', c.maxDistanceM / c.speedMS, 'swing');
      }
      return;
    }
    // Bieg w linii prostej, bez skręcania; gracz na drodze przyjmuje cios i odrzut.
    if (target) {
      const half = this.geometry.radius + 0.55;
      if (
        inChargePath(
          s.position,
          dir,
          target.position,
          this.geometry.radius + 0.85,
          half,
        )
      ) {
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.scaled(c.damage),
          tags: d.attackTags ?? ['#melee'],
          point: {
            x: target.position.x,
            y: s.position.y + this.geometry.centerY,
            z: target.position.z,
          },
          dir: { x: dir.x, y: 0, z: dir.z },
          knockback: c.knockback,
        });
        this.startPush(target.id, dir, c.knockback, c.knockbackS);
        this.finishMove();
        return;
      }
    }
    this.moveVelocity = { x: dir.x * c.speedMS, z: dir.z * c.speedMS };
  }

  private startPush(
    id: number,
    dir: { x: number; z: number },
    speed: number,
    durationS: number,
  ): void {
    if (speed <= 0) return;
    this.push = {
      id,
      velocity: { x: dir.x * speed, z: dir.z * speed },
      remaining: durationS,
    };
  }

  private tickPush(dt: number): void {
    const push = this.push;
    if (!push) return;
    this.pushArena ??= physicsArena(
      this.deps.world,
      this.deps.entities,
      this.ctx.tuning.player.controllerOffset,
    );
    const t = Math.min(push.remaining, dt);
    const blocked = this.pushArena.moveTarget(push.id, {
      x: push.velocity.x * t,
      y: 0,
      z: push.velocity.z * t,
    });
    push.remaining -= t;
    if (blocked || push.remaining <= epsilon) this.push = null;
  }

  /** Po kroku ruchu szarży: koniec drogi albo ściana (ogłuszenie i uderzenie o ścianę). */
  private afterChargeStep(movedM: number, dt: number): void {
    const move = this.current.move!;
    const c = this.definition.charge!;
    const expected = c.speedMS * dt;
    move.travelledM = (move.travelledM ?? 0) + movedM;
    if (movedM < expected * 0.4 && (move.travelledM ?? 0) > 0.2) {
      const dir = move.dir!;
      const s = this.current;
      const point = {
        x: s.position.x + dir.x * this.geometry.radius,
        y: s.position.y + this.geometry.centerY,
        z: s.position.z + dir.z * this.geometry.radius,
      };
      this.moveCooldownS = c.cooldownS;
      this.stunS = 0;
      this.transition('stunned');
      this.stunS = c.wallStunS;
      this.ctx.bus.emit('enemy_stunned', {
        id: this.id,
        durationS: this.stunS,
      });
      resolveWallSlam(this.ctx, this.deps.damage, this.id, {
        point,
        normal: { x: -dir.x, y: 0, z: -dir.z },
        speed: c.speedMS,
        cause: null,
      });
      return;
    }
    if (move.travelledM >= c.maxDistanceM - epsilon) this.finishMove();
  }

  /** Koniec mechaniki bez ogłuszenia: krótka regeneracja i powrót do pościgu. */
  private finishMove(): void {
    this.releaseToken();
    this.transition('recovery');
    this.moveCooldownS = this.specialCooldownS();
  }

  /** Odnowienie mechaniki specjalnej z danych (doskok, szarża, hak, fala, unik). */
  private specialCooldownS(): number {
    const d = this.definition;
    return (
      d.leap?.cooldownS ??
      d.charge?.cooldownS ??
      d.pull?.cooldownS ??
      d.shockwave?.cooldownS ??
      d.throw?.cooldownS ??
      d.dodge?.cooldownS ??
      0
    );
  }

  private land(): void {
    const l = this.definition.leap!;
    const move = this.current.move!;
    const to = move.to!;
    const target = this.deps.getTarget();
    this.ctx.bus.emit('camera_shake', {
      intensity: 0.15,
      durationS: 0.15,
      dir: { x: 0, y: 1, z: 0 },
    });
    if (
      !target ||
      Math.hypot(target.position.x - to.x, target.position.z - to.z) >
        l.hitRadiusM + epsilon ||
      Math.abs(target.position.y - to.y) > 1.5
    )
      return;
    const dir = {
      x: target.position.x - to.x,
      y: 0,
      z: target.position.z - to.z,
    };
    const length = Math.hypot(dir.x, dir.z);
    this.deps.damage.deal(target.id, {
      source: this.id,
      amount: this.scaled(l.damage),
      tags: this.definition.attackTags ?? ['#melee'],
      point: { x: to.x, y: to.y + this.geometry.centerY, z: to.z },
      dir:
        length > epsilon
          ? { x: dir.x / length, y: 0, z: dir.z / length }
          : {
              x: Math.sin(this.current.yaw),
              y: 0,
              z: Math.cos(this.current.yaw),
            },
    });
  }

  /** Wybuch Kamikadze: rani gracza i (z danych) wrogów obok, potem wróg ginie. */
  private explode(): void {
    const e = this.definition.explode!;
    const s = this.current;
    this.detonated = true;
    const point = {
      x: s.position.x,
      y: s.position.y + this.geometry.centerY,
      z: s.position.z,
    };
    const targets: BlastTarget[] = [];
    const target = this.deps.getTarget();
    if (target)
      targets.push({
        id: target.id,
        point: {
          x: target.position.x,
          y: target.position.y + (target.height ?? 1.7) / 2,
          z: target.position.z,
        },
      });
    if (e.hurtsEnemies)
      for (const other of this.deps.getNeighbors?.() ?? []) {
        if (
          other.id === this.id ||
          other.removed ||
          other.current.state === 'dead' ||
          other.id === target?.id
        )
          continue;
        targets.push({
          id: other.id,
          point: {
            x: other.current.position.x,
            y: other.current.position.y + (other.definition.body?.centerY ?? 0),
            z: other.current.position.z,
          },
          friendly: true,
        });
      }
    detonateBlast(
      this.ctx.bus,
      this.deps.damage,
      {
        point,
        radiusM: e.radiusM,
        damage: this.scaled(e.damage),
        falloff: e.falloff,
        owner: this.id,
        tags: ['#explosion', '#bomber'],
      },
      targets,
    );
    if (!this.deps.damage.health(this.id)?.dead)
      this.deps.damage.deal(this.id, {
        source: null,
        amount: Number.MAX_VALUE,
        tags: ['#bomber'],
      });
  }

  private strike(): void {
    const d = this.definition;
    const s = this.current;
    const target = this.chimera
      ? this.chimera.target(this.deps)
      : this.deps.getTarget();
    if (
      !target ||
      Math.hypot(
        target.position.x - s.position.x,
        target.position.z - s.position.z,
      ) >
        d.attackRange + epsilon
    )
      return;
    const forward = { x: Math.sin(s.yaw), y: 0, z: Math.cos(s.yaw) };
    const position = {
      x: s.position.x + (forward.x * d.attackRange) / 2,
      y: s.position.y + this.geometry.centerY,
      z: s.position.z + (forward.z * d.attackRange) / 2,
    };
    for (const box of queryHurtboxes(
      this.deps.world,
      this.deps.hurtboxes,
      new Cuboid(
        this.geometry.attackHalfWidth,
        this.geometry.attackHalfHeight,
        d.attackRange / 2,
      ),
      position,
      { x: 0, y: Math.sin(s.yaw / 2), z: 0, w: Math.cos(s.yaw / 2) },
      interactionGroups(
        CollisionGroup.Enemy,
        this.chimera?.friendlyStrike
          ? CollisionGroup.Enemy
          : CollisionGroup.Player,
      ),
    )) {
      if (box.entity !== target.id) continue;
      this.hitbox?.strike(box.entity, this.deps.damage, {
        multiplier: box.multiplier,
        dir: forward,
        point: position,
      });
    }
  }

  private tryFlank(target: Vec3, radius: number): void {
    const partner = this.deps
      .getNeighbors?.()
      .find(
        (enemy) =>
          enemy.id !== this.id &&
          ['telegraph', 'swing'].includes(enemy.current.state) &&
          ['assaulter', 'executor', 'shielder'].includes(enemy.definition.kind),
      );
    if (!partner) return;
    const t = this.ctx.tuning.enemies;
    this.tacticRetryS = t.tacticRetryS;
    const ax = partner.current.position.x - target.x,
      az = partner.current.position.z - target.z;
    const bx = this.current.position.x - target.x,
      bz = this.current.position.z - target.z;
    const length = Math.hypot(ax, az) * Math.hypot(bx, bz);
    // Z różnych stron już atakujemy poprawnie; nie przerywaj przyznanej pary.
    if (
      length <= epsilon ||
      (ax * bx + az * bz) / length <=
        Math.cos((t.flankMinDeg * Math.PI) / 180) + epsilon ||
      !this.rng.chance(
        this.definition.flankChance ?? this.deps.difficulty?.flankChance ?? 0,
      )
    )
      return;
    const side = this.rng.chance(0.5) ? 1 : -1;
    const angle =
      Math.atan2(ax, az) +
      (side * this.rng.float(t.flankMinDeg, t.flankMaxDeg) * Math.PI) / 180;
    const goal = {
      x: target.x + Math.sin(angle) * radius,
      y: this.current.position.y,
      z: target.z + Math.cos(angle) * radius,
    };
    const lift = this.geometry.centerY;
    if (
      !clearWorld(
        this.deps,
        { ...this.current.position, y: this.current.position.y + lift },
        { ...goal, y: goal.y + lift },
      )
    )
      return;
    this.tacticalGoal = goal;
    this.flanking = true;
    this.tacticS = t.flankTimeoutS;
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    this.releaseToken();
    this.absorbOff?.();
    for (const off of this.off.splice(0)) off();
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.body.dispose();
  }
}
