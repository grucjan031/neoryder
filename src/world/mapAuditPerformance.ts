import type { Vec3 } from '../core/math';
import type { AuditMapData } from './mapAudit';
import type { ModelCosts } from './mapAuditLayout';
import { thresholds as t } from './mapAuditRules';
import measured from '../data/render/mapModelBounds.json';
import { modelPoint } from './mapAuditGeometry';

type RenderObject = {
  position: Vec3;
  key: string;
  triangles: number;
  draws: number;
};
const bounds: Readonly<
  Record<string, { min: readonly number[]; max: readonly number[] }>
> = measured;
export function renderObjects(map: AuditMapData, costs: ModelCosts) {
  const batch = map.arena?.batchCellM ?? (map.staticBatching ? t.batchSize : 0),
    objects: RenderObject[] = [];
  const add = (p: Vec3, material: string, triangles: number, draws: number) => {
    const key = batch
      ? [
          material,
          Math.floor(p.x / batch),
          Math.floor(p.y / batch),
          Math.floor(p.z / batch),
        ].join('/')
      : String(objects.length);
    objects.push({ position: p, key, triangles, draws });
  };
  for (const b of [
    ...map.blocks,
    ...(map.doors ?? []),
    ...(map.gates ?? []).map((g) => g.block),
  ]) {
    if (b.visible === false) continue;
    const cost = costs[b.model ?? ''];
    add(
      b.position,
      b.model ?? b.material ?? 'world',
      cost?.triangles ?? 12,
      cost?.draws ?? 1,
    );
  }
  for (const d of [...(map.decor ?? []), ...(map.lights ?? [])]) {
    if (!d.model) continue;
    const box = bounds[d.model],
      cost = costs[d.model];
    const p = box
      ? modelPoint(
          d.position,
          d.yaw ?? 0,
          d.scale ?? 1,
          box.max.map((n, i) => (n + box.min[i]!) / 2),
        )
      : d.position;
    add(p, d.model, cost?.triangles ?? 12, cost?.draws ?? 1);
  }
  for (const key of [
    'decals',
    'signs',
    'neonTexts',
    'displayPanels',
    'panels',
  ] as const) {
    for (const d of map[key] ?? [])
      add(
        d.position,
        key + '/' + ('texture' in d ? d.texture : (d.color ?? '')),
        key === 'displayPanels' ? 12 : 2,
        1,
      );
  }
  return objects;
}
export function cameraFrame(
  objects: readonly RenderObject[],
  p: Vec3,
  yawDeg: number,
  pitchDeg = 0,
) {
  const yaw = (yawDeg * Math.PI) / 180,
    pitch = (pitchDeg * Math.PI) / 180;
  const sin = Math.sin(yaw),
    cos = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch);
  const batches = new Map<string, number>();
  let draws = 0,
    triangles = 0;
  for (const o of objects) {
    const dx = o.position.x - p.x,
      dz = o.position.z - p.z,
      dy = o.position.y - p.y - t.eye;
    if (dx * dx + dz * dz + dy * dy > t.view * t.view) continue;
    const forward = -dx * sin - dz * cos,
      depth = forward * cp + dy * sp;
    if (
      depth < 0 ||
      Math.abs(dx * cos - dz * sin) > depth * Math.tan(t.halfFov)
    )
      continue;
    triangles += o.triangles;
    const prev = batches.get(o.key);
    if (prev === undefined || prev + o.triangles > t.batchTriangles) {
      draws += o.draws;
      batches.set(o.key, o.triangles);
    } else batches.set(o.key, prev + o.triangles);
  }
  return { draws, triangles };
}
