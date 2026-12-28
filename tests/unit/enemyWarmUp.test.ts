import { expect, it, vi } from 'vitest';
import { AdditiveBlending, Group, Mesh, Points } from 'three';
import type { Material } from 'three';
import { loadEnemyModel } from '../../src/enemies/enemyView';
import { enemyWarmUp } from '../../src/enemies/enemyWarmUp';

vi.mock('../../src/enemies/enemyView', async (original) => ({
  ...(await original<typeof import('../../src/enemies/enemyView')>()),
  loadEnemyModel: vi.fn(async (name: string) => {
    if (name === 'enemy_sniper') return null;
    const model = new Group();
    model.name = name;
    model.add(new Mesh());
    return model;
  }),
}));

const models = (group: Group) =>
  group.children
    .filter((child) => child instanceof Group)
    .map((child) => child.name)
    .sort();

it('wczytuje każdy model wrogów pokoju raz, a kopie są ukryte do rozgrzewki', async () => {
  const group = await enemyWarmUp(['drone', 'sniper', 'drone', 'nieznany']);
  const loaded = vi.mocked(loadEnemyModel).mock.calls.map(([name]) => name);
  expect([...loaded].sort()).toEqual([
    'enemy_drone',
    'enemy_gunner',
    'enemy_sniper',
    'enemy_trooper',
  ]);
  // Brak pliku modelu nie zatrzymuje wczytywania pokoju.
  expect(models(group)).toEqual([
    'enemy_drone',
    'enemy_gunner',
    'enemy_trooper',
  ]);
  expect(group.visible).toBe(false);
  expect(group.userData.warmUpOnly).toBe(true);
});

it('próbka ma iskry powalenia znacznik egzekucji i smugę broni, a dla Kane’a także powidok i rozpływanie się ciała', async () => {
  const plain = await enemyWarmUp([]);
  expect(plain.children.filter((c) => c instanceof Points)).toHaveLength(1);
  expect(
    plain.children.filter((c) => c instanceof Mesh).map((c) => c.name),
  ).toContain('weapon_trail_sample');
  expect(plain.children.filter((c) => c instanceof Mesh)).toHaveLength(2);
  const group = await enemyWarmUp(['kane']);
  const looks = group.children
    .filter((child) => child.name === 'enemy_kane')
    .map((child) => (child.children[0] as Mesh).material as Material)
    .map(({ transparent, blending }) => [
      transparent,
      blending === AdditiveBlending,
    ]);
  expect(looks).toEqual([
    [false, false],
    [true, true],
    [true, false],
  ]);
});
