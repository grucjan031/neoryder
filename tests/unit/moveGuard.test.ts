import { afterEach, describe, expect, it } from 'vitest';
import type { World } from '@dimforge/rapier3d-compat';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import {
  CollisionGroup,
  initPhysics,
  interactionGroups,
} from '../../src/physics';
import { guardCapsuleMove, guardFloor } from '../../src/physics/moveGuard';
import { PlayerController } from '../../src/player/playerController';

const t = tuning.player;
const reach = t.capsuleHeight / 2;
const capsule = {
  halfSegment: reach - t.capsuleRadius,
  radius: t.capsuleRadius,
  offset: t.controllerOffset,
  member: CollisionGroup.Player,
};
const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const worlds: World[] = [];
afterEach(() => worlds.splice(0).forEach((w) => w.free()));

type Box = { size: [number, number, number]; at: [number, number, number] };
async function setup(boxes: Box[]) {
  const rapier = await initPhysics();
  const world = new rapier.World({ x: 0, y: tuning.physics.gravity, z: 0 });
  worlds.push(world);
  for (const { size, at } of boxes)
    world.createCollider(
      rapier.ColliderDesc.cuboid(size[0] / 2, size[1] / 2, size[2] / 2)
        .setTranslation(...at)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
  world.step();
  return { rapier, world };
}
const slab = (side: number, depth: number): Box => ({
  size: [side, depth, side],
  at: [0, -depth / 2, 0],
});

describe('Straż ruchu kapsuły', () => {
  it.each([
    [12, 1],
    [16, 0.2],
    [24, 0.5],
    [40, 1],
  ])(
    'gracz stojący na przekątnej płyty %d m nie wypada z mapy',
    async (side, depth) => {
      const { world } = await setup([slab(side, depth)]);
      const player = new PlayerController(
        1,
        world,
        { bus: new EventBus(), tuning: structuredClone(tuning) },
        { x: 0, y: reach + t.controllerOffset, z: 0 },
      );
      const lost: number[] = [];
      for (let p = 0; p < side / 2 - 0.5; p += 0.25)
        for (const [shift, sign] of [
          [0, 1],
          [1e-5, -1],
          [1e-3, 1],
        ] as const) {
          player.teleport({
            x: p + shift,
            y: reach + t.controllerOffset,
            z: sign * p,
          });
          for (let i = 0; i < 90; i++) {
            player.step(SIM_DT, idle);
            world.step();
          }
          const { position, grounded } = player.getState();
          if (position.y < reach - 0.001 || !grounded) lost.push(p);
        }
      player.dispose();
      expect(lost).toEqual([]);
    },
  );

  it('ląduje z dużą prędkością na przekątnej płyty', async () => {
    const { world } = await setup([slab(24, 0.5)]);
    const player = new PlayerController(
      1,
      world,
      { bus: new EventBus(), tuning: structuredClone(tuning) },
      { x: 0, y: 5, z: 0 },
    );
    for (let p = 0; p < 11; p += 0.25) {
      player.teleport({ x: p, y: 9, z: p });
      for (let i = 0; i < 120; i++) {
        player.step(SIM_DT, idle);
        world.step();
      }
      expect(player.getState().position.y).toBeCloseTo(
        reach + t.controllerOffset,
        1,
      );
    }
    player.dispose();
  });

  it('cofa wejście w podłogę i ścianę, a poprawnego ruchu nie rusza', async () => {
    const { world } = await setup([
      slab(24, 0.5),
      { size: [24, 4, 0.1], at: [0, 2, -5] },
    ]);
    const stand = { x: 3, y: reach + t.controllerOffset, z: 3 };
    const sunk = { x: 0, y: -0.05, z: 0 };
    expect(guardCapsuleMove(world, capsule, stand, sunk)).toEqual({
      corrected: true,
      floor: true,
    });
    expect(stand.y + sunk.y).toBeCloseTo(reach + t.controllerOffset, 4);

    const step = { x: 0.1, y: 0, z: 0.1 };
    expect(guardCapsuleMove(world, capsule, stand, step).corrected).toBe(false);
    expect(step).toEqual({ x: 0.1, y: 0, z: 0.1 });

    const wall = { ...stand, z: -5 + 0.05 + t.capsuleRadius + 0.02 };
    const slide = { x: 0.1, y: 0, z: -0.1 };
    expect(guardCapsuleMove(world, capsule, wall, slide)).toEqual({
      corrected: true,
      floor: false,
    });
    expect(slide.x).toBeCloseTo(0.1, 6);
    expect(slide.z).toBeCloseTo(0, 4);

    // Zryw przeskakujący całą cienką ścianę.
    const through = { x: 0, y: 0, z: -1.5 };
    guardCapsuleMove(world, capsule, wall, through);
    expect(through.z).toBeCloseTo(0, 6);
  });

  it('pozwala wyjść z bryły, w której postać już tkwiła, ale nie wejść głębiej', async () => {
    const { world } = await setup([
      slab(24, 0.5),
      { size: [24, 4, 0.4], at: [0, 2, -5] },
    ]);
    const inside = { x: 0, y: reach + t.controllerOffset, z: -4.8 + 0.2 };
    const out = { x: 0, y: 0, z: 0.1 };
    expect(guardCapsuleMove(world, capsule, inside, out).corrected).toBe(false);
    const deeper = { x: 0, y: 0, z: -0.1 };
    guardCapsuleMove(world, capsule, inside, deeper);
    expect(deeper.z).toBeCloseTo(0, 4);
  });

  it('sama podłoga: kontroler wrogów i cywilów nie wypada, idąc przekątną', async () => {
    const { rapier, world } = await setup([slab(24, 0.5)]);
    const collider = world.createCollider(
      rapier.ColliderDesc.capsule(
        capsule.halfSegment,
        capsule.radius,
      ).setCollisionGroups(interactionGroups(CollisionGroup.Enemy, 0xffff)),
    );
    const controller = world.createCharacterController(t.controllerOffset);
    const pace = 3 * Math.SQRT1_2 * SIM_DT;
    let guarded = 0;
    for (let n = 0; n < 120; n++) {
      const p = (n / 120) * 6;
      const position = {
        x: p + (n % 2) * 1e-5,
        y: reach + t.controllerOffset,
        z: p,
      };
      let speed = 0;
      for (let i = 0; i < 120; i++) {
        collider.setTranslation(position);
        world.propagateModifiedBodyPositionsToColliders();
        speed += tuning.physics.gravity * SIM_DT;
        controller.computeColliderMovement(collider, {
          x: pace,
          y: speed * SIM_DT,
          z: pace,
        });
        const movement = controller.computedMovement();
        const floor = guardFloor(
          world,
          { ...capsule, member: CollisionGroup.Enemy },
          position,
          movement,
        );
        if (floor) guarded++;
        if (floor || controller.computedGrounded()) speed = 0;
        position.x += movement.x;
        position.y += movement.y;
        position.z += movement.z;
      }
      expect(position.y).toBeGreaterThan(reach - 0.002);
    }
    // Bez tej liczby test nie dowodzi niczego: przypadek graniczny musi tu naprawdę występować.
    expect(guarded).toBeGreaterThan(0);
  });
});
