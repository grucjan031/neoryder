import {
  Capsule,
  QueryFilterFlags,
  type World,
} from '@dimforge/rapier3d-compat';
import { describe, expect, it } from 'vitest';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { tuning } from '../../src/core/tuning';
import type { Assaulter } from '../../src/enemies/assaulter';
import { buriedInWorld, StrandedWatch } from '../../src/enemies/stranded';
import type { Enemy } from '../../src/enemies/types';
import { CollisionGroup, interactionGroups } from '../../src/physics';
import { openRoom } from '../../tools/maps/openRoom';

const enemyWorld = interactionGroups(
  CollisionGroup.Enemy,
  CollisionGroup.World,
);
const fixed = QueryFilterFlags.ONLY_FIXED | QueryFilterFlags.EXCLUDE_SENSORS;
const none = { x: 0, y: 0, z: 0, w: 1 };

function bodyFree(world: World, feet: Vec3): boolean {
  // Migacz: 1,8 m, promień 0,3 m; zapas 0,15 m na pochylnię pod stopami.
  return !world.intersectionWithShape(
    { ...feet, y: feet.y + 0.15 + 0.825 },
    none,
    new Capsule(0.54, 0.28),
    fixed,
    enemyWorld,
  );
}
const at = (enemy: Enemy) =>
  Object.values(enemy.current.position)
    .map((n) => n.toFixed(2))
    .join('; ');

describe('Wróg nigdy nie staje w bryle', () => {
  it('Migacz na schodach ruchomych run2 ląduje na stopniach, w zasięgu ostrza', async () => {
    const { scene } = await openRoom('run2');
    const world = scene['world'];
    const blinker = scene['manager'].spawn('blinker', {
      x: 0,
      y: 0.02,
      z: 8,
    }) as Assaulter;
    const bad: string[] = [];
    let landed = 0;
    // Bieg schodów: od dołu (z = 16,4) do góry (z = 6), szerokość 2 m.
    for (let z = 6.5; z < 16.5; z += 0.5)
      for (const x of [4.2, 4.8, 5.4])
        for (let turn = 0; turn < 8; turn++) {
          const floor = world.castRayAndGetNormal(
            new scene['rapier'].Ray({ x, y: 6.5, z }, { x: 0, y: -1, z: 0 }),
            8,
            true,
            fixed,
            enemyWorld,
          )!;
          const feet = { x, y: 6.5 - floor.timeOfImpact, z };
          const yaw = (turn * Math.PI) / 4;
          const point = blinker['landingFor'](
            {
              id: scene['playerId'],
              position: { ...feet, y: feet.y + 0.92 },
              height: 1.8,
              yaw,
            },
            { x: -Math.sin(yaw), z: -Math.cos(yaw) },
          );
          if (!point) continue;
          landed++;
          if (!bodyFree(world, point) || Math.abs(point.y - feet.y) > 1.6)
            bad.push(
              `${JSON.stringify(feet)} obrót ${turn} → ${JSON.stringify(point)}`,
            );
        }
    expect(landed).toBeGreaterThan(100);
    expect(bad).toEqual([]);
    scene.dispose();
  }, 60_000);

  it('gniazdo roju run21 nie tworzy kul w meblach ani w ścianach', async () => {
    const { scene, room } = await openRoom('run21');
    const world = scene['world'];
    const bad: string[] = [];
    let made = 0;
    for (const p of room.spawnPoints)
      for (let i = 0; i < 6; i++) {
        const before = new Set<number>();
        scene['manager'].forEach((e) => before.add(e.id));
        scene['manager'].spawn('swarmNest', { x: p.x, y: p.y ?? 0, z: p.z });
        scene['manager'].forEach((e) => {
          if (before.has(e.id) || e.definition.id !== 'swarmling') return;
          made++;
          if (buriedInWorld(world, e)) bad.push(`(${p.x}; ${p.z}) → ${at(e)}`);
        });
      }
    expect(made).toBeGreaterThan(200);
    expect(bad).toEqual([]);
    scene.dispose();
  }, 60_000);

  it('wróg wepchnięty w mebel wchodzi od nowa z punktu spawnu', async () => {
    const { scene } = await openRoom('run21');
    const enemy = scene['manager'].spawn('assaulter', { x: 3, y: 0.02, z: 0 });
    const spawn = { x: -3, y: 0.02, z: 0 };
    const watch = new StrandedWatch(tuning.enemies.stranded, {
      hidden: () => false,
      place: () => spawn,
      buried: (e) => buriedInWorld(scene['world'], e),
    });
    const body = (enemy as Assaulter)['body'];
    const all = { forEach: (cb: (e: Enemy) => void) => cb(enemy) };
    const wait = () => {
      for (let t = 0; t < 3; t += SIM_DT) {
        enemy.current.position = body.position();
        watch.step(SIM_DT, all);
      }
    };
    wait();
    expect(watch.moved).toBe(0);
    // Ściana korytarza: x 9–12,5, z −1,7…−1,3.
    enemy.moveTo!({ x: 11, y: 0.02, z: -1.5 });
    wait();
    expect(watch.moved).toBe(1);
    expect(body.position().x).toBeCloseTo(spawn.x, 1);
    scene.dispose();
  }, 60_000);
});
