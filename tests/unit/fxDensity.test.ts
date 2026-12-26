import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3 } from 'three';
import { tuning } from '../../src/core/tuning';
import { FxDensity } from '../../src/render/spells/fxDensity';
import type { DebrisSystem } from '../../src/vfx/debris';
import { DebrisRenderer } from '../../src/vfx/debrisRenderer';

const eye = { x: 0, y: 1.7, z: 0 };
const { spellScreenBudget, spellInsideOpacity } = tuning.vfx;

/** Druga klatka z tym samym zestawem powłok: udziały liczą się z poprzedniej. */
function settled(shells: { z: number; radius: number }[]): number[] {
  const density = new FxDensity(tuning);
  let out: number[] = [];
  for (let frame = 0; frame < 2; frame++) {
    density.begin(eye);
    out = shells.map(({ z, radius }) =>
      density.sphere({ x: 0, y: 1.7, z }, radius, 0.9),
    );
  }
  return out;
}

describe('zagęszczenie efektów na ekranie', () => {
  it('pojedyncza daleka powłoka zachowuje pełne krycie', () => {
    expect(settled([{ z: -12, radius: 2.5 }])).toEqual([1]);
  });

  it('powłoka, w której stoi gracz, blednie', () => {
    expect(settled([{ z: -0.5, radius: 2.5 }])[0]).toBeLessThanOrEqual(
      spellInsideOpacity,
    );
  });

  it('wiele powłok naraz mieści się w budżecie ekranu', () => {
    const many = settled(
      Array.from({ length: 8 }, () => ({ z: -5, radius: 2.5 })),
    );
    const cover = (Math.asin(0.5) / 0.7) ** 2;
    const sum = many.reduce((total, share) => total + share * cover * 0.9, 0);
    expect(sum).toBeCloseTo(spellScreenBudget, 3);
    expect(Math.min(...many)).toBeGreaterThan(0.05);
  });
});

it('odłamek tuż przy oku maleje, daleki zachowuje rozmiar', () => {
  const shards = [-0.5, -10];
  const system = {
    maxDebris: 4,
    forEachActive: (visit: (...args: unknown[]) => void) => {
      for (const z of shards)
        visit(
          { x: 0, y: 1.7, z },
          { x: 0, y: 0, z: 0, w: 1 },
          { x: 0.2, y: 0.2, z: 0.2 },
          1,
        );
    },
    forEachFlash: () => {},
  } as unknown as DebrisSystem;
  const view = new DebrisRenderer(system);
  view.render(1, eye);
  const sizes = shards.map((_, i) => {
    const matrix = new Matrix4();
    view.root.getMatrixAt(i, matrix);
    return new Vector3().setFromMatrixScale(matrix).x;
  });
  expect(sizes[0]).toBeCloseTo(0.5 * tuning.vfx.debrisMaxAngle, 5);
  expect(sizes[1]).toBeCloseTo(0.2, 5);
  view.dispose();
});
