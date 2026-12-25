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
/** Drzwi bliżej oka niż tyle nie wycinają kadru. */
const DOOR_NEAR_M = 0.3;
/** Zapas na zaokrąglenia siatek przy przypisywaniu do pomieszczenia. */
const FIT_M = 0.01;
/** Kula, w której mieści się postać z rekwizytem (m nad stopami, promień). */
const BODY = { centerM: 1, radiusM: 1.5 };

/** Statyczne wnętrza pomieszczeń w osobnych grupach, rysowane tylko wtedy, gdy widać ich drzwi. */
export class HubRoomView {
  readonly root = new Group();
  readonly groups: readonly Group[];
  private readonly doors: ReadonlyMap<string, Box3>;
  private readonly frustum = new Frustum();
  private readonly matrix = new Matrix4();
  private visible: ReadonlySet<string>;
  /** `room` = indeks pomieszczenia, w którym leży siatka; -1 = hala. */
  private readonly batches: { mesh: Mesh; box: Box3; room: number }[] = [];
  /** Wycinek kadru widoczny przez drzwi; `null` = oko w środku albo przy samych drzwiach. */
  private readonly portals: (Frustum | null)[];
  /** Hala z wnętrza pomieszczenia: ukryta w całości albo widoczna przez jego drzwi. */
  private hallVisible = true;
  private hallPortal: Frustum | null = null;
  private readonly hallFrustum = new Frustum();
  private readonly crop = new Matrix4();
  private readonly corner = new Vector4();
  private readonly sphere = new Sphere();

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
    this.visible = new Set(rooms.map(({ id }) => id));
    this.portals = rooms.map(() => null);
  }

  /** Przenosi do grup obiekty, które w całości mieszczą się w pomieszczeniu. Przed scalaniem siatek. */
  collect(parents: readonly Object3D[]): void {
    const box = new Box3();
    for (const parent of parents) {
      parent.updateWorldMatrix(true, true);
      for (const child of [...parent.children]) {
        box.setFromObject(child);
        const index = this.rooms.findIndex(
          ({ rect }) =>
            box.min.x >= rect.x0 - FIT_M &&
            box.max.x <= rect.x1 + FIT_M &&
            box.min.z >= rect.z0 - FIT_M &&
            box.max.z <= rect.z1 + FIT_M,
        );
        if (index >= 0) this.groups[index]!.add(child);
      }
    }
  }

  /**
   * Scalone siatki sprawdzane prostopadłościanem zamiast kulą: długie wnętrze za plecami gracza
   * przestaje się rysować. Pudełko sięga w dół, bo to samo widać odbite w wodzie kanału.
   */
  track(roots: readonly Object3D[]): void {
    for (const root of roots) {
      const room = this.groups.indexOf(root as Group);
      root.updateWorldMatrix(true, true);
      for (const mesh of root.children) {
        if (!(mesh instanceof Mesh) || mesh.children.length || !mesh.visible)
          continue;
        const box = new Box3().setFromObject(mesh);
        box.min.y = Math.min(box.min.y, -REFLECTION_M);
        this.batches.push({ mesh, box, room });
      }
    }
  }

  /**
   * Pojedyncze siatki oprawy (neony, okładziny, naklejki): pokój wybiera ich położenie. Siatka
   * leżąca na granicy pomieszczeń zostaje bez zmian, a hala bierze tylko to, co jest poza nimi.
   */
  trackLoose(roots: readonly Object3D[]): void {
    const contains = ({ rect: r }: HubRoom, { min, max }: Box3): boolean =>
      min.x >= r.x0 && max.x <= r.x1 && min.z >= r.z0 && max.z <= r.z1;
    const touches = ({ rect: r }: HubRoom, { min, max }: Box3): boolean =>
      min.x < r.x1 && max.x > r.x0 && min.z < r.z1 && max.z > r.z0;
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
        const room = this.rooms.findIndex((r) => contains(r, box));
        if (room < 0 && this.rooms.some((r) => touches(r, box))) continue;
        box.min.y = Math.min(box.min.y, -REFLECTION_M);
        this.batches.push({ mesh, box, room });
      }
    }
  }

  cull(camera: Camera): void {
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      ),
    );
    this.visible = visibleHubRooms(this.rooms, camera.position, ({ id }) =>
      this.frustum.intersectsBox(this.doors.get(id)!),
    );
    this.rooms.forEach(({ id }, i) => {
      this.groups[i]!.visible = this.visible.has(id);
    });
    const here = hubRoomAt(this.rooms, camera.position.x, camera.position.z);
    this.rooms.forEach((room, i) => {
      this.portals[i] =
        room === here || !this.visible.has(room.id)
          ? null
          : // Sąsiada, przez którego się weszło, widać przez drzwi pokoju, w którym stoi oko.
            this.portal(
              this.linkDoor(here, room) ??
                this.doors.get(here?.parent === room.id ? here.id : room.id)!,
              this.portals[i],
            );
    });
    this.hallVisible = hubHallVisible(this.rooms, here, this.visible);
    this.hallPortal =
      here && this.hallVisible
        ? this.portal(this.doors.get(here.id)!, this.hallFrustum)
        : null;
    for (const { mesh, box, room } of this.batches)
      mesh.visible =
        (room < 0
          ? this.hallVisible
          : this.visible.has(this.rooms[room]!.id)) &&
        (
          (room < 0 ? this.hallPortal : this.portals[room]) ?? this.frustum
        ).intersectsBox(box);
  }

  /** Dodatkowe drzwi między pomieszczeniami, jeśli to przez nie widać `room`. */
  private linkDoor(here: HubRoom | null, room: HubRoom): Box3 | undefined {
    if (!here) return undefined;
    const door =
      this.doors.get(hubLinkId(here.id, room.id)) ??
      this.doors.get(hubLinkId(room.id, here.id));
    return door && this.frustum.intersectsBox(door) ? door : undefined;
  }

  /** Ostrosłup z oka przez obrys drzwi: `matrix` przycięta do ich prostokąta na ekranie. */
  private portal(door: Box3, reuse: Frustum | null | undefined) {
    let [x0, x1, y0, y1] = [1, -1, 1, -1];
    for (let i = 0; i < 8; i++) {
      const p = this.corner
        .set(
          i & 1 ? door.max.x : door.min.x,
          i & 2 ? door.max.y : door.min.y,
          i & 4 ? door.max.z : door.min.z,
          1,
        )
        .applyMatrix4(this.matrix);
      if (p.w <= DOOR_NEAR_M) return null;
      x0 = Math.min(x0, p.x / p.w);
      x1 = Math.max(x1, p.x / p.w);
      y0 = Math.min(y0, p.y / p.w);
      y1 = Math.max(y1, p.y / p.w);
    }
    x0 = Math.max(x0, -1);
    x1 = Math.min(x1, 1);
    y0 = Math.max(y0, -1);
    y1 = Math.min(y1, 1);
    if (x1 - x0 < 1e-4 || y1 - y0 < 1e-4) return null;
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
    return (reuse ?? new Frustum()).setFromProjectionMatrix(this.crop);
  }

  /** Czy pomieszczenie jest w tej klatce rysowane. */
  shows(id: string): boolean {
    return this.visible.has(id);
  }

  /** Czy postać w tym punkcie stoi w pomieszczeniu, w którym w tej klatce jej nie widać. */
  hides({ x, y = 0, z }: Pick<Vec3, 'x' | 'z'> & { y?: number }): boolean {
    const room = hubRoomAt(this.rooms, x, z);
    if (room ? !this.visible.has(room.id) : !this.hallVisible) return true;
    const portal = room
      ? this.portals[this.rooms.indexOf(room)]
      : this.hallPortal;
    if (!portal) return false;
    this.sphere.center.set(x, y + BODY.centerM, z);
    this.sphere.radius = BODY.radiusM;
    return !portal.intersectsSphere(this.sphere);
  }
}
