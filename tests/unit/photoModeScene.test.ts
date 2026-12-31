import { expect, it } from 'vitest';
import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { createPhotoCamera, stepPhotoCamera } from '../../src/core/photo';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createRoomTest } from '../../src/scenes/roomTest';
import { CommandRegistry } from '../../src/ui/debugCommands';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};

it('wejście, przelot kamerą i wyjście nie zmieniają stanu gry', async () => {
  const scene = createRoomTest(false);
  const camera = new PerspectiveCamera(75, 16 / 9);
  const rng = new Rng('photo-mode');
  try {
    await scene.init(
      {
        bus: new EventBus(),
        commands: new CommandRegistry(),
        rng,
        loop: new GameLoop({ step() {}, render() {} }),
        tuning: structuredClone(tuning),
        debug: true,
        camera,
      },
      new ThreeScene(),
    );
    for (let i = 0; i < 90; i++) scene.step(SIM_DT, idle);
    scene.render(1, SIM_DT);
    const state = () => ({
      checksum: scene.query('replayChecksum'),
      player: structuredClone(scene.playerSnapshot()),
      rng: rng.getState(),
    });
    const before = state();
    const eye = camera.position.clone();

    const host = scene.photo()!;
    expect(host.origin.position).toEqual({ x: eye.x, y: eye.y, z: eye.z });
    const free = createPhotoCamera(host.origin, camera.fov, tuning.photo);
    const pose = {
      position: camera.position.clone(),
      rotation: camera.rotation.clone(),
    };
    for (let i = 0; i < 180; i++) {
      stepPhotoCamera(
        free,
        {
          move: { x: 1, y: 0.5, z: 1 },
          fast: true,
          look: { x: 0.01, y: 0 },
          fovDelta: 0,
          roll: 0,
        },
        SIM_DT,
        host,
        tuning.photo,
      );
      pose.position.set(free.position.x, free.position.y, free.position.z);
      pose.rotation.set(free.pitch, free.yaw, free.roll, 'YXZ');
      scene.render(1, 0, pose);
    }
    expect(camera.position.distanceTo(eye)).toBeGreaterThan(1);
    expect(camera.position.distanceTo(pose.position)).toBeLessThan(1e-6);
    expect(state()).toEqual(before);

    scene.render(1, 0);
    expect(camera.position.distanceTo(eye)).toBeLessThan(1e-6);
    expect(state()).toEqual(before);
  } finally {
    scene.dispose();
  }
});
