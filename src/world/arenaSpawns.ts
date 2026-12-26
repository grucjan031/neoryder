import type { Vec3 } from '../core/math';
import { distance as distance3D } from '../core/math';
import type { ArenaNavigation } from './arenaNavigation';
import type { Rng } from '../core/rng';
import type { RoomDefinition } from './roomSchema';

type GroundPoint = Pick<Vec3, 'x' | 'z'>;
const distance = (a: GroundPoint, b: GroundPoint) =>
  Math.hypot(a.x - b.x, a.z - b.z);

export function pickWaveSpawnByDistance<T extends GroundPoint>(
  points: readonly T[],
  player: GroundPoint,
  minM: number,
  rng: Rng,
): T | null {
  if (!points.length) return null;
  const far = points.filter((point) => distance(point, player) >= minM);
  return rng.pick(far.length ? far : points);
}

export function arenaSpawnPoints(room: RoomDefinition): Vec3[] {
  const arenaPoints = room.arena?.spawnPoints;
  const spawns: readonly { x: number; y?: number | undefined; z: number }[] =
    arenaPoints ?? room.spawnPoints;
  // Punkty areny wymagają spawnRing do użycia y; zwykłe punkty pokoju zawsze honorują y.
  const useY = arenaPoints ? room.arena?.spawnRing !== undefined : true;
  return spawns.map(({ x, y, z }) => ({
    x,
    y: (useY ? y : undefined) ?? room.playerSpawn.y,
    z,
  }));
}

export function spawnOcclusion(
  origin: Vec3,
  targetHeightM: number,
  cast: (origin: Vec3, direction: Vec3, length: number) => number | null,
): (spawn: Vec3) => boolean {
  return (spawn) => {
    const x = spawn.x - origin.x;
    const y = spawn.y + targetHeightM - origin.y;
    const z = spawn.z - origin.z;
    const length = Math.hypot(x, y, z);
    return (
      length > 0 &&
      cast(origin, { x: x / length, y: y / length, z: z / length }, length) !==
        null
    );
  };
}

export interface SpawnView {
  origin: Vec3;
  dir: Vec3;
  yaw: number;
  pitch: number;
  fovDeg: number;
  aspect: number;
}

/** Test punktu: true, gdy stojący tam wróg jest poza kadrem albo zasłonięty ścianą. */
export function outOfView(
  { origin, dir, yaw, pitch, fovDeg, aspect }: SpawnView,
  sightHeightM: number,
  cast: (origin: Vec3, direction: Vec3, length: number) => number | null,
): (spawn: Vec3) => boolean {
  const vertical = Math.tan((fovDeg * Math.PI) / 360);
  const horizontal = vertical * aspect;
  const occluded = spawnOcclusion(origin, sightHeightM, cast);
  const sinYaw = Math.sin(yaw),
    cosYaw = Math.cos(yaw);
  return (p) => {
    const dx = p.x - origin.x,
      dy = p.y + sightHeightM - origin.y,
      dz = p.z - origin.z;
    const depth = dx * dir.x + dy * dir.y + dz * dir.z;
    const right = dx * cosYaw - dz * sinYaw;
    const up =
      dy * Math.cos(pitch) + (dx * sinYaw + dz * cosYaw) * Math.sin(pitch);
    return (
      depth <= 0 ||
      Math.abs(right) > depth * horizontal ||
      Math.abs(up) > depth * vertical ||
      occluded(p)
    );
  };
}

/**
 * Wybór bez nawigacji: niewidoczny punkt dalej niż `minM`; gdy gracz widzi wszystkie — dalsza
 * połowa punktów, żeby wróg pojawił się w głębi, a nie przed nosem.
 */
export function pickHiddenSpawn(
  points: readonly Vec3[],
  player: Vec3,
  minM: number,
  hidden: (point: Vec3) => boolean,
  rng: Rng,
): Vec3 | null {
  if (!points.length) return null;
  const far = points.filter((point) => distance(point, player) >= minM);
  const pool = far.length ? far : points;
  const unseen = pool.filter(hidden);
  if (unseen.length) return { ...rng.pick(unseen) };
  const deep = [...pool].sort(
    (a, b) => distance(b, player) - distance(a, player),
  );
  return { ...rng.pick(deep.slice(0, Math.ceil(deep.length / 2))) };
}

/**
 * Stanowisko wroga o stałym rozstawieniu: pierwsze wolne od `index`, którego gracz nie widzi, a gdy widzi
 * wszystkie wolne, zwykła kolejność. `taken` pamięta zajęte i zeruje się po obsadzeniu kompletu.
 */
export function pickPost<T extends Vec3>(
  posts: readonly T[],
  index: number,
  taken: Set<T>,
  hidden: (point: Vec3) => boolean,
): T {
  if (taken.size >= posts.length) taken.clear();
  const order = posts.map((_, i) => posts[(index + i) % posts.length]!);
  const free = order.filter((post) => !taken.has(post));
  const post = free.find(hidden) ?? free[0]!;
  taken.add(post);
  return post;
}

export function selectArenaSpawn(
  ring: { minM: number; maxM: number },
  safe: readonly Vec3[],
  player: Vec3,
  targets: readonly Vec3[],
  rng: Rng,
  occluded?: (spawn: Vec3) => boolean,
): Vec3 | null {
  const allowed = safe.filter((spawn) => distance(spawn, player) >= ring.minM);
  if (!allowed.length) return null;
  const inside = allowed.filter(
    (spawn) => distance(spawn, player) <= ring.maxM,
  );
  const hidden = occluded ? inside.filter(occluded) : [];
  const candidates = hidden.length ? hidden : inside.length ? inside : allowed;
  const score = (spawn: Vec3) =>
    inside.length && targets.length
      ? Math.min(...targets.map((target) => distance(spawn, target)))
      : distance(spawn, player);
  const best = Math.min(...candidates.map(score));
  return { ...rng.pick(candidates.filter((spawn) => score(spawn) === best)) };
}

export function selectWaveSpawn(
  points: readonly Vec3[],
  playerFeet: Vec3,
  minM: number,
  maxM: number,
  navigation: Pick<ArenaNavigation, 'path'>,
  hidden: (point: Vec3) => boolean,
  rng: Rng,
): Vec3 | null {
  type Candidate = { point: Vec3; length: number };
  const hiddenInRange: Candidate[] = [];
  const hiddenBeyondRange: Candidate[] = [];
  const visible: Candidate[] = [];
  for (const point of points) {
    const path = navigation.path(point, playerFeet);
    if (!path.length) continue;
    let length = 0;
    let previous = point;
    for (const step of path) {
      length += distance3D(previous, step);
      previous = step;
    }
    if (length < minM) continue;
    const candidate = { point, length };
    if (!hidden(point)) visible.push(candidate);
    else if (length <= maxM) hiddenInRange.push(candidate);
    else hiddenBeyondRange.push(candidate);
  }
  const eligible = [hiddenInRange, hiddenBeyondRange, visible].find(
    (group) => group.length > 0,
  );
  if (!eligible) return pickHiddenSpawn(points, playerFeet, minM, hidden, rng);
  // Krótsza z dwóch losowych tras preferuje bliskie pomieszczenia, zachowując różnorodność spawnu.
  const first = rng.pick(eligible);
  const second = rng.pick(eligible);
  // Widoczny punkt lepiej wziąć dalszy: wróg wchodzi z głębi, nie przed nosem gracza.
  const nearer = first.length <= second.length;
  return { ...(nearer === (eligible !== visible) ? first : second).point };
}
