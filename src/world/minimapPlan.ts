import type { Vec3 } from '../core/math';
import { tuning, type Tuning } from '../core/tuning';
import { quatFromEuler } from './propPhysics';
import { rotatePoint } from './minimapGeometry';
import type { RoomDefinition } from './roomSchema';

/** Rzut pokoju na minimapę: czysta geometria, bez DOM i bez three; liczona raz na piętro. */
export type PlanBlock = RoomDefinition['blocks'][number];
export interface PlanSource {
  blocks: readonly PlanBlock[];
  playerSpawn: Vec3;
  spawnPoints?: readonly { x: number; z: number }[];
}
/** Wielokąt wypukły w płaszczyźnie XZ: kolejne pary x, z (m). */
export type PlanPolygon = readonly number[];
export interface PlanBounds {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}
export interface PlanFloor {
  y: number;
  /** Podłogi od najniższej: `raise` −1 obniżona, 0 na poziomie piętra, 1 podniesiona (rampa, podest). */
  floors: { shape: PlanPolygon; raise: -1 | 0 | 1 }[];
  walls: PlanPolygon[];
  covers: PlanPolygon[];
}
type Config = Tuning['ui']['minimap']['plan'];
interface Solid {
  shape: PlanPolygon;
  min: number;
  max: number;
  area: number;
  thin: boolean;
  tilted: boolean;
  walkable: boolean;
}

/** Otoczka wypukła rzutu (monotoniczny łańcuch); wynik w kolejności obiegu. */
export function convexHull(
  points: readonly (readonly [number, number])[],
): number[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: readonly (readonly [number, number])[]) => {
    const out: (readonly [number, number])[] = [];
    for (const p of list) {
      while (out.length >= 2) {
        const a = out[out.length - 2]!,
          b = out[out.length - 1]!;
        if (
          (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >
          1e-9
        )
          break;
        out.pop();
      }
      out.push(p);
    }
    out.pop();
    return out;
  };
  return [...half(sorted), ...half([...sorted].reverse())].flat();
}

export function polygonArea(shape: PlanPolygon): number {
  let sum = 0;
  for (let i = 0; i < shape.length; i += 2) {
    const j = (i + 2) % shape.length;
    sum += shape[i]! * shape[j + 1]! - shape[j]! * shape[i + 1]!;
  }
  return Math.abs(sum) / 2;
}

function solidOf(block: PlanBlock, config: Config): Solid {
  const { size, position, rotation } = block;
  const q = quatFromEuler(rotation);
  const flat: [number, number][] = [];
  let min = Infinity,
    max = -Infinity;
  for (const x of [-0.5, 0.5])
    for (const y of [-0.5, 0.5])
      for (const z of [-0.5, 0.5]) {
        const p = rotatePoint(q, x * size.x, y * size.y, z * size.z);
        flat.push([position.x + p.x, position.z + p.z]);
        min = Math.min(min, position.y + p.y);
        max = Math.max(max, position.y + p.y);
      }
  const shape = convexHull(flat);
  return {
    shape,
    min,
    max,
    area: polygonArea(shape),
    thin:
      Math.min(size.x, size.z) < config.thinM &&
      Math.max(size.x, size.z) < config.shortM,
    tilted: !!(rotation?.x || rotation?.z),
    walkable: !!block.walkable,
  };
}

export class MinimapPlan {
  /** Wysokości pięter rosnąco (m). */
  readonly levels: readonly number[];
  readonly bounds: PlanBounds;
  private readonly solids: Solid[];
  private readonly cache = new Map<number, PlanFloor>();

  constructor(
    source: PlanSource,
    private readonly config: Config = tuning.ui.minimap.plan,
  ) {
    const blocks = source.blocks.filter((b) => !b.ceiling);
    const points = [source.playerSpawn, ...(source.spawnPoints ?? [])];
    const marked = points.every((p) =>
      blocks.some(
        (b) =>
          b.walkable &&
          Math.abs(p.x - b.position.x) <= b.size.x / 2 &&
          Math.abs(p.z - b.position.z) <= b.size.z / 2,
      ),
    );
    this.solids = blocks.map((b) => {
      const solid = solidOf(b, config);
      // Podłogi oznaczone tylko częściowo (misje): podłogą jest też każda szeroka, płaska płyta.
      if (!marked && !solid.tilted)
        solid.walkable ||=
          solid.max - solid.min <= config.slabM &&
          Math.min(b.size.x, b.size.z) >= config.slabSideM;
      return solid;
    });
    this.levels = this.findLevels(source.playerSpawn.y);
    this.bounds = this.findBounds(points);
  }

  private findLevels(startY: number): number[] {
    const { binM, levelGapM, levelAreaM2 } = this.config;
    const areas = new Map<number, number>();
    for (const s of this.solids) {
      if (!s.walkable || s.tilted) continue;
      const bin = Math.round(s.max / binM);
      areas.set(bin, (areas.get(bin) ?? 0) + s.area);
    }
    const levels: number[] = [];
    // Podłoga startu ma pierwszeństwo przed większą płytą (strop, dno kanału) tuż obok.
    const start = Math.round(startY / binM);
    for (const [bin, area] of [...areas].sort(
      (a, b) =>
        Number(b[0] === start) - Number(a[0] === start) ||
        b[1] - a[1] ||
        a[0] - b[0],
    )) {
      const y = bin * binM;
      if (
        area >= levelAreaM2 &&
        levels.every((other) => Math.abs(other - y) >= levelGapM)
      )
        levels.push(y);
    }
    return levels.length ? levels.sort((a, b) => a - b) : [startY];
  }

  private findBounds(points: readonly { x: number; z: number }[]): PlanBounds {
    const b = {
      minX: Infinity,
      minZ: Infinity,
      maxX: -Infinity,
      maxZ: -Infinity,
    };
    const add = (x: number, z: number) => {
      b.minX = Math.min(b.minX, x);
      b.minZ = Math.min(b.minZ, z);
      b.maxX = Math.max(b.maxX, x);
      b.maxZ = Math.max(b.maxZ, z);
    };
    for (const p of points) add(p.x, p.z);
    for (const s of this.solids)
      if (s.walkable)
        for (let i = 0; i < s.shape.length; i += 2)
          add(s.shape[i]!, s.shape[i + 1]!);
    const m = this.config.marginM;
    return {
      minX: b.minX - m,
      minZ: b.minZ - m,
      maxX: b.maxX + m,
      maxZ: b.maxZ + m,
    };
  }

  /** Piętro dla wysokości stóp; `current` trzyma wybór przy przechodzeniu przez schody. */
  levelAt(feetY: number, current = -1): number {
    let best = 0;
    for (let i = 1; i < this.levels.length; i++)
      if (
        Math.abs(this.levels[i]! - feetY) < Math.abs(this.levels[best]! - feetY)
      )
        best = i;
    const kept = this.levels[current];
    if (
      kept !== undefined &&
      Math.abs(kept - feetY) <
        Math.abs(this.levels[best]! - feetY) + this.config.levelHoldM
    )
      return current;
    return best;
  }

  floor(index: number): PlanFloor {
    const cached = this.cache.get(index);
    if (cached) return cached;
    const c = this.config;
    const y = this.levels[index]!;
    const above = this.levels[index + 1] ?? Infinity;
    const below = this.levels[index - 1] ?? -Infinity;
    const result: PlanFloor = { y, floors: [], walls: [], covers: [] };
    const { minX, minZ, maxX, maxZ } = this.bounds;
    const inside = (shape: PlanPolygon) => {
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity;
      for (let i = 0; i < shape.length; i += 2) {
        x0 = Math.min(x0, shape[i]!);
        x1 = Math.max(x1, shape[i]!);
        z0 = Math.min(z0, shape[i + 1]!);
        z1 = Math.max(z1, shape[i + 1]!);
      }
      return x1 > minX && x0 < maxX && z1 > minZ && z0 < maxZ;
    };
    const floors: { shape: PlanPolygon; raise: -1 | 0 | 1; top: number }[] = [];
    for (const s of this.solids) {
      if (s.thin || !inside(s.shape)) continue;
      if (s.walkable) {
        const top = s.tilted ? Math.max(s.min, y) : s.max;
        const dy = top - y;
        // Bliżej sąsiedniego piętra niż tego: należy do tamtego rzutu.
        const own = top - below > y - top && above - top > top - y;
        if (
          own &&
          dy > -c.lowerM &&
          dy < c.raiseM &&
          (!s.tilted || s.max > y - c.lowerM)
        ) {
          floors.push({
            shape: s.shape,
            raise: s.tilted || dy > c.sameM ? 1 : dy < -c.sameM ? -1 : 0,
            top,
          });
          continue;
        }
      }
      if (s.min < y + c.cutM && s.max > y + c.cutM) result.walls.push(s.shape);
      else if (
        !s.walkable &&
        s.min < y + c.coverM &&
        s.max > y + c.coverM &&
        s.max <= y + c.cutM
      )
        result.covers.push(s.shape);
    }
    floors.sort((a, b) => a.top - b.top);
    result.floors = floors.map(({ shape, raise }) => ({ shape, raise }));
    this.cache.set(index, result);
    return result;
  }
}
