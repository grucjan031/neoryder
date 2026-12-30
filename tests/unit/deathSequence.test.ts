// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { PerspectiveCamera } from 'three';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { loadSettings } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { initPhysics } from '../../src/physics';
import { DeathSequence } from '../../src/scenes/deathSequence';

it.each([
  { reduceMotion: false, aspect: 1, tilt: true },
  { reduceMotion: false, aspect: 2.4, tilt: true },
  { reduceMotion: false, aspect: 1, tilt: false },
  { reduceMotion: true, aspect: 1, tilt: true },
])(
  'upadek nad podestem, ograniczenie ruchu $reduceMotion, proporcje $aspect, przechył $tilt',
  async ({ reduceMotion, aspect, tilt }) => {
    const rapier = await initPhysics();
    const world = new rapier.World({ x: 0, y: 0, z: 0 });
    world.createCollider(
      rapier.ColliderDesc.cuboid(3, 0.5, 3).setTranslation(0, 2.5, 0),
    );
    world.createCollider(
      rapier.ColliderDesc.cuboid(3, 0.1, 3)
        .setTranslation(0, 4, 0)
        .setSensor(true),
    );
    world.step();
    const settings = loadSettings();
    const previous = {
      reduceMotion: settings.reduceMotion,
      cameraTilt: settings.cameraTilt,
    };
    settings.reduceMotion = reduceMotion;
    settings.cameraTilt = tilt;
    const camera = new PerspectiveCamera(90, aspect, 0.1);
    const fall = new DeathSequence(
      {
        bus: new EventBus(),
        rng: new Rng('death'),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning,
        debug: false,
        camera,
      },
      'executor',
    );
    const pose = {
      position: { x: 0, y: 4.7, z: 0 },
      yaw: 0.2,
      pitch: 0.1,
      roll: 0,
      fov: 90,
    };
    const corner = camera.near * Math.sqrt(2 + aspect ** 2);
    const floor = 3 + Math.max(tuning.camera.deathClearanceM, corner);
    try {
      let lastY = pose.position.y;
      for (let i = 0; i < Math.ceil(tuning.run.deathLockS / SIM_DT); i++) {
        fall.step(SIM_DT);
        fall.render(pose, 1, world);
        expect(pose.position.y).toBeLessThanOrEqual(lastY);
        expect(pose.position.y).toBeGreaterThanOrEqual(floor - 0.001);
        lastY = pose.position.y;
      }
      expect(lastY).toBeCloseTo(reduceMotion ? 4.7 : floor, 3);
      expect(pose.roll).toBeCloseTo(
        reduceMotion || !tilt
          ? 0
          : (tuning.camera.deathRollDeg * Math.PI) / 180,
      );
      expect(fall.ready).toBe(true);
      expect(
        document.querySelector<HTMLElement>('.death-fade')!.style.opacity,
      ).toBe('1');
    } finally {
      Object.assign(settings, previous);
      fall.dispose();
      world.free();
    }
    expect(document.querySelector('.death-fade')).toBeNull();
  },
);
