import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { tuning } from '../../src/core/tuning';
const room = roomDefinitions.get('run10')!;
const nav = new ArenaNavigation(room);
const point = (x: number, z: number, y = 0) => ({ x, y, z });
function reach(a: ReturnType<typeof point>, b: ReturnType<typeof point>) {
  const path = nav.path(a, b),
    arrived = path.at(-2);
  expect(arrived, JSON.stringify([a, b])).toBeDefined();
  expect(
    Math.hypot(arrived!.x - b.x, arrived!.z - b.z),
    JSON.stringify(b),
  ).toBeLessThan(1);
  expect(arrived!.y).toBeCloseTo(b.y, 1);
  return path;
}
it('łączy start z bramą wyjścia i osiemnastoma spawnami', () => {
  expect(room.spawnPoints).toHaveLength(18);
  for (const p of [...room.spawnPoints, point(14, -41.5)])
    reach(room.playerSpawn, point(p.x, p.z, 'y' in p ? (p.y ?? 0) : 0));
});
it('prowadzi przez oba progi na podesty przedsionków', () => {
  reach(room.playerSpawn, point(0, 42.8));
  reach(room.playerSpawn, point(14, -42.8));
});
it('generator opisuje sześć stref hali', async () => {
  const generators = import.meta.glob<() => {
    metadata: { zones: { name: string }[] };
  }>('../../tools/arenas/run/run10.mjs', { import: 'default' });
  const build = await generators['../../tools/arenas/run/run10.mjs']!();
  const names = build().metadata.zones.map((zone) => zone.name);
  expect(names).toEqual([
    'Doki załadunkowe',
    'Aleje wysokiego składu',
    'Niski skład',
    'Obozowisko',
    'Biuro na antresoli',
    'Kapliczka i wyłamana klatka',
  ]);
});

it('dochodzi na oba podesty doków od strony ramp i schodów', () => {
  for (const side of [-1, 1]) {
    const ramp = reach(point(side * 27.6, 32), point(side * 27.6, 39.4, 1.2));
    expect(ramp.some((p) => p.y > 0.3 && p.y < 0.9)).toBe(true);
    const stairs = reach(point(side * 6.7, 40.2), point(side * 9.5, 40.2, 1.2));
    expect(stairs.some((p) => p.y > 0.1 && p.y < 1.2)).toBe(true);
  }
});
it('ma w każdej strefie co najmniej dwa spawny', () => {
  const inside = (p: { x: number; z: number }, r: number[]) =>
    p.x >= r[0]! && p.x <= r[1]! && p.z >= r[2]! && p.z <= r[3]!;
  for (const [name, r] of [
    ['H1', [-30, 30, 18, 42]],
    ['H2', [-30, -12, -24, 18]],
    ['H3', [12, 30, -24, 18]],
    ['H4', [-12, 12, -6, 12]],
    ['H5', [-30, -8, -42, -24]],
    ['H6', [0, 30, -42, -24]],
  ] as const) {
    const n = room.spawnPoints.filter((p) => inside(p, [...r])).length;
    expect(n, name).toBeGreaterThanOrEqual(2);
  }
});
it('wchodzi na antresolę obojgiem schodów i dochodzi do obu końców pomostu', () => {
  const up = (a: ReturnType<typeof point>) => {
    const path = reach(room.playerSpawn, a);
    expect(path.some((p) => p.y > 3.9)).toBe(true);
  };
  const deckSpawn = room.spawnPoints.find((p) => p.y === 4.2)!;
  up(point(deckSpawn.x, deckSpawn.z, 4.2));
  // Schody od strony H6: dojście z posadzki przy x = −5 na pokład przy x = −13.
  const east = reach(point(-4.5, -33), point(-13, -33, 4.2));
  expect(east.some((p) => p.y > 2 && p.y < 3.9)).toBe(true);
  const south = reach(point(-16, -19.2), point(-16, -27.6, 4.2));
  expect(south.some((p) => p.y > 2 && p.y < 3.9)).toBe(true);
  // Północny odcinek pomostu: z antresoli i schodami z południa.
  reach(point(-16, -27.6, 4.2), point(-29, -17, 4.2));
  reach(point(-29, -12), point(-29, -17, 4.2));
  // Południowy odcinek jest ślepy: wejście tylko schodami od południa.
  reach(point(-29, 3), point(-29, -2, 4.2));
  // Zawalenie: pomiędzy odcinkami nie ma przejścia na wysokości pomostu.
  const direct = nav.path(point(-29, -17, 4.2), point(-29, -2, 4.2));
  expect(direct.every((p) => Math.abs(p.y - 4.2) > 0.001 || p.z < -10 || p.z > -4) ).toBe(true);
});
it('prowadzi tunelem pod opartym regałem i na leżący regał', () => {
  const tunnel = reach(point(-5.2, -14), point(-5.2, -4));
  expect(tunnel.every((p) => Math.abs(p.y) < 0.05)).toBe(true);
  expect(tunnel.some((p) => Math.abs(p.z + 9) < 1 && p.x > -7 && p.x < -3.6)).toBe(true);
  const top = reach(room.playerSpawn, point(-15, -15, 1.62));
  expect(top.some((p) => p.y > 0.5 && p.y < 1.6)).toBe(true);
});
function footprint(b: (typeof room.blocks)[number]) {
  const swap = Math.abs(Math.cos(b.rotation?.y ?? 0)) < 0.001;
  return {
    x: b.position.x,
    z: b.position.z,
    hx: (swap ? b.size.z : b.size.x) / 2,
    hz: (swap ? b.size.x : b.size.z) / 2,
  };
}
it('kapsuły spawnów mieszczą się między przeszkodami', () => {
  for (const p of [room.playerSpawn, ...room.spawnPoints]) {
    const y = p.y ?? 0;
    for (const b of room.blocks) {
      if (
        b.position.y - b.size.y / 2 >= y + tuning.player.capsuleHeight ||
        b.position.y + b.size.y / 2 <= y + 0.05
      )
        continue;
      const r = footprint(b);
      expect(
        Math.hypot(
          Math.max(0, Math.abs(p.x - r.x) - r.hx),
          Math.max(0, Math.abs(p.z - r.z) - r.hz),
        ),
        JSON.stringify([p, b]),
      ).toBeGreaterThanOrEqual(tuning.player.capsuleRadius);
    }
  }
});
it('żaden kwadrat większy niż osiem metrów nie jest pusty', () => {
  const covers = room.blocks
    .filter(
      (b) =>
        !b.walkable &&
        !b.ceiling &&
        b.visible !== false &&
        b.size.y >= 0.8 &&
        b.position.y - b.size.y / 2 <= 1.2 &&
        b.position.y + b.size.y / 2 > 0.8,
    )
    .map(footprint);
  let prev = new Uint16Array(121);
  for (let j = 0; j < 168; j++) {
    const row = new Uint16Array(121);
    for (let i = 1; i <= 120; i++) {
      const x = -30 + (i - 0.5) * 0.5,
        z = -42 + (j + 0.5) * 0.5;
      if (
        covers.some(
          (b) =>
            Math.abs(x - b.x) <= b.hx + 0.2 && Math.abs(z - b.z) <= b.hz + 0.2,
        )
      )
        continue;
      row[i] = 1 + Math.min(row[i - 1]!, prev[i]!, prev[i - 1]!);
      expect(row[i]! * 0.5, JSON.stringify([x, z])).toBeLessThanOrEqual(8);
    }
    prev = row;
  }
});
