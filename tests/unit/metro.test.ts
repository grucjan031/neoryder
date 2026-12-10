import RAPIER from '@dimforge/rapier3d-compat';
import { beforeAll, describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { tuning } from '../../src/core/tuning';
import type { DamageSystem } from '../../src/combat/damage';
import type { HazardTarget } from '../../src/world/hazards';
import {
  MetroSystem,
  metroState,
  metroTrainBoxes,
} from '../../src/world/metro';
import { metroTrain, metroTrainLengthM } from '../../src/world/metroSchema';
import { roomDefinitions } from '../../src/world/rooms';

const def = roomDefinitions.get('run16')!.metro!;
const t = tuning.metro;
const at = (id: string, timeS: number) =>
  metroState(
    def,
    def.tracks.find((x) => x.id === id)!,
    timeS,
    t,
  );

beforeAll(() => RAPIER.init());

describe('rozkład jazdy', () => {
  it('pociąg staje co 60 s na 15 s na obu peronach, w przeciwnych kierunkach', () => {
    expect(def.tracks.map((x) => x.direction).sort()).toEqual([-1, 1]);
    for (const track of def.tracks) {
      const stops: number[] = [];
      let dwell = 0;
      let before = at(track.id, 0);
      for (let i = 1; i <= 240 * 60; i++) {
        const now = at(track.id, i / 60);
        if (now.phase === 'stopped' && before.phase !== 'stopped')
          stops.push(i / 60);
        if (now.phase === 'stopped') dwell++;
        // Jazda tylko w kierunku toru; powrót na start odbywa się po zniknięciu.
        if (now.phase !== 'away' && before.phase !== 'away')
          expect((now.x - before.x) * track.direction).toBeGreaterThanOrEqual(
            -1e-9,
          );
        before = now;
      }
      expect(stops).toHaveLength(4);
      for (let i = 1; i < stops.length; i++)
        expect(stops[i]! - stops[i - 1]!).toBeCloseTo(60, 1);
      expect(dwell / 60 / 4).toBeCloseTo(15, 1);
    }
  });

  it('drzwi są otwarte tylko na postoju, a skład znika poza tunelem', () => {
    for (const track of def.tracks)
      for (let s = 0; s < 120; s += 0.05) {
        const state = at(track.id, s);
        if (state.phase !== 'stopped') expect(state.door).toBe(0);
        if (state.phase === 'away')
          expect(Math.abs(state.x) - metroTrainLengthM / 2).toBeGreaterThan(70);
      }
    expect(at('peron1', def.tracks[0]!.firstStopS + 7).door).toBe(1);
  });

  it('skład mieści się przy krawędzi peronu', () => {
    for (const track of def.tracks) {
      const gap = 4.8 - (Math.abs(track.z) + metroTrain.widthM / 2);
      expect(gap).toBeGreaterThan(0.05);
      expect(gap).toBeLessThan(0.15);
    }
    expect(metroTrainBoxes().filter((b) => b.door)).toHaveLength(9);
  });
});

function rig(targets: HazardTarget[]) {
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
  const bus = new EventBus();
  const hits: { id: unknown; amount: number }[] = [];
  const moves: { x: number; y: number; z: number }[] = [];
  const metro = new MetroSystem(def, {
    world,
    bus,
    damage: {
      deal: (id: unknown, hit: { amount: number }) =>
        hits.push({ id, amount: hit.amount }),
    } as unknown as DamageSystem,
    tuning: t,
    playerId: 1,
    targets: () => targets,
    movePlayer: (feet) => {
      moves.push(feet);
      targets[0]!.position = { ...feet, y: feet.y + 0.9 };
    },
  });
  const run = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
      metro.step(SIM_DT);
      world.step();
    }
  };
  return { metro, bus, hits, moves, run };
}
const target = (id: number, x: number, y: number, z: number): HazardTarget => ({
  id,
  position: { x, y, z },
  radius: 0.35,
  halfHeight: 0.55,
});

describe('skład w świecie', () => {
  it('zgłasza wjazd, postój, zamykanie drzwi i odjazd', () => {
    const { bus, run, metro } = rig([target(1, 0, 0.9, 20)]);
    const log: string[] = [];
    for (const name of [
      'metroApproaching',
      'metroArrived',
      'metroDoorsClosing',
      'metroDeparted',
    ] as const)
      bus.on(name, ({ id }) => id === 'peron1' && log.push(name));
    run(35);
    expect(log).toEqual([
      'metroApproaching',
      'metroArrived',
      'metroDoorsClosing',
      'metroDeparted',
    ]);
    metro.dispose();
  });

  it('wyprasza gracza z wagonu na peron przed odjazdem, bez obrażeń', () => {
    for (const track of def.tracks) {
      const { metro, bus, hits, moves, run } = rig([
        target(1, 0, def.floorY + 0.9, track.z),
      ]);
      let ejected = 0;
      bus.on('metroEjected', () => ejected++);
      metro.setTime(track.firstStopS + 5);
      run(20);
      expect(ejected).toBe(1);
      expect(hits).toEqual([]);
      expect(moves[0]!.y).toBe(def.floorY);
      expect(moves[0]!.z * track.direction).toBeGreaterThan(4.8 + 0.35);
      metro.dispose();
    }
  });

  it('potrąca na torach: gracz raz i wraca na peron, wróg ginie, peron jest bezpieczny', () => {
    const track = def.tracks[0]!;
    const bed = def.floorY - 1.1 + 0.9;
    const onTrack = rig([
      target(1, 0, bed, track.z),
      target(2, 5, bed, track.z),
    ]);
    onTrack.metro.setTime(track.firstStopS - 7);
    onTrack.run(7);
    expect(onTrack.hits.filter((h) => h.id === 1)).toEqual([
      { id: 1, amount: t.playerDamage },
    ]);
    expect(onTrack.hits.find((h) => h.id === 2)?.amount).toBe(t.enemyDamage);
    onTrack.metro.dispose();

    const safe = rig([
      target(1, 0, def.floorY + 0.9, 5.2),
      target(2, 5, def.floorY + 0.9, 5.2),
    ]);
    safe.metro.setTime(track.firstStopS - 7);
    safe.run(30);
    expect(safe.hits).toEqual([]);
    safe.metro.dispose();
  });
});
