import { expect, it } from 'vitest';
import en from '../../src/data/i18n/en/hub/arcade.pl.json';
import { EventBus } from '../../src/core/events';
import { SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import {
  ARCADE_LANES,
  HubArcade,
  arcadeSchema,
  hubArcade,
} from '../../src/world/hubArcade';
import type { ArcadeControls } from '../../src/world/hubArcade';

const t = tuning.hub;
const idle: ArcadeControls = { up: false, down: false, start: false };
const create = (seed: string, best = 0) => {
  const bus = new EventBus();
  const kinds: string[] = [];
  bus.on('hub_toy', ({ kind }) => kinds.push(kind));
  const game = new HubArcade({ x: 0, y: 0, z: 0 }, t, new Rng(seed), bus, best);
  return { game, kinds };
};
const HAZARDS = ['spark', 'grate', 'drone'];

/** Gracz, który widzi najbliższą kolumnę i idzie na jej wolny tor z ludzką reakcją. */
const play = (game: HubArcade): ArcadeControls => {
  const next = game.things
    .filter(
      ({ kind, at }) =>
        HAZARDS.includes(kind) && at > game.distance - t.arcadeReachPx,
    )
    .sort((a, b) => a.at - b.at);
  const at = next[0]?.at;
  const blocked = next.filter((h) => h.at === at).map(({ lane }) => lane);
  const free = [0, 1, 2]
    .filter((lane) => !blocked.includes(lane))
    .sort((a, b) => Math.abs(a - game.lane) - Math.abs(b - game.lane))[0]!;
  return { up: free > game.lane, down: free < game.lane, start: false };
};

it('teksty: tłumaczenie ma te same odcinki i wiersze tablicy', () => {
  const translated = arcadeSchema.parse(en);
  expect(translated.stages).toHaveLength(hubArcade.stages.length);
  expect(translated.rows.map(({ score }) => score)).toEqual(
    hubArcade.rows.map(({ score }) => score),
  );
});

it('bez gracza szczur ginie po dwóch uderzeniach, a wynik zapisuje się raz', () => {
  const { game, kinds } = create('stoi');
  expect(game.step(SIM_DT, { ...idle, start: true })).toBeNull();
  expect(game.phase).toBe('play');
  let end = null;
  for (let i = 0; i < 90 / SIM_DT && !end; i++) end = game.step(SIM_DT, idle);
  expect(end).toBe('record');
  expect(game.best).toBe(game.score);
  expect(kinds.filter((k) => k === 'arcadeHit').length).toBeGreaterThan(0);
  expect(kinds.filter((k) => k === 'arcadeOver')).toHaveLength(1);
  // Przypadkowy skok tuż po końcu nie zaczyna nowego biegu.
  game.step(SIM_DT, { ...idle, start: true });
  expect(game.phase).toBe('over');
  for (let i = 0; i < t.arcadeRetryS / SIM_DT + 1; i++) game.step(SIM_DT, idle);
  game.step(SIM_DT, { ...idle, start: true });
  expect(game.phase).toBe('play');
  game.leave();
  expect(game.phase).toBe('title');
});

it('każdą rurę da się przebiec: uważny gracz mija minutę i wszystkie odcinki', () => {
  for (let seed = 0; seed < 12; seed++) {
    const { game } = create(`rura${seed}`);
    game.step(SIM_DT, { ...idle, start: true });
    let hits = 0;
    for (let i = 0; i < 75 / SIM_DT; i++) {
      const helmet = game.helmet;
      game.step(SIM_DT, play(game));
      if (helmet && !game.helmet) hits++;
      expect(game.phase, `ziarno ${seed}`).toBe('play');
    }
    expect(hits, `ziarno ${seed}`).toBe(0);
    expect(game.stage).toBeGreaterThanOrEqual(hubArcade.stages.length - 1);
  }
});

it('każda kolumna zostawia wolny tor najwyżej jeden od poprzedniego', () => {
  const { game } = create('kolumny');
  game.step(SIM_DT, { ...idle, start: true });
  const columns = new Map<number, Set<number>>();
  for (let i = 0; i < 60 / SIM_DT; i++) {
    game.step(SIM_DT, play(game));
    for (const { kind, at, lane } of game.things)
      if (HAZARDS.includes(kind))
        columns.set(at, (columns.get(at) ?? new Set()).add(lane));
  }
  let previous = [0];
  for (const [, blocked] of [...columns].sort(([a], [b]) => a - b)) {
    const free = [0, 1, 2].filter((lane) => !blocked.has(lane));
    expect(blocked.size).toBeLessThan(ARCADE_LANES);
    expect(
      free.some((lane) => previous.some((p) => Math.abs(p - lane) <= 1)),
    ).toBe(true);
    previous = free;
  }
  expect(columns.size).toBeGreaterThan(30);
});
