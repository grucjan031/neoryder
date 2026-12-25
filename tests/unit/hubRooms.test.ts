import { expect, it } from 'vitest';
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
} from 'three';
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

it('z peronów i mostka Dolna jest za rogiem, chyba że oko trafia przez obie bramy', () => {
  // Skośny promień przez śluzę: im dalej na północ stoi oko, tym głębiej w halę sięga.
  for (const [z, from] of [
    [-12.5, 22],
    [-7.6, 6],
    [0, -17],
    [2.5, -27],
  ] as const)
    for (let x = from; x <= 27; x += 1)
      expect(seen(x, z), `${x}, ${z}`).not.toContain('dolna');
  expect(seen(22, -7.6)).toContain('forge');
  // Schody kurierów leżą przed drugą bramą, więc jej próg ich nie zasłania.
  expect(seen(-27, -3)).toContain('dolna_shaft');
});

it('luźne siatki oprawy znikają razem z pomieszczeniem, a te na granicy zostają', () => {
  const view = new HubRoomView(rooms);
  const root = new Group();
  const sign = (x: number, z: number) => {
    const mesh = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial());
    mesh.position.set(x, 2, z);
    root.add(mesh);
    return mesh;
  };
  const inDolna = sign(-47.2, 40);
  const inHall = sign(0, 0);
  const gate = sign(-28.2, 0);
  view.trackLoose([root]);
  const camera = new PerspectiveCamera(80, 16 / 9, 0.05, 200);
  const look = (x: number, z: number, atX: number, atZ: number) => {
    camera.position.set(x, 1.65, z);
    camera.lookAt(atX, 1.65, atZ);
    camera.updateMatrixWorld();
    view.cull(camera);
  };
  look(22, 0, -50, 0);
  expect([inDolna, inHall, gate].map((m) => m.visible)).toEqual([
    false,
    true,
    true,
  ]);
  look(-47.2, 12, -47.2, 60);
  expect([inDolna, inHall].map((m) => m.visible)).toEqual([true, false]);
});

it('przez bramę i okna Kuźni widać tylko to, co się w nich mieści; meble hali znikają razem z nią', () => {
  const view = new HubRoomView(rooms);
  const props = new Group();
  const thing = (x: number, y: number, z: number) => {
    const mesh = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
    mesh.position.set(x, y, z);
    props.add(new Group().add(mesh));
    return () => mesh.parent!.userData.culled !== true;
  };
  const hall = thing(0, 1, 0);
  const deep = thing(-47.2, -4, 60);
  const near = thing(-47.2, -4, 24);
  const corner = thing(-59, -4, 24);
  view.gate([props]);
  const camera = new PerspectiveCamera(90, 16 / 9, 0.05, 200);
  const look = (x: number, y: number, z: number, atX: number, atZ: number) => {
    camera.position.set(x, y, z);
    camera.lookAt(atX, y, atZ);
    camera.updateMatrixWorld();
    view.cull(camera);
  };
  // Z Kuźni na południe: głąb Dolnej przez bramę tak, ale nie to, co chowa się pod progiem ani za murem.
  look(-47.5, 1.65, -6, -47.5, 60);
  expect([hall(), deep(), near(), corner()]).toEqual([
    false,
    true,
    false,
    false,
  ]);
  expect(view.hides({ x: -47.2, y: -4.8, z: 24 })).toBe(true);
  expect(view.hides({ x: -47.2, y: -4.8, z: 60 })).toBe(false);
  look(-47.2, -3.2, 20, -47.2, 60);
  expect([hall(), deep(), near()]).toEqual([false, true, true]);
  look(-20, 1.65, 0, 20, 0);
  expect([hall(), deep()]).toEqual([true, false]);
});

it('mur między pomieszczeniami widać z obu stron, także gdy drzwi są poza kadrem', () => {
  const view = new HubRoomView(rooms);
  const world = new Group();
  // Mur pod tarasem Dolnej: leży w Dolnej, a końcami wystaje poza Kuźnię i poza halę stacji.
  const wall = new Mesh(new BoxGeometry(27, 5, 0.4), new MeshBasicMaterial());
  wall.position.set(-47.2, -2.5, 9.6);
  world.add(wall);
  view.collect([world]);
  view.track([world, ...view.groups, ...view.borders]);
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200);
  const look = (x: number, y: number, z: number, atX: number, atZ: number) => {
    camera.position.set(x, y, z);
    camera.lookAt(atX, y - 1, atZ);
    camera.updateMatrixWorld();
    view.cull(camera);
  };
  look(-55, -3.2, 14, -56, 9);
  expect(wall.visible).toBe(true);
  look(-55, -3.2, 14, -55, 60);
  expect(wall.visible).toBe(false);
});

it('instancje bez kontroli kadru (stożki lamp) nie znikają z pomieszczenia', () => {
  const view = new HubRoomView(rooms);
  const cones = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshBasicMaterial(),
    2,
  );
  cones.frustumCulled = false;
  const root = new Group().add(cones);
  view.gate([root]);
  const camera = new PerspectiveCamera(60, 16 / 9, 0.05, 200);
  camera.position.set(-4, 1.65, -19);
  camera.lookAt(-4, 1.65, -24);
  camera.updateMatrixWorld();
  view.cull(camera);
  expect([root, cones].some((o) => o.userData.culled === true)).toBe(false);
});
