import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { tuning } from '../../src/core/tuning';
import { HuntTracker } from '../../src/enemies/hunt';
import type { Enemy } from '../../src/enemies/types';
import type { Vec3 } from '../../src/core/math';

function fakeEnemy(id: number, position: Vec3): Enemy {
  return {
    id,
    removed: false,
    definition: { kind: 'assaulter', body: { headY: 1.6 } },
    current: { position, state: 'chase' },
  } as unknown as Enemy;
}

function setup(visible: { value: boolean }) {
  const player = {
    id: 1,
    position: { x: 0, y: 0, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
  };
  const enemies = [
    fakeEnemy(10, { x: 20, y: 0, z: 0 }),
    fakeEnemy(11, { x: 20, y: 0, z: 4 }),
  ];
  const bus = new EventBus();
  const hunt = new HuntTracker(
    tuning.enemies.hunt,
    {
      target: () => player,
      enemies: () => enemies,
      clear: (from: Vec3) => visible.value || from.y < 1,
    },
    bus,
  );
  return { player, enemies, hunt, bus };
}

const t = tuning.enemies.hunt;
const run = (hunt: HuntTracker, s: number) => {
  for (let i = 0; i < Math.round(s * 60); i++) hunt.step(1 / 60);
};

describe('HuntTracker', () => {
  it('przy kontakcie wrogowie znają prawdziwą pozycję', () => {
    const { hunt, enemies } = setup({ value: true });
    run(hunt, 3);
    expect(hunt.state).toBe('contact');
    expect(hunt.believed(enemies[0]!.current as never)).toBeNull();
  });

  it('po utracie kontaktu idą w przewidziane miejsce ucieczki, potem przeszukują', () => {
    const visible = { value: true };
    const { hunt, player, enemies } = setup(visible);
    player.velocity = { x: 0, y: 0, z: 2 };
    run(hunt, 0.2);
    visible.value = false;
    player.position = { x: -5, y: 0, z: 30 };
    run(hunt, t.loseS + 0.1);
    expect(hunt.state).toBe('chase');
    const goal = hunt.believed({
      id: 10,
      position: enemies[0]!.current.position,
    })!;
    expect(goal.z).toBeCloseTo(Math.min(2 * t.predictS, t.predictMaxM), 3);
    expect(goal.x).toBeCloseTo(0, 3);
    run(hunt, t.chaseS);
    expect(hunt.state).toBe('search');
    hunt.believed({ id: 10, position: enemies[0]!.current.position });
    hunt.believed({ id: 11, position: enemies[1]!.current.position });
    run(hunt, t.searchPointS + 0.1);
    const a = hunt.believed({
      id: 10,
      position: enemies[0]!.current.position,
    })!;
    const b = hunt.believed({
      id: 11,
      position: enemies[1]!.current.position,
    })!;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1);
  });

  it('strzał gracza w zasięgu słuchu przywraca kontakt', () => {
    const visible = { value: false };
    const { hunt, bus } = setup(visible);
    run(hunt, t.loseS + 1);
    expect(hunt.lost).toBe(true);
    bus.emit('weapon_fired', { weapon: 'pistol', owner: 1 });
    expect(hunt.lost).toBe(false);
  });

  it('po giveUpS oddział znów namierza gracza', () => {
    const { hunt } = setup({ value: false });
    run(hunt, t.giveUpS + 0.1);
    expect(hunt.lost).toBe(false);
  });
});
