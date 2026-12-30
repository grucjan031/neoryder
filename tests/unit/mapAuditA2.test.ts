import { expect, it } from 'vitest';
import { roomDefinitions } from '../../src/world/rooms';
import { distanceToBlockXZ } from '../../src/world/roomSchema';
import { coverBounds } from './runCoverBounds';

const room = (id: string) => roomDefinitions.get(id)!;
const models = (id: string, model: string) =>
  room(id).decor!.filter((d) => d.model === model);

it('run1: wolnostojące regały nie dostają tablic osiedlowych', () => {
  expect(models('run1', 'blk_noticeboard')).toHaveLength(0);
  const racks = room('run1').blocks.filter((b) => b.model === 'wh_pallet_rack');
  expect(racks.length).toBeGreaterThan(0);
  for (const rack of racks) expect(rack.size.z).toBeLessThan(1);
});

it('run2: w otwieranym sklepie S-05 jest posadzka i kolizja lady', () => {
  const { position: p } = models('run2', 'mall_checkout_counter').find(
    (d) => d.position.y === 0 && d.position.x > 18 && d.position.z > 6,
  )!;
  const under = room('run2').blocks.filter(
    (b) => distanceToBlockXZ(b, p.x, p.z) === 0,
  );
  expect(
    under.some((b) => b.walkable && b.position.y + b.size.y / 2 === 0),
  ).toBe(true);
  expect(
    under.some(
      (b) => b.bullets === false && b.position.y > 0 && b.position.y < 1,
    ),
  ).toBe(true);
});

it('run3: można stanąć przed zaworem między kabinami', () => {
  const mechanism = room('run3').mechanisms!.find(
    (m) => m.id === 'decon-purge',
  )!;
  const valve = mechanism.triggers.find(
    (t) => t.kind === 'switch' && t.position.x < -20,
  );
  if (valve?.kind !== 'switch') throw new Error('Brak zaworu w szatni');
  const { x, y, z } = valve.position;
  for (const b of room('run3').blocks) {
    if (Math.abs(b.position.y - y) < b.size.y / 2)
      expect(distanceToBlockXZ(b, x, z + 0.8)).toBeGreaterThan(0.35);
  }
});

it('run4: donice nie wchodzą na mosiężny podest', () => {
  const dial = models('run4', 'run4_dial')[0]!;
  for (const b of room('run4').blocks.filter(
    (b) => b.model === 'off_office_planter' && b.position.y < 2,
  ))
    expect(
      distanceToBlockXZ(b, dial.position.x, dial.position.z),
    ).toBeGreaterThan(2.2);
});

it('run5: ławki mają po jednym centralnym słupie', () => {
  const benches = models('run5', 'run5_bench');
  expect(benches).toHaveLength(3);
  for (const { position: p } of benches) {
    const posts = room('run5').blocks.filter(
      (b) =>
        b.position.x === p.x &&
        b.position.z === p.z &&
        Math.abs(b.position.y - 1.2) < b.size.y / 2,
    );
    expect(posts).toHaveLength(1);
  }
});

it('run6: ceny wózków i regałów są przed frontem obróconego modelu', () => {
  const tags = room('run6').decals!.filter(
    (d) => d.texture === 'targ_price_tags' && d.yaw,
  );
  expect(tags).toHaveLength(4);
  for (const tag of tags) {
    const { x, z } = tag.position;
    expect(
      room('run6').decor!.some(
        (d) =>
          ['bw_targ_parts_stall', 'bw_targ_noodle_cart'].includes(d.model) &&
          d.yaw === tag.yaw &&
          d.position.z === z &&
          (x - d.position.x) * Math.sin(tag.yaw) > 0.75,
      ),
    ).toBe(true);
  }
});

it('run7: szyldy basenu pozostają na parterze', () => {
  const signs = room('run7').signs!.filter(
    (s) => s.texture === 'res_winter_pool',
  );
  expect(signs).toHaveLength(2);
  for (const s of signs) expect(s.position.y).toBeLessThan(4.8);
});

it('run8: wejście ma symetryczne rzędy kasetonów', () => {
  const bays = models('run8', 'fus_ceiling_coffer_bay').filter(
    (d) => d.position.z > 22,
  );
  expect(bays.length).toBeGreaterThan(0);
  for (const { position: p } of bays)
    expect(bays.some(({ position: q }) => q.x === -p.x && q.z === p.z)).toBe(
      true,
    );
});

it('run9: peron bez donicy w biegu schodów i tablic biurowych', () => {
  expect(models('run9', 'off_whiteboard_wall')).toHaveLength(0);
  for (const { position: p } of models('run9', 'run9_planter'))
    expect(Math.hypot(p.x - 8, p.z + 34.2)).toBeGreaterThan(2);
});

it('run10: pełny obrys przewróconego regału nie sięga skrzyni', () => {
  const crate = room('run10').blocks.find(
    (b) =>
      b.model === 'ab_crate_broken' &&
      Math.hypot(b.position.x + 17.9, b.position.z + 11.7) < 1,
  )!;
  const racks = room('run10').blocks.filter(
    (b) => b.model === 'ab_rack_tall_toppled',
  );
  expect(racks.length).toBeGreaterThan(1);
  expect(crate.size.y).toBeLessThan(1);
  for (const rack of racks)
    for (const dx of [-0.5, 0.5])
      for (const dz of [-0.5, 0.5])
        expect(
          distanceToBlockXZ(
            coverBounds(rack),
            crate.position.x + dx * crate.size.x,
            crate.position.z + dz * crate.size.z,
          ),
        ).toBeGreaterThan(0);
});

it('run11: pole przy konsoli jest w sali, numery sal czytelne z obu stron', () => {
  const arc = room('run11').hazards!.find(
    (h) => h.id === 'surveillance-console-arc',
  );
  if (arc?.kind !== 'electric_field') throw new Error('Brak pola przy konsoli');
  expect(arc.position.x - arc.size.x / 2).toBeGreaterThan(4.1);
  const signs = room('run11').decals!.filter(
    (d) => d.texture === 'ak_tablice' && d.position.x === 2.85,
  );
  for (const yaw of [0, Math.PI])
    expect(signs.filter((d) => d.yaw === yaw)).toHaveLength(5);
});
