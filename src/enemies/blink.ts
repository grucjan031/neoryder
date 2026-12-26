import { Capsule, QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import { CollisionGroup, interactionGroups } from '../physics';
import { clearWorld } from './tactics';
import type { EnemyDependencies } from './types';

const enemyWorld = interactionGroups(
  CollisionGroup.Enemy,
  CollisionGroup.World,
);

/**
 * Teleport Mignięcia (B-Z17): wybór punktu za plecami gracza i warunek „gracz patrzy”.
 * Walidacja punktu idzie przez świat fizyczny (nawigacji nie ma w `EnemyDependencies`): linia od gracza
 * bez ściany, ciągła podłoga i miejsce na całą sylwetkę.
 */
export interface LandingOptions {
  /** Kąty (stopnie) próbowane kolejno od kierunku „za plecami”; dodatni = w prawo od gracza. */
  anglesDeg: readonly number[];
  /** Promień drugiego przebiegu = `behindM * shrink`. */
  shrink: number;
  groundProbeM: number;
  /** Największy uskok podłogi w górę między sąsiednimi próbkami drogi od gracza. */
  riseM: number;
  /** Promień sylwetki wroga. */
  radiusM: number;
  /** Wysokość środka tułowia (promienie liczone na tej wysokości) i wysokość całego wroga. */
  centerY: number;
  heightM: number;
}

/** Kierunek, w którym patrzy gracz (poziomy, jednostkowy); brak danych daje null. */
export function playerForward(
  deps: EnemyDependencies,
  target: { yaw?: number },
): { x: number; z: number } | null {
  const forward = deps.targetForward?.();
  if (forward && Math.hypot(forward.x, forward.z) > 1e-6) {
    const length = Math.hypot(forward.x, forward.z);
    return { x: forward.x / length, z: forward.z / length };
  }
  if (target.yaw !== undefined)
    return { x: -Math.sin(target.yaw), z: -Math.cos(target.yaw) };
  return null;
}

/** Czy gracz ma wroga w stożku widzenia (`gazeDot` = cos połowy kąta). */
export function playerLooksAt(
  forward: { x: number; z: number } | null,
  player: Vec3,
  enemy: Vec3,
  gazeDot: number,
): boolean {
  if (!forward) return false;
  const dx = enemy.x - player.x,
    dz = enemy.z - player.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return true;
  return (dx * forward.x + dz * forward.z) / length >= gazeDot;
}

/** Punkt (stopy) za plecami gracza w odległości `radius`, obrócony o `angleDeg` od tyłu. */
export function behindPoint(
  player: Vec3,
  forward: { x: number; z: number },
  radius: number,
  angleDeg: number,
): Vec3 {
  const a = (angleDeg * Math.PI) / 180;
  // Tył = -forward; obrót o kąt wokół osi Y (dodatni = w prawo gracza).
  const bx = -forward.x,
    bz = -forward.z;
  const cos = Math.cos(a),
    sin = Math.sin(a);
  return {
    x: player.x + (bx * cos - bz * sin) * radius,
    y: player.y,
    z: player.z + (bx * sin + bz * cos) * radius,
  };
}

/** Odstęp próbek podłogi między graczem a punktem lądowania (m). */
const SAMPLE_M = 0.4;
/** Sylwetka sprawdzana w punkcie wisi tyle nad podłożem, żeby pochylnia ani próg jej nie dotykały. */
const LIFT_M = 0.15;
const upright = { x: 0, y: 0, z: 0, w: 1 };

/**
 * Stopy wroga po teleporcie w okolice `point` albo `null`, gdy nie da się tam stanąć lub gracz (`player`,
 * jego stopy) nie dojdzie tam prostą drogą. Podłoga musi biec bez uskoku od gracza do punktu, bo sama
 * wysokość gracza nie wystarcza: na schodach i pochylniach punkt za plecami leży wyżej albo niżej,
 * a wróg postawiony na wysokości gracza utykał w środku pochylni.
 */
export function landingFeet(
  deps: EnemyDependencies,
  player: Vec3,
  point: Vec3,
  options: Pick<
    LandingOptions,
    'groundProbeM' | 'riseM' | 'centerY' | 'heightM' | 'radiusM'
  >,
): Vec3 | null {
  const { groundProbeM, riseM, centerY, heightM, radiusM } = options;
  const floorAt = (x: number, z: number, y: number): number | null => {
    const top = y + centerY;
    const length = centerY + groundProbeM;
    const hit = deps.world.castRay(
      new Ray({ x, y: top, z }, { x: 0, y: -1, z: 0 }),
      length,
      true,
      QueryFilterFlags.EXCLUDE_SENSORS,
      enemyWorld,
    );
    // Trafienie w zerze to początek promienia w bryle, nie podłoga.
    return hit && hit.timeOfImpact > 0 ? top - hit.timeOfImpact : null;
  };
  let from = { x: player.x, y: player.y, z: player.z };
  const ground = floorAt(from.x, from.z, from.y);
  if (ground === null) return null;
  from.y = ground;
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(point.x - from.x, point.z - from.z) / SAMPLE_M),
  );
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const x = player.x + (point.x - player.x) * k,
      z = player.z + (point.z - player.z) * k;
    const y = floorAt(x, z, from.y);
    if (y === null || y - from.y > riseM) return null;
    const next = { x, y, z };
    if (
      !clearWorld(
        deps,
        { ...from, y: from.y + centerY },
        { ...next, y: y + centerY },
      )
    )
      return null;
    from = next;
  }
  const half = Math.max(0.01, (heightM - LIFT_M) / 2 - radiusM);
  const blocked = deps.world.intersectionWithShape(
    { ...from, y: from.y + LIFT_M + half + radiusM },
    upright,
    new Capsule(half, radiusM),
    QueryFilterFlags.EXCLUDE_SENSORS,
    enemyWorld,
  );
  return blocked ? null : from;
}

/** Najlepszy poprawny punkt lądowania za plecami gracza; null, gdy żaden nie przechodzi walidacji. */
export function pickLanding(
  deps: EnemyDependencies,
  player: Vec3,
  forward: { x: number; z: number },
  behindM: number,
  options: LandingOptions,
): Vec3 | null {
  for (const radius of [behindM, behindM * options.shrink])
    for (const angle of options.anglesDeg) {
      const point = behindPoint(player, forward, radius, angle);
      const feet = landingFeet(deps, player, point, options);
      if (feet) return feet;
    }
  return null;
}
