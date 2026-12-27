import { beforeEach, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh } from 'three';
import { LevelGateView } from '../../src/render/levelGateView';
import * as cityModels from '../../src/render/cityModels';
import { levelGateLookSchema } from '../../src/world/levelSchema';
import { levelDefinitions } from '../../src/world/levels';

/** Skrzydło 3 × 4 m z podstawą na podłodze. */
function leaf(): Group {
  const root = new Group();
  const mesh = new Mesh(new BoxGeometry(3, 4, 0.3));
  mesh.position.y = 2;
  root.add(mesh);
  return root;
}
const look = (open: string, extra = {}) =>
  levelGateLookSchema.parse({
    models: [{ model: 'brama', position: { x: 10, y: 0, z: 1 } }],
    open,
    ...extra,
  });
async function view(open: string, extra = {}) {
  const gate = new LevelGateView(look(open, extra), 1);
  expect(await gate.load()).toBe(true);
  return gate;
}
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(cityModels, 'cloneCityModel').mockImplementation(async () => leaf());
});

it('pierwsze ustawienie jest natychmiastowe i bez sygnału (wznowienie z checkpointu)', async () => {
  const gate = await view('sink');
  expect(gate.set(true)).toBe(false);
  expect(gate.root.visible).toBe(false);
});

it('otwarcie trwa openS, po nim brama znika; zamknięcie wraca do początku', async () => {
  const gate = await view('sink');
  gate.set(false);
  expect(gate.set(true)).toBe(true);
  gate.update(0.5);
  expect(gate.root.visible).toBe(true);
  expect(gate.root.position.y).toBeCloseTo(-2.05);
  gate.update(0.5);
  expect(gate.root.visible).toBe(false);
  expect(gate.set(false)).toBe(true);
  gate.update(1);
  expect(gate.root.visible).toBe(true);
  expect(gate.root.position.y).toBeCloseTo(0);
});

it('roleta zwija się do góry: górna krawędź zostaje pod nadprożem', async () => {
  const gate = await view('roll');
  gate.set(false);
  gate.set(true);
  gate.update(0.6);
  const object = gate.root.children[0]!;
  expect(object.scale.y).toBeLessThan(0.5);
  expect(object.position.y + 4 * object.scale.y).toBeCloseTo(4);
});

it('przesuw idzie po wskazanej osi o travelM', async () => {
  const gate = await view('slide', { axis: 'z', travelM: 6 });
  gate.set(false);
  gate.set(true);
  gate.update(0.5);
  expect(gate.root.position.x).toBe(0);
  expect(gate.root.position.z).toBeCloseTo(3);
});

it('wygląd bramy zasłania jej kolizję, a skrzydła stoją przy bloku', () => {
  let checked = 0;
  for (const level of levelDefinitions.values())
    for (const gate of level.gates ?? []) {
      if (!gate.look) continue;
      checked++;
      for (const model of gate.look.models) {
        const { position, size } = gate.block;
        for (const axis of ['x', 'z'] as const)
          expect(
            Math.abs(model.position[axis] - position[axis]),
            `${level.id}/${gate.id}`,
          ).toBeLessThanOrEqual(size[axis] / 2 + 0.6);
      }
    }
  expect(checked).toBeGreaterThan(0);
});
