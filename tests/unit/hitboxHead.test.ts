import { describe, expect, it } from 'vitest';

interface Baked {
  clips: Record<string, { frames: number[][] }>;
}
const baked = import.meta.glob<Baked>('../../src/data/hitboxes/enemy_*.json', {
  eager: true,
  import: 'default',
});
/** Kość głowy manekina leży tuż nad końcem odcinka klatki (szyja); Chimera ma własny szkielet. */
const humanoids = Object.entries(baked)
  .map(([path, data]) => [/enemy_(.+)\.json$/.exec(path)![1]!, data] as const)
  .filter(([name]) => name !== 'chimera');

describe('strefa głowy wypieczona z modeli', () => {
  // Promień strefy to 0,22 m: grzebień, rogi ani rura nad głową nie mogą jej przesunąć.
  it.each(humanoids)('%s: środek strefy leży w czaszce', (_, data) => {
    for (const { frames } of Object.values(data.clips))
      for (const frame of frames) {
        const [hx, hy, hz] = frame as [number, number, number];
        const [nx, ny, nz] = frame.slice(9, 12) as [number, number, number];
        const d = Math.hypot(hx - nx, hy - ny, hz - nz);
        expect(d).toBeGreaterThan(0.15);
        expect(d).toBeLessThan(0.3);
      }
  });
});
