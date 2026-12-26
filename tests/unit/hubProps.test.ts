import { noodlesState } from '../../src/scenes/hubCutaway';
import { describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { SIM_DT } from '../../src/core/loop';
import { HubProps, hubPropTextsSchema } from '../../src/world/hubProps';
import { hubPropSchema, loadHubLayout } from '../../src/world/hubSchema';
import { selectHubTarget } from '../../src/world/hubStations';
import { HubPropView } from '../../src/scenes/hubPropView';
import hideout from '../../src/data/hub/hideout.json';
import texts from '../../src/data/hub/props.pl.json';
import { applyHubCampaign } from '../../src/world/hubCampaign';
import { missionDefinitions } from '../../src/world/missions';
// Warianty after/until się wykluczają: limit świateł dotyczy układu na każdym etapie kampanii.
const campaignStages = () => {
  const all = [...missionDefinitions.values()].sort(
    (a, b) => a.number - b.number,
  );
  return Array.from(
    { length: all.length + 1 },
    (_, i) => new Set(all.slice(0, i).map((m) => m.id)),
  );
};
const maxActiveLights = (l: Parameters<typeof applyHubCampaign>[0]) =>
  Math.max(
    ...campaignStages().map(
      (s) => (applyHubCampaign(l, s).lights ?? []).length,
    ),
  );

const layout = loadHubLayout(hideout);
function setup() {
  const bus = new EventBus();
  const used: string[] = [];
  bus.on('hub_prop_used', ({ prop }) => used.push(prop));
  return {
    props: new HubProps(
      layout.props!,
      structuredClone(tuning.hub),
      bus,
      new Rng('props'),
      hubPropTextsSchema.parse(texts),
    ),
    used,
  };
}

describe('dane rekwizytów', () => {
  it('waliduje teksty, dodatnie focus i unikalne id', () => {
    expect(hubPropTextsSchema.safeParse(texts).success).toBe(true);
    expect(
      hubPropTextsSchema.safeParse({
        ...texts,
        jukebox: { ...texts.jukebox, tracks: ['x'] },
      }).success,
    ).toBe(false);
    expect(
      hubPropTextsSchema.safeParse({ ...texts, noodles: { lines: [] } })
        .success,
    ).toBe(false);
    const prop = layout.props![0]!;
    expect(() => loadHubLayout({ ...layout, props: [prop, prop] })).toThrow();
    expect(hubPropSchema.safeParse({ ...prop, kind: 'chair' }).success).toBe(
      false,
    );
    expect(
      hubPropSchema.safeParse({
        ...prop,
        focus: { ...prop.focus, size: { x: 0, y: 1, z: 1 } },
      }).success,
    ).toBe(false);
    for (const p of layout.props!)
      // Na stole zabiegowym leży się, a nie siedzi.
      if (p.kind !== 'look' && p.id !== 'seat_clinic')
        expect(p.label).toBe(texts.labels[p.kind]);
  });

  it('seat wymaga sit, a pozostałe rodzaje go nie przyjmują', () => {
    const seats = layout.props!.filter((p) => p.kind === 'seat');
    expect(seats).toHaveLength(13);
    for (const s of seats)
      expect(hubPropSchema.safeParse(s).success).toBe(true);
    const seat = seats[0]!;
    expect(hubPropSchema.safeParse({ ...seat, sit: undefined }).success).toBe(
      false,
    );
    const other = layout.props!.find((p) => p.kind !== 'seat')!;
    expect(hubPropSchema.safeParse({ ...other, sit: seat.sit }).success).toBe(
      false,
    );
    expect(
      hubPropSchema.safeParse({
        ...seat,
        sit: { ...seat.sit, yawDeg: Infinity },
      }).success,
    ).toBe(false);
  });

  it('siedziska gracza nie leżą na NPC', () => {
    for (const s of layout.props!.filter((p) => p.kind === 'seat'))
      for (const npc of layout.npcs!)
        expect(
          Math.hypot(
            s.sit!.position.x - npc.position.x,
            s.sit!.position.z - npc.position.z,
          ),
          `${s.id} / ${npc.id}`,
        ).toBeGreaterThan(0.8);
  });

  it('wybiera najbliższe trafienie rekwizytu przed NPC i stacją oraz odrzuca zasięg i pudło', () => {
    const focus = (z: number) => ({
      position: { x: 0, y: 1.6, z },
      size: { x: 1, y: 1, z: 0.5 },
    });
    const station = {
      id: 'missions' as const,
      position: { x: 0, z: -3 },
      radius: 1,
      focus: focus(-3),
    };
    const npc = { id: 'npc', focus: focus(-2) };
    const prop = { id: 'prop', focus: focus(-1) };
    const eye = { x: 0, y: 1.6, z: 0 };
    expect(
      selectHubTarget([station], [npc], eye, 0, 0, 3.5, 0, [prop]),
    ).toEqual({ kind: 'prop', id: 'prop' });
    expect(
      selectHubTarget([station], [npc], eye, 0, 0, 0.5, 0, [prop]),
    ).toBeNull();
    expect(selectHubTarget([], [], eye, Math.PI, 0, 3.5, 0, [prop])).toBeNull();
    expect(
      selectHubTarget([station], [npc], eye, 0, 0, 3.5, 0, [
        { ...prop, focus: focus(-3.2) },
      ]),
    ).toEqual({ kind: 'npc', id: 'npc' });
    expect(
      selectHubTarget([station], [], eye, 0, 0, 3.5, 0, [
        { ...prop, focus: focus(-3.2) },
      ]),
    ).toEqual({ kind: 'station', id: 'missions' });
  });

  it('przechodzień z tłumu nie przejmuje celu stacji, postaci z imieniem ani śladu', () => {
    const at = (id: string, z: number) => ({
      id,
      focus: { position: { x: 0, y: 1.6, z }, size: { x: 1, y: 1, z: 0.4 } },
    });
    const station = {
      ...at('missions', -3),
      id: 'missions' as const,
      position: { x: 0, z: -3 },
      radius: 1,
    };
    const eye = { x: 0, y: 1.6, z: 0 };
    const pick = (
      stations: (typeof station)[],
      npcs: ReturnType<typeof at>[],
      props: ReturnType<typeof at>[],
    ) =>
      selectHubTarget(
        stations,
        // Stoi najbliżej, tuż przed twarzą gracza.
        [at('tłum', -0.8), ...npcs],
        eye,
        0,
        0,
        3.5,
        0,
        props,
        undefined,
        undefined,
        new Set(['tłum']),
      );
    expect(pick([station], [], [])).toEqual({
      kind: 'station',
      id: 'missions',
    });
    expect(pick([station], [at('iskra', -2)], [])).toEqual({
      kind: 'npc',
      id: 'iskra',
    });
    expect(pick([], [], [at('slad', -2.5)])).toEqual({
      kind: 'prop',
      id: 'slad',
    });
    expect(pick([], [], [])).toEqual({ kind: 'npc', id: 'tłum' });
  });
});

it('odnowienie jest per id, miska ma dłuższe; jukebox obiega 0→1→2→0', () => {
  const { props, used } = setup();
  expect(props.track('jukebox')).toBe(0);
  expect(props.use('jukebox', 0)).toBe(true);
  expect(props.track('jukebox')).toBe(1);
  expect(props.use('jukebox', 0)).toBe(false);
  expect(props.use('noodles', 0)).toBe(true);
  expect(props.warmthLeft).toBe(tuning.hub.noodlesWarmthS);
  props.step(tuning.hub.propCooldownS);
  expect(props.use('jukebox', 0)).toBe(true);
  expect(props.track('jukebox')).toBe(2);
  expect(props.use('noodles', 0)).toBe(false);
  props.step(tuning.hub.propCooldownS);
  expect(props.use('jukebox', 0)).toBe(true);
  expect(props.track('jukebox')).toBe(0);
  props.step(tuning.hub.noodlesCooldownS);
  expect(props.warmthLeft).toBe(0);
  expect(props.use('noodles', 0)).toBe(true);
  expect(props.use('missing', 0)).toBe(false);
  expect(used).toEqual(['jukebox', 'noodles', 'jukebox', 'jukebox', 'noodles']);
});

it('ramen stoi na ladzie, pusta miska znika i wraca pełna', () => {
  const { props } = setup();
  const view = new HubPropView(props, tuning.hub);
  try {
    const bowl = view.root.getObjectByName('hub:soup:noodles')!;
    const contents = bowl.children[0]!;
    expect(contents.children.length).toBeGreaterThan(10);
    // Drewniany blat lady Heli pod strefą makaronu (wierzch 1,08 m).
    const noodles = layout.props!.find((p) => p.id === 'noodles')!.focus
      .position;
    const counter = layout.blocks.find(
      ({ position, size, material }) =>
        material === 'wood' &&
        Math.abs(noodles.x - position.x) < size.x / 2 &&
        Math.abs(noodles.z - position.z) < size.z / 2 &&
        Math.abs(position.y + size.y / 2 - 1.08) < 1e-6,
    )!;
    expect(bowl.position.y).toBeCloseTo(
      counter.position.y + counter.size.y / 2,
    );
    const restZ = bowl.position.z;
    view.render(1, noodlesState(0.82), undefined, { x: 0, y: 0, z: -0.2 });
    expect(bowl.position.z).toBeLessThan(restZ);
    expect(contents.visible).toBe(false);
    view.render(1, noodlesState(0.92));
    expect(bowl.visible).toBe(false);
    view.render(1, noodlesState(0.95));
    expect(bowl.visible && contents.visible).toBe(true);
    expect(bowl.position.z).toBeCloseTo(restZ);
  } finally {
    view.dispose();
  }
});

it('drobne rekwizyty znikają z daleka i wracają, a pusta miska nie pojawia się przez odległość', () => {
  const { props } = setup();
  const view = new HubPropView(props, tuning.hub);
  try {
    const bowl = view.root.getObjectByName('hub:soup:noodles')!;
    const { x, z } = bowl.position;
    const range = tuning.hub.propCullM;
    view.render(1);
    view.cull({ x: x + range + 1, y: 1.6, z }, range);
    expect(bowl.visible).toBe(false);
    view.render(1);
    view.cull({ x: x + 2, y: 1.6, z }, range);
    expect(bowl.visible).toBe(true);
    view.render(1, noodlesState(0.92));
    view.cull({ x, y: 1.6, z }, range);
    expect(bowl.visible).toBe(false);
  } finally {
    view.dispose();
  }
});

it('worek dostaje impuls w kierunku spojrzenia, interpoluje i wygasa deterministycznie', () => {
  const a = setup().props,
    b = setup().props;
  const view = new HubPropView(a, tuning.hub);
  for (const props of [a, b]) props.use('bag', -Math.PI / 2);
  expect(a.bags[0]!.velocity.x).toBeGreaterThan(0);
  expect(a.bags[0]!.velocity.z).toBeCloseTo(0);
  a.step(SIM_DT);
  b.step(SIM_DT);
  view.render(0.5);
  expect(view.root.getObjectByName('hub:bag:bag')!.rotation.z).toBeCloseTo(
    -a.bags[0]!.angle.x / 2,
  );
  let peak = 0;
  for (let i = 0; i < 3600; i++) {
    a.step(SIM_DT);
    b.step(SIM_DT);
    peak = Math.max(peak, Math.abs(a.bags[0]!.angle.x));
  }
  expect(peak).toBeGreaterThan(0.1);
  expect(a.bags).toEqual(b.bags);
  expect(a.bags[0]!.angle).toEqual({ x: 0, z: 0 });
  expect(a.bags[0]!.velocity).toEqual({ x: 0, z: 0 });
  view.dispose();
});

it('kwestie Heli są z danych i powtarzalne dla seeda', () => {
  const a = setup().props,
    b = setup().props;
  const lines = Array.from({ length: 30 }, () => a.noodleLine());
  expect(lines).toEqual(Array.from({ length: 30 }, () => b.noodleLine()));
  expect(new Set(lines).size).toBeGreaterThan(1);
  expect(lines.every((line) => texts.noodles.lines.includes(line))).toBe(true);
});

it('oprawa mieści się w limicie 100 świateł na każdym etapie kampanii', () => {
  expect(maxActiveLights(layout)).toBeLessThanOrEqual(100);
});
