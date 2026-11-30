import { z } from 'zod';
import type { Vec3 } from '../core/math';
import {
  contains,
  intersects,
  orientedBox,
  type Box,
} from './mapAuditGeometry';
import type { RoomDefinition } from './roomSchema';

export const cabinHeight = 2.65;
export const slab = 0.08;
export const sides = ['n', 's', 'e', 'w'] as const;
export type Side = (typeof sides)[number];
const doorSideSchema = z
  .enum(['n', 's', 'e', 'w', 'N', 'S', 'E', 'W'])
  .transform((side): Side => side.toLowerCase() as Side);

export const elevatorSchema = z
  .object({
    id: z.string().min(1),
    x: z.number().finite(),
    z: z.number().finite(),
    width: z.number().finite().positive(),
    depth: z.number().finite().positive(),
    open: z.literal(true).optional(),
    rails: z.array(doorSideSchema).optional(),
    speedMS: z.number().finite().positive().optional(),
    objectives: z
      .object({ code: z.string().min(1), ride: z.string().min(1) })
      .optional(),
    brakeSnap: z.literal(true).optional(),
    stops: z
      .array(z.object({ y: z.number().finite(), doorSide: doorSideSchema }))
      .min(2),
    startStop: z.number().int().nonnegative(),
    model: z
      .string()
      .regex(/^[a-z0-9_]+$/)
      .optional(),
  })
  .superRefine((e, ctx) => {
    if (
      e.open &&
      (e.startStop !== 0 ||
        e.stops.length !== 2 ||
        new Set(e.rails).size !== (e.rails?.length ?? 0))
    )
      ctx.addIssue({
        code: 'custom',
        message:
          'Otwarta platforma wymaga dwóch przystanków, startu na dole i różnych boków barierek.',
      });
    if (!e.open && (e.rails || e.brakeSnap || e.speedMS))
      ctx.addIssue({
        code: 'custom',
        message: 'Opcje platformy wymagają open.',
      });
    if (e.startStop >= e.stops.length)
      ctx.addIssue({
        code: 'custom',
        path: ['startStop'],
        message: 'Brak przystanku początkowego.',
      });
    e.stops.forEach((s, i) => {
      if (i && s.y <= e.stops[i - 1]!.y)
        ctx.addIssue({
          code: 'custom',
          path: ['stops', i, 'y'],
          message: 'Przystanki muszą mieć rosnącą wysokość.',
        });
    });
  });
export type ElevatorDefinition = z.infer<typeof elevatorSchema>;

/** Współrzędne względem środka ściany. Dodatni offset prowadzi na podest. */
export function facePoint(
  e: ElevatorDefinition,
  side: Side | Uppercase<Side>,
  y: number,
  offset = 0,
  along = 0,
): Vec3 {
  const s = side.toLowerCase();
  const dx = Number(s === 'e') - Number(s === 'w');
  const dz = Number(s === 's') - Number(s === 'n');
  return {
    x: e.x + dx * (e.width / 2 + offset) + dz * along,
    y,
    z: e.z + dz * (e.depth / 2 + offset) - dx * along,
  };
}

export function validateElevators(
  elevators: ElevatorDefinition[],
  blocks: RoomDefinition['blocks'],
  ctx: z.RefinementCtx,
): void {
  const epsilon = 1e-6;
  const shapes = blocks.map((b) => orientedBox(b.position, b.size, b.rotation));
  const shafts: Box[] = [];
  for (const [i, e] of elevators.entries()) {
    const issue = (message: string) =>
      ctx.addIssue({ code: 'custom', path: ['elevators', i], message });
    if (elevators.slice(0, i).some((other) => other.id === e.id))
      issue('Powtórzone id windy.');
    if (!e.stops.length) continue;
    const low = e.stops[0]!.y - slab,
      high = e.stops.at(-1)!.y + cabinHeight + slab;
    const shaft = orientedBox(
      { x: e.x, y: (low + high) / 2, z: e.z },
      { x: e.width, y: high - low, z: e.depth },
    );
    if ([...shapes, ...shafts].some((b) => intersects(shaft, b, -epsilon)))
      issue('Bryła przecina szyb windy.');
    shafts.push(shaft);
    for (const stop of e.stops) {
      const p = facePoint(e, stop.doorSide, stop.y, epsilon);
      const supported = blocks.some((b, j) => {
        if (
          !b.walkable ||
          b.rotation?.x ||
          b.rotation?.z ||
          Math.abs(b.position.y + b.size.y / 2 - p.y) > epsilon
        )
          return false;
        return contains(shapes[j]!, { x: p.x, y: b.position.y, z: p.z }, 0);
      });
      if (!supported)
        issue(`Brak poziomego podestu walkable przy drzwiach na y=${stop.y}.`);
    }
  }
}

/** Zestaw modeli windy: `<prefiks>_elevator_cab` ma portal i panel o tym samym prefiksie. */
export function elevatorKit(model: string | undefined): string | undefined {
  return model?.match(/^([a-z0-9]+)_elevator_cab$/)?.[1];
}

/** Dekor portalu szybu stojący na przystanku windy z zestawem: rysuje go widok
 * windy (ruchome skrzydła), więc statyczna kopia z danych mapy jest pomijana. */
export function isElevatorPortalDecor(
  decor: { model: string; position: Vec3 },
  elevators: readonly ElevatorDefinition[] | undefined,
): boolean {
  return !!elevators?.some((e) => {
    const kit = elevatorKit(e.model);
    return (
      kit !== undefined &&
      decor.model === `${kit}_elevator_shaft_door` &&
      e.stops.some((stop) => {
        const p = facePoint(e, stop.doorSide, stop.y);
        return (
          Math.hypot(decor.position.x - p.x, decor.position.z - p.z) < 0.6 &&
          Math.abs(decor.position.y - p.y) < 0.6
        );
      })
    );
  });
}
