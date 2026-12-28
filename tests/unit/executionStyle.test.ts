import { expect, it } from 'vitest';
import { pickExecution } from '../../src/combat/melee/executionStyle';
it('dobiera styl według sylwetki, kierunku i broni', () => {
  const kind = 'trooper';
  for (const k of [
    'drone',
    'turret',
    'hacker',
    'beamTurret',
    'swarmNest',
    'spider',
    'crawler',
    'sentinelMech',
  ])
    expect(pickExecution({ kind: k, offhand: true })).toBe('rip');
  expect(pickExecution({ kind, angleDeg: 110 })).toBe('pierce');
  expect(pickExecution({ kind, angleDeg: 111 })).toBe('behead');
  expect(pickExecution({ kind, stealth: true })).toBe('behead');
  expect(pickExecution({ kind, down: true, offhand: true })).toBe('plunge');
  expect(pickExecution({ kind, offhand: true })).toBe('scissors');
  expect(pickExecution({ kind, doubleEnded: true })).toBe('whirl');
  for (const modelScale of [1, 1.3, 2]) {
    const c = {
      kind,
      modelScale,
      offhand: modelScale >= 1.3,
      stealth: modelScale >= 1.3,
    };
    const previous = pickExecution(c);
    expect(previous).toBe('pierce');
    const next = pickExecution({ ...c, previous });
    expect(next).toBe('cleave');
    expect(pickExecution({ ...c, previous: next })).toBe('pierce');
  }
});
