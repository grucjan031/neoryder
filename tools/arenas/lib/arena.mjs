import { DOOR_LOOKS } from './doorLooks.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const vec = (x, y = 0, z = 0) => ({ x, y, z });

/** Identyfikatory punktów zgodne z `pointIdSchema` (silnik dużych map). */
export const POINT_IDS = ['A', 'B', 'C', 'D', 'E'];

export function createRng(seed) {
  let state = 2166136261;
  for (const character of String(seed)) {
    state = Math.imul(state ^ character.charCodeAt(0), 16777619) >>> 0;
  }
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function canonical(value) {
  if (typeof value === 'number' && !Number.isFinite(value))
    throw new Error('JSON areny zawiera liczbę nieskończoną lub NaN.');
  if (Object.is(value, -0)) return 0;
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .filter((key) => value[key] !== undefined)
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
}

export const stableJson = (value) =>
  JSON.stringify(canonical(value), null, 2) + '\n';

export function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, stableJson(value), 'utf8');
}

export function assertRect(rect) {
  if (
    !['minX', 'maxX', 'minZ', 'maxZ'].every((key) =>
      Number.isFinite(rect[key]),
    ) ||
    rect.maxX <= rect.minX ||
    rect.maxZ <= rect.minZ
  )
    throw new Error('Prostokąt wymaga skończonych minX < maxX i minZ < maxZ.');
  return rect;
}

export function createArena({
  id,
  name,
  theme = 'neonStreet',
  weather = 'rain',
  seed = id,
  bounds,
  exclusive = true,
}) {
  assertRect(bounds);
  const playerSpawn = vec(bounds.minX + 4, 0, bounds.minZ + 4);
  const room = {
    id,
    name,
    type: 'combat',
    theme,
    weather,
    playerSpawn,
    blocks: [],
    decor: [],
    lights: [],
    spawnPoints: [],
    doors: [
      {
        id: 'entry',
        role: 'entry',
        position: { ...playerSpawn },
        size: vec(3, 3, 1),
      },
      {
        id: 'exit',
        role: 'exit',
        position: vec(bounds.maxX - 4, 0, bounds.maxZ - 4),
        size: vec(3, 3, 1),
      },
    ],
    arena: {
      ...(exclusive ? { exclusive: true } : {}),
      points: [],
      batchCellM: 20,
      navigationCellM: 1,
      navigationMaxRiseM: 0.35,
      navigationHeadroomM: 2,
      navigationClearanceM: 0.8,
    },
  };
  const metadata = {
    seed,
    bounds: structuredClone(bounds),
    zones: [],
    warnings: [],
  };
  const ignores = [];
  const builder = {
    rng: createRng(seed),
    metadata,
    block(box) {
      if (
        !['x', 'y', 'z'].every(
          (key) => Number.isFinite(box.size[key]) && box.size[key] > 0,
        )
      )
        throw new Error('Blok wymaga dodatnich wymiarów.');
      const copy = structuredClone(box);
      room.blocks.push(copy);
      return copy;
    },
    decor(model, position, rotationY = 0, opts = {}) {
      const item = {
        model,
        position: { ...position },
        yaw: rotationY,
        ...opts,
      };
      room.decor.push(structuredClone(item));
      return item;
    },
    light(position, color = '#fff1d6', intensity = 30, range = 15, opts = {}) {
      const item = {
        position: { ...position },
        color,
        intensity,
        range,
        ...opts,
      };
      room.lights.push(structuredClone(item));
      return item;
    },
    spawn(position) {
      if (position.y !== undefined && position.y !== room.playerSpawn.y)
        throw new Error(
          'roomSchema zapisuje spawny w XZ; nie obsługuje osobnej wysokości. Spawn z wysokością: arenaSpawn().',
        );
      room.spawnPoints.push({ x: position.x, z: position.z });
      return builder;
    },
    /** Spawn pokoju na kondygnacji: zapisuje `y` (roomSpawnPointSchema), pomija je dla podłogi startu. */
    floorSpawn(position) {
      const y = position.y ?? room.playerSpawn.y;
      if (![position.x, y, position.z].every(Number.isFinite))
        throw new Error('Spawn kondygnacji wymaga skończonych x, y, z.');
      room.spawnPoints.push(
        y === room.playerSpawn.y
          ? { x: position.x, z: position.z }
          : { x: position.x, y, z: position.z },
      );
      return builder;
    },
    arenaSpawn(position) {
      const y = position.y ?? room.playerSpawn.y;
      if (![position.x, y, position.z].every(Number.isFinite))
        throw new Error('Spawn areny wymaga skończonych x, y, z.');
      // Osobna pula trybu (arena.spawnPoints) może mieć wysokość; spawnRing jej wymaga.
      room.arena.spawnPoints = [
        ...(room.arena.spawnPoints ?? []),
        { x: position.x, y, z: position.z },
      ];
      return builder;
    },
    point(pointId, position, radiusM = 4) {
      if (!POINT_IDS.includes(pointId))
        throw new Error(
          `roomSchema obsługuje punkty ${POINT_IDS.join('/')}; nieznany punkt ${pointId}.`,
        );
      if (room.arena.points.some((point) => point.id === pointId))
        throw new Error(`Powtórzony punkt ${pointId}.`);
      room.arena.points.push({
        id: pointId,
        position: { ...position },
        radiusM,
      });
      return builder;
    },
    zone(zoneName, rect, kind) {
      assertRect(rect);
      if (!['open', 'dense', 'interior', 'high', 'low'].includes(kind))
        throw new Error(`Nieznany rodzaj strefy: ${kind}.`);
      metadata.zones.push({ name: zoneName, rect: { ...rect }, kind });
      return builder;
    },
    arenaMeta(fields) {
      Object.assign(room.arena, structuredClone(fields));
      return builder;
    },
    roomMeta(fields) {
      if (['id', 'blocks', 'arena', 'spawnPoints'].some((key) => key in fields))
        throw new Error(
          'Użyj metod budowniczego do id, blocks, arena i spawnPoints.',
        );
      Object.assign(room, structuredClone(fields));
      return builder;
    },
    warn(code, message) {
      metadata.warnings.push({ code, message });
    },
    /** Poprawki po budowie (np. przebicie drzwi): `fn(blocks, decor)` zwraca { blocks, decor }. */
    mapGeometry(fn) {
      const out = fn(structuredClone(room.blocks), structuredClone(room.decor));
      room.blocks = out.blocks;
      room.decor = out.decor;
      return builder;
    },
    /** Poprawki po budowie (np. oprawy pod gołymi światłami): `fn(lights)` zwraca nową listę. */
    mapLights(fn) {
      room.lights = fn(structuredClone(room.lights));
      return builder;
    },
    /**
     * Świadomy wyjątek QA/audytu (`auditIgnore`) dla modelu w (x, z). Ścieżkę
     * `decor[i]`/`blocks[i]` wyznacza `toRoom`, więc przetrwa przesunięcia indeksów.
     */
    qaIgnore(rule, model, position, reason) {
      if (!reason?.trim()) throw new Error('Wyjątek QA wymaga powodu.');
      ignores.push({ rule, model, position: { ...position }, reason });
      return builder;
    },
    toRoom(strict = false) {
      const out = structuredClone(room);
      if (DOOR_LOOKS[out.id]) out.doorLook ??= DOOR_LOOKS[out.id];
      if (ignores.length) {
        const near = (item, at) =>
          item.model === at.model &&
          Math.abs(item.position.x - at.position.x) < 0.05 &&
          Math.abs(item.position.z - at.position.z) < 0.05 &&
          (at.position.y === undefined ||
            Math.abs(item.position.y - at.position.y) < 0.05);
        out.auditIgnore = [...(out.auditIgnore ?? [])];
        for (const at of ignores) {
          const paths = [
            ...(out.decor ?? []).flatMap((d, i) =>
              near(d, at) ? [`decor[${i}]`] : [],
            ),
            ...out.blocks.flatMap((b, i) =>
              near(b, at) ? [`blocks[${i}]`] : [],
            ),
            ...(out.decals ?? []).flatMap((d, i) =>
              near({ ...d, model: d.texture }, at) ? [`decals[${i}]`] : [],
            ),
          ];
          if (!strict && !paths.length) continue;
          if (paths.length !== 1)
            throw new Error(
              `Wyjątek QA ${at.rule}: ${paths.length} modeli ${at.model} w (${at.position.x}, ${at.position.z}).`,
            );
          out.auditIgnore.push({
            rule: at.rule,
            path: paths[0],
            reason: at.reason,
          });
        }
      }
      return canonical(out);
    },
    /** Dostęp do surowego układu dla narzędzi wykończenia (`tools/levels/_finish.mjs`). */
    edit(change) {
      change(room);
      return builder;
    },
    write(path) {
      writeJson(path, builder.toRoom(true));
    },
  };
  return builder;
}
