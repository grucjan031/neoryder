import { describe, expect, it } from 'vitest';
import { Civilian } from '../../src/civilians/civilian';
import { civilianDefinitions } from '../../src/civilians/civilianSchema';
import { Health } from '../../src/combat/damage';
import { SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';

const v = (x: number, z: number): Vec3 => ({ x, y: 0, z });
const t = tuning.civilians;

function sleeper(id: number, kind = 'squatterSleeper') {
  const def = civilianDefinitions.get(kind)!;
  const civilian = new Civilian(
    id,
    def,
    v(0, 0),
    0,
    0,
    new Health(() => def.maxHealth),
    new Stats({ maxHealth: def.maxHealth, moveSpeed: def.fleeSpeedMps }),
    t,
    {
      visible: () => true,
      reserve: () => v(0, -6),
      next: (_from, to) => to,
      move: (from, d) => ({ x: from.x + d.x, y: from.y, z: from.z + d.z }),
      proneYaw: (_p, yaw) => yaw,
      panicked: () => {},
    },
  );
  const run = (seconds: number, player: Vec3 | null) => {
    for (let i = 0; i < seconds * 60; i++) civilian.step(SIM_DT, player);
    return civilian.current;
  };
  return { civilian, run };
}

describe('run20 — pijani bezdomni', () => {
  it('śpią, a hałas budzi tylko część z nich', () => {
    let woke = 0;
    const n = 40;
    for (let id = 1; id <= n; id++) {
      const { civilian, run } = sleeper(id);
      expect(civilian.current.state).toBe('asleep');
      expect(civilian.posture()).toBe('prone');
      civilian.alarm(v(10, 0), false);
      if (run(0.1, null).state === 'groggy') woke++;
    }
    expect(woke).toBeGreaterThan(n * 0.3);
    expect(woke).toBeLessThan(n * 0.8);
  });

  it('obudzony gapi się na gracza i chwieje, a w spokoju znowu zasypia', () => {
    let id = 1;
    let s = sleeper(id);
    while (true) {
      s.civilian.alarm(v(10, 0), false);
      if (s.civilian.current.state === 'groggy') break;
      s = sleeper(++id);
    }
    const near = v(0, 3);
    run(s, 3, near);
    expect(s.civilian.current.state).toBe('groggy');
    // Patrzy na gracza zamiast uciekać.
    const yaw = s.civilian.current.yaw;
    expect(Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)))).toBeLessThan(
      0.3,
    );
    const start = { ...s.civilian.current.position };
    run(s, 8, null);
    const moved = Math.hypot(
      s.civilian.current.position.x - start.x,
      s.civilian.current.position.z - start.z,
    );
    expect(moved).toBeGreaterThan(0.5);
    run(s, t.drunkCalmS * 1.5, null);
    expect(s.civilian.current.state).toBe('asleep');
  });

  it('kule tuż obok kładą obudzonego na ziemi', () => {
    let id = 1;
    let s = sleeper(id, 'squatterSlumped');
    expect(s.civilian.posture()).toBe('crouching');
    while (true) {
      s.civilian.alarm(v(4, 0), true);
      if (s.civilian.current.state === 'groggy') break;
      s = sleeper(++id, 'squatterSlumped');
    }
    s.civilian.alarm(v(1, 0), true);
    expect(s.civilian.current.state).toBe('prone');
  });
});

function run(s: ReturnType<typeof sleeper>, seconds: number, p: Vec3 | null) {
  return s.run(seconds, p);
}
