import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { expect, it } from 'vitest';
import hideoutData from '../../src/data/hub/hideout.json';
import {
  shapeGeometry,
  shapePoint,
  withoutStaticPositions,
} from '../../src/scenes/hubPhysique';
import { loadHubLayout } from '../../src/world/hubSchema';
import { AnimationClip, VectorKeyframeTrack } from 'three';

const NEUTRAL = {
  shoulders: 1,
  arms: 1,
  chest: 1,
  waist: 1,
  hips: 1,
  legs: 1,
  belly: 0,
  bust: 0,
};
const npcs = loadHubLayout(hideoutData).npcs!;

it('neutralna sylwetka zostawia manekin bez zmian', () => {
  for (const p of [
    [0.1, 1.2, 0.1],
    [0.5, 1.45, -0.05],
    [-0.1, 0.6, 0.02],
  ] as [number, number, number][])
    shapePoint(p, NEUTRAL).forEach((v, i) => expect(v).toBeCloseTo(p[i]!, 6));
});

it('sylwetki mieszkańców są ciągłe: naszyty detal nie odrywa się od tkaniny', () => {
  const step = 0.004;
  for (const npc of npcs) {
    const s = { ...NEUTRAL, ...npc.look?.physique };
    // Jedno `expect` na osobę: osobne dla każdego punktu trwało 9 s, a pod obciążeniem ponad limit.
    let worst = { distance: 0, at: '' };
    for (let y = 0.3; y < 1.6; y += 0.02)
      for (let x = -0.7; x <= 0.7; x += 0.02)
        for (const z of [-0.12, 0, 0.12]) {
          const a = new Vector3(...shapePoint([x, y, z], s));
          for (const [dx, dy, dz] of [
            [step, 0, 0],
            [0, step, 0],
            [0, 0, step],
          ] as const) {
            const b = new Vector3(...shapePoint([x + dx, y + dy, z + dz], s));
            const gap = a.distanceTo(b);
            const distance = Number.isNaN(gap) ? Infinity : gap;
            if (distance > worst.distance)
              worst = { distance, at: `${x} ${y} ${z}` };
          }
        }
    expect(worst.distance, `${npc.id} ${worst.at}`).toBeGreaterThan(0);
    expect(worst.distance, `${npc.id} ${worst.at}`).toBeLessThan(step * 3);
  }
});

it('każda osoba ma własną barwę stroju i proporcje; barwy zastrzeżone nie występują', () => {
  const outer = npcs.map(({ look }) => look?.colors?.outer);
  expect(outer.every(Boolean)).toBe(true);
  expect(new Set(outer).size).toBe(npcs.length);
  for (const npc of npcs)
    for (const hex of Object.values(npc.look?.colors ?? {})) {
      const [r, g, b] = [1, 3, 5].map((i) =>
        parseInt(hex.slice(i, i + 2), 16),
      ) as [number, number, number];
      const cyan = g > r * 1.8 && b > r * 1.8 && Math.abs(g - b) < 30;
      const magenta = r > g * 1.8 && b > g * 1.8 && Math.abs(r - b) < 20;
      const red = r > g * 2.2 && r > b * 2.2;
      expect(cyan || magenta || red, `${npc.id} ${hex}`).toBe(false);
    }
});

it('kopia geometrii zmienia punkty i normalne, resztę atrybutów współdzieli', () => {
  const source = new BufferGeometry();
  source.setAttribute(
    'position',
    new Float32BufferAttribute([0, 1.07, 0.12, 0.5, 1.5, -0.07, 0, 1.2, 0], 3),
  );
  source.setAttribute(
    'normal',
    new Float32BufferAttribute([0, 0, 1, 0, 1, 0, 0, 0, 1], 3),
  );
  source.setAttribute('skinIndex', new Float32BufferAttribute([1, 2, 3], 1));
  expect(shapeGeometry(source, undefined)).toBe(source);
  const shaped = shapeGeometry(source, { belly: 0.06, arms: 0.7 });
  expect(shaped.getAttribute('position').getZ(0)).toBeCloseTo(0.18, 2);
  expect(shaped.getAttribute('position').getY(1)).toBeLessThan(1.5);
  expect(shaped.getAttribute('normal').getZ(0)).toBeCloseTo(1, 1);
  expect(shaped.getAttribute('skinIndex')).toBe(
    source.getAttribute('skinIndex'),
  );
});

it('klipy tracą tylko stałe położenie ramion', () => {
  const track = (name: string) => new VectorKeyframeTrack(name, [0], [0, 0, 0]);
  const [clip] = withoutStaticPositions([
    new AnimationClip('a', 1, [
      track('DEF-hips.position'),
      track('DEF-upper_armL.position'),
      track('DEF-upper_armR.position'),
    ]),
  ]);
  expect(clip!.tracks.map(({ name }) => name)).toEqual(['DEF-hips.position']);
});
