import type { Rng } from '../../core/rng';
import type { Tuning } from '../../core/tuning';
import type { DifficultyProfile } from '../../world/difficulty';
import type { HuntTarget } from '../hunt';
import type { Enemy, EnemyDependencies } from '../types';
import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import {
  CollisionGroup,
  interactionGroups,
  shotObstacles,
} from '../../physics';
import { CampMemory } from './camp';
import { alive, Morale } from './morale';
import { Orders } from './orders';
import { LocalRoute } from './localRoute';

export class SquadTactics {
  readonly camp: CampMemory;
  private readonly morale: Morale;
  private readonly eye = { x: 0, y: 0, z: 0 };
  private readonly dir = { x: 0, y: 0, z: 0 };
  private readonly ray = new Ray(this.eye, this.dir);
  private doubleFlank = false;
  private checkS = 0;
  private roleS = 0;
  private anchor?: Enemy;
  private angle = 0;
  private flushing = false;
  private wave = 1;
  private readonly initialSeed;

  constructor(
    private readonly t: Tuning['enemies'],
    private readonly profile: DifficultyProfile,
    private readonly easy: boolean,
    private readonly rng: Rng,
    private readonly deps: EnemyDependencies,
    private readonly group: () => readonly Enemy[],
  ) {
    this.initialSeed = rng.getState();
    this.camp = new CampMemory(t.tactics, profile.campThresholdS);
    this.morale = new Morale(t, deps, profile.moraleStrength);
  }

  spawn(e: Enemy): void {
    if (e.definition.kind === 'boss' || e.definition.decoy) return;
    this.morale.spawn(this.group().length);
    e.orders = new Orders(e, this.camp);
    if (
      e.definition.body &&
      (e.definition.kind === 'gunner' || e.definition.kind === 'assaulter')
    )
      e.orders.local = new LocalRoute(this.deps.world, e, this.t);
    this.checkS = 0;
  }

  startWave(wave: number): void {
    this.wave = wave;
    if (this.easy && wave <= this.t.tactics.easyProtectedWaves)
      this.camp.reset();
  }

  reset(): void {
    this.morale.reset();
    this.camp.reset();
    this.anchor = undefined;
    this.roleS = this.checkS = 0;
    this.wave = 1;
    this.flushing = false;
    this.rng.setState(this.initialSeed);
  }

  killed(id: number): void {
    const group = this.group();
    for (const e of group)
      if (e.id === id) {
        this.morale.killed(e, group);
        this.interrupt(id);
        return;
      }
  }

  interrupt(id: number): void {
    for (const e of this.group())
      if (e.id === id) {
        e.orders?.stop();
        if (this.anchor === e) this.roleS = 0;
        this.checkS = 0;
        return;
      }
  }

  private sees(e: Enemy, player: HuntTarget): boolean {
    const p = e.current.position,
      at = player.position;
    if (Math.hypot(p.x - at.x, p.z - at.z) > this.t.hunt.visionM) return false;
    const eye = this.eye;
    eye.x = p.x;
    eye.y = p.y + (e.definition.body?.headY ?? 0);
    eye.z = p.z;
    if (this.deps.los) return this.deps.los(eye, at);
    this.dir.x = at.x - eye.x;
    this.dir.y = at.y - eye.y;
    this.dir.z = at.z - eye.z;
    return (
      this.deps.world.castRay(
        this.ray,
        1,
        true,
        QueryFilterFlags.EXCLUDE_SENSORS,
        interactionGroups(CollisionGroup.EnemyProjectile, shotObstacles),
      ) === null
    );
  }

  step(dt: number, player: HuntTarget | null, navigation: boolean): void {
    if (!(dt > 0)) return;
    const group = this.group(),
      t = this.t.tactics;
    this.morale.tick(dt);
    this.checkS -= dt;
    this.roleS -= dt;
    let visible = false,
      count = 0,
      reacting = false,
      active = 0,
      gunner = false;
    for (const e of group) {
      const o = e.orders;
      if (!o || !alive(e)) continue;
      active++;
      if (this.morale.update(o, group, dt)) reacting = true;
      const d = e.definition;
      if (
        !player ||
        e.current.controlled ||
        e.current.state === 'stunned' ||
        (e.moveGoal && !e.routeToPlayer) ||
        this.deps.transitWaypoint?.(e.id)
      ) {
        o.eligible = o.visible = false;
        o.stop();
        continue;
      }
      if (this.checkS <= 0) o.visible = this.sees(e, player);
      visible ||= o.visible;
      o.eligible =
        (d.kind === 'gunner' || d.kind === 'assaulter') &&
        !d.stationary &&
        !d.drive &&
        !d.mark &&
        !d.hop &&
        !d.barrier &&
        !d.salvo &&
        !e.current.shaken;
      if (o.eligible) {
        count++;
        if (d.kind === 'gunner') gunner = true;
      } else o.stop();
    }
    const sampled = this.checkS <= 0;
    this.camp.visible = visible;
    if (sampled) this.checkS = this.t.hunt.checkIntervalS;
    if (!player || !active) {
      this.camp.reset();
      this.roleS = this.checkS = 0;
      return;
    }
    const started = this.camp.step(
      dt,
      player,
      sampled && visible,
      !this.easy || (this.wave > t.easyProtectedWaves && !reacting),
    );
    if (this.easy && reacting && this.camp.leftS > 0) this.camp.finish();
    const flush = this.camp.leftS > 0;
    // Bez strzelca nie ma ognia zaporowego. Zostają sloty wręcz i dwustronne wypieranie.
    const deploy =
      (!this.easy || !reacting) &&
      ((gunner && visible && count >= t.minGroup) || (flush && count > 0));
    if (!deploy) {
      for (const e of group) e.orders?.stop();
      this.roleS = 0;
    } else if (
      started ||
      this.doubleFlank !== (!this.easy && count >= t.doubleFlankGroup) ||
      this.flushing !== flush ||
      this.roleS <= 0 ||
      !this.anchor?.orders?.eligible ||
      !alive(this.anchor)
    ) {
      this.assign(group, count, flush);
    }
    this.flushing = flush;
    for (const e of group) {
      const o = e.orders;
      if (!o || !alive(e)) continue;
      if (o.eligible && deploy && !e.current.role) e.current.role = 'hold';
      this.route(o, dt, navigation);
    }
  }

  private assign(group: readonly Enemy[], count: number, flush: boolean): void {
    const t = this.t.tactics;
    this.roleS = this.rng.float(t.roleMinS, t.roleMaxS);
    this.anchor = undefined;
    let best = -1;
    for (const e of group) {
      const o = e.orders;
      if (!o?.eligible || !alive(e)) continue;
      o.stop();
      e.current.role = 'hold';
      const d = e.definition;
      // Ostrzał prowadzi przede wszystkim strzelec z linią ognia.
      const rank =
        d.kind !== 'gunner'
          ? 0
          : d.grenade || d.mortar || d.mines
            ? 1
            : o.visible
              ? 3
              : 2;
      if (rank > best) {
        this.anchor = e;
        best = rank;
      }
    }
    const anchor = this.anchor;
    if (!anchor) return;
    const p = anchor.current.position,
      at = this.camp.last.position;
    this.angle = Math.atan2(p.x - at.x, p.z - at.z);
    const flank = flush || this.rng.chance(this.profile.roleFlankChance);
    if ((!this.easy || !flank) && anchor.definition.kind === 'gunner')
      anchor.current.role = 'suppress';
    this.doubleFlank = !this.easy && count >= t.doubleFlankGroup;
    let remaining = !flank ? 0 : this.doubleFlank ? 2 : 1;
    let side = this.rng.chance(0.5) ? 1 : -1;
    // Rotacja od losowego miejsca w stabilnej kolejności spawnu.
    const start = this.rng.int(0, group.length - 1);
    for (let i = 0; i < group.length && remaining; i++) {
      const e = group[(start + i) % group.length]!,
        o = e.orders;
      if (
        !o?.eligible ||
        !alive(e) ||
        o.lastFlank ||
        (e === anchor && count > 1) ||
        // Obchodzi ten, kto stoi na otwartym; zza osłony wyciąga dopiero wypieranie.
        (!flush && this.deps.cover?.reservations.holds(e.id)) ||
        ((e.definition.grenade || e.definition.mortar) && flush)
      )
        continue;
      e.current.role = 'flank';
      this.startRoute(o, side);
      remaining--;
      side = -side;
    }
    for (const e of group) {
      const o = e.orders;
      if (!o?.eligible || !alive(e)) continue;
      o.lastFlank = e.current.role === 'flank';
      if (flush && e.definition.kind === 'assaulter' && !o.lastFlank) {
        this.startRoute(o, side);
        side = -side;
      }
    }
  }

  private startRoute(o: Orders, side: number): void {
    o.local?.reset();
    o.side = side;
    o.travelS =
      o.enemy.definition.kind === 'gunner' ? this.roleS : this.t.flankTimeoutS;
    this.march(o);
  }

  private march(o: Orders): void {
    const t = this.t.tactics;
    // Marsz przerywa przerwę po serii, więc nie może być od niej krótszy.
    o.marchS = Math.max(t.flankMarchS, o.enemy.definition.cooldownS);
    o.haltS = t.flankHaltS;
  }

  /** Strzelec w obejściu przystaje na serię, gdy widzi gracza. Bez strzału w `flankHaltS` rusza dalej. */
  private halts(o: Orders, dt: number): boolean {
    if (o.enemy.definition.kind !== 'gunner' || this.camp.leftS > 0)
      return false;
    if (o.enemy.current.state === 'cooldown') this.march(o);
    if (o.marchS > 0) o.marchS -= dt;
    else if (o.visible) {
      if (o.haltS > 0) {
        o.haltS -= dt;
        return true;
      }
      this.march(o);
    }
    return false;
  }

  /** Cel końcowy wchodzi do wsadu nawigacji przed zamianą na węzeł pośredni. */
  private route(o: Orders, dt: number, navigation: boolean): void {
    const e = o.enemy,
      s = e.current;
    if (
      s.controlled ||
      s.state === 'stunned' ||
      s.move ||
      s.state === 'aim' ||
      s.state === 'burst' ||
      s.state === 'telegraph' ||
      s.state === 'swing' ||
      s.state === 'recovery' ||
      (e.moveGoal && !e.routeToPlayer) ||
      this.deps.transitWaypoint?.(e.id)
    )
      return;
    if (s.shaken) {
      if (!o.retreat) return;
      // Na miejscu od razu wraca do walki, już zza osłony.
      if (
        !o.medic &&
        !o.fled &&
        Math.hypot(o.retreat.x - s.position.x, o.retreat.z - s.position.z) <=
          this.t.tacticArrivalM
      ) {
        o.moraleS = 0;
        return;
      }
      Object.assign(o.goal, o.retreat);
    } else {
      if (o.travelS <= 0 || !o.side || this.halts(o, dt)) return;
      const d = e.definition;
      const r = d.preferredRange ?? d.flankDistanceM ?? d.attackRange;
      if (d.kind === 'gunner') this.deps.director!.slot(e.id, 'shot', r);
      else this.flankPoint(o, r);
      o.travelS -= dt;
      if (
        Math.hypot(o.goal.x - s.position.x, o.goal.z - s.position.z) <=
        this.t.tacticArrivalM
      ) {
        o.travelS = 0;
        return;
      }
    }
    const waypoint = navigation
      ? o.goal
      : o.local?.next(s.position, o.goal, dt);
    if (!waypoint) return;
    o.originalGoal = e.moveGoal;
    o.originalFinal = e.moveGoalFinal;
    o.moving = true;
    e.moveGoal = waypoint;
    e.moveGoalFinal = waypoint === o.goal;
  }

  shotSlot(id: number, r: number) {
    for (const e of this.group())
      if (e.id === id && e.orders?.side && e.current.role === 'flank')
        return this.flankPoint(e.orders, r);
    return null;
  }

  private flankPoint(o: Orders, r: number) {
    const at = this.camp.last.position;
    const p = this.anchor?.current.position;
    if (p && this.anchor?.definition.kind === 'gunner')
      this.angle = Math.atan2(p.x - at.x, p.z - at.z);
    let angle =
      this.angle +
      (o.side * (this.t.flankMinDeg + this.t.flankMaxDeg) * Math.PI) / 360;
    // Cel prowadzi po łuku: prosta na drugą stronę przecinałaby gracza.
    const s = o.enemy.current.position;
    const now = Math.atan2(s.x - at.x, s.z - at.z);
    const left = Math.atan2(Math.sin(angle - now), Math.cos(angle - now));
    const step = (this.t.tactics.flankLeadDeg * Math.PI) / 180;
    if (Math.abs(left) > step) angle = now + Math.sign(left) * step;
    o.goal.x = at.x + Math.sin(angle) * r;
    o.goal.y = o.enemy.current.position.y;
    o.goal.z = at.z + Math.cos(angle) * r;
    return o.goal;
  }

  restore(e: Enemy): void {
    const o = e.orders;
    if (!o?.moving) return;
    e.moveGoal = o.originalGoal;
    e.moveGoalFinal = o.originalFinal;
    o.moving = false;
  }
}
