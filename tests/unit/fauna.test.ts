import { Group } from 'three';
import { describe, expect, it } from 'vitest';
import {
  SNAKE,
  buildTrail,
  crawlerPose,
  crawlerState,
  flutterPose,
} from '../../src/render/faunaMotion';
import { FaunaView } from '../../src/render/faunaView';
import {
  faunaSchema,
  type CrawlerDefinition,
} from '../../src/world/faunaSchema';

const snake: CrawlerDefinition = {
  kind: 'snake',
  path: [
    { x: 0, y: 0, z: 0 },
    { x: 4, y: 0, z: 2 },
    { x: 8, y: 0, z: 0 },
  ],
  speedMps: 1,
  pauseS: 10,
  offsetS: 0,
  scale: 1,
  color: '#6fa04a',
};

describe('fauna pokoju', () => {
  it('przechodzi trasę, chowa się na czas przerwy i wraca w drugą stronę', () => {
    const trail = buildTrail(snake.path);
    const walkS = trail.lengthM + SNAKE.lengthM;
    const pose = (t: number, behind = 0) =>
      crawlerPose(trail, crawlerState(snake, trail, t), behind);
    expect(pose(0)).toMatchObject({ x: 0, z: 0 });
    expect(pose(0.5, 1)).toBeNull();
    expect(pose(walkS + 1)).toBeNull();
    expect(pose(walkS + snake.pauseS + 0.001)!.x).toBeCloseTo(8, 1);
  });

  it('porusza się ze stałą prędkością, bez skoków', () => {
    const trail = buildTrail(snake.path);
    let last = crawlerPose(trail, crawlerState(snake, trail, 0), 0)!;
    for (let t = 0.1; t < trail.lengthM; t += 0.1) {
      const next = crawlerPose(trail, crawlerState(snake, trail, t), 0)!;
      const step = Math.hypot(next.x - last.x, next.z - last.z);
      expect(step).toBeGreaterThan(0.08);
      expect(step).toBeLessThan(0.102);
      last = next;
    }
  });

  it('motyle nie opuszczają swojego obszaru', () => {
    const def = {
      kind: 'butterfly' as const,
      center: { x: 1, y: 3, z: -2 },
      range: { x: 2, y: 1, z: 3 },
      count: 8,
      speed: 0.6,
      scale: 1,
      color: '#8a5cff' as const,
    };
    for (let i = 0; i < def.count; i++)
      for (let t = 0; t < 60; t += 0.37) {
        const p = flutterPose(def, i, t);
        expect(Math.abs(p.x - 1)).toBeLessThanOrEqual(2);
        expect(Math.abs(p.y - 3)).toBeLessThanOrEqual(1);
        expect(Math.abs(p.z + 2)).toBeLessThanOrEqual(3);
      }
  });

  it('odrzuca barwy zarezerwowane, a widok sprząta po sobie', () => {
    expect(
      faunaSchema.safeParse([{ ...snake, color: '#ff0000' }]).success,
    ).toBe(false);
    const parent = new Group();
    const view = new FaunaView(
      parent,
      faunaSchema.parse([
        snake,
        { ...snake, kind: 'spider' },
        { ...snake, kind: 'beetle' },
      ]),
    );
    view.render(3);
    expect(parent.children).toHaveLength(1);
    view.dispose();
    expect(parent.children).toHaveLength(0);
  });
});
