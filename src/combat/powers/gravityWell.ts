import type { Vec3 } from '../../core/math';
import { add, distance, normalize, scale, sub } from '../../core/math';
import type { GravityWellPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

/** Środek studni nad podłogą (m): wrogowie unoszą się, zamiast ryć w ziemi. */
const LIFT_M = 1.1;
const STANDOFF_M = 0.8;

interface Well {
  position: Vec3;
  radiusM: number;
  remainingS: number;
  durationS: number;
  tickS: number;
  swallowed: number;
  strength: number;
}

/** Studnia: ciągnie impulsem odrzutu ku środkowi, więc ruch wrogów zostaje po ich stronie. */
export class GravityWellPower extends SpellPower<GravityWellPowerDefinition> {
  private readonly open: Well[] = [];

  get wells(): readonly Readonly<Well>[] {
    return this.open;
  }

  override get active(): boolean {
    return this.open.length > 0;
  }

  protected override activate(strength = 1): number {
    const { def } = this;
    const { origin, dir } = this.deps.aim();
    const forward = normalize(dir);
    const wall = this.deps.castWall(origin, forward, def.rangeM);
    let reach = wall === null ? def.rangeM : Math.max(0, wall - STANDOFF_M);
    // Wróg na linii wzroku zatrzymuje studnię przy sobie.
    for (const target of this.hostiles()) {
      const to = sub(target.position, origin);
      const along = to.x * forward.x + to.y * forward.y + to.z * forward.z;
      if (along <= 0 || along >= reach) continue;
      const side = distance(
        target.position,
        add(origin, scale(forward, along)),
      );
      if (side < 0.9) reach = along;
    }
    const position = add(origin, scale(forward, reach));
    const floor = this.deps.castWall(position, { x: 0, y: -1, z: 0 }, 12);
    if (floor !== null) position.y += LIFT_M - Math.min(floor, 12);
    // Niski strop: środek zostaje pod sufitem.
    const ceiling = this.deps.castWall(position, { x: 0, y: 1, z: 0 }, 0.5);
    if (ceiling !== null) position.y -= 0.5 - ceiling;
    this.open.push({
      position,
      radiusM: def.radiusM,
      remainingS: def.durationS * strength,
      durationS: def.durationS * strength,
      tickS: 0,
      swallowed: 0,
      strength,
    });
    this.emitEffect('open', position, { radiusM: def.radiusM });
    this.emitActive(def.durationS * strength);
    this.castFeedback();
    return 1;
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    const { def } = this;
    for (let i = this.open.length - 1; i >= 0; i--) {
      const well = this.open[i]!;
      if (def.swallowDamage) this.swallow(well);
      well.remainingS -= dt;
      well.tickS += dt;
      const interval = 1 / def.tickHz;
      while (well.tickS + 1e-9 >= interval) {
        well.tickS -= interval;
        this.pull(well, interval);
      }
      if (well.remainingS > 1e-9) continue;
      this.open.splice(i, 1);
      this.emitEffect('collapse', well.position, { radiusM: well.radiusM });
      if (def.collapse)
        this.burst(
          well.position,
          {
            ...def.collapse,
            damage:
              def.collapse.damage + well.swallowed * (def.swallowDamage ?? 0),
          },
          well.strength,
        );
      if (this.open.length === 0) this.emitActive(0);
    }
  }

  private pull(well: Well, intervalS: number): void {
    const { def } = this;
    const { bossShareScale } = this.deps.tuning.powers;
    for (const target of this.hostiles()) {
      const to = sub(well.position, target.position);
      const reach = Math.hypot(to.x, to.y, to.z);
      if (reach > well.radiusM || this.blocked(well.position, target.position))
        continue;
      // Blisko środka ciągnie słabiej, żeby wrogowie nie przelatywali na drugą stronę.
      const grip = Math.min(1, reach / 1.5);
      const share = this.isBoss(target.id) ? bossShareScale : 1;
      this.deps.damage.deal(target.id, {
        amount: def.crushDps * intervalS * well.strength * share,
        source: this.deps.owner,
        powerId: def.id,
        tags: def.tags,
        point: { ...target.position },
        dir: reach > 1e-6 ? scale(to, 1 / reach) : { x: 0, y: 1, z: 0 },
        knockback: def.pull * grip * share,
      });
    }
  }

  private swallow(well: Well): void {
    const { projectiles } = this.deps;
    projectiles?.forEachActive((id, position, _dir, team) => {
      if (team !== 'enemy' || distance(position, well.position) > well.radiusM)
        return;
      const point = { ...position };
      if (!projectiles.dissolve(id)) return;
      well.swallowed++;
      this.emitEffect('swallow', point, {
        dir: sub(well.position, point),
      });
    });
  }

  protected override resetEffect(): void {
    if (this.open.length === 0) return;
    this.open.length = 0;
    this.emitActive(0);
  }
}
