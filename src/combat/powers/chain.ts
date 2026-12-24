import type { EntityId } from '../../core/events';
import { ImplantSystem } from '../../progression/implants';
import type { Vec3 } from '../../core/math';
import { dot, normalize, scale, sub } from '../../core/math';
import { SpellPower } from './spellBase';
import type { ChainPowerDefinition } from './powerSchema';
import type { PushTarget } from './push';

export interface ChainArc {
  readonly points: readonly Vec3[];
  ageS: number;
  /** Gałąź z pierwszego celu: nie zaczyna się w dłoni. */
  readonly fork?: boolean;
}

const epsilon = 1e-6;

/** Błyskawica Rezonansu (F2-07): pierwszy cel w stożku celowania, przeskoki po najbliższych w jumpRangeM. */
export class ChainPower extends SpellPower<ChainPowerDefinition> {
  private readonly activeArcs: ChainArc[] = [];

  get arcs(): readonly ChainArc[] {
    return this.activeArcs;
  }

  protected override canActivate(): boolean {
    return this.findFirstTarget() !== null;
  }

  protected override stepEffect(dt: number): void {
    for (let i = this.activeArcs.length - 1; i >= 0; i--) {
      const arc = this.activeArcs[i]!;
      arc.ageS += dt;
      if (arc.ageS + epsilon >= this.def.vfx.arcLifeS) {
        this.activeArcs.splice(i, 1);
      }
    }
  }

  protected override resetEffect(): void {
    this.activeArcs.length = 0;
  }

  protected override activate(strength = 1): number {
    const first = this.findFirstTarget();
    if (!first) return 0;

    const { origin, dir } = this.deps.aim();
    const forward = normalize(dir);
    const visited = new Set<EntityId>([first.id]);
    const points: Vec3[] = [{ ...origin }, { ...first.position }];

    this.dealHit(origin, first, 0, forward, strength);

    const chain = ImplantSystem.chainStats(
      this.deps.damage.stats?.(this.deps.owner),
    );
    const jumps = this.def.jumps + (chain?.get('extraJumps') ?? 0);
    let last = first;
    // Gałąź 0 to główny łańcuch; kolejne (poziomy 2 i 3) wychodzą z pierwszego celu.
    for (let fork = 0; fork <= (this.def.forks ?? 0); fork++) {
      const branch = fork === 0 ? points : [{ ...first.position }];
      let current = first;
      for (let jump = 1; jump <= jumps; jump++) {
        const next = this.findNextTarget(current.position, visited);
        if (!next) break;
        visited.add(next.id);
        branch.push({ ...next.position });
        this.dealHit(
          current.position,
          next,
          jump,
          forward,
          strength,
          chain?.get('damage') ?? 1,
        );
        current = next;
      }
      if (fork === 0) last = current;
      if (branch.length > 1)
        this.activeArcs.push({
          points: branch,
          ageS: 0,
          ...(fork > 0 ? { fork: true } : {}),
        });
    }
    if (this.def.finale) this.burst(last.position, this.def.finale, strength);
    return visited.size;
  }

  private dealHit(
    from: Vec3,
    target: PushTarget,
    chainIndex: number,
    fallbackDir: Vec3,
    strength: number,
    multiplier = 1,
  ): void {
    const to = sub(target.position, from);
    const dist = Math.hypot(to.x, to.y, to.z);
    const dir = dist > epsilon ? scale(to, 1 / dist) : fallbackDir;
    const amount =
      this.def.damage * Math.pow(1 - this.def.falloff, chainIndex) * multiplier;
    this.deps.damage.deal(target.id, {
      amount: amount * strength,
      powerId: this.def.id,
      source: this.deps.owner,
      tags: this.def.tags,
      point: { ...target.position },
      dir,
      ...(this.def.statuses ? { statuses: this.def.statuses } : {}),
    });
  }

  private findFirstTarget(): PushTarget | null {
    const { origin, dir } = this.deps.aim();
    const forward = normalize(dir);
    const cosHalf = Math.cos(((this.def.coneDeg / 2) * Math.PI) / 180);
    let best: PushTarget | null = null;
    let bestAngle = Number.POSITIVE_INFINITY;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const target of this.deps.targets()) {
      if (!this.canTarget(target.id)) continue;
      const to = sub(target.position, origin);
      const dist = Math.hypot(to.x, to.y, to.z);
      if (dist > this.def.rangeM || dist < epsilon) continue;
      const toDir = scale(to, 1 / dist);
      const cos = dot(toDir, forward);
      if (this.def.coneDeg < 360 && cos < cosHalf - epsilon) continue;
      if (this.hasWallBetween(origin, toDir, dist)) continue;
      const angle = Math.acos(Math.min(1, Math.max(-1, cos)));
      if (
        angle < bestAngle - epsilon ||
        (Math.abs(angle - bestAngle) <= epsilon && dist < bestDist)
      ) {
        best = target;
        bestAngle = angle;
        bestDist = dist;
      }
    }
    return best;
  }

  private findNextTarget(
    from: Vec3,
    visited: ReadonlySet<EntityId>,
  ): PushTarget | null {
    let best: PushTarget | null = null;
    let bestDist = Number.POSITIVE_INFINITY;

    for (const target of this.deps.targets()) {
      if (visited.has(target.id) || !this.canTarget(target.id)) continue;
      const to = sub(target.position, from);
      const dist = Math.hypot(to.x, to.y, to.z);
      if (dist > this.def.jumpRangeM) continue;
      if (dist > epsilon) {
        const toDir = scale(to, 1 / dist);
        if (this.hasWallBetween(from, toDir, dist)) continue;
      }
      if (dist < bestDist) {
        best = target;
        bestDist = dist;
      }
    }
    return best;
  }

  private hasWallBetween(from: Vec3, dir: Vec3, dist: number): boolean {
    const wall = this.deps.castWall(from, dir, dist);
    return wall !== null && wall < dist;
  }

  private canTarget(id: EntityId): boolean {
    const health = this.deps.damage.health?.(id);
    if (health?.dead) return false;
    return this.deps.damage.canDamage
      ? this.deps.damage.canDamage(this.deps.owner, id, this.def.tags)
      : true;
  }
}
