/**
 * Audyt kolizji: porównuje fizykę gry (RoomScene) z tym, co gracz widzi (trójkąty GLB i widoczne bloki).
 * Pociski: promienie z oczu gracza w miejscach, do których doszła sonda. Ciało: kapsuła i promienie poziome.
 */
import { ColliderDesc, Capsule, Ray, World } from '@dimforge/rapier3d-compat';
import {
  CollisionGroup,
  interactionGroups,
  shotObstacles,
} from '../../src/physics';
import { InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { FusionReactor } from '../../src/render/fusionReactor';
import { moverHalf } from '../../src/world/mechanismSchema';
import { quatFromEuler } from '../../src/world/propPhysics';
import { contains, orientedBox } from '../../src/world/mapAuditGeometry';
import { shuttlePosition } from '../../src/world/shuttles';
import { armPose } from '../../src/world/arms';
import { yawRotation } from '../../src/world/bulletBlockers';
import { carrierPose } from '../../src/world/conveyors';
import { pitched } from '../../src/world/movingPieces';
import type { RoomDefinition } from '../../src/world/roomSchema';

type P = { x: number; y: number; z: number };
export type Kind =
  'strzałZablokowany' | 'przestrzał' | 'ciałoPrzenika' | 'niewidzialnaŚciana';
export interface CollisionFinding {
  kind: Kind;
  source: string;
  count: number;
  /** Największa odległość trafienia od widocznej powierzchni albo głębokość przestrzału (m). */
  worstM: number;
  from: P;
  at: P;
}
export interface CollisionAuditOptions {
  walked: P[];
  triangles: (model: string) => Float32Array;
  viewpoints?: number;
  directions?: number;
}

const EYE_M = 1.62;
const RANGE_M = 25;
/** Mniejsze różnice to zaokrąglone krawędzie modeli, nie błąd. */
const SHOT_GAP_M = 0.15;
const BODY_GAP_M = 0.35;
const STRETCHED = new Set(['pillar', 'cover_low', 'wall_segment']);
const SMALL = new Set(['crate', 'crate_small']);

/** `room` i `scene` z `openRoom` (playerProbe.ts). */
export function auditCollisions(
  { room, scene }: { room: RoomDefinition; scene: unknown },
  {
    walked,
    triangles,
    viewpoints = 400,
    directions = 260,
  }: CollisionAuditOptions,
): CollisionFinding[] {
  const world = (scene as { world: World }).world;
  world.step();

  // Świat widoczny: jeden collider na instancję, uchwyt → podpis.
  const seen = new World({ x: 0, y: 0, z: 0 });
  const label = new Map<number, string>();
  const scaled = new Map<string, Float32Array>();
  const mesh = (model: string, scale = 1) => {
    const key = `${model}:${scale}`;
    if (!scaled.has(key))
      scaled.set(
        key,
        triangles(model).map((v) => v * scale),
      );
    const points = scaled.get(key)!;
    if (!points.length) return;
    return ColliderDesc.trimesh(
      points,
      Uint32Array.from({ length: points.length / 3 }, (_, i) => i),
    );
  };
  const add = (desc: ColliderDesc | undefined, name: string) => {
    if (desc) label.set(seen.createCollider(desc).handle, name);
  };
  for (const [i, d] of (room.decor ?? []).entries()) {
    const yaw = d.yaw ?? 0;
    add(
      mesh(d.model, d.scale)
        ?.setTranslation(d.position.x, d.position.y, d.position.z)
        .setRotation({
          x: 0,
          y: Math.sin(yaw / 2),
          z: 0,
          w: Math.cos(yaw / 2),
        }),
      `decor[${i}] ${d.model}`,
    );
  }
  const boxes = room.blocks.map((b) =>
    orientedBox(b.position, b.size, b.rotation),
  );
  for (const [i, b] of room.blocks.entries()) {
    if (b.visible === false) continue;
    const rotation = quatFromEuler(b.rotation);
    const model =
      b.model && !STRETCHED.has(b.model) && !SMALL.has(b.model)
        ? mesh(b.model)
        : undefined;
    const up = boxes[i]!.axes[1]!;
    const h = -b.size.y / 2;
    add(
      model
        ? model
            .setTranslation(
              b.position.x + up.x * h,
              b.position.y + up.y * h,
              b.position.z + up.z * h,
            )
            .setRotation(rotation)
        : ColliderDesc.cuboid(b.size.x / 2, b.size.y / 2, b.size.z / 2)
            .setTranslation(b.position.x, b.position.y, b.position.z)
            .setRotation(rotation),
      `blocks[${i}] ${b.model ?? b.material ?? 'bryła'}`,
    );
  }
  // Ruchome części mechanizmów w spoczynku.
  for (const m of room.mechanisms ?? [])
    for (const e of m.effects) {
      if (e.kind !== 'mover') continue;
      const half = moverHalf(e);
      add(
        ColliderDesc.cuboid(half.x, half.y, half.z).setTranslation(
          e.from.x,
          e.from.y,
          e.from.z,
        ),
        `mechanizm ${m.id}`,
      );
    }
  for (const piece of room.setPieces ?? [])
    if (piece.kind === 'searchlight')
      add(
        ColliderDesc.ball(0.36).setTranslation(
          piece.position.x,
          piece.position.y,
          piece.position.z,
        ),
        'reflektor',
      );
    // Bryły ruchome z kolizją: pierścień obrotowy w dowolnym kącie, wózek szyny na starcie.
    else if (piece.kind === 'spinner' && piece.blocksBullets)
      add(
        mesh(piece.model, piece.scale)
          ?.setTranslation(piece.position.x, piece.position.y, piece.position.z)
          .setRotation(quatFromEuler({ x: 0, y: piece.yaw ?? 0, z: 0 })),
        `spinner ${piece.model}`,
      );
    else if (piece.kind === 'shuttle') {
      const at = shuttlePosition(piece, 0);
      add(
        mesh(piece.model, piece.scale)
          ?.setTranslation(at.x, at.y, at.z)
          .setRotation(quatFromEuler({ x: 0, y: piece.yaw ?? 0, z: 0 })),
        `shuttle ${piece.model}`,
      );
    } else if (piece.kind === 'conveyor')
      for (let i = 0; i < piece.count; i++) {
        const at = carrierPose(piece, 0, i);
        add(
          mesh(piece.model, piece.scale)
            ?.setTranslation(at.position.x, at.position.y, at.position.z)
            .setRotation(yawRotation(at.yaw)),
          `conveyor ${piece.model}`,
        );
      }
    else if (piece.kind === 'arm') {
      const at = armPose(piece, 0);
      const { turn, upper, fore, hand } = piece.models;
      for (const [model, p, rotation] of [
        [turn, piece.position, yawRotation(at.yaw)],
        [upper, at.shoulder, pitched(at.yaw, at.upperPitch)],
        [fore, at.elbow, pitched(at.yaw, at.forePitch)],
        [hand, at.wrist, yawRotation(at.handYaw)],
      ] as const)
        add(
          mesh(model)?.setTranslation(p.x, p.y, p.z).setRotation(rotation),
          `arm ${model}`,
        );
    } else if (piece.kind === 'voiceScreen')
      add(
        ColliderDesc.cuboid(piece.size.w / 2, piece.size.h / 2, 0.02)
          .setTranslation(piece.position.x, piece.position.y, piece.position.z)
          .setRotation(quatFromEuler({ x: 0, y: piece.yaw, z: 0 })),
        'voiceScreen',
      );
  for (const h of room.hazards ?? [])
    if (h.kind === 'explosive_barrel')
      add(
        ColliderDesc.cylinder(0.55, 0.4).setTranslation(
          h.position.x,
          h.position.y + 0.55,
          h.position.z,
        ),
        `beczka ${h.id}`,
      );
  // Reaktor: prawdziwa siatka renderera, bez poświat.
  for (const piece of room.setPieces ?? []) {
    if (piece.kind !== 'fusionReactor') continue;
    const view = new FusionReactor(piece);
    view.root.updateMatrixWorld(true);
    const matrix = new Matrix4();
    const each = new Matrix4();
    const v = new Vector3();
    view.root.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      // Szklany torus komory jest bryłą; reszta siatek bez obrysu to poświaty.
      if (node.userData.noOutline && node.geometry.type !== 'TorusGeometry')
        return;
      const geometry = node.geometry.index
        ? node.geometry.toNonIndexed()
        : node.geometry;
      const position = geometry.attributes.position!;
      const count = node instanceof InstancedMesh ? node.count : 1;
      const points: number[] = [];
      for (let n = 0; n < count; n++) {
        matrix.copy(node.matrixWorld);
        if (node instanceof InstancedMesh) {
          node.getMatrixAt(n, each);
          matrix.multiply(each);
        }
        for (let i = 0; i < position.count; i++) {
          v.fromBufferAttribute(position, i).applyMatrix4(matrix);
          points.push(v.x, v.y, v.z);
        }
      }
      if (points.length)
        add(
          ColliderDesc.trimesh(
            new Float32Array(points),
            Uint32Array.from({ length: points.length / 3 }, (_, i) => i),
          ),
          'reaktor',
        );
    });
  }
  seen.step();

  /** Co zatrzymało: ukryty lub większy od modelu blok zawierający punkt, inaczej obiekt spoza układu. */
  const blockAt = (p: P): string | undefined => {
    let best: string | undefined;
    for (const [i, box] of boxes.entries()) {
      if (!contains(box, p, 0.02)) continue;
      const b = room.blocks[i]!;
      const name = `blocks[${i}] ${b.visible === false ? 'UKRYTY' : (b.model ?? b.material ?? 'bryła')}`;
      if (b.visible === false || b.model) return name;
      best ??= name;
    }
    return best;
  };
  const anchors = new Map(
    (room.decor ?? []).map((d, i) => [
      [d.position.x, d.position.y, d.position.z]
        .map((n) => n.toFixed(2))
        .join(),
      `kształt decor[${i}] ${d.model}`,
    ]),
  );
  /** Bloker pocisków stoi w początku układu swojego modelu. */
  const shapeOf = (collider: Collider): string | undefined => {
    const member = collider.collisionGroups() >>> 16;
    if (!(member & CollisionGroup.BulletBlocker)) return;
    const t = collider.translation();
    return (
      anchors.get([t.x, t.y, t.z].map((n) => n.toFixed(2)).join()) ??
      'kształt modelu bloku, szyldu lub reaktora'
    );
  };
  const found = new Map<string, CollisionFinding>();
  const report = (
    kind: Kind,
    source: string,
    worstM: number,
    from: P,
    at: P,
  ) => {
    const key = `${kind}|${source}`;
    const old = found.get(key);
    if (!old) found.set(key, { kind, source, count: 1, worstM, from, at });
    else {
      old.count++;
      if (worstM > old.worstM) Object.assign(old, { worstM, from, at });
    }
  };
  const along = (o: P, d: P, t: number): P => ({
    x: o.x + d.x * t,
    y: o.y + d.y * t,
    z: o.z + d.z * t,
  });
  /** Odległość punktu od najbliższej widocznej powierzchni. */
  const gapAt = (p: P): number => {
    const near = seen.projectPoint(p, false);
    return near
      ? Math.hypot(near.point.x - p.x, near.point.y - p.y, near.point.z - p.z)
      : Infinity;
  };
  // Skrzynie-rekwizyty i worki stoją w swoich systemach: ich trafień nie oceniamy.
  const shots = interactionGroups(
    CollisionGroup.PlayerProjectile,
    shotObstacles,
  );
  const body = interactionGroups(CollisionGroup.Player, CollisionGroup.World);
  const doors = room.doors.map((d) => orientedBox(d.position, d.size));
  const skip = (p: P) => doors.some((box) => contains(box, p, 0.05));

  const step = Math.max(1, walked.length / viewpoints);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let v = 0; v * step < walked.length; v++) {
    const feet = walked[Math.floor(v * step)]!;
    const eye = { x: feet.x, y: feet.y + EYE_M, z: feet.z };
    for (let i = 0; i < directions; i++) {
      // Równe pokrycie pasa ±53° wokół poziomu; obrót co punkt, żeby nie powtarzać kierunków.
      const y = -0.8 + (1.6 * (i + 0.5)) / directions;
      const r = Math.sqrt(1 - y * y);
      const a = golden * i + v;
      const d = { x: Math.cos(a) * r, y, z: Math.sin(a) * r };
      const ray = new Ray(eye, d);
      const hit = world.castRay(ray, RANGE_M, true, undefined, shots);
      const view = seen.castRay(ray, RANGE_M, true);
      const hitT = hit?.timeOfImpact ?? RANGE_M;
      const viewT = view?.timeOfImpact ?? RANGE_M;
      if (hit && hitT < viewT - SHOT_GAP_M) {
        const at = along(eye, d, hitT);
        const gap = gapAt(at);
        if (gap <= SHOT_GAP_M || skip(at)) continue;
        const source = shapeOf(hit.collider) ?? blockAt(at);
        // Pociąg, winda i cele mechanizmów mają własne modele, których audyt nie rysuje.
        if (source) report('strzałZablokowany', source, gap, eye, at);
      } else if (view && viewT < hitT - SHOT_GAP_M) {
        const at = along(eye, d, viewT);
        // Fizyka tuż obok promienia oznacza muśniętą krawędź, a nie dziurę.
        const near = world.projectPoint(at, false, undefined, shots);
        const gap = near
          ? Math.hypot(
              near.point.x - at.x,
              near.point.y - at.y,
              near.point.z - at.z,
            )
          : RANGE_M;
        if (gap > 0.06)
          report('przestrzał', label.get(view.collider.handle)!, gap, eye, at);
      }
    }
  }
  const core = new Capsule(0.4, 0.15);
  for (const feet of walked) {
    const centre = { x: feet.x, y: feet.y + 1.0, z: feet.z };
    seen.intersectionsWithShape(
      centre,
      { x: 0, y: 0, z: 0, w: 1 },
      core,
      (c) => {
        report('ciałoPrzenika', label.get(c.handle)!, 0, feet, centre);
        return true;
      },
    );
    for (const height of [0.45, 1, 1.6])
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const o = { x: feet.x, y: feet.y + height, z: feet.z };
        const d = { x: Math.cos(a), y: 0, z: Math.sin(a) };
        const hit = world.castRay(new Ray(o, d), 2, true, undefined, body);
        if (!hit) continue;
        const at = along(o, d, hit.timeOfImpact);
        const gap = gapAt(at);
        const source = blockAt(at);
        if (source && gap > BODY_GAP_M && !skip(at))
          report('niewidzialnaŚciana', source, gap, o, at);
      }
  }
  seen.free();
  return [...found.values()].sort((a, b) => b.count - a.count);
}
