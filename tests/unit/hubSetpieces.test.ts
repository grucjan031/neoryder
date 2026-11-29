import { Group, InstancedMesh } from 'three';
import { expect, it, vi } from 'vitest';
import demo from '../../src/data/scenes/hubSetpieces.json';
import { initPhysics } from '../../src/physics';
import { CityDressing } from '../../src/render/city/dressing';
import { resolveTheme } from '../../src/render/themes';
import { blockCollider, blockQuaternion } from '../../src/scenes/staticBlocks';
import { setPieceSchema } from '../../src/world/dressingSchema';
import { loadHubLayout } from '../../src/world/hubSchema';
import { loadRoom } from '../../src/world/roomSchema';
import { lifeLayout } from '../fixtures/hubLife';
import yard from './fixtures/legacyYard.json';

it('hub i pokój przyjmują te same tablice, snopy i tafle', () => {
  expect(loadHubLayout(demo).setPieces).toEqual(demo.setPieces);
  expect(loadRoom({ ...yard, setPieces: demo.setPieces }).setPieces).toEqual(
    demo.setPieces,
  );
  const [board, shaft, water] = demo.setPieces;
  for (const invalid of [
    { ...board, rows: [12] },
    { ...board, size: { w: 0, h: 1 } },
    { ...shaft, color: '#ff0000' },
    { ...shaft, intensity: -1 },
    { ...shaft, size: { x: 1, z: 1 } },
    { ...water, size: { x: 1, z: 0 } },
    { ...water, drips: [{ x: 1, z: 1 }] },
  ])
    expect(setPieceSchema.safeParse(invalid).success).toBe(false);
});

it('tylko render przesuwa deszcz i zwalnia obie pule instancji', () => {
  const root = new Group();
  const dressing = new CityDressing(
    root,
    loadHubLayout(demo),
    resolveTheme('hideout'),
    0,
    'test',
  );
  const pools: InstancedMesh[] = [];
  root.getObjectByName('lightShaft')!.traverse((node) => {
    if (node instanceof InstancedMesh) pools.push(node);
  });
  expect(pools).toHaveLength(2);
  const releases = pools.map((pool) => vi.spyOn(pool, 'dispose'));
  const drops = pools[0]!.instanceMatrix;
  const initial = drops.array.slice();
  dressing.step(1);
  expect(drops.array).toEqual(initial);
  dressing.render(0.1, undefined);
  expect(drops.array).not.toEqual(initial);
  dressing.dispose();
  expect(root.children).toHaveLength(0);
  releases.forEach((spy) => expect(spy).toHaveBeenCalledOnce());
});

it('Rapier dostaje kwaternion rampy i środek z layoutu', async () => {
  const rapier = await initPhysics();
  const world = new rapier.World({ x: 0, y: 0, z: 0 });
  try {
    const ramp = loadHubLayout(demo).blocks.find((b) => b.rotation)!;
    const body = world.createCollider(
      blockCollider(
        rapier.ColliderDesc,
        ramp.size,
        ramp.position,
        blockQuaternion(ramp.rotation),
      ),
    );
    const angle = ramp.rotation!.x / 2;
    expect(body.rotation().x).toBeCloseTo(Math.sin(angle));
    expect(body.rotation().w).toBeCloseTo(Math.cos(angle));
    expect(body.translation().y).toBeCloseTo(ramp.position.y);
  } finally {
    world.free();
  }
});

it('galeria podpiera stojących i całą trasę pomiędzy sąsiednimi płytami', () => {
  const layout = lifeLayout();
  const [kid, friend] = layout.npcs!;
  const elevated = (n: NonNullable<typeof layout.npcs>[number]) => ({
    ...n,
    position: { ...n.position, y: 5.5 },
  });
  const plate = (x: number, width: number) => ({
    position: { x, y: 5.25, z: 1.5 },
    size: { x: width, y: 0.5, z: 5 },
    walkable: true,
  });
  const gallery = {
    ...layout,
    npcs: [elevated(kid!), elevated(friend!)],
    blocks: [...layout.blocks, plate(0, 4), plate(4, 4)],
  };
  expect(() => loadHubLayout(gallery)).not.toThrow();
  expect(() => loadHubLayout({ ...gallery, blocks: layout.blocks })).toThrow(
    /walkable/,
  );
  expect(() =>
    loadHubLayout({
      ...gallery,
      blocks: [...layout.blocks, plate(0, 4), plate(4.01, 4)],
    }),
  ).toThrow(/Trasa/);
  expect(() =>
    loadHubLayout({
      ...gallery,
      npcs: [
        {
          ...elevated(kid!),
          route: {
            points: [
              { x: 0, z: 0 },
              { x: 4, y: 0, z: 0 },
            ],
          },
        },
      ],
    }),
  ).toThrow(/poziomie NPC/);
  expect(() =>
    loadHubLayout({
      ...gallery,
      stations: [{ ...layout.stations[0], position: { x: 0, y: 5.5, z: 0 } }],
    }),
  ).toThrow(/Stacja musi/);
});
