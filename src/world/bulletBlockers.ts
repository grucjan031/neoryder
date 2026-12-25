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
import { contains, orientedBox } from './mapAuditGeometry';
import { quatFromEuler } from './propPhysics';
import { reactorShape } from './reactorShape';
import bounds from './decorBounds.json';
import shapesJson from './decorShapes.json';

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

/**
 * Kształt w układzie modelu, w jednostkach 5 mm: pudełka [minX, minY, minZ, maxX, maxY, maxZ]
 * albo, dla dużych skosów i łuków, siatka (`v`: wierzchołki, `f`: trójkąty).
 */
type Shape =
  | readonly (readonly number[])[]
  | { readonly v: readonly number[]; readonly f: readonly number[] };
const shapes = shapesJson as unknown as Readonly<Record<string, Shape>>;
const isMesh = (
  shape: Shape,
): shape is Extract<Shape, { v: readonly number[] }> => 'v' in shape;
const isSolid = (shape: Shape | undefined): shape is Shape =>
  !!shape && (isMesh(shape) ? shape.f.length > 0 : shape.length > 0);
const SHAPE_UNIT_M = 0.005;
/** Tyle objętości ukrytego bloku musi zajmować widoczna bryła, żeby to ona zatrzymywała pociski. */
const COVERED_FRACTION = 0.5;
const COVER_MARGIN_M = 0.05;
/** Większe modele (kopuła, hala, jaskinia) to puste skorupy: ich obwiednia niczego nie wypełnia. */
const SHELL_MIN_SIDE_M = 5;
const BOX_FACES = [
  0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2,
  6, 0, 6, 4, 1, 5, 7, 1, 7, 3,
];

/** Kształt modelu z siatki GLB (tools/maps/bakeDecorShapes.mjs) jako jeden collider pocisków. */
function shapeDescriptor(
  model: string,
  position: Vec3,
  rotation: { x: number; y: number; z: number; w: number },
  scale = 1,
): ColliderDesc | undefined {
  const shape = shapes[model];
  if (!isSolid(shape)) return;
  const unit = SHAPE_UNIT_M * scale;
  const place = (points: Float32Array, faces: Uint32Array) =>
    ColliderDesc.trimesh(points, faces)
      .setTranslation(position.x, position.y, position.z)
      .setRotation(rotation)
      .setCollisionGroups(groups);
  if (isMesh(shape))
    return place(
      Float32Array.from(shape.v, (n) => n * unit),
      Uint32Array.from(shape.f),
    );
  const boxes = shape;
  const points = new Float32Array(boxes.length * 24);
  const faces = new Uint32Array(boxes.length * 36);
  boxes.forEach((box, b) => {
    for (let corner = 0; corner < 8; corner++) {
      const o = (b * 8 + corner) * 3;
      for (let k = 0; k < 3; k++)
        points[o + k] = box[corner & (1 << k) ? k + 3 : k]! * unit;
    }
    BOX_FACES.forEach((v, i) => (faces[b * 36 + i] = b * 8 + v));
  });
  return place(points, faces);
}
/** Kształt pocisków modelu w układzie ruchomego ciała (`shuttles.ts`). */
export const movingShape = (model: string, scale = 1) =>
  shapeDescriptor(
    model,
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 0, w: 1 },
    scale,
  );
export const yawRotation = (yaw = 0) => ({
  x: 0,
  y: Math.sin(yaw / 2),
  z: 0,
  w: Math.cos(yaw / 2),
});
function shapeBounds(def: DecorDef) {
  const shape = shapes[def.model];
  if (!isSolid(shape)) return;
  const unit = SHAPE_UNIT_M * (def.scale ?? 1);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const grow = (v: number, k: number) => {
    min[k] = Math.min(min[k]!, v * unit);
    max[k] = Math.max(max[k]!, v * unit);
  };
  if (isMesh(shape)) shape.v.forEach((v, i) => grow(v, i % 3));
  else for (const box of shape) box.forEach((v, i) => grow(v, i % 3));
  if (Math.min(...max.map((v, k) => v - min[k]!)) > SHELL_MIN_SIDE_M) return;
  const [x, y, z] = min.map((v, k) => (v + max[k]!) / 2) as [
    number,
    number,
    number,
  ];
  const yaw = def.yaw ?? 0;
  const { position } = def;
  return orientedBox(
    {
      x: position.x + x * Math.cos(yaw) + z * Math.sin(yaw),
      y: position.y + y,
      z: position.z - x * Math.sin(yaw) + z * Math.cos(yaw),
    },
    { x: max[0]! - min[0]!, y: max[1]! - min[1]!, z: max[2]! - min[2]! },
    { x: 0, y: yaw, z: 0 },
  );
}

export interface ShotBlock {
  position: Vec3;
  size: Vec3;
  rotation?: Vec3 | undefined;
  walkable?: boolean | undefined;
  model?: string | undefined;
  visible?: boolean | undefined;
  /** Ręczny wyjątek: czy bryła bloku zatrzymuje pociski. */
  bullets?: boolean | undefined;
}
/** Modele rozciągane do bloku: bryła bloku jest wtedy ich dokładnym obrysem. */
const STRETCHED = new Set(['pillar', 'cover_low', 'wall_segment']);
const hasShape = (block: ShotBlock) =>
  block.visible !== false &&
  !!block.model &&
  !STRETCHED.has(block.model) &&
  isSolid(shapes[block.model]);

/**
 * Bloki, które zatrzymują ciała, ale nie pociski: rekwizyty o stałej skali (pociski zatrzymuje
 * kształt modelu) i ukryte bryły wypełnione widocznym meblem lub innym blokiem.
 */
export function bodyOnlyBlocks<T extends ShotBlock>(
  blocks: readonly T[],
  decor: readonly DecorDef[] = [],
): Set<T> {
  const result = new Set<T>();
  const visible = [
    ...decor
      .filter((def) => def.blocksBullets !== false)
      .flatMap((def) => shapeBounds(def) ?? []),
    ...blocks
      .filter((b) => b.visible !== false)
      .map((b) => orientedBox(b.position, b.size, b.rotation)),
  ].map((box) => ({ box, reach: Math.hypot(...box.half) }));
  for (const block of blocks) {
    if (block.bullets !== undefined) {
      if (!block.bullets) result.add(block);
      continue;
    }
    if (hasShape(block)) {
      result.add(block);
      continue;
    }
    if (block.visible !== false || block.walkable) continue;
    if (block.rotation?.x || block.rotation?.z) continue;
    const own = orientedBox(block.position, block.size, block.rotation);
    const reach = Math.hypot(...own.half);
    const near = visible.filter(
      ({ box, reach: r }) =>
        Math.hypot(
          box.center.x - own.center.x,
          box.center.y - own.center.y,
          box.center.z - own.center.z,
        ) <
        r + reach,
    );
    if (!near.length) continue;
    let inside = 0;
    let count = 0;
    for (const i of [-0.8, -0.4, 0, 0.4, 0.8])
      for (const j of [-0.8, -0.4, 0, 0.4, 0.8])
        for (const k of [-0.8, -0.4, 0, 0.4, 0.8]) {
          const p = { ...own.center };
          [i, j, k].forEach((f, axis) => {
            const n = own.axes[axis]!;
            const h = own.half[axis]! * f;
            p.x += n.x * h;
            p.y += n.y * h;
            p.z += n.z * h;
          });
          count++;
          if (near.some(({ box }) => contains(box, p, COVER_MARGIN_M)))
            inside++;
        }
    if (inside / count >= COVERED_FRACTION) result.add(block);
  }
  return result;
}

/** Grupa kolizji bloku układu; `bodyOnly` przepuszcza pociski obu stron. */
export function blockGroups(bodyOnly: boolean): number {
  return interactionGroups(
    CollisionGroup.World,
    bodyOnly
      ? 0xffff &
          ~(CollisionGroup.PlayerProjectile | CollisionGroup.EnemyProjectile)
      : 0xffff,
  );
}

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
/** Obrys rekwizytu, który się przewraca (`ScatterProps`): jedna bryła łatwa do przesuwania. */
export function decorBulletBox(def: DecorDef, minThickness: number) {
  const box = models[def.model];
  if (!box || !(def.blocksBullets ?? box.blocksBullets)) return;
  const { position, yaw = 0, scale = 1 } = def;
  const size = box.max.map((v, i) => (v - box.min[i]!) * scale);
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
  signs: readonly SignDef[] = [],
  bodyOnly: ReadonlySet<ShotBlock> = new Set(),
): void {
  let body;
  const add = (desc: ColliderDesc | undefined) => {
    if (!desc) return;
    body ??= world.createRigidBody(RigidBodyDesc.fixed());
    world.createCollider(desc, body);
  };
  for (const def of decor ?? [])
    if (def.blocksBullets !== false)
      add(
        shapeDescriptor(
          def.model,
          def.position,
          yawRotation(def.yaw),
          def.scale,
        ),
      );
  for (const block of bodyOnly) {
    if (!hasShape(block)) continue;
    // Początek układu modelu leży w środku spodu bloku (`placeBlockModel`).
    const rotation = quatFromEuler(block.rotation);
    const box = orientedBox(block.position, block.size, block.rotation);
    const up = box.axes[1]!;
    const down = -block.size.y / 2;
    add(
      shapeDescriptor(
        block.model!,
        {
          x: block.position.x + up.x * down,
          y: block.position.y + up.y * down,
          z: block.position.z + up.z * down,
        },
        rotation,
      ),
    );
  }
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
    // Pierścień wokół osi obrotu wygląda tak samo pod każdym kątem, więc wystarcza kształt nieruchomy.
    if (def.kind === 'spinner' && !def.blockerTurns)
      add(shapeDescriptor(def.model, p, yawRotation(def.yaw), def.scale));
    if (def.kind === 'departureBoard' || def.kind === 'voiceScreen')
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
      const { points, faces } = reactorShape(
        tuning.render.fusionReactor,
        p,
        def.yaw,
        def.scale,
      );
      add(ColliderDesc.trimesh(points, faces).setCollisionGroups(groups));
    }
  }
}
