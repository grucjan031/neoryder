import { expect, it } from 'vitest';
import raw from '../../src/data/levels/m11-nadajnik.json';
import { missionDefinitions } from '../../src/world/missions';
import { loadLevel } from '../../src/world/levelSchema';
import { levelWaves } from '../../src/world/levels';
import { missionSchema } from '../../src/world/missionSchema';
import { MissionObjectives } from '../../src/world/missionObjectives';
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
import { readFileSync, existsSync } from 'node:fs';
const mission = missionDefinitions.get(raw.id)!;
const level = loadLevel(raw, mission, levelWaves);
it.each([false, true])(
  'w scenie Rapier naprawia węzeł, odtwarza checkpoint i rozlicza obie premie (bufor i podwójna awaria: %s)',
  async (buffered) => {
    const store = createMemorySaveStore(),
      meta = createStarterMetaState();
    meta.campaign.completed = [...mission.requires];
    await saveMetaManager(store, new MetaManager(meta));
    const commands = new CommandRegistry();
    const context = {
      bus: new EventBus(),
      commands,
      rng: new Rng('m11'),
      tuning: structuredClone(tuning),
      debug: true,
      loop: new GameLoop({ step() {}, render() {} }),
    };
    const create = (resume = false) =>
      new MissionScene({
        store,
        loadModels: false,
        navigate() {},
        params: new URLSearchParams(
          'mission=' + raw.id + (resume ? '&continue=1' : ''),
        ),
      });
    let scene = create();
    const tick = (frames: number, held = false) => {
      const input: InputSnapshot = {
        held: new Set(held ? ['power2'] : []),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      };
      for (let i = 0; i < frames; i++) scene.step(SIM_DT, input);
    };
    const status = () =>
      JSON.parse(commands.execute('uplink status')) as {
        state: string;
        progress: number;
        graceRemainingS: number;
        nodes: { state: string }[];
      };
    try {
      await scene.init(context, new Scene());
      commands.execute('god');
      if (buffered) {
        commands.execute('tp 43 3 -90');
        tick(130);
      }
      commands.execute('checkpoint przed-masztem');
      commands.execute('tp 120 0 -90');
      tick(125, true);
      expect(status().state).toBe('running');
      expect(status().graceRemainingS).toBeCloseTo(
        (buffered ? 35 : 20) - 5 * SIM_DT,
        1,
      );
      commands.execute('uplink down polnocny');
      if (buffered) commands.execute('uplink down wschodni');
      expect(status().nodes[0]?.state).toBe('down');
      commands.execute('tp 120 -20 -90');
      tick(130, true);
      expect(status().nodes[0]?.state).toBe('up');
      const west = level.objectivePositions.transmisja!.x - 21;
      let hackedWest = false;
      const off = context.bus.on('damage_dealt', ({ tags, point, amount }) => {
        if (
          tags.includes('#hack') &&
          amount > 0 &&
          point &&
          Math.hypot(point.x - west, point.z - 2) < 2
        )
          hackedWest = true;
      });
      commands.execute('uplink skip 0.11');
      for (let i = 0; i < 1800 && !hackedWest; i++) tick(1);
      off();
      expect(hackedWest).toBe(true);
      commands.execute('encounter clear');
      commands.execute('uplink skip 0.36');
      tick(1);
      await expect
        .poll(async () => (await store.loadMission!())?.checkpointId)
        .toBe('pasmo-35');
      scene.dispose();
      scene = create(true);
      await scene.init(context, new Scene());
      expect(status().progress).toBe(0.35);
      expect(status().state).toBe('running');
      commands.execute('uplink skip 1');
      tick(1);
      commands.execute('tp 199 0 -90');
      tick(130);
      await expect
        .poll(async () => (await store.loadMeta())?.meta.campaign.completed)
        .toContain(raw.id);
      const result = (await store.loadMeta())!.meta;
      expect(result.cores - meta.cores).toBe(
        progression.rewards.coresVictory + (buffered ? 1 : 2),
      );
      expect(result.data - meta.data).toBe(
        progression.rewards.dataVictory + 95 + (buffered ? 20 : 0),
      );
      expect(scene.query('mission')).toMatchObject({
        bonusStates: {
          stabilnosc: buffered ? 'failed' : 'done',
          obejscie: buffered ? 'done' : 'failed',
        },
      });
    } finally {
      scene.dispose();
    }
  },
  120000,
);
it('łączy sześć sekcji i trzy osiągalne na siatce węzły', () => {
  expect(level.weather).toBe('rain');
  for (const sign of level.signs ?? []) {
    expect(
      existsSync(
        `public/assets/textures/${sign.kind === 'holo' ? 'holo' : 'signs'}/${sign.texture}.webp`,
      ),
    ).toBe(true);
  }
  expect(level.sections.map((s) => s.id)).toEqual([
    'klatka',
    'lacznik',
    'zaplecze',
    'maszt',
    'zejscie',
    'plac',
  ]);
  const u = mission.objectives.find((o) => o.kind === 'uplink')!;
  for (const n of u.nodes) {
    const d = Math.hypot(
      n.position.x - u.position.x,
      n.position.z - u.position.z,
    );
    expect(d).toBeGreaterThanOrEqual(18);
    expect(d).toBeLessThanOrEqual(25);
  }
  expect(
    level.checkpoints.flatMap((c) => c.uplinkCheckpoint?.progress ?? []),
  ).toEqual(u.checkpoints);
  expect(
    level.encounters.filter((e) => e.reinforcementFor).map((e) => e.wave),
  ).toEqual(u.waves!.map((w) => w.wave));
  expect([
    ...level.lights!.map((l) => l.color),
    ...level.signs!.map((s) => s.tint),
  ]).toEqual(expect.arrayContaining(['#4271ff', '#8652ff', '#6dff4a']));
  const stairwell = level.lights!.filter((l) => l.position.x < 20);
  expect(stairwell).toHaveLength(3);
  for (const light of stairwell) expect(light.color).toBe('#ffd3a0');
  for (const color of [
    ...level.lights!.filter((l) => l.position.x >= 20).map((l) => l.color),
    ...level.signs!.map((s) => s.tint),
  ]) {
    expect(['#4271ff', '#8652ff', '#ffb549', '#6dff4a', '#ffebce']).toContain(
      color,
    );
  }
});
it('odblokowanie, premie i opcjonalny bufor', () => {
  expect(mission.requires).toEqual(['m10-archiwum']);
  expect(mission.rewards.firstClear).toEqual({ data: 95, cores: 1 });
  expect(mission.bonuses).toEqual([
    expect.objectContaining({
      kind: 'objectiveDone',
      until: 'transmisja',
      objective: 'bufor',
      reward: { data: 20 },
    }),
    expect.objectContaining({
      kind: 'uplinkStable',
      maxDown: 1,
      reward: { cores: 1 },
    }),
  ]);
  const bad = structuredClone(mission);
  const b = bad.objectives.find((o) => o.kind === 'interact')!;
  b.optional = false;
  expect(missionSchema.safeParse(bad).success).toBe(false);
  const u = mission.objectives.find((o) => o.kind === 'uplink')!;
  expect(
    missionSchema.safeParse({
      ...mission,
      objectives: mission.objectives.map((o) =>
        o === u ? { ...u, nodes: [u.nodes[0], u.nodes[0], u.nodes[1]] } : o,
      ),
    }).success,
  ).toBe(false);
  const model = new MissionObjectives(
    mission,
    level.objectiveOrder,
    {},
    { signal() {}, explode() {} },
    2,
    1,
    level.objectiveOrder,
  );
  expect(model.done('transmisja')).toBe(true);
  expect(model.done('zejscie-kanal')).toBe(true);
  expect(model.complete).toBe(true);
});
it('zachowuje tekst kwestii scenariusza, w tym całą scenę przejęcia na placu', () => {
  const source = readFileSync(
    'docs/fabula/misje/misja-11-nadajnik.md',
    'utf8',
  ).split('## Dialogi')[1]!;
  const spoken = (text: string) =>
    Array.from(
      text.matchAll(/^\*\*(\p{L}+)(?: \([^)]+\))?:\*\* (.+)$/gmu),
      (m) => ({ speaker: m[1]!.toLowerCase(), text: m[2]!.trimEnd() }),
    );
  const script = source.split('### Po misji')[0]!;
  const sort = (lines: { speaker: string; text: string }[]) =>
    lines.map((l) => l.speaker + ':' + l.text).sort();
  expect(
    sort([...mission.briefing, ...mission.radio.flatMap((r) => r.lines)]),
  ).toEqual(sort(spoken(script)));
  expect(
    mission.radio.find((r) => r.trigger === 'enterSection:plac')?.lines,
  ).toEqual(spoken(script.split('**Plac z ekranem')[1]!));
  expect(level.terminalMessage?.text).toBe('Dziękujemy za materiał.');
});
