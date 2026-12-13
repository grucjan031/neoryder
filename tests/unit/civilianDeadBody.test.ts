import { describe, expect, it } from 'vitest';
import { InstancedMesh, Quaternion, Scene, Vector3 } from 'three';
import {
  BloodPools,
  bloodGrowth,
  chooseBlood,
} from '../../src/civilians/bloodPools';
import {
  chooseDeadPose,
  deadPoses,
  layDead,
} from '../../src/civilians/deadPose';
import { CivilianPopulation } from '../../src/civilians/population';
import { sampleRig, segments } from '../../src/civilians/rigPose';
import { DamageSystem, Hurtboxes } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { initPhysics } from '../../src/physics';
import { roomDefinitions } from '../../src/world/rooms';
import { createRoomTest } from '../../src/scenes/roomTest';
import { CommandRegistry } from '../../src/ui/debugCommands';

const t = tuning.civilians;
const feet = { x: 2, y: 0.5, z: -3 };
const lines = (yaw: number) =>
  sampleRig({ clip: 'Idle_Loop', time: 0.3 }, t.animFadeS, feet, yaw);

describe('poza martwego cywila', () => {
  it('wybór wariantu jest deterministyczny dla tego samego Rng i różnorodny między osobami', () => {
    const pick = (label: string) => chooseDeadPose(new Rng('s').fork(label), t);
    expect(pick('civilian-dead:3')).toEqual(pick('civilian-dead:3'));
    const variants = new Set(
      Array.from({ length: 40 }, (_, i) => pick(`civilian-dead:${i}`).variant),
    );
    expect(variants.size).toBe(deadPoses.length);
    expect(deadPoses.length).toBeGreaterThanOrEqual(4);
    expect(deadPoses.length).toBeLessThanOrEqual(6);
  });

  it('każdy wariant leży na podłodze: bez wbijania, bez lewitowania, tułów płasko', () => {
    for (let variant = 0; variant < deadPoses.length; variant++)
      for (const mirror of [false, true])
        for (const yaw of [0, 1.1, 2.6]) {
          const rig = lines(yaw);
          const { frames } = layDead(
            rig,
            feet,
            yaw,
            { variant, mirror, heading: 0.3 },
            t.ragdoll,
            t.residentBodyClearanceM,
          );
          const bottoms = frames.map((f, i) => {
            const q = new Quaternion(
              f.rotation.x,
              f.rotation.y,
              f.rotation.z,
              f.rotation.w,
            );
            const v = new Vector3(
              rig[i]!.end.x - rig[i]!.start.x,
              rig[i]!.end.y - rig[i]!.start.y,
              rig[i]!.end.z - rig[i]!.start.z,
            ).applyQuaternion(q);
            const r = t.ragdoll[`${segments[i]!.type}RadiusM`];
            const centers =
              i === 1
                ? [f.position.y + v.y]
                : [f.position.y, f.position.y + v.y];
            return Math.min(...centers) - r - feet.y;
          });
          expect(Math.min(...bottoms)).toBeGreaterThanOrEqual(-1e-6);
          expect(Math.min(...bottoms)).toBeLessThan(0.05);
          const torso = frames[0]!;
          const axis = new Vector3(
            rig[0]!.end.x - rig[0]!.start.x,
            rig[0]!.end.y - rig[0]!.start.y,
            rig[0]!.end.z - rig[0]!.start.z,
          ).applyQuaternion(
            new Quaternion(
              torso.rotation.x,
              torso.rotation.y,
              torso.rotation.z,
              torso.rotation.w,
            ),
          );
          expect(Math.abs(axis.y) / axis.length()).toBeLessThan(0.05);
        }
  });

  it('warianty różnią się układem kończyn', () => {
    const rig = lines(0);
    const signature = (variant: number) =>
      layDead(
        rig,
        feet,
        0,
        { variant, mirror: false, heading: 0 },
        t.ragdoll,
        0.02,
      )
        .frames.map((f) => f.rotation.x.toFixed(2) + f.rotation.z.toFixed(2))
        .join();
    const all = new Set(deadPoses.map((_, v) => signature(v)));
    expect(all.size).toBe(deadPoses.length);
  });
});

describe('plamy krwi', () => {
  it('pula kołowa trzyma limit i nadpisuje najstarszą', () => {
    const pools = new BloodPools({ ...t.blood, maxPools: 4 });
    const spec = { x: 0, y: 0, z: 0, rotation: 0, sizeM: 1, stretch: 1 };
    const first = pools.add({ ...spec, x: 1 }, true);
    for (let i = 2; i <= 6; i++) pools.add({ ...spec, x: i }, true);
    expect(pools.list()).toHaveLength(4);
    expect(
      pools
        .list()
        .map((p) => p.x)
        .sort(),
    ).toEqual([3, 4, 5, 6]);
    expect(first).toBe(pools.list().find((p) => p.x === 5));
  });

  it('rośnie od zera po opóźnieniu do pełnego rozmiaru w czasie growS', () => {
    const pools = new BloodPools(t.blood);
    const pool = pools.add(
      { x: 0, y: 0, z: 0, rotation: 0, sizeM: 1.4, stretch: 1 },
      false,
    );
    expect(bloodGrowth(pool)).toBe(0);
    pools.step(t.blood.growS);
    expect(bloodGrowth(pool)).toBe(0);
    pool.supported = true;
    pools.step(t.blood.startDelayS);
    expect(bloodGrowth(pool)).toBe(0);
    pools.step(t.blood.growS / 2);
    expect(bloodGrowth(pool)).toBeGreaterThan(0.5);
    expect(bloodGrowth(pool)).toBeLessThan(1);
    pools.step(t.blood.growS);
    expect(bloodGrowth(pool)).toBe(1);
  });

  it('rozmiar mieści się w przedziale z tuningu i zależy tylko od Rng', () => {
    const a = chooseBlood(new Rng('x'), t.blood);
    expect(a).toEqual(chooseBlood(new Rng('x'), t.blood));
    for (let i = 0; i < 30; i++) {
      const b = chooseBlood(new Rng(i), t.blood);
      expect(b.sizeM).toBeGreaterThanOrEqual(t.blood.sizeMinM);
      expect(b.sizeM).toBeLessThanOrEqual(t.blood.sizeMaxM);
    }
  });
});

describe('plama w populacji', () => {
  async function build(roomId: string) {
    const rapier = await initPhysics();
    const world = new rapier.World({ x: 0, y: -9.81, z: 0 });
    world.createCollider(
      rapier.ColliderDesc.cuboid(60, 0.5, 60).setTranslation(0, -1.5, 0),
    );
    const bus = new EventBus(),
      entities = new EntityRegistry(bus);
    const damage = new DamageSystem(bus, entities);
    const population = new CivilianPopulation(
      {
        ctx: { bus, rng: new Rng('blood'), tuning },
        rapier,
        world,
        entities,
        damage,
        hurtboxes: new Hurtboxes(),
        playerId: entities.create('player', 'player'),
        navigation: () => null,
      },
      roomDefinitions.get(roomId)!,
    );
    return { world, bus, damage, population };
  }

  it('ciała z danych mapy mają od startu pełne plamy pod tułowiem', async () => {
    const { population, world } = await build('run21');
    try {
      const pools = population.bloodPools();
      expect(pools).toHaveLength(6);
      for (const pool of pools) expect(bloodGrowth(pool)).toBe(1);
      const corpses: { x: number; z: number }[] = [];
      population.forEachPose((c) => {
        if (c.current.state === 'dead')
          corpses.push({
            x: c.ragdoll!.current[0]!.position.x,
            z: c.ragdoll!.current[0]!.position.z,
          });
      });
      for (const pool of pools)
        expect(
          Math.min(
            ...corpses.map((c) => Math.hypot(c.x - pool.x, c.z - pool.z)),
          ),
        ).toBeLessThan(1);
    } finally {
      population.dispose();
      world.free();
    }
  });

  it('ciała bloodless (run27) leżą bez plam i bez reakcji', async () => {
    const { population, world } = await build('run27');
    try {
      const bodies = population.snapshots();
      expect(bodies).toHaveLength(2);
      expect(bodies.every((s) => s.state === 'dead')).toBe(true);
      expect(population.bloodPools()).toHaveLength(0);
      for (let i = 0; i < 60; i++) population.step(SIM_DT, null);
      expect(population.snapshots().every((s) => s.state === 'dead')).toBe(
        true,
      );
    } finally {
      population.dispose();
      world.free();
    }
  });

  it('zabicie cywila w grze tworzy rosnącą plamę', async () => {
    const { population, world, damage } = await build('run20');
    try {
      const living = population.snapshots().find((s) => s.state !== 'dead')!;
      const before = population.bloodPools().length;
      damage.deal(living.id, {
        source: 1,
        amount: 1e6,
        tags: [],
        dir: { x: 1, y: 0, z: 0 },
        knockback: 10,
      });
      const pools = population.bloodPools();
      expect(pools.length).toBe(before + 1);
      const pool = pools[pools.length - 1]!;
      expect(bloodGrowth(pool)).toBe(0);
      for (
        let i = 0;
        i < (t.blood.startDelayS + t.blood.growS + 0.5) / SIM_DT;
        i++
      ) {
        population.step(SIM_DT, null);
        world.step();
        population.captureRagdolls(SIM_DT);
      }
      expect(bloodGrowth(pool)).toBe(1);
      expect(pool.y).toBeCloseTo(-1);
    } finally {
      population.dispose();
      world.free();
    }
  });
});

it('run20 po komendzie civilian kill rysuje nową plamę i zlicza ją w civilian status', async () => {
  const scene = createRoomTest(false, roomDefinitions.get('run20')!);
  const commands = new CommandRegistry();
  const three = new Scene();
  const idle: InputSnapshot = {
    held: new Set(),
    pressed: new Set(),
    released: new Set(),
    lookDelta: { x: 0, y: 0 },
  };
  try {
    await scene.init(
      {
        bus: new EventBus(),
        rng: new Rng('run20-blood'),
        commands,
        tuning,
        loop: new GameLoop({ step() {}, render() {} }),
        debug: true,
      },
      three,
    );
    expect(commands.execute('civilian status')).toContain('plamy krwi: 0');
    expect(commands.execute('civilian kill')).toMatch(/Trafiono cywila/);
    for (
      let elapsed = 0;
      elapsed < t.blood.growS + t.blood.startDelayS + 1;
      elapsed += SIM_DT
    )
      scene.step(SIM_DT, idle);
    scene.render(1);
    expect(commands.execute('civilian status')).toContain('plamy krwi: 1');
    const mesh = three.getObjectByName('bloodPools') as InstancedMesh;
    expect(mesh.count).toBe(1);
    expect(
      Math.hypot(...mesh.instanceMatrix.array.slice(0, 3)),
    ).toBeGreaterThan(0);
  } finally {
    scene.dispose();
  }
});
