import { CatmullRomCurve3, Vector3 } from 'three';
import type { Tuning } from '../core/tuning';
import type { Vec3 } from '../core/math';

const COIL_POINTS = 24;

/** Siatka kolizji pocisków reaktora: te same wymiary co `FusionReactor`, mniej ścianek. */
export function reactorShape(
  t: Tuning['render']['fusionReactor'],
  origin: Vec3,
  yaw = 0,
  scale = 1,
): { points: Float32Array; faces: Uint32Array } {
  const points: number[] = [];
  const faces: number[] = [];
  const vertex = (x: number, y: number, z: number) => points.push(x, y, z);
  const quad = (a: number, b: number, c: number, d: number) =>
    faces.push(a, b, c, a, c, d);
  const circle = (n: number) =>
    Array.from({ length: n }, (_, i) => (i * 2 * Math.PI) / n);

  /** Słup o osi Y: promień dolny, górny i wysokości. */
  const column = (
    x: number,
    z: number,
    bottom: number,
    top: number,
    y0: number,
    y1: number,
    sides: number,
  ) => {
    const first = points.length / 3;
    for (const a of circle(sides)) {
      vertex(x + bottom * Math.cos(a), y0, z + bottom * Math.sin(a));
      vertex(x + top * Math.cos(a), y1, z + top * Math.sin(a));
    }
    const lid = points.length / 3;
    vertex(x, y1, z);
    vertex(x, y0, z);
    for (let i = 0; i < sides; i++) {
      const a = first + i * 2;
      const b = first + ((i + 1) % sides) * 2;
      quad(a, b, b + 1, a + 1);
      faces.push(a + 1, b + 1, lid, a, b, lid + 1);
    }
  };
  /** Rura po zamkniętej ścieżce `[r, y]` w płaszczyźnie promienia o kącie `a` albo po okręgu w poziomie. */
  const tube = (
    path: Vec3[],
    out: (i: number) => Vec3,
    up: Vec3[],
    radius: number,
    sides: number,
  ) => {
    const first = points.length / 3;
    path.forEach((p, i) => {
      const n = out(i);
      const u = up[i]!;
      for (const a of circle(sides)) {
        const c = Math.cos(a) * radius;
        const s = Math.sin(a) * radius;
        vertex(
          p.x + n.x * c + u.x * s,
          p.y + n.y * c + u.y * s,
          p.z + n.z * c + u.z * s,
        );
      }
    });
    for (let i = 0; i < path.length; i++)
      for (let k = 0; k < sides; k++) {
        const next = ((i + 1) % path.length) * sides;
        const l = (k + 1) % sides;
        quad(
          first + i * sides + k,
          first + next + k,
          first + next + l,
          first + i * sides + l,
        );
      }
  };
  const ring = (
    major: number,
    minor: number,
    y: number,
    segments: number,
    sides: number,
  ) => {
    const angles = circle(segments);
    tube(
      angles.map((a) => ({
        x: major * Math.cos(a),
        y,
        z: major * Math.sin(a),
      })),
      (i) => ({ x: Math.cos(angles[i]!), y: 0, z: Math.sin(angles[i]!) }),
      angles.map(() => ({ x: 0, y: 1, z: 0 })),
      minor,
      sides,
    );
  };

  const base = t.foundationRadiusM;
  column(0, 0, base + 0.4, base, 0, t.foundationHeightM, 32);
  column(0, 0, 1.95, 1.7, t.foundationHeightM, t.solenoidHeightM, 16);
  ring(t.majorRadiusM, t.chamberRadiusM, t.chamberHeightM, 32, 10);
  const r = t.coilRadiusM;
  const h = t.coilHeightM;
  // Ta sama krzywa cewki D co w `FusionReactor`, rzadziej próbkowana.
  const curve = new CatmullRomCurve3(
    [
      new Vector3(-r * 0.72, -h),
      new Vector3(-r * 0.72, h),
      new Vector3(r * 0.35, h),
      new Vector3(r, h * 0.55),
      new Vector3(r, -h * 0.55),
      new Vector3(r * 0.35, -h),
    ],
    true,
    'centripetal',
  );
  const outline = curve
    .getPoints(COIL_POINTS)
    .slice(0, COIL_POINTS)
    .map((p, i) => {
      const along = curve.getTangent(i / COIL_POINTS);
      return { d: p.x, y: p.y, nd: along.y, ny: -along.x };
    });
  for (const a of circle(t.coilCount)) {
    const dir = { x: Math.cos(a), y: 0, z: -Math.sin(a) };
    const side = { x: Math.sin(a), y: 0, z: Math.cos(a) };
    tube(
      outline.map(({ d, y }) => ({
        x: dir.x * (t.majorRadiusM + d),
        y: t.chamberHeightM + y,
        z: dir.z * (t.majorRadiusM + d),
      })),
      (i) => {
        const { nd, ny } = outline[i]!;
        return { x: dir.x * nd, y: ny, z: dir.z * nd };
      },
      outline.map(() => side),
      t.coilThicknessM,
      6,
    );
    // Wspornik komory nad fundamentem.
    column(
      dir.x * t.majorRadiusM,
      dir.z * t.majorRadiusM,
      0.6,
      0.6,
      0.75,
      2.55,
      4,
    );
    // Żebra diagnostyczne i tabliczki na barkach cewki.
    for (const [d, y] of [
      [r, 0.34 * h],
      [r, -0.34 * h],
      [0.92 * r, 0.62 * h],
    ] as const)
      column(
        dir.x * (t.majorRadiusM + d),
        dir.z * (t.majorRadiusM + d),
        0.55,
        0.55,
        t.chamberHeightM + y - 0.09,
        t.chamberHeightM + y + 0.09,
        6,
      );
  }
  for (const i of [-1, 0, 1])
    ring(
      t.majorRadiusM + r + 0.55,
      0.28, // z zapasem na moduły obracające się na pierścieniu
      t.chamberHeightM + i * (h - 0.25),
      32,
      4,
    );
  for (const a of circle(6))
    column(
      (base + 1.1) * Math.cos(a),
      (base + 1.1) * Math.sin(a),
      0.58,
      0.52,
      0.2,
      2,
      8,
    );

  const cos = Math.cos(yaw) * scale;
  const sin = Math.sin(yaw) * scale;
  const world = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = [points[i]!, points[i + 1]!, points[i + 2]!];
    world[i] = origin.x + x * cos + z * sin;
    world[i + 1] = origin.y + y * scale;
    world[i + 2] = origin.z - x * sin + z * cos;
  }
  return { points: world, faces: new Uint32Array(faces) };
}
