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
 * Tak samo kończy się krok z wnęki między dwiema krawędziami (ościeże i słupek), choć żadna nie zagradza
 * drogi: wtedy straż ponawia go po odsunięciu od ścian.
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
/** Krótszy ruch, niż pozwalają ściany w kontaktach, to zacięcie kontrolera, nie przeszkoda. */
const STALL_FRACTION = 0.5;
/** Mniejsza część kroku, która zostaje po ześlizgu o ściany, nie jest warta ponawiania. */
const SLIDE_MIN_FRACTION = 0.2;
/** Odsunięcie od ścian narożnika, w którym kontroler zużył wszystkie iteracje (m). */
const CORNER_NUDGE_M = 0.01;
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
  const away = wallsAway(controller);
  for (const nudge of away ? [away, ...NUDGES] : NUDGES) {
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

/** Poziome kierunki od ścian, zboczy i skośnych krawędzi z ostatniego kroku kontrolera. */
function wallNormals(
  controller: KinematicCharacterController,
): { x: number; z: number }[] {
  const walls: { x: number; z: number }[] = [];
  for (let i = 0; i < controller.numComputedCollisions(); i++) {
    const n = controller.computedCollision(i)?.normal1;
    const length = n ? Math.hypot(n.x, n.z) : 0;
    if (n && n.y < FLOOR_NORMAL_Y && length > TOLERANCE_M)
      walls.push({ x: n.x / length, z: n.z / length });
  }
  return walls;
}

function wallsAway(
  controller: KinematicCharacterController,
): { x: number; z: number } | null {
  let x = 0,
    z = 0;
  for (const wall of wallNormals(controller)) {
    x += wall.x;
    z += wall.z;
  }
  const length = Math.hypot(x, z);
  if (length < TOLERANCE_M) return null;
  return {
    x: (x / length) * CORNER_NUDGE_M,
    z: (z / length) * CORNER_NUDGE_M,
  };
}

/** Kontroler zatrzymał postać, choć ściany z jego kontaktów zostawiają jej drogę. */
function stalled(
  controller: KinematicCharacterController,
  wanted: Vec3,
  movement: Vec3,
): boolean {
  const length = Math.hypot(wanted.x, wanted.z);
  const moved = Math.hypot(movement.x, movement.z);
  if (length < TOLERANCE_M || moved >= length * STALL_FRACTION) return false;
  const walls = wallNormals(controller);
  let x = wanted.x,
    z = wanted.z;
  for (const n of walls) {
    const into = x * n.x + z * n.z;
    if (into >= 0) continue;
    x -= n.x * into;
    z -= n.z * into;
  }
  const slide = Math.hypot(x, z);
  if (slide < length * SLIDE_MIN_FRACTION) return false;
  // Druga ściana zamyka drogę wzdłuż pierwszej: to prawdziwy narożnik.
  if (walls.some((n) => x * n.x + z * n.z < -TOLERANCE_M * slide)) return false;
  return moved < slide * STALL_FRACTION;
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
