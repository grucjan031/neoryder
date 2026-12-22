import { expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import {
  HubNightTrain,
  NIGHT_TRAIN_TRACK,
} from '../../src/world/hubNightTrain';

const { tunnelX, stopX } = NIGHT_TRAIN_TRACK;

function run(seed: string) {
  const bus = new EventBus();
  const sounds: string[] = [];
  bus.on('hub_night_train', ({ kind, point }) => {
    expect(point.z).toBe(NIGHT_TRAIN_TRACK.z);
    sounds.push(kind);
  });
  return {
    train: new HubNightTrain(new Rng(seed), structuredClone(tuning.hub), bus),
    sounds,
  };
}

it('drezyna dojeżdża, staje z zapaloną latarnią i wraca do tunelu', () => {
  const { train, sounds } = run('nocna');
  const t = tuning.hub;
  let waitS = 0;
  while (!train.active) {
    train.step(SIM_DT);
    waitS += SIM_DT;
  }
  expect(waitS).toBeGreaterThanOrEqual(t.nightTrainFirstS.min);
  expect(waitS).toBeLessThanOrEqual(t.nightTrainFirstS.max + 1);
  let stops = 0;
  let brightest = 0;
  let nearest = Infinity;
  let fastest = 0;
  while (train.active) {
    if (train.step(SIM_DT)) stops++;
    if (train.phase !== 'hold') expect(train.lantern).toBe(0);
    brightest = Math.max(brightest, train.lantern);
    nearest = Math.min(nearest, train.x);
    fastest = Math.max(fastest, Math.abs(train.x - train.previousX) / SIM_DT);
  }
  expect(stops).toBe(1);
  expect(brightest).toBe(1);
  expect(nearest).toBeCloseTo(stopX, 1);
  expect(train.x).toBeCloseTo(tunnelX, 0);
  expect(fastest).toBeLessThan(5);
  expect(sounds.filter((s) => s === 'stop')).toHaveLength(1);
  expect(sounds.filter((s) => s === 'joint').length).toBeGreaterThan(12);
});

it('następny przejazd dopiero po odstępie, a czas nie cofa się', () => {
  const { train } = run('odstep');
  train.force();
  expect(train.step(-1)).toBe(false);
  expect(train.x).toBe(tunnelX);
  const pass = 2 * tuning.hub.nightTrainRollS + tuning.hub.nightTrainHoldS;
  for (let s = 0; s < pass + 1; s += SIM_DT) train.step(SIM_DT);
  expect(train.active).toBe(false);
  const quiet = tuning.hub.nightTrainIntervalS.min - pass - 2;
  for (let s = 0; s < quiet; s += SIM_DT) train.step(SIM_DT);
  expect(train.active).toBe(false);
});
