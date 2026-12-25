import type { Vec3 } from '../core/math';
import type { SetPieceDefinition } from './dressingSchema';

export type ShuttleDefinition = Extract<
  SetPieceDefinition,
  { kind: 'shuttle' }
>;

/** Położenie na szynie (0 = `position`, 1 = `to`) w chwili `timeS`: odcinki z łagodnym ruszaniem i postoje między nimi. */
export function shuttleProgress(def: ShuttleDefinition, timeS: number): number {
  const legs = def.stops ?? 1;
  const cycle = (timeS / def.periodS + (def.phase ?? 0)) % 1;
  const back = cycle >= 0.5;
  const along = (back ? cycle - 0.5 : cycle) * 2 * legs;
  const leg = Math.min(legs - 1, Math.floor(along));
  const moving = Math.max(0.01, 1 - (def.holdShare ?? 0.3));
  const t = Math.min(1, (along - leg) / moving);
  const done = (leg + t * t * (3 - 2 * t)) / legs;
  return back ? 1 - done : done;
}

export function shuttlePosition(def: ShuttleDefinition, timeS: number): Vec3 {
  const k = shuttleProgress(def, timeS);
  const { position: a, to: b } = def;
  return {
    x: a.x + (b.x - a.x) * k,
    y: a.y + (b.y - a.y) * k,
    z: a.z + (b.z - a.z) * k,
  };
}

/** Ile razy szyna dojechała już do `to` (uderzenia prasy, domknięcia drzwi). */
export function shuttleArrivals(def: ShuttleDefinition, timeS: number): number {
  const legs = def.stops ?? 1;
  const moving = Math.max(0.01, 1 - (def.holdShare ?? 0.3));
  const arrival = (legs - 1 + moving) / (2 * legs);
  return Math.floor(timeS / def.periodS + (def.phase ?? 0) - arrival);
}
