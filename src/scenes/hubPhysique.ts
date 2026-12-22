import {
  AnimationClip,
  BufferGeometry,
  Float32BufferAttribute,
  MathUtils,
} from 'three';
import type { Object3D } from 'three';
import type { HubNpcDef } from '../world/hubSchema';

/** Sylwetka mieszkańca względem manekina (1 = manekin, `belly`/`bust` w metrach). */
export type Physique = NonNullable<NonNullable<HubNpcDef['look']>['physique']>;
type Shape = Required<Physique>;

const NEUTRAL: Shape = {
  shoulders: 1,
  arms: 1,
  chest: 1,
  waist: 1,
  hips: 1,
  legs: 1,
  belly: 0,
  bust: 0,
};

/** Poza T manekina (m): oś rękawa, głębokość kręgosłupa, oś nogi. */
const ARM_Y = 1.449;
const ARM_Z = -0.069;
const SPINE_Z = -0.02;
const LEG_X = 0.095;
/** Rozstaw kości ramienia od osi ciała w spoczynku. */
const SHOULDER_X = 0.19;
const UPPER_ARMS = ['DEF-upper_armL', 'DEF-upper_armR'] as const;

const { smoothstep, lerp } = MathUtils;
const bump = (x: number, width: number): number =>
  Math.exp(-((x / width) ** 2));

/** Szerokość tułowia na wysokości `y`: biodra, talia, klatka, szyja bez zmian. */
function girthAt(y: number, s: Shape): number {
  if (y < 1.1) return lerp(s.hips, s.waist, smoothstep(y, 0.94, 1.1));
  if (y < 1.28) return lerp(s.waist, s.chest, smoothstep(y, 1.1, 1.28));
  return lerp(s.chest, 1, smoothstep(y, 1.44, 1.52));
}

type Point = [number, number, number];

/** Punkt manekina w pozie T przeniesiony na sylwetkę postaci. Ciągłe, więc naszyte detale zostają na tkaninie. */
export function shapePoint([x, y, z]: Point, s: Shape): Point {
  const ax = Math.abs(x);
  const side = Math.sign(x) || 1;
  if (y < 1) {
    const upper = smoothstep(y, 0.72, 0.93);
    const calf = lerp(1, s.legs, smoothstep(y, 0.28, 0.5));
    const leg = (side * LEG_X + (x - side * LEG_X) * calf) as number;
    return [
      lerp(leg, x * s.hips, upper),
      y,
      lerp(z * calf, SPINE_Z + (z - SPINE_Z) * s.hips, upper),
    ];
  }
  const arm = smoothstep(ax, 0.14, 0.26) * smoothstep(y, 1.2, 1.32);
  const girth = lerp(girthAt(y, s), 1, arm);
  // Dłoń zmienia się o połowę tego, co ramię, żeby nie wyglądała jak u dziecka.
  const limb = lerp(
    1,
    lerp(s.arms, (1 + s.arms) / 2, smoothstep(ax, 0.6, 0.72)),
    arm,
  );
  const front = smoothstep(z, 0, 0.08) * (1 - arm);
  return [
    x * girth,
    ARM_Y + (y - ARM_Y) * limb,
    lerp(SPINE_Z + (z - SPINE_Z) * girth, ARM_Z + (z - ARM_Z) * limb, arm) +
      front *
        (s.belly * bump(y - 1.07, 0.13) * bump(x, 0.14) +
          s.bust * bump(y - 1.3, 0.065) * bump(ax - 0.075, 0.06)),
  ];
}

/** Kopia geometrii w pozie T dopasowana do sylwetki; pozostałe atrybuty są współdzielone. */
export function shapeGeometry(
  source: BufferGeometry,
  physique: Physique | undefined,
): BufferGeometry {
  if (!physique) return source;
  const s = { ...NEUTRAL, ...physique };
  const position = source.getAttribute('position');
  const normal = source.getAttribute('normal');
  const points = new Float32Array(position.count * 3);
  const normals = new Float32Array(position.count * 3);
  const step = 0.002;
  for (let i = 0; i < position.count; i++) {
    const p: Point = [position.getX(i), position.getY(i), position.getZ(i)];
    const q = shapePoint(p, s);
    points.set(q, i * 3);
    if (!normal) continue;
    // Normalna przez odwróconą transponowaną macierz pochodnych (kofaktory = iloczyny wektorowe kolumn).
    const [a, b, c] = [0, 1, 2].map((axis) => {
      const moved: Point = [...p];
      moved[axis]! += step;
      const r = shapePoint(moved, s);
      return [r[0] - q[0], r[1] - q[1], r[2] - q[2]] as Point;
    }) as [Point, Point, Point];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)] as const;
    const out: Point = [0, 0, 0];
    for (const [k, u, v] of [
      [0, b, c],
      [1, c, a],
      [2, a, b],
    ] as const) {
      out[0] += n[k] * (u[1] * v[2] - u[2] * v[1]);
      out[1] += n[k] * (u[2] * v[0] - u[0] * v[2]);
      out[2] += n[k] * (u[0] * v[1] - u[1] * v[0]);
    }
    const length = Math.hypot(...out) || 1;
    normals.set([out[0] / length, out[1] / length, out[2] / length], i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(source.getIndex());
  for (const [name, attribute] of Object.entries(source.attributes))
    geometry.setAttribute(name, attribute);
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  if (normal)
    geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  return geometry;
}

/** Węższe albo szersze barki: przesuwa kość ramienia razem z rękawem i dłonią. */
export function shapeSkeleton(
  body: Object3D,
  physique: Physique | undefined,
): void {
  const shoulders = physique?.shoulders ?? 1;
  if (shoulders === 1) return;
  body.updateWorldMatrix(true, true);
  for (const name of UPPER_ARMS) {
    const bone = body.getObjectByName(name);
    if (!bone?.parent) continue;
    const world = bone.getWorldPosition(bone.position.clone());
    const local = body.worldToLocal(world);
    local.x -= Math.sign(local.x) * SHOULDER_X * (1 - shoulders);
    bone.position.copy(bone.parent.worldToLocal(body.localToWorld(local)));
  }
}

/** Klipy bez stałych ścieżek położenia kości: inaczej mikser cofałby zmiany proporcji szkieletu. */
export function withoutStaticPositions(
  clips: readonly AnimationClip[],
): AnimationClip[] {
  return clips.map((clip) => {
    const copy = new AnimationClip(
      clip.name,
      clip.duration,
      clip.tracks.filter(
        ({ name }) => !UPPER_ARMS.some((bone) => name === `${bone}.position`),
      ),
      clip.blendMode,
    );
    // Ta sama tożsamość klipu: mikser rozpoznaje akcje po uuid.
    return Object.assign(copy, { uuid: clip.uuid });
  });
}
