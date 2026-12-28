/** Wybór areny trybów (ADR 0011 D4) i blokada trybów bez map. */
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { isLockedModeRequest, isModeLocked } from '../../src/world/lockedModes';
import { selectArena } from '../../src/world/modeSchema';
import { modeSources } from '../../src/world/modes';
import { roomDefinitions } from '../../src/world/rooms';
import { RunManager } from '../../src/world/run';

describe('wybór areny trybów', () => {
  it.each(['assault', 'heist'] as const)(
    '%s: bez seeda pierwsza arena, seed wybiera deterministycznie, override tylko w debug',
    (modeId) => {
      const ids = ['mapaA', 'mapaB', 'mapaC'];
      const mode = { ...modeSources[modeId], arenas: ids };
      expect(selectArena(mode)).toBe(ids[0]);
      expect(selectArena(mode, 'abc')).toBe(selectArena(mode, 'abc'));
      const picked = new Set(
        Array.from({ length: 40 }, (_, i) => selectArena(mode, `seed-${i}`)),
      );
      expect(picked.size).toBe(ids.length);
      for (const id of picked) expect(ids).toContain(id);
      expect(selectArena(mode, 'abc', ids[2], true)).toBe(ids[2]);
      expect(selectArena(mode, 'abc', ids[2], false)).toBe(
        selectArena(mode, 'abc'),
      );
      expect(() => selectArena(mode, 'abc', 'obca', true)).toThrow();
      // Dawny mały pokój pozostaje dostępny jako override.
      expect(selectArena(mode, undefined, mode.roomId, true)).toBe(mode.roomId);
    },
  );

  it('RunManager zapisuje wybraną arenę w węźle trybu', () => {
    const run = new RunManager(new EventBus(), {
      generateMap: () => ({ sectorId: 'unused', layers: [] }),
    });
    run.newRun('x', 'classic', { modeId: 'heist', arenaId: 'combatRing' });
    expect(run.state.map.layers[0]![0]!.fixed?.roomId).toBe('combatRing');
    run.newRun('x', 'classic', {
      modeId: 'assault',
      arenaId: 'combatCorridor',
    });
    expect(run.state.map.layers[0]![0]!.fixed?.roomId).toBe('combatCorridor');
    run.dispose();
  });
});

describe('zablokowane tryby', () => {
  it('blokuje adresy trybów, zostawia run, dzienne wyzwanie i podgląd debug', () => {
    const locked = (query: string) =>
      isLockedModeRequest(new URLSearchParams(query));
    for (const query of [
      'scene=freeplay',
      'scene=weekly',
      'scene=conquest',
      'scene=conquest&debug=1',
      'scene=run&mode=assault',
      'scene=run&mode=heist&debug=1',
    ])
      expect(locked(query), query).toBe(true);
    for (const query of [
      'scene=run',
      'scene=challenge',
      'scene=endless',
      'scene=arena',
      'scene=freeplay&debug=1',
      'scene=weekly&debug=1',
    ])
      expect(locked(query), query).toBe(false);
  });

  it('odblokowany tryb ma mapy w grze', () => {
    for (const mode of Object.values(modeSources))
      if (!isModeLocked(mode.id))
        for (const id of mode.arenas ?? [mode.roomId])
          expect(roomDefinitions.has(id!), `${mode.id}: ${id}`).toBe(true);
  });
});
