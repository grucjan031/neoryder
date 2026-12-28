import { z } from 'zod';
import data from '../data/audio/surfaces.json';
import type { Vec3 } from '../core/math';

export const SURFACES = ['concrete', 'metal', 'wood', 'dirt', 'water'] as const;
export type Surface = (typeof SURFACES)[number];

export const surfacesSchema = z
  .object({
    /** Najdalsza różnica wysokości stóp i wierzchu bloku (m). */
    toleranceM: z.number().positive(),
    /** Pierwsza reguła, której fragment występuje w nazwie materiału, wygrywa; brak = beton. */
    rules: z.array(
      z
        .object({
          surface: z.enum(SURFACES),
          match: z.array(z.string().min(1)).min(1),
          level: z.number().positive().max(1).optional(),
        })
        .strict(),
    ),
  })
  .strict();
const surfaces = surfacesSchema.parse(data);

export interface FloorBlock {
  position: Vec3;
  size: Vec3;
  rotation?: Vec3 | undefined;
  material?: string | undefined;
}
export interface FloorSurface {
  surface: Surface;
  level: number;
}

const PLAIN: FloorSurface = { surface: 'concrete', level: 1 };

export function materialSurface(material: string | undefined): FloorSurface {
  const rule =
    material &&
    surfaces.rules.find((r) => r.match.some((part) => material.includes(part)));
  return rule ? { surface: rule.surface, level: rule.level ?? 1 } : PLAIN;
}

/** Podłoże pod stopami według bloków pokoju; pochylnie i modele bez bloku dają beton. */
export function surfaceAt(
  blocks: readonly FloorBlock[],
  feet: Vec3,
): FloorSurface {
  let best = -Infinity;
  let material: string | undefined;
  for (const { position, size, rotation, material: m } of blocks) {
    if (rotation?.x || rotation?.z) continue;
    const top = position.y + size.y / 2;
    if (top <= best || Math.abs(feet.y - top) > surfaces.toleranceM) continue;
    const turn = rotation?.y ?? 0;
    const dx = feet.x - position.x;
    const dz = feet.z - position.z;
    if (
      Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) > size.x / 2 ||
      Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) > size.z / 2
    )
      continue;
    best = top;
    material = m;
  }
  return materialSurface(material);
}
