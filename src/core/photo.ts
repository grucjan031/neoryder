import { z } from 'zod';
import filtersData from '../data/ui/photoFilters.json';
import { add, distance, scale, sub, type Vec3 } from './math';
import type { Tuning } from './tuning';

/** Tryb foto: punkt startu kamery i blokada jej ruchu. Świat jest tylko czytany. */
export interface PhotoHost {
  /** Oczy gracza. */
  origin: { position: Vec3; yaw: number; pitch: number };
  /** Przesuwa kulę kamery (promień z tuningu) z `from` do `to` i zwraca punkt, do którego dotarła. */
  sweep(from: Vec3, to: Vec3): Vec3;
}

export type PhotoTuning = Tuning['photo'];

export interface PhotoCamera {
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  fov: number;
  targetYaw: number;
  targetPitch: number;
  targetFov: number;
}

export interface PhotoCameraInput {
  /** Osie −1..1: w prawo, w górę (świat), przed siebie. */
  move: { x: number; y: number; z: number };
  fast: boolean;
  /** Obrót z tej klatki w radianach (dodatni: w prawo i w dół, jak ruch myszy). */
  look: { x: number; y: number };
  /** Zmiana pola widzenia z tej klatki w stopniach. */
  fovDelta: number;
  /** −1, 0 albo 1. */
  roll: number;
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));
const radians = (deg: number): number => (deg * Math.PI) / 180;

export function createPhotoCamera(
  origin: PhotoHost['origin'],
  fov: number,
  t: PhotoTuning,
): PhotoCamera {
  const start = clamp(fov, t.minFovDeg, t.maxFovDeg);
  return {
    position: { ...origin.position },
    velocity: { x: 0, y: 0, z: 0 },
    yaw: origin.yaw,
    pitch: origin.pitch,
    roll: 0,
    fov: start,
    targetYaw: origin.yaw,
    targetPitch: origin.pitch,
    targetFov: start,
  };
}

/** Ruch do celu z blokadą ścian; po zderzeniu kamera zsuwa się wzdłuż przeszkody. */
function travel(host: PhotoHost, from: Vec3, to: Vec3, t: PhotoTuning): Vec3 {
  const outside = distance(to, host.origin.position);
  const target =
    outside > t.rangeM
      ? add(
          host.origin.position,
          scale(sub(to, host.origin.position), t.rangeM / outside),
        )
      : to;
  if (distance(from, target) === 0) return from;
  let point = host.sweep(from, target);
  if (distance(point, target) < 1e-6) return point;
  const rest = sub(target, point);
  for (const axis of ['x', 'y', 'z'] as const) {
    if (rest[axis] === 0) continue;
    const next = host.sweep(point, {
      ...point,
      [axis]: point[axis] + rest[axis],
    });
    if (distance(next, host.origin.position) <= t.rangeM) point = next;
  }
  return point;
}

/** Krok kamery w czasie rzeczywistym; wynik nie zależy od liczby klatek na sekundę. */
export function stepPhotoCamera(
  camera: PhotoCamera,
  input: PhotoCameraInput,
  dt: number,
  host: PhotoHost,
  t: PhotoTuning,
): void {
  const time = clamp(dt, 0, t.maxFrameS);
  const maxPitch = radians(t.maxPitchDeg);
  camera.targetYaw -= input.look.x;
  camera.targetPitch = clamp(
    camera.targetPitch - input.look.y,
    -maxPitch,
    maxPitch,
  );
  camera.targetFov = clamp(
    camera.targetFov + input.fovDelta,
    t.minFovDeg,
    t.maxFovDeg,
  );
  const look = 1 - Math.exp(-t.lookSmoothing * time);
  camera.yaw += (camera.targetYaw - camera.yaw) * look;
  camera.pitch += (camera.targetPitch - camera.pitch) * look;
  camera.fov +=
    (camera.targetFov - camera.fov) * (1 - Math.exp(-t.fovSmoothing * time));
  camera.roll = clamp(
    camera.roll + input.roll * radians(t.rollDegPerS) * time,
    -radians(t.maxRollDeg),
    radians(t.maxRollDeg),
  );

  const sin = Math.sin(camera.yaw);
  const cos = Math.cos(camera.yaw);
  const level = Math.cos(camera.pitch);
  const { x, y, z } = input.move;
  const wanted = {
    x: cos * x - sin * level * z,
    y: y + Math.sin(camera.pitch) * z,
    z: -sin * x - cos * level * z,
  };
  const size = Math.hypot(wanted.x, wanted.y, wanted.z);
  const speed =
    (t.moveSpeedMps * (input.fast ? t.fastMultiplier : 1)) / Math.max(1, size);
  const goal = scale(wanted, speed);
  // Dokładna całka wygładzania: ta sama droga przy 30 i 144 klatkach.
  const decay = Math.exp(-t.moveSmoothing * time);
  const lag = sub(camera.velocity, goal);
  const delta = add(
    scale(goal, time),
    scale(lag, (1 - decay) / t.moveSmoothing),
  );
  camera.velocity = add(goal, scale(lag, decay));
  camera.position = travel(
    host,
    camera.position,
    add(camera.position, delta),
    t,
  );
}

export const photoFilters = z
  .object({
    presets: z
      .array(
        z.object({
          id: z.string().min(1),
          /** Funkcje `filter` w kolejności nakładania. */
          filter: z.partialRecord(
            z.enum([
              'saturate',
              'contrast',
              'brightness',
              'grayscale',
              'sepia',
            ]),
            z.number().min(0),
          ),
          tint: z
            .object({ color: z.string(), alpha: z.number().min(0).max(1) })
            .optional(),
          scanlines: z.number().min(0).max(1).default(0),
          vignette: z.number().min(0).max(1).default(0),
        }),
      )
      .min(1),
    frames: z
      .array(
        z.object({
          id: z.string().min(1),
          /** Szerokość do wysokości; null = cały obraz. */
          ratio: z.number().positive().nullable(),
        }),
      )
      .min(1),
  })
  .parse(filtersData);

export type PhotoPreset = (typeof photoFilters.presets)[number];

const percent = (max: number, fallback: number) =>
  z.number().min(0).max(max).default(fallback);
const known = (ids: readonly string[]) =>
  z.string().refine((id) => ids.includes(id));

const settingsSchema = z.object({
  filter: known(photoFilters.presets.map((p) => p.id)).default(
    photoFilters.presets[0]!.id,
  ),
  brightness: percent(200, 100),
  contrast: percent(200, 100),
  saturation: percent(200, 100),
  vignette: percent(100, 0),
  frame: known(photoFilters.frames.map((f) => f.id)).default(
    photoFilters.frames[0]!.id,
  ),
  grid: z.boolean().default(false),
  signature: z.boolean().default(false),
});

export type PhotoSettings = z.infer<typeof settingsSchema>;

export const defaultPhotoSettings = (): PhotoSettings =>
  settingsSchema.parse({});

/** Zepsuty albo obcy wpis daje wartości domyślne. */
export function parsePhotoSettings(raw: string | null): PhotoSettings {
  try {
    const parsed = settingsSchema.safeParse(JSON.parse(raw ?? '{}'));
    return parsed.success ? parsed.data : defaultPhotoSettings();
  } catch {
    return defaultPhotoSettings();
  }
}

export const photoPreset = (id: string): PhotoPreset =>
  photoFilters.presets.find((p) => p.id === id) ?? photoFilters.presets[0]!;

/** Jeden napis `filter` dla podglądu (CSS) i pliku (`CanvasRenderingContext2D`). */
export function photoFilterString(settings: PhotoSettings): string {
  const parts = Object.entries(photoPreset(settings.filter).filter).map(
    ([name, value]) => `${name}(${value})`,
  );
  for (const [name, value] of [
    ['brightness', settings.brightness],
    ['contrast', settings.contrast],
    ['saturate', settings.saturation],
  ] as const)
    if (value !== 100) parts.push(`${name}(${value / 100})`);
  return parts.join(' ') || 'none';
}

export interface PhotoRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Największy wyśrodkowany prostokąt o proporcjach kadru, w pikselach płótna. */
export function photoFrameRect(
  width: number,
  height: number,
  frame: string,
): PhotoRect {
  const ratio = photoFilters.frames.find((f) => f.id === frame)?.ratio;
  if (!ratio) return { x: 0, y: 0, width, height };
  const wide = width / height > ratio;
  const w = wide ? Math.round(height * ratio) : width;
  const h = wide ? height : Math.round(width / ratio);
  return {
    x: Math.floor((width - w) / 2),
    y: Math.floor((height - h) / 2),
    width: w,
    height: h,
  };
}

export function photoFileName(scene: string, date: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const day = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}`;
  const time = `${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}`;
  return `neoryder-${scene}-${day}-${time}.png`;
}
