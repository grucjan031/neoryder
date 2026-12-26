import { orientedBox } from './mapAuditGeometry';
import type { RoomDefinition } from './roomSchema';

type Block = Pick<
  RoomDefinition['blocks'][number],
  'size' | 'position' | 'model' | 'material' | 'rotation' | 'visible'
>;
type Vec = Block['size'];
type Axis = 'x' | 'y' | 'z';
/** Lico bryły: środek, normalna i dwa wektory od środka do krawędzi. */
interface Face {
  block: number;
  axis: Axis;
  normal: Vec;
  center: Vec;
  edges: [Vec, Vec];
  area: number;
  level: number;
}

/** Wysunięcie lica: niewidoczne dla oka, a większe od kroku bufora głębi z kilkudziesięciu metrów. */
const LIFT_M = 0.002;
/** Lica bliżej siebie niż tyle karta uznaje za wspólną płaszczyznę. */
const PLANE_M = 0.0008;
/** Styk krawędzi to nie nakładanie. */
const OVERLAP_M = 0.004;
const AXES = ['x', 'y', 'z'] as const;
const dot = (a: Vec, b: Vec): number => a.x * b.x + a.y * b.y + a.z * b.z;
const scaled = (a: Vec, k: number): Vec => ({
  x: a.x * k,
  y: a.y * k,
  z: a.z * k,
});

/** Prostokąty jednej płaszczyzny zachodzą na siebie, gdy zachodzą ich rzuty na każdą krawędź. */
function overlaps(a: Face, b: Face): boolean {
  const between = {
    x: a.center.x - b.center.x,
    y: a.center.y - b.center.y,
    z: a.center.z - b.center.z,
  };
  return [...a.edges, ...b.edges].every((edge) => {
    const direction = scaled(edge, 1 / Math.hypot(edge.x, edge.y, edge.z));
    const reach = [...a.edges, ...b.edges].reduce(
      (sum, e) => sum + Math.abs(dot(e, direction)),
      0,
    );
    return reach - Math.abs(dot(between, direction)) > OVERLAP_M;
  });
}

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
    const { size, position } = block;
    if (block.visible === false || block.model) continue;
    const { axes } = orientedBox(position, size, block.rotation);
    for (const [a, axis] of AXES.entries()) {
      const [u, v] = [(a + 1) % 3, (a + 2) % 3];
      for (const side of [1, -1] as const) {
        const normal = scaled(axes[a]!, side);
        const reach = size[axis] / 2;
        const center = {
          x: position.x + normal.x * reach,
          y: position.y + normal.y * reach,
          z: position.z + normal.z * reach,
        };
        const key = [
          ...AXES.map((k) => Math.round(normal[k] * 200)),
          Math.round(dot(center, normal) / 0.01 + 0.37),
        ].join();
        const face: Face = {
          block: index,
          axis,
          normal,
          center,
          edges: [
            scaled(axes[u]!, size[AXES[u]!] / 2),
            scaled(axes[v]!, size[AXES[v]!] / 2),
          ],
          area: size[AXES[u]!] * size[AXES[v]!],
          level: 0,
        };
        const list = planes.get(key);
        if (list) list.push(face);
        else planes.set(key, [face]);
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
          under.level >= face.level &&
          blocks[under.block]!.material !== blocks[face.block]!.material &&
          Math.abs(
            dot(under.center, under.normal) - dot(face.center, under.normal),
          ) < PLANE_M &&
          dot(under.normal, face.normal) > 0.99999 &&
          overlaps(under, face)
        )
          face.level = under.level + 1;
      }
      if (!face.level) continue;
      const block = blocks[face.block]!;
      const moved = out.get(face.block) ?? {
        size: { ...block.size },
        position: { ...block.position },
      };
      const lift = face.level * LIFT_M;
      moved.size[face.axis] += lift;
      for (const k of AXES) moved.position[k] += (face.normal[k] * lift) / 2;
      out.set(face.block, moved);
    }
  }
  return out;
}
