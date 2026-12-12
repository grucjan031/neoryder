import type { Vec3 } from '../core/math';
import grab from '../data/powers/grab.json';
import assault from '../data/modes/assault.json';
import heistMode from '../data/modes/heist.json';
import { tuning } from '../core/tuning';
import { distance } from '../core/math';
import type { AuditMapData, AuditFinding } from './mapAudit';
import {
  contains,
  intersects,
  surfaceY,
  surfaceDistance,
  orientedBox,
  type Box,
} from './mapAuditGeometry';
import { dot, sub, normalize } from '../core/math';
import {
  thresholds as t,
  exceptions,
  geometricConfidence,
  ruleCatalog,
  type Rule,
} from './mapAuditRules';
import { ArenaSurfaceNavigation } from './arenaSurfaceNavigation';
import type { RoomDefinition } from './roomSchema';
import { renderObjects, cameraFrame } from './mapAuditPerformance';
import { facePoint, type ElevatorDefinition } from './elevatorSchema';

type EnemyProfile = {
  stationary?: boolean;
  attackRange: number;
  preferredRange?: number;
  rangeTolerance?: number;
  drone?: { hoverHeightM: number };
  projectileSpeed?: number;
  projectileLifetimeS?: number;
  muzzle?: Vec3;
};
const enemies = import.meta.glob<EnemyProfile>('../data/enemies/*.json', {
  eager: true,
  import: 'default',
});

type Spawn = { x: number; z: number; y?: number; kind?: string };
type Zone = { position?: Vec3; size?: Vec3; radiusM?: number };
export interface LayoutData {
  staticBatching?: boolean;
  navigation?: {
    batchCellM?: number;
    navigationCellM?: number;
    navigationClearanceM?: number;
    navigationMaxRiseM?: number;
    navigationHeadroomM?: number;
    points?: readonly { position: Vec3; radiusM?: number }[];
    spawnPoints?: readonly Spawn[];
    heist?: {
      playerSpawn: Vec3;
      base: Vec3;
      extraction: Vec3;
      spawnPoints: readonly Spawn[];
    };
    assault?: {
      sectors: readonly {
        playerSpawn: Vec3;
        stations: readonly Vec3[];
        spawnPoints: readonly Spawn[];
      }[];
    };
  };
  interactions?: readonly { position: Vec3 }[];
  puzzle?: { object: { position: Vec3 }; position?: Vec3 };
  auditIgnore?: readonly { rule: string; path: string; reason: string }[];
  displayPanels?: readonly {
    position: Vec3;
    color?: string;
    size?: Vec3;
    yaw?: number;
  }[];
  encounters?: readonly {
    zone?: Zone;
    liftSpawn?: unknown;
    spawnHeightM?: number;
    spawnPoints?: readonly Spawn[];
    deployment?: Readonly<Record<string, readonly Spawn[] | undefined>>;
  }[];
  checkpoints?: readonly { position: Vec3; yawDeg?: number }[];
  objectives?: readonly {
    id: string;
    kind: string;
    position?: Vec3;
    radiusM?: number;
  }[];
  objectiveOrder?: readonly string[];
  objectivePositions?: Readonly<Record<string, Vec3>>;
  spawnPoints?: readonly Spawn[];
  minSpawnDistance?: number;
  killPlane?: unknown;
  elevators?: readonly {
    open?: boolean;
    x: number;
    z: number;
    width: number;
    depth: number;
    stops: readonly { y: number }[];
  }[];
}
type Solid = { def: AuditMapData['blocks'][number]; path: string; box: Box };
type Prop = {
  mounted?: boolean;
  model?: { ends?: readonly number[][] };
  def: { model: string; position: Vec3 };
  path: string;
  box: Box;
};
type Report = (
  rule: Rule,
  path: string,
  point: Vec3,
  message: string,
  severity?: AuditFinding['severity'],
  confidence?: number,
) => void;
export type ModelCosts = Readonly<
  Record<
    string,
    {
      draws: number;
      triangles: number;
      colors?: readonly string[];
      bounds?: { min: readonly number[]; max: readonly number[] };
    }
  >
>;
const horizontal = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const middle = (a: Vec3, b: Vec3): Vec3 => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
  z: (a.z + b.z) / 2,
});
function rayEntry(a: Vec3, b: Vec3, box: Box) {
  let start = 0,
    end = 1;
  for (let i = 0; i < 3; i++) {
    const v = box.axes[i]!,
      h = box.half[i]!;
    const origin =
      (a.x - box.center.x) * v.x +
      (a.y - box.center.y) * v.y +
      (a.z - box.center.z) * v.z;
    const d = (b.x - a.x) * v.x + (b.y - a.y) * v.y + (b.z - a.z) * v.z;
    if (Math.abs(d) < 1e-8) {
      if (Math.abs(origin) > h) return Infinity;
      continue;
    }
    const near = (-h - origin) / d,
      far = (h - origin) / d;
    start = Math.max(start, Math.min(near, far));
    end = Math.min(end, Math.max(near, far));
    if (start > end) return Infinity;
  }
  return start;
}
function rayHit(a: Vec3, b: Vec3, box: Box) {
  return rayEntry(a, b, box) <= 1;
}
export function inspectLayout(
  map: AuditMapData,
  blocks: Solid[],
  floors: Solid[],
  props: Prop[],
  blockModels: (Prop & { collider: Box })[],
  report: Report,
  costs: ModelCosts,
  mapId: string,
  fixed: Solid[],
) {
  const emit = (
    rule: Rule,
    path: string,
    p: Vec3,
    detail = '',
    error = false,
    confidence = error ? 1 : 0.8,
  ) => {
    report(
      rule,
      path,
      p,
      ruleCatalog[rule].description + (detail ? ' · ' + detail : ''),
      rule === 'drawBudget' && !exceptions.calibratedMaps.has(mapId)
        ? 'info'
        : error
          ? 'error'
          : ruleCatalog[rule].severity,
      confidence,
    );
  };
  const floorLevels = [
    map.playerSpawn.y,
    ...(map.checkpoints ?? []).map((c) => c.position.y),
  ];
  floors = [
    ...floors,
    ...blocks.filter(
      (b) =>
        b.def.walkable !== false &&
        floorLevels.some((y) => Math.abs(b.box.max.y - y) < t.contact) &&
        (b.def.model
          ? b.def.size.y <= t.step
          : b.def.material !== 'facade' &&
            b.def.size.y <= Math.max(b.def.size.x, b.def.size.z)) &&
        Math.min(b.def.size.x, b.def.size.z) >= t.passage &&
        !floors.includes(b),
    ),
  ];
  const floorSet = new Set(floors);
  const walls = blocks.filter((b) => !floorSet.has(b));
  const visible = blocks.filter((b) => b.def.visible !== false);
  const physicalModels = [...props, ...blockModels];
  const cables = new Set(props.filter((p) => p.model?.ends).map((p) => p.path));
  const modeled = new Set(blockModels.map((m) => m.path));
  const supports = [
    ...visible.filter((s) => !modeled.has(s.path)),
    ...physicalModels,
  ];
  function index<T extends { box: Box }>(items: T[]) {
    const bins = new Map<string, T[]>(),
      size = t.cameraStep;
    for (const item of items)
      for (
        let x = Math.floor(item.box.min.x / size);
        x <= Math.floor(item.box.max.x / size);
        x++
      )
        for (
          let z = Math.floor(item.box.min.z / size);
          z <= Math.floor(item.box.max.z / size);
          z++
        ) {
          const key = x + ',' + z;
          const bin = bins.get(key);
          if (bin) bin.push(item);
          else bins.set(key, [item]);
        }
    return (p: Vec3) =>
      bins.get(Math.floor(p.x / size) + ',' + Math.floor(p.z / size)) ?? [];
  }
  const nearFloor = index(floors),
    nearWall = index(walls);
  const heightAt = (p: Vec3) =>
    nearFloor(p).flatMap((f) => {
      const y = surfaceY(f.box, p, 0);
      return y === undefined ? [] : [y];
    });
  const ground = (p: Vec3) =>
    heightAt(p).some((y) => Math.abs(y - p.y) <= t.step);
  const blocked = (p: Vec3) =>
    nearWall(p).some((b) =>
      contains(b.box, { ...p, y: p.y + t.coverHeight }, 0),
    );
  const sight = (a: Vec3, b: Vec3) =>
    !walls.some((w) =>
      rayHit(
        { ...a, y: a.y + t.coverHeight },
        { ...b, y: b.y + t.coverHeight },
        w.box,
      ),
    );
  const start = map.playerSpawn;
  const config = map.arena;
  const cellSize = config?.navigationCellM ?? t.cell;
  const navBlocks = blocks.flatMap((b) => {
    // Niski kolider na poziomie posadzki (np. krawędź peronu z GLB) podtrzymuje kapsułę.
    if (
      !floorSet.has(b) ||
      (!b.def.rotation?.y && !(b.def.rotation?.x && b.def.rotation?.z))
    )
      return [{ ...b.def, walkable: floorSet.has(b) }];
    const tiles = [];
    for (
      let i = Math.floor(b.box.min.x / cellSize);
      i * cellSize < b.box.max.x;
      i++
    )
      for (
        let j = Math.floor(b.box.min.z / cellSize);
        j * cellSize < b.box.max.z;
        j++
      ) {
        const p = { x: (i + 0.5) * cellSize, y: 0, z: (j + 0.5) * cellSize },
          y = surfaceY(b.box, p, 0);
        if (y !== undefined)
          tiles.push({
            position: { ...p, y: y - t.contact / 2 },
            size: { x: cellSize, y: t.contact, z: cellSize },
            walkable: true,
          });
      }
    return tiles;
  });
  const nav = new ArenaSurfaceNavigation({
    ...map,
    blocks: navBlocks,
    arena: {
      ...config,
      navigationCellM: config?.navigationCellM ?? t.cell,
      navigationClearanceM: config?.navigationClearanceM ?? t.passage / 2,
      navigationHeadroomM:
        config?.navigationHeadroomM ??
        tuning.player.slideCapsuleHeight + tuning.player.controllerOffset,
      navigationMaxRiseM: config?.navigationMaxRiseM ?? t.step,
    },
  } as RoomDefinition);
  const graph = nav.batchGraph(),
    origin = graph.locate(start);
  const forward = new Map<number, number[]>(),
    reverse = new Map<number, number[]>();
  const enemyDrops = new Map<number, number[]>();
  function link(a: number | undefined, b: number | undefined) {
    if (a === undefined || b === undefined || a === b) return;
    for (const [links, from, to] of [
      [forward, a, b],
      [reverse, b, a],
    ] as const) {
      const edges = links.get(from);
      if (edges) edges.push(to);
      else links.set(from, [to]);
    }
  }
  const edges: { floor: Solid; from: Vec3; to: Vec3; depth: number }[] = [];
  const nearBlock = index(blocks);
  const bodyOffsets = [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;
  function clearLanding(from: Vec3, to: Vec3) {
    return bodyOffsets.every(([dx, dz]) => {
      const p = {
        ...to,
        x: to.x + dx * tuning.player.capsuleRadius,
        z: to.z + dz * tuning.player.capsuleRadius,
      };
      const low = { ...p, y: to.y + tuning.player.controllerOffset };
      const high = { ...p, y: from.y + tuning.player.slideCapsuleHeight };
      return !nearBlock(p).some((b) => {
        const support = floorSet.has(b) && surfaceY(b.box, to, 0);
        if (typeof support === 'number' && Math.abs(support - to.y) < t.contact)
          return false;
        return rayHit(low, high, b.box);
      });
    });
  }
  // Siatka o kroku 1 m potrafi zgubić legalną rampę: wznios między
  // środkami komórek przekracza wtedy wysokość pojedynczego stopnia.
  for (const ramp of floors) {
    const normal = ramp.box.axes[1]!;
    if (
      normal.y >= 1 ||
      normal.y < Math.cos((tuning.player.maxSlopeDeg * Math.PI) / 180)
    )
      continue;
    const axis =
      Math.abs(ramp.box.axes[0]!.y) > Math.abs(ramp.box.axes[2]!.y) ? 0 : 2;
    const dir = ramp.box.axes[axis]!;
    if (2 * ramp.box.half[2 - axis]! < t.passage) continue;
    const end = (side: number) => {
      const length = side * ramp.box.half[axis]!;
      const p = {
        x: ramp.box.center.x + normal.x * ramp.box.half[1]! + dir.x * length,
        y: ramp.box.center.y + normal.y * ramp.box.half[1]! + dir.y * length,
        z: ramp.box.center.z + normal.z * ramp.box.half[1]! + dir.z * length,
      };
      p.x += (side * dir.x * cellSize) / 2;
      p.z += (side * dir.z * cellSize) / 2;
      return ground(p) && !blocked(p) ? p : undefined;
    };
    const low = end(-1),
      high = end(1);
    if (!low || !high || !sight(low, high)) continue;
    const a = graph.locate(low),
      b = graph.locate(high);
    link(a, b);
    link(b, a);
    // Na rzadkiej siatce także środkowe komórki pochyłej płyty mogą być
    // odcięte od jej końców, choć na całej długości jest ciągłe podparcie.
    const samples = Math.ceil(horizontal(low, high) / (cellSize / 2));
    for (let i = 1; i < samples; i++) {
      const u = i / samples;
      const p = {
        x: low.x + (high.x - low.x) * u,
        y: 0,
        z: low.z + (high.z - low.z) * u,
      };
      const y = surfaceY(ramp.box, p, 0);
      if (y === undefined) continue;
      p.y = y;
      const n = graph.locate(p);
      link(a, n);
      link(n, a);
    }
  }
  for (const lift of (map.elevators ?? []) as readonly ElevatorDefinition[]) {
    if (lift.open) continue;
    const stops = lift.stops.map((s) =>
      graph.locate(
        facePoint(lift, s.doorSide, s.y, tuning.elevator.landingOffsetM),
      ),
    );
    for (const a of stops) for (const b of stops) link(a, b);
  }
  for (const floor of floors) {
    const b = floor.box;
    for (const axis of ['x', 'z'] as const)
      for (const side of [-1, 1]) {
        const edge = side < 0 ? b.min[axis] : b.max[axis];
        const inset = Math.max(cellSize, t.passage / 2) + t.contact;
        const along = axis === 'x' ? 'z' : 'x';
        const span = b.max[along] - b.min[along];
        const samples = Math.max(1, Math.ceil(span / cellSize));
        for (let sample = 0; sample < samples; sample++) {
          const from = {
            ...b.center,
            [axis]: edge - side * inset,
            [along]: b.min[along] + ((sample + 0.5) * span) / samples,
          };
          const y = surfaceY(b, from, 0);
          if (y === undefined) continue;
          from.y = y;
          const to = { ...from, [axis]: edge + side * inset };
          const heights = heightAt(to);
          if (
            heights.some((h) => Math.abs(h - y) <= t.step) ||
            blocked(from) ||
            blocked(to) ||
            [
              ...nearWall(from),
              ...nearWall(to),
              ...nearWall(middle(from, to)),
            ].some((w) =>
              rayHit(
                { ...from, y: y + t.coverHeight / 2 },
                { ...to, y: y + t.coverHeight / 2 },
                w.box,
              ),
            )
          )
            continue;
          const lower = heights.filter((h) => h < y - t.step);
          const depth = lower.length ? y - Math.max(...lower) : Infinity;
          if (lower.length) {
            to.y = Math.max(...lower);
            if (blocked(to) || !clearLanding(from, to)) continue;
            const a = graph.locate(from),
              b = graph.locate(to);
            if (depth <= t.safeDrop && a !== undefined && b !== undefined) {
              link(a, b);
              const incoming = enemyDrops.get(b);
              if (incoming) incoming.push(a);
              else enemyDrops.set(b, [a]);
            }
            if (
              depth <= t.jump &&
              !blocks.some(
                (w) =>
                  rayHit(
                    { ...to, y: to.y + t.headroom },
                    { ...to, y: from.y + t.headroom },
                    w.box,
                  ) ||
                  rayHit(
                    { ...to, y: from.y + t.headroom },
                    { ...from, y: from.y + t.headroom },
                    w.box,
                  ),
              )
            )
              link(b, a);
          }
          edges.push({ floor, from, to, depth });
        }
      }
  }
  function flood(
    links: Map<number, number[]>,
    seeds = origin === undefined ? [] : [origin],
  ) {
    const cells = new Set(seeds);
    for (const i of cells) {
      for (let n = graph.offsets[i]!; n < graph.offsets[i + 1]!; n++)
        cells.add(graph.edges[n]!);
      for (const j of links.get(i) ?? []) cells.add(j);
    }
    return cells;
  }
  const component = flood(forward),
    returnable = flood(reverse);
  const enemyReach = flood(enemyDrops, [...component]);
  const reachable = (p: Vec3) => {
    const cell = graph.locate(p);
    return (
      ground(p) && !blocked(p) && cell !== undefined && component.has(cell)
    );
  };
  if (!reachable(start))
    emit('unreachable', 'playerSpawn', start, 'spawn', true);
  // steer() kieruje gracza spoza kolumny do środka pierwszej komórki.
  // W ten sposób odczytujemy rzeczywiste węzły, bez tolerancji locate() przy ścianach.
  const outside = {
    ...start,
    x: Math.min(start.x, ...floors.map((f) => f.box.min.x)) - 2 * cellSize,
  };
  const walkBins = new Map<string, Vec3[]>();
  const gridKey = (x: number, z: number) => x + ',' + z;
  const first = origin === undefined ? undefined : nav.path(start, start)[0];
  const prefix = new Uint32Array(1);
  const nodeHeights = new Map<number, number>();
  for (let id = 0; first && id + 1 < graph.offsets.length; id++) {
    const p =
      id === origin ? first : graph.steer(outside, start, id, origin!, prefix);
    if (!component.has(id)) continue;
    nodeHeights.set(id, p.y);
    // Gracz może przejść pod kładką w obniżonej kapsule. Kamera zrzutu
    // i cel ostrzału modelują gracza stojącego.
    if (
      nearBlock(p).some((b) =>
        rayHit(
          { ...p, y: p.y + t.contact },
          { ...p, y: p.y + t.headroom },
          b.box,
        ),
      )
    )
      continue;
    const key = gridKey(
      Math.floor(p.x / t.cameraStep),
      Math.floor(p.z / t.cameraStep),
    );
    const bucket = walkBins.get(key);
    if (bucket) bucket.push(p);
    else walkBins.set(key, [p]);
  }
  const possiblePits = new Map<number, typeof edges>();
  for (const edge of edges) {
    const a = graph.locate(edge.from),
      b = graph.locate(edge.to);
    if (
      edge.depth > t.safeDrop ||
      a === undefined ||
      b === undefined ||
      !component.has(a) ||
      !component.has(b) ||
      returnable.has(b)
    )
      continue;
    const group = possiblePits.get(edge.from.y);
    if (group) group.push(edge);
    else possiblePits.set(edge.from.y, [edge]);
  }
  // Dowolna droga na wysokość brzegu lub do czynnego wyjścia wystarcza,
  // również gdy prowadzi na inny peron niż ten, z którego nastąpił zeskok.
  const exits = (map.doors ?? []).flatMap((d) => {
    const p = { ...d.position, y: d.position.y - d.size.y / 2 };
    const id = graph.locate(p);
    return d.role === 'exit' && reachable(p) && id !== undefined ? [id] : [];
  });
  const reportedBottom = new Set<number>();
  for (const [rim, group] of possiblePits) {
    const safe = flood(reverse, [
      ...exits,
      ...Array.from(nodeHeights)
        .filter(([, y]) => y >= rim - t.step)
        .map(([id]) => id),
    ]);
    for (const { floor, to } of group) {
      const bottom = graph.locate(to)!;
      if (safe.has(bottom) || reportedBottom.has(bottom)) continue;
      emit('oneWayPit', floor.path, to, '', false, 1);
      for (const id of flood(new Map(), [bottom])) reportedBottom.add(id);
    }
  }
  function* nearbyCells(p: Vec3, radius: number) {
    for (
      let x = Math.floor((p.x - radius) / t.cameraStep);
      x <= Math.floor((p.x + radius) / t.cameraStep);
      x++
    )
      for (
        let z = Math.floor((p.z - radius) / t.cameraStep);
        z <= Math.floor((p.z + radius) / t.cameraStep);
        z++
      )
        yield* walkBins.get(gridKey(x, z)) ?? [];
  }
  const inRange = (p: Vec3, radius: number) => {
    for (const n of nearbyCells(p, radius))
      if (horizontal(n, p) <= radius && Math.abs(n.y - p.y) <= radius)
        return true;
    return false;
  };
  const targets: { p: Vec3; path: string }[] = [];
  function enemyContact(p: Vec3, kind?: string) {
    if (!ground(p) || blocked(p)) return false;
    // Pula bez przypisanego typu może wystawić zwykłego strzelca.
    const profile = enemies['../data/enemies/' + (kind ?? 'gunner') + '.json'];
    const cell = graph.locate(p);
    if (!profile?.stationary && cell !== undefined && enemyReach.has(cell))
      return true;
    if (
      !profile?.muzzle ||
      !profile.projectileSpeed ||
      !profile.projectileLifetimeS
    )
      return false;
    const preferred = profile.preferredRange ?? profile.attackRange;
    const tolerance = profile.rangeTolerance ?? 0;
    const radius = profile.stationary
      ? profile.attackRange
      : Math.max(profile.attackRange, preferred + tolerance);
    const offset = profile.muzzle;
    const origin = {
      ...p,
      y: p.y + (profile.drone?.hoverHeightM ?? 0) + offset.y,
    };
    const flight = profile.projectileSpeed * profile.projectileLifetimeS;
    for (const n of nearbyCells(p, radius)) {
      const range = horizontal(p, n);
      if (
        range > radius ||
        (range > profile.attackRange && range < preferred - tolerance)
      )
        continue;
      const yaw = Math.atan2(n.x - p.x, n.z - p.z);
      const cos = Math.cos(yaw),
        sin = Math.sin(yaw);
      const muzzle = {
        x: p.x + cos * offset.x + sin * offset.z,
        y: origin.y,
        z: p.z - sin * offset.x + cos * offset.z,
      };
      const aim = { ...n, y: n.y + tuning.player.capsuleHeight / 2 };
      if (
        distance(muzzle, aim) <= flight &&
        !fixed.some(
          (w) => rayHit(origin, muzzle, w.box) || rayHit(muzzle, aim, w.box),
        )
      )
        return true;
    }
    return false;
  }
  const target = (p: Vec3, path: string, accessible?: boolean) => {
    targets.push({ p, path });
    if (!(accessible ?? reachable(p))) emit('unreachable', path, p, '', true);
  };
  for (const [i, c] of (map.checkpoints ?? []).entries())
    target(c.position, `checkpoints[${i}]`);
  for (const [i, s] of (map.stations ?? []).entries())
    if (s.position) {
      const p = s.focus?.position ?? {
        ...s.position,
        y: s.position.y ?? start.y,
      };
      const radius = tuning.hub.interactRangeM;
      let accessible = inRange(p, radius);
      if (s.focus) {
        const half = s.focus.size;
        const pad = tuning.hub.focusPaddingM;
        accessible = false;
        for (const n of nearbyCells(
          p,
          radius + pad + Math.max(half.x, half.z) / 2,
        )) {
          const eye = { ...n, y: n.y + t.eye };
          const delta = (k: keyof Vec3) =>
            Math.max(0, Math.abs(eye[k] - p[k]) - half[k] / 2 - pad);
          if (Math.hypot(delta('x'), delta('y'), delta('z')) <= radius) {
            accessible = true;
            break;
          }
        }
      }
      target(p, `stations[${i}]`, accessible);
    }
  for (const [i, s] of (map.arena?.points ?? []).entries())
    target(
      s.position,
      `arena.points[${i}]`,
      inRange(s.position, s.radiusM ?? tuning.mission.zoneRadiusM),
    );
  const ceiling = Math.max(
    start.y + t.headroom,
    ...fixed.map((b) => b.box.max.y + t.headroom),
  );
  for (const id of new Set([
    ...(map.objectiveOrder ?? []),
    ...(map.objectives ?? []).map((o) => o.id),
    ...Object.keys(map.objectivePositions ?? {}),
  ])) {
    const objective = map.objectives?.find((o) => o.id === id);
    const p = map.objectivePositions?.[id] ?? objective?.position;
    const path = 'objectivePositions.' + id;
    const radius =
      objective?.radiusM ??
      (objective?.kind === 'pickup'
        ? tuning.mission.pickupRadiusM
        : tuning.mission.zoneRadiusM);
    if (p) target(p, path, inRange(p, radius));
    if (
      !p ||
      p.y > ceiling ||
      !heightAt(p).some((y) => y <= p.y + t.contact) ||
      blocks.some((b) => contains(b.box, p, -t.plane))
    )
      emit('objectiveNoMarker', path, p ?? start, '', true);
  }
  for (const [i, s] of (map.interactions ?? []).entries())
    target(
      s.position,
      `interactions[${i}]`,
      inRange(s.position, tuning.mission.zoneRadiusM),
    );
  if (map.puzzle?.position) target(map.puzzle.position, 'puzzle.position');
  if (map.puzzle) {
    const p = map.puzzle.object.position;
    let accessible = false;
    for (const n of nearbyCells(p, grab.rangeM)) {
      const eye = { ...n, y: n.y + t.eye };
      if (
        distance(eye, p) <= grab.rangeM &&
        !blocks.some((b) => rayHit(eye, p, b.box))
      ) {
        accessible = true;
        break;
      }
    }
    target(p, 'puzzle.object.position', accessible);
  }
  const playerRoute = [
    start,
    ...targets.flatMap(({ p }) => nav.path(start, p)),
  ];
  const lights = map.lights ?? [];
  const emitters = [
    ...supports
      .filter(
        (s) =>
          ('emissive' in s.def && s.def.emissive) ||
          ('material' in s.def && s.def.material?.startsWith('neon_')),
      )
      .map((s) => s.def.position),
    ...(map.displayPanels ?? []).map((d) => d.position),
    ...(map.neonTexts ?? []).map((d) => d.position),
    ...(map.signs ?? [])
      .filter((d) => d.kind === 'neon' || d.kind === 'holo')
      .map((d) => d.position),
  ];
  const hasCoverAt = (at: Vec3) =>
    walls.some(
      (w) =>
        w.def.size.y >= t.coverHeight &&
        w.box.min.y <= at.y + t.coverHeight &&
        w.box.max.y >= at.y + t.coverHeight &&
        Math.hypot(
          Math.max(w.box.min.x - at.x, 0, at.x - w.box.max.x),
          Math.max(w.box.min.z - at.z, 0, at.z - w.box.max.z),
        ) <= t.coverRadius,
    );
  const combat = (
    p: Vec3,
    entry: Vec3,
    path: string,
    sniper: boolean,
    isSpawn: boolean,
    entryYaw?: number,
  ) => {
    const nearby = playerRoute.filter((n) => distance(n, p) <= t.coverRadius);
    const approach = nearby.length
      ? nearby
      : nav.path(entry, p).filter((n) => distance(n, p) <= t.coverRadius);
    if (!approach.length) approach.push(entry);
    const cover = approach.some(hasCoverAt);
    const illumination =
      lights.reduce((v, l) => {
        const d = distance(l.position, p);
        return d > (l.range ?? t.lightRadius)
          ? v
          : v + (l.intensity ?? 1) / (1 + d * d);
      }, 0) + emitters.reduce((v, e) => v + 1 / (1 + distance(p, e) ** 2), 0);
    if (illumination < t.illumination)
      emit('darkCombatZone', path, p, illumination.toFixed(3));
    if (!cover) emit('noCover', path, p);
    if (
      !isSpawn ||
      exceptions.inactiveSpawnPool(path, map.encounters?.length ?? 0)
    )
      return;
    const minimum = map.minSpawnDistance ?? t.minSpawn;
    if (distance(entry, p) < minimum)
      emit(
        'spawnTooClose',
        path,
        p,
        distance(entry, p).toFixed(2) + ' m',
        false,
        1 - distance(entry, p) / (2 * minimum),
      );
    const yaw =
      entryYaw ??
      (horizontal(entry, start) > t.step
        ? Math.atan2(start.x - entry.x, start.z - entry.z)
        : ((map.checkpoints?.[0]?.yawDeg ?? 0) * Math.PI) / 180);
    const forwardDistance =
      -(p.x - entry.x) * Math.sin(yaw) - (p.z - entry.z) * Math.cos(yaw);
    const cosine =
      horizontal(entry, p) > 0 ? forwardDistance / horizontal(entry, p) : 1;
    if (
      cosine >= Math.cos(t.halfFov) &&
      distance(entry, p) <= t.view &&
      sight(entry, p)
    )
      emit(
        'spawnInView',
        path,
        p,
        'kąt ' +
          Math.round(
            (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI,
          ) +
          '°, ' +
          distance(entry, p).toFixed(1) +
          ' m',
        false,
        0.8 * (1 - Math.acos(Math.min(1, cosine)) / (2 * t.halfFov)),
      );
    if (sniper && (!sight(entry, p) || !hasCoverAt(entry)))
      emit('sniperNoLine', path, p);
  };
  const spawns = (
    list: readonly Spawn[],
    entry: Vec3,
    path: string,
    yaw?: number,
    dynamic = false,
    height?: number,
  ) =>
    list.forEach((s, i) => {
      const p = { ...s, y: s.y ?? start.y },
        key = path + '[' + i + ']';
      target(p, key, enemyContact(p, s.kind));
      combat(
        { ...p, y: height ?? p.y },
        entry,
        key,
        s.kind === 'sniper',
        !dynamic,
        yaw,
      );
    });
  spawns(map.spawnPoints ?? [], start, 'spawnPoints');
  spawns(map.arena?.spawnPoints ?? [], start, 'arena.spawnPoints');
  const heist = map.arena?.heist;
  if (heist) {
    for (const k of ['playerSpawn', 'base', 'extraction'] as const)
      target(
        heist[k],
        'arena.heist.' + k,
        k === 'playerSpawn'
          ? undefined
          : inRange(
              heist[k],
              k === 'base' ? heistMode.pickupRadiusM : heistMode.extractRadiusM,
            ),
      );
    spawns(heist.spawnPoints, heist.playerSpawn, 'arena.heist.spawnPoints');
  }
  for (const [i, s] of (map.arena?.assault?.sectors ?? []).entries()) {
    const path = `arena.assault.sectors[${i}]`;
    target(s.playerSpawn, path + '.playerSpawn');
    s.stations.forEach((p, j) =>
      target(p, `${path}.stations[${j}]`, inRange(p, assault.radiusM)),
    );
    spawns(s.spawnPoints, s.playerSpawn, path + '.spawnPoints');
  }
  for (const [i, e] of (map.encounters ?? []).entries()) {
    const center = e.zone?.position ?? start;
    const approach = [start, ...nav.path(start, center)];
    const size = e.zone?.size;
    const within = (p: Vec3) =>
      size
        ? Math.abs(p.x - center.x) <= size.x / 2 &&
          Math.abs(p.z - center.z) <= size.z / 2 &&
          Math.abs(p.y - center.y) <= size.y / 2 + t.step
        : distance(p, center) <= (e.zone?.radiusM ?? t.cell);
    const idx = approach.findIndex(within);
    const entry = approach[idx] ?? start;
    const previous = approach
      .slice(0, idx)
      .reverse()
      .find((n) => horizontal(n, entry) > t.step);
    const yaw = previous
      ? Math.atan2(previous.x - entry.x, previous.z - entry.z)
      : undefined;
    const dynamic = idx < 0 || Boolean(e.liftSpawn);
    combat(center, entry, `encounters[${i}].zone`, false, false);
    spawns(
      e.spawnPoints ?? [],
      entry,
      `encounters[${i}].spawnPoints`,
      yaw,
      dynamic,
      e.spawnHeightM,
    );
    for (const [kind, list] of Object.entries(e.deployment ?? {}))
      if (Array.isArray(list))
        spawns(
          list.map((s) => ({ ...s, kind })),
          entry,
          `encounters[${i}].deployment.${kind}`,
          yaw,
          dynamic,
        );
  }
  const doors = [
    ...(map.doors ?? []).map((d, i) => ({ d, path: `doors[${i}]` })),
    ...(map.gates ?? []).flatMap((g, i) =>
      g.block.size.y >= t.headroom &&
      Math.max(g.block.size.x, g.block.size.z) >= t.passage
        ? [{ d: g.block, path: `gates[${i}].block` }]
        : [],
    ),
  ];
  for (const { d, path } of doors) {
    const axis = d.size.x < d.size.z ? 'x' : 'z',
      p = { ...d.position, y: d.position.y - d.size.y / 2 };
    for (const side of [-1, 1]) {
      const q = {
        ...p,
        [axis]: p[axis] + side * (d.size[axis] / 2 + t.passage),
      };
      if (!ground(q) || blocked(q)) emit('doorToWall', path, q);
    }
    if (d.role === 'exit') target(p, path);
  }
  const routes = new Map<string, Vec3[]>();
  const bin = (x: number, z: number) =>
    Math.floor(x / t.cameraStep) + ',' + Math.floor(z / t.cameraStep);
  const pushRoute = (p: Vec3) => {
    const key = bin(p.x, p.z);
    const points = routes.get(key);
    if (points) points.push(p);
    else routes.set(key, [p]);
  };
  pushRoute(start);
  for (const { p } of targets) {
    // Ostatni punkt path() jest surowym celem, również przy dopasowaniu do sąsiedniej komórki.
    for (const n of nav.path(start, p).slice(0, -1)) pushRoute(n);
    if (reachable(p)) pushRoute(p);
  }
  const onRoute = (p: Vec3) => {
    for (const x of [-t.routeDistance, 0, t.routeDistance])
      for (const z of [-t.routeDistance, 0, t.routeDistance])
        if (
          routes
            .get(bin(p.x + x, p.z + z))
            ?.some(
              (n) =>
                Math.abs(n.y - p.y) <= t.step &&
                horizontal(n, p) <= t.routeDistance,
            )
        )
          return true;
    return false;
  };
  const witnesses = [
    ...new Map(
      [...routes.values()]
        .flat()
        .map((n) => [bin(n.x, n.z) + ',' + Math.round(n.y), n]),
    ).values(),
  ];
  const panelBounds = (
    ['signs', 'decals', 'neonTexts', 'panels'] as const
  ).flatMap((group) =>
    (map[group] ?? []).map((s, i) => ({
      path: group + '[' + i + ']',
      box: orientedBox(
        s.position,
        { x: s.size.w, y: s.size.h, z: t.plane },
        { x: 0, y: s.yaw, z: 0 },
      ),
    })),
  );
  const geometry = [...fixed, ...physicalModels];
  const boxes = new Map(
    [...geometry, ...panelBounds].map((s) => [s.path, s.box]),
  );
  for (const [i, p] of (map.displayPanels ?? []).entries())
    if (p.size)
      boxes.set(
        'displayPanels[' + i + ']',
        orientedBox(p.position, p.size, { x: 0, y: p.yaw ?? 0, z: 0 }),
      );
  const nearGeometry = index(geometry);
  const clearEyes = new WeakMap<Vec3, boolean>();
  const nearOpaque = index(visible);
  const faceObservers = new WeakMap<Vec3, Vec3>();
  // Przejście po wszystkich komórkach XZ przecinanych przez odcinek.
  function visibleFrom(
    eye: Vec3,
    p: Vec3,
    ignore: readonly string[],
    lookup: (p: Vec3) => { path: string; box: Box }[] = nearOpaque,
    trim = t.plane,
    blockers?: Box[],
  ) {
    const length = distance(eye, p);
    if (length < trim) return true;
    const dx = p.x - eye.x,
      dz = p.z - eye.z;
    const end = {
      x: p.x - (dx * trim) / length,
      y: p.y - ((p.y - eye.y) * trim) / length,
      z: p.z - (dz * trim) / length,
    };
    // Sąsiednie węzły często zasłania ta sama ściana. Każdy promień testujemy ponownie.
    if (blockers?.some((box) => rayHit(eye, end, box))) return false;
    let x = Math.floor(eye.x / t.cameraStep),
      z = Math.floor(eye.z / t.cameraStep);
    const endX = Math.floor(end.x / t.cameraStep),
      endZ = Math.floor(end.z / t.cameraStep);
    const checked = new Set<{ box: Box }>();
    while (true) {
      for (const s of lookup({
        x: (x + 0.5) * t.cameraStep,
        y: 0,
        z: (z + 0.5) * t.cameraStep,
      })) {
        if (checked.has(s) || ignore.includes(s.path)) continue;
        checked.add(s);
        if (rayHit(eye, end, s.box)) {
          if (blockers) {
            blockers.unshift(s.box);
            if (blockers.length > 8) blockers.pop();
          }
          return false;
        }
      }
      if (x === endX && z === endZ) return true;
      const tx =
        x === endX
          ? Infinity
          : ((x + (dx > 0 ? 1 : 0)) * t.cameraStep - eye.x) / dx;
      const tz =
        z === endZ
          ? Infinity
          : ((z + (dz > 0 ? 1 : 0)) * t.cameraStep - eye.z) / dz;
      if (tx <= tz) x += Math.sign(dx);
      if (tz <= tx) z += Math.sign(dz);
    }
  }
  const observer = (p: Vec3, path: string, normal?: Vec3, other = '') => {
    const cached = faceObservers.get(p);
    if (cached && !normal) return cached;
    const nearby = witnesses
      .filter((n) => distance(n, p) <= t.view + t.eye)
      .sort((a, b) => distance(a, p) - distance(b, p));
    for (const n of nearby) {
      const eye = { ...n, y: n.y + t.eye };
      if (
        distance(eye, p) > t.view ||
        (normal && dot(sub(eye, p), normal) <= 0)
      )
        continue;
      if (visibleFrom(eye, p, [path, other])) {
        if (normal) faceObservers.set(p, n);
        return n;
      }
    }
  };
  for (const { floor, from, to, depth } of edges) {
    if (
      depth < t.drop ||
      floor.def.edge === exceptions.openEdge ||
      map.killPlane !== undefined ||
      !onRoute(from) ||
      !reachable(from)
    )
      continue;
    const lip = middle(from, to),
      axis = to.x !== from.x ? 'x' : 'z';
    lip[axis] += Math.sign(to[axis] - from[axis]) * t.plane;
    if (heightAt(lip).some((y) => y <= from.y + t.step && from.y - y < t.drop))
      continue;
    if (
      physicalModels.some(
        (m) =>
          exceptions.railing.test(m.def.model) &&
          contains(m.box, { ...lip, y: from.y + t.coverHeight / 2 }, t.contact),
      )
    )
      continue;
    if (
      map.elevators?.some(
        (e) =>
          e.open &&
          Math.abs(from.x - e.x) <= e.width / 2 + t.cell &&
          Math.abs(from.z - e.z) <= e.depth / 2 + t.cell &&
          e.stops.some((s) => Math.abs(s.y - from.y) <= t.step),
      )
    )
      continue;
    emit(
      'fallOff',
      floor.path,
      from,
      Number.isFinite(depth) ? depth.toFixed(2) + ' m' : 'brak dolnego podestu',
      false,
      Number.isFinite(depth) ? Math.min(1, depth / (2 * t.drop)) : 0.7,
    );
  }
  const panels = exceptions.overlayGroups
    .filter((g) => g !== 'decals')
    .flatMap((g) => [...(map[g] ?? [])])
    .flatMap((d) => {
      if (!d.size) return [];
      const size =
        'w' in d.size ? { x: d.size.w, y: d.size.h, z: t.plane } : d.size;
      return [orientedBox(d.position, size, { x: 0, y: d.yaw ?? 0, z: 0 })];
    });
  const fixtureBoxes = [...panels, ...supports.map((s) => s.box)];
  for (const [i, l] of lights.entries()) {
    if (l.model) continue;
    let gap = Infinity;
    for (const b of fixtureBoxes) {
      gap = Math.min(
        gap,
        contains(b, l.position, 0) ? 0 : surfaceDistance(b, l.position),
      );
      if (gap <= t.fixture) break;
    }
    if (gap > t.fixture)
      emit(
        'lampWithoutFixture',
        `lights[${i}]`,
        l.position,
        gap.toFixed(2) + ' m',
        false,
        geometricConfidence(gap, t.fixture),
      );
  }
  if (lights.length > t.mapLights)
    emit('lightBudget', 'lights', start, String(lights.length));
  for (const p of [
    start,
    ...targets.map((t) => t.p),
    ...playerRoute,
    ...lights.map((l) => l.position),
  ]) {
    const count = lights.filter(
      (l) => distance(l.position, p) <= t.lightRadius,
    ).length;
    if (count > t.lights) {
      emit('lightBudget', 'lights.local', p, String(count));
      break;
    }
  }
  for (const [i, d] of (map.decals ?? []).entries())
    if (
      !supports.some(
        (s) =>
          contains(s.box, d.position, t.decal) &&
          (surfaceDistance(s.box, d.position) <= t.decal ||
            exceptions.signMounts.test(
              ('def' in s && (s.def as { model?: string }).model) || '',
            )),
      )
    )
      emit('decalFloating', `decals[${i}]`, d.position);
  for (const group of ['panels', 'signs', 'neonTexts'] as const)
    for (const [i, s] of (map[group] ?? []).entries()) {
      if (
        !s.text?.trim() &&
        !(
          group === 'signs' &&
          s.texture &&
          exceptions.textTexture.test(s.texture)
        )
      )
        continue;
      const p = s.position,
        b = {
          x: p.x + t.signClearance * Math.sin(s.yaw),
          y: p.y,
          z: p.z + t.signClearance * Math.cos(s.yaw),
        };
      const front = {
        ...p,
        x: p.x + t.plane * Math.sin(s.yaw),
        z: p.z + t.plane * Math.cos(s.yaw),
      };
      const hit = visible.reduce(
        (closest, w) =>
          floorSet.has(w)
            ? closest
            : Math.min(closest, rayEntry(front, b, w.box)),
        Infinity,
      );
      if (hit < 1)
        emit(
          'signFacingWall',
          `${group}[${i}]`,
          p,
          (t.plane + hit * (t.signClearance - t.plane)).toFixed(2) + ' m',
          false,
          1 - hit / 2,
        );
    }
  const masonry = walls.filter(
    (w) => !modeled.has(w.path) && w.def.visible !== false,
  );
  for (const model of blockModels) {
    if (
      !supports.some(
        (s) => s.path !== model.path && intersects(model.box, s.box, t.contact),
      )
    )
      emit('modelFloating', model.path, model.box.center);
    if (
      !intersects(model.box, model.collider, 0) &&
      model.box.max.y - model.box.min.y > t.largeHeight &&
      Math.min(model.box.half[0]!, model.box.half[2]!) * 2 > t.largeBase
    )
      emit(
        'noCollisionLargeProp',
        model.path,
        model.box.center,
        'model poza własnym koliderem',
        true,
      );
  }
  // Próbkuj objętość w lokalnych osiach modelu, także po obrocie.
  function fraction(a: Box, b: Box) {
    if (!intersects(a, b, -t.penetration)) return 0;
    let inside = 0;
    for (const x of [-2 / 3, 0, 2 / 3])
      for (const y of [-2 / 3, 0, 2 / 3])
        for (const z of [-2 / 3, 0, 2 / 3]) {
          const p = { ...a.center };
          for (const [i, k] of [x, y, z].entries()) {
            const n = a.axes[i]!,
              h = a.half[i]! * k;
            p.x += n.x * h;
            p.y += n.y * h;
            p.z += n.z * h;
          }
          if (contains(b, p, 0)) inside++;
        }
    return inside / 27;
  }
  function intersectionFraction(a: Box, b: Box) {
    const volume = (s: Box) => s.half.reduce((v, h) => v * h, 1);
    return volume(a) < volume(b) ? fraction(a, b) : fraction(b, a);
  }
  const modelFloors = physicalModels.filter((m) =>
    exceptions.deck.test(m.def.model),
  );
  for (const [i, a] of physicalModels.entries()) {
    if (
      a.mounted ||
      exceptions.embedded.test(a.def.model) ||
      exceptions.hollow.test(a.def.model) ||
      exceptions.suspended.test(a.def.model)
    )
      continue;
    for (const f of [...floors, ...modelFloors]) {
      if (exceptions.deck.test(a.def.model)) continue;
      if (f.path === a.path) continue;
      const y = surfaceY(f.box, a.box.center, 0);
      if (
        y !== undefined &&
        a.box.min.y < y - t.contact &&
        a.box.max.y > y &&
        a.def.position.y < y &&
        y - a.box.min.y < a.box.half[1]! * 2 - t.contact
      )
        emit(
          'modelSunk',
          a.path,
          a.def.position,
          f.path,
          false,
          geometricConfidence(y - a.box.min.y, t.contact),
        );
    }
    for (const w of masonry) {
      const ratio = fraction(a.box, w.box);
      if (ratio >= t.modelFraction)
        emit(
          'modelInWall',
          a.path,
          a.def.position,
          w.path + ' · ' + Math.round(100 * ratio) + '%',
          false,
          ratio,
        );
    }
    for (const b of physicalModels.slice(0, i)) {
      if (
        b.mounted ||
        exceptions.hollow.test(b.def.model) ||
        exceptions.embedded.test(b.def.model) ||
        exceptions.suspended.test(b.def.model) ||
        (exceptions.vegetation.test(a.def.model) &&
          exceptions.vegetation.test(b.def.model)) ||
        t.allowedPairs.some(
          ([x, y]) =>
            (a.def.model.includes(x!) && b.def.model.includes(y!)) ||
            (a.def.model.includes(y!) && b.def.model.includes(x!)),
        )
      )
        continue;
      const ratio = intersectionFraction(a.box, b.box);
      if (ratio >= t.modelFraction)
        emit(
          'modelInModel',
          a.path,
          a.def.position,
          b.path,
          false,
          geometricConfidence(ratio, t.modelFraction),
        );
    }
  }
  for (const w of walls) {
    const p = { ...w.box.center, y: w.box.min.y };
    if (
      w.def.visible === false &&
      !w.def.reason?.trim() &&
      ground(p) &&
      !supports.some((s) => intersects(w.box, s.box, -t.decal))
    )
      emit('collisionWithoutMesh', w.path, p);
    const probes = [p];
    // Środek długiej belki może wypaść poza trasą lub między dwiema płytami.
    for (
      let x = Math.floor(w.box.min.x / t.cameraStep);
      x <= Math.floor(w.box.max.x / t.cameraStep);
      x++
    )
      for (
        let z = Math.floor(w.box.min.z / t.cameraStep);
        z <= Math.floor(w.box.max.z / t.cameraStep);
        z++
      ) {
        const point = routes
          .get(x + ',' + z)
          ?.find(
            (n) =>
              surfaceY(w.box, n, 0) !== undefined &&
              n.y + t.headroom > w.box.min.y &&
              n.y + t.step < w.box.max.y,
          );
        if (point) probes.push(point);
      }
    for (const probe of probes) {
      const top = surfaceY(w.box, probe, 0);
      if (top === undefined) continue;
      const bottom = top - w.def.size.y / w.box.axes[1]!.y;
      const y = heightAt(probe).find(
        (y) =>
          bottom - y > t.step &&
          bottom - y < t.headroom &&
          onRoute({ ...probe, y }) &&
          (horizontal(probe, start) < t.passage / 2 ||
            [...(routes.get(bin(probe.x, probe.z)) ?? [])].some(
              (n) =>
                Math.abs(n.y - y) <= t.step &&
                surfaceY(w.box, n, 0) !== undefined,
            )),
      );
      if (y !== undefined) {
        emit(
          'lowHeadroom',
          w.path,
          { ...probe, y },
          (bottom - y).toFixed(2) + ' m',
          false,
          1 - (bottom - y) / (2 * t.headroom),
        );
        break;
      }
    }
  }
  const obstacles = [...walls, ...props];
  for (const [i, a] of obstacles.entries())
    for (let j = 0; j < i; j++) {
      const b = obstacles[j]!;
      if (a.box.min.y >= b.box.max.y || b.box.min.y >= a.box.max.y) continue;
      for (const axis of ['x', 'z'] as const) {
        const side = axis === 'x' ? 'z' : 'x';
        const span =
          Math.min(a.box.max[side], b.box.max[side]) -
          Math.max(a.box.min[side], b.box.min[side]);
        const gap =
          Math.max(a.box.min[axis], b.box.min[axis]) -
          Math.min(a.box.max[axis], b.box.max[axis]);
        if (span < t.passage || gap <= 0 || gap >= t.passage) continue;
        const p = middle(a.box.center, b.box.center);
        p[axis] =
          (Math.max(a.box.min[axis], b.box.min[axis]) +
            Math.min(a.box.max[axis], b.box.max[axis])) /
          2;
        p[side] = Math.max(a.box.min[side], b.box.min[side]) + span / 2;
        p.y = Math.max(a.box.min.y, b.box.min.y);
        if (!ground(p) || !onRoute(p)) continue;
        const gapConfidence = 1 - gap / (2 * t.passage);
        emit(
          'narrowPassage',
          a.path,
          p,
          b.path + ' · ' + gap.toFixed(2) + ' m',
          false,
          gapConfidence,
        );
        if (!('size' in a.def) || modeled.has(a.path))
          emit('blockingTheRoute', a.path, p, b.path, false, gapConfidence);
        else if (modeled.has(b.path))
          emit('blockingTheRoute', b.path, p, a.path, false, gapConfidence);
      }
    }
  const faces = visible
    .filter((b) => !modeled.has(b.path) && !exceptions.decalLayer(b.def))
    .map((b) => ({
      path: b.path,
      material: b.def.material ?? b.def.model ?? 'world',
      box: b.box,
    }));
  for (const [i, a] of faces.entries())
    for (let j = 0; j < i; j++) {
      const b = faces[j]!;
      if (a.material === b.material || !intersects(a.box, b.box, t.plane))
        continue;
      const delta = sub(a.box.center, b.box.center);
      for (const [k, n] of a.box.axes.entries())
        for (const [l, m] of b.box.axes.entries()) {
          if (Math.abs(dot(n, m)) < 1 - 1e-6) continue;
          const offset = dot(delta, n);
          if (
            Math.min(
              ...[-1, 1].map((s) =>
                Math.abs(offset + s * (a.box.half[k]! - b.box.half[l]!)),
              ),
            ) > t.plane
          )
            continue;
          const interiors = [a.box, b.box].every((box, index) =>
            box.axes.every((axis, idx) => {
              if (idx === (index === 0 ? k : l)) return true;
              const other = index === 0 ? b.box : a.box,
                extent = other.axes.reduce(
                  (sum, v, h) => sum + Math.abs(dot(axis, v)) * other.half[h]!,
                  0,
                );
              return (
                Math.abs(dot(axis, delta)) < extent + box.half[idx]! - t.decal
              );
            }),
          );
          if (!interiors) continue;
          for (const side of [-1, 1]) {
            const separation = Math.abs(
              offset + side * (a.box.half[k]! - b.box.half[l]!),
            );
            if (separation > t.plane) continue;
            const normal = { x: n.x * side, y: n.y * side, z: n.z * side };
            const p = middle(
              {
                x: Math.max(a.box.min.x, b.box.min.x),
                y: Math.max(a.box.min.y, b.box.min.y),
                z: Math.max(a.box.min.z, b.box.min.z),
              },
              {
                x: Math.min(a.box.max.x, b.box.max.x),
                y: Math.min(a.box.max.y, b.box.max.y),
                z: Math.min(a.box.max.z, b.box.max.z),
              },
            );
            const shift = a.box.half[k]! - dot(sub(p, a.box.center), normal);
            p.x += normal.x * shift;
            p.y += normal.y * shift;
            p.z += normal.z * shift;
            if (
              contains(a.box, p, t.plane) &&
              contains(b.box, p, t.plane) &&
              observer(p, a.path, normal, b.path)
            )
              emit(
                'zFighting',
                a.path,
                p,
                b.path,
                false,
                0.8 * (1 - separation / (2 * t.plane)),
              );
          }
        }
    }
  for (const f of floors) {
    const ramp = Boolean(f.def.rotation?.x || f.def.rotation?.z);
    for (const axis of ['x', 'z'] as const)
      for (const side of [-1, 1]) {
        const p = {
          ...f.box.center,
          [axis]: side < 0 ? f.box.min[axis] : f.box.max[axis],
        };
        p[axis] -= side * t.contact;
        p.y = surfaceY(f.box, p, t.contact) ?? f.box.max.y;
        const q = { ...p, [axis]: p[axis] + side * (t.contact + t.cell) };

        if (
          ramp &&
          (axis === 'x' ? f.def.rotation?.z : f.def.rotation?.x) &&
          (!ground(q) || blocked(q))
        )
          emit('stairsNoLanding', f.path, p);
        if (
          ramp &&
          !f.def.underpass &&
          heightAt(p).some(
            (y) => p.y - y > t.headroom && reachable({ ...p, y }),
          )
        )
          emit('stairsUnderpass', f.path, p);
      }
  }
  const objects = renderObjects(map, costs);
  if (
    objects.reduce((n, o) => n + o.draws, 0) * t.drawCalibration +
      t.drawOverhead <=
      t.draws &&
    objects.reduce((n, o) => n + o.triangles, 0) <= t.frameTriangles
  )
    return { observer, frame };
  const cameras = new Set<string>();
  for (const f of floors)
    for (
      let x = Math.ceil(f.box.min.x / t.cameraStep) * t.cameraStep;
      x <= f.box.max.x;
      x += t.cameraStep
    )
      for (
        let z = Math.ceil(f.box.min.z / t.cameraStep) * t.cameraStep;
        z <= f.box.max.z;
        z += t.cameraStep
      ) {
        const p = { x, y: 0, z };
        const y = surfaceY(f.box, p, 0);
        if (y === undefined) continue;
        p.y = y;
        const key = x + ',' + y + ',' + z;
        if (cameras.has(key) || !onRoute(p) || !reachable(p)) continue;
        cameras.add(key);
        for (let d = 0; d < t.directions; d++) {
          const frame = cameraFrame(
            objects,
            p,
            (180 + (d * 360) / t.directions) % 360,
          );
          const draws = Math.ceil(
              frame.draws * t.drawCalibration + t.drawOverhead,
            ),
            triangles = frame.triangles;
          if (draws > t.draws)
            emit(
              'drawBudget',
              f.path,
              p,
              draws + ' · yaw ' + ((180 + (d * 360) / t.directions) % 360),
              false,
              1 - t.draws / (2 * draws),
            );
          if (triangles > t.frameTriangles)
            emit(
              'triangleBudget',
              f.path,
              p,
              triangles + ' · yaw ' + ((180 + (d * 360) / t.directions) % 360),
            );
        }
      }
  function* allWalkCells() {
    for (const cells of walkBins.values()) yield* cells;
  }
  function frame(f: AuditFinding) {
    if (
      f.rule === 'objectiveNoMarker' &&
      !map.objectivePositions?.[f.path.slice('objectivePositions.'.length)] &&
      !map.objectives?.some(
        (o) => 'objectivePositions.' + o.id === f.path && o.position,
      )
    )
      return;
    const path = f.path.replace(
      /\.(?:color|emissive|tint|model|material)$/,
      '',
    );
    const local = [
      'fallOff',
      'oneWayPit',
      'zFighting',
      'triangleBudget',
      'drawBudget',
      'stairsNoLanding',
      'lowHeadroom',
      'narrowPassage',
    ].includes(f.rule);
    const endOfModel =
      (f.rule === 'floatingObject' || f.rule === 'modelFloating') &&
      cables.has(path);
    const box = local || endOfModel ? undefined : boxes.get(path);
    const center = box?.center ?? f.position;
    // Każdy odcinek kończący się wewnątrz obcej bryły musi przeciąć jej obwiednię.
    if (
      nearGeometry(center).some(
        (s) =>
          (!(box || endOfModel) || s.path !== path) &&
          contains(s.box, center, -1e-6),
      )
    )
      return;
    const sphereDistance =
      (box ? Math.hypot(...box.half) : 0) / Math.sin(t.cameraHalfFov);
    // Osiem narożników OBB w układzie kamery, proporcje mapInspector 1280 × 720.
    const corners: Vec3[] = [];
    if (box)
      for (const x of [-1, 1])
        for (const y of [-1, 1])
          for (const z of [-1, 1]) {
            const corner = { x: 0, y: 0, z: 0 };
            for (const [i, sign] of [x, y, z].entries())
              for (const k of ['x', 'y', 'z'] as const)
                corner[k] += sign * box.half[i]! * box.axes[i]![k];
            corners.push(corner);
          }
    const blockers: Box[] = [];
    const select = (cells: Iterable<Vec3>, near: number, far: number) => {
      const candidates = [];
      for (const floor of cells) {
        if (
          (mapId === 'hideout' || mapId === 'arena') &&
          Math.abs(floor.y - start.y) > t.plane
        )
          continue;
        const eye = { ...floor, y: floor.y + t.eye };
        const d = distance(eye, center);
        if (
          d < near ||
          d > far ||
          Math.abs(center.y - eye.y) >=
            d * Math.sin((tuning.player.maxPitchDeg * Math.PI) / 180)
        )
          continue;
        candidates.push({
          floor,
          eye,
          d,
          priority: Math.abs(
            d - Math.max((t.cameraNear + t.cameraFar) / 2, near),
          ),
        });
      }
      candidates.sort((a, b) => a.priority - b.priority);
      for (const { floor, eye, d } of candidates) {
        if (d < sphereDistance) {
          const forward = normalize(sub(center, eye));
          const right = normalize({ x: -forward.z, y: 0, z: forward.x });
          const up = {
            x: -forward.y * right.z,
            y: forward.x * right.z - forward.z * right.x,
            z: forward.y * right.x,
          };
          if (
            corners.some((c) => {
              const h = (d + dot(c, forward)) * Math.tan(t.cameraHalfFov);
              return (
                h <= 0 ||
                Math.abs(dot(c, up)) >= h ||
                Math.abs(dot(c, right)) >= (h * 16) / 9
              );
            })
          )
            continue;
        }
        let clear = clearEyes.get(floor);
        if (clear === undefined) {
          clear = !nearGeometry(eye).some((s) => contains(s.box, eye, t.plane));
          clearEyes.set(floor, clear);
        }
        if (!clear) continue;
        if (
          visibleFrom(
            eye,
            center,
            box || endOfModel ? [path] : [],
            nearGeometry,
            1e-6,
            blockers,
          )
        )
          return { floor, center };
      }
    };
    const close = select(
      nearbyCells(center, t.cameraFar),
      t.cameraNear,
      t.cameraFar,
    );
    if (close || sphereDistance <= t.cameraFar) return close;
    const limit = sphereDistance + t.cameraFar;
    return (
      select(nearbyCells(center, limit), t.cameraFar, limit) ??
      select(allWalkCells(), limit, Infinity)
    );
  }
  return { observer, frame };
}
