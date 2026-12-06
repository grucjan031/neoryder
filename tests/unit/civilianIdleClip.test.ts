import { describe, expect, it } from 'vitest';
import { Civilian } from '../../src/civilians/civilian';
import {
  civilianDefinitions,
  civilianSchema,
} from '../../src/civilians/civilianSchema';
import { Health } from '../../src/combat/damage';
import type { Vec3 } from '../../src/core/math';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import scientist from '../../src/data/civilians/scientist.json';

const v = (x: number, z: number): Vec3 => ({ x, y: 0, z });

function make(defId: string, id: number, sees: boolean) {
  const def = civilianDefinitions.get(defId)!;
  return new Civilian(
    id,
    def,
    v(0, 0),
    0,
    0,
    new Health(() => def.maxHealth),
    new Stats({ maxHealth: def.maxHealth, moveSpeed: def.fleeSpeedMps }),
    tuning.civilians,
    {
      visible: () => sees,
      reserve: () => v(30, 0),
      next: (_f, to) => to,
      move: (f, d) => ({ x: f.x + d.x, y: f.y + d.y, z: f.z + d.z }),
      panicked: () => {},
    },
  );
}

describe('cywile — idleClip', () => {
  it('schemat: domyślnie Idle_Loop, przyjmuje znane klipy, odrzuca obce', () => {
    expect(civilianSchema.parse(scientist).idleClip).toBe('Idle_Loop');
    expect(
      civilianSchema.parse({ ...scientist, idleClip: 'Dance_Loop' }).idleClip,
    ).toBe('Dance_Loop');
    expect(() =>
      civilianSchema.parse({ ...scientist, idleClip: 'Jog_Fwd_Loop' }),
    ).toThrow();
  });

  it('definicje klubowiczów używają tańca i rozmowy', () => {
    expect(civilianDefinitions.get('clubDancer')?.idleClip).toBe('Dance_Loop');
    expect(civilianDefinitions.get('clubPatron')?.idleClip).toBe(
      'Idle_Talking_Loop',
    );
    expect(civilianDefinitions.get('clubDancer')?.visionRangeM).toBe(11);
  });

  it('tancerz w idle zwraca Dance_Loop z przesunięciem fazy zależnym od id', () => {
    const a = make('clubDancer', 1, false),
      b = make('clubDancer', 2, false);
    a.step(1 / 60, null);
    b.step(1 / 60, null);
    expect(a.motion.clip).toBe('Dance_Loop');
    expect(a.motion.time).not.toBe(b.motion.time);
    expect(make('clubDancer', 1, false).motion.time).toBe(
      make('clubDancer', 1, false).motion.time,
    );
  });

  it('po panice biegnie Jog_Fwd_Loop', () => {
    const c = make('clubDancer', 3, true);
    for (let i = 0; i < 120; i++) c.step(1 / 60, v(0, 3));
    expect(c.current.state).toBe('fleeing');
    expect(c.motion.clip).toBe('Jog_Fwd_Loop');
  });
});
