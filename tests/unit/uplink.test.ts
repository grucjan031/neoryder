import { describe, expect, it } from 'vitest';
import { Uplink, type UplinkObjective } from '../../src/world/uplink';
import { missionObjectiveSchema } from '../../src/world/missionSchema';
import { tuning } from '../../src/core/tuning';
import mission from '../../src/data/missions/m11-nadajnik.json';

const o = missionObjectiveSchema.parse(
  mission.objectives.find((x) => x.kind === 'uplink'),
) as UplinkObjective;
function setup(buffer = false) {
  const events: string[] = [];
  const u = new Uplink(o, tuning.missions.uplink, {
    signal: (s) => events.push(s),
    reinforce: (_, key) => events.push(key),
  });
  const tick = (dt: number, held = false, p = o.position) =>
    u.step(dt, p, held, buffer, 2);
  tick(1, true);
  expect(u.state).toBe('starting');
  tick(1);
  expect(u.state).toBe('idle');
  tick(2, true);
  expect(u.state).toBe('running');
  return { u, events, tick };
}
describe('Nadajnik', () => {
  it.each([0, 1, 2, 3])(
    'przesyła z właściwą stawką dla %i czynnych węzłów',
    (active) => {
      const { u, tick } = setup();
      for (const n of u.nodes.slice(active)) u.damage(n.id, 16);
      tick(1);
      expect(u.progress * o.durationS).toBeCloseTo(
        [0, 0.4, 0.7, 1][active]!,
        9,
      );
      expect(u.maxDownAtOnce).toBe(3 - active);
    },
  );
  it('naprawa wymaga ciągłego przytrzymania w promieniu skrzynki', () => {
    const { u, events, tick } = setup(),
      n = u.nodes[0]!;
    u.damage(n.id, 8);
    expect(n.hp).toBe(8);
    u.damage(n.id, 8);
    tick(3, true);
    tick(1, true, n.position);
    tick(1, false, n.position);
    tick(1, true, n.position);
    expect(n.state).toBe('down');
    tick(1, true, n.position);
    expect(n.hp).toBe(16);
    expect(events).toContain('uplink:polnocny:up');
    expect(u.maxDownAtOnce).toBe(1);
  });
  it('przeciążenie trwa ponad 20 sekund', () => {
    const { u, tick } = setup();
    for (const n of u.nodes) u.damage(n.id, 16);
    tick(20);
    expect(u.state).toBe('running');
    tick(1 / 60);
    expect(u.state).toBe('failed');
  });
  it.each([false, true])('okres ochronny uwzględnia bufor %s', (buffer) => {
    const { u, tick, events } = setup(buffer);
    const duration = buffer ? 35 : 20;
    expect(u.graceRemainingS).toBe(duration);
    tick(duration - 1);
    expect(events).not.toContain('transmisja:0');
    tick(1);
    expect(events).toContain('transmisja:0');
  });
  it('ta sama sekwencja kroków daje te same progi i jednorazowe fale', () => {
    function run() {
      const { u, tick, events } = setup();
      for (let i = 0; i <= 210 * 60; i++) tick(1 / 60);
      expect(u.state).toBe('done');
      return events;
    }
    const a = run();
    expect(run()).toEqual(a);
    expect(a.filter((s) => s.includes(':progress:'))).toEqual(
      Array.from(
        { length: 101 },
        (_, i) => 'objective:transmisja:progress:' + i,
      ),
    );
    expect(a.filter((s) => s.startsWith('transmisja:'))).toHaveLength(
      o.waves!.length,
    );
    expect(a.at(-1)).toBe('objective:transmisja:done');
  });
});
