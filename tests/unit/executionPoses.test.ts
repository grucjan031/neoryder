import { Matrix4, PerspectiveCamera } from 'three';
import { executionCamera, FppBlade } from '../../src/render/fppBlade';
import type { BladeView } from '../../src/combat/melee/plasmaBlade';
import { it, expect } from 'vitest';
import { Euler, Vector3, Line3, Quaternion } from 'three';
import { tuning } from '../../src/core/tuning';
import { bladeDefinitions } from '../../src/combat/melee/bladeSchema';
import {
  executionPose,
  executionPoses,
  sampleExecution,
  POSE_IDLE,
  OFF_IDLE,
  type ExecutionPose,
} from '../../src/render/executionPoses';
import type { ExecutionStyle } from '../../src/combat/melee/executionStyle';
/** Koniec rękawa w układzie klingi (player_arm_*.glb: przedramię 30 cm + dłoń). */
const ELBOW = [0.039, -0.385, 0] as const;
/** Odległość na ekranie (1 = pół wysokości kadru przy 90°) odcinka klingi od punktu trafienia. */
function onScreen(from: Vector3, to: Vector3, y: number): number {
  let best = Infinity;
  for (let i = 0; i <= 40; i++) {
    const p = from.clone().lerp(to, i / 40);
    if (p.z < -0.05)
      best = Math.min(best, Math.hypot(p.x / -p.z, p.y / -p.z - y));
  }
  return best;
}
/** Najbliższa krawędź kadru: 1 i więcej = poza ekranem. */
function outside(p: Vector3): number {
  return p.z > -0.03
    ? Infinity
    : Math.max(Math.abs(p.y), Math.abs(p.x) / (21 / 9)) / -p.z;
}
for (const style of Object.keys(executionPoses) as ExecutionStyle[])
  it(style, () => {
    const { contactS, holdS, durationS } = tuning.melee.executeStyles[style],
      endS = contactS + holdS;
    let distance = 0,
      travel = 0,
      position = 0,
      angle = 0,
      clips = 0,
      reach = 0,
      sleeve = Infinity;
    for (const def of bladeDefinitions.values())
      for (const off of def.offhand && style === 'scissors'
        ? [false, true]
        : [false]) {
        const pose: ExecutionPose = structuredClone(POSE_IDLE),
          idle = off ? OFF_IDLE : POSE_IDLE;
        const get = (s: number) =>
          sampleExecution(pose, style, s, contactS, endS, durationS, off);
        const start = new Vector3(...get(contactS).pos);
        for (const s of [
          contactS,
          ...Array.from({ length: 501 }, (_, i) => (durationS * i) / 500),
          endS,
          durationS,
        ]) {
          get(s);
          const p = new Vector3(...pose.pos),
            q = new Quaternion().setFromEuler(new Euler(...pose.rot, 'YXZ'));
          if (s >= contactS && s <= endS) {
            travel = Math.max(travel, p.distanceTo(start));
            reach = Math.max(reach, -p.z);
            const [x, y, z] = ELBOW;
            sleeve = Math.min(
              sleeve,
              outside(
                new Vector3(off ? x : -x, y, z).applyQuaternion(q).add(p),
              ),
            );
          }
          if (s === durationS) {
            position = Math.max(
              position,
              p.distanceTo(new Vector3(...idle.pos)),
            );
            angle = Math.max(
              angle,
              q.angleTo(
                new Quaternion().setFromEuler(new Euler(...idle.rot, 'YXZ')),
              ),
            );
          }
          for (const sign of def.doubleEnded ? [1, -1] : [1]) {
            const axis = new Vector3(0, 0, -sign).applyQuaternion(q);
            const base = def.doubleEnded ? 0.412 : def.offhand ? 0.106 : 0.135;
            for (const [a, b] of [
              [base, base + 1],
              [0, 1.1 * def.lengthScale],
            ] as const) {
              const line = new Line3(
                p.clone().addScaledVector(axis, a),
                p.clone().addScaledVector(axis, b),
              );
              if (
                (sign === 1 && s === contactS) ||
                (sign === -1 && s === endS && style === 'whirl')
              )
                distance = Math.max(
                  distance,
                  // Dobijany leży, więc trafienie wypada niżej niż środek ekranu.
                  onScreen(line.start, line.end, style === 'plunge' ? -0.5 : 0),
                );
              const near = tuning.camera.viewmodelNearM,
                k = (-near - line.start.z) / (line.end.z - line.start.z);
              if (k >= 0 && k <= 1) {
                const hit = line.at(k, new Vector3()),
                  h =
                    near *
                    Math.tan(
                      ((tuning.camera.viewmodelFov || tuning.camera.fov) *
                        Math.PI) /
                        360,
                    );
                for (const aspect of [16 / 9, 21 / 9])
                  if (Math.abs(hit.x) <= h * aspect && Math.abs(hit.y) <= h)
                    clips++;
              }
            }
          }
        }
      }
    expect(distance).toBeLessThanOrEqual(0.12);
    expect(travel).toBeLessThanOrEqual(0.07);
    // Dłoń zostaje przy ciele, a koniec rękawa poza kadrem przez całe trafienie.
    expect(reach).toBeLessThanOrEqual(0.7);
    expect(sleeve).toBeGreaterThanOrEqual(1);
    expect(position).toBeLessThanOrEqual(0.01);
    expect(angle).toBeLessThanOrEqual(Math.PI / 180);
    expect(clips).toBe(0);
  });

function atContact(style: ExecutionStyle) {
  const { contactS, holdS, durationS } = tuning.melee.executeStyles[style];
  return {
    style,
    timeS: contactS,
    contactS,
    endS: contactS + holdS,
    durationS,
    phase: 'active' as const,
    phaseT: contactS / (contactS + holdS),
  };
}
it('przerwanie blokiem zachowuje macierz w pierwszej klatce i kończy się po czasie wejścia w gardę', () => {
  const fpp = new FppBlade(),
    camera = new Matrix4();
  const view: BladeView = {
    state: 'idle',
    stage: 0,
    phase: null,
    phaseT: 0,
    charge: 0,
    blockAgeS: 0,
    guardBrokenS: 0,
    flight: null,
  };
  const matrix = () => fpp.root.children[0]!.matrix;
  try {
    const block: BladeView = { ...view, state: 'blocking' };
    fpp.place(camera, block, 0);
    const goal = matrix().clone();
    fpp.place(camera, { ...view, execution: atContact('cleave') }, 0);
    fpp.place(camera, { ...view, execution: atContact('cleave') }, 1);
    const before = matrix().clone();
    expect(goal.equals(before)).toBe(false);
    const half = tuning.hands.swing.guardBlendS / 2;
    const off = (m: Matrix4) =>
      Math.max(
        ...matrix().elements.map((x, i) => Math.abs(x - m.elements[i]!)),
      );
    fpp.place(camera, block, half);
    expect(off(before)).toBeLessThan(1e-9);
    fpp.place(camera, block, half);
    expect(off(before)).toBeGreaterThan(0.01);
    expect(off(goal)).toBeGreaterThan(0.01);
    fpp.place(camera, block, half);
    expect(off(goal)).toBeLessThan(1e-9);
  } finally {
    fpp.dispose();
  }
});
it('impulsy są ograniczone także po podniesieniu wartości w panelu', () => {
  const m = {
    ...tuning.melee,
    executeRollDeg: 5,
    executePitchDeg: 5,
    executePushM: 1,
  };
  for (const style of [
    'pierce',
    'plunge',
    'behead',
    'cleave',
    'whirl',
  ] as const) {
    const camera = new PerspectiveCamera();
    executionCamera(camera, atContact(style), m);
    expect(camera.position.z).toBeCloseTo(style === 'pierce' ? -0.12 : 0);
    expect((camera.rotation.x * 180) / Math.PI).toBeCloseTo(
      style === 'plunge' ? -3 : 0,
    );
    expect((camera.rotation.z * 180) / Math.PI).toBeCloseTo(
      style === 'plunge' || style === 'pierce' ? 0 : 2,
    );
  }
});
it('wejście w wykończenie wygładza się przed kontaktem, a kontakt trafia bez opóźnienia', () => {
  const fpp = new FppBlade(),
    camera = new Matrix4();
  const idle: BladeView = {
    state: 'idle',
    stage: 0,
    phase: null,
    phaseT: 0,
    charge: 0,
    blockAgeS: 0,
    guardBrokenS: 0,
    flight: null,
  };
  const position = () =>
    new Vector3().setFromMatrixPosition(fpp.root.children[0]!.matrix);
  const at = (style: ExecutionStyle, timeS: number): BladeView => {
    const e = atContact(style);
    return {
      ...idle,
      execution: {
        ...e,
        timeS,
        phase: timeS < e.endS ? 'active' : 'recovery',
      },
    };
  };
  try {
    for (const style of Object.keys(executionPoses) as ExecutionStyle[]) {
      const { contactS, endS, durationS } = atContact(style);
      fpp.place(camera, idle, 1);
      fpp.place(camera, idle, 1);
      const rest = position();
      fpp.place(camera, at(style, 0), 0);
      expect(position().distanceTo(rest)).toBeLessThan(1e-9);
      for (const timeS of [contactS, endS]) {
        fpp.place(camera, at(style, timeS), timeS);
        const { pos } = executionPose(style, timeS, contactS, endS, durationS);
        expect(position().distanceTo(pos), `${style} ${timeS}`).toBeLessThan(
          1e-9,
        );
      }
      // Drugie takie samo wykończenie od razu po pierwszym: bez przeskoku.
      const before = position();
      fpp.place(camera, at(style, 0), 0);
      expect(position().distanceTo(before)).toBeLessThan(1e-9);
      fpp.place(camera, at(style, durationS), durationS);
    }
  } finally {
    fpp.dispose();
  }
});
