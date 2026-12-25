import { Scene as ThreeScene } from 'three';
import { beforeAll, expect, it } from 'vitest';
import wavesData from '../../src/data/waves/roomTest.json';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import type { RunState } from '../../src/core/runTypes';
import { tuning } from '../../src/core/tuning';
import type { EnemyManager } from '../../src/enemies/manager';
import { initPhysics } from '../../src/physics';
import { loadoutDefinitions } from '../../src/progression/loadout';
import { RoomScene } from '../../src/scenes/roomScene';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { roomDefinitions } from '../../src/world/rooms';
import { loadWaves } from '../../src/world/waves';

/** Wieżyczki nie zostają w tyle: z tego samego miejsca docierają do gracza niewiele później niż piechota. */
const LIMIT_S = 120;
const LAG = 1.5;
const LAG_S = 16;

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};

function runState(seed: string): RunState {
  return {
    seed,
    sectorId: 'test',
    loadoutId: 'classic',
    loadout: loadoutDefinitions.get('classic')!,
    talents: [],
    threatLevel: 0,
    startedAtMs: 0,
    elapsedS: 0,
    map: {
      sectorId: 'test',
      layers: [[{ id: 'node', layer: 2, index: 0, type: 'combat', next: [] }]],
    },
    currentNodeId: 'node',
    visited: [],
    hp: 100,
    energy: 0,
    credits: 0,
    implants: [],
    stats: { kills: 0, damage: { melee: 0, power: 0, gun: 0, other: 0 } },
  };
}

beforeAll(() => initPhysics());

it.each(['arenaRailYard', 'run29'])(
  '%s: wieżyczki i drony dochodzą do stojącego gracza razem z piechotą',
  async (id) => {
    const room = roomDefinitions.get(id)!;
    const scene = new RoomScene(
      room,
      runState(`arrival:${id}`),
      loadWaves({ ...wavesData, spawnPoints: room.spawnPoints }),
      { loadModels: false, manualEncounter: true } as never,
    );
    await scene.init(
      {
        bus: new EventBus(),
        commands: new CommandRegistry(),
        rng: new Rng(`arrival:${id}`),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning: structuredClone(tuning),
        debug: false,
      },
      new ThreeScene(),
    );
    try {
      const inside = scene as unknown as {
        manager: EnemyManager;
        health: { heal(n: number): void };
      } & Record<string, unknown>;
      inside.manualEncounter = false;
      const player = room.playerSpawn;
      const far = (p: { x: number; z: number }) =>
        Math.hypot(p.x - player.x, p.z - player.z);
      const spots = room.spawnPoints
        .map((p) => ({ x: p.x, y: p.y ?? player.y, z: p.z }))
        .sort((a, b) => far(b) - far(a));
      const starts = [0, 0.5].map(
        (k) => spots[Math.floor(k * (spots.length - 1))]!,
      );
      const squads = starts.map((spot) =>
        ['assaulter', 'turret', 'laserTurret', 'drone'].map((kind) => ({
          kind,
          enemy: inside.manager.spawn(kind, spot),
          arrivedS: Infinity,
        })),
      );
      const all = squads.flat();
      for (let i = 0; i * SIM_DT < LIMIT_S; i++) {
        inside.health.heal(1000);
        scene.step(SIM_DT, idle);
        for (const unit of all)
          if (
            unit.arrivedS === Infinity &&
            far(unit.enemy.current.position) <= 25
          )
            unit.arrivedS = i * SIM_DT;
        if (all.every((unit) => unit.arrivedS < Infinity)) break;
      }
      for (const [walker, ...rest] of squads) {
        expect(walker!.arrivedS).toBeLessThan(LIMIT_S);
        for (const unit of rest)
          expect(unit.arrivedS, `${unit.kind} vs szturmowiec`).toBeLessThan(
            walker!.arrivedS * LAG + LAG_S,
          );
      }
    } finally {
      scene.dispose();
    }
  },
  300_000,
);
