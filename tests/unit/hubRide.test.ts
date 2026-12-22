import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import en from '../../src/data/i18n/en/hub/ride.pl.json';
import hideout from '../../src/data/hub/hideout.json';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { missionDefinitions } from '../../src/world/missions';
import {
  HubRide,
  hubRide,
  planRide,
  rideSchema,
} from '../../src/world/hubRide';
import { RIDE_LEVER, loopPose } from '../../src/scenes/hubRideView';

const t = tuning.hub;
const car = { center: { x: 0, y: 0, z: 0 }, half: t.rideCarHalfM };
const inside = { x: 1, y: 0, z: 0 };
const all = new Set(missionDefinitions.keys());

const create = () => {
  const bus = new EventBus();
  const kinds: string[] = [];
  bus.on('hub_toy', ({ kind }) => kinds.push(kind));
  return { ride: new HubRide(car, t, bus), kinds };
};

it('rozkład: poprawne misje, tłumaczenie z tymi samymi przystankami', () => {
  for (const { after } of hubRide.stops)
    if (after) expect(missionDefinitions.has(after), after).toBe(true);
  const translated = rideSchema.parse(en);
  expect(translated.stops.map(({ id, after }) => [id, after])).toEqual(
    hubRide.stops.map(({ id, after }) => [id, after]),
  );
  expect(translated.depart).toHaveLength(hubRide.depart.length);
  expect(translated.terminus).toHaveLength(hubRide.terminus.length);
});

it('kurs zna tylko otwarte przystanki, a najnowszy jest zawsze', () => {
  for (let seed = 0; seed < 20; seed++) {
    const first = planRide(hubRide, new Set(), new Rng(`a${seed}`));
    expect(first).toHaveLength(4);
    expect(first.slice(1, 3)).toEqual(
      hubRide.stops.slice(0, 2).map(({ text }) => text),
    );
    const late = planRide(hubRide, all, new Rng(`b${seed}`));
    expect(late[2]).toBe(hubRide.stops.at(-1)!.text);
    expect(hubRide.terminus).toContain(late[3]);
  }
});

it('trzy odcinki: rozpęd, jazda, hamowanie, zapowiedź; na końcu tunel gaśnie', () => {
  const { ride, kinds } = create();
  const lines = planRide(hubRide, all, new Rng('kurs'));
  expect(ride.start(lines)).toBe(lines[0]);
  expect(ride.start(lines)).toBeNull();
  const said: string[] = [];
  let top = 0;
  let ended = false;
  for (let i = 0; i < 90 / SIM_DT && !ended; i++) {
    const event = ride.step(SIM_DT, inside);
    top = Math.max(top, ride.speed);
    if (event === 'end') ended = true;
    else if (event && event !== 'left') {
      said.push(event.say);
      expect(ride.speed).toBeLessThan(0.02);
    }
  }
  expect(ended).toBe(true);
  expect(said).toEqual(lines.slice(1));
  expect(top).toBeGreaterThan(0.98);
  expect(ride.active).toBe(false);
  expect(kinds.filter((k) => k === 'rideChime')).toHaveLength(3);
  expect(kinds.filter((k) => k === 'rideBrake')).toHaveLength(3);
  expect(kinds.filter((k) => k === 'rideJoint').length).toBeGreaterThan(9);
  for (let i = 0; i < 2 / SIM_DT; i++) ride.step(SIM_DT, inside);
  expect(ride.dark).toBe(0);
});

it('wyjście z wagonu przerywa kurs', () => {
  const { ride } = create();
  ride.start(['a', 'b']);
  for (let i = 0; i < 60; i++) ride.step(SIM_DT, inside);
  expect(ride.step(SIM_DT, { x: 1, y: 0, z: 3 })).toBe('left');
  expect(ride.active).toBe(false);
  expect(ride.speed).toBe(0);
});

it('nastawnik w układzie leży tam, gdzie jego gniazdo na pulpicie', () => {
  const lever = hideout.props.find(({ kind }) => kind === 'ride')!.focus
    .position;
  const wagon = hideout.decor.find(
    ({ model }) => model === 'kz_home_wagon',
  )!.position;
  expect(lever.x - RIDE_LEVER.x).toBeCloseTo(wagon.x, 3);
  expect(lever.y - RIDE_LEVER.y).toBeCloseTo(wagon.y + 0.95, 3);
  expect(lever.z - RIDE_LEVER.z).toBeCloseTo(wagon.z, 3);
});

it('kolejka na makiecie trzyma się toru z modelu', () => {
  const source = readFileSync('tools/blender/sets/kz_diorama.py', 'utf8');
  expect(source).toContain('LOOP = (.78, .31)');
  const a = loopPose(0);
  expect([a.x, a.z]).toEqual([-0.78, 0.31]);
  let last = a;
  for (let s = 0.01; s < 10; s += 0.01) {
    const next = loopPose(s);
    expect(Math.hypot(next.x - last.x, next.z - last.z)).toBeLessThan(0.0101);
    last = next;
  }
});
