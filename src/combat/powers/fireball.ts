import type { EntityId, GameEvents } from '../../core/events';
import type { Vec3 } from '../../core/math';
import { add, distance, normalize, scale } from '../../core/math';
import type { FireballPowerDefinition } from './powerSchema';
import type { PowerDeps } from './power';
import { SpellPower } from './spellBase';

export const FIREBALL_TAG = '#fireball';
export const EMBER_TAG = '#ember';
const MUZZLE_M = 0.7;
const PATCH_TICK_S = 0.5;
/** Płonąca plama rani na wysokości nóg i tułowia (m od podłogi). */
const PATCH_HEIGHT_M = 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export interface FirePatch {
  point: Vec3;
  radiusM: number;
  remainingS: number;
  durationS: number;
}

interface LivePatch extends FirePatch {
  tickS: number;
}

/** Kula ognia: pocisk drużyny gracza, wybuch liczy `ProjectileSystem`, resztę ten moduł. */
export class FireballPower extends SpellPower<FireballPowerDefinition> {
  private readonly flying = new Map<EntityId, number>();
  private readonly live: LivePatch[] = [];
  private off: (() => void) | null = null;

  constructor(def: FireballPowerDefinition, deps: PowerDeps) {
    super(def, deps);
    if (!deps.projectiles)
      throw new Error('Kula ognia wymaga ProjectileSystem.');
  }

  get patches(): readonly FirePatch[] {
    return this.live;
  }

  get inFlight(): number {
    return this.flying.size;
  }

  protected override activate(strength = 1): number {
    const { def } = this;
    const { origin, dir } = this.deps.aim();
    const forward = normalize(dir);
    const wall = this.deps.castWall(origin, forward, MUZZLE_M);
    const muzzle = add(
      origin,
      scale(forward, wall === null ? MUZZLE_M : Math.max(0, wall - 0.1)),
    );
    const id = this.deps.projectiles!.spawn({
      owner: this.deps.owner,
      team: 'player',
      origin: muzzle,
      dir: forward,
      speed: def.speed,
      gravity: def.gravity,
      lifetimeS: def.lifetimeS,
      damage: def.directDamage * strength,
      powerId: def.id,
      tags: [...def.tags, FIREBALL_TAG],
      explode: {
        enemiesOnly: true,
        wallsShield: true,
        radiusM: def.radiusM,
        damage: def.damage * strength,
        tags: [...def.tags, FIREBALL_TAG],
        statuses: [{ id: 'burning', durationS: def.burnS }],
      },
    });
    this.flying.set(id, strength);
    this.off ??= this.deps.bus.on('explosion', (event) => this.exploded(event));
    this.castFeedback();
    return 1;
  }

  private exploded({ owner, tags, point, radiusM }: GameEvents['explosion']) {
    if (owner !== this.deps.owner) return;
    if (tags.includes(EMBER_TAG)) {
      this.emitEffect('pulse', point, { radiusM });
      return;
    }
    if (!tags.includes(FIREBALL_TAG)) return;
    const { patch, embers } = this.def;
    this.emitEffect('burst', point, { radiusM });
    const { origin } = this.deps.aim();
    const near = 1 - distance(origin, point) / (radiusM * 5);
    const t = this.deps.tuning.powers;
    if (near > 0) this.shake(t.burstShake * near, t.burstShakeS);
    if (patch) {
      const floor = this.deps.castWall(
        { ...point, y: point.y + 0.2 },
        { x: 0, y: -1, z: 0 },
        PATCH_HEIGHT_M + 0.2,
      );
      // Wybuch wysoko w powietrzu nie ma czego podpalić.
      if (floor !== null)
        this.live.push({
          point: { ...point, y: point.y + 0.2 - floor },
          radiusM: patch.radiusM,
          remainingS: patch.durationS,
          durationS: patch.durationS,
          tickS: 0,
        });
    }
    if (embers)
      for (let i = 0; i < embers.count; i++) {
        const angle = i * GOLDEN_ANGLE;
        this.deps.projectiles!.spawn({
          owner: this.deps.owner,
          team: 'player',
          origin: { ...point, y: point.y + 0.25 },
          dir: { x: Math.cos(angle), y: 1.25, z: Math.sin(angle) },
          speed: embers.speed,
          gravity: 14,
          lifetimeS: 1.4,
          damage: 0,
          visualScale: 0.45,
          powerId: this.def.id,
          tags: [...this.def.tags, EMBER_TAG],
          explode: {
            enemiesOnly: true,
            wallsShield: true,
            radiusM: embers.radiusM,
            damage: embers.damage,
            tags: [...this.def.tags, EMBER_TAG],
            statuses: [{ id: 'burning', durationS: this.def.burnS / 2 }],
          },
        });
      }
  }

  protected override stepEffect(): void {}

  protected override stepWorld(dt: number): void {
    for (const id of this.flying.keys())
      if (!this.deps.projectiles!.inspect(id)) this.flying.delete(id);
    const dps = this.def.patch?.dps ?? 0;
    for (let i = this.live.length - 1; i >= 0; i--) {
      const patch = this.live[i]!;
      patch.remainingS -= dt;
      patch.tickS += dt;
      while (patch.tickS + 1e-9 >= PATCH_TICK_S) {
        patch.tickS -= PATCH_TICK_S;
        for (const target of this.hostiles()) {
          const height = target.position.y - patch.point.y;
          if (
            height < -0.5 ||
            height > PATCH_HEIGHT_M ||
            Math.hypot(
              target.position.x - patch.point.x,
              target.position.z - patch.point.z,
            ) > patch.radiusM
          )
            continue;
          this.strike(target, dps * PATCH_TICK_S, patch.point, {
            statuses: [{ id: 'burning', durationS: 1 }],
          });
        }
      }
      if (patch.remainingS <= 1e-9) this.live.splice(i, 1);
    }
  }

  protected override resetEffect(): void {
    this.flying.clear();
    this.live.length = 0;
    this.off?.();
    this.off = null;
  }
}
