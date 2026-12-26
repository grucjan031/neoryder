import {
  Box3,
  Frustum,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Sphere,
  Vector3,
  Vector4,
} from 'three';
import type { Camera, Object3D } from 'three';
import type { Vec3 } from '../core/math';
import {
  hubHallVisible,
  hubLinkId,
  hubRoomAt,
  visibleHubRooms,
} from '../world/hubRooms';
import type { HubRoom } from '../world/hubRooms';

/** Zapas w dół: odbicie drzwi w wodzie widać, gdy same drzwi są już nad kadrem. */
const REFLECTION_M = 6;
/** Zapas na ruch części obiektu (skrzydła, kukiełki, wahania) przy wycinaniu przez drzwi (m). */
const SWAY_M = 0.7;
/** Drzwi bliżej oka niż tyle nie wycinają kadru. */
const DOOR_NEAR_M = 0.3;
/** Obrys drzwi ucięty tuż przed okiem: punkty za kamerą nie mają rzutu. */
const CLIP_W = 0.02;
/** Krawędzie prostopadłościanu jako pary numerów narożników (bity x, y, z). */
const EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
] as const;
/** Wycinki kadru, przez które coś widać; `null` = cały kadr, pusta lista = nic. */
type Portals = Frustum[] | null;
/** Zapas na zaokrąglenia siatek przy przypisywaniu do pomieszczenia. */
const FIT_M = 0.01;
/** Kula, w której mieści się postać z rekwizytem (m nad stopami, promień). */
const BODY = { centerM: 1, radiusM: 1.5 };

/** Statyczne wnętrza pomieszczeń w osobnych grupach, rysowane tylko wtedy, gdy widać ich drzwi. */
export class HubRoomView {
  readonly root = new Group();
  readonly groups: readonly Group[];
  /** Ściany i stropy na granicy pomieszczeń: po grupie na każdy zestaw sąsiadów. */
  readonly borders: Group[] = [];
  /** Debug (`hub cull off`): rysuj wszystko, żeby porównać kadr z wycinaniem i bez niego. */
  culling = true;
  private readonly doors: ReadonlyMap<string, Box3>;
  /** Otwory pomieszczenia; zwykle same drzwi. */
  private readonly openings: ReadonlyMap<string, readonly Box3[]>;
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private visible: ReadonlySet<string>;
  /** `rooms` = pomieszczenia, z których siatkę widać; -1 = hala. Granica należy do obu stron. */
  private readonly batches: {
    mesh: Mesh;
    box: Box3;
    low: Box3;
    rooms: readonly number[];
  }[] = [];
  /** Całe obiekty z własną animacją: chowane przez `userData.culled`, bo `visible` należy do ich modułów. */
  private readonly units: {
    object: Object3D;
    box: Box3;
    low: Box3;
    rooms: readonly number[];
  }[] = [];
  /** Obiekty hali, które po niej jeżdżą: bez pudełka, tylko razem z halą. */
  private readonly movers: Object3D[] = [];
  /** Wycinki kadru widoczne przez drzwi; `null` = oko w środku albo przy samych drzwiach. */
  private readonly portals: Portals[];
  /** Hala z wnętrza pomieszczenia: ukryta w całości albo widoczna przez jego drzwi. */
  private hallVisible = true;
  private hallPortal: Portals = null;
  /** Ostrosłupy do ponownego użycia w następnej klatce. */
  private readonly pool: Frustum[] = [];
  private used = 0;
  private readonly crop = new Matrix4();
  private readonly corners = Array.from({ length: 8 }, () => new Vector4());
  private readonly sphere = new Sphere();
  private readonly eye = new Vector3();

  constructor(private readonly rooms: readonly HubRoom[]) {
    this.root.name = 'static-rooms';
    this.groups = rooms.map(({ id }) => {
      const group = new Group();
      group.name = `static-room:${id}`;
      this.root.add(group);
      return group;
    });
    const box = (door: HubRoom['door']): Box3 =>
      new Box3(
        new Vector3(door.x0, -REFLECTION_M, door.z0),
        new Vector3(door.x1, door.y1, door.z1),
      );
    this.doors = new Map(
      rooms.flatMap(({ id, door, links = [] }): [string, Box3][] => [
        [id, box(door)],
        ...links.map((l): [string, Box3] => [
          hubLinkId(id, l.room),
          box(l.door),
        ]),
      ]),
    );
    this.openings = new Map(
      rooms.flatMap(({ id, openings }) =>
        openings
          ? [
              [
                id,
                openings.map(
                  (o) =>
                    new Box3(
                      new Vector3(o.x0, o.y0, o.z0),
                      new Vector3(o.x1, o.y1, o.z1),
                    ),
                ),
              ] as const,
            ]
          : [],
      ),
    );
    this.visible = new Set(rooms.map(({ id }) => id));
    this.portals = rooms.map(() => null);
  }

  /**
   * Przenosi do grup obiekty, które w całości mieszczą się w pomieszczeniu, a do `borders` te, które leżą
   * w dwóch naraz (mur, strop nad progiem). Przed scalaniem siatek.
   */
  collect(parents: readonly Object3D[]): void {
    const box = new Box3();
    for (const parent of parents) {
      parent.updateWorldMatrix(true, true);
      for (const child of [...parent.children]) {
        box.setFromObject(child);
        const owners = this.owners(box);
        if (owners.length > 1) this.border(owners).add(child);
        else if (owners[0]! >= 0) this.groups[owners[0]!]!.add(child);
      }
    }
  }

  /** Pomieszczenia, w których leży pudełko, choćby kawałkiem; `-1` (hala), gdy wystaje poza wszystkie. */
  private owners(box: Box3): number[] {
    const owners: number[] = [];
    let whole = false;
    this.rooms.forEach(({ rect: r }, i) => {
      if (
        box.min.x >= r.x1 - FIT_M ||
        box.max.x <= r.x0 + FIT_M ||
        box.min.z >= r.z1 - FIT_M ||
        box.max.z <= r.z0 + FIT_M
      )
        return;
      owners.push(i);
      whole ||=
        box.min.x >= r.x0 - FIT_M &&
        box.max.x <= r.x1 + FIT_M &&
        box.min.z >= r.z0 - FIT_M &&
        box.max.z <= r.z1 + FIT_M;
    });
    if (!whole) owners.push(-1);
    return owners;
  }

  private border(owners: readonly number[]): Group {
    const name = `static-border:${owners.join(',')}`;
    let group = this.borders.find((g) => g.name === name);
    if (!group) {
      group = new Group();
      group.name = name;
      group.userData.rooms = owners;
      this.borders.push(group);
      this.root.add(group);
    }
    return group;
  }

  /**
   * Scalone siatki sprawdzane prostopadłościanem zamiast kulą: długie wnętrze za plecami gracza
   * przestaje się rysować. Pudełko sięga w dół, bo to samo widać odbite w wodzie kanału.
   */
  track(roots: readonly Object3D[]): void {
    for (const root of roots) {
      const rooms = (root.userData.rooms as number[] | undefined) ?? [
        this.groups.indexOf(root as Group),
      ];
      root.updateWorldMatrix(true, true);
      for (const mesh of root.children) {
        if (!(mesh instanceof Mesh) || mesh.children.length || !mesh.visible)
          continue;
        const box = new Box3().setFromObject(mesh);
        this.batches.push({ mesh, box, low: this.mirrored(box, rooms), rooms });
      }
    }
  }

  /** Pudełko razem z odbiciem w wodzie i mokrej posadzce hali; dolny poziom się w nich nie odbija. */
  private mirrored(box: Box3, owners: readonly number[]): Box3 {
    const below = (index: number): boolean => {
      let room = this.rooms[index];
      while (room) {
        if (room.openings) return true;
        const { parent } = room;
        room = this.rooms.find(({ id }) => id === parent);
      }
      return false;
    };
    if (owners.every(below)) return box;
    const low = box.clone();
    low.min.y = Math.min(low.min.y, -REFLECTION_M);
    return low;
  }

  /**
   * Pojedyncze siatki oprawy (neony, okładziny, naklejki): pokój wybiera ich położenie,
   * a siatkę na granicy widać z obu stron.
   */
  trackLoose(roots: readonly Object3D[]): void {
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      for (const mesh of root.children) {
        if (
          !(mesh instanceof Mesh) ||
          mesh instanceof InstancedMesh ||
          mesh.children.length ||
          mesh.userData.particleKind ||
          !mesh.visible
        )
          continue;
        const box = new Box3().setFromObject(mesh);
        const rooms = this.owners(box);
        this.batches.push({ mesh, box, low: this.mirrored(box, rooms), rooms });
      }
    }
  }

  /**
   * Meble, zabawki i znaczniki spoza scalonych siatek. Obiekt w całości w jednym pomieszczeniu (albo w hali)
   * znika razem z nim; rozciągnięty przez kilka schodzi do dzieci. Światła i instancje poza kontrolą kadru zostają zawsze.
   */
  gate(roots: readonly Object3D[], movers: readonly Object3D[] = []): void {
    const moving = new Set(movers);
    this.movers.push(...movers);
    const place = (object: Object3D): void => {
      if (moving.has(object)) return;
      let free = false;
      object.traverse((node) => {
        free ||=
          (node as { isLight?: boolean }).isLight === true ||
          // Instancje ustawiane dopiero w pierwszej klatce (stożki lamp) nie mają jeszcze pudełka.
          (node instanceof InstancedMesh && !node.frustumCulled);
      });
      const box = new Box3().setFromObject(object);
      if (box.isEmpty()) return;
      const rooms = this.owners(box);
      // Rozciągnięty przez kilka pomieszczeń: osobno każda jego część.
      const loose = rooms.length > 1 && rooms.includes(-1);
      if (!free && !loose) {
        box.expandByScalar(SWAY_M);
        this.units.push({ object, box, low: this.mirrored(box, rooms), rooms });
      } else if (!(object as { isMesh?: boolean }).isMesh)
        object.children.forEach(place);
    };
    for (const root of roots) {
      root.updateWorldMatrix(true, true);
      place(root);
    }
  }

  cull(camera: Camera): void {
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    this.eye.copy(camera.position);
    this.visible = visibleHubRooms(this.rooms, camera.position, ({ id }) =>
      this.frustum.intersectsBox(this.doors.get(id)!),
    );
    this.rooms.forEach(({ id }, i) => {
      this.groups[i]!.visible = this.visible.has(id);
    });
    const here = hubRoomAt(this.rooms, camera.position.x, camera.position.z);
    this.used = 0;
    this.rooms.forEach((room, i) => {
      if (room === here || !this.visible.has(room.id)) {
        this.portals[i] = null;
        return;
      }
      // Sąsiada, przez którego się weszło, widać przez drzwi pokoju, w którym stoi oko.
      const link = this.linkDoor(here, room);
      this.portals[i] = link
        ? this.through([link])
        : this.throughDoor(here?.parent === room.id ? here.id : room.id);
      if (this.portals[i]?.length === 0) this.groups[i]!.visible = false;
    });
    this.hallVisible = hubHallVisible(this.rooms, here, this.visible);
    this.hallPortal = here && this.hallVisible ? this.toHall(here) : null;
    if (this.hallPortal?.length === 0) this.hallVisible = false;
    // Spod posadzki hali odbić w niej nie widać.
    const above = camera.position.y > 0;
    for (const { mesh, box: solid, low, rooms } of this.batches)
      mesh.visible = this.sees(rooms, above ? low : solid);
    for (const { object, box: solid, low, rooms } of this.units)
      object.userData.culled = !this.sees(rooms, above ? low : solid, true);
    for (const object of this.movers)
      object.userData.culled = !this.hallVisible;
    if (this.culling) return;
    for (const group of this.groups) group.visible = true;
    for (const { mesh } of this.batches) mesh.visible = true;
    for (const { object } of this.units) object.userData.culled = false;
    for (const object of this.movers) object.userData.culled = false;
  }

  /** Czy pudełko widać z oka przez któreś z pomieszczeń, w których leży; `loose` = kadr sprawdza kto inny. */
  private sees(rooms: readonly number[], box: Box3, loose = false): boolean {
    return rooms.some((room) => {
      if (
        room < 0 ? !this.hallVisible : !this.visible.has(this.rooms[room]!.id)
      )
        return false;
      const portals = room < 0 ? this.hallPortal : this.portals[room]!;
      return portals
        ? portals.some((portal) => portal.intersectsBox(box))
        : loose || this.frustum.intersectsBox(box);
    });
  }

  /** Dodatkowe drzwi między pomieszczeniami, jeśli to przez nie widać `room`. */
  private linkDoor(here: HubRoom | null, room: HubRoom): Box3 | undefined {
    if (!here) return undefined;
    const door =
      this.doors.get(hubLinkId(here.id, room.id)) ??
      this.doors.get(hubLinkId(room.id, here.id));
    return door && this.frustum.intersectsBox(door) ? door : undefined;
  }

  /** Hala z pomieszczenia w głębi: każde następne drzwi muszą być widoczne przez poprzednie. */
  private toHall(here: HubRoom): Portals {
    let portals = this.throughDoor(here.id);
    for (let room = here; room.parent !== undefined;) {
      const next = this.rooms.find(({ id }) => id === room.parent);
      if (!next) break;
      const door = this.doors.get(next.id)!;
      if (portals && !portals.some((portal) => portal.intersectsBox(door)))
        return [];
      portals = this.throughDoor(next.id);
      room = next;
    }
    return portals;
  }

  private throughDoor(id: string): Portals {
    return this.through(this.openings.get(id) ?? [this.doors.get(id)!]);
  }

  private through(openings: readonly Box3[]): Portals {
    const portals: Frustum[] = [];
    for (const box of openings) {
      if (box.distanceToPoint(this.eye) <= DOOR_NEAR_M) return null;
      const portal = this.portal(box);
      if (portal) portals.push(portal);
    }
    return portals;
  }

  /** Ostrosłup z oka przez obrys drzwi: `matrix` przycięta do ich prostokąta na ekranie; `null` = poza kadrem. */
  private portal(door: Box3): Frustum | null {
    let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
    const take = (x: number, y: number, w: number): void => {
      x0 = Math.min(x0, x / w);
      x1 = Math.max(x1, x / w);
      y0 = Math.min(y0, y / w);
      y1 = Math.max(y1, y / w);
    };
    this.corners.forEach((corner, i) => {
      corner
        .set(
          i & 1 ? door.max.x : door.min.x,
          i & 2 ? door.max.y : door.min.y,
          i & 4 ? door.max.z : door.min.z,
          1,
        )
        .applyMatrix4(this.matrix);
      if (corner.w >= CLIP_W) take(corner.x, corner.y, corner.w);
    });
    // Krawędź przechodząca za kamerę kończy się tuż przed okiem.
    for (const [from, to] of EDGES) {
      const a = this.corners[from]!;
      const b = this.corners[to]!;
      if (a.w >= CLIP_W === b.w >= CLIP_W) continue;
      const k = (CLIP_W - a.w) / (b.w - a.w);
      take(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, CLIP_W);
    }
    x0 = Math.max(x0, -1);
    x1 = Math.min(x1, 1);
    y0 = Math.max(y0, -1);
    y1 = Math.min(y1, 1);
    // Zaokrąglenie na krawędzi kadru nie może zgasić otworu, który ledwo widać.
    if (!(x1 - x0 > 1e-4 && y1 - y0 > 1e-4)) return null;
    const sx = 2 / (x1 - x0);
    const sy = 2 / (y1 - y0);
    this.crop
      .set(
        sx,
        0,
        0,
        (-sx * (x0 + x1)) / 2,
        0,
        sy,
        0,
        (-sy * (y0 + y1)) / 2,
        0,
        0,
        1,
        0,
        0,
        0,
        0,
        1,
      )
      .multiply(this.matrix);
    const portal = (this.pool[this.used++] ??= new Frustum());
    return portal.setFromProjectionMatrix(this.crop);
  }

  /** Czy pomieszczenie jest w tej klatce rysowane. */
  shows(id: string): boolean {
    return this.visible.has(id);
  }

  /** Czy postać w tym punkcie stoi w pomieszczeniu, w którym w tej klatce jej nie widać. */
  hides({ x, y = 0, z }: Pick<Vec3, 'x' | 'z'> & { y?: number }): boolean {
    const room = hubRoomAt(this.rooms, x, z);
    if (room ? !this.visible.has(room.id) : !this.hallVisible) return true;
    const portals = room
      ? this.portals[this.rooms.indexOf(room)]
      : this.hallPortal;
    if (!portals) return false;
    this.sphere.center.set(x, y + BODY.centerM, z);
    this.sphere.radius = BODY.radiusM;
    return !portals.some((portal) => portal.intersectsSphere(this.sphere));
  }
}
