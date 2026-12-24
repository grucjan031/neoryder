import type { EntityId } from '../../core/events';
import { distance } from '../../core/math';
import type { QuantumAlliesPowerDefinition } from './powerSchema';
import type { PushTarget } from './push';
import { SpellPower } from './spellBase';
import { Summon, flat, spotNear } from './summon';

const LAND_GAP_M = 1.1;

/**
 * Kwantowi pomocnicy: impuls w stożku znaczy wrogów, a rezonanci wychodzą ze szczelin i szarżują
 * na znaczonych. Bez znaczonych biorą najbliższych. Nie mają kolizji ani zdrowia.
 */
export class QuantumAlliesPower extends SpellPower<QuantumAlliesPowerDefinition> {
  private readonly crew: Summon[] = [];
  private readonly marked: EntityId[] = [];
  private remainingS = 0;
  private strength = 1;

  get allies(): readonly Summon[] {
    return this.crew;
  }

  override get active(): boolean {
    return this.remainingS > 0;
  }

  protected override canActivate(): boolean {
    if (this.ownerDead || !this.deps.world) return false;
    return this.scan().length > 0 ? true : this.deny('out_of_range');
  }

  private scan(): PushTarget[] {
    const { markRangeM, markConeDeg } = this.def;
    const { origin } = this.deps.aim();
    return this.hostiles()
      .filter((target) => this.inCone(target.position, markRangeM, markConeDeg))
      .sort(
        (a, b) =>
          distance(a.position, origin) - distance(b.position, origin) ||
          a.id - b.id,
      );
  }

  protected override activate(strength = 1): number {
    const world = this.deps.world!;
    const targets = this.scan();
    if (targets.length === 0) return 0;
    this.strength = strength;
    this.marked.length = 0;
    for (const target of targets) {
      this.marked.push(target.id);
      this.emitEffect('mark', target.position);
    }
    const { origin, dir } = this.deps.aim();
    this.emitEffect('pulse', origin, { dir, radiusM: this.def.markRangeM });
    const count = Math.max(1, Math.round(this.def.count * strength));
    const { yaw } = world.body();
    const ahead = yaw + Math.PI;
    this.crew.length = 0;
    this.remainingS = this.def.durationS + this.deps.tuning.powers.summonEnterS;
    for (let i = 0; i < count; i++) {
      // Na przemian z lewej i prawej, coraz szerzej, trochę przed graczem.
      const side = (i % 2 ? 1 : -1) * (0.5 + Math.floor(i / 2) * 0.55);
      const spot = spotNear(
        world,
        this.deps.tuning,
        ahead + side,
        this.deps.tuning.powers.quantumSpreadM + Math.floor(i / 2) * 0.5 + 0.7,
      );
      const ally = new Summon(i, spot, ahead);
      ally.target = this.marked[i % this.marked.length] ?? null;
      // Wychodzą jeden po drugim, a nie wszyscy w tej samej klatce.
      ally.stateS = -i * 0.07;
      this.crew.push(ally);
      this.emitEffect('riftOpen', spot, {
        dir: { x: Math.sin(ahead), y: 0, z: Math.cos(ahead) },
      });
    }
    this.emitActive(this.remainingS);
    this.castFeedback();
    return targets.length;
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    if (this.crew.length === 0) return;
    const targets = this.hostiles();
    if (this.remainingS > 0) {
      this.remainingS = this.ownerDead ? 0 : Math.max(0, this.remainingS - dt);
      if (this.remainingS <= 1e-9) {
        this.remainingS = 0;
        this.emitActive(0);
      }
    }
    const { summonExitS } = this.deps.tuning.powers;
    for (let i = this.crew.length - 1; i >= 0; i--) {
      const ally = this.crew[i]!;
      ally.capture();
      ally.stateS += dt;
      this.stepAlly(ally, targets, dt);
      if (ally.state === 'exit' && ally.stateS >= summonExitS)
        this.crew.splice(i, 1);
    }
  }

  private stepAlly(
    ally: Summon,
    targets: readonly PushTarget[],
    dt: number,
  ): void {
    const world = this.deps.world!;
    const { tuning } = this.deps;
    const t = tuning.powers;
    if (!this.active && ally.state !== 'exit' && ally.state !== 'leap') {
      ally.enter('exit');
      const chest = { ...ally.position, y: ally.position.y + 1 };
      this.emitEffect('riftClose', ally.position);
      if (this.def.finale && !this.ownerDead)
        this.burst(chest, this.def.finale, this.strength);
      return;
    }
    switch (ally.state) {
      case 'enter':
        if (ally.stateS >= t.summonEnterS) ally.enter('run');
        return;
      case 'exit':
        return;
      case 'strike':
        ally.fall(dt, world, tuning);
        if (ally.stateS >= t.quantumStrikeS) ally.enter('recover');
        return;
      case 'recover':
        ally.fall(dt, world, tuning);
        if (ally.stateS >= this.def.recoverS) ally.enter('run');
        return;
      case 'leap': {
        const target = targets.find(({ id }) => id === ally.target);
        if (target) this.aim(ally, target);
        const reach = distance(ally.from, ally.to);
        const k = Math.min(
          1,
          (ally.stateS * this.def.speedMps) / Math.max(0.5, reach),
        );
        ally.moveTo({
          x: ally.from.x + (ally.to.x - ally.from.x) * k,
          y: ally.from.y + (ally.to.y - ally.from.y) * k,
          z: ally.from.z + (ally.to.z - ally.from.z) * k,
        });
        ally.speed = this.def.speedMps;
        if (k < 1) return;
        ally.enter('strike');
        if (!target) return;
        const dealt = this.strike(
          target,
          this.def.damage * this.strength * this.summonShare(target.id),
          ally.from,
          { knockback: this.def.knockback },
        );
        if (dealt > 0) this.emitEffect('hit', target.position);
        return;
      }
      default:
        this.charge(ally, targets, dt);
    }
  }

  private charge(
    ally: Summon,
    targets: readonly PushTarget[],
    dt: number,
  ): void {
    const world = this.deps.world!;
    const { tuning } = this.deps;
    const target = this.choose(ally, targets);
    ally.target = target?.id ?? null;
    if (!target) {
      ally.fall(dt, world, tuning);
      return;
    }
    const chest = { ...ally.position, y: ally.position.y + 1 };
    if (world.clear(chest, target.position)) {
      Object.assign(ally.from, ally.position);
      this.aim(ally, target);
      ally.enter('leap');
      this.emitEffect('leap', chest);
      return;
    }
    if (ally.run(target.position, this.def.speedMps * 0.6, dt, world, tuning))
      return;
    this.emitEffect('riftClose', ally.position);
    ally.warp(spotNear(world, tuning, world.body().yaw + Math.PI, 2));
    ally.enter('enter');
    this.emitEffect('riftOpen', ally.position);
  }

  /** Najpierw znaczeni, którymi nikt się nie zajmuje, potem najbliżsi. */
  private choose(
    ally: Summon,
    targets: readonly PushTarget[],
  ): PushTarget | undefined {
    const body = this.deps.world!.body();
    let best: PushTarget | undefined;
    let bestScore = Infinity;
    for (const target of targets) {
      const marked = this.marked.includes(target.id);
      if (
        !marked &&
        distance(target.position, body.position) > this.def.markRangeM
      )
        continue;
      let taken = 0;
      for (const other of this.crew)
        if (other !== ally && other.target === target.id) taken++;
      const score =
        flat(target.position, ally.position) + taken * 6 + (marked ? 0 : 20);
      if (score < bestScore) {
        best = target;
        bestScore = score;
      }
    }
    return best;
  }

  private aim(ally: Summon, target: PushTarget): void {
    const dx = target.position.x - ally.from.x;
    const dz = target.position.z - ally.from.z;
    const reach = Math.hypot(dx, dz);
    const keep = reach > 1e-3 ? Math.max(0, reach - LAND_GAP_M) / reach : 0;
    Object.assign(ally.to, {
      x: ally.from.x + dx * keep,
      y: Math.max(ally.from.y - 4, target.position.y - 1),
      z: ally.from.z + dz * keep,
    });
    if (reach > 1e-3) ally.yaw = Math.atan2(dx, dz);
  }

  protected override resetEffect(): void {
    if (this.active) this.emitActive(0);
    this.remainingS = 0;
    this.crew.length = 0;
    this.marked.length = 0;
  }
}
