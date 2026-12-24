import { expect, it, vi } from 'vitest';
import { Group, Mesh } from 'three';
import { loadEnemyModel } from '../../src/enemies/enemyView';
import { enemyWarmUp } from '../../src/enemies/enemyWarmUp';

vi.mock('../../src/enemies/enemyView', () => ({
  loadEnemyModel: vi.fn(async (name: string) => {
    if (name === 'enemy_sniper') return null;
    const model = new Group();
    model.name = name;
    model.add(new Mesh());
    return model;
  }),
}));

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
  expect(group.children.map((child) => child.name).sort()).toEqual([
    'enemy_drone',
    'enemy_gunner',
    'enemy_trooper',
  ]);
  expect(group.visible).toBe(false);
  expect(group.userData.warmUpOnly).toBe(true);
});
