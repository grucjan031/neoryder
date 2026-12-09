import {
  ColliderDesc,
  RigidBodyDesc,
  type World,
} from '@dimforge/rapier3d-compat';
import { CollisionGroup, interactionGroups } from '../physics';
import type { DecorDef, SetPieceDefinition } from './dressingSchema';
import { tuning } from '../core/tuning';
import type { Vec3 } from '../core/math';
import { pieceDefaults, signDefaults, type SignDef } from './dressingSchema';
import { orientedBox, surfaceY } from './mapAuditGeometry';

interface FloorBlock {
  position: Vec3;
  size: Vec3;
  rotation?: Vec3;
  walkable?: boolean;
}
export function dressingFloor(blocks: readonly FloorBlock[], fallback = 0) {
  const surfaces = blocks
    .filter((b) => b.walkable !== false)
    .map((b) => orientedBox(b.position, b.size, b.rotation));
  return (p: Vec3) => {
    let best = -Infinity;
    for (const box of surfaces) {
      const top = surfaceY(box, p, 0);
      if (top !== undefined && top <= p.y + 0.001 && top > best) best = top;
    }
    return Number.isFinite(best) ? best : fallback;
  };
}

import bounds from './decorBounds.json';

interface Bounds {
  blocksBullets: boolean;
  min: number[];
  max: number[];
}
const models: Readonly<Record<string, Bounds>> = bounds;
const groups = interactionGroups(
  CollisionGroup.BulletBlocker,
  CollisionGroup.PlayerProjectile | CollisionGroup.EnemyProjectile,
);

function boxDescriptor(
  center: Vec3,
  size: Vec3,
  yaw: number,
  minThickness: number,
) {
  // Rapier używa float32. Zachowaj powierzchnię przy stycznych promieniach
  // również po zaokrągleniu środka i obrotu w układzie świata.
  const margin =
    2 ** -22 *
    Math.max(1, Math.abs(center.x), Math.abs(center.y), Math.abs(center.z));
  return ColliderDesc.cuboid(
    Math.max(size.x, minThickness) / 2 + margin,
    Math.max(size.y, minThickness) / 2 + margin,
    Math.max(size.z, minThickness) / 2 + margin,
  )
    .setTranslation(center.x, center.y, center.z)
    .setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
    .setCollisionGroups(groups);
}
export function decorBulletBox(
  def: DecorDef,
  minThickness: number,
  floor?: (p: Vec3) => number,
) {
  const box = models[def.model];
  if (!box || !(def.blocksBullets ?? box.blocksBullets)) return;
  const { position, yaw = 0, scale = 1 } = def;
  const size = box.max.map((v, i) => (v - box.min[i]!) * scale);
  if (
    Math.min(...size) < 0.02 &&
    position.y + box.min[1]! * scale - (floor?.(position) ?? 0) > 2.6
  )
    return;
  const [x, y, z] = box.max.map((v, i) => ((v + box.min[i]!) * scale) / 2) as [
    number,
    number,
    number,
  ];
  const cos = Math.cos(yaw),
    sin = Math.sin(yaw);
  return boxDescriptor(
    {
      x: position.x + x * cos + z * sin,
      y: position.y + y,
      z: position.z - x * sin + z * cos,
    },
    { x: size[0]!, y: size[1]!, z: size[2]! },
    yaw,
    minThickness,
  );
}

export function addBulletBlockers(
  world: World,
  decor: readonly DecorDef[] | undefined,
  minThickness: number,
  pieces?: readonly SetPieceDefinition[],
  blocks: readonly FloorBlock[] = [],
  signs: readonly SignDef[] = [],
): void {
  let body;
  const add = (desc: ColliderDesc | undefined) => {
    if (!desc) return;
    body ??= world.createRigidBody(RigidBodyDesc.fixed());
    world.createCollider(desc, body);
  };
  let floor: ReturnType<typeof dressingFloor> | undefined;
  const floorAt = (p: Vec3) => (floor ??= dressingFloor(blocks))(p);
  for (const def of decor ?? [])
    add(decorBulletBox(def, minThickness, floorAt));
  for (const sign of signs) {
    if (!(sign.blocksBullets ?? signDefaults[sign.kind])) continue;
    const depth = tuning.city.signFrameM;
    const yaw = sign.yaw ?? 0;
    add(
      boxDescriptor(
        {
          x: sign.position.x - (Math.sin(yaw) * depth) / 2,
          y: sign.position.y,
          z: sign.position.z - (Math.cos(yaw) * depth) / 2,
        },
        { x: sign.size.w + depth, y: sign.size.h + depth, z: depth },
        yaw,
        minThickness,
      ),
    );
  }
  for (const def of pieces ?? []) {
    if (!(def.blocksBullets ?? pieceDefaults[def.kind])) continue;
    const p = def.position;
    if (def.kind === 'departureBoard')
      add(
        boxDescriptor(
          p,
          { x: def.size.w, y: def.size.h, z: 0 },
          def.yaw ?? 0,
          minThickness,
        ),
      );
    if (def.kind === 'searchlight')
      add(
        boxDescriptor(p, { x: 0.72, y: 0.72, z: 0.72 }, def.yaw, minThickness),
      );
    if (def.kind === 'fusionReactor') {
      const t = tuning.render.fusionReactor,
        scale = def.scale ?? 1;
      const yaw = def.yaw ?? 0;
      const width = 2 * (t.foundationRadiusM + 0.4) * scale,
        height = t.solenoidHeightM * scale;
      // Sześć słupów uzwojeń wokół podstawy, poza obrysem fundamentu.
      const postR = (t.foundationRadiusM + 1.1) * scale;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const lx = postR * Math.cos(a),
          lz = postR * Math.sin(a);
        add(
          boxDescriptor(
            {
              x: p.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
              y: p.y + 1.1 * scale,
              z: p.z - lx * Math.sin(yaw) + lz * Math.cos(yaw),
            },
            { x: 1.3 * scale, y: 1.8 * scale, z: 1.3 * scale },
            yaw,
            minThickness,
          ),
        );
      }
      add(
        boxDescriptor(
          { ...p, y: p.y + height / 2 },
          { x: width, y: height, z: width },
          def.yaw ?? 0,
          minThickness,
        ),
      );
    }
  }
}
