import { afterEach, describe, expect, it, vi } from 'vitest';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BufferGeometry, Group } from 'three';
import {
  prepareEnemyViews,
  referencedEnemies,
} from '../../src/enemies/prepareViews';
import { enemyDefinitions } from '../../src/enemies/registry';

afterEach(() => vi.restoreAllMocks());

const ids = (...sources: unknown[]) =>
  referencedEnemies(...sources).map(({ id }) => id);

describe('przygotowanie wyglądu wrogów za ekranem ładowania', () => {
  it('zbiera archetypy z fal i strażników, razem z tymi, które same tworzą', () => {
    const waves = [{ groups: [{ enemy: 'spider', count: 2 }] }];
    const layout = { guards: [{ enemy: 'swarmNest' }], name: 'nieznany' };
    const found = ids(waves, layout);
    expect(found).toContain('spider');
    expect(found).toContain('swarmNest');
    expect(found).toContain('swarmling');
    expect(new Set(found).size).toBe(found.length);
  });

  it('nie bierze opisu wpisu za wroga i znosi brak danych', () => {
    expect(ids(undefined, null, { id: 'spider', kind: 'drone' })).toEqual([]);
  });

  it('każdy archetyp da się przygotować bez żywego wroga, a model wczytuje się raz', async () => {
    const load = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation(() =>
        Promise.resolve({ scene: new Group(), animations: [] } as never),
      );
    const shapes = vi.spyOn(BufferGeometry.prototype, 'computeBoundingSphere');
    const all = [...enemyDefinitions.values()];
    await prepareEnemyViews(all);
    const first = load.mock.calls.map(([url]) => url);
    expect(first).toContain('/assets/models/enemy_trooper.glb');
    // Maszyny z kodu liczą swoje bryły już teraz, a nie przy pierwszym spotkaniu.
    const built = shapes.mock.calls.length;
    expect(built).toBeGreaterThan(30);
    expect(new Set(first).size).toBe(first.length);

    // Drugie przygotowanie korzysta z gotowych brył i modeli.
    shapes.mockClear();
    await prepareEnemyViews(all);
    expect(load.mock.calls.length).toBe(first.length);
    expect(shapes.mock.calls.length).toBeLessThan(built / 4);
  });

  it('przerywa, gdy scena została zamknięta', async () => {
    const load = vi.spyOn(GLTFLoader.prototype, 'loadAsync');
    await prepareEnemyViews([...enemyDefinitions.values()], () => true);
    expect(load).not.toHaveBeenCalled();
  });
});
