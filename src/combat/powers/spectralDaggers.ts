import type { EntityId } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { add, distance, normalize, scale, sub } from '../../core/math';
import type { PowerDeps } from './power';
import type { SpectralDaggersPowerDefinition } from './powerSchema';
import { SpellPower } from './spellBase';

/** Znacznik wyglądu: `SpellFx` rysuje te pociski jako sztylety. */
export const DAGGER_TAG = '#dagger';
const MUZZLE_M = 0.45;
/** Rozstaw sztyletów w dłoni (m). */
const SPREAD_M = 0.09;
const RETURN_PIERCE = 6;

interface Dagger {
  id: EntityId;
  position: Vec3;
}

/** Wachlarz sztyletów: zwykłe pociski gracza; na poziomie 3 wracają z miejsca, w którym utkwiły. */
export class SpectralDaggersPower extends SpellPower<SpectralDaggersPowerDefinition> {
  private readonly volleys: {
    returnS: number;
    strength: number;
    daggers: Dagger[];
  }[] = [];

  constructor(def: SpectralDaggersPowerDefinition, deps: PowerDeps) {
    super(def, deps);
    if (!deps.projectiles)
      throw new Error('Widmowe sztylety wymagają ProjectileSystem.');
  }

  /** Sztylety czekające na powrót: gdzie utkwiły (obraz). */
  get stuck(): readonly Vec3[] {
    return this.volleys.flatMap(({ daggers }) =>
      daggers
        .filter(({ id }) => !this.deps.projectiles!.inspect(id))
        .map(({ position }) => position),
    );
  }

  protected override activate(strength = 1): number {
    const { def } = this;
    const { origin, dir } = this.deps.aim();
    const forward = normalize(dir);
    // Wachlarz leży w płaszczyźnie „w bok” od wzroku, także przy celowaniu w górę lub w dół.
    const flat = Math.hypot(forward.x, forward.z);
    const right =
      flat > 1e-4
        ? { x: -forward.z / flat, y: 0, z: forward.x / flat }
        : { x: 1, y: 0, z: 0 };
    const wall = this.deps.castWall(origin, forward, MUZZLE_M);
    const reach = wall === null ? MUZZLE_M : Math.max(0, wall - 0.05);
    const daggers: Dagger[] = [];
    const fan = (def.fanDeg * Math.PI) / 180;
    for (let i = 0; i < def.count; i++) {
      const k = def.count > 1 ? i / (def.count - 1) - 0.5 : 0;
      const angle = k * fan;
      const heading = normalize(
        add(scale(forward, Math.cos(angle)), scale(right, Math.sin(angle))),
      );
      const position = add(
        add(origin, scale(forward, reach)),
        scale(right, wall === null ? k * SPREAD_M * def.count : 0),
      );
      daggers.push({
        id: this.throwDagger(position, heading, def.pierce, strength),
        position,
      });
    }
    if (def.returnAfterS)
      this.volleys.push({ returnS: def.returnAfterS, strength, daggers });
    this.castFeedback();
    return def.count;
  }

  private throwDagger(
    origin: Vec3,
    dir: Vec3,
    pierce: number,
    strength: number,
    rangeM = this.def.rangeM,
  ): EntityId {
    const { def } = this;
    return this.deps.projectiles!.spawn({
      owner: this.deps.owner,
      team: 'player',
      origin,
      dir,
      speed: def.speed,
      lifetimeS: rangeM / def.speed,
      damage: def.damage * strength,
      powerId: def.id,
      tags: def.tags,
      pierce: { count: pierce, falloff: 0 },
      statuses: [
        {
          id: 'bleeding',
          durationS: def.bleed.durationS,
          stacks: def.bleed.stacks,
        },
      ],
    });
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    for (let i = this.volleys.length - 1; i >= 0; i--) {
      const volley = this.volleys[i]!;
      for (const dagger of volley.daggers) {
        const flying = this.deps.projectiles!.inspect(dagger.id);
        if (flying) dagger.position = flying.pos;
      }
      volley.returnS -= dt;
      if (volley.returnS > 0) continue;
      this.volleys.splice(i, 1);
      if (this.ownerDead) continue;
      const { origin } = this.deps.aim();
      const hand = { ...origin, y: origin.y - 0.25 };
      this.emitEffect('return', hand);
      for (const dagger of volley.daggers) {
        // Lecący sztylet zawraca w locie, wbity wyrywa się ze ściany.
        if (this.deps.projectiles!.inspect(dagger.id))
          this.deps.projectiles!.dissolve(dagger.id);
        const back = sub(hand, dagger.position);
        const reach = distance(hand, dagger.position);
        if (reach < 1) continue;
        const dir = scale(back, 1 / reach);
        this.throwDagger(
          add(dagger.position, scale(dir, 0.12)),
          dir,
          RETURN_PIERCE,
          volley.strength,
          reach,
        );
      }
    }
  }

  protected override resetEffect(): void {
    this.volleys.length = 0;
  }
}
