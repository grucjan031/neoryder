import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import type { Vec3 } from '../../src/core/math';

const alternateOrigins = new Map([
  [
    'mortarman',
    'Pocisk startuje przy rurze na plecach, a węzeł jest na dalmierzu.',
  ],
  [
    'minelayer',
    'Mina jest stawiana na podłożu względem stóp, a węzeł jest na rekwizycie w dłoni.',
  ],
]);

// W tych modelach wylot jest dalej niż 0,95 m przed ciałem. Limit dotyczy tylko Z.
const limitedForward = new Set([
  'bastion',
  'flamer',
  'gunner',
  'heavyGunner',
  'helixGuard',
  'netter',
  'rocketeer',
  'shotgunner',
  'sniper',
  'spotter',
]);

interface MuzzleMeasurement {
  id: string;
  data: Vec3;
  measured: Vec3;
  cover: boolean;
}

it('utrzymuje wyloty rifle i pistols w granicach 6 cm na oś, z limitami osłon', () => {
  const script = fileURLToPath(
    new URL('../../tools/enemies/measureMuzzles.mjs', import.meta.url),
  );
  const rows: MuzzleMeasurement[] = JSON.parse(
    execFileSync(process.execPath, [script, '--json'], {
      cwd: new URL('../../', import.meta.url),
      encoding: 'utf8',
      timeout: 30_000,
    }),
  );
  expect(rows.map(({ id }) => id)).toEqual(
    expect.arrayContaining([
      'pistolero',
      ...alternateOrigins.keys(),
      ...limitedForward,
    ]),
  );

  for (const { id, data, measured, cover } of rows) {
    if (cover)
      expect(data.y, `${id}: wysokość nad osłoną`).toBeGreaterThanOrEqual(1.36);
    if (alternateOrigins.has(id)) continue;

    expect(data.z, `${id}: wysunięcie wylotu`).toBeLessThanOrEqual(0.95);
    for (const axis of ['x', 'y', 'z'] as const) {
      if (axis === 'z' && limitedForward.has(id)) {
        expect(measured.z, `${id}: zasadność limitu`).toBeGreaterThan(0.95);
        expect(data.z, `${id}: ograniczone Z`).toBe(0.95);
      } else {
        expect(
          Math.abs(data[axis] - measured[axis]),
          `${id}.${axis}`,
        ).toBeLessThanOrEqual(0.06);
      }
    }
  }
}, 35_000);
