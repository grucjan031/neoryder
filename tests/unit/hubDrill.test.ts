import { expect, it } from 'vitest';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import type { CrowdBake } from '../../src/scenes/hubCrowdBake';
import { HubCrowdView } from '../../src/scenes/hubCrowdView';
import { HubCrowd, hubCrowd } from '../../src/world/hubCrowd';

/** Długości klipów `Punch_Jab` i `Punch_Cross` z zatrzymaniem na końcu. */
const LOOP_S = 0.867 + 1 + 0.35;

it('odgłos musztry pada w klatce ciosu: lewa, prawa, raz na obieg szeregu', () => {
  const crowd = new HubCrowd(hubCrowd, 384, new Rng('musztra'), tuning.hub);
  const row = crowd.people.filter(({ clip }) => clip === 'jab');
  expect(row.length).toBeGreaterThan(8);
  // Cały szereg trzyma jedną fazę; tylko wtedy jeden zegar wystarcza.
  expect(new Set(row.map(({ phase }) => phase))).toEqual(new Set([0]));

  const view = new HubCrowdView(crowd, tuning.hub);
  const track = { row: 0, frames: 33, durationS: LOOP_S, strideMs: 0 };
  Object.assign(view as unknown as { bake: CrowdBake }, {
    bake: { tracks: new Proxy({}, { get: () => track }) },
  });
  const heard: { index: number; timeS: number }[] = [];
  let timeS = 0;
  view.onStrike = (index, point) => {
    expect(point.y).toBeLessThan(-4);
    heard.push({ index, timeS });
  };
  for (; timeS < LOOP_S * 3; timeS += 1 / 60) view.render(1, 1 / 60);
  expect(heard.map(({ index }) => index)).toEqual([0, 1, 0, 1, 0, 1]);
  heard.forEach(({ index, timeS: at }, i) => {
    const due = Math.floor(i / 2) * LOOP_S + tuning.hub.crowdStrikeS[index]!;
    expect(Math.abs(at - due)).toBeLessThan(0.04);
  });
});
