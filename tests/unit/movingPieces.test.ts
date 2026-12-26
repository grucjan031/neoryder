import { World } from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics } from '../../src/physics';
import { armPose } from '../../src/world/arms';
import type { ArmDefinition } from '../../src/world/arms';
import { carrierPose, conveyorTrack } from '../../src/world/conveyors';
import type { ConveyorDefinition } from '../../src/world/conveyors';
import { setPieceSchema } from '../../src/world/dressingSchema';
import { MovingPieces, movingObstacles } from '../../src/world/movingPieces';
import { twinPieces } from '../../src/render/city/movingModels';
import type { SetPieceDefinition } from '../../src/world/dressingSchema';
import type { ShuttleDefinition } from '../../src/world/shuttles';

const DT = 1 / 60;
const v = (x: number, y: number, z: number) => ({ x, y, z });
const belt: ConveyorDefinition = {
  kind: 'conveyor',
  model: 'run30_washer',
  position: v(10, 0, 0),
  path: [v(0, 1, 0), v(8, 1, 0), v(8, 1, 6), v(0, 1, 6)],
  closed: true,
  cornerM: 1,
  count: 7,
  beatS: 2,
};
const arm: ArmDefinition = {
  kind: 'arm',
  position: v(0, 0.5, 0),
  yaw: 0.4,
  models: { turn: 'a', upper: 'b', fore: 'c', hand: 'd' },
  shoulderM: 0.6,
  upperM: 0.9,
  foreM: 0.8,
  handM: 0.3,
  periodS: 6,
  keys: [
    { t: 0, x: 0, y: 0.6, z: 1.2 },
    { t: 0.2, x: 0, y: 0.4, z: 1.2, hold: true },
    { t: 0.6, x: 1.1, y: 0.8, z: 0.2, hold: true },
    { t: 0.8, x: 1.1, y: 0.5, z: 0.2 },
  ],
};
const door: ShuttleDefinition = {
  kind: 'shuttle',
  model: 'run30_washer',
  position: v(0, 0, 0),
  to: v(2, 0, 0),
  periodS: 8,
  holdShare: 0.5,
  drive: 'gate',
  solid: v(1, 2, 0.2),
};
const far = [{ position: v(50, 0, 50), radius: 0.4, halfHeight: 0.5 }];

beforeAll(initPhysics);

describe('conveyor', () => {
  it('trzyma równe odstępy i jedzie bez skoków', () => {
    const { total } = conveyorTrack(belt);
    expect(total).toBeGreaterThan(24);
    expect(total).toBeLessThan(28);
    let last = carrierPose(belt, 0, 3).position;
    for (let t = DT; t < 30; t += DT) {
      const { position: p } = carrierPose(belt, t, 3);
      const step = Math.hypot(p.x - last.x, p.z - last.z);
      expect(step).toBeLessThan((total / 7 / 2) * DT * 1.01);
      last = p;
    }
    const a = carrierPose(belt, 5, 0).position,
      b = carrierPose(belt, 5 + belt.beatS, 0).position,
      next = carrierPose(belt, 5, 1).position;
    expect(b.x).toBeCloseTo(next.x);
    expect(b.z).toBeCloseTo(next.z);
    expect(a).not.toEqual(b);
  });

  it('skokowy takt stoi przez `holdShare`', () => {
    const def = { ...belt, holdShare: 0.4 };
    expect(carrierPose(def, 1.3, 0).position).toEqual(
      carrierPose(def, 1.9, 0).position,
    );
  });

  it('pionowy podnośnik zachowuje kierunek jazdy', () => {
    const def: ConveyorDefinition = {
      ...belt,
      closed: false,
      cornerM: 0,
      path: [v(0, 1, 0), v(4, 1, 0), v(4, 3, 0), v(8, 3, 0)],
    };
    for (let t = 0; t < 20; t += 0.25)
      expect(carrierPose(def, t, 0).yaw).toBeCloseTo(Math.PI / 2);
  });
});

describe('arm', () => {
  it('sięga każdego klucza i zachowuje długości członów', () => {
    for (const key of arm.keys) {
      const p = armPose(arm, key.t * arm.periodS + 1e-6);
      const c = Math.cos(arm.yaw!),
        s = Math.sin(arm.yaw!);
      expect(p.wrist.x).toBeCloseTo(key.x * c + key.z * s, 2);
      expect(p.wrist.z).toBeCloseTo(-key.x * s + key.z * c, 2);
      expect(p.wrist.y - arm.handM).toBeCloseTo(0.5 + key.y, 2);
      expect(p.holds).toBe(!!key.hold);
    }
    for (let t = 0; t < 6; t += 0.1) {
      const p = armPose(arm, t);
      const d = (a: typeof p.elbow, b: typeof p.elbow) =>
        Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
      expect(d(p.shoulder, p.elbow)).toBeCloseTo(0.9);
      expect(d(p.elbow, p.wrist)).toBeCloseTo(0.8);
      expect(p.elbow.y).toBeGreaterThan((p.shoulder.y + p.wrist.y) / 2);
    }
  });
});

describe('MovingPieces', () => {
  const build = () => {
    const world = new World(v(0, 0, 0));
    return {
      world,
      moving: new MovingPieces(world, [door, belt], {
        rampS: 0.5,
        slackM: 0.04,
        clearM: 0.06,
        waitS: 1.5,
        retreatS: 1,
      }),
    };
  };

  it('zatrzymana linia hamuje, stoi i rusza od tego samego miejsca', () => {
    const { world, moving } = build();
    const run = (seconds: number, stop: boolean) => {
      for (let i = 0; i < seconds * 60; i++) {
        moving.step(DT, () => stop);
        world.step();
      }
    };
    run(1, false);
    run(1, true);
    const at = moving.time('gate');
    expect(at).toBeGreaterThan(1);
    expect(at).toBeLessThan(1.4);
    run(1, true);
    expect(moving.time('gate')).toBe(at);
    // Zegar bez linii nie słucha mechanizmu.
    expect(moving.time(undefined)).toBeCloseTo(3);
    run(1, false);
    expect(moving.time('gate')).toBeGreaterThan(at + 0.5);
    world.free();
  });

  it('pełna bryła czeka, aż postać zejdzie z drogi', () => {
    const { world, moving } = build();
    const inWay = [{ position: v(1.6, 0.9, 0), radius: 0.4, halfHeight: 0.5 }];
    for (let i = 0; i < 300; i++) moving.step(DT, undefined, () => inWay);
    expect(moving.states().gate!.waiting).toBe(true);
    const at = moving.time('gate');
    expect(at).toBeLessThan(2);
    for (let i = 0; i < 120; i++) moving.step(DT, undefined, () => far);
    expect(moving.time('gate')).toBeGreaterThan(at + 1);
    world.free();
  });

  it('zagrodzona dłużej linia cofa się i robi przejście, a wolna rusza dalej', () => {
    const { world, moving } = build();
    const inWay = [{ position: v(1.6, 0.9, 0), radius: 0.4, halfHeight: 0.5 }];
    const times: number[] = [];
    for (let i = 0; i < 300; i++) {
      moving.step(DT, undefined, () => inWay);
      times.push(moving.time('gate'));
    }
    const peak = Math.max(...times);
    expect(Math.min(...times.slice(times.indexOf(peak)))).toBeLessThan(
      peak * 0.2,
    );
    for (let i = 0; i < 240; i++) moving.step(DT, undefined, () => far);
    expect(moving.time('gate')).toBeGreaterThan(peak + 1);
    world.free();
  });

  it('nawigacja omija oba położenia pełnych drzwi', () => {
    expect(movingObstacles([door, belt])).toEqual([
      { position: v(0, 1, 0), size: v(1, 2, 0.2), visible: false },
      { position: v(2, 1, 0), size: v(1, 2, 0.2), visible: false },
    ]);
  });
});

it('pełna bryła bez linii jest odrzucana', () => {
  expect(setPieceSchema.safeParse(door).success).toBe(true);
  const loose = { ...door, drive: undefined };
  expect(setPieceSchema.safeParse(loose).success).toBe(false);
  expect(setPieceSchema.safeParse(belt).success).toBe(true);
  expect(setPieceSchema.safeParse(arm).success).toBe(true);
});

describe('bliźniacze części linii', () => {
  const wheel: SetPieceDefinition = {
    kind: 'spinner',
    model: 'run32_platen',
    position: { x: 0, y: 1, z: 0 },
    axis: 'y',
    periodS: 6,
    drive: 'a',
  };

  it('łączy tylko ten sam model na linii, bez kopii na obwodzie', () => {
    const far = { ...wheel, position: { x: 9, y: 1, z: 0 } };
    const free: SetPieceDefinition = { ...wheel };
    delete free.drive;
    const pieces: SetPieceDefinition[] = [
      wheel,
      far,
      free,
      { ...wheel, scale: 2 },
      door,
      { ...wheel, riders: [{ model: 'run32_chip', count: 2, radiusM: 1 }] },
    ];
    expect(twinPieces(pieces)).toEqual([[wheel, far]]);
  });
});
