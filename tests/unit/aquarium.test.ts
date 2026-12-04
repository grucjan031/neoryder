import { expect, it } from 'vitest';
import { Group } from 'three';
import { aquariumPose } from '../../src/render/aquariumMotion';
import { aquariumAnimal } from '../../src/render/aquariumModels';
import { AquariumView } from '../../src/render/aquariumView';
import { aquariumsSchema } from '../../src/world/aquariumSchema';
import data from '../../src/data/rooms/run13.json';

const tanks = aquariumsSchema.parse(data.aquariums);

it('fauna ma dziewięć gatunków i ponad tysiąc osobników bez encji symulacji', () => {
  expect(
    new Set(tanks.flatMap((t) => t.shoals.map((s) => s.species))).size,
  ).toBe(9);
  expect(
    tanks.reduce((n, t) => n + t.shoals.reduce((m, s) => m + s.count, 0), 0),
  ).toBeGreaterThan(1000);
});

it('ten sam czas i seed dają identyczny stan, inny czas i seed zmieniają pozycję', () => {
  for (const tank of tanks)
    for (const shoal of tank.shoals) {
      const p = aquariumPose(tank, shoal, 0, 12);
      expect(aquariumPose(tank, shoal, 0, 12)).toEqual(p);
      expect(
        aquariumPose(structuredClone(tank), structuredClone(shoal), 0, 12),
      ).toEqual(p);
      expect(aquariumPose(tank, shoal, 0, 13)).not.toEqual(p);
      expect(
        aquariumPose({ ...tank, seed: tank.seed + 20 }, shoal, 0, 12),
      ).not.toEqual(p);
    }
});

it('cała obwiednia każdego zwierzęcia pozostaje w wodzie, także przy zwrotach', () => {
  for (const tank of tanks)
    for (const shoal of tank.shoals) {
      for (let i = 0; i < shoal.count; i++)
        for (const time of [0, 1, 12, 13, 30, 120, 1000, 86400]) {
          const pose = aquariumPose(tank, shoal, i, time);
          for (const axis of ['x', 'y', 'z'] as const) {
            expect(
              Math.abs(pose[axis] - tank.position[axis]) + shoal.scale,
            ).toBeLessThanOrEqual(tank.size[axis] / 2);
          }
        }
      const g = aquariumAnimal(shoal.species, shoal.color);
      const positions = g.getAttribute('position');
      for (let i = 0; i < positions.count; i++)
        expect(
          Math.hypot(positions.getX(i), positions.getY(i), positions.getZ(i)) +
            0.25,
        ).toBeLessThan(1);
      g.dispose();
    }
});

it('schemat odrzuca zbyt duże zwierzę, tor poza wodą, obce kolory i duplikat id', () => {
  const tank = structuredClone(tanks[0]!);
  tank.shoals[0]!.range.x = tank.size.x;
  expect(aquariumsSchema.safeParse([tank]).success).toBe(false);
  expect(aquariumsSchema.safeParse([tanks[0], tanks[0]]).success).toBe(false);
  expect(
    aquariumsSchema.safeParse([{ ...tanks[0], waterColor: '#00e5ff' }]).success,
  ).toBe(false);
  tank.shoals[0]!.count = 513;
  expect(aquariumsSchema.safeParse([tank]).success).toBe(false);
});

it('instancje fauny i zasoby widoku znikają przy dispose', () => {
  const parent = new Group();
  const view = new AquariumView(parent, tanks);
  view.render(12);
  expect(parent.children).toHaveLength(1);
  expect(view.root.children.length).toBeLessThan(100);
  const animal = view.root.getObjectByName('pelagic-west-shark')!;
  expect(animal).toBeDefined();
  view.render(13);
  view.dispose();
  expect(parent.children).toHaveLength(0);
  expect(view.root.children).toHaveLength(0);
});
