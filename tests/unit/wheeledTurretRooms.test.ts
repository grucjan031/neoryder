import { Scene as ThreeScene } from 'three';
import { beforeAll, expect, it } from 'vitest';
import type { RunState } from '../../src/core/runTypes';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import type { EnemyManager } from '../../src/enemies/manager';
import type { WheelDrive } from '../../src/enemies/wheelDrive';
import { initPhysics } from '../../src/physics';
import { loadoutDefinitions } from '../../src/progression/loadout';
import { RoomScene } from '../../src/scenes/roomScene';
import { CommandRegistry } from '../../src/ui/debugCommands';
import type { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { loadWaves } from '../../src/world/waves';
import wavesData from '../../src/data/waves/roomTest.json';

/**
 * Prawdziwe pokoje runu: wieżyczki jeżdżą kilka minut za przestawianym graczem i nie mogą utknąć.
 * Dłuższy pomiar: `TURRET_SIM_S=180 TURRET_SIM_ROOMS=run1,run9 npx vitest run tests/unit/wheeledTurretRooms.test.ts`.
 */
const seconds = Number(process.env.TURRET_SIM_S ?? 45);
const rooms = (
  process.env.TURRET_SIM_ROOMS ?? 'run1,run9,run21,run28,arenaContainerPort'
).split(',');
const MOVE_PLAYER_S = 15;
const STALL_S = 12;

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

interface Internals {
  manager: EnemyManager;
  navigation?: ArenaNavigation;
  health: { heal(n: number): void; dead: boolean; current: number };
}

beforeAll(() => initPhysics());

it.each(rooms)(
  '%s: wieżyczki jezdne strzelają z wielu stanowisk i nie klinują się',
  async (id) => {
    const room = roomDefinitions.get(id)!;
    const bus = new EventBus();
    const scene = new RoomScene(
      room,
      runState(`wheels:${id}`),
      loadWaves({ ...wavesData, spawnPoints: room.spawnPoints }),
      { loadModels: false, manualEncounter: true } as never,
    );
    await scene.init(
      {
        bus,
        commands: new CommandRegistry(),
        rng: new Rng(`wheels:${id}`),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning: structuredClone(tuning),
        debug: false,
      },
      new ThreeScene(),
    );
    try {
      const inside = scene as unknown as Internals & Record<string, unknown>;
      // Stała walka bez fal: pokój rusza nawigację jak w zwykłym runie.
      inside.manualEncounter = false;
      const { manager, health } = inside;
      const spots = room.spawnPoints.map((p) => ({
        x: p.x,
        y: p.y ?? room.playerSpawn.y,
        z: p.z,
      }));
      const rng = new Rng(`spots:${id}`);
      const kinds = ['turret', 'turret', 'laserTurret', 'gunner', 'assaulter'];
      const start = rng.int(0, spots.length - 1);
      const enemies = kinds.map((kind, i) =>
        manager.spawn(kind, spots[(start + i * 3) % spots.length]!),
      );
      const aims = new Map<number, number>();
      bus.on('enemy_telegraph', ({ id: enemy, kind }) => {
        if (kind === 'aim') aims.set(enemy, (aims.get(enemy) ?? 0) + 1);
      });
      const stats = enemies.map((e) => ({
        kind: e.definition.id,
        travelM: 0,
        lowest: Infinity,
        anchor: { ...e.current.position },
        stallS: 0,
        worstStallS: 0,
        at: null as Vec3 | null,
        shotSpots: [] as Vec3[],
        sloped: 0,
      }));
      let moveS = 0;
      const steps = Math.round(seconds / SIM_DT);
      for (let i = 0; i < steps; i++) {
        moveS -= SIM_DT;
        if (moveS <= 0) {
          moveS = MOVE_PLAYER_S;
          const spot = spots[rng.int(0, spots.length - 1)]!;
          scene.teleportPlayer({ ...spot, y: spot.y + 0.05 }, 0);
        }
        health.heal(1000);
        scene.step(SIM_DT, idle);
        enemies.forEach((e, k) => {
          const s = stats[k]!;
          if (e.removed) return;
          const { position: p, state } = e.current;
          s.travelM += e.current.speed * SIM_DT;
          s.lowest = Math.min(s.lowest, p.y);
          if (Math.abs(e.current.chassis?.grade ?? 0) > 0.15)
            s.sloped += SIM_DT;
          if (
            state === 'aim' &&
            !s.shotSpots.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1)
          )
            s.shotSpots.push({ ...p });
          const drive = (e as unknown as { wheels?: WheelDrive }).wheels;
          // Stoi na stanowisku i czeka na swoją kolej strzału: to nie zaklinowanie.
          const waiting = drive?.settled && drive.engaged;
          const busy = state === 'aim' || state === 'burst' || waiting;
          const moved =
            Math.hypot(p.x - s.anchor.x, p.y - s.anchor.y, p.z - s.anchor.z) >
            0.5;
          if (busy || moved) {
            s.anchor = { ...p };
            s.stallS = 0;
          } else s.stallS += SIM_DT;
          if (s.stallS > s.worstStallS) {
            s.worstStallS = s.stallS;
            s.at = { ...p };
          }
        });
      }
      const report = enemies.map((e, k) => {
        const s = stats[k]!;
        const drive = (e as unknown as { wheels?: { recoveries: number } })
          .wheels;
        return {
          kind: s.kind,
          alive: !e.removed,
          travel: Math.round(s.travelM),
          aims: aims.get(e.id) ?? 0,
          spots: s.shotSpots.length,
          recoveries: drive?.recoveries ?? 0,
          stall: Number(s.worstStallS.toFixed(1)),
          at: s.at
            ? [s.at.x, s.at.y, s.at.z].map((n) => Number(n.toFixed(1)))
            : null,
          slopeS: Number(s.sloped.toFixed(1)),
          lowest: Number(s.lowest.toFixed(2)),
        };
      });
      if (process.env.TURRET_SIM_S)
        console.log(id, report.map((r) => JSON.stringify(r)).join('\n  '));
      const floor = Math.min(...spots.map((p) => p.y)) - 1;
      for (const r of report.slice(0, 3)) {
        if (!r.alive) continue;
        expect(r.lowest, `${r.kind} spadła pod mapę`).toBeGreaterThan(floor);
        expect(r.travel, `${r.kind} nie jeździ`).toBeGreaterThan(3);
        expect(r.stall, `${r.kind} utknęła ${r.at}`).toBeLessThan(STALL_S);
      }
      expect(report.some((r) => r.aims > 0)).toBe(true);
    } finally {
      scene.dispose();
    }
  },
  300_000,
);
