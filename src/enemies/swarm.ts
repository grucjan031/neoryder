import type { GameContext } from '../core/context';
import type { EntityId } from '../core/events';
import type { Vec3 } from '../core/math';
import type { EnemyDefinition } from './enemySchema';
import { clearWorld } from './tactics';
import type {
  Enemy,
  EnemyDependencies,
  EnemySnapshot,
  EnemyState,
} from './types';

interface Group {
  maxAttackers: number;
  members: Set<EntityId>;
  attackers: Set<EntityId>;
}

/**
 * Koordynacja roju (B-Z18): kule jednej grupy atakują naprzemiennie, najwyżej `maxAttackers` naraz.
 * Kula prosi o slot przed zapowiedzią strzału (`begin`) i oddaje go po serii (`end`); zabita albo
 * usunięta kula oddaje slot automatycznie (`forget`). Wrogowie spoza grupy nie są ograniczani.
 */
export class SwarmCoordinator {
  private readonly groups = new Map<EntityId, Group>();
  private readonly groupOf = new Map<EntityId, EntityId>();

  register(group: EntityId, maxAttackers: number): void {
    this.groups.set(group, {
      maxAttackers,
      members: new Set(),
      attackers: new Set(),
    });
  }

  join(group: EntityId, member: EntityId): void {
    const entry = this.groups.get(group);
    if (!entry) return;
    entry.members.add(member);
    this.groupOf.set(member, group);
  }

  /** true, gdy kula może zacząć atak (wolny slot albo już go ma lub nie należy do grupy). */
  begin(member: EntityId): boolean {
    const group = this.groups.get(this.groupOf.get(member) ?? -1);
    if (!group) return true;
    if (group.attackers.has(member)) return true;
    if (group.attackers.size >= group.maxAttackers) return false;
    group.attackers.add(member);
    return true;
  }

  end(member: EntityId): void {
    this.groups.get(this.groupOf.get(member) ?? -1)?.attackers.delete(member);
  }

  forget(member: EntityId): void {
    const id = this.groupOf.get(member);
    if (id === undefined) return;
    const group = this.groups.get(id);
    group?.attackers.delete(member);
    group?.members.delete(member);
    this.groupOf.delete(member);
  }

  attackers(group: EntityId): number {
    return this.groups.get(group)?.attackers.size ?? 0;
  }

  members(group: EntityId): number {
    return this.groups.get(group)?.members.size ?? 0;
  }

  release(group: EntityId): void {
    const entry = this.groups.get(group);
    if (!entry) return;
    for (const member of entry.members) this.groupOf.delete(member);
    this.groups.delete(group);
  }

  clear(): void {
    this.groups.clear();
    this.groupOf.clear();
  }
}

const copy = (s: EnemySnapshot): EnemySnapshot => ({
  ...s,
  position: { ...s.position },
});

/**
 * Gniazdo roju (B-Z18): jeden wpis w puli, w fali i u dyrektora. Po pojawieniu się tworzy `swarm.count`
 * kul (`swarm.memberId`), z których każda jest osobnym wrogiem w symulacji (własne HP, hurtbox, AI).
 * Samo nie ma ciała ani widoku; ginie (`enemy_killed`), gdy padnie ostatnia kula — wtedy liczy się
 * do fali. Kule nie są ścigane po jego śmierci, bo ginie ostatnie.
 */
export class SwarmNest implements Enemy {
  readonly id: number;
  previous: EnemySnapshot;
  current: EnemySnapshot;
  removed = false;
  private readonly members = new Set<EntityId>();
  private readonly off: (() => void)[] = [];
  private finished = false;

  constructor(
    private readonly ctx: Pick<GameContext, 'bus' | 'rng' | 'tuning'>,
    private readonly deps: EnemyDependencies,
    readonly definition: EnemyDefinition,
    position: Vec3,
  ) {
    const cfg = definition.swarm;
    if (!cfg) throw new Error('Gniazdo roju wymaga bloku swarm.');
    this.id = deps.entities.create(definition.kind, 'enemy');
    this.current = {
      position: { ...position },
      yaw: 0,
      speed: 0,
      state: 'idle',
      stateTimeS: 0,
      distance: 0,
    };
    this.previous = copy(this.current);
    deps.swarm?.register(this.id, cfg.maxAttackers);
    const rng = ctx.rng.fork('swarm');
    const start = rng.float(0, Math.PI * 2);
    const count = cfg.countMax ? rng.int(cfg.count, cfg.countMax) : cfg.count;
    for (let i = 0; i < count; i++) {
      const angle = start + (i / count) * Math.PI * 2;
      const at = {
        x: position.x + Math.sin(angle) * cfg.radiusM,
        y: position.y,
        z: position.z + Math.cos(angle) * cfg.radiusM,
      };
      // Kula za ścianą albo w meblu nie mogłaby się wydostać: startuje wtedy ze środka gniazda.
      const lift = ctx.tuning.enemies.flierRoute.hoverM;
      const free = clearWorld(
        deps,
        { ...position, y: position.y + lift },
        { ...at, y: at.y + lift },
      );
      const member = deps.spawnEnemy?.(cfg.memberId, free ? at : position);
      if (!member) continue;
      this.members.add(member.id);
      deps.swarm?.join(this.id, member.id);
    }
    this.off.push(
      ctx.bus.on('enemy_killed', ({ id }) => {
        this.members.delete(id);
        this.deps.swarm?.forget(id);
      }),
    );
  }

  /** Kule żyjące w grupie (testy i debug). */
  get alive(): number {
    return this.members.size;
  }

  step(dt: number): void {
    if (this.removed || !(dt > 0)) return;
    this.previous = copy(this.current);
    const s = this.current;
    s.stateTimeS += dt;
    const neighbors = this.deps.getNeighbors?.() ?? [];
    let n = 0;
    let x = 0;
    let z = 0;
    for (const enemy of neighbors) {
      if (!this.members.has(enemy.id) || enemy.current.state === 'dead')
        continue;
      x += enemy.current.position.x;
      z += enemy.current.position.z;
      n++;
    }
    if (n > 0) {
      s.position.x = x / n;
      s.position.z = z / n;
    }
    if (this.members.size > 0 || this.finished) return;
    this.finished = true;
    const state: EnemyState = 'dead';
    s.state = state;
    this.ctx.bus.emit('enemy_killed', { id: this.id, killer: null, tags: [] });
    this.dispose();
  }

  dispose(): void {
    if (this.removed) return;
    this.removed = true;
    for (const off of this.off.splice(0)) off();
    this.deps.swarm?.release(this.id);
    this.deps.entities.destroy(this.id);
  }
}
