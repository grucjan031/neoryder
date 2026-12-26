import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EnemyView } from '../../src/enemies/enemyView';
import { enemySchema } from '../../src/enemies/enemySchema';
import type { EnemySnapshot } from '../../src/enemies/types';
import gunner from '../../src/data/enemies/gunner.json';
import assaulter from '../../src/data/enemies/assaulter.json';

it.each([0, 6])(
  'mierzy 30 widoków, w tym %i w trakcie ciosu',
  async (swings) => {
    const definition = enemySchema.parse(gunner);
    const melee = enemySchema.parse(assaulter);
    const loader = new GLTFLoader();
    const load = vi
      .spyOn(GLTFLoader.prototype, 'loadAsync')
      .mockImplementation((url) =>
        loader.parseAsync(
          Uint8Array.from(readFileSync('public' + url)).buffer,
          '',
        ),
      );
    const snapshot = (): EnemySnapshot => ({
      state: 'aim',
      stateTimeS: 0,
      speed: 1.5,
      distance: 0,
      yaw: 0,
      position: { x: 0, y: 0, z: 0 },
      aim: { x: 0, y: 3, z: 10 },
    });
    const views = Array.from(
      { length: 30 },
      (_, id) =>
        new EnemyView({
          id,
          definition: id < swings ? melee : definition,
          previous: snapshot(),
          current: snapshot(),
          removed: false,
          step() {},
          dispose() {},
        }),
    );
    try {
      await vi.waitFor(
        () => {
          for (const view of views)
            expect(view.root.getObjectByName('armored_body')).toBeDefined();
        },
        { timeout: 10000 },
      );
      const skins = views.map(
        (v) => v.root.getObjectByName('armored_body') as SkinnedMesh,
      );
      const args: [] = [];
      const frame = () => {
        for (let i = 0; i < views.length; i++) {
          const view = views[i]!,
            { previous: a, current: b } = view.enemy;
          a.position.x = b.position.x;
          a.distance = b.distance;
          a.stateTimeS = b.stateTimeS;
          b.stateTimeS += 1 / 60;
          if (i < swings) {
            a.state = b.state = 'swing';
            b.speed = 0;
            b.stateTimeS %= melee.swingActiveS;
          }
          b.distance += b.speed / 60;
          b.position.x = b.distance;
          b.aim!.x = b.position.x;
          view.render(1);
          Reflect.apply(skins[i]!.onBeforeRender, skins[i], args);
        }
      };
      const samples: number[] = [];
      for (let round = 0; round < 9; round++) {
        const before = performance.now();
        for (let i = 0; i < 30; i++) frame();
        if (round >= 2) samples.push((performance.now() - before) / 30);
      }
      samples.sort((a, b) => a - b);
      console.log(
        '30 × render + onBeforeRender [ms]',
        samples.map((x) => x.toFixed(3)),
        'mediana',
        samples[3],
      );
      expect(samples[3]).toBeGreaterThan(0);
      expect(
        views.filter(
          (view) => view.root.getObjectByName('weapon_trail')?.visible,
        ),
      ).toHaveLength(swings);
    } finally {
      load.mockRestore();
      for (const view of views) view.dispose();
    }
  },
  30000,
);
