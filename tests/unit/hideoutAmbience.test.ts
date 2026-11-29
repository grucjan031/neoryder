import { Group, InstancedMesh, Mesh } from 'three';
import { expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import hideout from '../../src/data/hub/hideout.json';
import data from '../../src/data/hub/hideoutAmbience.json';
import {
  HideoutAmbience,
  hideoutAmbience,
} from '../../src/render/city/hideoutAmbience';
import { hideoutAmbienceSchema } from '../../src/render/city/hideoutAmbienceSchema';
import { sourceFlicker } from '../../src/render/city/flicker';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { loadHubLayout } from '../../src/world/hubSchema';

function mount(
  seed = 'kamienna',
  overrides: Partial<typeof tuning.hideoutAmbience> = {},
) {
  const scene = new Group();
  const bus = new EventBus();
  const commands = new CommandRegistry();
  const settings = { ...tuning.hideoutAmbience, ...overrides };
  const ambience = new HideoutAmbience(scene, {
    bus,
    commands,
    rng: new Rng(seed),
    tuning: { ...tuning, hideoutAmbience: settings },
  });
  return { ambience, scene, bus, commands, settings };
}

it('waliduje kotwice stacji, zamkniętą paletę i kierunek przejazdu', () => {
  expect(hideoutAmbienceSchema.parse(data)).toEqual(hideoutAmbience);
  expect(hideoutAmbience.layoutId).toBe(hideout.id);
  const shaft = hideout.setPieces.find((piece) => piece.kind === 'lightShaft')!;
  expect(data.dust[0]!.top).toEqual(shaft.position);
  const water = hideout.setPieces.find(
    (piece) => piece.kind === 'waterSurface',
  )!;
  expect(
    data.drips.map(({ from, waterY }) => ({ ...from, y: waterY })),
  ).toEqual(water.drips);
  expect(
    data.steam
      .filter(({ kind }) => kind === 'fire')
      .map(({ position }) => position),
  ).toEqual(
    expect.arrayContaining([
      hideout.fires[0]!.position,
      hideout.fires[2]!.position,
    ]),
  );
  expect(hideout.lights.map(({ position }) => position)).toEqual(
    expect.arrayContaining([
      data.train.light,
      ...data.lamps.map(({ position }) => position),
    ]),
  );
  expect(
    hideoutAmbienceSchema.safeParse({
      ...data,
      train: { ...data.train, color: '#00e5ff' },
    }).success,
  ).toBe(false);
  expect(
    hideoutAmbienceSchema.safeParse({
      ...data,
      train: { ...data.train, to: data.train.from },
    }).success,
  ).toBe(false);
  expect(
    hideoutAmbienceSchema.safeParse({
      ...data,
      drips: [{ from: data.drips[0]!.from, waterY: 12 }],
    }).success,
  ).toBe(false);
});

it('w stałym kroku odtwarza przejazdy z seeda niezależnie od renderowania', () => {
  const seed = 'powtarzalny-przejazd';
  const rng = new Rng(seed).fork('hideout-train-light');
  const { min, max } = tuning.hideoutAmbience.trainIntervalS;
  const initial = rng.float(min, max);
  const second = initial + rng.float(min, max);
  const a = mount(seed);
  const b = mount(seed);
  const eventsA = vi.fn();
  const eventsB = vi.fn();
  a.bus.on('hideout_train_light_started', eventsA);
  b.bus.on('hideout_train_light_started', eventsB);
  for (let i = 1; i <= Math.ceil(second / SIM_DT); i++) {
    a.ambience.step(SIM_DT);
    b.ambience.step(SIM_DT);
    if (i % 137 === 0) b.ambience.render(0.4);
    const count = Number(i * SIM_DT >= initial) + Number(i * SIM_DT >= second);
    expect(eventsA).toHaveBeenCalledTimes(count);
    expect(eventsB).toHaveBeenCalledTimes(count);
  }
  expect(eventsB.mock.calls).toEqual(eventsA.mock.calls);
  expect(eventsA).toHaveBeenLastCalledWith({
    point: data.train.to,
    durationS: tuning.hideoutAmbience.trainDurationS,
  });
  a.ambience.dispose();
  b.ambience.dispose();
});

it('interpoluje reflektory i podbija jedno istniejące światło w czasie przejazdu', () => {
  const { ambience } = mount('przejazd', {
    trainIntervalS: { min: 40, max: 40 },
  });
  const layout = loadHubLayout(hideout);
  const dressing = ambience.dressingLayout(layout);
  const lampIndex = layout.lights!.findIndex(
    ({ position }) => position.x === data.train.light.x,
  );
  const lamp = dressing.lights![lampIndex]!;
  const base = layout.lights![lampIndex]!.intensity;
  const quad = ambience.root.getObjectByName('hideout-train-light')!;
  expect(dressing.lights).toHaveLength(layout.lights!.length);
  expect(quad.visible).toBe(false);
  expect(lamp.intensity).toBe(base);
  ambience.step(40.5);
  ambience.step(1);
  ambience.render(0);
  const firstX = quad.position.x;
  ambience.render(1);
  expect(quad.visible).toBe(true);
  expect(quad.position.x).toBeLessThan(firstX);
  expect(lamp.intensity).toBeGreaterThan(base);
  expect(layout.lights![lampIndex]!.intensity).toBe(base);
  ambience.step(4);
  ambience.render(1);
  expect(quad.visible).toBe(false);
  expect(lamp.intensity).toBe(base);
  ambience.dispose();
});

it('przejmuje tylko wybrane emitery i daje lampom wzory dostępnego migotania', () => {
  const { ambience, settings } = mount();
  const layout = loadHubLayout(hideout);
  const dressing = ambience.dressingLayout(layout);
  expect(dressing.ambientFx).toHaveLength(layout.ambientFx!.length - 6);
  expect(dressing.ambientFx).toEqual(
    expect.arrayContaining(
      layout.ambientFx!.filter(({ kind }) => kind === 'sparks'),
    ),
  );
  const changed = dressing.lights!.filter(
    (light, i) => light !== layout.lights![i],
  );
  expect(changed).toHaveLength(4);
  const buzz = changed.find(
    (light) => light.flicker?.pattern === 'buzz',
  )!.flicker;
  expect(sourceFlicker(buzz, 1, 42, false)).toBe(1);
  expect(sourceFlicker(buzz, 1, 42, true)).toBeLessThan(1);
  settings.lampBuzzStrength = 0;
  expect(sourceFlicker(buzz, 1, 42, true)).toBe(1);
  ambience.dispose();
});

it('ponownie używa buforów i nie przekracza limitów instancji', () => {
  const { ambience, settings } = mount('pule', {
    dustMax: 8,
    steamMax: 5,
    dripMax: 3,
  });
  const batches = ambience.root.children.filter(
    (child) => child instanceof InstancedMesh,
  );
  const buffers = batches.map((batch) => batch.instanceMatrix);
  expect(buffers.map((buffer) => buffer.count)).toEqual([8, 5, 3]);
  settings.dustMax = settings.steamMax = settings.dripMax = 100;
  for (let i = 0; i < 30; i++) {
    ambience.step(SIM_DT);
    ambience.render(0.5);
    batches.forEach((batch, index) => {
      expect(batch.instanceMatrix).toBe(buffers[index]);
      expect(batch.count).toBeLessThanOrEqual(buffers[index]!.count);
    });
  }
  expect(batches.map((batch) => batch.count)).toEqual([8, 5, 3]);
  settings.dustMax = settings.steamMax = settings.dripMax = 0;
  ambience.render(1);
  expect(batches.map((batch) => batch.count)).toEqual([0, 0, 0]);
  ambience.dispose();
});

it('usuwa siatki, materiały, geometrie i komendę przy dispose', () => {
  const { ambience, bus, commands, scene } = mount();
  const passes = vi.fn();
  bus.on('hideout_train_light_started', passes);
  expect(commands.execute('hub trainlight')).toContain('Reflektory');
  ambience.step(SIM_DT);
  expect(passes).toHaveBeenCalledTimes(1);
  const disposals = [];
  for (const mesh of ambience.root.children) {
    if (!(mesh instanceof Mesh)) continue;
    disposals.push(
      vi.spyOn(mesh.geometry, 'dispose'),
      vi.spyOn(mesh.material, 'dispose'),
    );
    if (mesh instanceof InstancedMesh)
      disposals.push(vi.spyOn(mesh, 'dispose'));
  }
  expect(disposals).toHaveLength(11);
  ambience.dispose();
  ambience.dispose();
  ambience.step(100);
  ambience.render(1);
  expect(scene.children).toHaveLength(0);
  expect(ambience.root.children).toHaveLength(0);
  expect(commands.execute('hub trainlight')).toContain('Nieznana komenda');
  expect(passes).toHaveBeenCalledTimes(1);
  for (const dispose of disposals) expect(dispose).toHaveBeenCalledTimes(1);
});
