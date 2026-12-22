import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import hideout from '../../src/data/hub/hideout.json';
import {
  HubKnives,
  KNIFE_RINGS,
  KNIVES_PER_ROUND,
  knifeScore,
} from '../../src/world/hubKnives';
import { loadHubLayout } from '../../src/world/hubSchema';

const t = tuning.hub;
const DT = 1 / 60;
const CENTER = { x: 20.61, y: 1.5, z: -6.9 };
const EYE = { x: CENTER.x + 3, y: 1.62, z: CENTER.z };
const LOOK_WEST = Math.PI / 2;

function setup(best = 0) {
  const bus = new EventBus();
  const sounds: string[] = [];
  bus.on('hub_toy', ({ kind }) => void sounds.push(kind));
  const sim = new HubKnives(CENTER, t, new Rng('noze'), bus, best);
  return { sim, sounds };
}

/** Kąty patrzenia, przy których drżąca dłoń trafia w punkt (u, v). */
function look(sim: HubKnives, u: number, v: number) {
  const sway = sim.aim(EYE, LOOK_WEST, 0)!;
  const drift = { u: sway.u, v: sway.v - (EYE.y - CENTER.y) };
  const across = u - drift.u;
  const w = EYE.x - CENTER.x;
  return {
    yaw: LOOK_WEST - Math.atan2(across, w),
    pitch: Math.atan2(v - drift.v - (EYE.y - CENTER.y), Math.hypot(w, across)),
  };
}

function round(sim: HubKnives, u: number, v: number) {
  const outcomes: (string | null)[] = [];
  for (let i = 0; i < KNIVES_PER_ROUND; i++) {
    const { yaw, pitch } = look(sim, u, v);
    expect(sim.throw(EYE, yaw, pitch)).toBe(true);
    for (let s = 0; s < 2; s += DT) {
      const outcome = sim.step(DT);
      if (outcome) outcomes.push(outcome);
    }
  }
  return outcomes;
}

describe('noże w filar', () => {
  it('punkty zależą od pola', () => {
    expect(knifeScore(0, 0)).toBe(10);
    KNIFE_RINGS.forEach(({ r, points }) =>
      expect(knifeScore(0, r)).toBe(points),
    );
    expect(knifeScore(0.4, 0.4)).toBe(0);
  });

  it('pięć środków to 50 punktów i rekord, a kolejny rzut zaczyna nową serię', () => {
    const { sim, sounds } = setup();
    expect(round(sim, 0, 0)).toEqual([
      'bull',
      'bull',
      'bull',
      'bull',
      'record',
    ]);
    expect(sim.total).toBe(50);
    expect(sim.best).toBe(50);
    expect(sounds).toEqual(Array(5).fill(['throw', 'stick']).flat());
    expect(round(sim, 0, 0).at(-1)).toBe('good');
    expect(sim.throws).toHaveLength(KNIVES_PER_ROUND);
  });

  it('pudła nie dają punktów ani rekordu', () => {
    const { sim, sounds } = setup();
    expect(round(sim, 0.7, 0)).toEqual([
      'miss',
      'miss',
      'miss',
      'miss',
      'poor',
    ]);
    expect(sim.best).toBe(0);
    expect(sounds.filter((s) => s === 'clang')).toHaveLength(5);
    // Nóż nie przelatuje przez mur obok filara.
    for (const knife of sim.throws) expect(knife.u).toBeLessThan(0.55);
  });

  it('nie da się rzucać zza linii, plecami do tarczy ani w trakcie przerwy', () => {
    const { sim } = setup();
    expect(sim.throw({ ...EYE, x: CENTER.x + 1.5 }, LOOK_WEST, 0)).toBe(false);
    expect(sim.throw(EYE, -LOOK_WEST, 0)).toBe(false);
    expect(sim.throw(EYE, LOOK_WEST, 0)).toBe(true);
    expect(sim.throw(EYE, LOOK_WEST, 0)).toBe(false);
  });

  it('drżenie dłoni nie pozwala trafiać na ślepo, ale mieści się w tarczy', () => {
    const { sim } = setup();
    const spread = Array.from({ length: 2000 }, (_, i) =>
      sim.aim(EYE, LOOK_WEST, 0, i / 20)!,
    ).map(({ u, v }) => Math.hypot(u, v - (EYE.y - CENTER.y)));
    const inside = spread.filter((d) => d <= KNIFE_RINGS[0].r).length;
    expect(inside / spread.length).toBeGreaterThan(0.02);
    expect(inside / spread.length).toBeLessThan(0.35);
    expect(Math.max(...spread)).toBeLessThan(0.3);
  });

  it('w kryjówce zza linii sięga się tarczy', () => {
    const layout = loadHubLayout(hideout);
    const board = layout.props!.find(({ kind }) => kind === 'knives')!;
    const line = layout.decor!.find(({ model }) => model === 'kz_throw_line')!;
    const gap = line.position.x - board.focus.position.x;
    expect(gap).toBeGreaterThan(t.knifeLineM);
    expect(gap).toBeLessThan(t.interactRangeM);
  });
});
