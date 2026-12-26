import type { Vec3 } from '../../core/math';
import {
  contains,
  orientedBox,
  surfaceDistance,
  type Box,
} from '../../world/mapAuditGeometry';
import type { RoomDefinition } from '../../world/roomSchema';

export type RoomBlock = RoomDefinition['blocks'][number];
export type CoverHeight = 'low' | 'high';
export type PeekSide = 'left' | 'right' | 'over';

export interface CoverPoint {
  /** Stabilny i równy indeksowi w `CoverMap.points`. */
  id: number;
  /** Stopy wroga na podłodze. */
  position: Vec3;
  /** Od ściany w stronę wroga, długość 1. */
  normal: { x: number; z: number };
  height: CoverHeight;
  peeks: readonly PeekSide[];
  blockIndex: number;
}

export interface CoverMapConfig {
  lowMinM: number;
  lowMaxM: number;
  highMinM: number;
  capsuleRadiusM: number;
  capsuleHeightM: number;
  wallGapM: number;
  spacingM: number;
  cornerInsetM: number;
  floorToleranceM: number;
  peekStepM: number;
}

/** Stopy przy wychyleniu; lewo i prawo patrząc twarzą do ściany. */
export function peekPosition(
  point: CoverPoint,
  side: PeekSide,
  config: CoverMapConfig,
): Vec3 {
  const { position, normal } = point;
  const step =
    side === 'over'
      ? 0
      : side === 'right'
        ? config.peekStepM
        : -config.peekStepM;
  return {
    x: position.x + normal.z * step,
    y: position.y,
    z: position.z - normal.x * step,
  };
}

const POINT_CELL_M = 4;
const SOLID_CELL_M = 2;
const EPSILON = 1e-6;
const NONE: readonly never[] = [];
const cellKey = (x: number, z: number) => (x + 32768) * 65536 + (z + 32768);

export class CoverMap {
  private readonly cells = new Map<number, CoverPoint[]>();

  constructor(
    readonly points: readonly CoverPoint[],
    readonly config: CoverMapConfig,
  ) {
    for (const point of points) {
      const key = cellKey(
        Math.floor(point.position.x / POINT_CELL_M),
        Math.floor(point.position.z / POINT_CELL_M),
      );
      const cell = this.cells.get(key);
      if (cell) cell.push(point);
      else this.cells.set(key, [point]);
    }
  }

  /** Punkty w kuli o promieniu `radiusM`; `out` jest czyszczone i zwracane. */
  near(position: Vec3, radiusM: number, out: CoverPoint[]): CoverPoint[] {
    out.length = 0;
    const maxX = Math.floor((position.x + radiusM) / POINT_CELL_M);
    const maxZ = Math.floor((position.z + radiusM) / POINT_CELL_M);
    const minZ = Math.floor((position.z - radiusM) / POINT_CELL_M);
    for (
      let x = Math.floor((position.x - radiusM) / POINT_CELL_M);
      x <= maxX;
      x++
    )
      for (let z = minZ; z <= maxZ; z++) {
        const cell = this.cells.get(cellKey(x, z));
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const p = cell[i]!.position;
          const dx = p.x - position.x,
            dy = p.y - position.y,
            dz = p.z - position.z;
          if (dx * dx + dy * dy + dz * dz <= radiusM * radiusM)
            out.push(cell[i]!);
        }
      }
    return out;
  }
}

/** Bryła bloku; `upright` = jedna oś pionowa, pozostałe dwie (`a`, `b`) leżą w poziomie. */
interface Solid {
  index: number;
  box: Box;
  upright: boolean;
  x: number;
  z: number;
  bottom: number;
  top: number;
  ax: number;
  az: number;
  halfA: number;
  bx: number;
  bz: number;
  halfB: number;
  stopsBullets: boolean;
}

function solidOf(block: RoomBlock, index: number): Solid {
  const box = orientedBox(block.position, block.size, block.rotation);
  const vertical = box.axes.findIndex((a) => Math.abs(a.y) > 0.9999);
  const [i, j] = [0, 1, 2].filter((k) => k !== Math.max(0, vertical)) as [
    number,
    number,
  ];
  const a = box.axes[i]!,
    b = box.axes[j]!;
  return {
    index,
    box,
    upright: vertical >= 0,
    x: box.center.x,
    z: box.center.z,
    bottom: box.min.y,
    top: box.max.y,
    ax: a.x,
    az: a.z,
    halfA: box.half[i]!,
    bx: b.x,
    bz: b.z,
    halfB: box.half[j]!,
    stopsBullets:
      block.bullets !== false &&
      !block.material?.startsWith('glass') &&
      !block.model?.includes('glass'),
  };
}

/** Odległość pozioma od obrysu stojącej bryły (0 = nad lub w obrysie). */
function footprintDistance(s: Solid, x: number, z: number): number {
  const dx = x - s.x,
    dz = z - s.z;
  return Math.hypot(
    Math.max(0, Math.abs(dx * s.ax + dz * s.az) - s.halfA),
    Math.max(0, Math.abs(dx * s.bx + dz * s.bz) - s.halfB),
  );
}

class SolidIndex {
  private readonly cells = new Map<number, Solid[]>();
  private readonly found: Solid[] = [];

  constructor(solids: readonly Solid[]) {
    for (const solid of solids) {
      const { min, max } = solid.box;
      for (
        let x = Math.floor(min.x / SOLID_CELL_M);
        x <= Math.floor(max.x / SOLID_CELL_M);
        x++
      )
        for (
          let z = Math.floor(min.z / SOLID_CELL_M);
          z <= Math.floor(max.z / SOLID_CELL_M);
          z++
        ) {
          const key = cellKey(x, z);
          const cell = this.cells.get(key);
          if (cell) cell.push(solid);
          else this.cells.set(key, [solid]);
        }
    }
  }

  /** Bryły z komórki punktu (bez kopiowania). */
  at(x: number, z: number): readonly Solid[] {
    return (
      this.cells.get(
        cellKey(Math.floor(x / SOLID_CELL_M), Math.floor(z / SOLID_CELL_M)),
      ) ?? NONE
    );
  }

  /** Kandydaci w kwadracie o połowie boku `r`; mogą się powtarzać, bufor jest wspólny. */
  around(x: number, z: number, r: number): readonly Solid[] {
    const minX = Math.floor((x - r) / SOLID_CELL_M),
      maxX = Math.floor((x + r) / SOLID_CELL_M),
      minZ = Math.floor((z - r) / SOLID_CELL_M),
      maxZ = Math.floor((z + r) / SOLID_CELL_M);
    if (minX === maxX && minZ === maxZ) return this.at(x, z);
    const found = this.found;
    found.length = 0;
    for (let cx = minX; cx <= maxX; cx++)
      for (let cz = minZ; cz <= maxZ; cz++)
        for (const solid of this.cells.get(cellKey(cx, cz)) ?? NONE)
          found.push(solid);
    return found;
  }
}

class Builder {
  private readonly all: SolidIndex;
  private readonly floors: SolidIndex;
  private readonly walls: SolidIndex;
  readonly covers: Solid[];

  constructor(
    blocks: readonly RoomBlock[],
    private readonly config: CoverMapConfig,
  ) {
    const solids = blocks.map(solidOf);
    this.all = new SolidIndex(solids);
    // Wrogowie chodzą tylko po `walkable`; układy bez tej flagi dopuszczają każdy wierzch.
    const marked = blocks.some((b) => b.walkable);
    this.floors = new SolidIndex(
      solids.filter((s) => {
        const block = blocks[s.index]!;
        return s.upright && !block.ceiling && (!marked || block.walkable);
      }),
    );
    const walls = solids.filter(
      (s) => s.upright && s.stopsBullets && !blocks[s.index]!.ceiling,
    );
    this.walls = new SolidIndex(walls);
    // `crate_small` to dynamiczne ciało: nie jest stałą osłoną.
    this.covers = walls.filter((s) => {
      const block = blocks[s.index]!;
      return block.model !== 'crate_small' || block.destructible === false;
    });
  }

  floorsUnder(x: number, z: number): number[] {
    const tops: number[] = [];
    for (const s of this.floors.at(x, z))
      if (footprintDistance(s, x, z) <= EPSILON && !tops.includes(s.top))
        tops.push(s.top);
    return tops.sort((a, b) => a - b);
  }

  /** Wierzch osłony razem z bryłami ustawionymi na niej. */
  stackTop(x: number, z: number, top: number): number {
    const near = this.walls.at(x, z);
    let height = top;
    for (let grew = true; grew;) {
      grew = false;
      for (const s of near)
        if (
          s.top > height + EPSILON &&
          s.bottom <= height + this.config.floorToleranceM &&
          footprintDistance(s, x, z) <= EPSILON
        ) {
          height = s.top;
          grew = true;
        }
    }
    return height;
  }

  /** Kapsuła ma podłogę pod całym obrysem i nie wchodzi w żaden blok. */
  stands(x: number, y: number, z: number): boolean {
    const {
      capsuleRadiusM: r,
      capsuleHeightM: height,
      floorToleranceM: tolerance,
    } = this.config;
    for (let i = -1; i < 8; i++) {
      const reach = i < 0 ? 0 : r;
      const px = x + Math.cos((i * Math.PI) / 4) * reach,
        pz = z + Math.sin((i * Math.PI) / 4) * reach;
      if (
        !this.floors
          .at(px, pz)
          .some(
            (s) =>
              Math.abs(s.top - y) <= tolerance &&
              footprintDistance(s, px, pz) <= EPSILON,
          )
      )
        return false;
    }
    const spheres = Math.max(1, Math.ceil((height - 2 * r) / r));
    for (const s of this.all.around(x, z, r)) {
      if (s.top <= y + tolerance || s.bottom >= y + height) continue;
      if (s.upright) {
        if (footprintDistance(s, x, z) < r - EPSILON) return false;
        continue;
      }
      for (let i = 0; i <= spheres; i++) {
        const p = { x, y: y + r + ((height - 2 * r) * i) / spheres, z };
        if (contains(s.box, p, 0) || surfaceDistance(s.box, p) < r - tolerance)
          return false;
      }
    }
    return true;
  }

  /** Czy za rogiem, od stóp w stronę przeciwną do `normal`, jest wolna linia. */
  openPast(feet: Vec3, nx: number, nz: number, lineY: number): boolean {
    const { capsuleRadiusM: r, wallGapM } = this.config;
    const length = 3 * r + wallGapM;
    const samples = Math.ceil(length / 0.08);
    for (let i = 0; i <= samples; i++) {
      const d = (length * i) / samples;
      const x = feet.x - nx * d,
        z = feet.z - nz * d;
      for (const s of this.walls.at(x, z))
        if (
          s.bottom <= lineY &&
          s.top >= lineY &&
          footprintDistance(s, x, z) <= 0.01
        )
          return false;
    }
    return true;
  }
}

/** Pozycje wzdłuż ściany o połowie szerokości `half`: rogi i równe odstępy między nimi. */
function offsets(half: number, config: CoverMapConfig): number[] {
  const end = half - config.cornerInsetM;
  if (end <= 0.05) return [0];
  const steps = Math.ceil((2 * end) / config.spacingM);
  return Array.from(
    { length: steps + 1 },
    (_, i) => -end + (2 * end * i) / steps,
  );
}

export function buildCoverMap(
  blocks: readonly RoomBlock[],
  config: CoverMapConfig,
): CoverMap {
  const builder = new Builder(blocks, config);
  const stand = config.capsuleRadiusM + config.wallGapM;
  const points: CoverPoint[] = [];
  const cells = new Map<number, number[]>();

  /** Sąsiednie bloki jednej ściany dają ten sam punkt: zostaje ten z większą liczbą wychyleń. */
  const add = (point: CoverPoint): void => {
    const { x, y, z } = point.position;
    const cx = Math.floor(x / SOLID_CELL_M),
      cz = Math.floor(z / SOLID_CELL_M);
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++)
        for (const i of cells.get(cellKey(cx + dx, cz + dz)) ?? []) {
          const other = points[i]!;
          if (
            other.blockIndex !== point.blockIndex &&
            Math.hypot(other.position.x - x, other.position.z - z) <
              2 * config.capsuleRadiusM &&
            Math.abs(other.position.y - y) < 0.2 &&
            other.normal.x * point.normal.x + other.normal.z * point.normal.z >
              0.9
          ) {
            if (point.peeks.length > other.peeks.length)
              points[i] = { ...point, id: other.id };
            return;
          }
        }
    const key = cellKey(cx, cz);
    const cell = cells.get(key);
    if (cell) cell.push(points.length);
    else cells.set(key, [points.length]);
    points.push({ ...point, id: points.length });
  };

  for (const s of builder.covers) {
    const faces = [
      [s.ax, s.az, s.halfA, s.halfB],
      [-s.ax, -s.az, s.halfA, s.halfB],
      [s.bx, s.bz, s.halfB, s.halfA],
      [-s.bx, -s.bz, s.halfB, s.halfA],
    ] as const;
    for (const [nx, nz, depth, half] of faces) {
      if (half < config.capsuleRadiusM - EPSILON) continue;
      // Styczna w prawo dla wroga zwróconego do ściany.
      const tx = nz,
        tz = -nx;
      for (const t of offsets(half, config)) {
        const faceX = s.x + nx * depth + tx * t,
          faceZ = s.z + nz * depth + tz * t;
        const x = faceX + nx * stand,
          z = faceZ + nz * stand;
        const floors = builder.floorsUnder(x, z);
        if (!floors.length) continue;
        const inward = Math.min(0.05, depth);
        const top = builder.stackTop(
          faceX - nx * inward,
          faceZ - nz * inward,
          s.top,
        );
        for (const y of floors) {
          if (s.bottom > y + config.floorToleranceM) continue;
          const rise = top - y;
          const height: CoverHeight | null =
            rise >= config.highMinM
              ? 'high'
              : rise >= config.lowMinM && rise <= config.lowMaxM
                ? 'low'
                : null;
          if (!height || !builder.stands(x, y, z)) continue;
          const peeks: PeekSide[] = height === 'low' ? ['over'] : [];
          const point: CoverPoint = {
            id: 0,
            position: { x, y, z },
            normal: { x: nx, z: nz },
            height,
            peeks,
            blockIndex: s.index,
          };
          // Niska osłona: linia poniżej jej wierzchu, żeby dalszy ciąg murka nie udawał rogu.
          const lineY =
            y +
            (height === 'low'
              ? config.lowMinM / 2
              : config.capsuleHeightM * 0.75);
          for (const side of ['left', 'right'] as const) {
            const toEdge = side === 'right' ? half - t : half + t;
            if (toEdge > config.cornerInsetM + 0.05) continue;
            const peek = peekPosition(point, side, config);
            if (
              builder.stands(peek.x, y, peek.z) &&
              builder.openPast(peek, nx, nz, lineY)
            )
              peeks.push(side);
          }
          // Wysoka ściana bez rogu nie daje strzału, więc nie jest punktem.
          if (peeks.length) add(point);
        }
      }
    }
  }
  return new CoverMap(points, config);
}
