import { Scene } from 'three';
import { MissionScene } from '../../src/scenes/mission';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import type { InputSnapshot } from '../../src/core/input';
import progression from '../../src/data/meta/progression.json';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import raw from '../../src/data/levels/m12-sluza.json';
import { missionDefinitions } from '../../src/world/missions';
import { levelWaves } from '../../src/world/levels';
import { loadLevel } from '../../src/world/levelSchema';
import { auditMap } from '../../src/world/mapAudit';
import { insideLevelZone } from '../../src/world/levelRuntime';
const mission = missionDefinitions.get(raw.id)!;
const level = loadLevel(raw, mission, levelWaves);
it('waliduje punkty celów, sześć sekcji, obejście za laserami i suche pomosty', () => {
  expect(level.sections.map((s) => s.id)).toEqual([
    'kolektor',
    'filtry',
    'komora-a',
    'osadnik',
    'komora-b',
    'lacznik',
  ]);
  expect(level.weather).toBe('indoorIndustrial');
  for (const o of mission.objectives)
    expect(
      level.sections.some((s) =>
        insideLevelZone(level.objectivePositions[o.id]!, s.zone),
      ),
    ).toBe(true);
  const valve = level.objectivePositions['grodz-2']!;
  expect(valve.x).toBeGreaterThan(
    Math.max(
      ...level.hazards!.flatMap((h) =>
        h.kind === 'laser_gate' ? h.from.x : [],
      ),
    ),
  );
  expect(valve.z).toBeGreaterThan(0);
  for (const [id, z] of [
    ['flood-a', -3],
    ['osad', 0],
    ['flood-b', -6],
  ] as const) {
    const pool = level.hazards!.find((h) => h.id === id);
    if (pool?.kind !== 'flood') throw Error(id);
    let gap = 0;
    for (
      let x = pool.position.x - pool.size.x / 2;
      x <= pool.position.x + pool.size.x / 2;
      x += 0.25
    ) {
      const supported = level.blocks.some(
        (b) =>
          b.walkable &&
          b.size.z >= 0.8 &&
          Math.abs(b.position.x - x) <= b.size.x / 2 &&
          Math.abs(b.position.z - z) <= b.size.z / 2 &&
          b.position.y + b.size.y / 2 > pool.size.y,
      );
      gap = supported ? 0 : gap + 0.25;
      expect(gap).toBeLessThanOrEqual(1);
    }
  }
  expect(level.checkpoints.slice(1).map((p) => p.id)).toEqual([
    'przed-a',
    'po-pierwszej',
    'przed-b',
    'po-trzeciej',
  ]);
});
it('spełnia budżety oprawy, bez zastrzeżeń audytu i z prześwitem nad światłami', () => {
  expect(level.blocks.length).toBeGreaterThanOrEqual(450);
  expect(level.lights!.length).toBeGreaterThanOrEqual(40);
  expect(level.lights!.length).toBeLessThanOrEqual(50);
  expect(level.decor!.length).toBeGreaterThanOrEqual(120);
  expect(level.decals!.length).toBeGreaterThanOrEqual(100);
  expect(level.signs!.length).toBeGreaterThanOrEqual(12);
  expect(level.blocks.every((b) => !b.instance || !!b.model)).toBe(true);
  expect(auditMap(raw, { mapId: raw.id })).toEqual([]);
  const details = [
    ...level.blocks.filter(
      (b) =>
        b.position.y + b.size.y / 2 > 0 &&
        b.position.y - b.size.y / 2 < 3 &&
        (b.size.x < 8 || b.size.z < 8),
    ),
    ...[...(level.decor ?? []), ...(level.decals ?? [])].map((d) => ({
      position: d.position,
      size: { x: 0, z: 0 },
    })),
  ];
  const floors = level.blocks.filter((b) => b.position.y + b.size.y / 2 === 0);
  // Środek kwadratu 8 × 8 musi trafić w obrys przynajmniej jednego detalu
  // powiększony o 4 m. Zbiór przecinanych obrysów zmienia się tylko na ich krawędziach.
  for (const floor of floors) {
    if (Math.min(floor.size.x, floor.size.z) <= 8) continue;
    const minX = floor.position.x - floor.size.x / 2 + 4,
      maxX = floor.position.x + floor.size.x / 2 - 4;
    const minZ = floor.position.z - floor.size.z / 2 + 4,
      maxZ = floor.position.z + floor.size.z / 2 - 4;
    const boundaries = Array.from(
      new Set([
        minX,
        maxX,
        ...details.flatMap((d) =>
          [
            d.position.x - d.size.x / 2 - 4,
            d.position.x + d.size.x / 2 + 4,
          ].filter((x) => x > minX && x < maxX),
        ),
      ]),
    ).sort((a, b) => a - b);
    for (let i = 1; i < boundaries.length; i++) {
      const x = (boundaries[i]! + boundaries[i - 1]!) / 2;
      const spans = details
        .filter((d) => Math.abs(x - d.position.x) <= 4 + d.size.x / 2)
        .map((d) => ({
          min: d.position.z - d.size.z / 2 - 4,
          max: d.position.z + d.size.z / 2 + 4,
        }))
        .sort((a, b) => a.min - b.min);
      let end = minZ;
      for (const span of spans) {
        if (span.min > end) break;
        end = Math.max(end, span.max);
      }
      expect(
        end,
        'Niepokryty pas przy ' + x + ', ' + end,
      ).toBeGreaterThanOrEqual(maxZ);
    }
  }
  for (const { position: p, intensity, range, color } of level.lights!) {
    if (p.x < 24 || (color === '#ffd3a0' && (p.z > 10 || p.x >= 236))) {
      expect([intensity, range]).toEqual([6, 13]);
    } else if (color === '#ffd3a0') {
      expect([intensity, range]).toEqual([28, p.x < 176 ? 18 : 22]);
    } else {
      const accents = {
        '#3d6bff': [6.3, 5],
        '#8965ff': [16, p.x < 176 ? 16 : p.x < 236 ? 21 : 8],
        '#ffc078': [22, 8],
        '#83cb77': [12, 19],
      };
      expect([intensity, range]).toEqual(
        accents[color as keyof typeof accents],
      );
    }
    const walls = level.blocks.filter(
      (b) => b.size.y > 2 && Math.abs(p.y - b.position.y) <= b.size.y / 2,
    );
    for (const wall of walls) {
      const dx = Math.max(0, Math.abs(p.x - wall.position.x) - wall.size.x / 2);
      const dz = Math.max(0, Math.abs(p.z - wall.position.z) - wall.size.z / 2);
      expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(1.6);
    }
    const overhead = level.blocks.filter(
      (b) =>
        Math.abs(p.x - b.position.x) <= b.size.x / 2 &&
        Math.abs(p.z - b.position.z) <= b.size.z / 2 &&
        b.position.y + b.size.y / 2 >= p.y,
    );
    expect(
      Math.min(...overhead.map((b) => b.position.y - b.size.y / 2 - p.y)),
      JSON.stringify(p),
    ).toBeGreaterThanOrEqual(1.2);
  }
});
it('zachowuje dialogi scenariusza i oba warunki premii', () => {
  expect(mission.requires).toEqual(['m11-nadajnik']);
  expect(mission.rewards.firstClear).toEqual({ data: 95, cores: 1 });
  expect(mission.bonuses).toMatchObject([
    {
      kind: 'objectiveDone',
      objective: 'terminal-dyzurow',
      until: 'grodz-3',
      reward: { data: 20 },
    },
    {
      kind: 'noHazardContact',
      hazards: ['flood-a', 'flood-b'],
      until: 'grodz-3',
      reward: { cores: 1 },
    },
  ]);
  const source = readFileSync(
    'docs/fabula/misje/misja-12-sluza.md',
    'utf8',
  ).split('## Dialogi')[1]!;
  const expected = [...source.matchAll(/^\*\*(\p{L}+):\*\* (.+)$/gmu)].map(
    (m) => ({ speaker: m[1]!.toLowerCase(), text: m[2]!.trimEnd() }),
  );
  expect([
    ...mission.briefing,
    ...mission.radio
      .filter((r) => !/:\d+$/.test(r.trigger))
      .flatMap((r) => r.lines),
    ...mission.debrief,
  ]).toEqual(expected);
});

it('M12 powtarza 1800 kroków z 30 zgodnymi sumami', async () => {
  async function simulate() {
    const { create, context } = await missionFixture(false);
    const scene = create();
    const checks: number[] = [];
    try {
      await scene.init(context, new Scene());
      for (let i = 1; i <= 1800; i++) {
        scene.step(SIM_DT, {
          held: new Set(i % 240 < 120 ? ['moveForward'] : ['moveRight']),
          pressed: new Set(i % 300 === 1 ? ['jump'] : []),
          released: new Set(),
          lookDelta: { x: i % 40 === 0 ? 4 : 0, y: 0 },
        });
        if (i % 60 === 0) checks.push(scene.query('replayChecksum') as number);
      }
    } finally {
      scene.dispose();
    }
    return checks;
  }
  const first = await simulate();
  expect(first).toHaveLength(30);
  expect(new Set(first).size).toBeGreaterThan(1);
  expect(await simulate()).toEqual(first);
}, 60000);
async function missionFixture(peaceful = true) {
  const store = createMemorySaveStore(),
    meta = createStarterMetaState();
  meta.campaign.completed = [...mission.requires];
  await saveMetaManager(store, new MetaManager(meta));
  const commands = new CommandRegistry();
  const context = {
    bus: new EventBus(),
    commands,
    rng: new Rng('m12'),
    tuning: structuredClone(tuning),
    debug: true,
    loop: new GameLoop({ step() {}, render() {} }),
  };
  const create = (resume = false) =>
    new MissionScene({
      store,
      peaceful,
      loadModels: false,
      navigate() {},
      params: new URLSearchParams(
        'mission=' + raw.id + (resume ? '&continue=1' : ''),
      ),
    });
  return { store, meta, commands, context, create };
}
it.each([false, true])(
  'scena odtwarza zapis i rozlicza premie po kontakcie: %s',
  async (wet) => {
    const { store, meta, commands, context, create } = await missionFixture();
    let scene = create();
    const tick = (frames: number) => {
      const input: InputSnapshot = {
        held: new Set(),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      };
      for (let i = 0; i < frames; i++) scene.step(SIM_DT, input);
    };

    const clock = () =>
      JSON.parse(commands.execute('countdown status')) as {
        remainingS: number;
        running: boolean;
      };
    const tp = (x: number, z: number, y = 0) =>
      commands.execute('tp ' + x + ' ' + z + ' -90 0 ' + y);
    const walk = (x: number, z: number, jump = false) => {
      for (let frame = 0; frame < 1000; frame++) {
        const at = scene.query('playerPos') as {
          x: number;
          y: number;
          z: number;
        };
        const dx = x - at.x,
          dz = z - at.z;
        if (Math.hypot(dx, dz) < 0.14) return at.y;
        commands.execute('look ' + (Math.atan2(-dx, -dz) * 180) / Math.PI);
        scene.step(SIM_DT, {
          held: new Set(jump ? ['moveForward', 'jump'] : ['moveForward']),
          pressed: new Set(jump && frame === 0 ? ['jump'] : []),
          released: new Set(),
          lookDelta: { x: 0, y: 0 },
        });
      }
      throw Error(
        'Brak dojścia do ' +
          x +
          ', ' +
          z +
          ' z ' +
          JSON.stringify(scene.query('playerPos')),
      );
    };
    try {
      await scene.init(context, new Scene());
      expect(clock().running).toBe(false);
      tick(1);
      expect(scene.query('hazards')).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'laser-f1', phase: 'on' }),
          expect.objectContaining({ id: 'laser-f2', phase: 'off' }),
        ]),
      );
      tp(32, -6);
      tick(125);
      expect(scene.query('hazards')).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'laser-f1', alive: false }),
        ]),
      );
      tp(71, 0);
      tick(5);
      expect(clock().running).toBe(true);
      if (wet) {
        tp(87, 3);
        tick(60 * 24);
        expect(scene.query('playerHp')).toBeLessThan(
          Number(scene.query('playerMaxHp')),
        );
        expect(scene.query('mission')).toMatchObject({
          bonusStates: { 'suche-buty': 'failed' },
        });
      }
      if (wet) tp(106, -3, 2.4);
      else {
        tp(67, -3);
        expect(walk(86.5, -3)).toBeGreaterThan(3);
        walk(92, -3, true);
        expect(walk(106, -3)).toBeGreaterThan(3);
      }
      tick(125);
      commands.execute('countdown set 128');
      tp(111, -1);
      tick(2);
      await expect
        .poll(async () => (await store.loadMission!())?.checkpointId)
        .toBe('po-pierwszej');
      const saved = (await store.loadMission!())!.countdown!;
      tick(10);
      scene.dispose();
      scene = create(true);
      await scene.init(context, new Scene());
      expect(clock().remainingS).toBe(saved.remainingS);
      if (wet) {
        walk(119.5, 0);
        for (const [x, z] of [
          [119.5, 85],
          [138, 85],
          [138, 11],
          [154, 11],
          [154, 85],
          [174.5, 85],
          [174.5, 0],
        ] as const)
          walk(x, z);
        expect(scene.query('hazards')).toEqual(
          expect.arrayContaining([
            expect.objectContaining({ id: 'osad', contacts: 0 }),
          ]),
        );
        tp(200, -9, 2.4);
        tick(125);
      }
      if (wet) tp(222, 6, 3.6);
      else {
        walk(115, 0);
        expect(walk(146, 0)).toBeGreaterThan(3);
        walk(174, 0);
        walk(176, -6);
        expect(walk(194.8, -6)).toBeGreaterThan(3);
        walk(195, 5.7);
        expect(walk(222, 6)).toBeGreaterThan(4);
      }
      tick(125);
      tp(232, 2);
      tick(125);
      expect(clock().running).toBe(false);
      tp(257, 0);
      tick(185);
      tp(240, 0);
      tick(65);
      await expect
        .poll(async () => (await store.loadMeta())?.meta.campaign.completed)
        .toContain(raw.id);
      const result = (await store.loadMeta())!.meta;
      expect(result.cores - meta.cores).toBe(
        progression.rewards.coresVictory + (wet ? 1 : 2),
      );
      expect(result.data - meta.data).toBe(
        progression.rewards.dataVictory + 95 + (wet ? 20 : 0),
      );
    } finally {
      scene.dispose();
    }
  },
  120000,
);

it('wczytuje zapis bez pola zegara i usuwa próbę po wygaśnięciu okna', async () => {
  const { store, context, commands, create } = await missionFixture();
  let scene = create();
  try {
    await scene.init(context, new Scene());
    const save = (await store.loadMission!())!;
    expect(save.countdown).toBeUndefined();
    scene.dispose();
    scene = create(true);
    await scene.init(context, new Scene());
    commands.execute('tp 71 0 -90 0 0');
    const idle: InputSnapshot = {
      held: new Set(),
      pressed: new Set(),
      released: new Set(),
      lookDelta: { x: 0, y: 0 },
    };
    scene.step(SIM_DT, idle);
    commands.execute('countdown set 0');
    scene.step(SIM_DT, idle);
    expect(scene.query('mission')).toMatchObject({
      state: 'failed',
      failureMessage: 'Grodzie zamknęły się — okno procedur minęło.',
    });
    await expect.poll(async () => !!(await store.loadMission!())).toBe(false);
    expect((await store.loadMeta())?.meta.campaign.completed).not.toContain(
      raw.id,
    );
  } finally {
    scene.dispose();
  }
});
