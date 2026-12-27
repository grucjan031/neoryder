import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import { CollisionGroup, interactionGroups } from '../physics';
import { deathDirection, deathDuration } from './enemyDeath';
import { arrivalSpeed, updateBodyPose } from './locomotion';
import { FRIENDLY_FIRE_TAG, Health } from '../combat/damage';
import type { DamageInfo } from '../combat/damage';
import type { ProjectileHit } from '../combat/weapons/projectiles';
import { STUNNED } from '../combat/status/statusSystem';
import type { GameContext } from '../core/context';
import type { Vec3 } from '../core/math';
import { Stats } from '../core/stats';
import { EnemyBody } from './enemyBody';
import {
  aimedPoint,
  direction,
  nearestAnchor,
  physicsArena,
} from './lindPatterns';
import type { LindArena, BarrierPattern, GrabPattern } from './lindPatterns';
import { bossLines } from './bossLines';
import type { BossLines } from './bossLines';
import type {
  BossPattern,
  EnemyDefinition,
  FanPattern,
  KnockPattern,
  MalfunctionPattern,
  RainPattern,
  ShieldPattern,
  SpinPattern,
  SplitPattern,
  SummonPattern,
  ThrowPattern,
} from './enemySchema';
import type {
  Enemy,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
} from './types';

const epsilon = 1e-6;
const POWER_TAG = '#power';
/** Cheaty debug (kill all, hit) przechodzą przez tarczę, żeby dało się przejść progi faz. */
const DEBUG_TAG = '#debug';
/** Obrażenia zadawane sługom w chwili śmierci bossa. */
const BOSS_DEATH_TAG = '#boss_death';
/** Boss6: obrażenia przeniesione z połowy na bossa (nie wracają do połowy). */
const ECHO_TAG = '#echo_link';
const VULNERABLE_SOURCE = 'boss:vulnerable';
const copy = (s: EnemySnapshot): EnemySnapshot => ({
  ...s,
  position: { ...s.position },
});

type DashPattern = Extract<BossPattern, { kind: 'dash' }>;
type BlinkPattern = Extract<BossPattern, { kind: 'blink' }>;
type LineKind = 'deflect' | 'knocked' | 'parried';
/** Wzorce sięgające celu na skale albo pomoście (`approach.highM`): bez nich byłoby tam bezpiecznie. */
const HIGH_PATTERNS: ReadonlySet<BossPattern['kind']> = new Set([
  'fan',
  'summon',
  'rain',
  'blink',
  'throw',
  'split',
]);
type DuelKind = 'combo' | 'dash' | 'blink' | 'rain' | 'spin' | 'throw' | 'swap';

type BossMinion = Pick<Enemy, 'id' | 'removed'> & {
  current: Pick<EnemySnapshot, 'state'> &
    Partial<Pick<EnemySnapshot, 'position'>>;
};
type BossDependencies =
  | EnemyDependencies
  | (Pick<
      EnemyDependencies,
      | 'entities'
      | 'damage'
      | 'hurtboxes'
      | 'getTarget'
      | 'statuses'
      | 'spawnModifiers'
    > & {
      world?: never;
      projectiles: Pick<
        NonNullable<EnemyDependencies['projectiles']>,
        'spawn' | 'addInterceptor'
      > &
        Partial<Pick<NonNullable<EnemyDependencies['projectiles']>, 'reflect'>>;
      spawnEnemy?(id: string, position: Vec3): BossMinion;
      spawnPoints?: readonly Vec3[];
    });

/** Limit po redukcjach DamageSystem: nawet pojedyncze trafienie nie pomija fazy. */
class BossHealth extends Health {
  constructor(
    max: () => number,
    private readonly floor: () => number,
  ) {
    super(max);
  }
  override apply(info: Pick<DamageInfo, 'amount'>): number {
    return super.apply({
      amount: Math.min(info.amount, Math.max(0, this.current - this.floor())),
    });
  }
}

export class Boss implements Enemy {
  readonly id: number;
  readonly stats: Stats;
  previous: EnemySnapshot;
  current: EnemySnapshot;
  removed = false;
  private readonly data;
  private readonly body: EnemyBody | null;
  private readonly health: Health;
  private readonly rng;
  private readonly projectiles;
  private readonly off: (() => void)[] = [];
  private phaseIndex = 0;
  private shiftS = 0;
  private pattern: BossPattern | null = null;
  private minions: { unit: BossMinion; enemyId: string }[] = [];
  /** Pociski wystrzelone przez bossa; po odbiciu zdejmują wytrzymałość tarczy. */
  private readonly ownShots = new Set<number>();
  private reflectedHit = false;
  /** Odbity pocisk przeszedł guard bez tarczy; kontra otwiera się po przyjęciu obrażeń. */
  private counterPending = false;
  private shieldHp = 0;
  private shieldTimeS = 0;
  private shieldPattern: ShieldPattern | BarrierPattern | null = null;
  lindArena?: LindArena;
  private patternsDone = 0;
  private spread = 0;
  private shotIndex = 0;
  get castYaw() {
    return this.current.yaw + this.spread;
  }
  get currentPattern() {
    return this.pattern;
  }
  private pushMotion?: {
    id: number;
    velocity: Vec3;
    remaining: number;
    wallDamage: number;
  };
  private wallHit?: { id: number; damage: number; remaining: number };
  private hold?: {
    id: number;
    remaining: number;
    pattern: GrabPattern;
    raised: number;
  };
  get holdingTarget() {
    return this.hold?.id;
  }
  private stunS = 0;
  private vulnerableS = 0;
  private escorted = false;
  private pools: {
    center: Vec3;
    radiusM: number;
    ageS: number;
    durationS: number;
    damage: number;
  }[] = [];
  private poolTickS = 0;
  private jetTickS = 0;
  /** Szarża lub skok w toku: kierunek, przebyta droga, trafieni. */
  private rush?: {
    yaw: number;
    doneM: number;
    poolM: number;
    from: Vec3;
    to: Vec3;
    hit: Set<number>;
  };
  /** Boss5: cięcia, doskoki, teleport albo deszcz kolców w toku (stan `swing`). */
  private duel?: {
    kind: DuelKind;
    timeS: number;
    index: number;
    hit: Set<number>;
    /** Doskok: kierunek, pozostała droga, przerwa przed następnym. */
    yaw: number;
    leftM: number;
    gapS: number;
    side: number;
    hidden: boolean;
    marks: { center: Vec3; ageS: number }[];
    nextS: number;
    /** Boss6: rzucone ostrza — koniec lotu, chwila zawrócenia i powrotu. */
    blades: { end: Vec3; outS: number; doneS: number; back: boolean }[];
  };
  /** Boss6: żywe połowy z rozszczepienia; po `leftS` wracają i leczą o `mergeHeal`. */
  private echoes: { unit: Boss; leftS: number; mergeHeal: number }[] = [];
  /** Boss6: połowa zna bossa, który ją stworzył; ciosy jednego nie ranią drugiego. */
  private master?: Boss;
  /** Boss6: wzorzec wymuszony po wejściu w fazę (nagłe rozszczepienie). */
  private queued: BossPattern | null = null;
  /** Boss5: odskok w bok w pościgu. */
  private evading?: { yaw: number; leftM: number };
  private evadeS = 0;
  /** Pościg bez postępu: skąd boss nie może ruszyć i od kiedy. */
  private stuck = { x: 0, z: 0, timeS: 0 };
  private readonly lines?: BossLines;
  private lineGapS = 0;
  private tauntS = 0;
  private introS = 0;
  private ring?: {
    pattern: Extract<BossPattern, { kind: 'wave' }>;
    center: Vec3;
    radiusM: number;
    damage: number;
    hit: Set<number>;
  };

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    private readonly deps: BossDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    if (!definition.boss || !definition.body || !deps.projectiles)
      throw new Error('Boss wymaga danych boss, body i ProjectileSystem.');
    this.data = definition.boss;
    if (this.data.deathStyle === 'collapse' && deps.world)
      this.lindArena = physicsArena(
        deps.world,
        deps.entities,
        ctx.tuning.player.controllerOffset,
      );
    this.projectiles = deps.projectiles;
    this.rng = ctx.rng.fork('ai');
    this.id = deps.entities.create(definition.kind, 'enemy');
    this.stats = new Stats({
      maxHealth: definition.maxHealth,
      moveSpeed: definition.moveSpeed,
    });
    for (const mod of deps.spawnModifiers ?? []) this.stats.add(mod);
    this.health = new BossHealth(
      () => this.stats.get('maxHealth'),
      () => this.nextThreshold(),
    );
    const spawn = {
      ...position,
      y: position.y + definition.body.controllerOffset,
    };
    this.current = {
      position: { ...spawn },
      yaw: 0,
      speed: 0,
      state: 'idle',
      stateTimeS: 0,
      distance: 0,
    };
    this.previous = copy(this.current);
    if (this.data.lines) {
      this.lines = bossLines(this.data.lines);
      this.introS = ctx.tuning.enemies.kane.introLineS;
      this.tauntS = this.rng.float(...this.lines.intervalS);
    }
    if (this.data.evade)
      this.evadeS = this.rng.float(...this.data.evade.cooldownS);
    deps.damage.register(this.id, this.health, {
      stats: this.stats,
      invulnerable: () => this.shiftS > epsilon || this.untouchable(),
      guard: (info) => this.guard(info),
    });
    this.body = deps.world
      ? new EnemyBody(deps, this.id, definition.body, spawn, definition)
      : null;
    this.off.push(
      ctx.bus.on('dash_used', ({ user, dir }) => {
        const pattern = this.pattern;
        if (
          pattern?.kind === 'grab' &&
          this.current.state === 'telegraph' &&
          this.deps.getTarget()?.id === user &&
          Math.abs(
            dir.x * Math.cos(this.current.yaw) -
              dir.z * Math.sin(this.current.yaw),
          ) >= pattern.dashLateralMin
        )
          this.transition('recovery');
      }),
      ctx.bus.on('damage_dealt', ({ target, amount }) => {
        if (target !== this.id || this.health.dead) {
          this.counterPending = false;
          return;
        }
        const pending = this.counterPending;
        this.counterPending = false;
        if (
          this.phaseIndex + 1 < this.data.phases.length &&
          this.health.current <= this.nextThreshold()
        )
          this.enterPhase(this.phaseIndex + 1);
        else if (
          this.current.state === 'telegraph' &&
          this.pattern?.kind === 'grab' &&
          amount >= this.pattern.interruptDamage
        )
          this.transition('recovery');
        else if (pending && this.vulnerableS <= epsilon)
          this.openReflectCounter();
      }),
      ctx.bus.on('enemy_killed', ({ id, dir, tags }) => {
        if (id === this.id) {
          this.releaseHold();
          this.ring = this.current.ring = undefined;
          this.pushMotion = undefined;
          this.setPattern(null);
          this.resetShield();
          this.body?.disableCollision();
          this.evading = undefined;
          this.current.duel = undefined;
          this.current.death = {
            dir: deathDirection(dir),
            durationS:
              this.data.deathStyle === 'vanish'
                ? this.data.echo
                  ? ctx.tuning.enemies.twin.echoVanishS
                  : ctx.tuning.enemies.kane.vanishS
                : deathDuration(tags, ctx.tuning.enemies, this.definition),
          };
          if (this.lines) this.say(this.lines.death, true);
          this.transition('dead');
          this.killMinions();
        }
      }),
      ctx.bus.on('entity_despawned', ({ id }) => this.ownShots.delete(id)),
      ctx.bus.on('melee_parried', ({ attacker }) => {
        const kind = this.duel?.kind;
        if (attacker !== this.id || (kind !== 'combo' && kind !== 'blink'))
          return;
        const k = ctx.tuning.enemies.kane;
        this.openCounter(k.parryStunS, k.parryStunS, k.parryVulnerableMult);
        this.sayFrom('parried');
      }),
      ctx.bus.on('player_knocked', ({ id }) => {
        if (id === this.deps.getTarget()?.id) this.sayFrom('knocked');
      }),
      ctx.bus.on('damage_dealt', ({ target, amount, tags }) => {
        const echo = this.echoes.find((e) => e.unit.id === target);
        const link = echo?.unit.data.echo?.linkDamage ?? 0;
        if (
          !echo ||
          this.health.dead ||
          link <= 0 ||
          tags.includes(ECHO_TAG) ||
          tags.includes(BOSS_DEATH_TAG)
        )
          return;
        this.deps.damage.deal(this.id, {
          source: null,
          amount: amount * link,
          tags: [ECHO_TAG],
        });
      }),
      ctx.bus.on('enemy_killed', ({ id, tags }) => {
        if (
          !this.health.dead &&
          !tags.includes(BOSS_DEATH_TAG) &&
          this.echoes.some((e) => e.unit.id === id)
        )
          this.sayPool(this.lines?.echoLost);
      }),
      this.projectiles.addInterceptor((hit) => this.deflect(hit)),
      this.projectiles.addInterceptor((hit) => {
        this.reflectedHit =
          hit.target === this.id &&
          hit.owner !== this.id &&
          this.ownShots.has(hit.projectile);
        return false;
      }),
    );
    deps.entities.setLabel(this.id, this.data.name);
    if (!this.data.echo)
      ctx.bus.emit('boss_spawned', {
        id: this.id,
        name: this.data.name,
        maxHealth: this.health.max,
        phaseThresholds: this.data.phases
          .slice(1)
          .map((phase) => phase.hpThreshold),
      });
  }

  get phase(): number {
    return this.phaseIndex + 1;
  }

  /** Pozostała wytrzymałość tarczy (0 = brak tarczy). */
  get shield(): number {
    return this.shieldHp;
  }

  /** Liczba żywych sług wezwanych przez bossa (opcjonalnie tylko danego `enemyId`). */
  get minionCount(): number {
    return this.aliveMinions().length;
  }

  private aliveMinions(enemyId?: string): BossMinion[] {
    this.minions = this.minions.filter(
      (m) => !m.unit.removed && m.unit.current.state !== 'dead',
    );
    return this.minions
      .filter((m) => enemyId === undefined || m.enemyId === enemyId)
      .map((m) => m.unit);
  }

  private nextThreshold(): number {
    return (
      (this.data.phases[this.phaseIndex + 1]?.hpThreshold ?? 0) *
      this.health.max
    );
  }

  /** Wzorzec trafia też do snapshotu, żeby widok dopasował animację do czasów ataku. */
  private setPattern(pattern: BossPattern | null): void {
    this.pattern = pattern;
    this.rush = undefined;
    if (this.duel?.hidden) this.reappear();
    this.duel = undefined;
    this.current.duel = undefined;
    this.current.rain = undefined;
    this.current.jetStyle =
      pattern?.kind === 'sweep' ? pattern.style : undefined;
    this.current.airM = undefined;
    this.current.jet = undefined;
    this.current.field = undefined;
    this.current.attack = pattern
      ? {
          kind: pattern.kind,
          telegraphS: pattern.telegraphS,
          recoveryS: pattern.recoveryS,
          ...(pattern.kind === 'swipe' && pattern.downS > 0
            ? { heavy: true }
            : {}),
        }
      : undefined;
  }

  private transition(state: EnemyState): void {
    // Boss może zginąć w środku własnego kroku; reszta kroku go nie ożywia.
    if (this.current.state === 'dead') return;
    this.current.state = state;
    this.current.stateTimeS = 0;
  }

  private enterPhase(index: number): void {
    this.releaseHold();
    this.patternsDone = 0;
    const changed = index !== this.phaseIndex;
    this.phaseIndex = index;
    this.setPattern(null);
    this.resetShield();
    this.shiftS = this.ctx.tuning.enemies.phaseShiftS;
    this.transition(this.shiftS > epsilon ? 'recovery' : 'idle');
    if (changed) {
      this.ctx.bus.emit('boss_phase', {
        id: this.id,
        phase: this.phase,
        phases: this.data.phases.length,
      });
      const lines = this.lines?.phase[index - 1];
      if (lines?.length) this.say(this.rng.pick(lines), true);
      this.queued =
        this.data.phases[index]!.patterns.find((p) => p.kind === 'split') ??
        null;
    }
  }

  setPhase(phase: number): boolean {
    if (
      this.removed ||
      this.health.dead ||
      !Number.isInteger(phase) ||
      phase < 1 ||
      phase > this.data.phases.length
    )
      return false;
    this.health.set(this.health.max * this.data.phases[phase - 1]!.hpThreshold);
    this.enterPhase(phase - 1);
    this.ctx.bus.emit('health_changed', {
      id: this.id,
      current: this.health.current,
      max: this.health.max,
    });
    return true;
  }

  /** Cel na pomoście: ciosy, szarża i fala go nie sięgną. */
  private targetHigh(): boolean {
    const highM = this.data.approach?.highM;
    const target = this.deps.getTarget();
    return (
      highM !== undefined &&
      !!target &&
      target.position.y - this.current.position.y > highM
    );
  }

  private eligible(pattern: BossPattern, ranged = true): boolean {
    const target = this.deps.getTarget();
    if (ranged && target) {
      const distance = Math.hypot(
        target.position.x - this.current.position.x,
        target.position.z - this.current.position.z,
      );
      if (
        distance < (pattern.minRangeM ?? 0) ||
        distance > (pattern.maxRangeM ?? Infinity)
      )
        return false;
      if (this.targetHigh() && !HIGH_PATTERNS.has(pattern.kind)) return false;
    }
    if (pattern.kind === 'gridHack') return this.teleportMarkers().length > 0;
    if (pattern.kind === 'summon' || pattern.kind === 'swarm')
      return (
        !!this.deps.spawnEnemy &&
        this.aliveMinions(pattern.enemyId).length < pattern.maxMinions
      );
    if (pattern.kind === 'shield' || pattern.kind === 'barrier')
      return this.shieldHp <= 0 && this.vulnerableS <= epsilon;
    if (pattern.kind === 'split')
      return !!this.deps.spawnEnemy && this.liveEchoes().length === 0;
    if (pattern.kind === 'swap') return this.liveEchoes().length > 0;
    return true;
  }

  private liveEchoes(): Boss[] {
    this.echoes = this.echoes.filter(
      (e) => !e.unit.removed && e.unit.current.state !== 'dead',
    );
    return this.echoes.map((e) => e.unit);
  }

  /** Ciosy bossa omijają jego połowę i bossa, który ją stworzył. */
  private kin(id: number): boolean {
    return this.master?.id === id || this.echoes.some((e) => e.unit.id === id);
  }

  /** Boss6: połowa zapamiętuje bossa, który ją stworzył. */
  bindMaster(master: Boss): void {
    this.master = master;
  }

  moveTo(feet: Vec3): void {
    this.relocate(feet, this.current.yaw);
  }

  /** Boss6: natychmiastowe przeniesienie (zamiana miejsc z połową). */
  relocate(position: Vec3, yaw: number): void {
    this.body?.teleport(position);
    this.current.position = { ...position };
    this.current.yaw = yaw;
    this.previous.position = { ...position };
    this.previous.yaw = yaw;
  }

  private begin(): void {
    const queued = this.queued;
    if (queued) {
      this.queued = null;
      if (this.eligible(queued, false)) return this.startPattern(queued);
    }
    const patterns = this.data.phases[this.phaseIndex]!.patterns.filter((p) =>
      this.eligible(p),
    );
    if (patterns.length === 0) return;
    this.startPattern(this.rng.pick(patterns));
  }

  private startPattern(pattern: BossPattern): void {
    this.releaseHold();
    this.spread =
      (pattern.kind === 'push' || pattern.kind === 'grab') && pattern.spreadDeg
        ? (this.rng.float(-pattern.spreadDeg, pattern.spreadDeg) * Math.PI) /
          180
        : 0;
    this.setPattern(pattern);
    this.current.field = this.prepareField(pattern);
    if (pattern.kind === 'sweep') this.current.jet = this.aimJet(pattern);
    this.stats.setBase('damage', pattern.damage);
    this.transition('telegraph');
    this.ctx.bus.emit('enemy_telegraph', {
      id: this.id,
      kind: pattern.kind === 'fan' ? 'aim' : pattern.kind,
      durationS: pattern.telegraphS,
    });
  }

  /** Odległość do ściany lub filaru przed bossem, najwyżej `length`. */
  private clearPath(yaw: number, length: number): number {
    return this.body?.clearAhead(yaw, length) ?? length;
  }

  private prepareField(pattern: BossPattern): EnemySnapshot['field'] {
    if (
      pattern.kind === 'charge' ||
      pattern.kind === 'leap' ||
      pattern.kind === 'swipe' ||
      pattern.kind === 'combo'
    ) {
      const s = this.current;
      const floor = s.position.y - this.definition.body!.controllerOffset;
      const center = { ...s.position, y: floor };
      if (pattern.kind === 'charge')
        return {
          kind: 'charge',
          center,
          yaw: s.yaw,
          lengthM: this.clearPath(s.yaw, pattern.distanceM),
          halfWidthM: pattern.reachM,
        };
      if (pattern.kind === 'swipe' || pattern.kind === 'combo')
        return { kind: 'swipe', center, yaw: s.yaw, radiusM: pattern.reachM };
      return {
        kind: 'leap',
        center: this.landing(),
        yaw: s.yaw,
        radiusM: pattern.radiusM,
      };
    }
    if (pattern.kind !== 'laser' && pattern.kind !== 'gridHack') return;
    const target = this.deps.getTarget();
    if (!target) return;
    const p = this.current.position;
    const center = {
      ...target.position,
      y: p.y - this.definition.body!.controllerOffset,
    };
    if (pattern.kind === 'laser') {
      center.y += pattern.heightM;
      return {
        kind: 'laser',
        center,
        yaw: Math.atan2(center.x - p.x, center.z - p.z),
        halfLengthM: pattern.halfLengthM,
        radiusM: pattern.radiusM,
      };
    }
    // Znacznik najdalej od gracza i nie bliżej niż suma promieni kapsuł.
    const clearance =
      this.ctx.tuning.player.capsuleRadius + this.definition.body!.radius;
    const distance = (m: Vec3) =>
      Math.hypot(m.x - target.position.x, m.z - target.position.z);
    const best = this.teleportMarkers()
      .filter((m) => distance(m) >= clearance)
      .reduce<Vec3 | undefined>(
        (a, m) => (!a || distance(m) > distance(a) ? m : a),
        undefined,
      );
    return {
      kind: 'gridHack',
      center,
      radiusM: pattern.radiusM,
      destination: best
        ? { ...best }
        : { ...p, y: p.y - this.definition.body!.controllerOffset },
    };
  }

  private teleportMarkers(): Vec3[] {
    const p = this.current.position;
    return (this.deps.spawnPoints ?? []).filter(
      (point) =>
        Math.hypot(point.x - p.x, point.z - p.z) > this.definition.body!.radius,
    );
  }

  /** Debug: natychmiast zaczyna wzorzec danego rodzaju (z bieżącej fazy, w razie braku z dowolnej). */
  forcePattern(kind: BossPattern['kind']): boolean {
    if (
      this.removed ||
      this.health.dead ||
      this.shiftS > epsilon ||
      this.stunS > epsilon
    )
      return false;
    const pattern =
      this.data.phases[this.phaseIndex]!.patterns.find(
        (p) => p.kind === kind,
      ) ??
      this.data.phases
        .flatMap((phase) => phase.patterns)
        .find((p) => p.kind === kind);
    if (!pattern || !this.eligible(pattern, false)) return false;
    this.startPattern(pattern);
    return true;
  }

  private summon(pattern: SummonPattern): void {
    const spawn = this.deps.spawnEnemy;
    if (!spawn) return;
    const count = Math.min(
      pattern.count,
      pattern.maxMinions - this.aliveMinions(pattern.enemyId).length,
    );
    for (const point of this.summonPoints(pattern, count))
      this.minions.push({
        unit: spawn(pattern.enemyId, point),
        enemyId: pattern.enemyId,
      });
  }

  private summonPoints(
    pattern: SummonPattern,
    count: number,
  ): { x: number; y: number; z: number }[] {
    const base = this.deps.spawnPoints;
    if (pattern.placement === 'spawnPoints' && base && base.length > 0)
      return this.rng
        .shuffle([...base])
        .slice(0, Math.max(0, count))
        .map((point) => ({ ...point }));
    const origin = this.current.position;
    const y =
      origin.y -
      this.definition.body!.controllerOffset +
      (pattern.heightM ?? 0);
    const start = this.rng.float(0, Math.PI * 2);
    return Array.from({ length: Math.max(0, count) }, (_, i) => {
      const angle = start + (i * Math.PI * 2) / count;
      return {
        x: origin.x + Math.sin(angle) * pattern.radiusM,
        y,
        z: origin.z + Math.cos(angle) * pattern.radiusM,
      };
    });
  }

  private spawnEscort(): void {
    const escort = this.data.escort;
    const spawn = this.deps.spawnEnemy;
    if (this.escorted || !escort || !spawn) return;
    this.escorted = true;
    for (const point of this.rng
      .shuffle([...(this.deps.spawnPoints ?? [])])
      .slice(0, escort.count))
      this.minions.push({
        unit: spawn(escort.enemyId, { ...point }),
        enemyId: escort.enemyId,
      });
  }

  private killMinions(): void {
    for (const { unit: minion } of this.minions.splice(0))
      if (!minion.removed && minion.current.state !== 'dead')
        this.deps.damage.deal(minion.id, {
          source: null,
          amount: Number.MAX_VALUE,
          tags: [BOSS_DEATH_TAG],
        });
  }

  private raiseShield(pattern: ShieldPattern | BarrierPattern): void {
    this.shieldPattern = pattern;
    this.shieldHp = pattern.durability;
    this.shieldTimeS = pattern.durationS;
    this.current.shieldUp = true;
    this.emitShield();
  }

  /** Tarcza zeruje obrażenia; wytrzymałość tracą tylko #power i odbite pociski bossa. */
  private guard(info: DamageInfo): number {
    const reflected = this.reflectedHit;
    this.reflectedHit = false;
    if (this.shieldHp <= 0 || info.tags.includes(DEBUG_TAG)) {
      this.counterPending =
        reflected &&
        !!this.data.counterOnReflect &&
        this.vulnerableS <= epsilon;
      return 1;
    }
    if (this.shieldPattern?.kind === 'barrier') {
      const barrier = this.shieldPattern;
      const target = this.deps.getTarget();
      const incoming =
        info.dir ??
        (target && direction(target.position, this.current.position));
      if (!incoming || info.tags.includes('#status')) return 1;
      const length = Math.hypot(incoming.x, incoming.z);
      if (
        length > epsilon &&
        -(
          incoming.x * Math.sin(this.current.yaw) +
          incoming.z * Math.cos(this.current.yaw)
        ) /
          length <
          Math.cos((barrier.frontDeg * Math.PI) / 360)
      )
        return 1;
      const breaks =
        (info.tags.includes('#heavy') && info.tags.includes('#melee')) ||
        (info.tags.includes('#power') &&
          (info.knockback ?? 0) >= barrier.breakKnockback) ||
        (info.tags.includes('#gun') &&
          info.tags.includes('#elektrycznosc') &&
          info.statuses?.some((s) => s.id === 'overload'));
      if (breaks || barrier.durability === 1) {
        this.breakShield();
        return 0;
      }
      if (!info.tags.includes('#gun')) return 1;
      this.shieldHit(info);
      return 0;
    }
    this.shieldHit(info);
    if (info.tags.includes(POWER_TAG) || reflected) {
      this.shieldHp = Math.max(0, this.shieldHp - info.amount);
      this.emitShield();
      if (this.shieldHp <= 0) this.breakShield();
    }
    return 0;
  }

  private shieldHit(info: DamageInfo): void {
    this.ctx.bus.emit('enemy_shield_hit', {
      id: this.id,
      point: info.point ? { ...info.point } : null,
    });
  }

  private breakShield(): void {
    const pattern = this.shieldPattern;
    this.resetShield();
    if (!pattern) return;
    const feel = this.ctx.tuning.enemies;
    if (!this.discord())
      this.openCounter(
        pattern.stunS,
        pattern.vulnerableS,
        pattern.vulnerableMult,
      );
    this.ctx.bus.emit('hitstop', { ms: feel.shieldBreakHitstopMs });
    this.ctx.bus.emit('camera_shake', {
      intensity: feel.shieldBreakShake,
      durationS: feel.shieldBreakShakeS,
      dir: null,
    });
  }

  private openReflectCounter(): void {
    const { reflectCounterS, reflectCounterMult } = this.ctx.tuning.enemies;
    this.openCounter(reflectCounterS, reflectCounterS, reflectCounterMult);
  }

  private openCounter(
    stunS: number,
    vulnerableS: number,
    multiplier: number,
  ): void {
    this.stunS = stunS;
    this.vulnerableS = vulnerableS;
    this.stats.add({
      stat: 'damageTaken',
      type: 'mult',
      value: multiplier,
      source: VULNERABLE_SOURCE,
    });
    this.setPattern(null);
    this.transition('stunned');
    this.ctx.bus.emit('enemy_stunned', { id: this.id, durationS: stunS });
  }

  /** Zdejmuje tarczę, ogłuszenie i okno zwiększonych obrażeń. */
  private resetShield(): void {
    const wasActive = this.shieldHp > 0;
    this.shieldHp = 0;
    this.shieldTimeS = 0;
    this.shieldPattern = null;
    this.stunS = 0;
    this.vulnerableS = 0;
    this.stats.removeBySource(VULNERABLE_SOURCE);
    this.current.shieldUp = false;
    if (wasActive) this.emitShield();
  }

  private emitShield(): void {
    this.ctx.bus.emit('boss_shield', {
      id: this.id,
      current: this.shieldHp,
      max: this.shieldPattern?.durability ?? 0,
    });
  }

  private tickShield(dt: number): void {
    if (this.shieldHp > 0) {
      this.shieldTimeS -= dt;
      if (this.shieldTimeS <= epsilon) {
        this.shieldHp = 0;
        this.shieldPattern = null;
        this.current.shieldUp = false;
        this.emitShield();
      }
    }
    if (this.vulnerableS > 0) {
      this.vulnerableS = Math.max(0, this.vulnerableS - dt);
      if (this.vulnerableS <= epsilon) {
        this.vulnerableS = 0;
        this.stats.removeBySource(VULNERABLE_SOURCE);
      }
    }
  }

  private strikeField(
    pattern: Extract<BossPattern, { kind: 'laser' | 'gridHack' }>,
    target: NonNullable<ReturnType<EnemyDependencies['getTarget']>>,
  ): void {
    const field = this.current.field;
    if (!field) return;
    const dx = target.position.x - field.center.x;
    const dz = target.position.z - field.center.z;
    if (field.kind === 'laser') {
      const player = this.ctx.tuning.player;
      const height = target.height ?? player.capsuleHeight;
      const dy = Math.abs(target.position.y - field.center.y);
      const along = dx * Math.sin(field.yaw) + dz * Math.cos(field.yaw);
      const across = dx * Math.cos(field.yaw) - dz * Math.sin(field.yaw);
      const distance = Math.hypot(
        Math.max(0, Math.abs(along) - field.halfLengthM),
        Math.max(0, dy - (height / 2 - player.capsuleRadius)),
        across,
      );
      if (distance <= player.capsuleRadius + field.radiusM)
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.stats.get('damage'),
          tags: ['#laser', '#heavy'],
        });
    } else if (pattern.kind === 'gridHack' && field.kind === 'gridHack') {
      if (Math.hypot(dx, dz) <= field.radiusM)
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.stats.get('damage'),
          tags: ['#hack'],
          statuses: [{ id: 'jammed', durationS: pattern.jamS }],
        });
      const feet = {
        ...field.destination,
        y: field.destination.y + this.definition.body!.controllerOffset,
      };
      this.body?.teleport(feet);
      this.current.position = feet;
      this.previous.position = { ...feet };
    }
  }

  /** Miejsce lądowania: podłoga bossa przy celu, nie za ścianą ani w filarze. */
  private landing(): Vec3 {
    const p = this.current.position;
    const target = this.deps.getTarget()?.position ?? p;
    const dx = target.x - p.x,
      dz = target.z - p.z;
    const distance = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    const length = Math.min(distance, this.clearPath(yaw, distance));
    return {
      x: p.x + Math.sin(yaw) * length,
      y: p.y - this.definition.body!.controllerOffset,
      z: p.z + Math.cos(yaw) * length,
    };
  }

  /** Cios bossa: gracz dostaje obrażenia i przewrócenie, żołnierze po drodze obrażenia i odrzut. */
  private strike(
    pattern: KnockPattern,
    tags: readonly string[],
    hit: Set<number>,
    reaches: (feet: Vec3, radiusM: number) => boolean,
    from: Vec3 = this.current.position,
    amount = this.stats.get('damage'),
  ): void {
    const hot = pattern.burnS ? [...tags, '#fire'] : tags;
    const statuses = pattern.burnS
      ? [{ id: 'burning', durationS: pattern.burnS }]
      : undefined;
    const away = (p: Vec3): Vec3 => {
      const x = p.x - from.x,
        z = p.z - from.z;
      const length = Math.hypot(x, z);
      return length > epsilon
        ? { x: x / length, y: 0, z: z / length }
        : {
            x: Math.sin(this.current.yaw),
            y: 0,
            z: Math.cos(this.current.yaw),
          };
    };
    const target = this.deps.getTarget();
    if (target && !hit.has(target.id)) {
      const player = this.ctx.tuning.player;
      const feet = {
        ...target.position,
        y: target.position.y - (target.height ?? player.capsuleHeight) / 2,
      };
      if (reaches(feet, player.capsuleRadius)) {
        hit.add(target.id);
        const dir = away(target.position);
        if (
          this.deps.damage.deal(target.id, {
            source: this.id,
            amount,
            tags: hot,
            dir,
            point: { ...target.position },
            ...(statuses ? { statuses } : {}),
          }) > 0 &&
          pattern.downS > 0
        )
          this.ctx.bus.emit('player_knocked', {
            id: target.id,
            dir,
            speed: pattern.knockback,
            lift: pattern.liftMps,
            downS: pattern.downS,
          });
      }
    }
    if (!('getNeighbors' in this.deps)) return;
    for (const other of this.deps.getNeighbors?.() ?? []) {
      if (
        other.id === this.id ||
        this.kin(other.id) ||
        hit.has(other.id) ||
        other.removed ||
        other.current.state === 'dead' ||
        !reaches(other.current.position, other.definition.body?.radius ?? 0.4)
      )
        continue;
      hit.add(other.id);
      this.deps.damage.deal(other.id, {
        source: this.id,
        amount,
        tags: [...hot, FRIENDLY_FIRE_TAG],
        ...(statuses ? { statuses } : {}),
        dir: away(other.current.position),
        knockback: pattern.knockback,
        point: { ...other.current.position, y: other.current.position.y + 1 },
      });
    }
  }

  private shake(intensity: number, durationS: number): void {
    this.ctx.bus.emit('camera_shake', { intensity, durationS, dir: null });
  }

  /** Szarża i skok trwają dłużej niż `swingActiveS`: zwraca prędkość, dopóki ruch trwa. */
  private stepRush(dt: number): { vx: number; vz: number } | null {
    const rush = this.rush;
    const pattern = this.pattern;
    const s = this.current;
    if (!rush || this.current.state !== 'swing') return null;
    const feel = this.ctx.tuning.enemies;
    const floor = this.definition.body!.controllerOffset;
    if (pattern?.kind === 'charge') {
      this.strike(
        pattern,
        ['#melee', '#heavy'],
        rush.hit,
        (p, r) =>
          Math.hypot(p.x - s.position.x, p.z - s.position.z) <=
            pattern.reachM + r &&
          Math.abs(p.y - s.position.y) < this.definition.body!.height,
      );
      const reach = pattern.speedMps * dt * 2;
      if (this.clearPath(rush.yaw, reach) < reach) {
        const ahead = this.definition.body!.radius + reach;
        this.shake(feel.bossImpactShake, feel.bossImpactShakeS);
        this.ctx.bus.emit('boss_wall_impact', {
          id: this.id,
          point: {
            x: s.position.x + Math.sin(rush.yaw) * ahead,
            y: s.position.y + this.definition.body!.centerY,
            z: s.position.z + Math.cos(rush.yaw) * ahead,
          },
        });
        this.openCounter(
          pattern.wallStunS,
          pattern.wallStunS,
          pattern.vulnerableMult,
        );
        return { vx: 0, vz: 0 };
      }
      rush.doneM += pattern.speedMps * dt;
      if (pattern.pool && rush.doneM >= rush.poolM) {
        rush.poolM += pattern.pool.radiusM * 1.3;
        this.ignite(pattern.pool, s.position);
      }
      if (rush.doneM >= pattern.distanceM) {
        this.transition('recovery');
        return null;
      }
      return {
        vx: Math.sin(rush.yaw) * pattern.speedMps,
        vz: Math.cos(rush.yaw) * pattern.speedMps,
      };
    }
    if (pattern?.kind === 'leap') {
      const k = Math.min(1, s.stateTimeS / pattern.airS);
      s.airM = 4 * pattern.heightM * k * (1 - k);
      const feet = {
        x: rush.from.x + (rush.to.x - rush.from.x) * k,
        y: rush.to.y + floor,
        z: rush.from.z + (rush.to.z - rush.from.z) * k,
      };
      this.body?.teleport(feet);
      s.position = { ...feet };
      if (k < 1) return { vx: 0, vz: 0 };
      s.airM = undefined;
      this.shake(feel.bossImpactShake, feel.bossImpactShakeS);
      this.strike(
        pattern,
        ['#melee', '#heavy'],
        rush.hit,
        (p, r) =>
          Math.hypot(p.x - s.position.x, p.z - s.position.z) <=
            pattern.radiusM + r && p.y - s.position.y < pattern.radiusM / 2,
      );
      if (pattern.pool) this.ignite(pattern.pool, s.position);
      this.ctx.bus.emit('boss_landed', {
        id: this.id,
        point: { ...feet, y: rush.to.y },
        radiusM: pattern.radiusM,
      });
      this.transition('recovery');
      return null;
    }
    return null;
  }

  private ignite(pool: NonNullable<KnockPattern['pool']>, at: Vec3): void {
    const limit = this.ctx.tuning.enemies.bossPoolLimit;
    if (this.pools.length >= limit) this.pools.shift();
    this.pools.push({
      center: { ...at, y: at.y - this.definition.body!.controllerOffset },
      radiusM: pool.radiusM,
      ageS: 0,
      durationS: pool.durationS,
      damage: pool.damage,
    });
  }

  /** Ogień na podłodze: parzy i podpala co `bossPoolTickS`, dopóki cel stoi w nim nogami. */
  private stepPools(dt: number): void {
    if (!this.pools.length) {
      this.current.pools = undefined;
      return;
    }
    const feel = this.ctx.tuning.enemies;
    for (const pool of this.pools) pool.ageS += dt;
    this.pools = this.pools.filter((pool) => pool.ageS < pool.durationS);
    this.poolTickS = Math.max(0, this.poolTickS - dt);
    const target = this.deps.getTarget();
    if (target && this.poolTickS <= epsilon) {
      const player = this.ctx.tuning.player;
      const feet =
        target.position.y - (target.height ?? player.capsuleHeight) / 2;
      const pool = this.pools.find(
        (q) =>
          q.ageS >= feel.bossPoolArmS &&
          Math.abs(feet - q.center.y) < feel.bossPoolClearM &&
          Math.hypot(
            target.position.x - q.center.x,
            target.position.z - q.center.z,
          ) <= q.radiusM,
      );
      if (pool) {
        this.poolTickS = feel.bossPoolTickS;
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: pool.damage,
          tags: ['#fire'],
          statuses: [{ id: 'burning', durationS: feel.bossPoolBurnS }],
        });
      }
    }
    this.current.pools = this.pools.map(
      ({ center, radiusM, ageS, durationS }) => ({
        center,
        radiusM,
        ageS,
        durationS,
      }),
    );
  }

  /** Długość płomienia w kierunku `yaw` do najbliższej osłony. */
  private jetLength(yaw: number, rangeM: number): number {
    const p = this.current.position;
    const hit = this.deps.world?.castRay(
      new Ray(
        { ...p, y: p.y + this.ctx.tuning.enemies.bossJetHeightM },
        { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
      ),
      rangeM,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return hit ? hit.timeOfImpact : rangeM;
  }

  /** Zwraca true, dopóki strumień ognia trwa. */
  private stepJet(dt: number): boolean {
    const s = this.current;
    const pattern = this.pattern;
    if (pattern?.kind !== 'sweep' || !s.jet) {
      s.jet = undefined;
      return false;
    }
    if (s.state === 'telegraph') {
      s.jet = this.aimJet(pattern, s.jet);
      return false;
    }
    if (s.state !== 'swing') {
      s.jet = undefined;
      return false;
    }
    const k = Math.min(1, s.stateTimeS / pattern.durationS);
    const yaw = s.jet.fromYaw + (s.jet.toYaw - s.jet.fromYaw) * k;
    s.yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    s.jet = {
      ...s.jet,
      active: true,
      yaw,
      lengthM: this.jetLength(yaw, pattern.rangeM),
    };
    this.jetTickS = Math.max(0, this.jetTickS - dt);
    const target = this.deps.getTarget();
    if (target && this.jetTickS <= epsilon) {
      const x = target.position.x - s.position.x,
        z = target.position.z - s.position.z;
      const along = x * Math.sin(yaw) + z * Math.cos(yaw),
        across = Math.abs(x * Math.cos(yaw) - z * Math.sin(yaw));
      const dy = target.position.y - s.position.y;
      const reach = this.ctx.tuning.player.capsuleRadius;
      if (
        along > 0 &&
        along <= s.jet.lengthM + reach &&
        across <= pattern.halfWidthM + reach &&
        dy < this.definition.body!.height &&
        // Skraj płomienia mija osłonę, ale gracz schowany za nią jest bezpieczny.
        this.jetLength(Math.atan2(x, z), along) >= along - reach
      ) {
        this.jetTickS = pattern.tickS;
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.stats.get('damage'),
          tags: [pattern.style === 'lightning' ? '#power' : '#fire'],
          dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) },
          ...(pattern.burnS
            ? { statuses: [{ id: 'burning', durationS: pattern.burnS }] }
            : {}),
        });
      }
    }
    if (k >= 1) {
      s.jet = undefined;
      this.transition('recovery');
      return false;
    }
    return true;
  }

  /** Zapowiedź: łuk zaczyna się przed celem i kończy za nim; strona stała do końca wzorca. */
  private aimJet(
    pattern: Extract<BossPattern, { kind: 'sweep' }>,
    jet?: EnemySnapshot['jet'],
  ): NonNullable<EnemySnapshot['jet']> {
    if (jet) return jet;
    const p = this.current.position;
    const target = this.deps.getTarget()?.position ?? p;
    const side = this.ctx.rng.next() < 0.5 ? -1 : 1;
    const half = (pattern.arcDeg * Math.PI) / 360;
    const yaw = Math.atan2(target.x - p.x, target.z - p.z);
    return {
      active: false,
      yaw: yaw - side * half,
      fromYaw: yaw - side * half,
      toYaw: yaw + side * half,
      lengthM: this.jetLength(yaw - side * half, pattern.rangeM),
      rangeM: pattern.rangeM,
      halfWidthM: pattern.halfWidthM,
    };
  }

  private stepRing(dt: number): void {
    const ring = this.ring;
    if (!ring) return;
    const before = ring.radiusM;
    ring.radiusM += ring.pattern.speedMps * dt;
    this.strike(
      ring.pattern,
      [ring.pattern.burnS ? '#heavy' : '#power'],
      ring.hit,
      (p, r) => {
        const d = Math.hypot(p.x - ring.center.x, p.z - ring.center.z);
        const y = p.y - ring.center.y;
        return (
          d >= before - r &&
          d <= ring.radiusM + r &&
          y > -ring.pattern.clearM &&
          y < ring.pattern.clearM
        );
      },
      ring.center,
      ring.damage,
    );
    if (ring.radiusM >= ring.pattern.radiusM) this.ring = undefined;
    this.current.ring = this.ring
      ? {
          center: ring.center,
          radiusM: ring.radiusM,
          maxM: ring.pattern.radiusM,
        }
      : undefined;
  }

  /** Kurs omijający ściany: najmniejsze odchylenie, przy którym droga jest wolna. */
  private heading(yaw: number): number {
    const look = this.ctx.tuning.enemies.bossLookAheadM;
    for (const offset of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6])
      if (this.clearPath(yaw + offset, look) >= look) return yaw + offset;
    return yaw;
  }

  /** Boss, który od `bossStuckS` nie ruszył się z miejsca, atakuje mimo odległości. */
  private stuckInChase(dt: number): boolean {
    const { x, z } = this.current.position;
    const { bossStuckS, bossStuckM } = this.ctx.tuning.enemies;
    if (Math.hypot(x - this.stuck.x, z - this.stuck.z) > bossStuckM)
      this.stuck = { x, z, timeS: 0 };
    this.stuck.timeS += dt;
    if (this.stuck.timeS < bossStuckS) return false;
    this.stuck.timeS = 0;
    return true;
  }

  private attack(): void {
    const pattern = this.pattern;
    if (!pattern) return;
    if (this.data.phases[this.phaseIndex]!.staggerAfterPatterns)
      this.patternsDone++;
    if (pattern.kind === 'summon' || pattern.kind === 'swarm')
      return this.summon(pattern);
    if (pattern.kind === 'malfunction') return this.malfunction(pattern);
    if (pattern.kind === 'shield' || pattern.kind === 'barrier')
      return this.raiseShield(pattern);
    if (pattern.kind === 'split') return this.split(pattern);
    const target = this.deps.getTarget();
    if (!target) return;
    const p = this.current.position;
    if (pattern.kind === 'charge' || pattern.kind === 'leap') {
      const field = this.current.field;
      this.rush = {
        yaw: field && 'yaw' in field ? field.yaw : this.current.yaw,
        doneM: 0,
        poolM: 0,
        from: { ...p },
        to: field ? { ...field.center } : this.landing(),
        hit: new Set(),
      };
      return;
    }
    if (pattern.kind === 'sweep') return;
    if (
      pattern.kind === 'combo' ||
      pattern.kind === 'dash' ||
      pattern.kind === 'blink' ||
      pattern.kind === 'rain' ||
      pattern.kind === 'spin' ||
      pattern.kind === 'throw' ||
      pattern.kind === 'swap'
    ) {
      this.duel = {
        kind: pattern.kind,
        timeS: 0,
        index: 0,
        hit: new Set(),
        yaw: this.current.yaw,
        leftM: 0,
        gapS: 0,
        side: this.rng.next() < 0.5 ? -1 : 1,
        hidden: false,
        marks: [],
        nextS: 0,
        blades: [],
      };
      if (pattern.kind === 'dash') this.aimDash(pattern);
      if (pattern.kind === 'blink' || pattern.kind === 'swap') this.vanish();
      if (pattern.kind === 'throw') this.throwBlades(pattern);
      return;
    }
    if (pattern.kind === 'swipe')
      return this.strike(
        pattern,
        ['#melee', '#heavy'],
        new Set(),
        this.inArc(pattern.reachM, pattern.arcDeg),
      );
    if (pattern.kind === 'wave') {
      this.ring = {
        pattern,
        center: { ...p, y: p.y - this.definition.body!.controllerOffset },
        radiusM: this.definition.body!.radius,
        damage: this.stats.get('damage'),
        hit: new Set(),
      };
      const feel = this.ctx.tuning.enemies;
      this.shake(feel.bossImpactShake, feel.bossImpactShakeS);
      return;
    }
    if (pattern.kind === 'push' || pattern.kind === 'grab') {
      const origin = { ...p, y: p.y + this.data.muzzle.y };
      const point = target.position;
      const aim = aimedPoint(origin, point, this.spread);
      if (pattern.kind === 'grab') {
        if (this.lindArena?.covered(origin, point)) {
          const anchor = nearestAnchor(
            origin,
            this.lindArena.debrisAnchors,
            pattern.debrisRadiusM,
          );
          if (anchor)
            this.projectiles.spawn({
              owner: this.id,
              team: 'enemy',
              origin: { ...anchor },
              dir: direction(anchor, aim),
              damage: this.stats.get('damage'),
              speed: pattern.projectileSpeed,
              lifetimeS: pattern.projectileLifetimeS,
              tags: ['#power', '#debris'],
            });
        } else if (
          Math.hypot(aim.x - point.x, aim.z - point.z) <=
          this.ctx.tuning.player.capsuleRadius
        )
          this.hold = {
            id: target.id,
            remaining: pattern.holdS,
            pattern,
            raised: 0,
          };
      } else {
        const dx = point.x - p.x,
          dz = point.z - p.z,
          dist = Math.hypot(dx, dz);
        const yaw = this.current.yaw + this.spread;
        if (
          dist > pattern.rangeM ||
          dist < epsilon ||
          (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / dist <
            Math.cos((pattern.coneDeg * Math.PI) / 360) ||
          this.lindArena?.covered(origin, point)
        )
          return;
        const dir = { x: dx / dist, y: 0, z: dz / dist };
        if (
          this.deps.damage.deal(target.id, {
            source: this.id,
            amount: this.stats.get('damage'),
            tags: ['#power'],
            dir,
            knockback: pattern.knockback,
          }) > 0
        )
          this.pushMotion = {
            id: target.id,
            remaining: pattern.wallWindowS,
            wallDamage: pattern.wallDamage,
            velocity: {
              x: dir.x * pattern.knockback,
              y: 0,
              z: dir.z * pattern.knockback,
            },
          };
      }
      return;
    }
    if (pattern.kind === 'laser' || pattern.kind === 'gridHack')
      return this.strikeField(pattern, target);
    if (pattern.kind === 'slam') {
      if (
        Math.hypot(
          target.position.x - p.x,
          target.position.y - p.y,
          target.position.z - p.z,
        ) <=
        pattern.radiusM + epsilon
      )
        this.deps.damage.deal(target.id, {
          source: this.id,
          amount: this.stats.get('damage'),
          tags: ['#melee', '#heavy'],
          point: { ...p },
        });
      return;
    }
    const origin = this.muzzlePoint();
    const dx = target.position.x - origin.x,
      dz = target.position.z - origin.z;
    const center = Math.atan2(dx, dz);
    const pitch = Math.atan2(target.position.y - origin.y, Math.hypot(dx, dz));
    for (let i = 0; i < pattern.projectileCount; i++) {
      const offset =
        pattern.projectileCount === 1
          ? 0
          : i / (pattern.projectileCount - 1) - 0.5;
      const angle = center + (offset * pattern.spreadDeg * Math.PI) / 180;
      this.fireShot(
        pattern,
        pattern.friendlyFire ? 'neutral' : 'enemy',
        origin,
        angle,
        pitch,
      );
    }
    this.current.shotTimeS = 0;
  }

  /** Lufa z danych bossa; przy wielu lufach (`muzzles`) kolejne strzały idą na zmianę. */
  private muzzlePoint(): Vec3 {
    const p = this.current.position;
    const m = this.data.muzzle;
    const yaw = this.current.yaw;
    const side = this.data.alternateMuzzle && this.shotIndex++ % 2 ? -1 : 1;
    return {
      x: p.x + Math.cos(yaw) * m.x * side + Math.sin(yaw) * m.z,
      y: p.y + m.y,
      z: p.z - Math.sin(yaw) * m.x * side + Math.cos(yaw) * m.z,
    };
  }

  private fireShot(
    pattern: FanPattern | MalfunctionPattern,
    team: 'enemy' | 'neutral',
    origin: Vec3,
    yaw: number,
    pitch: number,
  ): void {
    const shot = this.projectiles.spawn({
      owner: this.id,
      team,
      origin: { ...origin },
      dir: {
        x: Math.sin(yaw) * Math.cos(pitch),
        y: Math.sin(pitch),
        z: Math.cos(yaw) * Math.cos(pitch),
      },
      speed: pattern.projectileSpeed,
      damage: this.stats.get('damage'),
      lifetimeS: pattern.projectileLifetimeS,
      tags: [
        ...(pattern.projectileTags ?? ['#gun']),
        ...(pattern.friendlyFire ? [FRIENDLY_FIRE_TAG] : []),
      ],
      ...(pattern.statuses ? { statuses: pattern.statuses } : {}),
      ...(pattern.visualScale ? { visualScale: pattern.visualScale } : {}),
      ...(pattern.explode
        ? {
            explode: {
              radiusM: pattern.explode.radiusM,
              damage: pattern.explode.damage,
              tags: [
                '#explosion',
                ...(pattern.projectileTags ?? ['#gun']),
                ...(pattern.friendlyFire ? [FRIENDLY_FIRE_TAG] : []),
              ],
              ...(pattern.statuses ? { statuses: pattern.statuses } : {}),
            },
          }
        : {}),
    });
    this.ownShots.add(shot);
  }

  /**
   * Awaria modułu sterującego: salwa w sługi bossa (po jednej na sługę, potem losowo),
   * bez sług w losowe kierunki; potem zacięcie z oknem zwiększonych obrażeń.
   */
  private malfunction(pattern: MalfunctionPattern): void {
    const origin = this.muzzlePoint();
    const victims = this.rng.shuffle(
      this.aliveMinions().flatMap((m) =>
        m.current.position ? [m.current.position] : [],
      ),
    );
    for (let i = 0; i < pattern.shotCount; i++) {
      const t = victims[i % Math.max(1, victims.length)];
      let yaw: number, pitch: number;
      if (t) {
        const dx = t.x - origin.x,
          dz = t.z - origin.z;
        yaw = Math.atan2(dx, dz);
        pitch = Math.atan2(t.y + 0.4 - origin.y, Math.hypot(dx, dz));
      } else {
        yaw = this.current.yaw + this.rng.float(-Math.PI, Math.PI);
        pitch = this.rng.float(-0.25, 0.05);
      }
      this.fireShot(pattern, 'neutral', origin, yaw, pitch);
    }
    this.current.shotTimeS = 0;
    this.openCounter(pattern.stallS, pattern.stallS, pattern.vulnerableMult);
  }

  private releaseHold() {
    const hold = this.hold;
    this.hold = undefined;
    if (hold) this.lindArena?.endHold?.();
    if (hold && hold.raised)
      this.lindArena?.moveTarget(
        hold.id,
        { x: 0, y: -hold.raised, z: 0 },
        true,
      );
  }

  private tickMotion(dt: number) {
    const push = this.pushMotion;
    if (push) {
      const t = Math.min(push.remaining, dt);
      const blocked = this.lindArena?.moveTarget(push.id, {
        x: push.velocity.x * t,
        y: 0,
        z: push.velocity.z * t,
      });
      push.remaining -= t;
      if (blocked || push.remaining <= epsilon) this.pushMotion = undefined;
      if (blocked)
        this.wallHit = {
          id: push.id,
          damage: push.wallDamage,
          remaining: this.ctx.tuning.damage.playerInvulnMs / 1000 + dt,
        };
    }
    const hit = this.wallHit;
    if (hit) {
      if (!this.deps.damage.isInvulnerable(hit.id)) {
        this.deps.damage.deal(hit.id, {
          source: this.id,
          amount: hit.damage,
          tags: ['#power', '#wall'],
        });
        this.wallHit = undefined;
      } else if ((hit.remaining -= dt) <= 0) this.wallHit = undefined;
    }
    const hold = this.hold;
    if (hold) {
      const t = Math.min(dt, hold.remaining);
      const dy = (hold.pattern.liftM * t) / hold.pattern.holdS;
      if (!this.lindArena?.moveTarget(hold.id, { x: 0, y: dy, z: 0 }, true))
        hold.raised += dy;
      hold.remaining -= t;
      if (hold.remaining <= epsilon) {
        if (this.lindArena?.dropTarget?.(hold.id)) {
          this.lindArena.endHold?.();
          this.hold = undefined;
        } else this.releaseHold();
        this.deps.damage.deal(hold.id, {
          source: this.id,
          amount: hold.pattern.slamDamage,
          tags: ['#power', '#heavy'],
        });
      }
    }
  }

  /** Łuk ciosu przed bossem (`arcDeg` szeroki, `reachM` daleki); tuż przy bossie trafia z każdej strony. */
  private inArc(reachM: number, arcDeg: number) {
    const p = this.current.position;
    const yaw = this.current.yaw;
    const body = this.definition.body!;
    return (q: Vec3, r: number): boolean => {
      const x = q.x - p.x,
        z = q.z - p.z;
      const d = Math.hypot(x, z);
      return (
        d <= reachM + r &&
        Math.abs(q.y - p.y) < body.height &&
        (d < body.radius + r ||
          (x * Math.sin(yaw) + z * Math.cos(yaw)) / d >=
            Math.cos((arcDeg * Math.PI) / 360))
      );
    };
  }

  /** Boss5: nietykalny w doskoku, odskoku i po zniknięciu. */
  private untouchable(): boolean {
    const duel = this.duel;
    return (
      !!this.evading ||
      !!duel?.hidden ||
      (duel?.kind === 'dash' &&
        this.current.state === 'swing' &&
        duel.leftM > epsilon &&
        duel.gapS <= epsilon)
    );
  }

  private feet(): Vec3 {
    const p = this.current.position;
    return { ...p, y: p.y - this.definition.body!.controllerOffset };
  }

  private say(text: string, force = false): void {
    const lines = this.lines;
    if (!lines || (!force && (this.health.dead || this.lineGapS > epsilon)))
      return;
    this.lineGapS = lines.minGapS;
    this.ctx.bus.emit('boss_line', {
      id: this.id,
      speaker: lines.speaker,
      text,
    });
  }

  private sayFrom(kind: LineKind): void {
    const lines = this.lines;
    if (!lines || this.health.dead || this.lineGapS > epsilon) return;
    const pool = lines[kind];
    if (!pool.length || this.rng.next() >= lines.chance[kind]) return;
    this.say(this.rng.pick(pool));
  }

  /** Boss5: zapowiedź po pojawieniu się, potem docinki co `intervalS`. */
  private stepLines(dt: number): void {
    const lines = this.lines;
    if (!lines) return;
    this.lineGapS = Math.max(0, this.lineGapS - dt);
    if (this.introS > 0) {
      this.introS -= dt;
      if (this.introS <= epsilon) {
        this.introS = 0;
        this.say(this.rng.pick(lines.intro), true);
      }
      return;
    }
    this.tauntS -= dt;
    if (this.tauntS <= epsilon && this.lineGapS <= epsilon) {
      this.tauntS = this.rng.float(...lines.intervalS);
      this.say(this.rng.pick(lines.taunt));
    }
  }

  /**
   * Boss5: pocisk gracza trafiający z przodu poza ciosem może zostać odbity ostrzem w strzelca.
   * Odbity pocisk liczy się jak pocisk bossa: sparowany z powrotem zdejmuje mu zdrowie i otwiera kontrę.
   */
  private deflect(hit: ProjectileHit): boolean {
    const d = this.data.deflect;
    const s = this.current;
    if (
      !d ||
      !this.projectiles.reflect ||
      hit.target !== this.id ||
      hit.owner === this.id ||
      this.ownShots.has(hit.projectile) ||
      this.health.dead ||
      this.shiftS > epsilon ||
      this.stunS > epsilon ||
      this.duel ||
      this.evading ||
      (s.state !== 'idle' &&
        s.state !== 'chase' &&
        s.state !== 'telegraph' &&
        s.state !== 'cooldown') ||
      this.deps.statuses?.has(this.id, STUNNED)
    )
      return false;
    const flat = Math.hypot(hit.dir.x, hit.dir.z);
    if (
      flat < epsilon ||
      -(hit.dir.x * Math.sin(s.yaw) + hit.dir.z * Math.cos(s.yaw)) / flat <
        Math.cos((d.frontDeg * Math.PI) / 360)
    )
      return false;
    const chance = d.chance[Math.min(this.phaseIndex, d.chance.length - 1)]!;
    if (this.rng.next() >= chance) return false;
    const target = this.deps.getTarget();
    const aim = target
      ? {
          x: target.position.x - hit.point.x,
          y: target.position.y - hit.point.y,
          z: target.position.z - hit.point.z,
        }
      : { x: -hit.dir.x, y: -hit.dir.y, z: -hit.dir.z };
    const spread = (this.rng.float(-d.spreadDeg, d.spreadDeg) * Math.PI) / 180;
    const c = Math.cos(spread),
      n = Math.sin(spread);
    this.projectiles.reflect?.(
      hit.projectile,
      this.id,
      'enemy',
      { x: aim.x * c + aim.z * n, y: aim.y, z: -aim.x * n + aim.z * c },
      { speedMult: d.speedMult, damageMult: d.damageMult },
    );
    this.ownShots.add(hit.projectile);
    this.ctx.bus.emit('boss_deflect', { id: this.id, point: { ...hit.point } });
    this.sayFrom('deflect');
    return true;
  }

  /** Cięcie w łuku przed bossem; tylko ciężkie przewraca i przebija blok. */
  private slash(
    pattern: KnockPattern,
    heavy: boolean,
    reachM: number,
    arcDeg: number,
  ): void {
    this.strike(
      { ...pattern, downS: heavy ? pattern.downS : 0 },
      heavy ? ['#melee', '#heavy'] : ['#melee'],
      new Set(),
      this.inArc(reachM, arcDeg),
    );
  }

  /** Długość wolnej drogi z punktu `from` w kierunku `yaw`, najwyżej `length`. */
  private rayFrom(from: Vec3, yaw: number, length: number): number {
    const hit = this.deps.world?.castRay(
      new Ray(from, { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }),
      length,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
    );
    return hit ? hit.timeOfImpact : length;
  }

  private vanish(): void {
    if (!this.duel) return;
    this.duel.hidden = true;
    this.ctx.bus.emit('boss_blink', {
      id: this.id,
      phase: 'out',
      point: this.feet(),
    });
  }

  private reappear(): void {
    if (!this.duel) return;
    this.duel.hidden = false;
    this.ctx.bus.emit('boss_blink', {
      id: this.id,
      phase: 'in',
      point: this.feet(),
    });
  }

  /** Teleport za cel (po przeciwnej stronie niż boss); przy ścianie z boku albo bliżej. */
  private blinkTo(pattern: BlinkPattern): void {
    const target = this.deps.getTarget();
    if (!target) return;
    const s = this.current;
    const wall = this.ctx.tuning.enemies.kane.blinkWallM;
    const t = target.position;
    const base = Math.atan2(t.x - s.position.x, t.z - s.position.z);
    let yaw = base,
      length = 0;
    for (const offset of [0, 0.7, -0.7, 1.4, -1.4]) {
      const free = Math.min(
        pattern.behindM,
        this.rayFrom(t, base + offset, pattern.behindM + wall) - wall,
      );
      if (free > length + epsilon) {
        yaw = base + offset;
        length = free;
      }
      if (length >= pattern.behindM - epsilon) break;
    }
    const player = this.ctx.tuning.player;
    const feetY = t.y - (target.height ?? player.capsuleHeight) / 2;
    const feet = {
      x: t.x + Math.sin(yaw) * Math.max(0, length),
      y: feetY + this.definition.body!.controllerOffset,
      z: t.z + Math.cos(yaw) * Math.max(0, length),
    };
    this.body?.teleport(feet);
    s.position = feet;
    s.yaw = Math.atan2(t.x - feet.x, t.z - feet.z);
    this.previous.position = { ...feet };
    this.previous.yaw = s.yaw;
    s.field = {
      kind: 'swipe',
      center: this.feet(),
      yaw: s.yaw,
      radiusM: pattern.reachM,
    };
  }

  /** Kolejny doskok: na przemian w bok od celu, ostatni prosto; kończy się `stopM` przed celem. */
  private aimDash(pattern: DashPattern): void {
    const duel = this.duel;
    if (!duel) return;
    const s = this.current;
    const t = this.deps.getTarget()?.position ?? s.position;
    const dx = t.x - s.position.x,
      dz = t.z - s.position.z;
    const distance = Math.hypot(dx, dz);
    const base = Math.atan2(dx, dz);
    const last = duel.index >= pattern.count - 1;
    duel.side = -duel.side;
    const yaw = last
      ? base
      : base + (duel.side * pattern.sideDeg * Math.PI) / 180;
    const along = distance * Math.cos(yaw - base);
    duel.yaw = yaw;
    duel.leftM = Math.max(
      0,
      Math.min(
        pattern.distanceM,
        along - pattern.stopM,
        this.clearPath(yaw, pattern.distanceM),
      ),
    );
    duel.gapS = 0;
    s.yaw = yaw;
  }

  /** Ruchy pojedynkowe boss5 w stanie `swing`; zwraca prędkość, dopóki trwają. */
  private stepDuel(dt: number): { vx: number; vz: number } | null {
    const duel = this.duel;
    const pattern = this.pattern;
    const s = this.current;
    if (!duel || !pattern || s.state !== 'swing') return null;
    duel.timeS += dt;
    let vx = 0,
      vz = 0;
    let moving = false;
    const target = this.deps.getTarget();
    if (pattern.kind === 'combo') {
      const next = pattern.hits[duel.index];
      if (next && target) {
        const gap =
          Math.hypot(
            target.position.x - s.position.x,
            target.position.z - s.position.z,
          ) -
          pattern.reachM * 0.55;
        if (
          next.lungeM > 0 &&
          duel.timeS >= next.atS - pattern.lungeS &&
          duel.timeS < next.atS
        ) {
          const speed = Math.min(
            next.lungeM / pattern.lungeS,
            Math.max(0, gap) / dt,
          );
          vx = Math.sin(s.yaw) * speed;
          vz = Math.cos(s.yaw) * speed;
        }
        if (duel.timeS + epsilon >= next.atS) {
          duel.index++;
          this.slash(
            pattern,
            next.heavy === true,
            pattern.reachM,
            pattern.arcDeg,
          );
        }
      }
      if (duel.timeS + epsilon >= pattern.durationS)
        this.transition('recovery');
    } else if (pattern.kind === 'dash') {
      if (duel.gapS > epsilon) {
        duel.gapS -= dt;
        if (duel.gapS <= epsilon) this.aimDash(pattern);
      } else if (duel.leftM > epsilon) {
        moving = true;
        const reach = pattern.speedMps * dt * 2;
        const step = Math.min(duel.leftM, pattern.speedMps * dt);
        if (this.clearPath(duel.yaw, reach) < reach) duel.leftM = 0;
        else {
          duel.leftM -= step;
          vx = (Math.sin(duel.yaw) * step) / dt;
          vz = (Math.cos(duel.yaw) * step) / dt;
        }
        s.yaw = duel.yaw;
        const height = this.definition.body!.height;
        this.strike(
          pattern,
          ['#melee', '#heavy'],
          duel.hit,
          (q, r) =>
            Math.hypot(q.x - s.position.x, q.z - s.position.z) <=
              pattern.reachM + r && Math.abs(q.y - s.position.y) < height,
        );
      }
      if (duel.gapS <= epsilon && duel.leftM <= epsilon) {
        duel.index++;
        if (duel.index >= pattern.count) this.transition('recovery');
        else {
          duel.gapS = Math.max(pattern.gapS, dt);
          duel.hit = new Set();
        }
      }
    } else if (pattern.kind === 'blink') {
      if (duel.hidden) {
        if (duel.timeS + epsilon >= pattern.vanishS) {
          this.blinkTo(pattern);
          this.reappear();
        }
      } else if (
        duel.index === 0 &&
        duel.timeS + epsilon >= pattern.vanishS + pattern.strikeS
      ) {
        duel.index = 1;
        this.slash(pattern, false, pattern.reachM, pattern.arcDeg);
        this.transition('recovery');
      }
    } else if (pattern.kind === 'rain') this.stepRain(pattern, dt);
    else if (pattern.kind === 'spin') {
      ({ vx, vz } = this.stepSpin(pattern, dt));
      moving = vx !== 0 || vz !== 0;
    } else if (pattern.kind === 'throw') this.stepThrow(pattern);
    else if (pattern.kind === 'swap') {
      if (duel.hidden) {
        if (duel.timeS + epsilon >= pattern.vanishS) {
          this.swapWithEcho();
          this.reappear();
        }
      } else if (
        duel.index === 0 &&
        duel.timeS + epsilon >= pattern.vanishS + pattern.strikeS
      ) {
        duel.index = 1;
        this.slash(pattern, false, pattern.reachM, pattern.arcDeg);
        this.transition('recovery');
      }
    }
    s.duel = {
      kind: duel.kind,
      timeS: duel.timeS,
      index: duel.index,
      ...(duel.hidden ? { hidden: true } : {}),
      ...(moving ? { moving: true } : {}),
    };
    return { vx, vz };
  }

  /** Kolce Rezonansu: kolejne w miejscu celu, każdy uderza po `warnS`; boss stoi i kanałuje. */
  private stepRain(pattern: RainPattern, dt: number): void {
    const duel = this.duel!;
    const target = this.deps.getTarget();
    const player = this.ctx.tuning.player;
    duel.nextS -= dt;
    if (duel.index < pattern.count && duel.nextS <= epsilon && target) {
      const r = duel.index === 0 ? 0 : this.rng.float(0, pattern.scatterM);
      const a = this.rng.float(0, Math.PI * 2);
      const t = target.position;
      duel.marks.push({
        center: {
          x: t.x + Math.sin(a) * r,
          y: t.y - (target.height ?? player.capsuleHeight) / 2,
          z: t.z + Math.cos(a) * r,
        },
        ageS: 0,
      });
      duel.index++;
      duel.nextS = pattern.intervalS;
    }
    const fade = this.ctx.tuning.enemies.kane.rainFadeS;
    for (const mark of duel.marks) {
      const before = mark.ageS;
      mark.ageS += dt;
      if (before >= pattern.warnS || mark.ageS < pattern.warnS) continue;
      const feel = this.ctx.tuning.enemies;
      this.shake(feel.bossImpactShake * 0.45, feel.bossImpactShakeS * 0.5);
      this.ctx.bus.emit('boss_landed', {
        id: this.id,
        point: { ...mark.center },
        radiusM: pattern.radiusM,
      });
      if (!target) continue;
      const feet =
        target.position.y - (target.height ?? player.capsuleHeight) / 2;
      const x = target.position.x - mark.center.x,
        z = target.position.z - mark.center.z;
      const d = Math.hypot(x, z);
      if (
        d > pattern.radiusM + player.capsuleRadius ||
        Math.abs(feet - mark.center.y) > 1.2
      )
        continue;
      this.deps.damage.deal(target.id, {
        source: this.id,
        amount: this.stats.get('damage'),
        tags: ['#power'],
        dir: d > epsilon ? { x: x / d, y: 0, z: z / d } : { x: 0, y: 0, z: 1 },
        ...(pattern.knockback > 0 ? { knockback: pattern.knockback } : {}),
        point: { ...target.position },
      });
    }
    duel.marks = duel.marks.filter((m) => m.ageS < pattern.warnS + fade);
    if (duel.index >= pattern.count && duel.marks.length === 0)
      this.transition('recovery');
    this.current.rain = duel.marks.map((m) => ({
      center: m.center,
      radiusM: pattern.radiusM,
      ageS: m.ageS,
      warnS: pattern.warnS,
    }));
  }

  /** Boss6: wir — boss sunie do celu i co `tickS` tnie dookoła; ostatnie cięcie przewraca. */
  private stepSpin(
    pattern: SpinPattern,
    dt: number,
  ): { vx: number; vz: number } {
    const duel = this.duel!;
    const s = this.current;
    const target = this.deps.getTarget();
    let vx = 0,
      vz = 0;
    if (target) {
      const dx = target.position.x - s.position.x,
        dz = target.position.z - s.position.z;
      const gap = Math.hypot(dx, dz) - pattern.radiusM * 0.5;
      const yaw = Math.atan2(dx, dz);
      const speed = Math.min(pattern.speedMps, Math.max(0, gap) / dt);
      if (
        speed > epsilon &&
        this.clearPath(yaw, speed * dt * 2) >= speed * dt
      ) {
        vx = Math.sin(yaw) * speed;
        vz = Math.cos(yaw) * speed;
      }
    }
    duel.nextS -= dt;
    if (duel.nextS <= epsilon) {
      duel.nextS += pattern.tickS;
      duel.index++;
      const last = duel.timeS + pattern.tickS > pattern.durationS + epsilon;
      const height = this.definition.body!.height;
      this.strike(
        { ...pattern, downS: last ? pattern.downS : 0 },
        last ? ['#melee', '#heavy'] : ['#melee'],
        new Set(),
        (q, r) =>
          Math.hypot(q.x - s.position.x, q.z - s.position.z) <=
            pattern.radiusM + r && Math.abs(q.y - s.position.y) < height,
      );
    }
    if (duel.timeS + epsilon >= pattern.durationS) this.transition('recovery');
    return { vx, vz };
  }

  /** Boss6: ostrza lecą do `rangeM` albo ściany; zawracają do bossa w `stepThrow`. */
  private throwBlades(pattern: ThrowPattern): void {
    const duel = this.duel!;
    const origin = this.muzzlePoint();
    for (let i = 0; i < pattern.count; i++) {
      const offset = pattern.count === 1 ? 0 : i / (pattern.count - 1) - 0.5;
      const yaw =
        this.current.yaw + (offset * pattern.spreadDeg * Math.PI) / 180;
      const length = Math.max(
        1,
        Math.min(pattern.rangeM, this.clearPath(yaw, pattern.rangeM) - 0.3),
      );
      const dir = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
      const outS = length / pattern.projectileSpeed;
      this.spawnBlade(pattern, origin, dir, pattern.projectileSpeed, outS);
      duel.blades.push({
        end: {
          x: origin.x + dir.x * length,
          y: origin.y,
          z: origin.z + dir.z * length,
        },
        outS,
        doneS: Infinity,
        back: false,
      });
    }
  }

  private stepThrow(pattern: ThrowPattern): void {
    const duel = this.duel!;
    const speed =
      pattern.projectileSpeed *
      this.ctx.tuning.enemies.twin.throwReturnSpeedMult;
    const hand = this.muzzlePoint();
    for (const blade of duel.blades) {
      if (blade.back || duel.timeS + epsilon < blade.outS) continue;
      blade.back = true;
      const x = hand.x - blade.end.x,
        y = hand.y - blade.end.y,
        z = hand.z - blade.end.z;
      const length = Math.max(epsilon, Math.hypot(x, y, z));
      const backS = length / speed;
      blade.doneS = blade.outS + backS;
      this.spawnBlade(
        pattern,
        blade.end,
        { x: x / length, y: y / length, z: z / length },
        speed,
        backS,
      );
    }
    if (duel.blades.every((b) => duel.timeS + epsilon >= b.doneS))
      this.transition('recovery');
  }

  private spawnBlade(
    pattern: ThrowPattern,
    origin: Vec3,
    dir: Vec3,
    speed: number,
    lifetimeS: number,
  ): void {
    const shot = this.projectiles.spawn({
      owner: this.id,
      team: 'enemy',
      origin: { ...origin },
      dir,
      speed,
      damage: this.stats.get('damage'),
      lifetimeS,
      tags: ['#power', '#blade_throw'],
      ...(pattern.visualScale ? { visualScale: pattern.visualScale } : {}),
    });
    this.ownShots.add(shot);
  }

  /** Boss6: rozszczepienie — połowa pojawia się z boku, po stronie z większym wolnym miejscem. */
  private split(pattern: SplitPattern): void {
    const spawn = this.deps.spawnEnemy;
    if (!spawn) return;
    const s = this.current;
    const wall = this.ctx.tuning.enemies.twin.splitWallM;
    const first = this.rng.next() < 0.5 ? 1 : -1;
    let yaw = s.yaw + (first * Math.PI) / 2,
      free = -1;
    for (const side of [first, -first]) {
      const angle = s.yaw + (side * Math.PI) / 2;
      const room = Math.min(
        pattern.sideM,
        this.clearPath(angle, pattern.sideM + wall) - wall,
      );
      if (room > free + epsilon) {
        yaw = angle;
        free = room;
      }
    }
    const from = this.feet();
    const to = {
      x: from.x + Math.sin(yaw) * Math.max(0, free),
      y: from.y,
      z: from.z + Math.cos(yaw) * Math.max(0, free),
    };
    const unit = spawn(pattern.enemyId, to);
    if (!(unit instanceof Boss)) return;
    unit.bindMaster(this);
    unit.relocate(unit.current.position, s.yaw);
    this.echoes.push({
      unit,
      leftS: pattern.echoS,
      mergeHeal: pattern.mergeHeal,
    });
    this.minions.push({ unit, enemyId: pattern.enemyId });
    this.ctx.bus.emit('boss_split', { id: this.id, echoId: unit.id, from, to });
    this.sayPool(this.lines?.split, true);
  }

  /** Boss6: niezabita połowa wraca po `echoS` i leczy bossa (najwyżej do progu bieżącej fazy). */
  private stepEchoes(dt: number): void {
    if (this.health.dead) return;
    for (const echo of this.echoes) {
      const unit = echo.unit;
      if (unit.removed || unit.current.state === 'dead') continue;
      echo.leftS -= dt;
      if (echo.leftS > epsilon) continue;
      const heal = (unit.health.current || 0) * echo.mergeHeal;
      this.ctx.bus.emit('boss_merge', {
        id: this.id,
        echoId: unit.id,
        from: unit.feet(),
        to: this.feet(),
      });
      this.deps.damage.deal(unit.id, {
        source: null,
        amount: Number.MAX_VALUE,
        tags: [BOSS_DEATH_TAG],
      });
      if (heal > 0) {
        const cap =
          this.data.phases[this.phaseIndex]!.hpThreshold * this.health.max;
        this.health.set(Math.min(cap, this.health.current + heal));
        this.ctx.bus.emit('health_changed', {
          id: this.id,
          current: this.health.current,
          max: this.health.max,
        });
      }
      this.sayPool(this.lines?.merge, true);
    }
    this.liveEchoes();
  }

  /** Boss6: zamiana miejsc z połową (bez połowy boss wraca w tym samym miejscu). */
  private swapWithEcho(): void {
    const echo = this.liveEchoes()[0];
    if (!echo) return;
    const target = this.deps.getTarget()?.position;
    const mine = { ...this.current.position };
    const theirs = { ...echo.current.position };
    const face = (p: Vec3) =>
      target ? Math.atan2(target.x - p.x, target.z - p.z) : this.current.yaw;
    this.ctx.bus.emit('boss_blink', {
      id: echo.id,
      phase: 'out',
      point: echo.feet(),
    });
    echo.relocate(mine, face(mine));
    this.ctx.bus.emit('boss_blink', {
      id: echo.id,
      phase: 'in',
      point: echo.feet(),
    });
    this.relocate(theirs, face(theirs));
  }

  private sayPool(pool: readonly string[] | undefined, force = false): void {
    if (!pool?.length || this.health.dead) return;
    if (!force && this.lineGapS > epsilon) return;
    this.say(this.rng.pick(pool), force);
  }

  private endEvade(): void {
    if (!this.evading) return;
    this.evading = undefined;
    if (this.current.duel?.kind === 'evade') this.current.duel = undefined;
  }

  /** Boss5: odskok w bok w pościgu (nietykalny), co `evade.cooldownS`. */
  private stepEvade(
    dt: number,
    distance: number,
    yawToTarget: number,
  ): { vx: number; vz: number } | null {
    const e = this.data.evade;
    if (!e) return null;
    const ev = this.evading;
    if (ev) {
      const reach = e.speedMps * dt * 2;
      const step = Math.min(ev.leftM, e.speedMps * dt);
      if (this.clearPath(ev.yaw, reach) < reach) ev.leftM = 0;
      else ev.leftM -= step;
      if (ev.leftM <= epsilon) {
        this.endEvade();
        return null;
      }
      const timeS = (this.current.duel?.timeS ?? 0) + dt;
      this.current.duel = { kind: 'evade', timeS, index: 0, moving: true };
      return {
        vx: (Math.sin(ev.yaw) * step) / dt,
        vz: (Math.cos(ev.yaw) * step) / dt,
      };
    }
    this.evadeS -= dt;
    const k = this.ctx.tuning.enemies.kane;
    if (
      this.evadeS > epsilon ||
      distance < k.evadeMinM ||
      distance > k.evadeMaxM
    )
      return null;
    this.evadeS = this.rng.float(...e.cooldownS);
    const side = this.rng.next() < 0.5 ? -1 : 1;
    for (const sign of [side, -side]) {
      const yaw = yawToTarget + sign * (Math.PI / 2 + 0.2);
      const free = this.clearPath(yaw, e.distanceM);
      if (free < e.distanceM * 0.6) continue;
      this.evading = { yaw, leftM: free };
      this.current.duel = { kind: 'evade', timeS: 0, index: 0, moving: true };
      return null;
    }
    return null;
  }

  private finishPattern() {
    this.setPattern(null);
    this.transition('idle');
    this.discord();
  }

  private discord() {
    const phase = this.data.phases[this.phaseIndex]!;
    if (
      phase.staggerAfterPatterns &&
      phase.staggerS &&
      phase.staggerDamageMult &&
      this.patternsDone >= phase.staggerAfterPatterns
    ) {
      this.patternsDone = 0;
      this.resetShield();
      const duration = this.rng.float(...phase.staggerS);
      this.openCounter(duration, duration, phase.staggerDamageMult);
      return true;
    }
    return false;
  }

  step(dt: number): void {
    if (this.removed) return;
    this.previous = copy(this.current);
    if (!(dt > 0)) return;
    const s = this.current;
    s.stateTimeS += dt;
    s.speed = 0;
    if (s.shotTimeS !== undefined) s.shotTimeS += dt;
    if (s.state === 'dead') {
      if (this.data.deathStyle === 'collapse') return;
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
    this.reflectedHit = false;
    this.counterPending = false;
    this.tickShield(dt);
    this.stepLines(dt);
    this.stepEchoes(dt);
    this.tickMotion(dt);
    this.stepRing(dt);
    this.stepPools(dt);
    this.spawnEscort();
    let vx = 0,
      vz = 0;
    if (this.shiftS > epsilon) {
      this.shiftS = Math.max(0, this.shiftS - dt);
      if (this.shiftS <= epsilon) this.transition('idle');
    } else if (this.stunS > epsilon) {
      this.endEvade();
      this.stunS = Math.max(0, this.stunS - dt);
      this.setPattern(null);
      if (this.stunS <= epsilon) this.transition('idle');
      else if (s.state !== 'stunned') this.transition('stunned');
    } else if (this.deps.statuses?.has(this.id, STUNNED)) {
      this.setPattern(null);
      if (s.state !== 'stunned') this.transition('stunned');
    } else {
      const target = this.deps.getTarget();
      if (!target) {
        this.setPattern(null);
        this.transition('idle');
      } else {
        const dx = target.position.x - s.position.x,
          dz = target.position.z - s.position.z;
        const distance = Math.hypot(dx, dz);
        const yaw = Math.atan2(dx, dz);
        if (this.pattern?.kind === 'grab')
          s.aim = aimedPoint(s.position, target.position, this.spread);
        const delta = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw));
        const turn = ((this.definition.turnRateDegS * Math.PI) / 180) * dt;
        const sweeping = this.stepJet(dt);
        const locked =
          !!this.rush ||
          !!s.jet ||
          (this.duel?.kind === 'dash' && s.state === 'swing') ||
          (this.pattern?.kind === 'charge' &&
            s.state === 'telegraph' &&
            s.stateTimeS >= this.pattern.telegraphS - this.pattern.lockS);
        if (!locked) {
          s.yaw += Math.max(-turn, Math.min(turn, delta));
          if (
            s.state === 'telegraph' &&
            (this.pattern?.kind === 'charge' ||
              this.pattern?.kind === 'swipe' ||
              this.pattern?.kind === 'combo')
          )
            s.field = this.prepareField(this.pattern);
        }
        if (s.state === 'stunned') this.transition('idle');
        const rush = this.stepRush(dt) ?? this.stepDuel(dt);
        const evade =
          !rush && (s.state === 'idle' || s.state === 'chase')
            ? this.stepEvade(dt, distance, yaw)
            : null;
        const approach = this.data.approach;
        const high = this.targetHigh();
        if (rush) ({ vx, vz } = rush);
        else if (evade) ({ vx, vz } = evade);
        else if (
          approach &&
          (s.state === 'idle' || s.state === 'chase') &&
          (high ? distance < approach.retreatM : distance > approach.rangeM) &&
          !(s.state === 'chase' && s.stateTimeS >= approach.maxS)
        ) {
          if (s.state !== 'chase') this.transition('chase');
          const course = this.heading(high ? yaw + Math.PI : yaw);
          const speed = this.stats.get('moveSpeed');
          vx = Math.sin(course) * speed;
          vz = Math.cos(course) * speed;
        } else if (s.state === 'idle' || s.state === 'chase') {
          if (distance <= this.definition.attackRange || this.stuckInChase(dt))
            this.begin();
          else {
            if (s.state !== 'chase') this.transition('chase');
            const braking =
              this.ctx.tuning.enemies.brakingMps2 *
              (this.definition.body?.locomotionScale ?? 1);
            const speed = Math.min(
              this.stats.get('moveSpeed'),
              arrivalSpeed(distance - this.definition.attackRange, braking, dt),
            );
            const course = this.heading(yaw);
            vx = Math.sin(course) * speed;
            vz = Math.cos(course) * speed;
          }
        } else if (
          s.state === 'telegraph' &&
          this.pattern &&
          s.stateTimeS + epsilon >= this.pattern.telegraphS
        ) {
          this.transition('swing');
          this.attack();
        } else if (
          s.state === 'swing' &&
          !this.rush &&
          !this.duel &&
          !sweeping &&
          s.stateTimeS + epsilon >= this.definition.swingActiveS
        )
          this.transition('recovery');
        else if (
          s.state === 'recovery' &&
          this.pattern &&
          s.stateTimeS + epsilon >= this.pattern.recoveryS
        )
          this.transition('cooldown');
        else if (
          s.state === 'cooldown' &&
          this.pattern &&
          s.stateTimeS + epsilon >= this.pattern.cooldownS
        ) {
          this.finishPattern();
        }
      }
    }
    if (this.body) {
      const movement = this.body.move(dt, vx, vz, this.ctx.tuning);
      s.position = movement.position;
      s.speed = movement.distance / dt;
      s.distance += movement.distance;
      this.body.updatePose(s);
      updateBodyPose(
        this.previous,
        s,
        this.definition.turnRateDegS,
        dt,
        this.ctx.tuning.enemies,
      );
    }
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    this.releaseHold();
    for (const off of this.off.splice(0)) off();
    this.deps.hurtboxes.removeEntity(this.id);
    this.deps.damage.unregister(this.id);
    this.deps.entities.destroy(this.id);
    this.body?.dispose();
  }
}
