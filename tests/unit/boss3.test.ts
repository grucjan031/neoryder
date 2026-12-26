import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { Boss } from '../../src/enemies/boss';
import type { BossPattern } from '../../src/enemies/enemySchema';
import { enemyDefinitions } from '../../src/enemies/registry';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { mutantPose } from '../../src/render/mutantPose';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});
const cleanup: (() => void)[] = [];
afterEach(() => {
  for (const dispose of cleanup.splice(0)) dispose();
});

const goliat = enemyDefinitions.get('goliat')!;
const patterns = goliat.boss!.phases.flatMap((p) => p.patterns);
const pick = <K extends BossPattern['kind']>(
  kind: K,
  test: (p: Extract<BossPattern, { kind: K }>) => boolean = () => true,
) =>
  patterns.find(
    (p): p is Extract<BossPattern, { kind: K }> =>
      p.kind === kind && test(p as Extract<BossPattern, { kind: K }>),
  )!;

/** GOLIAT na pustej posadzce z jednym wzorcem; gracz w `distance` m na +Z. */
function setup(pattern: BossPattern, distance: number, wallZ?: number) {
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const settings = structuredClone(tuning);
  const world = new rapier.World({ x: 0, y: settings.physics.gravity, z: 0 });
  const solid = (x: number, y: number, z: number, at: [number, number]) =>
    world.createCollider(
      ColliderDesc.cuboid(x, y, z)
        .setTranslation(0, at[0], at[1])
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  solid(60, 0.5, 60, [-0.5, 0]);
  if (wallZ !== undefined) solid(8, 4, 0.5, [4, wallZ]);
  const player = entities.create('player', 'player');
  const health = new Health(() => 1000);
  damage.register(player, health, { stats: new Stats({ maxHealth: 1000 }) });
  const position = { x: 0, y: 1, z: distance };
  const collider = world.createCollider(
    ColliderDesc.capsule(0.5, 0.35)
      .setTranslation(position.x, position.y, position.z)
      .setCollisionGroups(interactionGroups(CollisionGroup.Player, 0xffff)),
  );
  entities.bindCollider(player, collider.handle);
  hurtboxes.add(player, collider);
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    settings,
  );
  const data = structuredClone(goliat);
  delete data.boss!.escort;
  for (const phase of data.boss!.phases) phase.patterns = [pattern];
  const boss = new Boss(
    { bus, rng: new Rng('boss3'), tuning: settings },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      getTarget: () => ({ id: player, position }),
    },
    data,
    { x: 0, y: 0, z: 0 },
  );
  world.step();
  cleanup.push(() => {
    boss.dispose();
    projectiles.dispose();
    world.free();
  });
  const knocked = vi.fn();
  bus.on('player_knocked', knocked);
  const until = (done: () => boolean, maxS = 8) => {
    for (let i = 0; i < maxS / SIM_DT; i++) {
      damage.step(SIM_DT);
      boss.step(SIM_DT);
      projectiles.step(SIM_DT);
      world.step();
      if (done()) return true;
    }
    return false;
  };
  return { bus, boss, damage, health, knocked, until, position, collider };
}

describe('boss3 — Laboratorium projektu GOLIAT', () => {
  it('zbiorniki pod pomostem mają osobne modele i niewidoczne kolizje', () => {
    const room = roomDefinitions.get('boss3')!;
    const tanks = room.decor!.filter(
      (d) => d.model.startsWith('gol_tank_') && d.position.z > 19.5,
    );
    expect(tanks).toHaveLength(3);
    for (const tank of tanks) {
      const { x, z } = tank.position;
      expect(room.blocks).toContainEqual(
        expect.objectContaining({
          position: expect.objectContaining({ x, z }),
          visible: false,
          material: 'glass_clear',
        }),
      );
    }
  });

  it('jest pokojem bossa w obu sektorach, z naukowcami i spawnami w hali', () => {
    const room = roomDefinitions.get('boss3')!;
    expect(room.type).toBe('boss');
    expect(room.bossEnemy).toBe('goliat');
    for (const sector of [kuroganeSector, bulwarSector])
      expect(sector.roomPools?.boss).toContain('boss3');
    expect(room.civilians!.length).toBeGreaterThanOrEqual(6);
    for (const p of [room.playerSpawn, ...room.spawnPoints]) {
      expect(Math.abs(p.x)).toBeLessThan(29);
      expect(Math.abs(p.z)).toBeLessThan(25);
    }
  });

  it('kule ognia wybuchają i podpalają także żołnierzy', () => {
    for (const p of patterns)
      if (p.kind === 'fan') {
        expect(p.friendlyFire).toBe(true);
        expect(p.explode).toBeDefined();
        expect(p.statuses?.some((s) => s.id === 'burning')).toBe(true);
      }
    expect(goliat.boss?.escort?.enemyId).toBe('gunner');
  });

  it('ciężki cios przewraca gracza', () => {
    const t = setup(
      pick('swipe', (p) => p.downS > 0),
      2.6,
    );
    expect(t.until(() => t.knocked.mock.calls.length > 0)).toBe(true);
    expect(t.knocked.mock.calls[0]![0].downS).toBeGreaterThan(0.5);
    expect(t.health.current).toBeLessThan(1000);
  });

  it('zabity w trakcie własnego ciosu (parowanie, odbicie) kończy krok bez ruszania usuniętych brył', () => {
    const t = setup(
      pick('swipe', (p) => p.downS > 0),
      2.6,
    );
    t.bus.on('damage_dealt', ({ target }) => {
      if (target === t.boss.id) return;
      t.damage.deal(t.boss.id, {
        amount: 1e6,
        source: target,
        tags: ['#melee'],
        knockback: 0,
      });
    });
    expect(t.until(() => t.boss.current.state === 'dead')).toBe(true);
    expect(t.until(() => t.boss.removed)).toBe(true);
  });

  it('fala Rezonansu przewraca na ziemi, a skok ją omija', () => {
    const low = setup(pick('wave'), 7);
    expect(low.until(() => low.knocked.mock.calls.length > 0)).toBe(true);
    const high = setup(pick('wave'), 7);
    high.position.y = 3.4;
    high.collider.setTranslation(high.position);
    expect(high.until(() => high.knocked.mock.calls.length > 0, 4)).toBe(false);
  });

  it('szarża w ścianę ogłusza GOLIATA', () => {
    const t = setup(pick('charge'), 14, 9);
    const impact = vi.fn();
    t.bus.on('boss_wall_impact', impact);
    expect(t.until(() => t.boss.current.state === 'stunned')).toBe(true);
    expect(impact).toHaveBeenCalled();
    expect(t.knocked).not.toHaveBeenCalled();
  });

  it('skok ląduje przy graczu i wraca na podłogę', () => {
    // Najpierw rozbieg do gracza, więc start daleko poza minimalnym zasięgiem skoku.
    const t = setup(pick('leap'), 22);
    const landed = vi.fn();
    t.bus.on('boss_landed', landed);
    let top = 0;
    expect(
      t.until(() => {
        top = Math.max(top, t.boss.current.airM ?? 0);
        return landed.mock.calls.length > 0;
      }),
    ).toBe(true);
    expect(top).toBeGreaterThan(2);
    expect(t.boss.current.airM ?? 0).toBeLessThan(0.05);
    expect(t.boss.current.position.z).toBeGreaterThan(5);
  });

  it('każdy atak ma własną pozę, a trup leży', () => {
    const t = setup(pick('charge'), 14);
    const base = t.boss.current;
    const pose = (kind: string, heavy = false) =>
      JSON.stringify(
        mutantPose(
          {
            ...base,
            state: 'telegraph',
            stateTimeS: 1,
            speed: 0,
            attack: { kind, telegraphS: 1, recoveryS: 1, heavy },
          },
          1,
          0,
        ),
      );
    const all = [
      pose('swipe'),
      pose('swipe', true),
      ...['charge', 'leap', 'wave', 'fan', 'summon'].map((k) => pose(k)),
    ];
    expect(new Set(all).size).toBe(all.length);
    const dead = mutantPose({ ...base, state: 'dead', stateTimeS: 9 }, 1, 0);
    expect(dead.pitch).toBeGreaterThan(1.4);
  });
});
