/**
 * Audyt migotania: promienie z oczu gracza trafiają w widoczne trójkąty (bryły i modele osobno dla
 * każdego materiału). Gdy tuż przy pierwszym trafieniu leży druga powierzchnia zwrócona w tę samą
 * stronę, karta graficzna wybiera zwycięzcę losowo.
 */
import { ColliderDesc, Ray, World } from '@dimforge/rapier3d-compat';
import type { ColliderDesc as Desc } from '@dimforge/rapier3d-compat';
import { separateSeams } from '../../src/world/blockSeams';
import { quatFromEuler } from '../../src/world/propPhysics';
import { orientedBox } from '../../src/world/mapAuditGeometry';
import type { RoomDefinition } from '../../src/world/roomSchema';

type P = { x: number; y: number; z: number };
export interface GlbPart {
  material: string;
  doubleSided: boolean;
  triangles: number[];
}
export interface CoplanarFinding {
  a: string;
  b: string;
  count: number;
  at: P;
  normal: P;
  from: P;
}
interface Surface {
  name: string;
  material: string;
  /** Trójkąty w układzie modelu; brak = prostopadłościan. */
  triangles?: Float32Array;
  doubleSided: boolean;
}

const EYE_M = 1.62;
const RANGE_M = 25;
/** Różnica głębi, której bufor nie rozróżnia pewnie z kilkunastu metrów. */
const DEPTH_GAP_M = 0.0008;
const STRETCHED = new Set(['pillar', 'cover_low', 'wall_segment']);
const SMALL = new Set(['crate', 'crate_small']);

export function auditCoplanar(
  room: RoomDefinition,
  options: {
    walked: P[];
    parts: (model: string) => GlbPart[];
    viewpoints: number;
    directions: number;
    sameMaterial?: boolean;
  },
): CoplanarFinding[] {
  const seen = new World({ x: 0, y: 0, z: 0 });
  const surfaces = new Map<number, Surface>();
  const scaled = new Map<string, Surface[]>();
  const model = (
    id: string,
    scale: number,
    name: string,
  ): [Desc, Surface][] => {
    const key = `${id}:${scale}`;
    if (!scaled.has(key))
      scaled.set(
        key,
        options.parts(id).map((part) => ({
          name: '',
          material: part.material,
          doubleSided: part.doubleSided,
          triangles: Float32Array.from(part.triangles, (v) => v * scale),
        })),
      );
    return scaled
      .get(key)!
      .filter((part) => part.triangles!.length)
      .map((part) => [
        ColliderDesc.trimesh(
          part.triangles!,
          Uint32Array.from({ length: part.triangles!.length / 3 }, (_, i) => i),
        ),
        { ...part, name: `${name}:${part.material}` },
      ]);
  };
  const add = (
    items: [Desc, Surface][],
    at: P,
    rotation: { x: number; y: number; z: number; w: number },
  ) => {
    for (const [desc, surface] of items)
      surfaces.set(
        seen.createCollider(
          desc.setTranslation(at.x, at.y, at.z).setRotation(rotation),
        ).handle,
        surface,
      );
  };
  for (const [i, d] of (room.decor ?? []).entries())
    add(
      model(d.model, d.scale ?? 1, `decor[${i}] ${d.model}`),
      d.position,
      quatFromEuler({ x: 0, y: d.yaw ?? 0, z: 0 }),
    );
  const seams = separateSeams(room.blocks);
  for (const [i, solid] of room.blocks.entries()) {
    const b = { ...solid, ...seams.get(i) };
    if (b.visible === false) continue;
    const rotation = quatFromEuler(b.rotation);
    const name = `blocks[${i}] ${b.model ?? b.material ?? 'bryła'}`;
    if (b.model && !STRETCHED.has(b.model) && !SMALL.has(b.model)) {
      const up = orientedBox(b.position, b.size, b.rotation).axes[1]!;
      const h = -b.size.y / 2;
      add(
        model(b.model, 1, name),
        {
          x: b.position.x + up.x * h,
          y: b.position.y + up.y * h,
          z: b.position.z + up.z * h,
        },
        rotation,
      );
      continue;
    }
    const surface = {
      name,
      material: b.material ?? '',
      doubleSided: false,
    };
    add(
      [
        [
          ColliderDesc.cuboid(b.size.x / 2, b.size.y / 2, b.size.z / 2),
          surface,
        ],
      ],
      b.position,
      rotation,
    );
  }
  seen.step();

  const found = new Map<string, CoplanarFinding>();
  const step = Math.max(1, options.walked.length / options.viewpoints);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let v = 0; v * step < options.walked.length; v++) {
    const feet = options.walked[Math.floor(v * step)]!;
    const eye = { x: feet.x, y: feet.y + EYE_M, z: feet.z };
    for (let i = 0; i < options.directions; i++) {
      const y = -0.92 + (1.84 * (i + 0.5)) / options.directions;
      const r = Math.sqrt(1 - y * y);
      const a = golden * i + v;
      const d = { x: Math.cos(a) * r, y, z: Math.sin(a) * r };
      const ray = new Ray(eye, d);
      const first = seen.castRayAndGetNormal(ray, RANGE_M, false);
      if (!first) continue;
      const slope = Math.abs(
        first.normal.x * d.x + first.normal.y * d.y + first.normal.z * d.z,
      );
      if (slope < 0.1) continue;
      const near = first.timeOfImpact;
      const hits: { surface: Surface; normal: P }[] = [];
      seen.intersectionsWithRay(
        ray,
        near + DEPTH_GAP_M / slope,
        false,
        (hit) => {
          const n = hit.normal;
          const facing = n.x * d.x + n.y * d.y + n.z * d.z;
          const same =
            Math.abs(
              n.x * first.normal.x +
                n.y * first.normal.y +
                n.z * first.normal.z,
            ) > 0.9999;
          const surface = surfaces.get(hit.collider.handle)!;
          if (
            same &&
            facing < 0 &&
            (surface.doubleSided ||
              front(surface, hit.collider, hit.featureId, d))
          )
            hits.push({ surface, normal: { x: n.x, y: n.y, z: n.z } });
          return true;
        },
      );
      for (let p = 0; p < hits.length; p++)
        for (let q = 0; q < p; q++) {
          const [one, two] = [hits[p]!.surface, hits[q]!.surface].sort((s, t) =>
            s.name.localeCompare(t.name),
          );
          if (!options.sameMaterial && one!.material === two!.material)
            continue;
          const key = `${one!.name}|${two!.name}`;
          const old = found.get(key);
          if (old) old.count++;
          else
            found.set(key, {
              a: one!.name,
              b: two!.name,
              count: 1,
              at: {
                x: eye.x + d.x * near,
                y: eye.y + d.y * near,
                z: eye.z + d.z * near,
              },
              normal: hits[p]!.normal,
              from: eye,
            });
        }
    }
  }
  seen.free();
  return [...found.values()].sort((a, b) => b.count - a.count);

  /** Kolejność wierzchołków trafionego trójkąta: odwrócone lica są odrzucane przy rysowaniu. */
  function front(
    surface: Surface,
    collider: { rotation(): { x: number; y: number; z: number; w: number } },
    feature: number | undefined,
    d: P,
  ): boolean {
    const t = surface.triangles;
    if (!t || feature === undefined) return true;
    // Rapier numeruje tylną stronę trójkąta od liczby trójkątów wzwyż.
    const o = (feature % (t.length / 9)) * 9;
    const u = [t[o + 3]! - t[o]!, t[o + 4]! - t[o + 1]!, t[o + 5]! - t[o + 2]!];
    const w = [t[o + 6]! - t[o]!, t[o + 7]! - t[o + 1]!, t[o + 8]! - t[o + 2]!];
    const n = {
      x: u[1]! * w[2]! - u[2]! * w[1]!,
      y: u[2]! * w[0]! - u[0]! * w[2]!,
      z: u[0]! * w[1]! - u[1]! * w[0]!,
    };
    const q = collider.rotation();
    // Kierunek promienia w układzie modelu (obrót odwrotny).
    const x = -q.x;
    const y = -q.y;
    const z = -q.z;
    const tx = 2 * (y * d.z - z * d.y);
    const ty = 2 * (z * d.x - x * d.z);
    const tz = 2 * (x * d.y - y * d.x);
    const local = {
      x: d.x + q.w * tx + y * tz - z * ty,
      y: d.y + q.w * ty + z * tx - x * tz,
      z: d.z + q.w * tz + x * ty - y * tx,
    };
    return n.x * local.x + n.y * local.y + n.z * local.z < 0;
  }
}
