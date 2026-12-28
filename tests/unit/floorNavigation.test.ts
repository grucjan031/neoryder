import { expect, it } from 'vitest';
import { buildFloorNavigation } from '../../src/allies/squadPresenter';
import { tuning } from '../../src/core/tuning';
import { freeModePosition } from '../../src/world/modeSchema';
import { roomDefinitions } from '../../src/world/rooms';

it('siatka podłogi z indeksem bloków ma te same komórki co sprawdzanie wszystkich bloków', () => {
  const { navCellM: cell, navClearanceM: clearance } = tuning.allies;
  for (const id of ['eliteFoundry', 'boss2', 'run18']) {
    const room = roomDefinitions.get(id)!;
    const navigation = buildFloorNavigation(room, tuning) as unknown as {
      cells: Map<string, { x: number; y: number; z: number }>;
    };
    const xs = room.blocks.flatMap((b) => [
      b.position.x - b.size.x / 2,
      b.position.x + b.size.x / 2,
    ]);
    const zs = room.blocks.flatMap((b) => [
      b.position.z - b.size.z / 2,
      b.position.z + b.size.z / 2,
    ]);
    const rotated = room.blocks.filter((b) => b.rotation);
    const expected = new Set<string>();
    const at = (value: number) => Math.floor(value / cell);
    for (let x = at(Math.min(...xs)); x <= at(Math.max(...xs)); x++)
      for (let z = at(Math.min(...zs)); z <= at(Math.max(...zs)); z++) {
        const p = {
          x: (x + 0.5) * cell,
          y: room.playerSpawn.y,
          z: (z + 0.5) * cell,
        };
        const ramp = rotated.some(
          (b) =>
            Math.abs(p.x - b.position.x) <= b.size.x / 2 + clearance &&
            Math.abs(p.z - b.position.z) <= b.size.z / 2 + clearance,
        );
        if (!ramp && freeModePosition(room, p, clearance))
          expected.add(`${x},${z}`);
      }
    expect(new Set(navigation.cells.keys()), id).toEqual(expected);
    expect(expected.size).toBeGreaterThan(50);
  }
});
