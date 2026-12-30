import { expect, it } from 'vitest';
import hideout from '../../src/data/hub/hideout.json';
import m15 from '../../src/data/levels/m15-kamienna.json';
import { tuning } from '../../src/core/tuning';
import { ArenaNavigation } from '../../src/world/arenaNavigation';
import { distanceToBlockXZ } from '../../src/world/roomSchema';
import { roomDefinitions } from '../../src/world/rooms';
import { hubLayoutSchema } from '../../src/world/hubSchema';
import { applyHubExpansion } from '../../src/world/hubExpansion';
import { hideoutUpgrades } from '../../src/progression/hideout';

const room = (id: string) => roomDefinitions.get(id)!;

it('run23: przed przyciskiem skrytki mieści się gracz', () => {
  const market = room('run23');
  const trigger = market.mechanisms!.find((m) => m.id === 'smuggler-stash')!
    .triggers[0]!;
  if (trigger.kind !== 'switch') throw new Error('smuggler-stash');
  const { x, y, z } = trigger.position;
  for (const b of market.blocks) {
    if (Math.abs(b.position.y - y) < b.size.y / 2)
      expect(distanceToBlockXZ(b, x, z)).toBeGreaterThan(0);
    if (
      b.position.y + b.size.y / 2 > 0.01 &&
      b.position.y - b.size.y / 2 < tuning.player.capsuleHeight
    )
      expect(distanceToBlockXZ(b, x, z + 0.75)).toBeGreaterThan(
        tuning.player.capsuleRadius,
      );
  }
});

it('run24: migające światło salonu ma plafon nad źródłem', () => {
  const residence = room('run24');
  const source = residence.lights!.find(
    (l) =>
      l.flicker?.pattern === 'fail' && l.position.x > 16 && l.position.z < -8,
  )!;
  expect(
    residence.blocks.some(
      (b) =>
        b.material === 'light_panel' &&
        b.position.y > source.position.y &&
        distanceToBlockXZ(b, source.position.x, source.position.z) === 0,
    ),
  ).toBe(true);
});

it('run25: za oboma muralami jest płyta, a przed nimi nie ma pnączy', () => {
  const lab = room('run25');
  const murals = lab.decals!.filter((q) => q.texture === 'bio_nature_way');
  expect(murals).toHaveLength(2);
  for (const { position: p, size } of murals) {
    const backing = lab.blocks.find(
      (b) =>
        b.material === 'bio_frame' &&
        b.position.y === p.y &&
        Math.max(b.size.x, b.size.z) >= size.w &&
        distanceToBlockXZ(b, p.x, p.z) < 0.02,
    );
    expect(backing).toBeDefined();
    for (const d of lab.decor!.filter((d) => d.model.startsWith('run25_vines')))
      expect(
        Math.hypot(p.x - d.position.x, p.z - d.position.z),
      ).toBeGreaterThan(size.w / 2);
  }
});

it('run26: cztery różne obrazy leżą na licu zachodniej ściany monitorów', () => {
  const command = room('run26');
  const feeds = command.decals!.filter(
    (d) => d.position.x < -29.8 && d.position.y > 1 && d.position.y < 1.6,
  );
  expect(new Set(feeds.map((d) => d.texture)).size).toBe(4);
  for (const { position: p } of feeds) {
    const frame = command.blocks.find(
      (b) =>
        b.material === 'vlt_dark' &&
        b.position.y === p.y &&
        b.position.z === p.z,
    )!;
    expect(p.x - frame.position.x - frame.size.x / 2).toBeCloseTo(0.015, 3);
  }
});

it('run27: pościg dochodzi na gruz i do wnętrza kasy', () => {
  const theatre = room('run27');
  const nav = new ArenaNavigation(theatre);
  for (const target of [
    { x: 4.61, y: 0.4, z: 11.34 },
    { x: 3.85, y: 0, z: 7.6 },
  ])
    expect(nav.path(theatre.playerSpawn, target).at(-1)).toMatchObject(target);
});

it('południowa rampa Kamiennej łączy oba poziomy również w M15', () => {
  for (const { blocks } of [hideout, m15]) {
    const ramp = blocks.find(
      (b) => b.position.z === 11.5 && b.rotation?.z && b.walkable,
    )!;
    const angle = ramp.rotation!.z;
    expect(Math.cos(angle)).toBeGreaterThan(0);
    for (const [x, y] of [
      [11, 5.5],
      [19.7, 0],
    ] as const) {
      const top =
        ramp.position.y +
        (x - ramp.position.x) * Math.tan(angle) +
        ramp.size.y / (2 * Math.cos(angle));
      expect(top).toBeCloseTo(y, 2);
    }
  }
});

it('namioty zwężają się ku górze i zostawiają miejsce na trasie wózka po rozbudowie', () => {
  const base = hubLayoutSchema.parse(hideout);
  const expanded = applyHubExpansion(
    base,
    {
      tiers: Object.fromEntries(
        hideoutUpgrades.facilities.map((f) => [f.id, f.tiers.length]),
      ),
      carry: 0,
      earned: 0,
    },
    384,
  );
  for (const [layout, count] of [
    [base, 2],
    [expanded, 4],
  ] as const) {
    const tents = layout.decor!.filter((d) => /^dol_tent_[ab]$/.test(d.model));
    expect(tents).toHaveLength(count);
    for (const { position: p } of tents) {
      const layers = layout.blocks
        .filter(
          (b) =>
            b.position.x === p.x && b.position.z === p.z && b.visible === false,
        )
        .sort((a, b) => a.position.y - b.position.y);
      expect(layers).toHaveLength(4);
      expect(layers[0]!.size.z).toBeGreaterThan(layers.at(-1)!.size.z);
      for (const b of layers)
        expect(Math.abs(-39.2 - b.position.x) - b.size.x / 2).toBeGreaterThan(
          tuning.player.capsuleRadius,
        );
    }
  }
});
