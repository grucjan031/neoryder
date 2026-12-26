import { describe, expect, it } from 'vitest';
import type { InputSnapshot } from '../../src/core/input';
import { SIM_DT } from '../../src/core/loop';
import { openRoom } from '../../tools/maps/openRoom';

type Held = InputSnapshot['held'] extends ReadonlySet<infer T> ? T : never;
const hold = (...held: Held[]): InputSnapshot => ({
  held: new Set(held),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
});
const DIRECTIONS: Held[][] = [
  ['moveForward'],
  ['moveForward', 'moveRight'],
  ['moveRight'],
  ['moveBack', 'moveRight'],
  ['moveBack'],
  ['moveBack', 'moveLeft'],
  ['moveLeft'],
  ['moveForward', 'moveLeft'],
];

async function open(id: string) {
  const { scene } = await openRoom(id);
  const player = scene['player'];
  const run = (seconds: number, input = hold()) => {
    for (let t = 0; t < seconds; t += SIM_DT) scene.step(SIM_DT, input);
  };
  /** Zatrzymuje bryły w obecnym miejscu i próbuje odejść w każdą stronę. */
  const escapes = () => {
    const still = { step: () => undefined };
    Object.assign(scene['moving']!, still);
    if (scene['mechanisms']) Object.assign(scene['mechanisms'], still);
    const from = { ...player.getState().position };
    return DIRECTIONS.map((held) => {
      player.teleport(from);
      run(0.6, hold(...held));
      const { position: p } = player.getState();
      return Math.hypot(p.x - from.x, p.z - from.z);
    });
  };
  return { scene, player, run, escapes };
}
const FREE_M = 0.8;

describe('Ruchome skrzydła nie zaklinowują gracza', () => {
  // Skrzydło z = 14,46 stoi otwarte w sekundach 1,8–6,5 cyklu, a z = 10,3 w 8,3–13.
  it.each([
    [14.3, 4],
    [14.46, 4],
    [14.6, 4],
    [10.15, 10],
    [10.3, 10],
    [10.45, 10],
  ])(
    'śluza run32: domykane skrzydło puszcza gracza przy ościeżu (z = %d)',
    async (z, openS) => {
      const { scene, player, run, escapes } = await open('run32');
      run(openS);
      player.teleport({ x: -10.8, y: 0.95, z });
      run(5);
      expect(scene['moving']!.states().sluza!.waiting).toBe(true);
      const free = escapes().filter((m) => m > FREE_M);
      expect(free.length, 'liczba wolnych kierunków').toBeGreaterThan(0);
      scene.dispose();
    },
    60_000,
  );

  it.each([-8, -7.8, -7.7])(
    'krata run32 nie przygniata gracza w przejściu (z = %d)',
    async (z) => {
      const { scene, player, run, escapes } = await open('run32');
      const system = scene['mechanisms']!;
      const entry = system['entries'].find((e) => e.def.id === 'line-stop')!;
      system['trigger'](entry, scene['playerId']);
      run(3);
      player.teleport({ x: 4.2, y: 0.95, z });
      run(20);
      expect(system.state().find((m) => m.id === 'line-stop')!.on).toBe(false);
      const free = escapes().filter((m) => m > FREE_M);
      expect(free.length, 'liczba wolnych kierunków').toBeGreaterThan(1);
      scene.dispose();
    },
    60_000,
  );
});
