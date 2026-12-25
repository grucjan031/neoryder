import { expect, it } from 'vitest';
import { BoxGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera } from 'three';
import { HubRoomView } from '../../src/scenes/hubRoomView';
import hideoutData from '../../src/data/hub/hideout.json';
import {
  hubHallVisible,
  hubRoomAt,
  visibleHubRooms,
} from '../../src/world/hubRooms';
import { loadHubLayout } from '../../src/world/hubSchema';

const layout = loadHubLayout(hideoutData);
const rooms = layout.rooms!;
const seen = (
  x: number,
  z: number,
  inView: readonly string[] | 'all' = 'all',
) =>
  [
    ...visibleHubRooms(
      rooms,
      { x, y: 1.6, z },
      ({ id }) => inView === 'all' || inView.includes(id),
    ),
  ].sort();

it('każde pomieszczenie ma drzwi, które nie są zabudowane', () => {
  expect(rooms.map(({ id }) => id).sort()).toEqual([
    'bar',
    'clinic',
    'dolna',
    'dolna_armory',
    'dolna_hospital',
    'dolna_press',
    'dolna_shaft',
    'dorm',
    'forge',
    'memorial',
    'mentor',
    'pumps',
    'server',
    'store',
  ]);
  for (const { id, door } of rooms) {
    // Prześwit Dolnej obejmuje bramę i okna obok niej; przejściem jest brama.
    const x = id === 'dolna' ? -47.2 : (door.x0 + door.x1) / 2;
    const z = (door.z0 + door.z1) / 2;
    const blocking = layout.blocks.filter(
      ({ position: p, size: s }) =>
        Math.abs(p.x - x) < s.x / 2 &&
        Math.abs(p.z - z) < s.z / 2 &&
        Math.abs(p.y - (door.y1 - 1.4)) < s.y / 2,
    );
    expect(blocking, id).toEqual([]);
  }
});

it('z hali decyduje kadr, a pomieszczenie z graczem jest zawsze', () => {
  expect(hubRoomAt(rooms, 0, 0)).toBeNull();
  // Dolna leży za Kuźnią i jej drzwi patrzą na południe: z hali jej nie widać nigdy.
  expect(seen(0, 0)).toEqual(
    rooms
      .map(({ id }) => id)
      .filter((id) => !id.startsWith('dolna'))
      .sort(),
  );
  expect(seen(0, 0, ['bar'])).toEqual(['bar']);
  expect(seen(-8, -18, [])).toEqual(['bar']);
});

it('ze środka widać tylko to, co mieści się w prześwicie własnych drzwi', () => {
  // Punkt startu: śluza zasłania bar, serwerownię i ścianę zaginionych, dalekie drzwi pomp mieszczą się na styk.
  expect(seen(-47.5, 0)).toEqual([
    'dolna',
    'dolna_shaft',
    'dorm',
    'forge',
    'pumps',
  ]);
  // Obie sale podstawowe są ślepe: z ich głębi nie rysuje się żadna inna.
  expect(seen(-22, -20)).toEqual(['store']);
  expect(seen(10, -18)).toEqual(['dorm']);
  // Z baru na wprost widać drzwi po drugiej stronie hali, ale nie drzwi obok ani Kuźnię.
  expect(seen(-8, -22)).not.toContain('forge');
  expect(seen(-8.5, -14.5)).toContain('server');
  // Przy samych drzwiach śluzy kąt jest już szeroki.
  expect(seen(-28.7, 0)).toContain('bar');
});

it('Dolna: sale boczne z hali, schody kurierów w obie strony, hala stacji tylko przez Kuźnię', () => {
  const at = (x: number, z: number) => hubRoomAt(rooms, x, z)?.id;
  expect([at(-47, 40), at(-28, 30), at(-30, 9), at(-31, 3)]).toEqual([
    'dolna',
    'dolna_hospital',
    'dolna_shaft',
    'forge',
  ]);
  expect(seen(-47, 40, ['dolna_press'])).toEqual(['dolna', 'dolna_press']);
  expect(seen(-40, 14.5, ['dolna>dolna_shaft'])).toEqual([
    'dolna',
    'dolna_shaft',
  ]);
  expect(seen(-31, 14.5, ['dolna>dolna_shaft'])).toEqual([
    'dolna',
    'dolna_shaft',
  ]);
  const dolna = hubRoomAt(rooms, -47, 40);
  expect(hubHallVisible(rooms, dolna, new Set(['dolna']))).toBe(false);
  expect(hubHallVisible(rooms, dolna, new Set(['dolna', 'forge']))).toBe(true);
  expect(hubHallVisible(rooms, null, new Set())).toBe(true);
});

it('część Kuźni za plecami gracza w śluzie się nie rysuje, a ta w kadrze tak', () => {
  const view = new HubRoomView(rooms);
  const forge = view.groups[rooms.findIndex(({ id }) => id === 'forge')]!;
  const part = (x: number) => {
    const mesh = new Mesh(new BoxGeometry(8, 4, 16), new MeshBasicMaterial());
    mesh.position.set(x, 2, 0);
    forge.add(mesh);
    return mesh;
  };
  const back = part(-44);
  const here = part(-30);
  view.track(view.groups);
  const camera = new PerspectiveCamera(80, 16 / 9, 0.05, 200);
  camera.position.set(-29, 1.65, 0);
  const look = (x: number) => {
    camera.lookAt(x, 1.65, 0);
    camera.updateMatrixWorld();
    view.cull(camera);
  };
  look(0);
  expect(forge.visible).toBe(true);
  expect([back.visible, here.visible]).toEqual([false, true]);
  look(-50);
  expect([back.visible, here.visible]).toEqual([true, true]);
});
