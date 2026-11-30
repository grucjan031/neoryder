import { ColliderDesc } from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  Group,
  InstancedMesh,
  PointLight,
  type Mesh,
  type TorusGeometry,
  type MeshStandardMaterial,
} from 'three';
import { DamageSystem, Health, Hurtboxes } from '../../src/combat/damage';
import { ProjectileSystem } from '../../src/combat/weapons/projectiles';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createEnemy } from '../../src/enemies/registry';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { Chorus } from '../../src/world/chorus';
import { ChorusView } from '../../src/render/chorusView';
import { levelSchema } from '../../src/world/levelSchema';
import market from '../../src/data/levels/m18-strojenie.json';

it('tłum współdzieli geometrię, reaguje na zapowiedź i gaśnie wraz z masztem', () => {
  const level = levelSchema.parse(market);
  const root = new Group();
  const view = new ChorusView(level, root);
  const crowd = root.getObjectByName('chorus-crowd');
  const implants = root.getObjectByName('chorus-implants');
  const soldiers = root.getObjectByName('chorus-soldiers');
  const light = root.getObjectByName('chorus-emitter-light');
  if (!(
    crowd instanceof InstancedMesh &&
    implants instanceof InstancedMesh &&
    soldiers instanceof InstancedMesh &&
    light instanceof PointLight
  ))
    throw Error('Brak instancji Chóru na targu.');
  expect(crowd.count).toBe(level.civilians!.length);
  expect(implants.count).toBe(crowd.count);
  const standing = crowd.geometry;
  const update = (phase: number) =>
    view.update(
      phase,
      true,
      [level.playerSpawn],
      true,
      [false, true, false],
      false,
    );
  update(0.3);
  const between = light.intensity;
  update(0.5);
  expect(light.intensity).toBeGreaterThan(between);
  const warning = light.intensity;
  update(0);
  expect(light.intensity).toBeGreaterThan(warning);
  expect(soldiers.count).toBe(1);
  const shield = root.getObjectByName('chorus-shield')!;
  const rings = [0, 1, 2].map(
    (i) =>
      root.getObjectByName('chorus-ring-' + i) as Mesh<
        TorusGeometry,
        MeshStandardMaterial
      >,
  );
  expect(
    rings.map(
      (r) => 2 * (r.geometry.parameters.radius + r.geometry.parameters.tube),
    ),
  ).toEqual([1.6, 1.2, 0.9]);
  for (let i = 0; i < rings.length; i++) {
    update(0.5 + i / 6);
    expect(rings[i]!.material.emissiveIntensity).toBe(4);
    expect(
      rings
        .filter((_, j) => j !== i)
        .every((r) => r.material.emissiveIntensity === 1),
    ).toBe(true);
  }
  expect(shield.visible).toBe(true);
  view.update(0.7, true, [], true, [], true);
  expect(shield.visible).toBe(false);
  view.update(0.8, true, [], true, [], false);
  expect(shield.visible).toBe(true);
  const ids = level.chorusRelay!.amplifiers;
  update(0);
  expect(root.getObjectByName(ids[0]!)!.visible).toBe(true);
  expect(root.getObjectByName(ids[1]!)!.visible).toBe(false);
  view.update(0, false, [], true, [], false);
  expect(implants.visible).toBe(false);
  expect(soldiers.count).toBe(0);
  expect(crowd.geometry).not.toBe(standing);
  expect(light.intensity).toBe(0);
  expect(rings.every((r) => r.material.emissiveIntensity === 0)).toBe(true);
  expect(shield.visible).toBe(false);
  view.dispose();
  expect(root.children).toHaveLength(0);
});

describe('Zegar Chóru', () => {
  it('zapowiada każdy puls pół okresu wcześniej i zamyka okno po 0,35 s', () => {
    const clock = new Chorus();
    const pulses: number[] = [];
    const warnings: number[] = [];
    for (let frame = 1; frame <= 432; frame++) {
      const { pulse, warning } = clock.step(SIM_DT);
      if (pulse) pulses.push(frame);
      if (warning) warnings.push(frame);
      expect(clock.inWindow()).toBe(frame % 144 < 21);
    }
    expect(warnings).toEqual([72, 216, 360]);
    expect(pulses).toEqual([144, 288, 432]);
  });

  it('zachowuje fazę po wydłużeniu okresu i odtwarza przebieg z checkpointu', () => {
    const clock = new Chorus();
    clock.step(0.6);
    clock.setPeriod(3);
    expect(clock.phase).toBeCloseTo(0.25);
    expect(clock.step(0.75)).toEqual({ pulse: false, warning: true });
    const saved = clock.snapshot();
    const restored = new Chorus({}, saved);
    for (let frame = 1; frame <= 360; frame++) {
      const next = clock.step(SIM_DT);
      expect(restored.step(SIM_DT)).toEqual(next);
      expect(restored.snapshot()).toEqual(clock.snapshot());
      expect(next.pulse).toBe(frame === 90 || frame === 270);
    }
    clock.off();
    const stopped = new Chorus({}, clock.snapshot());
    expect(stopped.active).toBe(false);
    expect(stopped.inWindow()).toBe(false);
    expect(stopped.step(3)).toEqual({ pulse: false, warning: false });
    expect(stopped.snapshot()).toEqual(clock.snapshot());
  });
});

let rapier: Awaited<ReturnType<typeof initPhysics>>;
beforeAll(async () => {
  rapier = await initPhysics();
});

/** Numery kroków, w których powstaje hitbox ciosu albo rozpoczyna się salwa. */
function attackFrames(kind: string, gate: 'none' | 'open' | 'chorus') {
  const clock = new Chorus();
  const bus = new EventBus();
  const entities = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, entities);
  const hurtboxes = new Hurtboxes();
  const world = new rapier.World({ x: 0, y: tuning.physics.gravity, z: 0 });
  const floor = ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0);
  world.createCollider(
    floor.setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const projectiles = new ProjectileSystem(
    world,
    entities,
    hurtboxes,
    damage,
    bus,
    tuning,
  );
  const player = entities.create('kurier', 'player');
  const position = { x: 0, y: 0.9, z: kind === 'gunner' ? 9 : 1.5 };
  damage.register(player, new Health(() => 10000));
  const target = world.createCollider(
    ColliderDesc.capsule(0.5, 0.35)
      .setTranslation(position.x, position.y, position.z)
      .setSensor(true)
      .setCollisionGroups(interactionGroups(CollisionGroup.Player, 0xffff)),
  );
  hurtboxes.add(player, target);
  entities.bindCollider(player, target.handle);
  const enemy = createEnemy(
    { bus, rng: new Rng('strojenie'), tuning },
    {
      world,
      entities,
      damage,
      hurtboxes,
      projectiles,
      getTarget: () => ({ id: player, position }),
      ...(gate !== 'none' && {
        attackGate: (_id: number, leadS: number) =>
          gate === 'open' || clock.inWindow(leadS),
      }),
    },
    kind,
    { x: 0, y: 0, z: 0 },
  );
  const starts: number[] = [];
  let now = 0;
  let impact = -1;
  bus.on('damage_dealt', (e) => {
    if (e.target === player && e.source === enemy.id && kind !== 'gunner')
      impact = now;
  });
  bus.on('projectile_spawned', (e) => {
    if (e.owner === enemy.id) impact = now;
  });
  let telegraph = 0;
  let duration = 0;
  bus.on('enemy_telegraph', ({ durationS }) => {
    telegraph = now;
    duration = durationS;
  });
  try {
    world.step();
    for (let frame = 1; frame <= 432; frame++) {
      clock.step(SIM_DT);
      now = frame;
      const before = enemy.current.state;
      enemy.step(SIM_DT);
      if (
        enemy.current.state !== before &&
        ['swing', 'burst'].includes(enemy.current.state)
      ) {
        expect(
          Math.abs((frame - telegraph) * SIM_DT - duration),
        ).toBeLessThanOrEqual(SIM_DT);
        expect(impact).toBe(frame);
        starts.push(impact);
      }
      world.step();
      projectiles.step(SIM_DT);
    }
  } finally {
    enemy.dispose();
    projectiles.dispose();
    world.free();
  }
  return starts;
}

it.each([
  ['assaulter', [25, 111, 197, 283, 369]],
  ['gunner', [31, 185, 339]],
  ['shielder', [25, 111, 197, 283, 369]],
  ['executor', [43, 147, 251, 355]],
] as const)(
  '%s zachowuje swobodny przebieg i rozpoczyna atak na pulsie po włączeniu bramki',
  (kind, baseline) => {
    const original = attackFrames(kind, 'none');
    expect(attackFrames(kind, 'open')).toEqual(original);
    expect(original).toEqual(baseline);
    const gated = attackFrames(kind, 'chorus');
    expect(gated[0]).toBe(144);
    expect(gated.length).toBeGreaterThan(1);
    expect(gated.every((frame) => frame % 144 < 21)).toBe(true);
  },
);
