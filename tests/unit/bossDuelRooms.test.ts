/**
 * Pojedynki na prawdziwych arenach boss5 i boss6: wszystkie fazy i wzorce przy ścianie, za osłonami i na środku.
 * Pilnuje, żeby doskoki, teleporty, zamiana miejsc i rozszczepienie nie wyrzuciły bossa z areny ani w skałę
 * i żeby walka kończyła się oczyszczeniem pokoju.
 */
import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import { afterEach, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import wavesData from '../../src/data/waves/roomTest.json';
import { Boss } from '../../src/enemies/boss';
import type { EnemyManager } from '../../src/enemies/manager';
import { RoomScene } from '../../src/scenes/roomScene';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { roomDefinitions } from '../../src/world/rooms';
import { RunManager } from '../../src/world/run';
import { loadWaves } from '../../src/world/waves';

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};
const scenes: RoomScene[] = [];
afterEach(() => {
  for (const scene of scenes.splice(0)) scene.dispose();
});

async function fight(id: string) {
  const room = roomDefinitions.get(id)!;
  const bus = new EventBus();
  const commands = new CommandRegistry();
  const run = new RunManager(bus, {
    generateMap: () => ({
      sectorId: 'kurogane',
      layers: [
        [{ id: 'b', type: 'boss', roomId: id, layer: 1, index: 0, next: [] }],
      ],
    }),
  });
  run.newRun(`duel-${id}`, 'classic');
  run.selectNode('b');
  const scene = new RoomScene(
    room,
    run.state,
    loadWaves({ ...wavesData, spawnPoints: room.spawnPoints }),
    { loadModels: false },
  );
  scenes.push(scene);
  await scene.init(
    {
      bus,
      rng: new Rng(`duel-${id}`),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: false,
      commands,
      camera: new PerspectiveCamera(),
    },
    new ThreeScene(),
  );
  commands.execute('god');
  const manager = Reflect.get(scene, 'manager') as EnemyManager;
  /** Ściany i osłony (podłoga i pomosty odpadają): środek ciała bossa nie może w nich być. */
  const solid = room.blocks.filter(
    (b) => b.position.y + b.size.y / 2 > 0.6 && b.position.y > 0,
  );
  const inside = (x: number, y: number, z: number) =>
    solid.find((b) => {
      const yaw = b.rotation?.y ?? 0;
      const dx = x - b.position.x,
        dz = z - b.position.z;
      return (
        Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < b.size.x / 2 &&
        Math.abs(dx * Math.sin(yaw) + dz * Math.cos(yaw)) < b.size.z / 2 &&
        Math.abs(y + 1 - b.position.y) < b.size.y / 2
      );
    });
  const seen = new Set<string>();
  const faults: string[] = [];
  let label = '';
  const step = (seconds: number, until?: () => boolean) => {
    for (let t = 0; t < seconds; t += SIM_DT) {
      scene.step(SIM_DT, idle);
      manager.forEach((e) => {
        if (!(e instanceof Boss) || e.removed) return;
        const p = e.current.position;
        const kind = e.current.attack?.kind;
        if (kind) seen.add(kind);
        const where = `${label} ${kind ?? e.current.state} (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`;
        const out =
          ![p.x, p.y, p.z].every(Number.isFinite) ||
          p.y < -0.3 ||
          p.y > 6 ||
          Math.hypot(p.x, p.z) > 28;
        if (out) faults.push(`poza areną: ${where}`);
        else if (inside(p.x, p.y, p.z)) faults.push(`w skale: ${where}`);
      });
      if (until?.()) return true;
    }
    return false;
  };
  const boss = () =>
    scene.query('boss') as { phase: number; hp: number; state: string } | null;
  return {
    room,
    scene,
    commands,
    manager,
    seen,
    faults,
    step,
    boss,
    stage: (text: string) => (label = text),
  };
}

const SPOTS: Record<string, [number, number][]> = {
  // Środek, pod ścianą ośmiokąta, w narożniku i tuż za wysokimi skałkami.
  boss5: [
    [0, 0],
    [0, 24.6],
    [24.6, 2],
    [-17, 18],
    [16, -18],
  ],
  boss6: [
    [0, 0],
    [0, 20.5],
    [-18, -1.6],
    [19, 0],
    [-15.6, 13],
    [2.5, -12.5],
  ],
};
const KINDS: Record<string, string[]> = {
  boss5: ['combo', 'dash', 'blink', 'fan', 'push', 'sweep', 'wave', 'rain'],
  boss6: ['combo', 'dash', 'spin', 'throw', 'blink', 'split', 'swap'],
};

it.each(['boss5', 'boss6'])(
  '%s: fazy, wzorce i koniec walki mieszczą się w arenie',
  async (id) => {
    const t = await fight(id);
    t.step(3);
    expect(t.boss(), 'boss na arenie').not.toBeNull();
    for (const phase of [1, 2, 3]) {
      t.stage(`faza ${phase}`);
      t.commands.execute(`boss phase ${phase}`);
      t.step(2.5);
      expect(t.boss()!.phase).toBe(phase);
      // Stalaktyty Twina spadają po pierwszej fazie: dalsza walka toczy się między nowymi osłonami.
      if (phase === 2)
        for (const m of t.room.mechanisms ?? [])
          t.commands.execute(`mechanism use ${m.id}`);
      for (const [x, z] of SPOTS[id]!) {
        t.commands.execute(`tp ${x} ${z} 0 0 0`);
        for (const kind of KINDS[id]!) {
          t.stage(`faza ${phase}, gracz (${x}, ${z}), ${kind}`);
          // Wzorzec spoza fazy konsola odrzuca; boss walczy wtedy sam.
          t.step(4, () =>
            t.commands.execute(`boss pattern ${kind}`).startsWith('Wzorzec'),
          );
          t.step(1.6);
        }
      }
    }
    for (const kind of KINDS[id]!) expect(t.seen, kind).toContain(kind);
    expect([...new Set(t.faults)].slice(0, 12)).toEqual([]);
    // Koniec: śmierć bossa (z połową Twina) czyści pokój.
    t.stage('koniec');
    for (let i = 0; i < 6 && t.boss(); i++) {
      t.commands.execute('kill all');
      t.step(3);
    }
    expect(t.boss()).toBeNull();
    t.step(12, () => t.scene.query('roomCleared') === true);
    expect(t.scene.query('roomCleared')).toBe(true);
    expect(t.scene.query('enemies')).toBe(0);
  },
  240_000,
);

it.each([
  ['boss5', 12, -12, 3.6],
  ['boss5', -7, 12.5, 3.6],
  ['boss6', -13.4, -8.4, 3],
  ['boss6', 17.2, 1.6, 2.5],
])(
  '%s: szczyt skały (%s, %s) nie jest bezpieczną kryjówką w żadnej fazie',
  async (id, x, z, y) => {
    const t = await fight(id);
    // Bez nietykalności: liczy się, czy boss w ogóle dosięga gracza.
    t.commands.execute('god');
    const health = Reflect.get(t.scene, 'health') as {
      current: number;
      max: number;
      set(value: number): void;
    };
    for (const phase of [1, 2, 3]) {
      t.commands.execute(`boss phase ${phase}`);
      t.step(2.5, () => {
        health.set(health.max);
        return false;
      });
      t.commands.execute(`tp ${x} ${z} 0 0 ${y}`);
      const hit = t.step(20, () => {
        const hurt = health.current < health.max;
        health.set(health.max);
        return hurt;
      });
      expect(hit, `faza ${phase}`).toBe(true);
    }
    expect([...new Set(t.faults)].slice(0, 12)).toEqual([]);
  },
  120_000,
);
