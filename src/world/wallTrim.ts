import { z } from 'zod';
import type { Vec3 } from '../core/math';
import raw from '../data/render/wallTrim.json';
import decorBounds from './decorBounds.json';
import { blockMaterialSchema } from './dressingSchema';

type BlockMaterial = z.infer<typeof blockMaterialSchema>;

const positive = z.number().positive();
const strip = z.object({
  material: blockMaterialSchema,
  heightM: positive,
  depthM: positive,
});
const trimSchema = z.object({
  /** Krótsze i niższe ściany nie dostają wykończenia. */
  minWallM: positive,
  minHeightM: positive,
  /** Wyżej nad podłogą nie szukamy sufitu dla gzymsu i słupków. */
  maxStoreyM: positive,
  profiles: z.array(
    z.object({
      id: z.string().min(1),
      walls: z.array(blockMaterialSchema).min(1),
      skirting: strip.optional(),
      cornice: strip.optional(),
      posts: z
        .object({
          material: blockMaterialSchema,
          everyM: positive,
          minRunM: positive,
          widthM: positive,
          depthM: positive,
        })
        .optional(),
    }),
  ),
});
export type WallTrimConfig = z.infer<typeof trimSchema>;
export const wallTrimConfig: WallTrimConfig = trimSchema.parse(raw);

export interface TrimBlock {
  position: Vec3;
  size: Vec3;
  rotation?: Vec3 | undefined;
  material?: string | undefined;
  model?: string | undefined;
  visible?: boolean | undefined;
  walkable?: boolean | undefined;
  ceiling?: boolean | undefined;
}
interface FlatPiece {
  position: Vec3;
  size: { w: number; h: number };
  yaw?: number | undefined;
}
interface DecorPiece {
  model: string;
  position: Vec3;
  yaw?: number | undefined;
  scale?: number | undefined;
}
export interface TrimRoom {
  blocks: readonly TrimBlock[];
  decor?: readonly DecorPiece[] | undefined;
  signs?: readonly FlatPiece[] | undefined;
  decals?: readonly FlatPiece[] | undefined;
  doors?: readonly { position: Vec3; size: Vec3 }[] | undefined;
}
/** Kosmetyczny prostopadłościan listwy: tylko do rysowania, bez collidera. */
export interface TrimPiece {
  kind: 'skirting' | 'cornice' | 'post';
  material: BlockMaterial;
  position: Vec3;
  size: Vec3;
}

interface Box {
  min: [number, number, number];
  max: [number, number, number];
}
type Interval = [number, number];

/** Odległość sondy przed licem ściany: tam szukamy podłogi i sufitu. */
const PROBE_M = 0.12;
const EPS = 1e-4;
/** Bryły większe w planie (kopuły, hale) to otoczenie, nie rzecz zawieszona na ścianie. */
const MAX_OBSTACLE_M = 7;

const bounds: Readonly<Record<string, { min: number[]; max: number[] }>> =
  decorBounds;

const blockBox = ({ position: p, size: s }: TrimBlock): Box => ({
  min: [p.x - s.x / 2, p.y - s.y / 2, p.z - s.z / 2],
  max: [p.x + s.x / 2, p.y + s.y / 2, p.z + s.z / 2],
});

function yawBox(
  p: Vec3,
  yaw: number,
  min: readonly number[],
  max: readonly number[],
): Box {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xs: number[] = [];
  const zs: number[] = [];
  for (const x of [min[0]!, max[0]!])
    for (const z of [min[2]!, max[2]!]) {
      xs.push(x * c + z * s);
      zs.push(z * c - x * s);
    }
  return {
    min: [p.x + Math.min(...xs), p.y + min[1]!, p.z + Math.min(...zs)],
    max: [p.x + Math.max(...xs), p.y + max[1]!, p.z + Math.max(...zs)],
  };
}

function obstacles(room: TrimRoom): Box[] {
  const out: Box[] = [];
  for (const d of room.decor ?? []) {
    const b = bounds[d.model];
    if (!b) continue;
    const k = d.scale ?? 1;
    const box = yawBox(
      d.position,
      d.yaw ?? 0,
      b.min.map((v) => v * k),
      b.max.map((v) => v * k),
    );
    if (
      box.max[0] - box.min[0] < MAX_OBSTACLE_M &&
      box.max[2] - box.min[2] < MAX_OBSTACLE_M
    )
      out.push(box);
  }
  for (const f of [...(room.signs ?? []), ...(room.decals ?? [])])
    out.push(
      yawBox(
        f.position,
        f.yaw ?? 0,
        [-f.size.w / 2, -f.size.h / 2, -0.06],
        [f.size.w / 2, f.size.h / 2, 0.06],
      ),
    );
  for (const door of room.doors ?? []) out.push(blockBox(door));
  return out;
}

/** `run` bez odcinków zajętych; krótsze niż `minM` resztki odpadają. */
export function subtractIntervals(
  run: Interval,
  taken: readonly Interval[],
  minM = 0.08,
): Interval[] {
  let left: Interval[] = [run];
  for (const [a, b] of taken)
    left = left.flatMap(([s, e]): Interval[] =>
      b <= s || a >= e
        ? [[s, e]]
        : [
            [s, a],
            [b, e],
          ],
    );
  return left.filter(([s, e]) => e - s >= minM);
}

/**
 * Listwy przypodłogowe, gzymsy pod sufitem i słupki długich ścian wyliczone z bloków pokoju.
 * Działa na każdej kondygnacji: podłogi i sufity szuka tuż przed licem ściany. Omija naklejki,
 * szyldy, drzwi i wyposażenie przy ścianie. Nie zmienia kolizji ani danych pokoju.
 */
export function wallTrim(
  room: TrimRoom,
  config: WallTrimConfig = wallTrimConfig,
): TrimPiece[] {
  const profiles = new Map<string, WallTrimConfig['profiles'][number]>(
    config.profiles.flatMap((p) => p.walls.map((wall) => [wall, p] as const)),
  );
  const solids = room.blocks
    .filter((b) => !b.rotation && b.visible !== false)
    .map((block) => ({ block, box: blockBox(block) }));
  const blocked = obstacles(room);
  const pieces: TrimPiece[] = [];

  for (const wall of solids) {
    const { block, box } = wall;
    const profile = profiles.get(block.material ?? '');
    if (!profile || block.model || block.ceiling || block.walkable) continue;
    // Nadproże jest niskie, ale gzyms ma nad drzwiami biec dalej.
    const lintel = block.size.y < config.minHeightM;
    if (!lintel && Math.max(block.size.x, block.size.z) < config.minWallM)
      continue;

    // Lico: oś normalnej (0 = X, 2 = Z) i zwrot; `along` to oś długości ściany.
    for (const [axis, along] of [
      [0, 2],
      [2, 0],
    ] as const)
      for (const side of [-1, 1] as const) {
        const face = side < 0 ? box.min[axis] : box.max[axis];
        const probe = face + side * PROBE_M;
        const from = box.min[along];
        const to = box.max[along];
        const near = solids.filter(
          (s) =>
            s !== wall &&
            s.box.min[axis] < probe &&
            s.box.max[axis] > probe &&
            s.box.min[along] < to - EPS &&
            s.box.max[along] > from + EPS &&
            s.box.min[1] < box.max[1] + 0.6 &&
            s.box.max[1] > box.min[1] - 0.6,
        );
        if (!near.length) continue;
        const cuts = [
          ...new Set([
            from,
            to,
            ...near.flatMap((s) => [s.box.min[along], s.box.max[along]]),
          ]),
        ]
          .filter((v) => v >= from - EPS && v <= to + EPS)
          .sort((a, b) => a - b);

        // Odcinki o stałej podłodze i suficie, sklejane z sąsiadem o tych samych poziomach.
        const storeys: { run: Interval; floor: number; top: number | null }[] =
          [];
        const ceilings: { run: Interval; top: number }[] = [];
        for (let i = 0; i + 1 < cuts.length; i++) {
          const run: Interval = [cuts[i]!, cuts[i + 1]!];
          if (run[1] - run[0] < 0.02) continue;
          const mid = (run[0] + run[1]) / 2;
          const column = near.filter(
            (s) => s.box.min[along] < mid && s.box.max[along] > mid,
          );
          for (const { block: slab, box: c } of column) {
            const top = c.min[1];
            if (!slab.ceiling && !slab.walkable) continue;
            if (top < box.min[1] + 0.1 || top > box.max[1] + 0.05) continue;
            if (
              column.some(
                (o) => o.box.min[1] < top - 0.004 && o.box.max[1] > top - 0.03,
              )
            )
              continue;
            const last = ceilings.find(
              (o) =>
                Math.abs(o.run[1] - run[0]) < EPS &&
                Math.abs(o.top - top) < EPS,
            );
            if (last) last.run[1] = run[1];
            else ceilings.push({ run: [...run], top });
          }
          if (lintel) continue;
          for (const { block: floorBlock, box: f } of column) {
            const floor = f.max[1];
            if (!floorBlock.walkable) continue;
            if (floor < box.min[1] - 0.05 || floor > box.max[1] - 0.5) continue;
            // Coś stoi na podłodze przy samym licu (druga ściana, wyższa posadzka).
            if (
              column.some(
                (s) =>
                  s.box.min[1] < floor + 0.03 && s.box.max[1] > floor + 0.004,
              )
            )
              continue;
            const above = column
              .filter((s) => s.box.min[1] > floor + 1.8)
              .map((s) => s.box.min[1]);
            const ceiling = Math.min(...above);
            const top =
              ceiling <= box.max[1] + 0.05 &&
              ceiling - floor <= config.maxStoreyM
                ? ceiling
                : null;
            const last = storeys.find(
              (s) =>
                Math.abs(s.run[1] - run[0]) < EPS &&
                Math.abs(s.floor - floor) < EPS &&
                s.top === top,
            );
            if (last) last.run[1] = run[1];
            else storeys.push({ run: [...run], floor, top });
          }
        }

        const taken = (y0: number, y1: number, depth: number): Interval[] => {
          const a = side < 0 ? face - depth : face;
          const b = side < 0 ? face : face + depth;
          return blocked
            .filter(
              (o) =>
                o.min[1] < y1 &&
                o.max[1] > y0 &&
                o.min[axis] < b - EPS &&
                o.max[axis] > a + EPS,
            )
            .map((o) => [o.min[along], o.max[along]]);
        };
        const emit = (
          kind: TrimPiece['kind'],
          material: BlockMaterial,
          [a, b]: Interval,
          y0: number,
          y1: number,
          depth: number,
        ) => {
          const position = { x: 0, y: (y0 + y1) / 2, z: 0 };
          const size = { x: 0, y: y1 - y0, z: 0 };
          const normal = axis === 0 ? 'x' : 'z';
          const length = axis === 0 ? 'z' : 'x';
          position[normal] = face + (side * depth) / 2;
          position[length] = (a + b) / 2;
          size[normal] = depth;
          size[length] = b - a;
          pieces.push({ kind, material, position, size });
        };

        const { skirting, cornice, posts } = profile;
        if (cornice)
          for (const { run, top } of ceilings)
            for (const part of subtractIntervals(
              run,
              taken(top - cornice.heightM, top, cornice.depthM),
            ))
              emit(
                'cornice',
                cornice.material,
                part,
                top - cornice.heightM,
                top,
                cornice.depthM,
              );
        for (const { run, floor, top } of storeys) {
          if (skirting) {
            const y1 = floor + skirting.heightM;
            // Na narożniku zewnętrznym listwy sąsiednich lic schodzą się bez szczeliny.
            const full: Interval = [
              run[0] - (run[0] <= from + EPS ? skirting.depthM : 0),
              run[1] + (run[1] >= to - EPS ? skirting.depthM : 0),
            ];
            for (const part of subtractIntervals(
              full,
              taken(floor, y1, skirting.depthM),
            ))
              emit(
                'skirting',
                skirting.material,
                part,
                floor,
                y1,
                skirting.depthM,
              );
          }
          if (top === null) continue;
          if (!posts || run[1] - run[0] < posts.minRunM) continue;
          const y0 = floor + (skirting?.heightM ?? 0);
          const y1 = top - (cornice?.heightM ?? 0);
          const busy = taken(y0, y1, posts.depthM + 0.1);
          const count = Math.round((run[1] - run[0]) / posts.everyM);
          for (let i = 1; i < count; i++) {
            const at = run[0] + ((run[1] - run[0]) * i) / count;
            const a = at - posts.widthM / 2;
            const b = at + posts.widthM / 2;
            if (!busy.some(([s, e]) => s < b + 0.1 && e > a - 0.1))
              emit('post', posts.material, [a, b], y0, y1, posts.depthM);
          }
        }
      }
  }
  return pieces;
}
