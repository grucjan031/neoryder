import { readFileSync } from 'node:fs';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { beforeAll, expect, it, vi } from 'vitest';
import { tuning } from '../../src/core/tuning';
import hideout from '../../src/data/hub/hideout.json';
import activities from '../../src/data/hub/npcActivities.json';
import { HubNpcs } from '../../src/scenes/hubNpcs';
import { bakeNpcActivity } from '../../src/scenes/hubNpcActivity';
import {
  shapeSkeleton,
  withoutStaticPositions,
} from '../../src/scenes/hubPhysique';
import {
  npcActivity,
  npcActivitySchema,
} from '../../src/world/hubNpcActivities';
import { NpcRuntime, npcRootPosition } from '../../src/world/hubNpcs';
import { loadHubLayout } from '../../src/world/hubSchema';
import { applyHubShift, HUB_SHIFTS } from '../../src/world/hubShift';

const layout = loadHubLayout(hideout);
const residents = layout.npcs!.filter((n) => npcActivity(n));
const parse = (name: string) => {
  const b = readFileSync(`public/assets/models/npc_${name}.glb`);
  return new GLTFLoader().parseAsync(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
    '',
  );
};
const assets = Promise.all([parse('civilian'), parse('anims')]);
beforeAll(async () => {
  const [body, clips] = await assets;
  const load = vi
    .spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockImplementation(async (path) =>
      String(path).includes('npc_anims') ? clips : body,
    );
  return () => {
    load.mockRestore();
  };
});

it('każda czynność ma wykonawcę, poprawny czas i pasuje do pozy na każdej zmianie', () => {
  expect(
    new Set(residents.map((n) => npcActivity(n)!.id)).size,
  ).toBeGreaterThanOrEqual(8);
  expect(residents).toHaveLength(Object.keys(activities).length);
  expect(
    npcActivitySchema.safeParse({ ...activities.kaja, durationS: 1 }).success,
  ).toBe(false);
  for (const shift of HUB_SHIFTS)
    for (const n of applyHubShift(layout, shift).npcs!) {
      const activity = npcActivity(n);
      if (!activity) continue;
      expect(
        n.asleep || n.lying || n.route || n.typing || n.rifle || n.bedRest,
      ).toBeFalsy();
      expect(activity.seated).toBe(!!n.seat);
    }
});

it('skinienie wymaga kontaktu na tym piętrze i nie powtarza się na granicy zasięgu', () => {
  const npc = new NpcRuntime(residents[0]!, tuning.hub);
  const approach = (dist: number, level = true, busy = false) => {
    const player = {
      ...npc.position,
      x: npc.position.x + dist * Math.sin(npc.baseYaw),
      z: npc.position.z + dist * Math.cos(npc.baseYaw),
    };
    let peak = 0;
    for (let i = 0; i < 90; i++) {
      npc.step(1 / 60, player, busy, undefined, false, null, level);
      peak = Math.max(peak, npc.nod);
    }
    expect(npc.nod).toBe(0);
    return peak;
  };
  expect(approach(2, false)).toBe(0);
  expect(approach(2, true, true)).toBe(0);
  expect(approach(2)).toBeGreaterThan(0.99);
  expect(approach(tuning.hub.npcNodRangeM + 0.1)).toBe(0);
  expect(approach(2)).toBe(0);
  approach(tuning.hub.npcTurnRangeM + 1);
  expect(approach(2)).toBeGreaterThan(0.99);
});

it.each(residents)(
  '$id — domknięcie pętli, nieruchome stopy i odstęp od mebli',
  async (def) => {
    const [body, library] = await assets;
    const scene = clone(body.scene);
    shapeSkeleton(scene, def.look?.physique);
    const data = npcActivity(def)!;
    const base = withoutStaticPositions(library.animations).find(
      (c) => c.name === (data.seated ? 'Sitting_Idle_Loop' : 'Idle_Loop'),
    )!;
    const clip = bakeNpcActivity(scene, base, data)!;
    expect(clip.tracks.length).toBeLessThanOrEqual(9);
    const mixer = new AnimationMixer(scene);
    mixer.clipAction(clip).play();
    scene.position.copy(npcRootPosition(def));
    scene.rotation.y = (def.rotationDeg * Math.PI) / 180;
    const width = def.look?.girth ?? 1;
    scene.scale.set(width, 1, width);
    const blocks = layout.blocks.filter(
      (b) =>
        Math.abs(b.position.x - def.position.x) < b.size.x / 2 + 1 &&
        Math.abs(b.position.z - def.position.z) < b.size.z / 2 + 1 &&
        b.position.y + b.size.y / 2 > scene.position.y &&
        b.position.y - b.size.y / 2 < scene.position.y + 2,
    );
    const bones = [
      'footL',
      'footR',
      'handL',
      'handR',
      'f_middle01L',
      'f_middle01R',
      'head',
      'forearmL',
      'forearmR',
    ].map((name) => scene.getObjectByName('DEF-' + name)!);
    const spine = scene.getObjectByName('DEF-spine001')!;
    const sample = (time: number, turn = 0) => {
      mixer.setTime(time);
      const rest = spine.quaternion.clone();
      spine.rotateY(turn);
      const points = bones.map((b) => b.getWorldPosition(new Vector3()));
      spine.quaternion.copy(rest);
      return points;
    };
    const initial = sample(0);
    const limit = data.maxTurnRad ?? tuning.hub.npcSeatedBodyMaxRad;
    let prev = initial,
      drift = 0,
      step = 0,
      reach = 0,
      clearance = Infinity;
    for (let i = 1; i <= Math.ceil(clip.duration * 60); i++) {
      const points = sample(Math.min(i / 60, clip.duration - 0.00001));
      points.forEach((p, j) => {
        step = Math.max(step, p.distanceTo(prev[j]!));
        if (j < 2) drift = Math.max(drift, p.distanceTo(initial[j]!));
        if (j === 2 || j === 3)
          reach = Math.max(reach, p.distanceTo(initial[j]!));
      });
      if (i % 4 === 0)
        for (const turn of [-limit, 0, limit]) {
          for (const p of sample(i / 60, turn).slice(2))
            for (const { position: b, size } of blocks) {
              clearance = Math.min(
                clearance,
                Math.max(
                  Math.abs(p.x - b.x) - size.x / 2,
                  Math.abs(p.y - b.y) - size.y / 2,
                  Math.abs(p.z - b.z) - size.z / 2,
                ),
              );
            }
        }
      prev = points;
    }
    expect(drift).toBeLessThan(0.001);
    expect(reach).toBeGreaterThan(0.2);
    expect(clearance).toBeGreaterThan(0.04);
    expect(step).toBeLessThan(0.07);
    expect(
      Math.max(...prev.map((p, j) => p.distanceTo(initial[j]!))),
    ).toBeLessThan(0.001);
    mixer.stopAllAction();
  },
);

it('skręt Bruna nie obraca stóp, przerwanie rozmowy nie przestawia ręki ani miednicy', async () => {
  const def = residents.find((d) => d.id === 'bruno')!;
  const state = new NpcRuntime(def, tuning.hub, undefined, npcActivity(def));
  const view = new HubNpcs([state], tuning);
  try {
    await view.load();
    const position = (name: string) =>
      view.root.getObjectByName('DEF-' + name)!.getWorldPosition(new Vector3());
    view.render(1, 0, state.position, null);
    expect(view.heads()[0]!.activity).toBe('stretchShoulders');
    const toe = position('toeL');
    const player = {
      ...state.position,
      x: state.position.x - 1,
      z: state.position.z + 1,
    };
    for (let i = 0; i < 60; i++) {
      state.step(1 / 60, player, false);
      view.render(1, 1 / 60, player, null);
    }
    expect(position('toeL').distanceTo(toe)).toBeLessThan(0.001);
    view.render(1, 0.08, player, def.id);
    expect(view.heads()[0]!.activity).toBeNull();
    const hand = position('handL');
    view.render(1, 0, player, null);
    expect(position('handL').distanceTo(hand)).toBeLessThan(0.001);
    const hips = position('hips');
    expect(
      Math.hypot(hips.x - state.position.x, hips.z - state.position.z),
    ).toBeLessThan(0.001);
    expect(view.heads()[0]!.activity).toBe('stretchShoulders');
    view.render(1, 1, player, def.id);
    view.render(1, 1, player, null);
    expect(position('toeL').distanceTo(toe)).toBeLessThan(0.001);
  } finally {
    view.dispose();
  }
});

it.each(['mira', 'ola', 'stas', 'olek'])(
  '%s — na prostej palce nie jadą wzdłuż podłogi w fazie podporu',
  async (id) => {
    const def = layout.npcs!.find((d) => d.id === id)!;
    const state = new NpcRuntime(
      {
        ...def,
        position: { x: 0, z: 0 },
        rotationDeg: 0,
        route: {
          ...def.route!,
          points: [
            { x: 0, z: 0 },
            { x: 0, z: 30 },
          ],
          pauseS: 0,
        },
      },
      tuning.hub,
    );
    const view = new HubNpcs([state], tuning);
    try {
      await view.load();
      const toe = view.root.getObjectByName('DEF-toeL')!;
      let previous: Vector3 | undefined,
        support = 0,
        slide = 0;
      for (let i = 0; i < 240; i++) {
        state.step(1 / 60, { x: 10, y: 0, z: 0 }, false);
        view.render(1, 1 / 60, state.position, null);
        const p = toe.getWorldPosition(new Vector3());
        if (i > 30 && p.y < 0.02 * (def.scale ?? 1)) {
          if (previous) {
            support++;
            slide += Math.abs(previous.z - p.z);
          }
          previous = p;
        } else previous = undefined;
      }
      expect(support).toBeGreaterThan(8);
      expect(slide / support).toBeLessThan(0.004);
    } finally {
      view.dispose();
    }
  },
);
