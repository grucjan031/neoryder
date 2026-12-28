import { QueryFilterFlags, Ray } from '@dimforge/rapier3d-compat';
import type { Vec3 } from '../core/math';
import type { Rng } from '../core/rng';
import { CollisionGroup, interactionGroups } from '../physics';
import type { EnemyDefinition } from './enemySchema';
import { clearWorld } from './tactics';
import type { EnemyDependencies } from './types';

export type HopConfig = NonNullable<EnemyDefinition['hop']>;

export interface HopChoice {
  point: Vec3;
  /** Czy punkt lądowania jest zasłonięty przed celem (osłona), a nie tylko inny. */
  covered: boolean;
}

/** Ile kierunków i pierścieni próbkuje wybór punktu lądowania (jeden skok co kilka sekund). */
const SAMPLES = 16;
const RINGS = [1, 0.6, 0.25] as const;
/** Najbliżej celu, gdzie Pająk ląduje: nie wskakuje graczowi na głowę. */
const MIN_FROM_TARGET_M = 2.5;
/** Największa różnica wysokości podłoża między startem a lądowaniem i luz nad nim. */
const MAX_STEP_M = 0.8;
const LIFT_M = 0.05;

/** Wysokość podłoża w kolumnie punktu albo null: brak podłogi w zasięgu skoku lub początek w bryle. */
function groundAt(deps: EnemyDependencies, eye: Vec3, feetY: number) {
  const length = eye.y - feetY + MAX_STEP_M;
  const hit = deps.world.castRay(
    new Ray(eye, { x: 0, y: -1, z: 0 }),
    length,
    true,
    QueryFilterFlags.EXCLUDE_SENSORS,
    interactionGroups(CollisionGroup.Enemy, CollisionGroup.World),
  );
  if (!hit || hit.timeOfImpact <= 0) return null;
  const y = eye.y - hit.timeOfImpact;
  return y - feetY > MAX_STEP_M ? null : y;
}

/**
 * Punkt lądowania skoku Pająka (B-Z18): 4–10 m od startu, na podłożu, z wolnym łukiem lotu i dalej
 * niż `MIN_FROM_TARGET_M` od celu, nie dalej niż `maxRangeM` (zasięg strzału). Wygrywa losowy punkt
 * zasłonięty przed celem (osłona); bez takiego — losowy z linią strzału (zmiana pozycji). Losowość tylko
 * przez `Rng`. Zwraca null, gdy żaden punkt nie spełnia warunków.
 */
export function pickHopPoint(
  deps: EnemyDependencies,
  rng: Rng,
  cfg: HopConfig,
  from: Vec3,
  target: Vec3,
  maxRangeM: number,
  eyeM: number,
): HopChoice | null {
  const offset = rng.float(0, Math.PI * 2);
  const covered: Vec3[] = [];
  const open: Vec3[] = [];
  const launch = { x: from.x, y: from.y + eyeM + cfg.apexM * 0.5, z: from.z };
  for (const ring of RINGS) {
    const distance = cfg.minRangeM + (cfg.maxRangeM - cfg.minRangeM) * ring;
    for (let i = 0; i < SAMPLES; i++) {
      const angle = offset + (i * Math.PI * 2) / SAMPLES;
      const goal = {
        x: from.x + Math.sin(angle) * distance,
        y: from.y,
        z: from.z + Math.cos(angle) * distance,
      };
      const reach = Math.hypot(target.x - goal.x, target.z - goal.z);
      if (reach < MIN_FROM_TARGET_M || reach > maxRangeM) continue;
      const eye = { ...goal, y: goal.y + eyeM };
      // Łuk lotu: odcinek start–cel na wysokości środka łuku i pionowy odcinek lądowania.
      if (!clearWorld(deps, launch, { ...eye, y: eye.y + cfg.apexM * 0.5 }))
        continue;
      // Ląduje na faktycznym podłożu: na rampie wysokość startu leży pod posadzką i wróg wypadał z mapy.
      const ground = groundAt(deps, eye, from.y);
      if (ground === null) continue;
      goal.y = ground + LIFT_M;
      (clearWorld(deps, eye, target) ? open : covered).push(goal);
    }
  }
  const list = covered.length > 0 ? covered : open;
  if (list.length === 0) return null;
  return { point: rng.pick(list), covered: covered.length > 0 };
}
