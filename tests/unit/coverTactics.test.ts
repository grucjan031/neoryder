import { describe, expect, it } from 'vitest';
import type {
  CoverMapConfig,
  CoverPoint,
} from '../../src/enemies/cover/coverMap';
import {
  CoverTactics,
  type CoverInput,
  type CoverPhase,
  type CoverTacticsConfig,
} from '../../src/enemies/cover/coverTactics';
import { Rng } from '../../src/core/rng';

const mapConfig = { peekStepM: 0.8 } as CoverMapConfig;
const config: CoverTacticsConfig = {
  travelTimeoutS: 4,
  settleS: 0.2,
  hideMinS: 0.6,
  hideMaxS: 1.4,
  peekOutS: 0.25,
  minTelegraphS: 0.45,
  peekHoldS: 1.2,
  hitHoldS: 0.15,
  peekInS: 0.25,
  blindFireS: 1,
  blindFireChance: 0,
  reloadS: 1.5,
  leaveS: 0.2,
  flankReactionS: 0.35,
  maxPeeks: 3,
  maxStayS: 12,
};
const point: CoverPoint = {
  id: 0,
  position: { x: 0, y: 0, z: 0 },
  normal: { x: 0, z: 1 },
  height: 'low',
  peeks: ['over', 'right'],
  blockIndex: 0,
};
const calm: CoverInput = {
  atPoint: true,
  arrived: true,
  threat: { x: 0, y: 1.5, z: -9 },
  threatVisibleFromPoint: false,
  hitTakenS: Infinity,
  mayShoot: true,
  shotsDone: false,
  needsReload: false,
};
const dt = 1 / 60;

function start(over: Partial<CoverTacticsConfig> = {}) {
  const tactics = new CoverTactics({ ...config, ...over }, mapConfig);
  tactics.start({ point, side: 'right' }, new Rng('t'));
  return tactics;
}
/** Przebieg do końca: kolejne fazy, czasy ich trwania i komendy. */
function run(tactics: CoverTactics, input: CoverInput, steps = 3000) {
  const log: { phase: CoverPhase; s: number; fire: string }[] = [];
  for (let i = 0; i < steps && tactics.phase; i++) {
    const command = tactics.step(dt, input);
    if (!tactics.phase) {
      expect(command.done).toBe(true);
      break;
    }
    const last = log.at(-1);
    if (last?.phase === tactics.phase) last.s += dt;
    else log.push({ phase: tactics.phase, s: dt, fire: command.fire });
  }
  return log;
}
/** Krok do wskazanej fazy. */
function until(tactics: CoverTactics, phase: CoverPhase, input = calm) {
  for (let i = 0; i < 1000 && tactics.phase !== phase; i++)
    tactics.step(dt, input);
  expect(tactics.phase).toBe(phase);
}

describe('taktyka osłony', () => {
  it('pełny cykl z limitem wychyleń', () => {
    const log = run(start(), calm);
    const cycle = ['hide', 'peekOut', 'peekHold', 'peekIn'];
    expect(log.map((e) => e.phase)).toEqual([
      'settle',
      ...cycle,
      ...cycle,
      ...cycle,
      'hide',
      'leave',
    ]);
  });

  it('strzela dopiero po pełnej zapowiedzi', () => {
    const tactics = start({ peekOutS: 0.1 });
    let telegraph = 0;
    for (let i = 0; i < 1000; i++) {
      const command = tactics.step(dt, calm);
      if (command.fire !== 'none') break;
      if (tactics.phase === 'peekOut') {
        expect(command.expose).toBe(true);
        expect(command.moveTo).toEqual({ x: 0.8, y: 0, z: 0 });
        telegraph += dt;
      }
    }
    expect(tactics.phase).toBe('peekHold');
    expect(telegraph).toBeGreaterThanOrEqual(config.minTelegraphS - 1e-9);
  });

  it('strzał na ślepo też ma zapowiedź i nie wychyla', () => {
    const tactics = start({ blindFireChance: 1 });
    until(tactics, 'blindFire');
    let quiet = 0;
    let command = tactics.step(dt, calm);
    while (command.fire === 'none') {
      quiet += dt;
      command = tactics.step(dt, calm);
    }
    expect(command).toMatchObject({ fire: 'blind', expose: false });
    expect(quiet).toBeGreaterThanOrEqual(config.minTelegraphS - 2 * dt);
  });

  it('bez żetonu nie wychyla się, ale w końcu zmienia miejsce', () => {
    const log = run(start(), { ...calm, mayShoot: false });
    expect(log.map((e) => e.phase)).toEqual(['settle', 'hide', 'leave']);
  });

  it('przeładowuje za osłoną i nie utyka przy ciągłym przeładowaniu', () => {
    const log = run(start(), { ...calm, needsReload: true });
    expect(log.map((e) => e.phase)).toContain('reload');
    expect(log.at(-1)!.phase).toBe('leave');
  });

  it('zajście z boku: wychodzi po krótkim opóźnieniu', () => {
    const tactics = start();
    until(tactics, 'hide');
    let s = 0;
    for (; tactics.phase === 'hide'; s += dt)
      tactics.step(dt, { ...calm, threatVisibleFromPoint: true });
    expect(tactics.phase).toBe('leave');
    expect(s).toBeGreaterThanOrEqual(config.flankReactionS - 1e-9);
    expect(s).toBeLessThan(config.flankReactionS + 2 * dt);
  });

  it('trafienie skraca wychylenie', () => {
    const tactics = start();
    until(tactics, 'peekHold');
    let s = 0;
    for (; tactics.phase === 'peekHold'; s += dt)
      tactics.step(dt, { ...calm, hitTakenS: 0 });
    expect(s).toBeLessThanOrEqual(config.hitHoldS + 2 * dt);
  });

  it('dojście ma limit czasu, a przerwanie czyści stan', () => {
    const stuck = start();
    const log = run(stuck, { ...calm, atPoint: false, arrived: false });
    expect(log.map((e) => e.phase)).toEqual(['travel']);
    expect(log[0]!.s).toBeCloseTo(config.travelTimeoutS, 1);
    const tactics = start();
    until(tactics, 'peekHold');
    tactics.cancel();
    expect([tactics.phase, tactics.point, tactics.side]).toEqual([
      null,
      null,
      null,
    ]);
    expect(tactics.step(dt, calm)).toMatchObject({ done: true, fire: 'none' });
  });

  const random = (seed: number) => {
    const inputs = new Rng(seed);
    const choices = new Rng(seed + 1);
    const tactics = new CoverTactics(
      { ...config, blindFireChance: 0.3 },
      mapConfig,
    );
    const trace: string[] = [];
    let held = 0;
    let longest = 0;
    let previous: CoverPhase | null = null;
    for (let i = 0; i < 10_000; i++) {
      if (!tactics.phase) tactics.start({ point, side: 'over' }, choices);
      const command = tactics.step(dt, {
        ...calm,
        atPoint: inputs.chance(0.5),
        arrived: inputs.chance(0.02),
        threatVisibleFromPoint: inputs.chance(0.1),
        hitTakenS: inputs.float(0, 3),
        mayShoot: inputs.chance(0.6),
        shotsDone: inputs.chance(0.02),
        needsReload: inputs.chance(0.05),
      });
      held = tactics.phase === previous ? held + dt : 0;
      previous = tactics.phase;
      longest = Math.max(longest, held);
      expect(tactics.phaseT).toBeGreaterThanOrEqual(0);
      expect(tactics.phaseT).toBeLessThanOrEqual(1);
      trace.push(`${tactics.phase}:${command.fire}`);
    }
    return { trace, longest };
  };

  it('nie zawiesza się przy losowych wejściach i jest deterministyczna', () => {
    const first = random(7);
    expect(first.longest).toBeLessThanOrEqual(config.maxStayS);
    expect(new Set(first.trace).size).toBeGreaterThan(8);
    expect(random(7).trace).toEqual(first.trace);
  });
});
