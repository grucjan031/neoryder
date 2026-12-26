import type { RoomDefinition } from './roomSchema';

type Block = Pick<
  RoomDefinition['blocks'][number],
  'size' | 'position' | 'model' | 'material' | 'rotation' | 'visible'
>;
type Vec = Block['size'];
type Axis = 'x' | 'y' | 'z';
interface Face {
  block: number;
  axis: Axis;
  side: 1 | -1;
  at: number;
  u0: number;
  u1: number;
  v0: number;
  v1: number;
  area: number;
  level: number;
}

/** Wysunięcie lica: niewidoczne dla oka, a większe od kroku bufora głębi z kilkudziesięciu metrów. */
const LIFT_M = 0.002;
/** Lica bliżej siebie niż tyle karta uznaje za wspólną płaszczyznę. */
const PLANE_M = 0.0008;
/** Styk krawędzi to nie nakładanie. */
const OVERLAP_M = 0.01;
const PLANES: Record<Axis, [Axis, Axis]> = {
  x: ['z', 'y'],
  y: ['x', 'z'],
  z: ['x', 'y'],
};

/**
 * Gdy dwie bryły z różnych materiałów mają nakładające się lica w jednej płaszczyźnie, karta wybiera
 * zwycięzcę co piksel i powierzchnia migocze. Mniejsze lico (listwa, próg, pilaster) wysuwa się wtedy
 * o 2 mm. Zmienia tylko widok: collider zostaje z danych mapy. Zwraca wymiary i środki zmienionych brył.
 */
export function separateSeams(
  blocks: readonly Block[],
): Map<number, { size: Vec; position: Vec }> {
  const planes = new Map<string, Face[]>();
  for (const [index, block] of blocks.entries()) {
    const { rotation: r, size, position } = block;
    if (block.visible === false || block.model) continue;
    if (r && (r.x || r.y || r.z)) continue;
    for (const axis of ['x', 'y', 'z'] as const) {
      const [u, v] = PLANES[axis];
      for (const side of [1, -1] as const) {
        const at = position[axis] + (side * size[axis]) / 2;
        const key = `${axis}${side}:${Math.round(at / 0.01 + 0.37)}`;
        const list = planes.get(key) ?? [];
        list.push({
          block: index,
          axis,
          side,
          at,
          u0: position[u] - size[u] / 2,
          u1: position[u] + size[u] / 2,
          v0: position[v] - size[v] / 2,
          v1: position[v] + size[v] / 2,
          area: size[u] * size[v],
          level: 0,
        });
        planes.set(key, list);
      }
    }
  }
  const out = new Map<number, { size: Vec; position: Vec }>();
  for (const faces of planes.values()) {
    if (faces.length < 2) continue;
    // Od największych: każde kolejne lico staje nad wszystkim, co już leży pod nim.
    faces.sort((a, b) => b.area - a.area || a.block - b.block);
    for (const [i, face] of faces.entries()) {
      for (let k = 0; k < i; k++) {
        const under = faces[k]!;
        if (
          blocks[under.block]!.material !== blocks[face.block]!.material &&
          Math.abs(under.at - face.at) < PLANE_M &&
          Math.min(under.u1, face.u1) - Math.max(under.u0, face.u0) >
            OVERLAP_M &&
          Math.min(under.v1, face.v1) - Math.max(under.v0, face.v0) > OVERLAP_M
        )
          face.level = Math.max(face.level, under.level + 1);
      }
      if (!face.level) continue;
      const block = blocks[face.block]!;
      const moved = out.get(face.block) ?? {
        size: { ...block.size },
        position: { ...block.position },
      };
      const lift = face.level * LIFT_M;
      moved.size[face.axis] += lift;
      moved.position[face.axis] += (face.side * lift) / 2;
      out.set(face.block, moved);
    }
  }
  return out;
}
