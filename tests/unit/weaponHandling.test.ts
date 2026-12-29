import { expect, it } from 'vitest';
import { Weapon } from '../../src/combat/weapons/weapon';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import {
  computeRunRewards,
  defaultMetaRules,
} from '../../src/progression/meta';
import { RunManager } from '../../src/world/run';
import { runStateSchema } from '../../src/world/runSchema';

const dt = 1 / 60;
function setup(id: string) {
  let pitch = 0;
  const gun = new Weapon(
    1,
    { bus: new EventBus(), rng: new Rng('bz1'), tuning },
    new Stats({ heatCapacity: 100, coolingRate: 45 }),
    {
      projectiles: { spawn: () => 1 },
      applyAimKick: (p) => {
        pitch += p;
      },
    },
    weaponDefinitions.get(id)!,
  );
  const step = (triggerHeld: boolean, aim = 0) =>
    gun.step(dt, {
      triggerHeld,
      aim,
      origin: { x: 0, y: 0, z: 0 },
      dir: { x: 0, y: 0, z: -1 },
    });
  return { gun, step, pitch: () => pitch };
}
it.each([0, 1])(
  'M417N: stożek pierwszego strzału i odrzut dziesięciu przy ADS %i',
  (aim) => {
    const { gun, step, pitch } = setup('rifle');
    step(true, aim);
    if (aim) expect(gun.halfAngleDeg).toBeLessThan(0.1);
    else expect(gun.halfAngleDeg).toBeGreaterThanOrEqual(2);
    const first = gun.halfAngleDeg;
    for (let i = 0; i < 100 && gun.shots < 10; i++) step(true, aim);
    expect(gun.shots).toBe(10);
    expect(gun.halfAngleDeg).toBeGreaterThan(first);
    expect(pitch()).toBeCloseTo(10.3 * 0.55 * (aim ? 0.6 : 1));
  },
);
it('AR-19 zachowuje mobilność, AUG-A9 ma mniejszy ruch modelu, SCAR-X i M260 wymagają stabilizacji', () => {
  const walk = (id: string) => {
    const { gun } = setup(id);
    gun.step(dt, {
      triggerHeld: false,
      moving: true,
      origin: { x: 0, y: 0, z: 0 },
      dir: { x: 0, y: 0, z: -1 },
    });
    return gun.halfAngleDeg;
  };
  expect(walk('ar19')).toBeLessThan(walk('augA9'));
  expect(walk('augA9')).toBeLessThan(walk('scarX'));
  expect(walk('scarX')).toBeLessThan(walk('m260'));
  const recoil = (id: string) => weaponDefinitions.get(id)!.recoilScale!;
  expect(recoil('augA9')).toBeLessThan(recoil('ar19'));
  expect(recoil('ar19')).toBeLessThan(recoil('rifle'));
  expect(recoil('rifle')).toBeLessThan(recoil('scarX'));
});

it('FAMAS kończy serię po puszczeniu spustu i przerywa przy przegrzaniu', () => {
  const { gun, step } = setup('famasF3');
  step(true);
  for (let i = 1; i <= 8; i++) {
    step(false);
    expect(gun.shots).toBe(1 + Math.floor(i / 4));
  }
  for (let i = 0; i < 20; i++) step(false);
  step(true);
  gun.overheat();
  for (let i = 0; i < 120; i++) step(false);
  expect(gun.shots).toBe(4);
});
it('ruch poszerza stożek z biodra i traci wpływ w pełnym ADS', () => {
  const { gun } = setup('rifle');
  const sample = (
    aim: number,
    moving: boolean,
    sprinting: boolean,
    airborne: boolean,
  ) => {
    gun.step(dt, {
      triggerHeld: false,
      aim,
      moving,
      sprinting,
      airborne,
      origin: { x: 0, y: 0, z: 0 },
      dir: { x: 0, y: 0, z: -1 },
    });
    return gun.halfAngleDeg;
  };
  const hip = sample(0, false, false, false);
  const walk = sample(0, true, false, false);
  expect(walk).toBeGreaterThan(hip);
  expect(sample(0, true, true, true)).toBeCloseTo(
    walk * tuning.weapons.sprintSpreadScale * tuning.weapons.airSpreadScale,
  );
  expect(sample(1, true, true, true)).toBe(sample(1, false, false, false));
});
it('FAMAS buforuje całą kolejną serię przy końcu przerwy między seriami', () => {
  const { gun, step } = setup('famasF3');
  step(true);
  for (let frame = 1; frame <= 27; frame++) {
    step(frame === 2 || frame === 26);
    if (frame >= 8 && frame < 27) expect(gun.shots).toBe(3);
  }
  expect(gun.shots).toBe(4);
  for (let frame = 0; frame < 40; frame++) step(false);
  expect(gun.shots).toBe(6);
});
it('M260 wolniej stygnie i dłużej pozostaje zablokowany niż ACR-X', () => {
  const heavy = setup('m260'),
    light = setup('acrX');
  heavy.gun.overheat();
  light.gun.overheat();
  for (let i = 0; i < Math.ceil(tuning.weapons.overheatLockS / dt); i++) {
    heavy.step(false);
    light.step(false);
  }
  expect(heavy.gun.overheated).toBe(true);
  expect(light.gun.overheated).toBe(false);
  expect(heavy.gun.heat.current).toBeGreaterThan(light.gun.heat.current);
});
it('premia za dwa zabójstwa i odczyt stanu bez licznika', () => {
  const summary = {
    outcome: 'death' as const,
    kills: 2,
    roomsCleared: 0,
    elitesCleared: 0,
  };
  const calc = (headshotKills: number) =>
    computeRunRewards(
      { ...summary, headshotKills },
      defaultMetaRules.threat[0]!,
      defaultMetaRules.progression.rewards,
    );
  expect(calc(2)).toEqual({
    ...calc(0),
    data: calc(0).data + 2,
    xp: calc(0).xp + 4,
  });
  const manager = new RunManager(new EventBus(), () => ({
    sectorId: 'bz1',
    layers: [[{ id: 'end', index: 0, layer: 1, type: 'boss', next: [] }]],
  }));
  const state = manager.newRun('bz1', 'blade');
  delete state.stats.headshotKills;
  expect(runStateSchema.parse(state).stats.headshotKills).toBe(0);
});
