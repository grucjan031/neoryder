import { z } from 'zod';
import starData from '../data/hub/stars.json';
import type { Vec3 } from '../core/math';

const constellationSchema = z
  .object({
    id: z.string().regex(/^[a-z]+$/),
    color: z.string().regex(/^#[0-9a-f]{6}$/),
    /** Żarówka na każdą misję kampanii: miejsce na rzucie hali (m). */
    stars: z
      .array(
        z.object({
          mission: z.string().min(1),
          x: z.number(),
          z: z.number(),
        }),
      )
      .min(2),
    /** Przewody między żarówkami: pary indeksów. */
    edges: z.array(
      z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
    ),
  })
  .refine(
    ({ stars, edges }) =>
      edges.every(([a, b]) => a !== b && !!stars[a] && !!stars[b]),
    'Przewód łączy dwie różne żarówki tego samego gwiazdozbioru.',
  );

export const hubConstellations = z
  .object({ constellations: z.array(constellationSchema).min(1) })
  .parse(starData).constellations;

/** Kolebka sklepienia hali: promienie elipsy i wysokość jej osi (m). */
const VAULT = { baseY: 9, radiusY: 6.12, radiusZ: 13 };

/** Punkt pod sklepieniem nad (x, z); `inset` to ułamek promienia, o jaki wisi niżej. */
export function vaultPoint(x: number, z: number, inset: number): Vec3 {
  const k = 1 - inset;
  const across = Math.min(1, Math.abs(z) / (VAULT.radiusZ * k));
  return {
    x,
    y: VAULT.baseY + VAULT.radiusY * k * Math.sqrt(1 - across * across),
    z,
  };
}

export interface HubStar extends Vec3 {
  color: string;
  lit: boolean;
  /** Ostatnia ukończona misja kampanii: ta żarówka pulsuje. */
  newest: boolean;
}

export interface HubStarWire {
  from: number;
  to: number;
  lit: boolean;
}

/** Żarówki i przewody na danym etapie kampanii; przewód świeci, gdy świecą oba jego końce. */
export function hubStars(
  completed: ReadonlySet<string>,
  inset: number,
): { stars: HubStar[]; wires: HubStarWire[] } {
  const stars: HubStar[] = [];
  const wires: HubStarWire[] = [];
  let newest = -1;
  for (const { color, stars: list, edges } of hubConstellations) {
    const start = stars.length;
    for (const { mission, x, z } of list) {
      const lit = completed.has(mission);
      if (lit) newest = stars.length;
      stars.push({ ...vaultPoint(x, z, inset), color, lit, newest: false });
    }
    for (const [a, b] of edges)
      wires.push({
        from: start + a,
        to: start + b,
        lit: stars[start + a]!.lit && stars[start + b]!.lit,
      });
  }
  if (newest >= 0) stars[newest]!.newest = true;
  return { stars, wires };
}
