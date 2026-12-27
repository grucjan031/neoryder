import type { Tuning } from '../../core/tuning';
import type { Enemy, EnemyDependencies } from '../types';
import type { Orders } from './orders';

export function alive(e: Enemy): boolean {
  return (
    !e.removed &&
    e.current.state !== 'dead' &&
    !e.definition.decoy &&
    e.definition.kind !== 'boss' &&
    (!e.perception || e.perception.state === 'alerted')
  );
}

export class Morale {
  private now = 0;
  private deaths: number[] = [];
  private count = 0;
  private readonly speed;

  constructor(
    private readonly t: Tuning['enemies'],
    private readonly deps: EnemyDependencies,
    private readonly strength: number,
  ) {
    this.speed = {
      stat: 'moveSpeed',
      type: 'mult',
      value: t.tactics.rushSpeed,
      source: 'morale',
    } as const;
  }

  spawn(groupSize: number): void {
    // Miejsce na zdarzenie rezerwujemy przy spawnie, również dla śmierci jednoczesnych.
    if (this.deaths.length < this.count + groupSize)
      this.deaths.length = this.count + groupSize;
  }

  reset(): void {
    this.now = this.count = this.deaths.length = 0;
  }

  tick(dt: number): void {
    this.now += dt;
    let first = 0;
    while (
      first < this.count &&
      this.now - this.deaths[first]! > this.t.tactics.lossWindowS
    )
      first++;
    if (first) {
      this.deaths.copyWithin(0, first, this.count);
      this.count -= first;
    }
  }

  killed(victim: Enemy, group: readonly Enemy[]): void {
    if (!alive(victim) || !this.strength) return;
    const t = this.t.tactics;
    let survivors = 0;
    // Elita chodząca grupami (Strażnicy Helixu) to szeregowi; dowódcą jest dopiero jej ostatni.
    let leader = !!victim.definition.elite;
    for (const e of group)
      if (e !== victim && alive(e)) {
        survivors++;
        if (e.definition.id === victim.definition.id) leader = false;
      }
    const threshold = (survivors + this.count + 1) * t.lossFraction;
    this.deaths[this.count++] = this.now;
    const broken =
      leader ||
      victim.definition.kind === 'support' ||
      (this.count >= threshold && this.count - 1 < threshold);
    const at = victim.current.position;
    for (const e of group) {
      const o = e.orders;
      if (!o || e === victim || !alive(e)) continue;
      const d = e.definition,
        p = e.current.position;
      switch (d.temperament ?? 'disciplined') {
        case 'aggressive':
          if (Math.hypot(p.x - at.x, p.y - at.y, p.z - at.z) <= t.allyRadiusM) {
            if (!o.rushing) e.stats?.add(this.speed);
            o.rushing = true;
            o.moraleS = t.rushS;
          }
          break;
        case 'disciplined':
          if (!broken) break;
          if (d.kind === 'gunner') {
            // Kto ma już osłonę, zostaje w niej.
            if (o.regroupRestS > 0 || this.deps.cover?.reservations.holds(e.id))
              break;
            o.regroupRestS = t.regroupRestS;
            this.retreat(o, group, t.regroupS * this.strength, false);
          } else if (d.kind === 'assaulter')
            o.moraleS = t.hesitateS * this.strength;
          break;
      }
    }
  }

  update(o: Orders, group: readonly Enemy[], dt: number): boolean {
    const e = o.enemy,
      t = this.t.tactics;
    o.moraleS = Math.max(0, o.moraleS - dt);
    o.regroupRestS = Math.max(0, o.regroupRestS - dt);
    if (o.moraleS <= 1e-6) {
      if (o.rushing) e.stats?.removeBySource(this.speed.source);
      o.rushing = false;
      o.retreat = undefined;
      o.medic = undefined;
      o.moraleS = 0;
    }
    if (!o.fled && this.strength && e.definition.temperament === 'cowardly') {
      const hp = this.deps.damage.health(e.id);
      if (hp && hp.current < hp.max * t.fleeHp) {
        o.fled = true;
        this.retreat(o, group, t.fleeS * this.strength, true);
      }
    }
    e.current.shaken = o.moraleS > 0 && !o.rushing;
    if (o.medic) {
      if (alive(o.medic)) o.retreat = o.medic.current.position;
      else this.retreat(o, group, o.moraleS, true);
    }
    return o.moraleS > 0;
  }

  private retreat(
    o: Orders,
    group: readonly Enemy[],
    duration: number,
    medic: boolean,
  ): void {
    o.moraleS = duration;
    o.retreat = undefined;
    o.medic = undefined;
    o.local?.reset();
    if (medic)
      for (const ally of group) {
        if (ally.definition.heal && alive(ally)) {
          o.medic = ally;
          o.retreat = ally.current.position;
          return;
        }
      }
    const threat = this.deps.getTarget()?.position;
    const cover = this.deps.cover;
    if (!threat || !cover) return;
    const p = o.enemy.current.position;
    const distance = Math.hypot(p.x - threat.x, p.z - threat.z);
    let best = Infinity;
    for (const point of cover.map.points) {
      const q = point.position;
      const travel = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
      const reach = Math.hypot(q.x - threat.x, q.z - threat.z);
      const facing =
        ((q.x - threat.x) * point.normal.x +
          (q.z - threat.z) * point.normal.z) /
        (reach || 1);
      const weights = this.t.cover.weights;
      const cost =
        (weights.travel * travel) / this.t.cover.searchRadiusM +
        weights.angle * (1 - facing);
      if (
        travel > this.t.cover.searchRadiusM ||
        cost >= best ||
        cover.reservations.ownerOf(point.id) !== undefined ||
        Math.abs(q.y - p.y) > this.t.stepHeight ||
        (!medic && reach <= distance) ||
        facing < weights.minFacing
      )
        continue;
      let taken = false;
      for (const ally of group)
        if (ally !== o.enemy && ally.orders?.retreat === q && alive(ally)) {
          taken = true;
          break;
        }
      if (taken) continue;
      best = cost;
      o.retreat = q;
    }
  }
}
