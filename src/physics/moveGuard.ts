/**
 * Straż ruchu kapsuły. Rzut kształtu w Rapierze zawodzi, gdy punkt styku leży niemal dokładnie na osi
 * symetrii płaskiej ściany prostopadłościanu (przekątna lub środek dużej płyty): zapytanie nie zgłasza
 * trafienia i kontroler wpuszcza kapsułę w bryłę albo zeruje jej ruch poziomy. Na podłodze powtarza się
 * to w każdym kroku i stojąca postać wypada z mapy.
 *
 * Straż sprawdza wynik niezależnym zapytaniem (rzut punktu i promień na prostopadłościan są dokładne),
 * a podejrzany krok liczy ponownie z miejsca przesuniętego o centymetr. Poprawny ruch jest nietknięty.
 *
 * Osobny przypadek to szew dwóch posadzek (próg windy): krok w przód ze składową w dół zużywa wszystkie
 * iteracje o płaską podłogę i postać staje. Ten sam krok bez składowej w dół przechodzi w całości.
 */
import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type {
  Collider,
  KinematicCharacterController,
  RigidBody,
  World,
} from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { CollisionGroup, interactionGroups } from './index';

/** Przeniknięcie mniejsze niż to jest szumem obliczeń, nie błędem kontrolera (m). */
const TOLERANCE_M = 0.001;
/** Powierzchnia o takiej składowej pionowej normalnej niesie postać. */
const FLOOR_NORMAL_Y = 0.7;
const MAX_PUSHES = 4;
/** Krótszy ruch poziomy bez ściany w kontaktach to zacięcie kontrolera, nie przeszkoda. */
const STALL_FRACTION = 0.5;
/** Przesunięcia poza pas błędu. Krótsze niż odstęp kontrolera (2 cm), więc nie wprowadzą kapsuły w ścianę. */
const NUDGES = [
  { x: 0.012, z: 0.005 },
  { x: -0.005, z: 0.013 },
  { x: 0.011, z: -0.009 },
] as const;

const fixedOnly =
  QueryFilterFlags.ONLY_FIXED | QueryFilterFlags.EXCLUDE_SENSORS;

export interface GuardedCapsule {
  /** Połowa odcinka między środkami półkul (m). */
  halfSegment: number;
  radius: number;
  offset: number;
  /** Grupa kolizji postaci (`CollisionGroup`). */
  member: number;
}

export interface GuardedMove {
  /** Środek kapsuły, od którego liczy się `movement` (bywa przesunięty o centymetr). */
  from: Vec3;
  movement: Vec3;
  /** Straż oparła postać na podłodze, której kontroler nie zauważył. */
  floor: boolean;
}

/** Ruch gracza: kontroler Rapiera, sprawdzenie wyniku i w razie błędu ponowienie. */
export function moveCapsule(
  world: World,
  controller: KinematicCharacterController,
  body: RigidBody,
  collider: Collider,
  capsule: GuardedCapsule,
  wanted: Vec3,
  groups: number,
  predicate?: (collider: Collider) => boolean,
): GuardedMove {
  const start = body.translation();
  const compute = (step = wanted) => {
    controller.computeColliderMovement(
      collider,
      step,
      QueryFilterFlags.EXCLUDE_SENSORS,
      groups,
      predicate,
    );
    return controller.computedMovement();
  };
  const place = (at: Vec3) => {
    body.setTranslation(at, false);
    world.propagateModifiedBodyPositionsToColliders();
  };
  const sound = (from: Vec3, movement: Vec3) =>
    !stalled(controller, wanted, movement) &&
    !guardCapsuleMove(world, capsule, from, { ...movement }).corrected;
  const movement = compute();
  if (sound(start, movement)) return { from: start, movement, floor: false };
  if (wanted.y < 0 && stalled(controller, wanted, movement)) {
    const flat = compute({ x: wanted.x, y: 0, z: wanted.z });
    if (sound(start, flat)) return { from: start, movement: flat, floor: true };
  }
  for (const nudge of NUDGES) {
    const from = { x: start.x + nudge.x, y: start.y, z: start.z + nudge.z };
    place(from);
    const retried = compute();
    if (sound(from, retried)) return { from, movement: retried, floor: false };
  }
  place(start);
  const last = compute();
  const { floor } = guardCapsuleMove(world, capsule, start, last);
  return { from: start, movement: last, floor };
}

/**
 * Krok wroga: przy zacięciu kontrolera na płaskiej podłodze liczy go jeszcze raz bez składowej w dół.
 * `compute` ma uruchomić kontroler dla podanego przesunięcia; wynik odczytuje się z kontrolera.
 */
export function computeUnstalled(
  controller: KinematicCharacterController,
  wanted: Vec3,
  compute: (step: Vec3) => void,
): void {
  compute(wanted);
  if (
    wanted.y < 0 &&
    stalled(controller, wanted, controller.computedMovement())
  )
    compute({ x: wanted.x, y: 0, z: wanted.z });
}

function stalled(
  controller: KinematicCharacterController,
  wanted: Vec3,
  movement: Vec3,
): boolean {
  const length = Math.hypot(wanted.x, wanted.z);
  if (
    length < TOLERANCE_M ||
    Math.hypot(movement.x, movement.z) >= length * STALL_FRACTION
  )
    return false;
  for (let i = 0; i < controller.numComputedCollisions(); i++)
    if ((controller.computedCollision(i)?.normal1.y ?? 0) < FLOOR_NORMAL_Y)
      return false;
  return true;
}

/** Sprawdza podłogę, ściany i sufit. Zmienia `movement` w miejscu, gdy kapsuła weszłaby w bryłę. */
export function guardCapsuleMove(
  world: World,
  capsule: GuardedCapsule,
  from: Vec3,
  movement: Vec3,
): { corrected: boolean; floor: boolean } {
  const { radius, offset, halfSegment } = capsule;
  const groups = interactionGroups(capsule.member, CollisionGroup.World);
  const result = { corrected: false, floor: false };
  const nearest = (center: Vec3) => {
    let worst: { distance: number; normal: Vec3 | null } | undefined;
    for (const side of [-1, 0, 1]) {
      const p = { x: center.x, y: center.y + side * halfSegment, z: center.z };
      const hit = world.projectPoint(p, true, fixedOnly, groups);
      if (!hit) continue;
      const x = p.x - hit.point.x;
      const y = p.y - hit.point.y;
      const z = p.z - hit.point.z;
      const distance = hit.isInside ? 0 : Math.hypot(x, y, z);
      if (worst && worst.distance <= distance) continue;
      const normal =
        distance > 1e-6
          ? { x: x / distance, y: y / distance, z: z / distance }
          : null;
      worst = { distance, normal };
    }
    return worst;
  };
  const reject = () => {
    result.corrected = true;
    result.floor ||=
      movement.y < 0 &&
      floorBelow(world, from, halfSegment + radius + 2 * offset, groups) !==
        null;
    movement.x = 0;
    movement.y = 0;
    movement.z = 0;
    return result;
  };
  // Szybki ruch potrafi przeskoczyć całą cienką ścianę, wtedy końcowe położenie wygląda poprawnie.
  if (
    Math.hypot(movement.x, movement.y, movement.z) > radius &&
    world.castRay(new Ray(from, movement), 1, false, fixedOnly, groups)
  )
    return reject();
  let allowed: number | undefined;
  for (let i = 0; i <= MAX_PUSHES; i++) {
    const worst = nearest({
      x: from.x + movement.x,
      y: from.y + movement.y,
      z: from.z + movement.z,
    });
    if (!worst || worst.distance >= radius - TOLERANCE_M) return result;
    // Postać mogła tkwić w bryle przed krokiem (domknięte drzwi, spawn): wtedy nie wolno jej tylko głębiej.
    allowed ??= Math.min(radius + offset, nearest(from)?.distance ?? Infinity);
    if (worst.distance >= allowed - TOLERANCE_M) return result;
    if (!worst.normal || i === MAX_PUSHES) return reject();
    const push = allowed - worst.distance;
    movement.x += worst.normal.x * push;
    movement.y += worst.normal.y * push;
    movement.z += worst.normal.z * push;
    result.corrected = true;
    if (worst.normal.y > FLOOR_NORMAL_Y) result.floor = true;
  }
  return result;
}

/** Sama podłoga, jednym promieniem i tylko podczas opadania: tania wersja dla wrogów i cywilów. */
export function guardFloor(
  world: World,
  capsule: GuardedCapsule,
  from: Vec3,
  movement: Vec3,
): boolean {
  if (movement.y > -TOLERANCE_M) return false;
  const reach = capsule.halfSegment + capsule.radius;
  const below = floorBelow(
    world,
    { x: from.x + movement.x, y: from.y, z: from.z + movement.z },
    reach - movement.y,
    interactionGroups(capsule.member, CollisionGroup.World),
  );
  if (below === null || below + movement.y >= reach - TOLERANCE_M) return false;
  movement.x += NUDGES[0].x;
  movement.y = reach + capsule.offset - below;
  movement.z += NUDGES[0].z;
  return true;
}

/** Odległość od środka postaci do podłogi w dół; `null`, gdy jej nie ma lub środek tkwi w bryle. */
function floorBelow(
  world: World,
  from: Vec3,
  maxDistance: number,
  groups: number,
): number | null {
  const hit = world.castRay(
    new Ray(from, { x: 0, y: -1, z: 0 }),
    maxDistance,
    true,
    fixedOnly,
    groups,
  );
  return hit && hit.timeOfImpact > 0 ? hit.timeOfImpact : null;
}
