import { expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import {
  FERRY_DAVIT,
  FERRY_QUAY,
  FERRY_ROUTE,
  FERRY_STACK,
  HubFerry,
} from '../../src/world/hubFerry';

const WATER = -1.12;
/** Połowa szerokości łodzi z oponami i zasięg ramienia żurawika (`kz_ferry.py`). */
const HALF_WIDTH = 0.86;
const ARM_M = 2.6;

function run(seed: string) {
  const bus = new EventBus();
  const sounds: string[] = [];
  bus.on('hub_ferry', ({ kind }) => void sounds.push(kind));
  const t = structuredClone(tuning.hub);
  return { ferry: new HubFerry(WATER, t, new Rng(seed), bus), sounds, t };
}

it('łódź dobija, żurawik stawia trzy skrzynki i łódź odpływa', () => {
  const { ferry, sounds } = run('poranek');
  let docks = 0;
  let previous = ferry.pose();
  while (!ferry.active) ferry.step(SIM_DT);
  while (ferry.active) {
    if (ferry.step(SIM_DT)) docks++;
    const pose = ferry.pose();
    // Pomost (z −4,45, x 21,6–26,8) i krawędź peronu (z −6).
    if (pose.boat.x > 21.6)
      expect(pose.boat.z - HALF_WIDTH).toBeGreaterThan(-4.45);
    expect(pose.boat.z - HALF_WIDTH).toBeGreaterThan(-6);
    // Kleszcze i skrzynki nie przeskakują, ramię dosięga wózka.
    const reach = Math.hypot(
      pose.tongs.x - FERRY_DAVIT.x,
      pose.tongs.z - FERRY_DAVIT.z,
    );
    expect(reach).toBeLessThan(ARM_M);
    expect(reach).toBeGreaterThan(0.6);
    pose.crates.forEach((crate, i) => {
      const was = previous.crates[i]!;
      expect(
        Math.hypot(crate.x - was.x, crate.y - was.y, crate.z - was.z),
      ).toBeLessThan(0.08);
    });
    previous = pose;
  }
  expect(docks).toBe(1);
  expect(ferry.delivered).toBe(true);
  expect(sounds.filter((s) => s === 'dock')).toHaveLength(1);
  expect(sounds.filter((s) => s === 'winch')).toHaveLength(3);
  expect(sounds.filter((s) => s === 'crate')).toHaveLength(3);
  expect(sounds.filter((s) => s === 'pole').length).toBeGreaterThan(10);
  expect(ferry.pose().crates).toEqual(FERRY_QUAY);
  // Jedna dostawa na poranek.
  for (let i = 0; i < 60 * 600; i++) ferry.step(SIM_DT);
  expect(ferry.active).toBe(false);
});

it('łódź znika w tunelu, a komenda zaczyna kurs od nowa', () => {
  const { ferry } = run('komenda');
  ferry.force();
  expect(ferry.pose().boat.x).toBeCloseTo(FERRY_ROUTE.tunnelX, 5);
  ferry.step(-1);
  expect(ferry.pose().boat.x).toBeCloseTo(FERRY_ROUTE.tunnelX, 5);
  while (!ferry.delivered) ferry.step(SIM_DT);
  ferry.force();
  expect(ferry.delivered).toBe(false);
});

it('kolizja obejmuje wszystkie skrzynki na peronie', () => {
  const { position, size } = FERRY_STACK;
  for (const spot of FERRY_QUAY) {
    expect(Math.abs(spot.x - position.x) + 0.31).toBeLessThanOrEqual(
      size.x / 2 + 0.02,
    );
    expect(spot.y + 0.34).toBeLessThanOrEqual(size.y + 0.06);
  }
});
