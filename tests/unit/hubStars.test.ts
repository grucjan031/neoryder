import { describe, expect, it } from 'vitest';
import {
  hubConstellations,
  hubStars,
  vaultPoint,
} from '../../src/world/hubStars';
import { missionDefinitions } from '../../src/world/missions';

const INSET = 0.1;
const missions = hubConstellations.flatMap(({ stars }) =>
  stars.map(({ mission }) => mission),
);

describe('niebo z żarówek', () => {
  it('każda misja kampanii ma dokładnie jedną żarówkę', () => {
    const campaign = [...missionDefinitions.values()]
      .filter(({ kind }) => !kind)
      .map(({ id }) => id);
    expect([...missions].sort()).toEqual([...campaign].sort());
  });

  it('żarówki wiszą pod sklepieniem, nad środkiem hali', () => {
    for (const star of hubStars(new Set(), INSET).stars) {
      expect(star.y).toBeGreaterThan(12.5);
      expect(star.y).toBeLessThan(15);
      expect(Math.abs(star.x)).toBeLessThan(26);
    }
    expect(vaultPoint(0, 0, 0).y).toBeCloseTo(15.12);
    expect(vaultPoint(0, 13, 0).y).toBeCloseTo(9);
  });

  it('przewód świeci dopiero między dwiema zapalonymi żarówkami', () => {
    const none = hubStars(new Set(), INSET);
    expect(none.stars.some(({ lit, newest }) => lit || newest)).toBe(false);
    expect(none.wires.some(({ lit }) => lit)).toBe(false);
    const two = hubStars(new Set(missions.slice(0, 2)), INSET);
    expect(two.stars.filter(({ lit }) => lit)).toHaveLength(2);
    expect(two.wires.filter(({ lit }) => lit)).toHaveLength(1);
    expect(two.stars.findIndex(({ newest }) => newest)).toBe(1);
    const all = hubStars(new Set(missions), INSET);
    expect(all.wires.every(({ lit }) => lit)).toBe(true);
  });
});
