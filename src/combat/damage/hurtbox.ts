import type {
  Collider,
  Ray,
  Rotation,
  Shape,
  Vector,
  World,
} from '@dimforge/rapier3d-compat';
import type { EntityId } from '../../core/events';
import { tuning } from '../../core/tuning';

/** Collider przyjmujący obrażenia. multiplier: np. 1.5 dla głowy. */
export interface Hurtbox {
  entity: EntityId;
  colliderHandle: number;
  multiplier: number;
  headshot?: boolean;
  zone?: 'head' | 'chest' | 'pelvis' | 'armL' | 'armR' | 'legL' | 'legR';
  /** Klatka wroga ze szkieletem: collider głowy, na którą zachodzi. Czyta go `struckHurtbox`. */
  headHandle?: number;
}

/** Indeks hurtboxów po uchwycie collidera Rapier. */
export class Hurtboxes {
  private readonly byHandle = new Map<number, Hurtbox>();

  add(
    entity: EntityId,
    collider: Collider | number,
    multiplier = 1,
    headshot = false,
  ): Hurtbox {
    const colliderHandle =
      typeof collider === 'number' ? collider : collider.handle;
    const box = {
      entity,
      colliderHandle,
      multiplier,
      ...(headshot ? { headshot } : {}),
    };
    this.byHandle.set(colliderHandle, box);
    return box;
  }

  get(colliderHandle: number): Hurtbox | undefined {
    return this.byHandle.get(colliderHandle);
  }

  values(): IterableIterator<Hurtbox> {
    return this.byHandle.values();
  }

  removeEntity(entity: EntityId): void {
    for (const [handle, box] of this.byHandle)
      if (box.entity === entity) this.byHandle.delete(handle);
  }

  clear(): void {
    this.byHandle.clear();
  }
}

/**
 * Hurtbox trafiony promieniem. Kapsuła klatki jest szersza od szyi i zachodzi na głowę, więc strzał w hełm wchodzi
 * najpierw w klatkę. Gdy głowa leży na tej samej linii nie dalej niż promień klatki za wejściem, a linia mija jej
 * środek dość blisko (`damage.headThroughChest`), liczy się głowa. Muśnięcie szyi zostaje klatką.
 * Kierunek promienia musi być jednostkowy.
 */
export function struckHurtbox(
  world: World,
  hurtboxes: Hurtboxes,
  ray: Ray,
  hit: { collider: Collider; timeOfImpact: number },
): Hurtbox | undefined {
  const box = hurtboxes.get(hit.collider.handle);
  if (box?.headHandle === undefined) return box;
  const head = world.getCollider(box.headHandle);
  const reach = hit.timeOfImpact + hit.collider.radius();
  if (!head?.intersectsRay(ray, reach)) return box;
  const center = head.translation();
  const to = {
    x: center.x - ray.origin.x,
    y: center.y - ray.origin.y,
    z: center.z - ray.origin.z,
  };
  const along = to.x * ray.dir.x + to.y * ray.dir.y + to.z * ray.dir.z;
  const missSq = to.x ** 2 + to.y ** 2 + to.z ** 2 - along ** 2;
  const core = head.radius() * tuning.damage.headThroughChest;
  return missSq <= core ** 2 ? (hurtboxes.get(box.headHandle) ?? box) : box;
}

/**
 * Hurtboxy przecinające kształt (np. łuk cięcia). Zwraca co najwyżej jeden hurtbox na encję:
 * ten z największym mnożnikiem. filterGroups: interactionGroups(member, filter) atakującego.
 */
export function queryHurtboxes(
  world: World,
  hurtboxes: Hurtboxes,
  shape: Shape,
  position: Vector,
  rotation: Rotation,
  filterGroups?: number,
): Hurtbox[] {
  const best = new Map<EntityId, Hurtbox>();
  world.intersectionsWithShape(
    position,
    rotation,
    shape,
    (collider) => {
      const box = hurtboxes.get(collider.handle);
      if (box) {
        const current = best.get(box.entity);
        if (!current || box.multiplier > current.multiplier)
          best.set(box.entity, box);
      }
      return true;
    },
    undefined,
    filterGroups,
  );
  return [...best.values()];
}
