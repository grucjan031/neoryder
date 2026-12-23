import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { roomDefinitions } from '../../src/world/rooms';
import { tuning } from '../../src/core/tuning';
const room = roomDefinitions.get('run9')!;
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
it('łączy oba portale z osiemnastoma kieszeniami na dwóch poziomach', () => {
  expect(room.spawnPoints).toHaveLength(18);
  expect(room.spawnPoints.filter((p) => p.y === 4.8)).toHaveLength(2);
  for (const p of [
    ...room.spawnPoints,
    ...room.doors.map((door) => ({ ...door.position, y: 0 })),
  ])
    reach(room.playerSpawn, point(p.x, p.z, p.y));
});
it('generator opisuje osiem stref dworca', async () => {
  const generator = '../../tools/arenas/run/run9.mjs';
  const {
    default: build,
  }: {
    default: () => { metadata: { zones: { name: string }[] } };
  } = await import(generator);
  expect(build().metadata.zones.map((zone) => zone.name)).toEqual([
    'Hala biletowa',
    'Pasaż „Peron Zero”',
    'Przechowalnia bagażu',
    'Hala główna z zegarem',
    'Punkt przesiewowy Helixy',
    'Poczekalnia nocna',
    'Peron 1',
    'Tor z pociągiem i peron 2',
  ]);
});
it.each(['środkowy', 'wschodni', 'kładka', 'zamknięte'])(
  'izoluje przeprawę: %s',
  (route) => {
    const blocks = [...room.blocks];
    for (const [name, x, y, w] of [
      ['środkowy', 0, 0, 18],
      ['wschodni', 20, 0, 18],
      ['kładka', 0, 4.8, 4],
    ] as const)
      if (name !== route)
        blocks.push({
          position: point(x, -27, y + 1.4),
          size: { x: w, y: 2.8, z: 0.6 },
        });
    const path = new ArenaNavigation({ ...room, blocks }).path(
      room.playerSpawn,
      point(14, -38.5),
    );
    if (route === 'zamknięte') {
      expect(path).toEqual([]);
      return;
    }
    expect(path.at(-2)?.z).toBeLessThan(-37.5);
    expect(
      path.some(
        (p) =>
          Math.abs(p.z + 27) < 0.6 &&
          (route === 'kładka'
            ? Math.abs(p.y - 4.8) < 0.001 && Math.abs(p.x) < 2
            : p.y === 0 && Math.abs(p.x - (route === 'środkowy' ? 0 : 20)) < 9),
      ),
    ).toBe(true);
  },
);
it('łączy trzy biegi bez objazdów i oba podesty windy', () => {
  for (const [a, b] of [
    [point(-5.5, 19), point(-5.5, 7, 4.8)],
    [point(-13, -19), point(-1, -19, 4.8)],
    [point(13, -34.5), point(1, -34.5, 4.8)],
  ]) {
    const path = reach(a!, b!);
    expect(path.some((p) => p.y > 1 && p.y < 3.5)).toBe(true);
    expect(path.every((p) => Math.hypot(p.x - a!.x, p.z - a!.z) < 14)).toBe(
      true,
    );
  }
  for (const y of [0, 4.8]) reach(room.playerSpawn, point(8.5, 16.5, y));
  const upper = [
    point(-8.5, 7, 4.8),
    point(-8.5, -12, 4.8),
    point(8.5, -12, 4.8),
    point(8.5, 16.5, 4.8),
  ];
  for (const [i, b] of upper.slice(1).entries())
    expect(reach(upper[i]!, b).every((p) => p.y > 4.79)).toBe(true);
});
it('przechodzi bez objazdu przez każde przejście parteru', () => {
  for (const [x, z, t] of [
    [-10, 28, 1],
    [10, 28, 1],
    [-4.1, 22, 0],
    [-10, 14, 1],
    [10, 14, 1],
    [-20, 6, 0],
    [20, 6, 0],
    [-10, -4, 1],
    [10, -4, 1],
    [-5, -14, 0],
    [5, -14, 0],
    [-20, -14, 0],
    [20, -14, 0],
  ] as const) {
    const a = point(x - (t ? 1.45 : 0), z - (t ? 0 : 1.45)),
      b = point(x + (t ? 1.45 : 0), z + (t ? 0 : 1.45));
    const path = reach(a, b);
    expect(
      path.every(
        (p) => Math.hypot(p.x - x, p.z - z) < 3 && Math.abs(p.y) < 0.05,
      ),
      JSON.stringify([x, z]),
    ).toBe(true);
  }
});
it('dno toru nie ma osiągalnych komórek nawigacji', () => {
  for (let x = -29.5; x < 30; x++)
    for (const z of [-29.5, -27, -24.5]) {
      const last = nav.path(room.playerSpawn, point(x, z, -1.2)).at(-2);
      expect(last?.y ?? 0).toBeGreaterThan(-1);
    }
});
it('chroni oba brzegi toru i zachowuje cztery pary przejść z posadzką', () => {
  for (const side of [-1, 1]) {
    const edge = -27 + 3 * side;
    for (let i = 0; i < 600; i++) {
      const x = -30 + (i + 0.5) / 10;
      const door = [-5, 5, 15, 25].some((cx) => Math.abs(cx - x) < 1.1);
      const barrier = room.blocks.some(
        (b) =>
          !b.rotation &&
          Math.abs(b.position.z - edge) < 0.001 &&
          Math.abs(x - b.position.x) < b.size.x / 2 &&
          b.position.y - b.size.y / 2 <= 0.001 &&
          b.position.y + b.size.y / 2 >= 1.099,
      );
      expect(barrier, JSON.stringify([x, edge])).toBe(!door);
      if (!door)
        expect(
          room.blocks.some(
            (b) =>
              b.material === 'glass_clear' &&
              b.position.z === edge &&
              Math.abs(x - b.position.x) < b.size.x / 2 &&
              b.position.y + b.size.y / 2 >= 1.799 &&
              b.position.y - b.size.y / 2 <= 1.101,
          ),
        ).toBe(true);
      if (door)
        expect(
          room.blocks.some(
            (b) =>
              b.walkable &&
              Math.abs(b.position.y + b.size.y / 2) < 0.001 &&
              Math.abs(x - b.position.x) < b.size.x / 2 &&
              Math.abs(edge - side * 0.35 - b.position.z) < b.size.z / 2,
          ),
        ).toBe(true);
    }
  }
});
it('zostawia prześwit dla kapsuły w każdym skanerze', () => {
  const scanners = room.decor!.filter((d) => d.model === 'bw_stn_scanner_arch');
  expect(scanners).toHaveLength(6);
  for (const {
    position: { x, z },
  } of scanners) {
    const proxies = room.blocks.filter(
      (b) =>
        b.visible === false &&
        b.position.z === z &&
        Math.abs(b.position.x - x) < 0.7,
    );
    expect(proxies).toHaveLength(3);
    for (const b of proxies)
      expect(
        Math.abs(b.position.x - x) - b.size.x / 2 >=
          tuning.player.capsuleRadius ||
          b.position.y - b.size.y / 2 >= tuning.player.capsuleHeight,
        JSON.stringify(b),
      ).toBe(true);
  }
});
it('utrzymuje nachylenie biegów i prześwit do poziomych pokładów i stropów', () => {
  const ramps = room.blocks.filter(
    (b) => b.walkable && (b.rotation?.x || b.rotation?.z),
  );
  expect(ramps).toHaveLength(3);
  for (const r of ramps) {
    const tilt = r.rotation!;
    const angle = Math.abs(tilt.x || tilt.z);
    expect((angle * 180) / Math.PI).toBeLessThanOrEqual(26);
    const alongZ = Boolean(tilt.x);
    const run = (alongZ ? r.size.z : r.size.x) * Math.cos(angle);
    // Środek górnego lica jest przesunięty względem środka bryły o pół grubości wzdłuż normalnej.
    const cx = r.position.x - (r.size.y / 2) * Math.sin(tilt.z),
      cz = r.position.z + (r.size.y / 2) * Math.sin(tilt.x);
    for (let i = 1; i < 40; i++) {
      const d = (i / 40 - 0.5) * run,
        x = cx + (alongZ ? 0 : d),
        z = cz + (alongZ ? d : 0);
      const y =
        r.position.y +
        (r.size.y / 2) * Math.cos(angle) +
        d * Math.tan(alongZ ? -tilt.x : tilt.z);
      for (const b of room.blocks.filter(
        (b) => !b.rotation && (b.walkable || b.ceiling),
      )) {
        const bottom = b.position.y - b.size.y / 2;
        if (
          bottom > y &&
          Math.abs(x - b.position.x) < b.size.x / 2 &&
          Math.abs(z - b.position.z) < b.size.z / 2
        )
          expect(bottom - y).toBeGreaterThanOrEqual(2.6);
      }
    }
  }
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
it('zostawia prostą drogę przez każdą parę drzwi wagonów', () => {
  for (const x of [-5, 5, 15, 25]) {
    for (const b of room.blocks) {
      if (
        b.position.y + b.size.y / 2 <= 0 ||
        b.position.y - b.size.y / 2 >= tuning.player.capsuleHeight
      )
        continue;
      const r = footprint(b);
      const dx = Math.max(0, Math.abs(x - r.x) - r.hx);
      const dz = Math.max(0, r.z - r.hz + 23, -31 - (r.z + r.hz));
      expect(
        Math.hypot(dx, dz),
        JSON.stringify([x, b.position]),
      ).toBeGreaterThanOrEqual(tuning.player.capsuleRadius);
    }
  }
});
it('kapsuły posiłków i gracza mieszczą się między przeszkodami', () => {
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
it('każdy kwadrat większy niż osiem metrów zawiera osłonę', () => {
  const covers = room.blocks
    .filter(
      (b) =>
        !b.walkable &&
        !b.ceiling &&
        // Bryły z `fitBodies` dzielą model na warstwy, więc liczy się tylko ich wierzch.
        (b.bullets === false || (b.visible !== false && b.size.y >= 0.8)) &&
        b.position.y - b.size.y / 2 <= 1.2 &&
        b.position.y + b.size.y / 2 > 0.8,
    )
    .map(footprint);
  let prev = new Uint16Array(121);
  for (let j = 0; j < 144; j++) {
    const row = new Uint16Array(121);
    for (let i = 1; i <= 120; i++) {
      const x = -30 + (i - 0.5) * 0.5,
        z = -38 + (j + 0.5) * 0.5;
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
