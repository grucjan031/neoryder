import { expect, it } from 'vitest';
import { openRoom } from '../../tools/maps/openRoom';
import { spawnSight } from '../../tools/levels/spawnView';

it('M04: każde spotkanie ma spawn, którego gracz nie widzi z wejścia w strefę', async () => {
  for (const row of await spawnSight(openRoom, 'm04')) {
    expect(row.poses, row.id).toBeGreaterThan(20);
    expect(row.covered, `${row.id}: ${row.bad.join(' ')}`).toBe(1);
  }
}, 60_000);
