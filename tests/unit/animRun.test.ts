import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  Box3,
  Vector3,
  Quaternion,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  SkinnedMesh,
} from 'three';
import {
  MotionSample,
  watchMotions,
  reloadClip,
} from '../../src/enemies/animation/motionSet';
import metadata from '../../src/data/enemyMotions.json';
import pistol from '../../src/data/weapons/pistol.json';
import { EnemyFlinch, FlinchSprings } from '../../src/enemies/enemyFlinch';
import {
  Motion,
  stepStride,
  footSwing,
  footTravel,
  swingHeight,
} from '../../src/enemies/animation/motion';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import * as save from '../../src/core/save';
import { enemyDefinitions } from '../../src/enemies/registry';
import { advanceGait } from '../../src/enemies/enemyAnimation';
import { hitboxPoint, sampleHitboxPose } from '../../src/enemies/hitboxRig';
import { createEnemyView, prepareEnemyView } from '../../src/enemies/views';
import {
  animationTrack,
  previewCases,
  shoeHeight,
} from '../../src/scenes/animTest';
import { EventBus } from '../../src/core/events';

beforeAll(() => {
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation((url) =>
    new GLTFLoader().parseAsync(
      Uint8Array.from(readFileSync('public' + url)).buffer,
      '',
    ),
  );
});
afterAll(() => vi.restoreAllMocks());

const rad = Math.PI / 180;
async function take(id: string, name: string, speed?: number) {
  const def = { ...enemyDefinitions.get(id)! };
  if (speed) def.moveSpeed = speed;
  await prepareEnemyView(def);
  const bus = new EventBus(),
    track = animationTrack(def, name, bus),
    view = createEnemyView(track.enemy, true, bus);
  await Promise.resolve();
  const find = (n: string) => view.root.getObjectByName(n)!;
  const bone = (n: string) => find('DEF-' + n);
  const pos = (n: string) => bone(n).getWorldPosition(new Vector3());
  function draw(dt = SIM_DT) {
    view.render(1, dt);
    const skin = find('armored_body');
    Reflect.apply(skin.onBeforeRender, skin, []);
    view.root.updateMatrixWorld(true);
  }
  return { track, view, find, bone, pos, draw, bus, def };
}

const gait = tuning.enemies.directionalGait;
async function reactionRows(
  id: string,
  count = 1,
  headshot = false,
  offset = 0.18,
  name = 'idle',
) {
  const hit = await take(id, name);
  const base = await take(id, name);
  const tip = (a: typeof hit) => {
    const blade = a.def.animation?.bladeSizeM;
    if (blade) return a.find('hand_R').localToWorld(new Vector3(0, 0, blade.z));
    return (
      a.find('muzzle') ??
      a.find('baton_tip') ??
      a.bone('handR')
    ).getWorldPosition(new Vector3());
  };
  const rows = [];
  const phase = previewCases(hit.def)
    .find((c) => c.id === name)
    ?.phases.find((p) => p.attack);
  try {
    for (const a of [hit, base]) {
      if (phase)
        Object.assign(a.track.enemy.current, {
          state: 'telegraph',
          attack: phase.attack,
        });
      a.draw();
    }
    for (let i = 0; i < 78 + (count - 1) * 12; i++) {
      if (i % 12 === 0 && i < 12 * count)
        hit.bus.emit('damage_dealt', {
          source: null,
          target: 1,
          amount: 25,
          knockback: 0,
          killed: false,
          tags: ['#gun'],
          point: {
            x: offset,
            y:
              name === 'hit-leg-l'
                ? 0.45
                : headshot
                  ? hit.def.body!.headY
                  : hit.def.body!.centerY,
            z: 0,
          },
          dir: { x: 0, y: 0, z: -1 },
          headshot,
        });
      for (const a of [hit, base]) {
        if (phase && i === 18) a.track.enemy.current.state = 'swing';
        a.track.enemy.current.stateTimeS =
          (phase && i >= 18 ? i - 18 : i + 1) / 120;
        a.draw(1 / 120);
      }
      const rotation = (n: string) =>
        hit
          .bone(n)
          .getWorldQuaternion(new Quaternion())
          .multiply(base.bone(n).getWorldQuaternion(new Quaternion()).invert());
      const angle = (n: string) => rotation(n).angleTo(new Quaternion()) / rad;
      const gap = (n: string) => hit.pos(n).distanceTo(base.pos(n));
      const delta = tip(base).sub(tip(hit));
      rows.push({
        head: angle('head'),
        torso: angle('spine003'),
        arm: angle(offset < 0 ? 'upper_armR' : 'upper_armL'),
        pitch: (-2 * Math.asin(rotation('head').x)) / rad,
        footL: gap('footL'),
        footR: gap('footR'),
        sole: Math.min(hit.pos('footL').y, hit.pos('footR').y),
        tip: delta.length(),
        drop: delta.y,
        hand: base.pos('handR').y - hit.pos('handR').y,
      });
    }
    return rows;
  } finally {
    hit.view.dispose();
    base.view.dispose();
  }
}
type Row = Awaited<ReturnType<typeof reactionRows>>[number];
const peakOf = (rows: Row[], key: keyof Row) =>
  Math.max(...rows.map((r) => r[key]));
const { catchStep } = tuning.enemies.enemyMotions;
// Jedna stopa stoi, druga robi krok w kierunku pchnięcia i wraca na miejsce.
const expectCatchStep = (rows: Row[], scale: number) => {
  const feet = [peakOf(rows, 'footL'), peakOf(rows, 'footR')].sort(
    (a, b) => a - b,
  );
  expect(feet[0]).toBeLessThan(0.01);
  const reach = Math.hypot(catchStep.reachM, catchStep.liftM) * scale;
  expect(feet[1]).toBeGreaterThan(catchStep.reachM * scale * 0.95);
  expect(feet[1]).toBeLessThanOrEqual(reach + 0.001);
  expect(Math.min(...rows.map((r) => r.sole))).toBeGreaterThanOrEqual(0.1);
  expect(Math.max(rows.at(-1)!.footL, rows.at(-1)!.footR)).toBeLessThan(0.001);
};
// Kąty GLB z A8 co 50 ms, odpowiednio tułów, głowa i lewe ramię.
it.each(['gunner', 'assaulter'])('A9 %s zachowuje reakcje A8', async (id) => {
  const chest = [
    [31.35, 19.89, 16.54],
    [25, 37.7, 13.25],
    [9.81, 23.63, 5.23],
    [0.26, 6.67, 0.14],
    [3.37, 2.32, 1.8],
    [2.61, 4, 1.39],
    [0.99, 2.44, 0.53],
    [0, 0, 0],
  ];
  const leg = [
    [15.67, 9.95, 15.67],
    [12.5, 18.85, 12.5],
    [4.9, 11.82, 4.9],
    [0.13, 3.33, 0.13],
    [1.69, 1.16, 1.69],
    [1.3, 2, 1.3],
    [0.49, 1.22, 0.49],
    [0, 0, 0],
  ];
  const burst = [
    ...chest.slice(0, 2),
    [37.47, 38, 19.82],
    [22.78, 35, 14.09],
    [37.37, 37.65, 18.98],
    [22.45, 35.1, 11.75],
    [37.17, 37.79, 19.61],
    [22.39, 35.08, 13.74],
    [37.19, 37.77, 18.89],
    [22.42, 35.09, 11.74],
    [37.21, 37.78, 19.63],
    [22.43, 35.09, 13.77],
    [5.86, 17.88, 5.32],
    [2.57, 2.92, 1.69],
    [3.95, 3.45, 2.11],
    [2.32, 3.69, 1.43],
    [0.57, 1.83, 0.54],
    [0, 0, 0],
  ];
  for (const ref of [chest, leg, burst]) {
    // Wzorzec opisuje same sprężyny; zgarbienie po serii ma osobny test niżej.
    const rows = await withoutSlump(() =>
      reactionRows(
        id,
        ref === burst ? 6 : 1,
        false,
        0.18,
        ref === leg ? 'hit-leg-l' : 'idle',
      ),
    );
    const error = Math.max(
      ...ref.flatMap((expected, i) => {
        const r = rows[i * 6 + 5]!;
        return [r.torso, r.head, r.arm].map((v, j) =>
          Math.abs(v - expected[j]!),
        );
      }),
    );
    console.log('A9 diff', id, error);
    expect(error).toBeLessThanOrEqual(1);
  }
});
async function withoutSlump<T>(run: () => Promise<T>) {
  const { slump } = tuning.enemies.enemyMotions;
  const saved = { ...slump };
  Object.assign(slump, { torsoDeg: 0, headDeg: 0, armDeg: 0, dropM: 0 });
  try {
    return await run();
  } finally {
    Object.assign(slump, saved);
  }
}
it.each([
  ['assaulter', 1],
  ['securityChief', tuning.enemies.enemyMotions.bossFlinch],
] as const)('%s garbi się dopiero po serii trafień', async (id, weight) => {
  const { slump, flinchSettleS } = tuning.enemies.enemyMotions;
  const side = id === 'assaulter' ? 0.18 : -0.18;
  const burst = await reactionRows(id, 6, false, side);
  const plain = await withoutSlump(() => reactionRows(id, 6, false, side));
  const single = await reactionRows(id, 1, false, side);
  const last = 60;
  // Odrzuty w serii zostają bez zmian.
  for (let i = 0; i < last + Math.floor(slump.delayS * 120) - 1; i++)
    expect(burst[i]!.torso).toBeCloseTo(plain[i]!.torso, 5);
  // Po ustaniu sprężyn sylwetka nadal jest pochylona do przodu, po czym wraca.
  const settled = last + Math.ceil(flinchSettleS * 120);
  const after = burst[settled]!;
  expect(plain[settled]!.torso).toBeLessThan(0.1);
  expect(after.torso).toBeGreaterThan(slump.torsoDeg * weight * 0.6);
  expect(after.torso).toBeLessThanOrEqual(slump.torsoDeg * weight + 0.1);
  expect(after.pitch).toBeLessThan(0);
  expect(burst.at(-1)!.torso).toBeLessThan(after.torso);
  // Pojedyncze trafienie nie zgina.
  expect(single[48]!.torso).toBeLessThan(0.1);
});
it('celowanie prostuje zgarbionego płynnie, a obciążenie z serii nie zostaje', async () => {
  const { slump, flinchSettleS } = tuning.enemies.enemyMotions;
  const a = await take('gunner', 'idle');
  const b = await take('gunner', 'idle');
  const hit = () =>
    a.bus.emit('damage_dealt', {
      source: null,
      target: 1,
      amount: 25,
      knockback: 0,
      killed: false,
      tags: ['#gun'],
      point: { x: 0.18, y: a.def.body!.centerY, z: 0 },
      dir: { x: 0, y: 0, z: -1 },
      headshot: false,
    });
  const lean = () =>
    a
      .bone('spine003')
      .getWorldQuaternion(new Quaternion())
      .angleTo(b.bone('spine003').getWorldQuaternion(new Quaternion())) / rad;
  try {
    const step = () => {
      for (const v of [a, b]) {
        v.track.enemy.current.stateTimeS += 1 / 120;
        v.draw(1 / 120);
      }
      return lean();
    };
    for (let i = 0; i < 72; i++) {
      if (i % 12 === 0) hit();
      step();
    }
    let before = 0;
    for (let i = 0; i < Math.ceil(flinchSettleS * 120); i++) before = step();
    expect(before).toBeGreaterThan(5);
    for (const v of [a, b])
      Object.assign(v.track.enemy.current, { state: 'aim', stateTimeS: 0 });
    let jump = 0;
    for (let i = 0; i < Math.ceil(slump.breakS * 120) + 1; i++) {
      const now = step();
      jump = Math.max(jump, Math.abs(now - before));
      before = now;
    }
    expect(jump).toBeLessThan((slump.torsoDeg / (slump.breakS * 120)) * 2);
    expect(before).toBeLessThan(0.1);
  } finally {
    a.view.dispose();
    b.view.dispose();
  }
});
it.each(['shielder', 'carapace'])(
  '%s unosi pałkę nad hełm i uderza obok tarczy',
  async (id) => {
    const a = await take(id, 'melee-2');
    const tip = () => a.find('baton_tip').getWorldPosition(new Vector3());
    let raised = -Infinity;
    let covered = 0;
    try {
      a.track.advance(a.track.length, () => {
        a.draw();
        const { state, stateTimeS } = a.track.enemy.current;
        if (state === 'telegraph' && stateTimeS > a.def.telegraphS! * 0.6)
          raised = Math.max(raised, tip().y - a.pos('head').y);
        // Po trafieniu czubek jest przed tarczą albo z jej boku, a nie za nią.
        if (state !== 'recovery' || stateTimeS > 0.15) return;
        const p = a.find('shield').worldToLocal(tip());
        const { x, y, z } = a.def.animation!.shieldSizeM!;
        if (Math.abs(p.x) < x / 3 && Math.abs(p.y) < y / 2 && p.z < z / 2)
          covered++;
      });
      expect(raised).toBeGreaterThan(0.6);
      expect(covered).toBe(0);
    } finally {
      a.view.dispose();
    }
  },
);
function range(value: number, min: number, max: number) {
  expect(value).toBeGreaterThanOrEqual(min);
  expect(value).toBeLessThanOrEqual(max);
}
it.each([
  ['colossus', 0.55],
  ['crusher', 1],
] as const)('A9 %s zachowuje wagę reakcji A8', async (id, weight) => {
  const rows = await reactionRows(id, 1, false, 0);
  const head = peakOf(rows, 'head');
  const torso = peakOf(rows, 'torso');
  console.log('A9 heavy', id, head, torso);
  expect(head).toBeCloseTo(38 * weight, 1);
  expect(torso).toBeCloseTo(32 * weight, 1);
});
it.each(['securityChief', 'orbisDirector', 'paragon', 'lind'])(
  'A9 boss %s',
  async (id) => {
    const single = await reactionRows(id);
    const burst = await reactionRows(id, 6, false, -0.18);
    const dip = (key: keyof Row) => {
      const peaks = Array.from({ length: 6 }, (_, i) =>
        peakOf(burst.slice(i * 12, i * 12 + 12), key),
      );
      const indices = peaks.map((v, i) =>
        burst.findIndex((r, k) => k >= i * 12 && r[key] === v),
      );
      return Math.min(
        ...indices
          .slice(1)
          .map(
            (end, i) =>
              1 -
              Math.min(...burst.slice(indices[i], end).map((r) => r[key])) /
                Math.min(peaks[i]!, peaks[i + 1]!),
          ),
      );
    };
    const metrics = [
      peakOf(single, 'head'),
      peakOf(single, 'torso'),
      peakOf(single, 'arm'),
      peakOf(single, 'footL'),
      peakOf(single, 'footR'),
      dip('head'),
      dip('torso'),
      dip('arm'),
      peakOf(burst, 'torso'),
      peakOf(burst, 'tip'),
      peakOf(burst, 'footL'),
      peakOf(burst, 'footR'),
      single.reduce(
        (last, r, i) =>
          Math.max(r.head, r.arm, r.torso) > 0.1 ? (i + 2) / 120 : last,
        0,
      ),
    ];
    console.log('A9 boss', id, metrics.map((x) => +x.toFixed(5)).join(' '));
    range(peakOf(single, 'head'), 28, 38);
    range(peakOf(single, 'torso'), 17, 25);
    range(peakOf(single, 'arm'), 27, 38);
    expectCatchStep(single, catchStep.bossScale);
    expectCatchStep(burst, catchStep.bossScale);
    for (const key of ['head', 'torso', 'arm'] as const) {
      expect(peakOf(single.slice(47), key)).toBeLessThan(0.1);
      expect(dip(key)).toBeGreaterThanOrEqual(0.25);
    }
    expect(peakOf(burst, 'torso')).toBeLessThanOrEqual(28);
    expect(peakOf(burst, 'tip')).toBeLessThanOrEqual(0.35);
    const attack = previewCases(enemyDefinitions.get(id)!).find((c) =>
      c.phases.some((p) => p.attack),
    )!;
    const rows = await reactionRows(id, 1, false, -0.18, attack.id);
    const telegraph = peakOf(rows.slice(0, 18), 'head');
    const swing = peakOf(rows.slice(18), 'tip');
    console.log('A9 attack', id, attack.id, telegraph, swing);
    expect(telegraph).toBeGreaterThanOrEqual(5);
    expect(swing).toBeLessThan(0.00001);
    expect(peakOf(rows.slice(18), 'head')).toBeLessThan(0.1);
  },
);
it.each([
  ['gunner', 'idle'],
  ['assaulter', 'idle'],
  ['gunner', 'aim'],
  ['sniper', 'idle'],
] as const)('A9 głowa %s %s', async (id, name) => {
  const rows = await reactionRows(id, 1, true, 0, name);
  const peak = peakOf(rows, 'pitch');
  const metrics = [
    peak,
    rows.findIndex((r) => r.pitch === peak) + 1,
    rows.findIndex((r) => r.torso > 0.1) + 1,
    peakOf(rows, 'torso'),
    Math.min(...rows.map((r) => r.pitch)),
    peakOf(rows, 'drop'),
    peakOf(rows, 'hand'),
    peakOf(rows, 'footL'),
    peakOf(rows, 'footR'),
  ];
  console.log('A9 head', id, name, metrics.map((x) => +x.toFixed(5)).join(' '));
  range(peak, 32, 40);
  expect(rows.findIndex((r) => r.pitch === peak) + 1).toBeLessThanOrEqual(6);
  expect(
    rows.findIndex((r) => r.torso > 0.1) - rows.findIndex((r) => r.pitch > 0.1),
  ).toBeGreaterThanOrEqual(4);
  range(peakOf(rows, 'torso'), 20, 30);
  range(-Math.min(...rows.map((r) => r.pitch)), 3, 8);
  expect(
    rows.filter((r, i) => r.pitch < -0.1 && rows[i - 1]!.pitch >= -0.1),
  ).toHaveLength(1);
  range(peakOf(rows, 'drop'), 0.08, 0.18);
  range(peakOf(rows, 'hand'), 0.08, 0.17);
  // Celujący strzelec nie gubi pozycji; pozostali łapią równowagę.
  if (name === 'aim')
    expect(Math.max(peakOf(rows, 'footL'), peakOf(rows, 'footR'))).toBeLessThan(
      0.01,
    );
  else expectCatchStep(rows, 1);
});
it('A9 ograniczenie ruchu skaluje oba nowe rodzaje reakcji', async () => {
  const settings = { ...save.loadSettings(), reduceMotion: true };
  const spy = vi.spyOn(save, 'loadSettings').mockReturnValue(settings);
  try {
    const head = peakOf(await reactionRows('gunner', 1, true, 0), 'pitch');
    const boss = peakOf(await reactionRows('securityChief'), 'head');
    console.log('A9 reduced', head, boss);
    expect(head).toBeCloseTo(36 * 0.45, 1);
    expect(boss).toBeCloseTo(35.11 * 0.45, 1);
  } finally {
    spy.mockRestore();
  }
});
it.each(['gunner', 'assaulter'])(
  'A7 %s, pełny cykl biegu GLB w skali 1',
  async (id) => {
    const ready = await take(id, 'idle');
    ready.track.enemy.current.state = 'chase';
    ready.draw();
    const standing = ready.pos('hips').y;
    ready.view.dispose();
    for (const speed of [3.4, 4, 4.8, 5.5]) {
      const { track, draw, view, pos, bone, def } = await take(
        id,
        'run-f',
        speed,
      );
      try {
        const soles = [shoeHeight(view, 'L'), shoeHeight(view, 'R')];
        const hz = speed / stepStride(def, 1, 0);
        const n = 1000,
          dt = 1 / (n * hz);
        const s = track.enemy.current;
        const yaw = (name: string) => {
          const dir = new Vector3(1, 0, 0).transformDirection(
            bone(name).matrixWorld,
          );
          return Math.atan2(-dir.z, dir.x) / rad;
        };
        let lowest = Infinity,
          highest = 0,
          lowPhase = 0,
          spread = 0,
          air = 0,
          minSole = Infinity,
          minKnee = Infinity,
          reach = 0,
          slip = 0,
          landing = 0,
          shin = 0,
          contacts = 0,
          ankle = 0,
          thigh = 0,
          twist = 0,
          counter = 0;
        const prev = [new Vector3(), new Vector3()];
        const paths = [0, 0];
        // Pierwsza próbka w środku lotu. Żaden podpór nie przecina końca pomiaru.
        for (let i = 0; i < n; i++) {
          const phase = i / n + 0.25;
          s.position.z = s.distance =
            (speed * (phase + gait.jogMidstance)) / hz;
          s.stateTimeS = i * dt;
          advanceGait(def, s, s);
          draw(dt);
          const hips = pos('hips'),
            left = pos('footL'),
            right = pos('footR');
          const a = soles[0]!()!,
            b = soles[1]!()!;
          minSole = Math.min(minSole, a, b);
          if (hips.y < lowest) {
            lowest = hips.y;
            lowPhase = phase;
          }
          highest = Math.max(highest, hips.y);
          const gap = Math.abs(left.z - right.z);
          if (gap > spread) {
            spread = gap;
            air = Math.min(a, b);
          }
          const pelvis = yaw('hips'),
            chest = yaw('spine003');
          if (Math.abs(pelvis) > twist) {
            twist = Math.abs(pelvis);
            counter = -Math.sign(pelvis) * chest;
          }
          for (const [k, side] of ['L', 'R'].entries()) {
            const foot = k ? right : left,
              knee = pos('shin' + side),
              hip = pos('thigh' + side);
            const last = prev[k]!;
            minKnee = Math.min(minKnee, knee.y);
            reach = Math.max(reach, hip.distanceTo(foot));
            ankle = Math.max(ankle, foot.y);
            thigh = Math.max(
              thigh,
              Math.atan2(knee.z - hip.z, hip.y - knee.y) / rad,
            );
            if ((k ? b : a) > 0.003) {
              last.setScalar(0);
              continue;
            }
            contacts++;
            if (!last.y) {
              paths[k] = 0;
              landing = Math.max(landing, foot.z - hips.z);
              shin = Math.max(
                shin,
                Math.atan2(
                  Math.hypot(foot.x - knee.x, foot.z - knee.z),
                  knee.y - foot.y,
                ) / rad,
              );
            } else {
              paths[k]! += Math.hypot(foot.z - last.z, foot.x - last.x);
              slip = Math.max(slip, paths[k]!);
            }
            last.copy(foot);
          }
        }
        const support = contacts / (2 * n),
          bob = highest - lowest;
        console.log(id, speed, {
          standing,
          hz,
          support,
          slip,
          landing,
          shin,
          ankle,
          thigh,
          spread,
          air,
          lowest,
          bob,
          lowPhase,
          twist,
          counter,
          minSole,
          minKnee,
          reach,
        });
        expect(hz * 2).toBeGreaterThanOrEqual(2.6);
        expect(hz * 2).toBeLessThanOrEqual(3.1);
        expect(support).toBeGreaterThanOrEqual(0.28);
        expect(support).toBeLessThanOrEqual(0.37);
        expect(slip).toBeLessThanOrEqual(0.01);
        expect(landing).toBeLessThanOrEqual(0.38);
        expect(shin).toBeLessThanOrEqual(20);
        expect(ankle).toBeGreaterThanOrEqual(0.38);
        expect(thigh).toBeGreaterThanOrEqual(45);
        expect(spread).toBeGreaterThanOrEqual(0.75);
        expect(spread).toBeLessThanOrEqual(1.05);
        expect(air).toBeGreaterThanOrEqual(0.06);
        expect(standing - lowest).toBeLessThanOrEqual(0.06);
        expect(bob).toBeGreaterThanOrEqual(0.04);
        expect(bob).toBeLessThanOrEqual(0.07);
        expect(lowPhase * 2).toBeCloseTo(Math.round(lowPhase * 2), 1);
        expect(twist).toBeGreaterThanOrEqual(6);
        expect(twist).toBeLessThanOrEqual(10);
        expect(counter).toBeGreaterThan(0);
        expect(minSole).toBeGreaterThanOrEqual(0);
        expect(minKnee).toBeGreaterThanOrEqual(0);
        expect(reach).toBeLessThanOrEqual(
          gait.legLengthM * gait.reachFraction + 1e-6,
        );
      } finally {
        view.dispose();
      }
    }
  },
);
it.each(['executor', 'colossus', 'tunnelRat', 'securityChief', 'paragon'])(
  '%s: miednica nie skacze przy oderwaniu i lądowaniu stopy',
  async (id) => {
    for (const name of ['run-f', 'run-b', 'run-l', 'walk-diag', 'walk-l']) {
      const { track, draw, view, pos, bone } = await take(id, name);
      const scale = bone('hips').getWorldScale(new Vector3()).y;
      let last: number | undefined;
      let worst = 0;
      let at = 0;
      track.advance(track.length, () => {
        draw();
        const y = pos('hips').y / scale;
        if (
          track.frame > 30 &&
          last !== undefined &&
          Math.abs(y - last) > worst
        ) {
          worst = Math.abs(y - last);
          at = track.frame;
        }
        last = y;
      });
      view.dispose();
      expect.soft(worst, `${name}, klatka ${at}`).toBeLessThan(0.065);
    }
  },
);

it.each([
  'assaulter',
  'gunner',
  'executor',
  'colossus',
  'tunnelRat',
  'securityChief',
  'paragon',
  'orbisDirector',
])(
  '%s: strefy trafień leżą na modelu w staniu, chodzie i biegu',
  async (id) => {
    for (const name of ['idle', 'walk-f', 'run-f']) {
      const { track, draw, view, bone, pos, def } = await take(id, name);
      const size = bone('hips').getWorldScale(new Vector3()).y;
      const scale = def.boss?.modelScale ?? def.modelScale ?? 1;
      const worst = { głowa: 0, klatka: 0, miednica: 0, stopa: 0 };
      track.advance(track.length, () => {
        draw();
        if (track.frame < 40) return;
        const b = track.enemy.current;
        const frame = sampleHitboxPose(def, b)!;
        const check = (zone: keyof typeof worst, i: number, at: Vector3) => {
          const p = hitboxPoint(frame, i, scale, b.bodyYaw ?? b.yaw, 0);
          at.sub(view.root.position);
          worst[zone] = Math.max(
            worst[zone],
            Math.hypot(at.x - p.x, at.y - p.y, at.z - p.z) / size,
          );
        };
        check(
          'głowa',
          0,
          new Vector3(0, 0.11, 0).applyMatrix4(bone('head').matrixWorld),
        );
        check('klatka', 6, pos('spine003'));
        check('miednica', 12, pos('hips'));
        check('stopa', 33, pos('footL'));
      });
      view.dispose();
      expect.soft(worst.głowa, name + ' głowa').toBeLessThan(0.16);
      expect.soft(worst.klatka, name + ' klatka').toBeLessThan(0.08);
      expect.soft(worst.miednica, name + ' miednica').toBeLessThan(0.02);
      expect.soft(worst.stopa, name + ' stopa').toBeLessThan(0.03);
    }
  },
);

it.each(['paragon', 'securityChief', 'orbisDirector', 'warden', 'lind'])(
  '%s: ruszanie, zatrzymanie i obrót w miejscu bez przeskoku',
  async (id) => {
    for (const name of ['start-stop', 'turn-90']) {
      const { track, draw, view, pos, bone } = await take(id, name);
      const size = bone('hips').getWorldScale(new Vector3()).y;
      const last = new Map<string, Vector3>();
      const worst: Record<string, number> = { hips: 0, head: 0, foot: 0 };
      track.advance(track.length, () => {
        draw();
        for (const part of ['hips', 'head', 'footL', 'footR']) {
          const at = pos(part);
          const before = last.get(part);
          const key = part.slice(0, 4);
          if (before && track.frame > 5)
            worst[key] = Math.max(worst[key]!, at.distanceTo(before) / size);
          last.set(part, at);
        }
      });
      view.dispose();
      expect.soft(worst.hips, name + ' biodra').toBeLessThan(0.05);
      expect.soft(worst.head, name + ' głowa').toBeLessThan(0.05);
      expect.soft(worst.foot, name + ' stopa').toBeLessThan(0.12);
    }
  },
);

it('A7 styczne podporu i ciągłość fazy od chodu do biegu', () => {
  const def = enemyDefinitions.get('gunner')!;
  const m = new Motion();
  let distance = 0;
  for (let i = 0; i <= 120; i++) {
    const speed = def.moveSpeed * (0.5 + i / 240);
    const before = m.phase;
    distance += speed * SIM_DT;
    m.update(def, SIM_DT, 0, 0, 1, speed, distance);
    expect((m.phase - before + 1) % 1).toBeCloseTo(
      (speed * SIM_DT) / m.stride,
      8,
    );
  }
  for (const jog of [0.25, 0.5, 1]) {
    const half = 0.5 / ((1 - jog) / gait.walkContact + jog / gait.jogContact);
    for (const p of [half, 1 - half])
      for (const h of [-1e-8, 1e-8]) {
        const sample = (x: number) =>
          footTravel(x, footSwing(x, jog), false, 3);
        expect((sample(p + h) - sample(p)) / h).toBeCloseTo(-1, 4);
        expect(swingHeight(footSwing(p + h, jog), false) / h).toBeCloseTo(0, 4);
      }
  }
});
it('A7 opóźnienie głowy, kierunek, ugięcie nogi i stabilne podparcie', async () => {
  for (const id of ['assaulter', 'gunner', 'colossus', 'securityChief']) {
    for (const [name, damage, x, y] of [
      ['weak', 1, 0, 1.3],
      ['chest', 25, 0, 1.3],
      ['pistol', pistol.damage, 0, 1.3],
      ['leg', 25, 0.15, 0.45],
      ['shoulder', 25, 0.35, 1.3],
    ] as const) {
      const injured = await take(id, 'idle'),
        base = await take(id, 'idle');
      const { view, bone, pos, draw, bus, track } = injured;
      const diff = (n: string) => pos(n).sub(base.pos(n));
      const angle = (n: string) =>
        bone(n)
          .getWorldQuaternion(new Quaternion())
          .angleTo(base.bone(n).getWorldQuaternion(new Quaternion())) / rad;
      // Skrócenie nogi względem tej samej pozy bez trafienia, bo warta sama przenosi ciężar.
      const knee = (side: string) =>
        pos('thigh' + side).distanceTo(pos('foot' + side)) -
        base.pos('thigh' + side).distanceTo(base.pos('foot' + side));
      draw();
      base.draw();
      bus.emit('damage_dealt', {
        target: 1,
        source: null,
        amount: damage,
        point: { x, y: y < 1 ? y : injured.def.body!.centerY, z: 0 },
        dir: { x: 0, y: 0, z: -1 },
        tags: ['#gun'],
        killed: false,
        knockback: 0,
      });
      const rows: number[][] = [];
      for (let i = 1; i <= 78; i++) {
        track.enemy.current.stateTimeS = base.track.enemy.current.stateTimeS =
          i / 120;
        draw(1 / 120);
        base.draw(1 / 120);
        const hip = diff('hips');
        rows.push([
          angle('spine003'),
          angle('head'),
          bone('upper_armL').quaternion.angleTo(
            base.bone('upper_armL').quaternion,
          ) / rad,
          -hip.z,
          -hip.y,
          diff('footL').length(),
          diff('footR').length(),
          angle('hips'),
          knee('R') - knee('L'),
        ]);
      }
      const max = rows[0]!.map((_, k) => Math.max(...rows.map((r) => r[k]!)));
      const heavy = !!injured.def.boss || id === 'colossus';
      const boss = id === 'securityChief' && name !== 'leg';
      const weight = boss ? 0.66 : heavy ? 0.55 : 1;
      const peak = rows.findIndex((r) => r[0] === max[0]) + 1;
      expect(peak / 120).toBeGreaterThanOrEqual(0.04);
      expect(peak / 120).toBeLessThanOrEqual(0.07);
      expect(rows.findIndex((r) => r[1] === max[1]) + 1 - peak).toBe(4);
      expect(max[0]).toBeGreaterThanOrEqual(heavy ? 6 : 10);
      const reach =
        catchStep.reachM *
        (injured.def.boss
          ? catchStep.bossScale
          : heavy
            ? catchStep.heavyScale
            : 1);
      const [planted, stepping] = [max[5]!, max[6]!].sort((a, b) => a - b);
      expect(planted).toBeLessThan(0.001);
      if (name === 'weak') expect(stepping).toBeLessThan(0.001);
      else {
        expect(stepping).toBeGreaterThan(reach * 0.95);
        expect(Math.max(rows.at(-1)![5]!, rows.at(-1)![6]!)).toBeLessThan(
          0.001,
        );
      }
      if (name === 'leg') {
        expect(max[7]).toBeCloseTo(weight * 10, 1);
        expect(max[8]).toBeGreaterThan(0);
      } else if (name !== 'weak') {
        expect(max[0]).toBeCloseTo(32 * weight, 1);
        expect(max[1]).toBeCloseTo(38 * weight * (boss ? 1.4 : 1), 1);
        // Biodra: pchnięcie sprężyny, a potem przejście za krokiem.
        range(
          max[3]!,
          0.09 * weight,
          0.09 * weight + catchStep.hipShare * reach,
        );
        expect(max[4]).toBeCloseTo(0.08 * weight, 3);
        if (name === 'shoulder')
          expect(max[2]).toBeCloseTo(32 * weight * (boss ? 1.25 : 1), 1);
      }
      expect(rows.at(-1)![0]).toBeLessThan(0.01);
      view.dispose();
      base.view.dispose();
    }
  }
});

it('wiązka', async () => {
  const { view, draw, track, pos } = await take(
    'helixMedic',
    'support-channel',
  );
  const beams = view.root.children.filter((node) => node.name === 'healRay');
  expect(beams).toHaveLength(2);
  for (const [i, beam] of beams.entries()) {
    if (!(
      beam instanceof Mesh &&
      beam.geometry instanceof CylinderGeometry &&
      beam.material instanceof MeshBasicMaterial
    ))
      throw Error('Brak warstwy wiązki');
    expect(beam.geometry.parameters.radiusBottom).toBe(0.26);
    expect(beam.geometry.parameters.radiusTop).toBe(1);
    expect(beam.material.opacity).toBeCloseTo((i ? 0.95 : 0.85) * 0.58);
  }
  let error = 0,
    distance = 0,
    frames = 0;
  track.advance(track.length, () => {
    draw();
    const target = track.enemy.current.healBeam;
    if (!target) return;
    frames++;
    for (const [index, beam] of beams.entries()) {
      expect(beam.scale.x).toBeGreaterThanOrEqual((index ? 0.04 : 0.1) * 0.38);
      expect(beam.scale.x).toBeLessThanOrEqual((index ? 0.056 : 0.15) * 0.38);
      const from = beam.localToWorld(new Vector3(0, -0.5, 0));
      const end = beam.localToWorld(new Vector3(0, 0.5, 0));
      error = Math.max(error, from.distanceTo(pos('handR')));
      distance = Math.max(distance, end.distanceTo(target.to));
      expect(target.to).toEqual({ x: 1.5, y: 1.2, z: 4 });
    }
  });
  console.log(frames, error, distance);
  expect(frames).toBe(120);
  expect(error).toBeLessThan(0.05);
  expect(distance).toBeLessThan(0.001);
  view.dispose();
});

it('A7 jedno przeregulowanie i kumulacja serii', () => {
  const s = new FlinchSprings();
  const hit = () => s.hit(-1, 0, 0, 25, 0, false, false, false);
  hit();
  const angles = [];
  for (let i = 0; i < 60; i++) {
    s.step(1 / 120);
    angles.push(-s.x[0]! / rad);
  }
  const over = Math.min(...angles);
  expect(over).toBeLessThan(0);
  expect(over).toBeGreaterThan(-4);
  expect(angles.slice(angles.indexOf(over)).every((a) => a <= 0)).toBe(true);
  let burst = 0;
  for (let i = 0; i < 60; i++) {
    if (i % 10 === 0) hit();
    s.step(1 / 120);
    burst = Math.max(burst, -s.x[0]! / rad);
  }
  console.log({ over, burst });
  expect(burst).toBeGreaterThan(32);
  expect(burst).toBeLessThanOrEqual(38);
});
it('A7 trafienie przed kontaktem zachowuje pozycję broni', async () => {
  const a = await take('assaulter', 'melee-1'),
    b = await take('assaulter', 'melee-1');
  const tip = (f: typeof a) =>
    f.find('baton_tip').getWorldPosition(new Vector3());
  let error = 0,
    impact = 0;
  a.track.advance(a.track.length, () => {
    b.track.advance(1);
    const s = a.track.enemy.current;
    if (s.state === 'swing' && s.stateTimeS === 0)
      a.bus.emit('damage_dealt', {
        target: 1,
        source: null,
        amount: 25,
        point: { x: -0.3, y: 1.3, z: 0 },
        dir: { x: 0, y: 0, z: -1 },
        tags: ['#gun'],
        killed: false,
        knockback: 0,
      });
    a.draw();
    b.draw();
    if (s.state === 'swing') error = Math.max(error, tip(a).distanceTo(tip(b)));
    if (s.state === 'recovery' && s.stateTimeS === 0)
      impact = tip(a).distanceTo(tip(b));
  });
  a.view.dispose();
  b.view.dispose();
  console.log({ error, impact });
  expect(error).toBeGreaterThan(0.01);
  expect(impact).toBeLessThanOrEqual(0.03);
});
it.each(['assaulter', 'gunner', 'crusher'])(
  'A7 %s warta, zauważenie, gotowość w grze i podglądzie',
  (id) => {
    const def = enemyDefinitions.get(id)!,
      sample = new MotionSample();
    const track = animationTrack(def, 'alert');
    const prefix =
      id === 'gunner' ? 'Rifle' : id === 'crusher' ? 'Hammer' : 'Melee';
    const clip = () => sample.select(def, track.enemy.current);
    const watch = tuning.enemies.enemyMotions.alertWatchS;
    const duration = metadata[`${prefix}_Alert` as const].durationS;
    track.advance(Math.round(watch / SIM_DT) - 1);
    expect(clip()).toBe(prefix + '_Idle_Loop');
    track.advance(1);
    expect(clip()).toBe(prefix + '_Alert');
    expect(sample.time).toBe(0);
    track.advance(Math.ceil(duration / SIM_DT) - 1);
    expect(clip()).toBe(prefix + '_Alert');
    track.advance(1);
    expect(clip()).toBe(prefix + '_Ready_Loop');
    const { enemy } = animationTrack(def, 'idle');
    const perception = { state: 'unaware', seesTarget: false };
    Object.assign(enemy, { perception });
    const watcher = watchMotions(enemy);
    watcher.sync(watch);
    expect(sample.select(def, enemy.current)).toBe(prefix + '_Idle_Loop');
    perception.state = 'alerted';
    perception.seesTarget = true;
    watcher.sync(SIM_DT);
    expect(sample.select(def, enemy.current)).toBe(prefix + '_Alert');
    expect(sample.time).toBe(0);
    watcher.sync(duration);
    expect(sample.select(def, enemy.current)).toBe(prefix + '_Ready_Loop');
    perception.seesTarget = false;
    watcher.sync(tuning.enemies.enemyMotions.alertIntervalS);
    perception.seesTarget = true;
    watcher.sync(SIM_DT);
    expect(sample.select(def, enemy.current)).toBe(prefix + '_Alert');
    // Z gotowości młot jest już uniesiony, więc gest zaczyna się od zrzutu w chwyt.
    expect(sample.time).toBe(id === 'crusher' ? 0.24 : 0.09);
    watcher.dispose();
    const run = animationTrack(def, id === 'gunner' ? 'run-rifle' : 'run');
    expect(run.length).toBe(120);
    run.advance(119);
    expect(run.enemy.current.position.z).toBeCloseTo(
      (def.moveSpeed * 119) / 60,
    );
  },
);
it.each([
  ['shielder', 0.18],
  ['carapace', 0.18],
] as const)(
  '%s trzyma tarczę przy dłoni przez całe combo',
  async (id, limit) => {
    const { track, draw, view, find, pos } = await take(id, 'melee-combo');
    draw();
    const shield = find('shield');
    const inverse = shield.matrixWorld.clone().invert();
    const box = new Box3();
    shield.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.geometry.computeBoundingBox();
      box.union(
        node.geometry
          .boundingBox!.clone()
          .applyMatrix4(inverse.clone().multiply(node.matrixWorld)),
      );
    });
    let gap = 0;
    track.advance(track.length, () => {
      draw();
      gap = Math.max(
        gap,
        box.distanceToPoint(shield.worldToLocal(pos('handL'))),
      );
    });
    view.dispose();
    expect(gap).toBeLessThan(limit);
  },
);
it.each([
  ['rocketeer', true],
  ['sniper', true],
  ['gunner', false],
] as const)('%s: półkrok w tył po ciężkim strzale (%s)', async (id, heavy) => {
  const { track, draw, view, pos } = await take(id, 'aim-fire-reload');
  const rest = [new Vector3(), new Vector3()];
  let travel = [0, 0],
    back = 0,
    low = Infinity;
  track.advance(track.length, () => {
    draw();
    const feet = [pos('footL'), pos('footR')];
    if (track.enemy.current.state === 'aim') {
      rest.forEach((p, i) => p.copy(feet[i]!));
      travel = [0, 0];
    }
    feet.forEach((p, i) => {
      if (rest[i]!.lengthSq() === 0) return;
      travel[i] = Math.max(travel[i]!, p.distanceTo(rest[i]!));
      back = Math.max(back, rest[i]!.z - p.z);
      low = Math.min(low, p.y);
    });
  });
  view.dispose();
  travel.sort((a, b) => a - b);
  expect(travel[0]).toBeLessThan(0.01);
  expect(low).toBeGreaterThan(0.09);
  if (heavy) expect(back).toBeGreaterThan(catchStep.reachM * 0.5);
  else expect(travel[1]).toBeLessThan(0.01);
});
// Snajper i Sieciarz celują z policzkiem na kolbie, stąd niższy próg.
it.each([
  ['rocketeer', 0.1],
  ['grenadier', 0.1],
  ['mortarman', 0.1],
  ['netter', 0.05],
  ['sniper', 0.05],
] as const)(
  '%s nie wbija broni w twarz przy odrzucie i ładowaniu',
  async (id, limit) => {
    const def = { ...enemyDefinitions.get(id)! };
    await prepareEnemyView(def);
    const bus = new EventBus();
    const track = animationTrack(def, 'aim-fire-reload', bus);
    const view = createEnemyView(track.enemy, true, bus);
    await Promise.resolve();
    const head = view.root.getObjectByName('DEF-head')!;
    const skin = view.root.getObjectByName('armored_body')!;
    const weapon = view.root.getObjectByName('rifle')!;
    const points = (root: Object3D) => {
      const found: { mesh: Mesh; local: Vector3[] }[] = [];
      root.traverse((node) => {
        if (!(node instanceof Mesh) || node instanceof SkinnedMesh) return;
        const position = node.geometry.getAttribute('position');
        const local = Array.from({ length: position.count }, (_, i) =>
          new Vector3().fromBufferAttribute(position, i),
        );
        found.push({ mesh: node, local });
      });
      return found;
    };
    const helmet = points(head);
    const gun = points(weapon);
    const center = new Vector3();
    const p = new Vector3();
    let closest = Infinity;
    let at = 0;
    track.advance(track.length, () => {
      view.render(1, SIM_DT);
      Reflect.apply(skin.onBeforeRender, skin, []);
      view.root.updateMatrixWorld(true);
      const { state } = track.enemy.current;
      if (track.frame % 3 || (state !== 'burst' && state !== 'cooldown'))
        return;
      let count = 0;
      center.setScalar(0);
      for (const { mesh, local } of helmet)
        for (const v of local) {
          center.add(p.copy(v).applyMatrix4(mesh.matrixWorld));
          count++;
        }
      center.divideScalar(count);
      for (const { mesh, local } of gun)
        for (const v of local) {
          const gap = p
            .copy(v)
            .applyMatrix4(mesh.matrixWorld)
            .distanceTo(center);
          if (gap < closest) {
            closest = gap;
            at = track.frame * SIM_DT;
          }
        }
    });
    view.dispose();
    expect(closest, `${id} ${at.toFixed(2)} s`).toBeGreaterThan(limit);
  },
);

it('A7 Rakietnik kończy odrzut i przeładowuje w oknie odnowienia', async () => {
  const { track, draw, view, def } = await take('rocketeer', 'aim-fire-reload');
  const sample = new MotionSample(),
    clips = new Set<string>();
  let frames = 0;
  track.advance(track.length, () => {
    draw();
    const s = track.enemy.current;
    if (s.state !== 'cooldown') return;
    const name = sample.select(def, s)!;
    clips.add(name);
    if (name === reloadClip(def)) frames++;
  });
  view.dispose();
  expect([...clips]).toEqual([
    'Launcher_Fire',
    reloadClip(def),
    'Rifle_Ready_Loop',
  ]);
  expect(frames * SIM_DT).toBeGreaterThanOrEqual(
    metadata[reloadClip(def)].durationS - SIM_DT,
  );
  expect(reloadClip(def, new Map())).toBe('Rifle_Reload');
});
it('A7 lufa w biegu', async () => {
  for (const speed of [3.4, 4, 4.8, 5.5]) {
    const { track, draw, view, find } = await take(
      'gunner',
      'run-rifle',
      speed,
    );
    let error = 0;
    track.advance(119, () => {
      track.enemy.current.state = 'aim';
      track.enemy.current.stateTimeS = track.frame * SIM_DT;
      draw();
      if (track.frame < 30) return;
      const axis = new Vector3(0, 0, 1).transformDirection(
        find('rifle').matrixWorld,
      );
      error = Math.max(error, Math.acos(Math.min(1, axis.z)) / rad);
    });
    view.dispose();
    console.log('błąd lufy', speed, error);
    expect(error).toBeLessThan(0.01);
  }
});

it.each(['gunner', 'assaulter'])(
  'A7 %s, ruszenie i zatrzymanie',
  async (id) => {
    const { track, draw, view, pos, def } = await take(id, 'start-stop');
    const soles = ['L', 'R'].map((s) => shoeHeight(view, s)),
      prev = [new Vector3(), new Vector3()];
    let start = 0,
      stop = 0,
      jump = 0,
      low = Infinity;
    const last = [new Vector3(), new Vector3()];
    const next = () => {
      const s = track.enemy.current;
      if (s.speed) {
        s.speed = def.moveSpeed;
        s.distance = track.enemy.previous.distance + s.speed * SIM_DT;
        s.position.z = s.distance;
        advanceGait(def, track.enemy.previous, s);
      }
      draw();
      for (const [i, side] of ['L', 'R'].entries()) {
        const p = pos('foot' + side);
        const height = soles[i]!()!;
        low = Math.min(low, height);
        if (track.frame) jump = Math.max(jump, last[i]!.distanceTo(p));
        last[i]!.copy(p);
        if (height < 0.003) {
          if (prev[i]!.y) {
            const step = Math.hypot(p.z - prev[i]!.z, p.x - prev[i]!.x);
            if (track.frame >= 30 && track.frame < 55) start += step;
            if (track.frame >= 80) stop += step;
          }
          prev[i]!.copy(p);
        } else prev[i]!.setScalar(0);
      }
    };
    next();
    track.advance(track.length, next);
    view.dispose();
    console.log(id, { start, stop, jump, low });
    expect(start).toBeLessThan(0.01);
    expect(stop).toBeLessThan(0.01);
    expect(jump).toBeLessThan(0.25);
    // Przenikanie z warty: najwyżej milimetr pod podłogą.
    expect(low).toBeGreaterThanOrEqual(-0.001);
  },
);

it('A7 kierunek przesunięcia w świecie i ograniczenie ruchu', () => {
  const bus = new EventBus();
  const reaction = new EnemyFlinch(1, bus);
  reaction.setDirection({ x: 1, y: 0, z: 0 }, Math.PI / 2);
  reaction.springs.hit(
    reaction.pitch,
    0,
    reaction.roll,
    25,
    0,
    false,
    false,
    false,
  );
  reaction.sample(7 / 120, Math.PI / 2);
  const shift = reaction.displacement.clone();
  expect(shift.x).toBeCloseTo(0.09, 3);
  expect(shift.z).toBeCloseTo(0);
  reaction.sample(0, Math.PI / 2, true);
  expect(reaction.displacement.x / shift.x).toBeCloseTo(0.45);
  reaction.dispose();
});

it('A7 krótszy wymach w bok i w tył przy tej samej kadencji', () => {
  const def = enemyDefinitions.get('assaulter')!;
  const stride = stepStride(def, 1, 0);
  const arc = (angle: number) =>
    footTravel(0.75, footSwing(0.75, 1), false, stride, angle);
  for (const angle of [Math.PI / 2, -Math.PI / 2, Math.PI]) {
    expect(stepStride(def, 1, angle)).toBeCloseTo(stride);
    expect(arc(angle)).toBeLessThan(arc(0));
    const m = new Motion();
    m.update(
      def,
      SIM_DT,
      0,
      Math.sin(angle),
      Math.cos(angle),
      def.moveSpeed,
      def.moveSpeed * SIM_DT,
    );
    expect(Math.abs(m.yaw)).toBeLessThanOrEqual(gait.hipsDeg * rad);
    expect(m.phase > 0.5).toBe(angle === Math.PI);
  }
});

// Próbki GLB zapisane przed A7. Pozycje światowe kostek w klatce 58.
it.each([
  [
    'assaulter',
    'walk-f',
    [0.10567, 0.22093, 2.13752, -0.10567, 0.10286, 2.41168],
  ],
  ['gunner', 'walk-l', [1.50898, 0.20077, -0.09577, 1.69193, 0.10286, 0.09577]],
  ['ram', 'special', [0.10567, 0.4653, 2.74908, -0.10567, 0.20725, 3.50835]],
] as const)('A7 zachowuje krok %s %s', async (id, name, reference) => {
  const { view, draw, track, pos } = await take(id, name);
  draw();
  track.advance(58, () => draw());
  for (const [i, side] of ['L', 'R'].entries()) {
    const original = new Vector3().fromArray(reference, 3 * i);
    expect(pos('foot' + side).distanceTo(original)).toBeLessThan(0.001);
  }
  view.dispose();
});
