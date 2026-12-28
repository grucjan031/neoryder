import {
  CanvasTexture,
  Color,
  Group,
  Matrix4,
  Quaternion,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import type { Vec3 } from '../core/math';
import type { HubSignIcon } from '../world/hubSignSchema';
import { GlowQuads } from './city/glowQuads';
import { signIcon } from './signs/signGlyphs';

/** Kolory znaczników bez własnego `sign.color`: zieleń, bursztyn, fiolet i błękit (ADR 0006). */
export const STATION_MARKER_COLORS: Readonly<Record<string, string>> = {
  workshop: '#6dff4a',
  missions: '#ffae1a',
  talents: '#8a5cff',
  arena: '#3d7bff',
  trophies: '#fff1d6',
};
const FALLBACK_COLOR = '#fff1d6';
const FALLBACK_ICON: HubSignIcon = 'star';

/** Minimalny opis stacji potrzebny do znacznika (pasuje do `HubStationDef`). */
export interface StationMarkerDef {
  id: string;
  label: string;
  position: { x: number; z: number };
  radius: number;
  focus: { position: Vec3; size: Vec3 };
  sign?: {
    color?: string;
    position?: Vec3;
    yaw?: number;
    icon?: HubSignIcon | undefined;
  };
}

const BADGE_PX = 128;
/** Bok piktogramu (m): rośnie z odległością, żeby z końca hali nadal był czytelny. */
const BADGE_MIN_M = 0.5;
const BADGE_MAX_M = 1.15;
const BADGE_PER_M = 0.034;
/** Wysokość piktogramu nad górą obiektu stacji (m) i minimalna wysokość nad podłogą. */
const LIFT_M = 0.7;
const MIN_HEIGHT_M = 2.9;
/** Piktogram pojawia się od tej odległości od strefy (m) i gęstnieje przez kolejne. */
const FADE_START_M = 7;
const FADE_LENGTH_M = 6;
/** Plama światła: średnica względem strefy, krycie zwykłe i na stacji wskazanej przez przewodnik. */
const POOL_SCALE = 3.4;
const POOL_OPACITY = 0.13;
const POOL_TARGET_OPACITY = 0.34;
const POOL_PULSE = 0.18;
const POOL_LIFT_M = 0.03;
const POOL_POWER = 1.6;
const WARM = new Color('#fff1d6');

/** Cosinus kąta do szyldu: poniżej `SIDE` piktogram jest pełny, powyżej `FRONT` znika. */
const SIGN_SIDE_COS = 0.25;
const SIGN_FRONT_COS = 0.5;

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};

/** Okrągła odznaka z piktogramem szyldu. Null bez Canvas 2D. */
function badgeTexture(icon: HubSignIcon, color: string): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = BADGE_PX;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const c = BADGE_PX / 2;
  context.beginPath();
  context.arc(c, c, c - 6, 0, Math.PI * 2);
  context.fillStyle = 'rgba(8, 11, 18, 0.88)';
  context.fill();
  context.lineWidth = 6;
  context.strokeStyle = color;
  context.stroke();
  const size = BADGE_PX * 0.52;
  const at = ([x, y]: readonly [number, number]): [number, number] => [
    c + (x - 0.5) * size,
    c - (y - 0.5) * size,
  ];
  const { strokes, fills } = signIcon(icon);
  const trace = (points: readonly (readonly [number, number])[]): void => {
    context.beginPath();
    points.forEach((point, i) => {
      const [x, y] = at(point);
      if (i) context.lineTo(x, y);
      else context.moveTo(x, y);
    });
  };
  context.lineWidth = 7;
  context.lineJoin = context.lineCap = 'round';
  for (const line of strokes) {
    trace(line);
    context.stroke();
  }
  context.fillStyle = color;
  for (const fill of fills) {
    trace(fill);
    context.closePath();
    context.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** 1 = szyld stacji niewidoczny z tego miejsca, 0 = widać go z przodu i piktogram byłby powtórką. */
export function signHiddenFactor(
  sign: StationMarkerDef['sign'],
  viewer: Pick<Vec3, 'x' | 'z'>,
): number {
  if (!sign?.position || sign.yaw === undefined) return 1;
  const dx = viewer.x - sign.position.x;
  const dz = viewer.z - sign.position.z;
  const length = Math.hypot(dx, dz) || 1;
  const facing = (dx * Math.sin(sign.yaw) + dz * Math.cos(sign.yaw)) / length;
  return (
    1 - smooth((facing - SIGN_SIDE_COS) / (SIGN_FRONT_COS - SIGN_SIDE_COS))
  );
}

interface Marker {
  station: StationMarkerDef;
  sprite: Sprite;
  baseY: number;
  phase: number;
}

/**
 * Prowadzenie do stacji: miękka plama światła na podłodze strefy i piktogram szyldu, który pojawia się
 * z daleka, gdy samego szyldu nie widać. Z bliska piktogram znika, bo widać szyld i podpowiedź klawisza.
 * Nazwę stacji pokazuje wyłącznie szyld (`HubSigns`).
 */
export class HubStationMarkers {
  readonly root = new Group();
  private readonly markers: Marker[] = [];
  private readonly pools: GlowQuads;
  private readonly resources: { dispose(): void }[] = [];
  private timeS = 0;

  constructor(stations: readonly StationMarkerDef[], floorY: number) {
    this.root.name = 'hub-station-markers';
    const colors = stations.map(
      ({ id, sign }) =>
        sign?.color ?? STATION_MARKER_COLORS[id] ?? FALLBACK_COLOR,
    );
    this.pools = new GlowQuads(
      'hub-station-pools',
      colors.map((color) => new Color(color).lerp(WARM, 0.35)),
    );
    this.pools.setProfile(POOL_POWER, 0.1);
    const flat = new Quaternion().setFromAxisAngle(
      new Vector3(1, 0, 0),
      -Math.PI / 2,
    );
    stations.forEach((station, index) => {
      const color = colors[index]!;
      const { x, z } = station.position;
      const size = station.radius * POOL_SCALE;
      this.pools.place(
        index,
        new Matrix4().compose(
          new Vector3(x, floorY + POOL_LIFT_M, z),
          flat,
          new Vector3(size, size, 1),
        ),
      );
      const top = station.focus.position.y + station.focus.size.y / 2 - floorY;
      const texture = badgeTexture(station.sign?.icon ?? FALLBACK_ICON, color);
      if (texture) this.resources.push(texture);
      const material = new SpriteMaterial({
        map: texture,
        color: texture ? 0xffffff : color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        toneMapped: false,
        fog: false,
      });
      this.resources.push(material);
      const sprite = new Sprite(material);
      sprite.name = `hub-station-marker:${station.id}`;
      sprite.position.set(x, floorY + Math.max(MIN_HEIGHT_M, top + LIFT_M), z);
      sprite.renderOrder = 30;
      sprite.visible = false;
      this.root.add(sprite);
      this.markers.push({
        station,
        sprite,
        baseY: sprite.position.y,
        phase: index * 1.7,
      });
    });
    if (stations.length) this.root.add(this.pools);
  }

  /** `dt` w sekundach (czas klatki), `viewer` to kamera lub gracz, `target` to stacja z przewodnika. */
  update(dt: number, viewer: Vec3, target: string | null = null): void {
    if (Number.isFinite(dt) && dt > 0) this.timeS += dt;
    this.markers.forEach(({ station, sprite, baseY, phase }, index) => {
      const distance = Math.hypot(
        viewer.x - station.position.x,
        viewer.z - station.position.z,
      );
      const far = smooth(
        (distance - station.radius - FADE_START_M) / FADE_LENGTH_M,
      );
      const opacity = far * signHiddenFactor(station.sign, viewer);
      sprite.visible = opacity > 0.01;
      sprite.material.opacity = opacity;
      if (sprite.visible) {
        const size = Math.min(
          BADGE_MAX_M,
          Math.max(BADGE_MIN_M, distance * BADGE_PER_M),
        );
        sprite.scale.set(size, size, 1);
        sprite.position.y = baseY + Math.sin(this.timeS * 1.6 + phase) * 0.05;
      }
      this.pools.setOpacity(
        index,
        station.id === target
          ? POOL_TARGET_OPACITY *
              (1 - POOL_PULSE + POOL_PULSE * Math.sin(this.timeS * 2.4))
          : POOL_OPACITY,
      );
    });
  }

  dispose(): void {
    this.root.removeFromParent();
    this.pools.geometry.dispose();
    this.pools.material.dispose();
    this.pools.dispose();
    for (const resource of this.resources) resource.dispose();
    this.resources.length = 0;
    this.markers.length = 0;
  }
}
