import { expect, it } from 'vitest';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { distanceToBlockXZ } from '../../src/world/roomSchema';
import { roomDefinitions } from '../../src/world/rooms';

const room = (id: string) => roomDefinitions.get(id)!;
const models = (id: string, model: string) =>
  room(id).decor!.filter((d) => d.model === model);

function occupied(id: string, x: number, y: number, z: number) {
  return room(id).blocks.some(
    (b) =>
      Math.abs(b.position.y - y) < b.size.y / 2 &&
      distanceToBlockXZ(b, x, z) === 0,
  );
}

it('run12: wszystkie cztery ekrany wieży mają podkład za obrazem', () => {
  const { position: p } = models('run12', 'tv_screen_tower')[0]!;
  const screens = room('run12').decals!.filter(
    ({ position: q }) => Math.hypot(p.x - q.x, p.z - q.z) < 1.5 && q.y > 2,
  );
  expect(screens).toHaveLength(4);
  for (const { position: q, yaw = 0 } of screens) {
    const panel = room('run12').blocks.find(
      (b) =>
        b.visible !== false &&
        b.material === 'machine' &&
        b.position.y === q.y &&
        distanceToBlockXZ(
          b,
          q.x - Math.sin(yaw) * 0.05,
          q.z - Math.cos(yaw) * 0.05,
        ) === 0,
    )!;
    expect(distanceToBlockXZ(panel, q.x, q.z)).toBeCloseTo(0.01);
  }
});

it('run13 i run18: zawór i górna dźwignia są tuż przed powierzchnią montażu', () => {
  for (const [id, mechanism, index] of [
    ['run13', 'cold-flush', 0],
    ['run18', 'engine-hoist', 1],
  ] as const) {
    const trigger = room(id).mechanisms!.find((m) => m.id === mechanism)!
      .triggers[index]!;
    if (trigger.kind !== 'switch') throw new Error(mechanism);
    const { x, y, z } = trigger.position;
    expect(occupied(id, x, y, z)).toBe(false);
    expect(occupied(id, x, y, z - 0.06)).toBe(true);
  }
});

it('run14: wrogowie mogą wejść z atrium na każdy stół przez ławkę', () => {
  const prison = room('run14');
  const nav = new ArenaNavigation(prison);
  const tables = models('run14', 'pr_mess_table');
  expect(tables).toHaveLength(4);
  for (const {
    position: { x, z },
  } of tables) {
    const path = nav.path(prison.playerSpawn, { x, y: 0.95, z });
    expect(path.some((p) => p.y > 0.5 && p.y < 0.6)).toBe(true);
    expect(path.at(-2)!.y).toBeGreaterThan(0.9);
    expect(occupied('run14', x, 0.8, z + 1.12)).toBe(false);
  }
});

it('run15: z parkietu można dojść między ramiona każdej kanapy VIP', () => {
  const club = room('run15');
  const nav = new ArenaNavigation(club);
  const sofas = models('run15', 'dc_sofa_u');
  expect(sofas).toHaveLength(3);
  for (const sofa of sofas) {
    const target = { ...sofa.position, x: sofa.position.x - 0.5 };
    const p = nav.path(club.playerSpawn, target).at(-2)!;
    expect(Math.hypot(p.x - target.x, p.z - target.z)).toBeLessThan(1);
  }
});

it('run16: oba końce torów mają widoczną przesłonę i oznaczenia', () => {
  for (const side of [-1, 1]) {
    const end = room('run16').blocks.filter(
      (b) => side * b.position.x > 32 && b.visible !== false && b.size.z > 9,
    );
    expect(end.some((b) => b.material === 'glass_clear')).toBe(true);
    expect(end.some((b) => b.material === 'neon_amber')).toBe(true);
  }
});

it('run17: gabloty omijają cały tor ruchomego regału archiwistki', () => {
  const move = room('run17').mechanisms!.find(
    (m) => m.id === 'archivist-globe',
  )!.effects[0]!;
  if (move.kind !== 'mover') throw new Error('Brak ruchomego regału');
  const cases = room('run17').decor!.filter((d) =>
    d.model.startsWith('vlt_pedestal_'),
  );
  expect(cases).toHaveLength(4);
  for (const { position: p } of cases) {
    if (Math.abs(p.z - move.from.z) > move.size.z / 2 + 0.4) continue;
    expect(
      p.x < move.from.x - move.size.x / 2 - 0.4 ||
        p.x > move.to.x + move.size.x / 2 + 0.4,
    ).toBe(true);
  }
});

it('run19: podesty mają osiem podpór i prześwit między nimi', () => {
  for (const side of [-1, 1]) {
    for (const x of [19.9, 22.1])
      for (const z of [1.4, 4.6])
        expect(occupied('run19', side * x, 1, z)).toBe(true);
    expect(occupied('run19', side * 21, 1, 3)).toBe(false);
  }
});

it('run20: grzejniki stoją na posadzkach, a drzwiczki nie blokują komody', () => {
  const radiators = models('run20', 'pst_radiator');
  expect(new Set(radiators.map((d) => d.position.y))).toEqual(
    new Set([0, 3.6, 7.2]),
  );
  const { x, y, z } = models('run20', 'pst_cabinet')[0]!.position;
  expect(occupied('run20', x, y + 0.5, z)).toBe(true);
  expect(occupied('run20', x - 0.5, y + 0.5, z)).toBe(false);
});

it('run21: szafka gaśnicza zatrzymuje ciało, lustra są nad umywalkami', () => {
  const { x, y, z } = models('run21', 'blk_fire_cabinet')[0]!.position;
  expect(occupied('run21', x, y + 0.45, z - 0.1)).toBe(true);
  expect(
    room('run21').blocks.filter((b) => b.material === 'brk_mirror'),
  ).toHaveLength(4);
});

it('run22: regały mają wolną wnękę, nośną belkę i ładunek z prawej', () => {
  const racks = models('run22', 'wh_pallet_rack');
  expect(racks).toHaveLength(6);
  for (const {
    position: { x, z },
  } of racks) {
    expect(occupied('run22', x - 0.96, 1, z)).toBe(false);
    expect(occupied('run22', x - 0.96, 1.7, z)).toBe(true);
    expect(occupied('run22', x + 0.96, 0.6, z)).toBe(true);
  }
});
