import { afterEach, describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import type { World } from '@dimforge/rapier3d-compat';
import {
  initPhysics,
  CollisionGroup,
  interactionGroups,
} from '../../src/physics';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { CivilianRagdolls } from '../../src/civilians/ragdoll';
import {
  sampleRig,
  segments,
  type CivilianClip,
} from '../../src/civilians/rigPose';
import { vec3 } from '../../src/core/math';

const worlds: World[] = [];
afterEach(() => {
  for (const world of worlds.splice(0)) world.free();
});
async function setup(
  overrides: Partial<typeof tuning.civilians.ragdoll> = {},
  maxDynamicBodies = tuning.physics.maxDynamicBodies,
) {
  const R = await initPhysics();
  const world = new R.World(vec3(0, tuning.physics.gravity, 0));
  worlds.push(world);
  world.timestep = SIM_DT;
  world.createCollider(
    R.ColliderDesc.cuboid(18, 0.5, 18)
      .setTranslation(0, -0.5, 0)
      .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
  );
  const params = { ...tuning.civilians.ragdoll, ...overrides };
  const system = new CivilianRagdolls(world, params, { maxDynamicBodies });
  const step = () => {
    world.step();
    system.capture(SIM_DT);
  };
  return { R, world, params, system, step };
}
function rig(x = 0, clip: CivilianClip = 'Idle_Loop') {
  const rng = new Rng('ragdoll-stairs');
  return sampleRig(
    { clip, time: rng.next() },
    tuning.civilians.animFadeS,
    vec3(x, 0, 0),
    0,
  );
}

describe('ragdoll cywila', () => {
  it('powtarza pozycje i obroty po tym samym trafieniu i seedzie', async () => {
    async function fall(sign: number) {
      const { system, step } = await setup();
      const pose = system.spawn(rig(), vec3(), vec3(sign, 0, 0), 20, null);
      for (let i = 0; i < 45; i++) step();
      return pose;
    }
    const a = await fall(1),
      b = await fall(-1);
    expect(a).toEqual(await fall(1));
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
    // Biodra mogą odbić się od podłoża. Sprawdzamy kierunek upadku górnej części ciała.
    expect(a.current[1]!.position.x).toBeGreaterThan(0.25);
    expect(b.current[1]!.position.x).toBeLessThan(-0.25);
  });

  it('zachowuje pozę startową z kucek i prędkość biegu', async () => {
    const { system, step } = await setup();
    const lines = rig(0, 'Crouch_Idle_Loop');
    const pose = system.spawn(lines, vec3(3, 0, 0), null, 0, null);
    expect(pose.current.map((p) => p.position)).toEqual(
      lines.map((p) => p.start),
    );
    expect(pose.current[0]!.position.y).toBeLessThan(rig()[0]!.start.y);
    step();
    expect(pose.current[0]!.position.x).toBeGreaterThan(
      pose.previous[0]!.position.x,
    );
  });

  it('utrzymuje anatomiczne kąty czterech zawiasów podczas upadku', async () => {
    const { system, step, params } = await setup();
    const lines = rig(0, 'Jog_Fwd_Loop');
    const pose = system.spawn(lines, vec3(), vec3(1, 0, 1), 20, null);
    for (let tick = 0; tick < 120; tick++) {
      step();
      segments.forEach(({ type, parent }, i) => {
        if (type !== 'forearm' && type !== 'shin') return;
        const axis = (n: number) =>
          new Vector3().copy(lines[n]!.end).sub(lines[n]!.start).normalize();
        const upper = axis(parent),
          lower = axis(i);
        const hinge = upper
          .clone()
          .cross(lower)
          .normalize()
          .applyQuaternion(pose.current[parent]!.rotation);
        upper.applyQuaternion(pose.current[parent]!.rotation);
        lower.applyQuaternion(pose.current[i]!.rotation);
        const angle =
          (Math.atan2(hinge.dot(upper.clone().cross(lower)), upper.dot(lower)) *
            180) /
          Math.PI;
        expect(angle).toBeGreaterThan(-3);
        expect(angle).toBeLessThan(
          (type === 'shin' ? params.kneeFlexDeg : params.elbowFlexDeg) + 3,
        );
      });
    }
  });

  it('silniejsze trafienie nadaje większy pęd w kierunku strzału', async () => {
    async function momentum(strength: number) {
      const { world, system } = await setup();
      const lines = rig();
      system.spawn(lines, vec3(), vec3(1, 0, 0), strength, lines[2]!.end);
      let total = 0;
      world.forEachRigidBody((body) => {
        total += body.mass() * body.linvel().x;
      });
      return total;
    }
    const weak = await momentum(2);
    expect(weak).toBeGreaterThan(0);
    expect(await momentum(22)).toBeGreaterThan(weak);
  });

  it('impuls w kość daje ten sam ruch w różnych miejscach pokoju', async () => {
    const fall = async (x: number) => {
      const { system, step } = await setup();
      const lines = rig(x);
      const pose = system.spawn(
        lines,
        vec3(),
        vec3(1, 0, 0),
        12,
        lines[2]!.end,
      );
      step();
      return pose.current.map((transform) =>
        new Vector3().copy(transform.position).sub({ x, y: 0, z: 0 }),
      );
    };
    const a = await fall(0),
      b = await fall(8);
    for (let i = 0; i < a.length; i++)
      expect(a[i]!.distanceTo(b[i]!)).toBeLessThan(0.001);
  });

  it('zachowuje pozę po oddaniu miejsca w budżecie świata dla żywej postaci', async () => {
    const { system, world, step } = await setup({}, 20);
    const first = system.spawn(rig(), vec3(), null, 0, null);
    system.spawn(rig(2), vec3(), null, 0, null);
    step();
    system.trim(1);
    expect(world.bodies.len()).toBe(10);
    expect(first.frozen).toBe(true);
    expect(first.current).toHaveLength(10);
  });

  it('zamraża najstarsze, odzyskuje bryły i zachowuje końcowe pozy', async () => {
    const { system, world, step } = await setup({
      maxActive: 1,
      maxBodies: 20,
      maxSimS: 0.25,
    });
    const spawn = (x: number) =>
      system.spawn(rig(x), vec3(), vec3(1, 0, 0), 12, null);
    const first = spawn(-3);
    step();
    const second = spawn(0);
    expect(first.frozen).toBe(true);
    const final = structuredClone(first);
    step();
    const third = spawn(3);
    expect(second.frozen).toBe(true);
    expect(third.frozen).toBe(false);
    expect(world.bodies.len()).toBe(20);
    for (let i = 0; i < 30; i++) step();
    expect(third.frozen).toBe(true);
    expect(first).toEqual(final);
    system.dispose();
    expect(world.bodies.len()).toBe(0);
    expect(world.impulseJoints.len()).toBe(0);
  });

  it('spadający cywil wchodzi w kontakt z zamrożonym ciałem', async () => {
    const { system, world, step } = await setup({ maxActive: 1 });
    const lower = system.spawn(rig(), vec3(), null, 0, null);
    step();
    const support = new Set<number>();
    world.forEachRigidBody((body) => support.add(body.collider(0).handle));
    const above = rig().map(({ start, end }) => ({
      start: { ...start, y: start.y + 1.85 },
      end: { ...end, y: end.y + 1.85 },
    }));
    system.spawn(above, vec3(), null, 0, null);
    expect(lower.frozen).toBe(true);
    let touched = false;
    for (let i = 0; i < 90 && !touched; i++) {
      step();
      world.forEachRigidBody((body) => {
        const col = body.collider(0);
        if (!support.has(col.handle)) {
          world.contactPairsWith(col, (other) => {
            if (support.has(other.handle)) touched = true;
          });
        }
      });
    }
    expect(touched).toBe(true);
  });

  it('opiera się o stopień, a zapytania gracza, ostrza i pocisków pomijają ciało', async () => {
    const { R, world, system, step } = await setup();
    world.createCollider(
      R.ColliderDesc.cuboid(2, 0.5, 2)
        .setTranslation(0, 0.5, 0)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    const lines = sampleRig(
      { clip: 'Idle_Loop', time: 0 },
      0,
      vec3(0, 1, 0),
      0,
    );
    const pose = system.spawn(lines, vec3(), vec3(1, 0, 0), 3, null);
    for (let i = 0; i < 420; i++) step();
    expect(pose.frozen).toBe(true);
    const point = pose.current[0]!.position;
    expect(point.y).toBeGreaterThan(0.97);
    expect(point.y).toBeLessThan(1.6);
    const ray = new R.Ray(vec3(point.x, 4, point.z), vec3(0, -1, 0));
    for (const group of [
      CollisionGroup.Player,
      CollisionGroup.PlayerProjectile,
      CollisionGroup.Enemy,
    ]) {
      const hit = world.castRay(
        ray,
        6,
        true,
        undefined,
        interactionGroups(group, 0xffff),
      );
      expect(hit).not.toBeNull();
      expect(hit!.collider.collisionGroups() >>> 16).toBe(CollisionGroup.World);
    }
    const edge = sampleRig(
      { clip: 'Idle_Loop', time: 0 },
      0,
      vec3(1.95, 1, 0),
      0,
    );
    const falling = system.spawn(edge, vec3(), vec3(1, 0, 0), 40, null);
    for (let i = 0; i < 420; i++) step();
    expect(falling.current[0]!.position.x).toBeGreaterThan(2);
    expect(falling.current[0]!.position.y).toBeLessThan(0.65);
  });
});
