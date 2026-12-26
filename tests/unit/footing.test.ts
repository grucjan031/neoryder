import { describe, expect, it } from 'vitest';
import { tuning } from '../../src/core/tuning';
import { Footing } from '../../src/world/footing';
import { roomDefinitions } from '../../src/world/rooms';
import type { RoomDefinition } from '../../src/world/roomSchema';

const block = (
  position: { x: number; y: number; z: number },
  size: { x: number; y: number; z: number },
  walkable?: boolean,
) => ({ position, size, material: 'concrete', walkable });
const room = (blocks: unknown[], arena = false) =>
  ({
    playerSpawn: { x: 0, y: 0, z: 0 },
    blocks,
    ...(arena ? { arena: {} } : {}),
  }) as unknown as RoomDefinition;
const t = tuning.player.footing;
const under = { x: 50, y: -40, z: 0 };

describe('Powrót gracza spod mapy', () => {
  it('oddaje ostatnią podłogę, a nie szczyt ściany', () => {
    const footing = new Footing(
      room(
        [
          block({ x: 0, y: -0.5, z: 0 }, { x: 20, y: 1, z: 20 }, true),
          block({ x: 10, y: 2, z: 0 }, { x: 1, y: 4, z: 20 }),
        ],
        true,
      ),
      tuning,
    );
    expect(footing.step(t.checkS, { x: 4, y: 0.02, z: 1 }, true)).toBeNull();
    expect(footing.step(t.checkS, { x: 10, y: 4.02, z: 1 }, true)).toBeNull();
    expect(footing.step(t.checkS, { x: 12, y: 1, z: 1 }, false)).toBeNull();
    expect(footing.step(t.checkS, under, false)).toEqual({
      x: 4,
      y: 0.02,
      z: 1,
    });
  });

  it('zeskok na niższe piętro nie jest upadkiem', () => {
    const footing = new Footing(
      room(
        [
          block({ x: 0, y: -0.5, z: 0 }, { x: 20, y: 1, z: 20 }, true),
          block({ x: 0, y: -8.5, z: 0 }, { x: 20, y: 1, z: 20 }, true),
        ],
        true,
      ),
      tuning,
    );
    expect(footing.step(t.checkS, { x: 0, y: -8, z: 0 }, false)).toBeNull();
  });

  it('kolejny upadek zaraz po powrocie cofa dalej, w końcu na start', () => {
    const footing = new Footing(
      room([block({ x: 0, y: -0.5, z: 0 }, { x: 90, y: 1, z: 90 })]),
      tuning,
    );
    for (let i = 1; i <= 12; i++)
      footing.step(t.checkS, { x: i * 2, y: 0, z: 0 }, true);
    expect(footing.step(0.1, under, false)?.x).toBe(24);
    expect(footing.step(0.1, under, false)?.x).toBe(2 * (12 - t.stepBack));
    expect(footing.step(0.1, under, false)).toEqual({ x: 0, y: 0, z: 0 });
  });

  it('na mapach runu próg leży pod najniższą podłogą', () => {
    for (const [id, definition] of roomDefinitions) {
      if (!/^(run\d+|boss\d)$/.test(id)) continue;
      const lowest = Math.min(
        definition.playerSpawn.y,
        ...definition.blocks
          .filter((b) => b.walkable)
          .map((b) => b.position.y + b.size.y / 2),
      );
      const footing = new Footing(definition, tuning);
      const at = { ...definition.playerSpawn, y: lowest - 1 };
      expect(footing.step(1, at, false), id).toBeNull();
    }
  });
});
