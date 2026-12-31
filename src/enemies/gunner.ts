import { deathDirection, deathDuration, heldDeath } from './enemyDeath';
import { Capsule, QueryFilterFlags } from '@dimforge/rapier3d-compat';
import { CollisionGroup, interactionGroups } from '../physics';
import { arrivalSpeed, turnToward, updateBodyPose } from './locomotion';
import { cloneMove, leapPosition } from './assaulterMoves';
import { Flight } from './flight';
import { pickHopPoint } from './hop';
import { inCone } from './reachMoves';
import { Bastion, barrierCenter, emitterPoint, guardGoal } from './bastion';
import { MarkTracker, chestOf, inMarkBand } from './marking';
import { RadiatorSet } from './radiators';
import type { GrabTarget } from '../combat/powers/grabTypes';
import { Health, PIERCE_BLOCK_TAG } from '../combat/damage';
import { STUNNED } from '../combat/status/statusSystem';
import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { gunnerFields } from './enemySchema';
import type { EnemyDefinition } from './enemySchema';
import { EnemyBody } from './enemyBody';
import { resolveWallSlam } from './enemyWallImpact';
import { canKnockDown, knockdownFrame, stunDuration } from './enemyKnockdown';
import { clearWorld, leadPoint, RouteNudge } from './tactics';
import { CoverUser } from './cover/coverUser';
import { attackRate } from './supportAura';
import { DecoyMaster } from './decoys';
import { snapshotOf } from './cloak';
import { WheelDrive } from './wheelDrive';
import { landingFeet } from './blink';
import type { OrdnanceTarget } from './ordnance';
import type {
  Enemy,
  EnemyCarry,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
} from './types';

const epsilon = 1e-6;
const upright = { x: 0, y: 0, z: 0, w: 1 };
const copy = (s: EnemySnapshot): EnemySnapshot => ({
  ...s,
  position: { ...s.position },
  ...(s.move ? { move: cloneMove(s.move) } : {}),
  ...(s.cover ? { cover: { ...s.cover } } : {}),
});

export class Gunner implements Enemy {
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
  private readonly remembered = {
    id: -1,
    position: { x: 0, y: 0, z: 0 },
    height: undefined as number | undefined,
  };
  private indirect = false;
  private readonly coverCenter = { x: 0, y: 0, z: 0 };
  private readonly coverCapsule?: Capsule;
  private coverPhase: 'travel' | 'hold' | 'exit' | null = null;
  private coverExit: Vec3 | null = null;
  private coverS = 0;
  private coverCheckS = 0;
  private coverHidden = false;
  private tacticRetryS = 0;
  /** Osłona z mapy pokoju; brak = dotychczasowe `findSpot`. */
  private readonly cover?: CoverUser;
  private sighted = false;
  private peekGranted = false;
  private crouching = false;
  private sinceBurstS = Infinity;
  private sinceHitS = Infinity;
  private evadeS = 0;
  /** Czas na dojście do miejsca z linią strzału (wychylenie); 0 = brak manewru. */
  private peekS = 0;
  private peekRetryS = 0;
  private hurt = false;
  private strafeS = 0;
  private pressureSeen = false;
  private pressureReady = false;
  private carry: EnemyCarry | null = null;
  private readonly body: EnemyBody;
  private readonly off: (() => void)[] = [];
  private readonly rng;
  private readonly ranged;
  /** Najdalszy dystans strzału przy widocznym celu. */
  private readonly maxRange: number;
  private readonly projectiles;
  private stunS = 0;
  private strafe = 0;
  private shots = 0;
  /** Następny strzał z lewej lufy (`muzzleLeft`). */
  private leftNext = false;
  private nextShotS = 0;
  private probeS = 0;
  private readonly nudge = new RouteNudge();
  private avoid = 0;
  /** Token strzału od dyrektora (F2-12). */
  private token = false;
  /** Punkt, w który pójdzie strzał; zamrożony na `aimLockS` przed końcem telegrafu. */
  private aimPoint: Vec3 | null = null;
  /** B-Z14: mnożnik przerwy po rzucie ładunku (Granatnik za osłoną rzuca częściej, nieudany rzut ponawia szybciej). */
  private cooldownMul = 1;
  /** B-Z17: kopie-hologramy prawdziwego Iluzjonisty; kopia jest sama kopią (1 HP, pociski bez obrażeń). */
  private readonly decoys?: DecoyMaster;
  private readonly isDecoy: boolean;
  private glitchS = 0;
  /** B-Z18: Mech-strażnik — chłodnice (słaby punkt z HP, przegrzanie) i salwa rakiet. */
  private readonly radiators?: RadiatorSet;
  private salvoTimerS = 0;
  private salvoActive = false;
  /** B-Z18: Pająk — odliczanie do następnego skoku między osłonami. */
  private hopTimerS = 0;
  /** B-Z19: sieć Łapacza w locie. */
  private net: Flight | null = null;
  /** B-Z20: bariera Bastionu (z emiterem) i laser oznaczający Znacznika. */
  private readonly bastion?: Bastion;
  private readonly marker?: MarkTracker;
  /** Podwozie wieżyczki jezdnej. */
  protected readonly wheels?: WheelDrive;

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    private readonly deps: EnemyDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    this.ranged = gunnerFields.parse(definition);
    this.maxRange =
      this.ranged.maxRange ??
      this.ranged.preferredRange + this.ranged.rangeTolerance;
    if (!definition.body) throw new Error('Strzelec wymaga danych body.');
    if (!deps.projectiles)
      throw new Error('Strzelec wymaga ProjectileSystem sceny.');
    if ((this.hasOrdnance() || definition.salvo) && !deps.ordnance)
      throw new Error(
        'Granat, moździerz, rakieta i miny wymagają OrdnanceSystem.',
      );
    this.projectiles = deps.projectiles;
    this.id = deps.entities.create(definition.kind, 'enemy');
    // ctx.rng to strumień konkretnego spawnu (EnemyManager) — bez ID encji w etykiecie.
    this.rng = ctx.rng.fork('ai');
    this.isDecoy = definition.decoy === true;
    if (definition.decoys)
      this.decoys = new DecoyMaster(definition.decoys, ctx.rng.fork('decoys'));
    this.stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.moveSpeed,
      damage: this.isDecoy ? 0 : this.ranged.projectileDamage,
    });
    for (const mod of deps.spawnModifiers ?? []) this.stats.add(mod);
    // Kopia ginie od jednego trafienia i nie wysyła `enemy_killed` (bez XP, combo i nagród).
    deps.damage.register(
      this.id,
      new Health(() => (this.isDecoy ? 1 : this.stats.get('maxHealth'))),
      this.isDecoy
        ? { stats: this.stats, deathEvent: 'none' }
        : { stats: this.stats },
    );
    if (this.isDecoy)
      this.glitchS = ctx.tuning.enemies.concealment.spawnGlitchS;
    if (definition.radiators) {
      const radiators = new RadiatorSet(definition.radiators);
      this.radiators = radiators;
      deps.damage.setWeakPoint(this.id, (info) =>
        radiators.multiplier(this.current, info),
      );
    }
    if (definition.barrier)
      this.bastion = new Bastion(deps.world, definition.barrier);
    if (definition.mark) this.marker = new MarkTracker(definition.mark);
    this.salvoTimerS = definition.salvo?.firstDelayS ?? 0;
    this.hopTimerS = definition.hop
      ? definition.hop.firstDelayS + this.rng.float(0, 1)
      : 0;
    this.body = new EnemyBody(
      deps,
      this.id,
      definition.body,
      position,
      definition,
    );
    if (definition.grenade && deps.cover) {
      const b = definition.body;
      const r = (b.moveRadius ?? b.radius) + b.controllerOffset;
      this.coverCapsule = new Capsule(b.height / 2 - r, r);
    }
    // Większe kadłuby, skoczkowie, sieć i laser oznaczający zostają przy własnych taktykach.
    if (
      deps.cover &&
      definition.kind === 'gunner' &&
      !definition.stationary &&
      !definition.barrier &&
      !definition.hop &&
      !definition.drive &&
      !definition.net &&
      !definition.mark &&
      !this.isDecoy &&
      ((definition.body.moveRadius ?? definition.body.radius) <=
        deps.cover.map.config.capsuleRadiusM ||
        (definition.grenade &&
          definition.body.radius + definition.body.controllerOffset <
            deps.cover.map.config.capsuleRadiusM +
              deps.cover.map.config.wallGapM))
    )
      this.cover = new CoverUser(
        deps.cover,
        this.id,
        ctx.tuning.enemies,
        ctx.rng.fork('cover'),
      );
    if (definition.drive)
      this.wheels = new WheelDrive(
        this.id,
        ctx,
        deps,
        this.body,
        ctx.rng.fork('drive'),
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
    this.previous = copy(this.current);
    this.off.push(
      ctx.bus.on('dash_used', ({ user, dir }) => {
        const target = deps.getTarget();
        const t = ctx.tuning.enemies;
        const dx = this.current.position.x - (target?.position.x ?? 0);
        const dz = this.current.position.z - (target?.position.z ?? 0);
        const distance = Math.hypot(dx, dz);
        const directionLength = Math.hypot(dir.x, dir.z);
        if (
          definition.stationary ||
          definition.drive ||
          user !== target?.id ||
          this.current.controlled ||
          !['aim', 'reposition', 'cooldown'].includes(this.current.state) ||
          distance <= epsilon ||
          distance > t.dashThreatRangeM ||
          directionLength <= epsilon ||
          (dx * dir.x + dz * dir.z) / (distance * directionLength) <
            t.threatFacingDot ||
          !this.rng.chance(deps.difficulty?.dashDodgeChance ?? 0)
        )
          return;
        const side = this.rng.chance(0.5) ? 1 : -1;
        const travel = this.stats.get('moveSpeed') * t.evadeS;
        this.cancelCover();
        this.coverPhase = null;
        this.peekS = 0;
        this.transition('reposition');
        this.tacticalGoal = {
          x: this.current.position.x + (dz / distance) * side * travel,
          y: this.current.position.y,
          z: this.current.position.z - (dx / distance) * side * travel,
        };
        this.evadeS = t.evadeS;
      }),
      ctx.bus.on('world_hit', (event) => {
        if (this.bastion && this.current.state !== 'dead')
          this.bastion.flash(
            { position: this.current.position, yaw: this.current.yaw },
            event.point,
          );
      }),
      ctx.bus.on('damage_dealt', (event) => {
        if (
          this.bastion &&
          event.target === this.id &&
          event.point &&
          !event.killed &&
          this.current.state !== 'dead'
        )
          this.bastion.hit(
            { position: this.current.position, yaw: this.current.yaw },
            event.point,
            event.amount,
          );
        if (
          this.radiators &&
          event.target === this.id &&
          event.point &&
          !event.killed &&
          this.current.state !== 'dead'
        )
          this.hitRadiators(event.point, event.amount, !!event.weakPoint);
        if (
          this.isDecoy &&
          event.target === this.id &&
          event.killed &&
          this.current.state !== 'dead'
        ) {
          this.die(event.dir, event.tags);
          return;
        }
        if (
          event.target !== this.id ||
          this.current.state === 'dead' ||
          this.current.controlled ||
          event.killed
        )
          return;
        this.hurt = true;
        this.sinceHitS = 0;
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
        if (dir && !definition.stationary)
          this.body.knockback(
            dir,
            event.knockback * (1 - definition.knockbackResist),
            ctx.tuning.enemies,
            event,
          );
        const heavy = event.knockback >= ctx.tuning.enemies.stunKnockback;
        if (event.tags.includes(PIERCE_BLOCK_TAG) || heavy) {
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
      ctx.bus.on('enemy_killed', ({ id, dir, tags }) => {
        if (id !== this.id || this.current.state === 'dead') return;
        this.die(dir, tags);
      }),
    );
  }

  /** B-Z17: formacja z kopiami (prawdziwy Iluzjonista) i zakłócenie obrazu po jej rozstawieniu. */
  private stepDecoys(dt: number, seen: boolean, distance: number): void {
    const s = this.current;
    const k = this.ctx.tuning.enemies.concealment;
    this.glitchS = Math.max(0, this.glitchS - dt);
    const cfg = this.definition.decoys;
    if (this.decoys && cfg) {
      const body = this.definition.body!;
      const here = { ...s.position };
      const placed = this.decoys.step(dt, {
        contact: seen && distance <= cfg.contactRangeM,
        here,
        stand: (point) =>
          landingFeet(this.deps, here, point, {
            groundProbeM: k.landingProbeM,
            riseM: k.landingRiseM,
            radiusM: body.radius,
            centerY: body.centerY,
            heightM: body.height,
          }),
        spawn: (id, position) => this.deps.spawnEnemy?.(id, position),
        moveTo: (point) => {
          this.body.teleport(point);
          s.position = this.body.position();
          this.tacticalGoal = undefined;
          this.cancelCover();
          this.coverPhase = null;
        },
      });
      if (placed) {
        this.glitchS = k.spawnGlitchS;
        this.ctx.bus.emit('enemy_telegraph', {
          id: this.id,
          kind: 'decoys',
          durationS: k.spawnGlitchS,
          point: here,
        });
      }
    }
    s.cloak = snapshotOf(1, this.glitchS / k.spawnGlitchS, 1);
  }

  private isStunned(): boolean {
    return this.current.state === 'stunned';
  }

  /** Trafienie w chłodnicę: odejmuje jej HP; po zniszczeniu ostatniej Mech przegrzewa się i jest ogłuszony. */
  private hitRadiators(point: Vec3, amount: number, weak: boolean): void {
    const radiators = this.radiators;
    if (!radiators) return;
    const index = radiators.hit(this.current, point);
    if (index < 0) return;
    const base = weak
      ? amount / (radiators.cfg.multiplier * radiators.heatMultiplier)
      : amount;
    if (!radiators.damage(index, base)) return;
    this.transition('stunned');
    this.stunS = radiators.cfg.overheatS;
    this.ctx.bus.emit('enemy_stunned', { id: this.id, durationS: this.stunS });
  }

  private die(dir: Vec3 | null | undefined, tags: readonly string[]): void {
    this.cover?.reset(this.current);
    this.net = null;
    this.bastion?.dispose();
    this.marker?.reset();
    delete this.current.zone;
    this.body.disableCollision();
    delete this.current.move;
    if (this.definition.kind !== 'turret')
      this.current.death = {
        dir: deathDirection(dir ?? undefined),
        durationS: this.isDecoy
          ? this.ctx.tuning.enemies.concealment.decoyDissolveS
          : deathDuration(tags, this.ctx.tuning.enemies, this.definition),
        ...heldDeath(this.ctx.bus, this.id),
      };
    this.transition('dead');
  }

  private transition(state: EnemyState): void {
    if (state === 'stunned' || state === 'dead' || state === 'idle') {
      delete this.current.move;
      this.cancelCover();
      this.coverPhase = null;
      this.tacticalGoal = undefined;
      this.evadeS = 0;
      this.peekS = 0;
    }
    if (state === 'burst') this.current.burstAgeS = 0;
    else if (state !== 'cooldown') delete this.current.burstAgeS;
    this.current.state = state;
    this.current.stateTimeS = 0;
    delete this.current.knockdown;
    this.body.resetHurtboxes();
    // Token trzyma tylko celowanie i seria; po niej strzela następny (ostrzał zaporowy).
    if (state !== 'aim' && state !== 'burst') {
      this.indirect = false;
      this.releaseToken();
      this.aimPoint = null;
      this.current.aim = undefined;
      this.salvoActive = false;
    }
    if (state === 'reposition') {
      this.strafe = this.rng.chance(0.5) ? 1 : -1;
      this.probeS = 0;
      this.avoid = 0;
    }
    if (state === 'aim')
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind: 'aim',
        ...(this.definition.cone
          ? { style: 'cone' }
          : this.definition.net
            ? { style: 'net' }
            : {}),
        durationS: this.aimDuration(),
      });
    if (state === 'burst') {
      this.deps.onAttackStart?.(this.id);
      this.shots = 0;
      this.nextShotS = 0;
    }
  }

  /** Zamrożony punkt strzału: ostatnie `aimLockS` telegrafu i seria; null bez blokady. */
  private lockedPoint(): Vec3 | null {
    const lock = this.ranged.aimLockS;
    const s = this.current;
    if (lock === undefined || !this.aimPoint) return null;
    if (s.state === 'burst') return this.aimPoint;
    return s.state === 'aim' &&
      s.stateTimeS + epsilon >= this.ranged.aimTelegraphS - lock
      ? this.aimPoint
      : null;
  }

  /** Bez `aimLockS` cel śledzony do końca serii; z nim — zamrożony na końcu telegrafu. */
  private track(target: Vec3): void {
    if (!this.lockedPoint()) this.aimPoint = { ...target };
    this.current.aim = this.aimPoint ? { ...this.aimPoint } : undefined;
  }

  private releaseToken(): void {
    if (this.token) this.deps.director?.releaseToken(this.id);
    this.token = false;
  }

  /** Bez dyrektora zawsze true; z dyrektorem prosi o token strzału. */
  private engage(): boolean {
    const director = this.deps.director;
    // Kopia nie zabiera tokenów strzału prawdziwym wrogom.
    if (!director || this.isDecoy) return true;
    this.token = director.requestToken(this.id, 'shot');
    return this.token;
  }

  private muzzle(): Vec3 {
    const { position: p, yaw } = this.current;
    const m =
      (this.leftNext && this.definition.muzzleLeft) || this.ranged.muzzle;
    return {
      x: p.x + Math.cos(yaw) * m.x + Math.sin(yaw) * m.z,
      y: p.y + m.y,
      z: p.z - Math.sin(yaw) * m.x + Math.cos(yaw) * m.z,
    };
  }

  private hasLos(target: Vec3): boolean {
    if (!this.ranged.losRequired) return true;
    const origin = this.muzzle();
    // Sprawdź też odcinek od ciała do wylotu, aby karabin nie strzelał przez osłonę.
    const bodyOrigin = { ...this.current.position, y: origin.y };
    return (
      clearWorld(this.deps, bodyOrigin, origin) &&
      clearWorld(this.deps, origin, target)
    );
  }

  /** Snapshot dla widoku Mecha: żywe chłodnice i nagrzanie (rośnie przy ogniu, pełne w przegrzaniu). */
  private publishMachine(): void {
    const radiators = this.radiators;
    if (!radiators) return;
    const s = this.current;
    const firing = s.state === 'aim' || s.state === 'burst';
    s.machine = {
      radiators: {
        alive: radiators.alive(),
        heat:
          radiators.overheatS > 0
            ? 1
            : radiators.allDown
              ? 0.2
              : firing
                ? 0.7
                : 0.3,
        overheatS: radiators.overheatS,
        salvo: this.salvoActive,
      },
    };
  }

  /**
   * Skok Pająka (B-Z18) z osłony do osłony: zapowiedź (przysiad), lot łukiem do punktu wybranego w chwili
   * wybicia, krótka bezbronność po lądowaniu. Zwraca true, gdy skok trwa i zwykła logika jest pomijana.
   */
  private stepHop(
    dt: number,
    target: ReturnType<EnemyDependencies['getTarget']>,
  ): boolean {
    const s = this.current;
    const d = this.definition;
    const cfg = d.hop!;
    this.hopTimerS = Math.max(0, this.hopTimerS - dt);
    if (!s.move || s.move.kind !== 'hop') {
      if (
        !target ||
        this.hopTimerS > 0 ||
        (s.state !== 'reposition' && s.state !== 'cooldown') ||
        (this.deps.statuses?.has(this.id, 'jammed') ?? false)
      )
        return false;
      const choice = pickHopPoint(
        this.deps,
        this.rng,
        cfg,
        s.position,
        target.position,
        this.maxRange,
        this.ranged.muzzle.y,
      );
      if (!choice) {
        this.hopTimerS = 1;
        return false;
      }
      this.releaseToken();
      this.coverPhase = null;
      this.tacticalGoal = undefined;
      this.peekS = 0;
      this.evadeS = 0;
      s.state = 'telegraph';
      s.stateTimeS = 0;
      s.move = {
        kind: 'hop',
        phase: 'windup',
        t: 0,
        durationS: cfg.windupS,
        from: { ...s.position },
        to: choice.point,
      };
      this.ctx.bus.emit('enemy_telegraph', {
        id: this.id,
        kind: 'heavy',
        style: 'hop',
        durationS: cfg.windupS,
      });
      return true;
    }
    const move = s.move;
    move.t += dt;
    const from = move.from!;
    const to = move.to!;
    let air: Vec3 | null = null;
    if (move.phase === 'windup') {
      s.yaw = turnToward(
        s.yaw,
        Math.atan2(to.x - from.x, to.z - from.z),
        d.turnRateDegS,
        dt,
      );
      if (move.t + epsilon >= move.durationS) {
        move.from = { ...s.position };
        move.phase = 'air';
        move.t = 0;
        move.durationS = cfg.airS;
        s.state = 'swing';
        s.stateTimeS = 0;
      }
    } else if (move.phase === 'air') {
      air = leapPosition(move.from!, to, move.t, cfg.airS, cfg.apexM);
      if (move.t + epsilon >= cfg.airS) {
        air = { ...to };
        move.phase = 'recover';
        move.t = 0;
        move.durationS = cfg.recoverS;
        s.state = 'recovery';
        s.stateTimeS = 0;
      }
    } else if (move.t + epsilon >= move.durationS) {
      delete s.move;
      this.hopTimerS = cfg.intervalS;
      this.transition('reposition');
    }
    let walked = 0;
    if (air) {
      walked = Math.hypot(air.x - s.position.x, air.z - s.position.z);
      this.body.teleport(air);
      s.position = air;
    } else {
      const movement = this.body.move(dt, 0, 0, this.ctx.tuning);
      s.position = movement.position;
    }
    s.speed = walked / dt;
    s.distance += walked;
    updateBodyPose(
      this.previous,
      s,
      d.turnRateDegS,
      dt,
      this.ctx.tuning.enemies,
    );
    this.syncHurtboxes();
    return true;
  }

  syncHurtboxes(): void {
    const s = this.current,
      d = this.definition;
    const knockdownTuning = this.ctx.tuning.vfx.enemyKnockdown;
    this.cover?.restore();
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
    if (!s.knockdown) this.cover?.squash(this.body.body, d.body!.height / 2);
  }

  private cancelCover(): void {
    this.peekGranted = false;
    this.crouching = false;
    if (!this.cover?.active) return;
    this.cover.cancel();
    this.tacticalGoal = undefined;
  }

  private jammed(): boolean {
    return this.deps.statuses?.has(this.id, 'jammed') ?? false;
  }

  /** Dla szerszej kapsuły sprawdzamy też sąsiednie bryły w miejscu wychylenia. */
  private readonly fitsCover = (feet: Vec3): boolean => {
    const body = this.definition.body!;
    const radius = body.moveRadius ?? body.radius;
    if (radius <= this.deps.cover!.map.config.capsuleRadiusM) return true;
    if (!this.coverCapsule) return false;
    const half = body.height / 2;
    const skin = body.controllerOffset;
    Object.assign(this.coverCenter, feet);
    this.coverCenter.y += half + skin;
    return (
      this.deps.world.intersectionWithShape(
        this.coverCenter,
        upright,
        this.coverCapsule,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
      ) === null
    );
  };

  /** Punkt z mapy osłon; false = brak mapy, punktu albo zagłuszenie. */
  private takeCover(target: Vec3, avoidPointId?: number): boolean {
    if (!this.cover || this.jammed()) return false;
    const r = this.ranged;
    const t = this.ctx.tuning.enemies;
    const burstS = (this.burstCount() - 1) * this.burstInterval();
    // Łatwy poziom ma dłuższą przerwę po serii: o tyle samo dłużej trzyma wychylenie.
    const holdS =
      t.cover.peekHoldS * Math.max(1, this.deps.difficulty?.burstBreak ?? 1);
    const point = this.cover.take(
      {
        from: { ...this.current.position },
        threat: target,
        minThreatM: r.preferredRange - r.rangeTolerance,
        maxThreatM: this.maxRange,
        ...(avoidPointId !== undefined ? { avoidPointId } : {}),
      },
      {
        preferredRangeM: r.preferredRange,
        muzzleM: r.muzzle.y,
        peekOutS: Math.max(t.cover.peekOutS, this.aimDuration()),
        peekHoldS: Math.max(holdS, burstS + t.cover.peekInS),
      },
      {
        losBlocked: (from, to) => !clearWorld(this.deps, from, to),
        fits: this.fitsCover,
        // Tylko prosta droga całej sylwetki, z obecnej pozycji.
        reachable: (from, to) => {
          const dx = to.x - from.x,
            dz = to.z - from.z;
          const length = Math.hypot(dx, dz);
          return (
            Math.abs(to.y - from.y) <= t.stepHeight &&
            this.body.clearAhead(Math.atan2(dx, dz), length) >= length - 0.05
          );
        },
      },
    );
    if (!point) return false;
    this.peekS = 0;
    this.tacticalGoal = { ...point.position };
    this.transition('reposition');
    return true;
  }

  /** Krok taktyki przy osłonie: ona wybiera stan, ruch i moment strzału. */
  private stepCover(
    dt: number,
    target: Vec3,
    los: boolean,
    distance: number,
  ): void {
    const cover = this.cover!;
    const t = this.ctx.tuning.enemies;
    const s = this.current;
    const point = cover.point!;
    const previous = cover.phase;
    const atPoint =
      Math.hypot(
        point.position.x - s.position.x,
        point.position.z - s.position.z,
      ) <= t.cover.arrivalM &&
      Math.abs(point.position.y - s.position.y) <= t.stepHeight;
    const blocked = !los && !this.lockedPoint();
    if (
      cover.peekDue(dt) &&
      !this.peekGranted &&
      distance <= this.maxRange &&
      this.sinceBurstS >= this.cooldownS() * this.cooldownMul &&
      this.deps.attackGate?.(this.id, this.aimDuration()) !== false &&
      this.engage()
    )
      this.peekGranted = true;
    const command = cover.step(dt, {
      atPoint,
      arrived: atPoint,
      threat: target,
      threatVisibleFromPoint: cover.threatVisible(
        dt,
        target,
        this.ranged.muzzle.y,
        (from, to) => clearWorld(this.deps, from, to),
      ),
      hitTakenS: this.sinceHitS,
      mayShoot: this.peekGranted,
      shotsDone: previous === 'peekHold' && blocked,
      needsReload: false,
    })!;
    const phase = cover.phase;
    if (!phase) {
      // Koniec pobytu (limit wychyleń, zajście z boku, nieudane dojście): zmiana miejsca.
      this.cancelCover();
      cover.cancel();
      this.tacticalGoal = undefined;
      this.transition('reposition');
      this.takeCover(target, point.id);
      return;
    }
    this.tacticalGoal = command.moveTo ? { ...command.moveTo } : undefined;
    this.crouching = command.crouch && atPoint;
    const peeking = phase === 'peekOut' || phase === 'peekHold';
    if (!peeking) {
      this.peekGranted = false;
      this.releaseToken();
    }
    const state: EnemyState =
      phase === 'peekOut'
        ? 'aim'
        : phase === 'peekHold'
          ? 'burst'
          : phase === 'travel' || phase === 'leave'
            ? 'reposition'
            : 'cooldown';
    if (s.state !== state) {
      if (s.state === 'burst') this.sinceBurstS = 0;
      if (state === 'aim') this.salvoActive = this.salvoReady(distance);
      this.transition(state);
    }
    const locked = this.lockedPoint();
    const yaw = locked
      ? Math.atan2(locked.x - s.position.x, locked.z - s.position.z)
      : Math.atan2(target.x - s.position.x, target.z - s.position.z);
    s.yaw = turnToward(s.yaw, yaw, this.definition.turnRateDegS, dt);
    if (peeking) this.track(target);
    if (
      command.fire === 'aimed' &&
      !blocked &&
      this.shots < this.burstCount() &&
      s.stateTimeS + epsilon >= this.nextShotS
    ) {
      this.fire(this.aimPoint ?? target);
      this.shots++;
      this.nextShotS += this.burstInterval();
    }
  }

  /** Zapowiedź celowania: dłuższa przed salwą rakiet Mecha. */
  private aimDuration(): number {
    return this.salvoActive
      ? this.definition.salvo!.telegraphS
      : this.ranged.aimTelegraphS;
  }

  private burstCount(): number {
    return this.salvoActive
      ? this.definition.salvo!.count
      : this.ranged.burstCount;
  }

  private burstInterval(): number {
    return this.salvoActive
      ? this.definition.salvo!.spacingS
      : this.ranged.burstIntervalS;
  }

  /** Salwa gotowa: odnowienie minęło, cel w zasięgu rakiet. */
  private salvoReady(distance: number): boolean {
    const salvo = this.definition.salvo;
    return !!salvo && this.salvoTimerS <= 0 && distance >= salvo.minRangeM;
  }

  /** Rakieta nr `shots` salwy: wyloty rozstawione bokiem, kierunki rozchodzą się wachlarzem. */
  private fireSalvoRocket(aim: Vec3): void {
    const salvo = this.definition.salvo!;
    const ordnance = this.deps.ordnance;
    if (!ordnance) return;
    const k = this.shots - (salvo.count - 1) / 2;
    const { position: p, yaw } = this.current;
    const m = salvo.muzzle;
    const origin = {
      x: p.x + Math.cos(yaw) * (m.x + k * salvo.spreadM) + Math.sin(yaw) * m.z,
      y: p.y + m.y,
      z: p.z - Math.sin(yaw) * (m.x + k * salvo.spreadM) + Math.cos(yaw) * m.z,
    };
    const dx = aim.x - origin.x,
      dz = aim.z - origin.z;
    const fan = (k * salvo.fanDeg * Math.PI) / 180;
    const cos = Math.cos(fan),
      sin = Math.sin(fan);
    ordnance.fireRocket(
      this.id,
      origin,
      { x: dx * cos + dz * sin, y: aim.y - origin.y, z: dz * cos - dx * sin },
      Math.hypot(dx, dz),
      salvo,
      this.scaledBlast(salvo.damage),
    );
    if (this.shots === 0) this.salvoTimerS = salvo.everyS;
    this.current.shotTimeS = 0;
  }

  private hasOrdnance(): boolean {
    const d = this.definition;
    return !!(d.grenade || d.mortar || d.rocket || d.mines);
  }

  /** Przerwa po serii; Minerka stawia miny co `intervalS`. */
  private cooldownS(): number {
    return (
      ((this.current.role === 'suppress'
        ? this.ctx.tuning.enemies.tactics.suppressBreak
        : 1) *
        (this.definition.mines?.intervalS ?? this.definition.cooldownS)) /
      attackRate(this.stats)
    );
  }

  /** Obrażenia ładunku przeskalowane jak pocisk (poziom zagrożenia, trudność). */
  private scaledBlast(value: number): number {
    const base = this.ranged.projectileDamage;
    return base > 0 ? (value * this.stats.get('damage')) / base : value;
  }

  /** B-Z14: zamiast pocisku Strzelec rzuca granat, znakuje moździerz, wystrzeliwuje rakietę albo stawia minę. */
  private launchOrdnance(aim: Vec3): void {
    const d = this.definition;
    const ordnance = this.deps.ordnance;
    if (!ordnance) return;
    const origin = this.muzzle();
    const live = this.indirect ? null : this.deps.getTarget();
    const target: OrdnanceTarget = this.indirect
      ? this.remembered
      : {
          position: { ...aim },
          ...(live?.velocity ? { velocity: live.velocity } : {}),
          ...(live?.height !== undefined ? { height: live.height } : {}),
        };
    let launched = false;
    this.cooldownMul = 1;
    if (d.grenade) {
      launched = ordnance.throwGrenade(
        this.id,
        this.rng,
        origin,
        target,
        d.grenade,
        this.scaledBlast(d.grenade.damage),
      );
      if (launched && !clearWorld(this.deps, origin, aim))
        this.cooldownMul = d.grenade.noLosCooldownScale;
    } else if (d.mortar) {
      launched = ordnance.fireMortar(
        this.id,
        origin,
        target,
        d.mortar,
        this.scaledBlast(d.mortar.damage),
      );
    } else if (d.rocket) {
      const dx = aim.x - origin.x,
        dy = aim.y - origin.y,
        dz = aim.z - origin.z;
      launched = ordnance.fireRocket(
        this.id,
        origin,
        { x: dx, y: dy, z: dz },
        Math.hypot(dx, dz),
        d.rocket,
        this.scaledBlast(d.rocket.damage),
      );
    } else if (d.mines) {
      const p = this.current.position;
      const dx = aim.x - p.x,
        dz = aim.z - p.z;
      const length = Math.hypot(dx, dz) || 1;
      launched = ordnance.placeMine(
        this.id,
        {
          x: p.x + (dx / length) * d.mines.placeAheadM,
          y: p.y,
          z: p.z + (dz / length) * d.mines.placeAheadM,
        },
        d.mines,
        this.scaledBlast(d.mines.damage),
      );
    }
    // Nieudany rzut (zasłonięty tor, poza zasięgiem, limit min) ponawia po krótkiej przerwie.
    if (!launched) this.cooldownMul = 0.35;
    else this.current.shotTimeS = 0;
  }

  /** B-Z19: snapshot dla widoku — stożek ognia Miotacza i sieć Łapacza (zapowiedź, lot). */
  private publishReach(): void {
    const d = this.definition;
    const s = this.current;
    if (d.cone)
      s.reach = {
        flame: {
          on: s.state === 'burst',
          origin: this.muzzle(),
          yaw: s.yaw,
          rangeM: d.cone.rangeM,
          halfAngleDeg: d.cone.angleDeg / 2,
        },
      };
    else if (d.net)
      s.reach = {
        net: {
          windup: s.state === 'aim',
          ...(this.net ? { flight: { ...this.net.position } } : {}),
        },
      };
  }

  /**
   * B-Z20: bariera Bastionu (łuk z kolidera, emiter) i laser Znacznika. Laser świeci, gdy gracz jest w pasmie
   * i w linii wzroku; po `lockS` ciągłego kontaktu nakłada status oznaczenia (obrażenia ×1,3 z statusu).
   */
  private stepZone(
    dt: number,
    target: ReturnType<EnemyDependencies['getTarget']>,
    los: boolean,
    distance: number,
  ): void {
    const s = this.current;
    const d = this.definition;
    if (this.bastion && d.barrier) {
      const pose = { position: s.position, yaw: s.yaw };
      this.bastion.step(dt, pose, target?.position ?? null);
      s.zone = {
        barrier: {
          active: this.bastion.active,
          downS: this.bastion.downS,
          center: barrierCenter(pose, d.barrier.standoffM),
          yaw: s.yaw,
          widthM: d.barrier.widthM,
          heightM: d.barrier.heightM,
          standoffM: d.barrier.standoffM,
          sagM: d.barrier.sagM,
          emitter: {
            at: emitterPoint(pose, d.barrier),
            radiusM: d.barrier.emitter.radiusM,
            health: this.bastion.emitterHealth,
          },
          hits: this.bastion.hits.map((h) => ({
            at: { ...h.at },
            ageS: h.ageS,
          })),
        },
      };
    }
    if (this.marker && d.mark) {
      const m = d.mark;
      const contact =
        !!target &&
        los &&
        !this.isStunned() &&
        !(this.deps.statuses?.has(this.id, 'jammed') ?? false) &&
        inMarkBand(m, distance);
      if (contact && this.marker.contactS === 0)
        this.ctx.bus.emit('enemy_telegraph', {
          id: this.id,
          kind: 'mark',
          durationS: m.lockS,
          point: { ...s.position },
        });
      if (this.marker.step(dt, contact) && target)
        this.deps.statuses?.apply?.(
          target.id,
          { id: m.statusId, durationS: m.markS },
          this.id,
        );
      s.zone = target
        ? {
            laser: {
              on: contact,
              from: this.muzzle(),
              to: chestOf(target.position, target.height),
              progress: this.marker.progress,
            },
          }
        : {};
    }
  }

  /** Bastion staje przed najbliższym strzelcem, na linii strzelec–gracz; bez strzelców walczy jak Strzelec. */
  private guardPost(player: Vec3): void {
    const b = this.definition.barrier;
    if (!b) return;
    const s = this.current;
    const goal = guardGoal(
      { position: s.position, yaw: s.yaw },
      this.id,
      this.definition.id,
      this.deps.allies?.() ?? [],
      player,
      b,
    );
    if (!goal || Math.hypot(goal.x - s.position.x, goal.z - s.position.z) < 0.6)
      return;
    this.tacticalGoal = goal;
  }

  /** Tik stożka ognia: obrażenia i podpalenie, gdy gracz jest w kącie, zasięgu i linii ognia. */
  private fireCone(): void {
    const c = this.definition.cone!;
    const target = this.deps.getTarget();
    this.current.shotTimeS = 0;
    if (!target) return;
    const origin = this.muzzle();
    const point = { ...target.position };
    if (
      !inCone(origin, this.current.yaw, point, c.rangeM, c.angleDeg) ||
      !clearWorld(this.deps, origin, point)
    )
      return;
    const dx = point.x - origin.x;
    const dz = point.z - origin.z;
    const length = Math.hypot(dx, dz) || 1;
    this.deps.damage.deal(target.id, {
      source: this.id,
      amount: this.scaledBlast(c.damagePerTick),
      tags: ['#fire'],
      point,
      dir: { x: dx / length, y: 0, z: dz / length },
      statuses: [{ id: 'burning', durationS: c.burnS }],
    });
  }

  /** Rzut sieci: pocisk po łuku w zamrożony punkt celowania; poza zasięgiem rzut przepada. */
  private throwNet(aim: Vec3): void {
    const n = this.definition.net!;
    const p = this.current.position;
    const distance = Math.hypot(aim.x - p.x, aim.z - p.z);
    this.cooldownMul = 1;
    if (distance < n.minRangeM || distance > n.maxRangeM) {
      this.cooldownMul = 0.35;
      return;
    }
    this.current.shotTimeS = 0;
    this.net = new Flight({
      from: this.muzzle(),
      to: { ...aim },
      speedMS: n.speedMS,
      apexM: n.apexM,
      overshootM: n.overshootM,
      hitRadiusM: n.hitRadiusM,
    });
  }

  private stepNet(dt: number): void {
    const net = this.net;
    if (!net) return;
    const n = this.definition.net!;
    const target = this.deps.getTarget();
    const result = net.step(
      dt,
      target
        ? {
            center: target.position,
            radiusM: 0.35,
            halfHeightM: (target.height ?? 1.8) / 2,
          }
        : null,
      (a, b) => !clearWorld(this.deps, a, b),
    );
    if (result === 'flying') return;
    this.net = null;
    if (result !== 'hit' || !target) return;
    this.deps.control?.apply(target.id, 'net', 0, n.rootS, this.id);
    this.ctx.bus.emit('camera_shake', {
      intensity: 0.2,
      durationS: 0.2,
      dir: { x: 0, y: 0, z: 1 },
    });
  }

  private fire(target: Vec3): void {
    if (this.definition.cone) {
      this.fireCone();
      return;
    }
    if (this.definition.net) {
      this.throwNet(target);
      return;
    }
    if (this.salvoActive) {
      this.fireSalvoRocket(target);
      return;
    }
    if (this.hasOrdnance()) {
      this.launchOrdnance(target);
      return;
    }
    const origin = this.muzzle();
    // Zamrożony punkt strzału (`aimLockS`) to obietnica dla gracza: bez wyprzedzenia.
    const at =
      this.ranged.aimLockS === undefined
        ? leadPoint(
            this.deps,
            origin,
            target,
            this.ranged.projectileSpeed,
            this.ctx.tuning.enemies.leadMaxS,
          )
        : target;
    const dx = at.x - origin.x,
      dy = at.y - origin.y,
      dz = at.z - origin.z;
    const spread =
      ((this.ranged.spreadDeg * Math.PI) / 180) *
      (this.current.role === 'suppress'
        ? this.ctx.tuning.enemies.tactics.suppressSpread
        : 1);
    const yaw =
      (this.definition.kind === 'turret'
        ? this.current.yaw
        : Math.atan2(dx, dz)) + this.rng.float(-spread, spread);
    const pitch =
      Math.atan2(dy, Math.hypot(dx, dz)) + this.rng.float(-spread, spread);
    this.current.shotTimeS = 0;
    this.projectiles.spawn({
      owner: this.id,
      team: 'enemy',
      origin,
      dir: {
        x: Math.sin(yaw) * Math.cos(pitch),
        y: Math.sin(pitch),
        z: Math.cos(yaw) * Math.cos(pitch),
      },
      speed: this.ranged.projectileSpeed,
      damage: this.stats.get('damage'),
      lifetimeS: this.ranged.projectileLifetimeS,
      tags: this.ranged.projectileTags ?? ['#gun'],
    });
    if (this.definition.muzzleLeft) {
      this.current.shotLeft = this.leftNext;
      this.leftNext = !this.leftNext;
    }
  }

  /**
   * Najbliższy punkt (pierścienie co 1/3 promienia) osiągalny prostą drogą, z podłożem i dość
   * szeroki dla kapsuły: zasłonięty od celu (`visible` false, osłona) albo z linią strzału w zasięgu
   * (`visible` true, wychylenie). W pierścieniu wygrywa punkt najmniej bliższy celowi niż dolna
   * granica pasma; remis — pierwsza próbka od kąta `offset`.
   */
  private findSpot(
    origin: Vec3,
    target: Vec3,
    radiusM: number,
    offset: number,
    visible: boolean,
  ): Vec3 | null {
    const t = this.ctx.tuning.enemies;
    const lift = this.ranged.muzzle.y;
    const from = { ...origin, y: origin.y + lift };
    const width = this.definition.body!.radius;
    const near = this.ranged.preferredRange - this.ranged.rangeTolerance;
    for (const ring of [1 / 3, 2 / 3, 1]) {
      const radius = radiusM * ring;
      let best: Vec3 | null = null;
      let bestScore = Infinity;
      for (let i = 0; i < t.coverSamples; i++) {
        const angle = offset + (i * Math.PI * 2) / t.coverSamples;
        const goal = {
          x: origin.x + Math.sin(angle) * radius,
          y: origin.y,
          z: origin.z + Math.cos(angle) * radius,
        };
        const reach = Math.hypot(target.x - goal.x, target.z - goal.z);
        const score = Math.max(0, near - reach);
        if (score >= bestScore || (visible && reach > this.maxRange)) continue;
        const eye = { ...goal, y: goal.y + lift };
        if (
          clearWorld(this.deps, eye, target) !== visible ||
          !clearWorld(this.deps, from, eye) ||
          clearWorld(this.deps, eye, {
            ...goal,
            y: goal.y - t.coverGroundProbeM,
          })
        )
          continue;
        // Promienie na bokach kapsuły eliminują punkty przy zbyt wąskich przejściach.
        if (
          ![1, -1].every((side) =>
            clearWorld(
              this.deps,
              {
                x: from.x + Math.cos(angle) * width * side,
                y: from.y,
                z: from.z - Math.sin(angle) * width * side,
              },
              {
                x: eye.x + Math.cos(angle) * width * side,
                y: eye.y,
                z: eye.z - Math.sin(angle) * width * side,
              },
            ),
          )
        )
          continue;
        best = goal;
        bestScore = score;
      }
      if (best) return best;
    }
    return null;
  }

  private seekCover(target: Vec3): void {
    const t = this.ctx.tuning.enemies;
    // Osłona tylko dla Strzelca: Snajper po strzale zostaje na pozycji (F2-13).
    if (
      this.current.role === 'suppress' ||
      // W obejściu po serii idzie dalej.
      (this.current.role === 'flank' && (this.orders?.travelS ?? 0) > 0) ||
      this.indirect ||
      this.definition.kind !== 'gunner' ||
      this.definition.stationary ||
      this.definition.barrier ||
      this.coverPhase ||
      this.cover?.active ||
      this.evadeS > 0 ||
      this.tacticRetryS > 0
    )
      return;
    this.tacticRetryS = t.tacticRetryS;
    if (!this.rng.chance(this.deps.difficulty?.coverUse ?? 0)) return;
    if (this.takeCover(target)) return;
    const p = this.current.position;
    const goal = this.findSpot(
      p,
      target,
      t.coverRadiusM,
      this.rng.float(0, Math.PI * 2),
      false,
    );
    if (!goal) return;
    this.peekS = 0;
    this.coverExit = { ...p };
    this.tacticalGoal = goal;
    this.coverPhase = 'travel';
    this.coverS = t.coverTravelS;
    this.coverCheckS = 0;
    this.transition('reposition');
  }

  /** Bez linii strzału: wyjście zza przeszkody do najbliższego miejsca, z którego widać cel. */
  private seekPeek(target: Vec3): void {
    const t = this.ctx.tuning.enemies;
    this.peekRetryS = t.tacticRetryS;
    const p = this.current.position;
    const goal = this.findSpot(
      p,
      target,
      t.peekRadiusM,
      Math.atan2(target.x - p.x, target.z - p.z),
      true,
    );
    if (!goal) return;
    this.tacticalGoal = goal;
    this.peekS = t.coverTravelS;
  }

  private updateCover(dt: number, target: Vec3): void {
    if (!this.coverPhase) return;
    this.coverS -= dt;
    const p = this.current.position;
    // Widoczność z osłony sprawdzana co `coverCheckS` (cache), nie co klatkę.
    this.coverCheckS -= dt;
    if (this.coverCheckS <= epsilon) {
      this.coverCheckS = this.ctx.tuning.enemies.coverCheckS;
      this.coverHidden =
        !this.hasLos(target) &&
        !clearWorld(this.deps, { ...p, y: p.y + this.ranged.muzzle.y }, target);
    }
    const hidden = this.coverHidden;
    if (this.coverPhase === 'travel' && hidden) {
      this.coverPhase = 'hold';
      this.coverS = this.ctx.tuning.enemies.coverHoldS;
      this.tacticalGoal = undefined;
      this.transition('cooldown');
    } else if (
      this.coverPhase === 'hold' &&
      (this.coverS <= epsilon || !hidden)
    ) {
      // Wychylenie z osłony w najbliższe miejsce z linią strzału; bez niego powrót na starą pozycję.
      this.coverPhase = 'exit';
      this.coverS = this.ctx.tuning.enemies.coverTravelS;
      this.tacticalGoal =
        this.findSpot(
          p,
          target,
          this.ctx.tuning.enemies.peekRadiusM,
          Math.atan2(target.x - p.x, target.z - p.z),
          true,
        ) ??
        this.coverExit ??
        undefined;
      this.transition('reposition');
    } else if (
      this.coverPhase !== 'hold' &&
      (this.coverS <= epsilon ||
        (this.coverPhase === 'exit' && !hidden) ||
        (this.coverPhase === 'exit' &&
          this.tacticalGoal &&
          Math.hypot(this.tacticalGoal.x - p.x, this.tacticalGoal.z - p.z) <=
            this.ctx.tuning.enemies.tacticArrivalM))
    ) {
      this.coverPhase = null;
      this.tacticalGoal = undefined;
      this.transition('reposition');
    }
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
        this.cover?.reset(this.current);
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
    const s = this.current,
      d = this.definition,
      r = this.ranged;
    s.stateTimeS += dt;
    if (s.shotTimeS !== undefined) s.shotTimeS += dt;
    if (s.burstAgeS !== undefined) s.burstAgeS += dt;
    s.speed = 0;
    this.salvoTimerS = Math.max(0, this.salvoTimerS - dt);
    this.radiators?.tick(dt);
    this.stepNet(dt);
    if (s.state === 'dead') {
      // Kopia rozpada się w szum: model gaśnie i migocze do końca animacji śmierci.
      if (this.isDecoy && s.death)
        s.cloak = snapshotOf(
          Math.max(0, 1 - s.stateTimeS / s.death.durationS),
          1,
          1,
        );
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
      return;
    }
    this.holdStun();
    this.tacticRetryS = Math.max(0, this.tacticRetryS - dt);
    this.sinceBurstS += dt;
    this.sinceHitS += dt;
    this.evadeS = Math.max(0, this.evadeS - dt);
    this.peekRetryS = Math.max(0, this.peekRetryS - dt);
    const live = this.deps.getTarget();
    const orders = this.orders;
    const camp = orders?.camp;
    const artillery = !!(d.grenade || d.mortar) && !!camp;
    const flush = artillery && camp.leftS > 0 && live?.id === camp.last.id;
    const unseen = artillery && !camp.visible;
    const offer = flush && !camp.used;
    if (offer && !this.indirect) {
      this.remembered.id = camp.last.id;
      this.remembered.height = camp.last.height;
      Object.assign(this.remembered.position, camp.last.position);
    }
    const target: ReturnType<EnemyDependencies['getTarget']> =
      live && (this.indirect || offer) ? this.remembered : live;
    const dx = target ? target.position.x - s.position.x : 0;
    const dz = target ? target.position.z - s.position.z : 0;
    const distance = Math.hypot(dx, dz);
    const los =
      target !== null &&
      !target.guessed &&
      (this.indirect ||
        offer ||
        (!unseen && !flush && this.hasLos(target.position)));
    s.targetDistanceM = los && !this.indirect && !offer ? distance : undefined;
    const regroup = s.shaken && s.state !== 'aim' && s.state !== 'burst';
    const maneuver = orders?.moving || regroup;
    // Za osłoną walczy dalej także z zapamiętaną pozycją gracza.
    const lost = target?.guessed && !this.cover?.active;
    if (maneuver || flush || unseen || lost) {
      this.cancelCover();
      this.coverPhase = null;
      this.tacticalGoal = undefined;
      this.peekS = 0;
      if (flush && !this.indirect && (s.state === 'aim' || s.state === 'burst'))
        this.transition('reposition');
    }
    // Zagłuszony albo bez celu porzuca osłonę i zwalnia punkt.
    if (this.cover?.active && (!target || this.jammed())) {
      this.cancelCover();
      this.transition('reposition');
    }
    if (this.decoys || this.isDecoy)
      this.stepDecoys(
        dt,
        target !== null && los && !this.isStunned(),
        distance,
      );
    this.publishMachine();
    this.publishReach();
    this.stepZone(dt, target, los, distance);
    if (d.hop && this.stepHop(dt, target)) return;
    // Zagłuszony (EMP, haker) nie celuje ani nie strzela, dopóki trwa status.
    const jammed = this.jammed();
    // Widzi cel w zasięgu strzału: walczy z miejsca, zamiast iść trasą do gracza. Za blisko
    // najpierw odchodzi; strzela z bliska dopiero, gdy odwrót trwa `closeShotAfterS` (np. przyparty do ściany).
    const engage =
      los &&
      distance <= this.maxRange &&
      (offer
        ? distance >= (d.grenade ?? d.mortar)!.minRangeM
        : distance >=
            this.ranged.preferredRange - this.ranged.rangeTolerance - epsilon ||
          (s.state === 'reposition' &&
            s.stateTimeS >= this.ctx.tuning.enemies.closeShotAfterS));
    if (this.peekS > epsilon) {
      this.peekS -= dt;
      const goal = this.tacticalGoal;
      if (
        los ||
        !goal ||
        this.peekS <= epsilon ||
        Math.hypot(goal.x - s.position.x, goal.z - s.position.z) <=
          this.ctx.tuning.enemies.tacticArrivalM
      ) {
        this.peekS = 0;
        this.tacticalGoal = undefined;
      }
    }
    if (
      this.evadeS <= epsilon &&
      !this.coverPhase &&
      !this.cover?.active &&
      this.peekS <= epsilon
    )
      this.tacticalGoal = undefined;
    if (
      d.barrier &&
      target &&
      !this.moveGoal &&
      s.state !== 'stunned' &&
      this.evadeS <= epsilon &&
      !this.coverPhase &&
      this.peekS <= epsilon
    )
      this.guardPost(target.position);
    if (
      target &&
      !target.guessed &&
      !maneuver &&
      !flush &&
      !los &&
      !this.definition.stationary &&
      !this.wheels &&
      (!this.moveGoal || this.routeToPlayer) &&
      s.state === 'reposition' &&
      !this.coverPhase &&
      !this.cover?.active &&
      this.evadeS <= epsilon &&
      this.peekS <= epsilon &&
      this.peekRetryS <= epsilon &&
      distance <= this.maxRange
    )
      this.seekPeek(target.position);
    const busy =
      this.coverPhase !== null ||
      (this.cover?.active ?? false) ||
      this.peekS > epsilon;
    // Pełna zapowiedź z linią strzału ma skończyć się strzałem, a nie dalszym marszem trasą.
    const committed =
      los &&
      distance <= this.maxRange &&
      (s.state === 'aim' || s.state === 'burst');
    const march = orders?.moving
      ? this.moveGoal
      : this.indirect || offer
        ? undefined
        : this.moveGoal &&
            // Wieżyczka jezdna kończy przerwę po serii, zanim ruszy trasą.
            !(this.wheels && s.state === 'cooldown') &&
            (!target ||
              (this.routeToPlayer
                ? !busy &&
                  !engage &&
                  !committed &&
                  // Bez linii strzału idzie do gracza także ostatnim prostym odcinkiem, zamiast stać za osłoną.
                  (!los ||
                    this.moveGoalFinal === false ||
                    distance > this.maxRange)
                : distance >
                  (this.carry?.defendRangeM ??
                    this.ctx.tuning.modes.conquest.detectRangeM)))
          ? this.moveGoal
          : undefined;
    // Marsz do celu trybu przerywa manewr osłony (stary punkt przesłaniałby marsz).
    if (march && busy) {
      this.cancelCover();
      this.coverPhase = null;
      this.coverExit = null;
      this.peekS = 0;
      this.tacticalGoal = undefined;
    }
    if (
      target &&
      !lost &&
      !flush &&
      !unseen &&
      !this.indirect &&
      !maneuver &&
      !march &&
      !s.controlled &&
      s.state !== 'stunned'
    ) {
      const health = this.deps.damage.health(this.id);
      // Z mapą osłon pierwsze zauważenie gracza to od razu okazja do schowania się.
      if (
        this.cover &&
        !this.sighted &&
        los &&
        distance <= this.maxRange &&
        !this.jammed()
      ) {
        this.sighted = true;
        this.seekCover(target.position);
      }
      // Trafiony na otwartej przestrzeni albo ranny szuka osłony (nie przerywa celowania i serii).
      if (
        (this.hurt && s.state !== 'aim' && s.state !== 'burst') ||
        (health &&
          health.current / health.max <= this.ctx.tuning.enemies.coverLowHp)
      )
        this.seekCover(target.position);
      this.updateCover(dt, target.position);
      if (this.cover?.active)
        this.stepCover(dt, target.position, los, distance);
    }
    this.hurt = false;
    const pressure = this.deps.director?.pressure?.() ?? false;
    if (!pressure) {
      this.pressureSeen = false;
      this.pressureReady = false;
    } else if (!this.pressureSeen) {
      this.pressureSeen = true;
      this.pressureReady = this.rng.chance(
        this.deps.difficulty?.groupAttack ?? 0,
      );
      if (
        this.pressureReady &&
        s.state === 'cooldown' &&
        !this.coverPhase &&
        !this.cover?.active
      )
        this.transition('reposition');
    }
    if (s.state === 'stunned') {
      if (s.stateTimeS + epsilon >= this.stunS)
        this.transition(target ? 'reposition' : 'idle');
    } else if (march || regroup) {
      if (s.state !== 'reposition') this.transition('reposition');
    } else if (!target) {
      if (s.state !== 'idle') this.transition('idle');
    } else if (this.coverPhase || this.cover?.active || this.evadeS > epsilon) {
      // Taktyczne przemieszczenie i pełny czas za osłoną blokują rozpoczęcie celowania.
    } else {
      // Po zamrożeniu celu Snajper patrzy w zamrożony punkt i nie przerywa strzału,
      // gdy gracz zejdzie z linii albo schowa się — strzał leci w zapowiedziane miejsce.
      const locked = this.lockedPoint();
      const yaw = locked
        ? Math.atan2(locked.x - s.position.x, locked.z - s.position.z)
        : Math.atan2(dx, dz);
      const delta = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
      const turn = ((d.turnRateDegS * Math.PI) / 180) * dt;
      s.yaw += Math.max(-turn, Math.min(turn, delta));
      if (s.state === 'idle') this.transition('reposition');
      if (
        (s.state === 'aim' || s.state === 'burst') &&
        ((!los && !locked) || jammed)
      )
        this.transition('reposition');
      if (
        s.state === 'reposition' &&
        los &&
        (d.kind === 'turret'
          ? distance <= d.attackRange && (this.wheels?.settled ?? true)
          : engage) &&
        Math.abs(delta) <= turn + epsilon &&
        !jammed &&
        !d.mark &&
        this.deps.attackGate?.(
          this.id,
          this.salvoReady(distance) ? d.salvo!.telegraphS : r.aimTelegraphS,
        ) !== false &&
        this.engage()
      ) {
        this.salvoActive = this.salvoReady(distance);
        if (offer) {
          this.indirect = true;
          camp.used = true;
        }
        this.transition('aim');
      } else if (
        s.state === 'aim' &&
        s.stateTimeS + epsilon >= this.aimDuration()
      )
        this.transition('burst');
      else if (
        s.state === 'cooldown' &&
        s.stateTimeS + epsilon >= this.cooldownS() * this.cooldownMul
      )
        this.transition('reposition');
      if (s.state === 'aim' || s.state === 'burst') this.track(target.position);
      if (s.state === 'burst' && s.stateTimeS + epsilon >= this.nextShotS) {
        this.fire(this.aimPoint ?? target.position);
        this.shots++;
        this.nextShotS += this.burstInterval();
        if (this.shots >= this.burstCount()) {
          this.transition('cooldown');
          this.wheels?.relocate();
          if (!flush) this.seekCover(target.position);
        }
      }
    }
    if (d.stationary) return;
    if (this.wheels) {
      this.stepWheels(dt, target?.position ?? null, los, distance, march);
      return;
    }
    let vx = 0,
      vz = 0;
    // Zaporowy podchodzi między seriami na skuteczny dystans i dopiero tam trzyma linię.
    const advance =
      s.role === 'suppress' &&
      los &&
      !this.indirect &&
      !offer &&
      distance > r.preferredRange + r.rangeTolerance;
    // Przy widocznym celu czeka na token tam, gdzie stoi (bez krążenia po slotach wokół gracza).
    const goal =
      this.tacticalGoal ?? (march && s.state === 'reposition' ? march : null);
    if (goal) {
      const gx = goal.x - s.position.x,
        gz = goal.z - s.position.z;
      const gap = Math.hypot(gx, gz);
      // Węzeł pośredni trasy: bez zatrzymania i hamowania przed nim.
      const via = goal === march && this.moveGoalFinal === false;
      if (
        gap >
        (march && !via
          ? orders?.moving
            ? this.ctx.tuning.enemies.tacticArrivalM
            : this.ctx.tuning.modes.conquest.goalStopM
          : epsilon)
      ) {
        // Droga do osłony jest sprawdzona z góry; próba ściany odbijałaby tuż przed nią.
        // Trasa nawigacji sama omija ściany. Krok w bok przed narożnikiem mebla odbijał wroga w kółko.
        const straight = Math.atan2(gx, gz);
        const heading = this.cover?.active
          ? straight
          : via
            ? this.nudge.heading(
                straight,
                dt,
                s.position,
                this.stats.get('moveSpeed'),
                this.ctx.tuning.enemies.nudge,
              )
            : this.steer(dt, straight, this.strafe);
        if (march) s.yaw = turnToward(s.yaw, heading, d.turnRateDegS, dt);
        const braking =
          this.ctx.tuning.enemies.brakingMps2 * (d.body?.locomotionScale ?? 1);
        const speed = Math.min(
          this.stats.get('moveSpeed'),
          via ? Infinity : arrivalSpeed(gap, braking, dt),
        );
        vx = Math.sin(heading) * speed;
        vz = Math.cos(heading) * speed;
      }
    } else if (
      (s.state === 'reposition' || (advance && s.state === 'cooldown')) &&
      !this.coverPhase &&
      !this.cover?.active &&
      !regroup &&
      !(s.role === 'suppress' && los && !advance) &&
      target &&
      distance > epsilon
    ) {
      const radial =
        !los || distance > this.maxRange || advance
          ? 1
          : distance < r.preferredRange - r.rangeTolerance
            ? -1
            : 0;
      // Krok w bok w obie strony na zmianę zamiast ciągłego okrążania gracza.
      if (los && radial === 0) {
        this.strafeS += dt;
        if (this.strafeS >= this.ctx.tuning.enemies.strafeFlipS) {
          this.strafeS = 0;
          this.strafe = -this.strafe;
        }
      }
      // Próba ściany w kierunku faktycznego ruchu (cofanie się sprawdza ścianę za plecami).
      this.steer(
        dt,
        radial !== 0
          ? Math.atan2(dx * radial, dz * radial)
          : Math.atan2(dz * this.strafe, -dx * this.strafe),
        0,
      );
      const lateral = this.avoid ? this.strafe : this.strafe * r.strafeScale;
      const norm = Math.hypot(radial, lateral) || 1;
      const speed = this.stats.get('moveSpeed');
      vx = ((dx * radial + dz * lateral) / distance / norm) * speed;
      vz = ((dz * radial - dx * lateral) / distance / norm) * speed;
    }
    for (const neighbor of this.deps.getLocalNeighbors?.() ??
      this.deps.getNeighbors?.() ??
      []) {
      if (
        this.coverPhase === 'hold' ||
        (this.cover?.active && this.cover.phase !== 'travel')
      )
        break;
      if (neighbor.id === this.id || neighbor.current.state === 'dead')
        continue;
      let x = s.position.x - neighbor.current.position.x,
        z = s.position.z - neighbor.current.position.z;
      const length = Math.hypot(x, z),
        radius = this.ctx.tuning.enemies.separationRadius;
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
    const movement = this.body.move(dt, vx, vz, this.ctx.tuning);
    if (movement.distance > 0)
      s.heading = Math.atan2(
        movement.position.x - s.position.x,
        movement.position.z - s.position.z,
      );
    if (s.state === 'cooldown' && target) {
      const m = this.ranged.muzzle;
      const sin = Math.sin(s.yaw),
        cos = Math.cos(s.yaw);
      s.aimPitch = Math.atan2(
        target.position.y - movement.position.y - m.y,
        Math.hypot(
          target.position.x - movement.position.x - cos * m.x - sin * m.z,
          target.position.z - movement.position.z + sin * m.x - cos * m.z,
        ),
      );
    } else delete s.aimPitch;
    s.position = movement.position;
    s.speed = movement.distance / dt;
    s.distance += movement.distance;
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
    this.cover?.publish(dt, s, this.crouching);
    this.syncHurtboxes();
  }

  /** Jazda: podwozie wybiera stanowisko i trasę, głowica w marszu patrzy przed siebie. */
  private stepWheels(
    dt: number,
    target: Vec3 | null,
    los: boolean,
    distance: number,
    march: Vec3 | undefined,
  ): void {
    const s = this.current;
    const route =
      march ??
      (target ? (this.routeToPlayer ? this.moveGoal : undefined) : undefined);
    const movement = this.wheels!.step(dt, {
      target,
      los,
      inRange: distance <= this.definition.attackRange,
      distance,
      route: route ?? target,
      guided: !!route,
      via: !!route && this.moveGoalFinal === false,
      hold: s.state === 'aim' || s.state === 'burst' || this.isStunned(),
      speed: this.stats.get('moveSpeed'),
      eyeM: this.ranged.muzzle.y,
    });
    s.position = movement.position;
    s.speed = movement.distance / dt;
    s.distance += movement.distance;
    s.chassis = this.wheels!.snapshot();
    if (march)
      s.yaw = turnToward(
        s.yaw,
        s.chassis.yaw,
        this.definition.turnRateDegS,
        dt,
      );
  }

  /**
   * Próba ściany co `wallProbe / moveSpeed` (+ rozrzut z Rng). Zapisuje `avoid` (1 = omijanie)
   * i zwraca kierunek ruchu: przy ścianie odchylony o 90° w stronę `side`.
   */
  private steer(dt: number, heading: number, side: number): number {
    this.probeS -= dt;
    if (this.probeS <= 0) {
      this.avoid = this.body.wallAhead(
        heading,
        this.ctx.tuning.enemies.wallProbe,
      )
        ? 1
        : 0;
      this.probeS =
        this.ctx.tuning.enemies.wallProbe / this.stats.get('moveSpeed') +
        this.rng.float(0, this.definition.repathJitter);
    }
    return heading + (this.avoid * side * Math.PI) / 2;
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    this.cover?.cancel();
    this.releaseToken();
    this.bastion?.dispose();
    for (const off of this.off.splice(0)) off();
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.body.dispose();
  }
}
