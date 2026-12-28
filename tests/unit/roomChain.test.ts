import { describe, expect, it } from 'vitest';
import { kuroganeSector } from '../../src/world/sectors';
import {
  MAX_RECENT_ROOMS,
  pathToNode,
  pickRoomChain,
  rememberRoom,
} from '../../src/world/roomChain';

const path = Array.from({ length: 12 }, (_, i) => `n${i}`);

describe('pickRoomChain', () => {
  it('nie powtarza pokoju pod rząd przy puli dwuelementowej', () => {
    for (let s = 0; s < 40; s++) {
      const rooms = pickRoomChain(`seed${s}`, path, () => ['run1', 'run2']);
      for (let i = 1; i < rooms.length; i++)
        expect(rooms[i]).not.toBe(rooms[i - 1]);
    }
  });

  it('nie powtarza pokoju w obrębie runu, dopóki pula ma nieużyte', () => {
    const pool = Array.from({ length: 14 }, (_, i) => `run${i + 1}`);
    for (let s = 0; s < 40; s++) {
      const rooms = pickRoomChain(`seed${s}`, path, (id) =>
        id === 'n3' ? ['shopRoom'] : pool,
      );
      expect(new Set(rooms).size).toBe(rooms.length);
    }
  });

  it('po wyczerpaniu puli nadal unika powtórki pod rząd', () => {
    for (let s = 0; s < 40; s++) {
      const rooms = pickRoomChain(`seed${s}`, path, () => ['a', 'b', 'c']);
      expect(new Set(rooms.slice(0, 3)).size).toBe(3);
      for (let i = 1; i < rooms.length; i++)
        expect(rooms[i]).not.toBe(rooms[i - 1]);
    }
  });

  it('pula jednoelementowa zawsze daje ten pokój', () => {
    expect(pickRoomChain('x', path, () => ['run1'])).toEqual(
      path.map(() => 'run1'),
    );
  });

  it('jest deterministyczny, a prefiks ścieżki daje ten sam wynik', () => {
    const a = pickRoomChain('s', path, () => ['run1', 'run2']);
    expect(pickRoomChain('s', path, () => ['run1', 'run2'])).toEqual(a);
    expect(
      pickRoomChain('s', path.slice(0, 5), () => ['run1', 'run2']),
    ).toEqual(a.slice(0, 5));
  });

  it('pokój innego typu między walkami przerywa ciąg', () => {
    const rooms = pickRoomChain('s', ['a', 'b', 'c'], (id) =>
      id === 'b' ? ['shop'] : ['run1', 'run2'],
    );
    expect(rooms[1]).toBe('shop');
  });

  it('pathToNode obcina visited do bieżącego węzła', () => {
    expect(pathToNode(['a', 'b', 'c'], 'b')).toEqual(['a', 'b']);
    expect(pathToNode(['a'], 'z')).toEqual(['a', 'z']);
  });
});

describe('kolejka ostatnio granych map', () => {
  const window = 15;
  const pools = kuroganeSector.roomPools!;

  it('w kolejnych runach mapa wraca najwcześniej po 15 innych losowaniach', () => {
    for (let player = 0; player < 10; player++) {
      let queue: string[] = [];
      const played: string[] = [];
      for (let run = 0; run < 30; run++) {
        const types = ['combat', 'elite', 'combat', 'combat', 'elite'] as const;
        const rooms = pickRoomChain(
          `p${player}r${run}`,
          types.map((_, i) => `n${i}`),
          (id) => pools[types[Number(id.slice(1))]!]!,
          { rooms: queue, window },
        );
        played.push(...rooms);
        queue = rooms.reduce<string[]>(rememberRoom, queue);
      }
      played.forEach((id, i) =>
        expect(played.slice(Math.max(0, i - window), i)).not.toContain(id),
      );
    }
  });

  it('w małej puli bossów zostają dwa do wyboru, a cztery ostatnie odpadają', () => {
    const bosses = pools.boss!;
    const queue = [...bosses, 'run1', 'run2'];
    const seen = new Set<string>();
    for (let s = 0; s < 60; s++)
      seen.add(
        pickRoomChain(`b${s}`, ['n'], () => bosses, {
          rooms: queue,
          window,
        })[0]!,
      );
    expect([...seen].sort()).toEqual(bosses.slice(0, 2).sort());
  });

  it('pusta kolejka nie zmienia losowania z samego seeda', () => {
    const pool = pools.combat!;
    for (let s = 0; s < 20; s++)
      expect(
        pickRoomChain(`s${s}`, path, () => pool, { rooms: [], window }),
      ).toEqual(pickRoomChain(`s${s}`, path, () => pool));
  });

  it('rememberRoom przesuwa mapę na koniec i pilnuje limitu', () => {
    expect(rememberRoom(['a', 'b', 'c'], 'a')).toEqual(['b', 'c', 'a']);
    const many = Array.from({ length: 100 }, (_, i) => `r${i}`);
    const queue = many.reduce<string[]>(rememberRoom, []);
    expect(queue).toHaveLength(MAX_RECENT_ROOMS);
    expect(queue.at(-1)).toBe('r99');
  });
});
