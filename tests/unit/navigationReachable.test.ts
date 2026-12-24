import { describe, expect, it } from 'vitest';
import { automaticHideSpots } from '../../src/civilians/hiding';
import { tuning } from '../../src/core/tuning';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';

const rooms = [...roomDefinitions].filter(
  ([, room]) => (room.arena && room.civilians) || room.elevators?.length,
);

describe('dostępność celu bez liczenia trasy', () => {
  it.each(rooms)('%s: tak samo jak trasa', (_id, room) => {
    const nav = new ArenaNavigation(room);
    const spots = [
      ...(room.hideSpots ?? []),
      ...automaticHideSpots(room, tuning.civilians.hideInsetM),
      ...(room.elevators ?? []).flatMap((lift) =>
        lift.stops.map((stop) => ({ x: lift.x, y: stop.y, z: lift.z })),
      ),
    ];
    const step = Math.max(1, Math.floor(spots.length / 60));
    const goals = spots.filter((_, i) => i % step === 0);
    const starts = [room.playerSpawn, ...goals.filter((_, i) => i % 12 === 5)];
    for (const from of starts)
      for (const to of goals)
        expect(nav.reachable(from, to), JSON.stringify([from, to])).toBe(
          nav.path(from, to).length > 0,
        );
  });
});
