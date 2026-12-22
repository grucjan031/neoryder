import { describe, expect, it } from 'vitest';
import { Box3, Mesh, Vector3 } from 'three';
import { tuning } from '../../src/core/tuning';
import { DoorView } from '../../src/render/doorView';
import { doorLookSchema } from '../../src/world/dressingSchema';
import { roomDefinitions } from '../../src/world/rooms';

const AT = { x: 3, y: 1.5, z: -10 };
const SIZE = { x: 4, y: 3, z: 1 };
const meshes = (view: DoorView) => {
  const out: Mesh[] = [];
  view.root.traverse((o) => {
    if (o instanceof Mesh) out.push(o);
  });
  return out;
};

describe('model drzwi pokoju', () => {
  it.each(doorLookSchema.options.filter((l) => l !== 'none'))(
    '%s: zamknięte wypełnia otwór, otwarte odsłania przejście',
    (look) => {
      const view = new DoorView('exit', AT, SIZE, look, -1);
      view.root.updateMatrixWorld(true);
      const box = new Box3().setFromObject(view.root);
      const size = box.getSize(new Vector3());
      expect(size.x).toBeGreaterThanOrEqual(SIZE.x - 0.01);
      expect(size.y).toBeGreaterThanOrEqual(SIZE.y - 0.01);
      expect(view.isOpen).toBe(false);
      view.setOpen(true);
      for (let t = 0; t < tuning.render.doorSlideS + 0.1; t += 1 / 60)
        view.update(1 / 60);
      expect(view.isOpen).toBe(true);
      expect(meshes(view).length).toBeLessThan(20);
      view.setOpen(false, true);
      expect(view.isOpen).toBe(false);
      view.dispose();
    },
  );
  it('none: brak modelu', () => {
    expect(meshes(new DoorView('exit', AT, SIZE, 'none', -1))).toEqual([]);
  });
  it('boss5 i boss6 mają własną scenografię wejścia', () => {
    for (const id of ['boss5', 'boss6'])
      expect(roomDefinitions.get(id)!.doorLook).toBe('none');
  });
});
