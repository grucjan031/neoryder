import { describe, expect, it } from 'vitest';
import {
  createPhotoCamera,
  defaultPhotoSettings,
  parsePhotoSettings,
  photoFileName,
  photoFilters,
  photoFilterString,
  photoFrameRect,
  stepPhotoCamera,
  type PhotoCameraInput,
  type PhotoHost,
} from '../../src/core/photo';
import { tuning } from '../../src/core/tuning';
import { distance, type Vec3 } from '../../src/core/math';
import {
  initPhysics,
  CollisionGroup,
  interactionGroups,
} from '../../src/physics';
import { createPhotoHost } from '../../src/physics/photoHost';

const t = tuning.photo;
const idle: PhotoCameraInput = {
  move: { x: 0, y: 0, z: 0 },
  fast: false,
  look: { x: 0, y: 0 },
  fovDelta: 0,
  roll: 0,
};
const free: PhotoHost = {
  origin: { position: { x: 1, y: 1.6, z: 2 }, yaw: 0.4, pitch: -0.1 },
  sweep: (_from, to) => ({ ...to }),
};

function run(
  fps: number,
  seconds: number,
  input: Partial<PhotoCameraInput>,
  host: PhotoHost = free,
  camera = createPhotoCamera(host.origin, 75, t),
) {
  for (let i = 0; i < Math.round(fps * seconds); i++)
    stepPhotoCamera(camera, { ...idle, ...input }, 1 / fps, host, t);
  return camera;
}

describe('kamera trybu foto', () => {
  it('startuje dokładnie w oczach gracza', () => {
    const camera = createPhotoCamera(free.origin, 75, t);
    expect(camera.position).toEqual(free.origin.position);
    expect([camera.yaw, camera.pitch, camera.roll, camera.fov]).toEqual([
      0.4, -0.1, 0, 75,
    ]);
  });

  it('dochodzi w to samo miejsce przy 30 i 144 klatkach na sekundę', () => {
    const move = { move: { x: 0.5, y: 0.2, z: 1 } };
    const slow = run(30, 2, move);
    const fast = run(144, 2, move);
    run(30, 1, {}, free, slow);
    run(144, 1, {}, free, fast);
    expect(distance(slow.position, free.origin.position)).toBeGreaterThan(5);
    expect(distance(slow.position, fast.position)).toBeLessThan(0.01);
  });

  it('idzie w kierunku patrzenia, a Shift przyspiesza trzykrotnie', () => {
    const level: PhotoHost = {
      ...free,
      origin: { position: { x: 0, y: 2, z: 0 }, yaw: 0, pitch: 0 },
    };
    const walk = run(60, 1, { move: { x: 0, y: 0, z: 1 } }, level);
    const sprint = run(
      60,
      1,
      { move: { x: 0, y: 0, z: 1 }, fast: true },
      level,
    );
    expect(walk.position.x).toBeCloseTo(0);
    expect(walk.position.z).toBeLessThan(-2);
    expect(sprint.position.z / walk.position.z).toBeCloseTo(t.fastMultiplier);
  });

  it('nie wychodzi poza kulę wokół gracza', () => {
    for (const move of [
      { x: 0, y: 0, z: 1 },
      { x: 1, y: 1, z: -1 },
    ]) {
      const camera = run(60, 20, { move, fast: true });
      expect(
        distance(camera.position, free.origin.position),
      ).toBeLessThanOrEqual(t.rangeM + 1e-6);
    }
  });

  it('trzyma granice pola widzenia, przechyłu i pochylenia', () => {
    const wide = run(60, 4, { fovDelta: 5, roll: 1, look: { x: 0, y: -1 } });
    expect(wide.fov).toBeCloseTo(t.maxFovDeg, 3);
    expect(wide.roll).toBeCloseTo((t.maxRollDeg * Math.PI) / 180);
    expect(wide.pitch).toBeCloseTo((t.maxPitchDeg * Math.PI) / 180);
    const narrow = run(60, 4, { fovDelta: -5, roll: -1, look: { x: 0, y: 1 } });
    expect(narrow.fov).toBeCloseTo(t.minFovDeg, 3);
    expect(narrow.roll).toBeCloseTo((-t.maxRollDeg * Math.PI) / 180);
    expect(createPhotoCamera(free.origin, 8, t).fov).toBe(t.minFovDeg);
  });

  it('zatrzymuje się na ścianie i zsuwa wzdłuż niej', async () => {
    const rapier = await initPhysics();
    const world = new rapier.World({ x: 0, y: 0, z: 0 });
    world.createCollider(
      rapier.ColliderDesc.cuboid(20, 20, 0.5)
        .setTranslation(0, 0, -3)
        .setCollisionGroups(interactionGroups(CollisionGroup.World, 0xffff)),
    );
    world.step();
    const host = createPhotoHost(
      world,
      { position: { x: 0, y: 2, z: 0 }, rotation: { x: 0, y: 0 } },
      tuning,
    );
    const straight = run(60, 3, { move: { x: 0, y: 0, z: 1 } }, host);
    expect(straight.position.z).toBeGreaterThan(-2.5 + t.radiusM - 0.02);
    expect(straight.position.z).toBeLessThan(-2);
    const slanted = run(60, 3, { move: { x: 1, y: 0, z: 1 } }, host);
    expect(slanted.position.z).toBeGreaterThan(-2.5 + t.radiusM - 0.02);
    expect(slanted.position.x).toBeGreaterThan(4);
    const bodies = world.bodies.len();
    const colliders = world.colliders.len();
    host.sweep(host.origin.position, { x: 0, y: 2, z: -9 } as Vec3);
    expect([world.bodies.len(), world.colliders.len()]).toEqual([
      bodies,
      colliders,
    ]);
    world.free();
  });
});

describe('filtr, kadr, plik i zapis ustawień', () => {
  it('składa jeden napis filtra dla podglądu i pliku', () => {
    expect(photoFilterString(defaultPhotoSettings())).toBe('none');
    const settings = {
      ...defaultPhotoSettings(),
      filter: 'noir',
      brightness: 120,
      saturation: 0,
    };
    expect(photoFilterString(settings)).toBe(
      'grayscale(1) contrast(1.3) brightness(1.14) brightness(1.2) saturate(0)',
    );
    expect(photoFilters.presets.map((p) => p.id)).toEqual([
      'none',
      'neon',
      'rain',
      'crt',
      'noir',
      'faded',
    ]);
  });

  it.each([
    ['full', { x: 0, y: 0, width: 1920, height: 1080 }],
    ['16x9', { x: 0, y: 0, width: 1920, height: 1080 }],
    ['21x9', { x: 0, y: 128, width: 1920, height: 823 }],
    ['1x1', { x: 420, y: 0, width: 1080, height: 1080 }],
    ['4x5', { x: 528, y: 0, width: 864, height: 1080 }],
    ['9x16', { x: 656, y: 0, width: 608, height: 1080 }],
  ])('kadr %s', (frame, rect) => {
    expect(photoFrameRect(1920, 1080, frame)).toEqual(rect);
  });

  it('nazywa plik sceną i czasem lokalnym', () => {
    expect(photoFileName('mission', new Date(2026, 0, 5, 7, 8, 9))).toBe(
      'neoryder-mission-20260105-070809.png',
    );
  });

  it('zepsuty wpis daje ustawienia domyślne, dobry wraca bez zmian', () => {
    for (const raw of [
      null,
      '{',
      '7',
      '"noir"',
      '{"filter":"sepia"}',
      '{"brightness":900}',
      '{"frame":"3x2"}',
      '{"grid":"tak"}',
    ])
      expect(parsePhotoSettings(raw)).toEqual(defaultPhotoSettings());
    const saved = {
      ...defaultPhotoSettings(),
      filter: 'crt',
      frame: '21x9',
      grid: true,
      vignette: 40,
    };
    expect(parsePhotoSettings(JSON.stringify(saved))).toEqual(saved);
  });
});
