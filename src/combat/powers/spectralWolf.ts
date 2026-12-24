import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { distance } from '../../core/math';
import type { SpectralWolfPowerDefinition } from './powerSchema';
import type { PushTarget } from './push';
import { SpellPower } from './spellBase';
import { Summon, flat, spotNear } from './summon';

/** Wilk ląduje tuż przed celem (m). */
const LAND_GAP_M = 0.9;

/**
 * Wilk z innego wymiaru: biega po siatce nawigacji, napina się i doskakuje. Nie ma zdrowia ani
 * kolizji. Dwa wilki dzielą się celami, póki celów wystarcza.
 */
export class SpectralWolfPower extends SpellPower<SpectralWolfPowerDefinition> {
  private readonly pack: Summon[] = [];
  private remainingS = 0;

  get wolves(): readonly Summon[] {
    return this.pack;
  }

  override get active(): boolean {
    return this.remainingS > 0;
  }

  protected override canActivate(): boolean {
    return !this.ownerDead && !!this.deps.world;
  }

  protected override activate(strength = 1): number {
    this.summon(this.def.count, this.def.durationS * strength);
    return this.def.count;
  }

  /** Rdzeń Echo przedłuża polowanie, a gdy wilków już nie ma, przywołuje jednego na krócej. */
  override repeat(strength: number): void {
    const extra = this.def.durationS * strength;
    if (this.active) {
      this.remainingS += extra;
      this.emitActive(this.remainingS);
    } else if (this.canActivate()) this.summon(1, extra);
  }

  private summon(count: number, durationS: number): void {
    const world = this.deps.world!;
    const { yaw } = world.body();
    this.pack.length = 0;
    this.remainingS = durationS;
    // Przód gracza to -Z przy yaw 0; istoty liczą kierunek od +Z.
    const ahead = yaw + Math.PI;
    for (let i = 0; i < count; i++) {
      const side = count > 1 ? (i - (count - 1) / 2) * 0.9 : 0.35;
      const spot = spotNear(world, this.deps.tuning, ahead + side, 2.2);
      const wolf = new Summon(i, spot, ahead);
      wolf.cooldownS = 0;
      this.pack.push(wolf);
      this.emitEffect('riftOpen', spot, { dir: direction(ahead) });
    }
    this.emitActive(durationS);
    this.castFeedback();
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    if (this.pack.length === 0) return;
    const targets = this.hostiles();
    if (this.remainingS > 0) {
      this.remainingS = Math.max(0, this.remainingS - dt);
      if (this.ownerDead) this.remainingS = 0;
      if (this.remainingS <= 1e-9) {
        this.remainingS = 0;
        this.emitActive(0);
      }
    }
    for (let i = this.pack.length - 1; i >= 0; i--) {
      const wolf = this.pack[i]!;
      wolf.capture();
      wolf.stateS += dt;
      wolf.cooldownS = Math.max(0, wolf.cooldownS - dt);
      this.stepWolf(wolf, targets, dt);
      if (
        wolf.state === 'exit' &&
        wolf.stateS >= this.deps.tuning.powers.summonExitS
      )
        this.pack.splice(i, 1);
    }
  }

  private stepWolf(
    wolf: Summon,
    targets: readonly PushTarget[],
    dt: number,
  ): void {
    const world = this.deps.world!;
    const { tuning } = this.deps;
    const t = tuning.powers;
    // Skok w toku kończy się trafieniem nawet na ostatnim oddechu.
    if (
      !this.active &&
      wolf.state !== 'exit' &&
      wolf.state !== 'leap' &&
      wolf.state !== 'windup'
    ) {
      wolf.enter('exit');
      this.emitEffect('riftClose', wolf.position, {
        dir: direction(wolf.yaw),
      });
      return;
    }
    switch (wolf.state) {
      case 'enter':
        if (wolf.stateS >= t.summonEnterS) wolf.enter('run');
        return;
      case 'exit':
        return;
      case 'windup': {
        const target = this.find(wolf, targets);
        if (target)
          wolf.turn(headingTo(wolf.position, target.position), dt, 30);
        if (wolf.stateS < t.wolfCrouchS) return;
        if (!target) {
          wolf.enter('run');
          return;
        }
        Object.assign(wolf.from, wolf.position);
        this.aimLeap(wolf, target);
        wolf.enter('leap');
        this.emitEffect('leap', wolf.position, { dir: direction(wolf.yaw) });
        return;
      }
      case 'leap': {
        const target = this.find(wolf, targets);
        if (target) this.aimLeap(wolf, target);
        const k = Math.min(1, wolf.stateS / this.def.leapS);
        wolf.moveTo({
          x: wolf.from.x + (wolf.to.x - wolf.from.x) * k,
          y:
            wolf.from.y +
            (wolf.to.y - wolf.from.y) * k +
            Math.sin(k * Math.PI) * t.wolfLeapHeightM,
          z: wolf.from.z + (wolf.to.z - wolf.from.z) * k,
        });
        wolf.speed = distance(wolf.from, wolf.to) / this.def.leapS;
        if (k >= 1) this.land(wolf, target);
        return;
      }
      case 'strike':
      case 'recover':
        wolf.fall(dt, world, tuning);
        if (wolf.stateS >= t.wolfRecoverS) wolf.enter('run');
        return;
      case 'run':
        this.hunt(wolf, targets, dt);
    }
  }

  private hunt(wolf: Summon, targets: readonly PushTarget[], dt: number): void {
    const world = this.deps.world!;
    const { tuning } = this.deps;
    const t = tuning.powers;
    wolf.retargetS -= dt;
    let target = this.find(wolf, targets);
    if (!target || wolf.retargetS <= 0) {
      wolf.retargetS = t.summonRetargetS;
      target = this.choose(wolf, targets);
      wolf.target = target?.id ?? null;
    }
    if (!target) {
      const body = world.body();
      const goal = {
        ...body.position,
        y: body.position.y - body.height / 2,
      };
      if (flat(goal, wolf.position) <= t.summonFollowM + wolf.index * 0.7) {
        wolf.fall(dt, world, tuning);
        return;
      }
      if (!wolf.run(goal, this.def.speedMps * 0.7, dt, world, tuning))
        this.rift(wolf, spotNear(world, tuning, body.yaw, t.summonFollowM));
      return;
    }
    const chest = { ...wolf.position, y: wolf.position.y + t.summonChestM };
    const near = distance(chest, target.position) <= this.def.leapRangeM;
    if (near && wolf.cooldownS <= 0 && world.clear(chest, target.position)) {
      wolf.cooldownS = this.def.leapCooldownS;
      wolf.enter('windup');
      return;
    }
    // Tuż przy celu wilk krąży zamiast wchodzić w niego nosem.
    if (flat(wolf.position, target.position) < 1.6) {
      wolf.turn(
        headingTo(wolf.position, target.position),
        dt,
        t.summonTurnRadS,
      );
      wolf.fall(dt, world, tuning);
      return;
    }
    if (!wolf.run(target.position, this.def.speedMps, dt, world, tuning))
      this.rift(wolf, this.besides(target));
  }

  /** Wolna podłoga obok celu, do której wilk przechodzi szczeliną po utknięciu. */
  private besides(target: PushTarget): Vec3 {
    const world = this.deps.world!;
    const { tuning } = this.deps;
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      const point = {
        x: target.position.x + Math.sin(angle) * 2.2,
        y: target.position.y,
        z: target.position.z + Math.cos(angle) * 2.2,
      };
      const ground = world.ground(point, 3);
      if (ground !== null && world.clear(target.position, point))
        return { ...point, y: ground };
    }
    return spotNear(world, tuning, world.body().yaw, 2.2);
  }

  private rift(wolf: Summon, spot: Vec3): void {
    this.emitEffect('riftClose', wolf.position, { dir: direction(wolf.yaw) });
    wolf.warp(spot);
    wolf.enter('enter');
    this.emitEffect('riftOpen', spot, { dir: direction(wolf.yaw) });
  }

  private find(
    wolf: Summon,
    targets: readonly PushTarget[],
  ): PushTarget | undefined {
    return wolf.target === null
      ? undefined
      : targets.find(({ id }) => id === wolf.target);
  }

  private choose(
    wolf: Summon,
    targets: readonly PushTarget[],
  ): PushTarget | undefined {
    const { position } = this.deps.world!.body();
    const taken = new Set<EntityId | null>(
      this.pack.filter((other) => other !== wolf).map((other) => other.target),
    );
    let best: PushTarget | undefined;
    let bestScore = Infinity;
    for (const target of targets) {
      if (distance(target.position, position) > this.def.seekRangeM) continue;
      const score =
        distance(target.position, wolf.position) +
        (taken.has(target.id) ? 12 : 0) -
        (wolf.target === target.id ? 1.5 : 0);
      if (score < bestScore) {
        best = target;
        bestScore = score;
      }
    }
    return best;
  }

  private aimLeap(wolf: Summon, target: PushTarget): void {
    const dx = target.position.x - wolf.from.x;
    const dz = target.position.z - wolf.from.z;
    const reach = Math.hypot(dx, dz);
    const keep = reach > 1e-3 ? Math.max(0, reach - LAND_GAP_M) / reach : 0;
    Object.assign(wolf.to, {
      x: wolf.from.x + dx * keep,
      y: Math.max(wolf.from.y - 3, target.position.y - 0.8),
      z: wolf.from.z + dz * keep,
    });
    if (reach > 1e-3) wolf.yaw = Math.atan2(dx, dz);
  }

  private land(wolf: Summon, target: PushTarget | undefined): void {
    const { def } = this;
    const { summonHitReachM, summonChestM } = this.deps.tuning.powers;
    wolf.enter('strike');
    const jaws = { ...wolf.position, y: wolf.position.y + summonChestM };
    if (target && distance(jaws, target.position) <= summonHitReachM) {
      const dealt = this.strike(
        target,
        def.damage * this.summonShare(target.id),
        wolf.from,
        {
          knockback: def.knockback,
          ...(def.bleed
            ? {
                statuses: [
                  {
                    id: 'bleeding',
                    durationS: def.bleed.durationS,
                    stacks: def.bleed.stacks,
                  },
                ],
              }
            : {}),
        },
      );
      if (dealt > 0)
        this.emitEffect('hit', target.position, { dir: direction(wolf.yaw) });
    }
    if (def.shock) this.burst(jaws, def.shock, 1, target?.id);
  }

  protected override resetEffect(): void {
    if (this.active) this.emitActive(0);
    this.remainingS = 0;
    this.pack.length = 0;
  }
}

function direction(yaw: number): Vec3 {
  return { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
}

function headingTo(from: Vec3, to: Vec3): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}
