import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { BILLIARD_TABLE, HubBilliard } from '../../src/world/hubBilliard';
import { BOAT_STREAM, HubBoats } from '../../src/world/hubBoats';

const t = tuning.hub;
const DT = 1 / 60;

function table(seed = 'stol') {
  const bus = new EventBus();
  const sounds: string[] = [];
  bus.on('hub_toy', ({ kind }) => sounds.push(kind));
  const sim = new HubBilliard({ x: 0, y: 0, z: 0 }, t, new Rng(seed), bus);
  return { sim, sounds };
}
function settle(sim: HubBilliard): { outcome: string | null; steps: number } {
  for (let steps = 1; steps < 60 * 40; steps++) {
    const outcome = sim.step(DT);
    if (outcome) return { outcome, steps };
  }
  return { outcome: null, steps: -1 };
}

describe('bilard w barze', () => {
  it('rozbicie porusza romb, bile stają i zostają na stole albo w łuzie', () => {
    const { sim, sounds } = table();
    expect(sim.left).toBe(9);
    const before = sim.balls.map((b) => b.x);
    expect(sim.strike(-Math.PI / 2)).toBe(true);
    expect(sim.strike(0)).toBe(false);
    const { outcome, steps } = settle(sim);
    expect(outcome).not.toBeNull();
    expect(steps * DT).toBeLessThan(15);
    expect(sounds[0]).toBe('cue');
    expect(sounds).toContain('click');
    expect(
      sim.balls.filter((b, i) => Math.abs(b.x - before[i]!) > 0.02).length,
    ).toBeGreaterThan(4);
    for (const b of sim.balls)
      if (b.potted === null) {
        expect(Math.abs(b.x)).toBeLessThanOrEqual(BILLIARD_TABLE.halfX + 0.1);
        expect(Math.abs(b.z)).toBeLessThanOrEqual(BILLIARD_TABLE.halfZ + 0.1);
      }
  });

  it('partia gra się do końca: bile nie giną, a po ostatniej stół ustawia się od nowa', () => {
    const { sim } = table('partia');
    const rng = new Rng('gracz');
    let cleared = false;
    for (let shot = 0; shot < 900 && !cleared; shot++) {
      expect(sim.strike(rng.float(0, Math.PI * 2))).toBe(true);
      const { outcome } = settle(sim);
      expect(outcome).not.toBeNull();
      expect(sim.balls[0]!.potted).toBeNull();
      cleared = outcome === 'clear';
    }
    expect(cleared).toBe(true);
    expect(sim.ready).toBe(false);
    for (let i = 0; i <= t.billiardRerackS / DT + 1; i++) sim.step(DT);
    expect(sim.ready).toBe(true);
    expect(sim.left).toBe(9);
  });

  it('linia celowania kończy się na pierwszej bili albo na bandzie', () => {
    const { sim } = table();
    const rack = sim.aim(-Math.PI / 2);
    expect(rack.hit).toBe(true);
    expect(rack.x).toBeLessThan(0.5);
    const back = sim.aim(Math.PI / 2);
    expect(back.hit).toBe(false);
    expect(back.x).toBeCloseTo(-BILLIARD_TABLE.halfX + BILLIARD_TABLE.ballR);
  });

  it('ten sam seed daje tę samą partię', () => {
    const run = () => {
      const { sim } = table('x');
      sim.strike(-1.5);
      settle(sim);
      return sim.balls.map(({ x, z }) => [x, z]);
    };
    expect(run()).toEqual(run());
  });
});

describe('papierowe łódki', () => {
  const quay = { x: -18.3, y: 0.12, z: -6 };
  const make = () => {
    const bus = new EventBus();
    let splashes = 0;
    bus.on('hub_toy', ({ kind }) => (splashes += kind === 'boat' ? 1 : 0));
    const sim = new HubBoats(-1.12, t, new Rng('woda'), bus);
    return { sim, splashes: () => splashes };
  };

  it('zsuwa się z nabrzeża na wodę, płynie na wschód i gaśnie w tunelu', () => {
    const { sim, splashes } = make();
    expect(sim.launch(quay)).toBe(true);
    expect(sim.launch(quay)).toBe(false);
    expect(splashes()).toBe(1);
    const boat = sim.boats.at(-1)!;
    for (let i = 0; i < t.boatDropS / DT + 2; i++) sim.step(DT);
    expect(boat.position.y).toBeCloseTo(-1.12, 1);
    let x = boat.position.x;
    let jump = 0;
    for (let i = 0; i < 60 * 240 && sim.boats.includes(boat); i++) {
      sim.step(DT);
      expect(boat.position.x).toBeGreaterThanOrEqual(x);
      x = boat.position.x;
      jump = Math.max(jump, Math.abs(boat.position.z - boat.previous.z));
    }
    expect(sim.boats).not.toContain(boat);
    expect(boat.position.x).toBeGreaterThanOrEqual(BOAT_STREAM.toX);
    expect(boat.light).toBeCloseTo(0, 1);
    expect(jump).toBeLessThan(0.02);
    expect(Math.abs(boat.position.z)).toBeLessThan(
      t.boatLaneM + t.boatWanderM + 0.01,
    );
  });

  it('cudze łódki dopływają same, a limit nie jest przekraczany', () => {
    const { sim } = make();
    expect(sim.boats).toHaveLength(t.boatInitialCount);
    let most = 0;
    for (let i = 0; i < 60 * 60 * 6; i++) {
      if (i % 90 === 0) sim.launch(quay);
      sim.step(DT);
      most = Math.max(most, sim.boats.length);
    }
    expect(most).toBe(t.boatMax);
  });
});
