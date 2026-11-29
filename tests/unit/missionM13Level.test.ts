import { Color, InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { MissionObjectives } from '../../src/world/missionObjectives';
import { MissionView } from '../../src/render/missionView';
import modelBounds from '../../src/data/render/mapModelBounds.json';
import { expect, it } from 'vitest';
import { MissionScene } from '../../src/scenes/mission';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import type { InputSnapshot } from '../../src/core/input';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { saveMetaManager } from '../../src/progression/metaSave';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { levelDefinitions, levelWaves } from '../../src/world/levels';
import { missionDefinitions } from '../../src/world/missions';
import { insideLevelZone } from '../../src/world/levelRuntime';
import { auditMap } from '../../src/world/mapAudit';
import raw from '../../src/data/levels/m13-kamerton.json';
import rewards from '../../src/data/meta/progression.json';
import dialogueText from '../../src/data/ui/missionDialogue.pl.json';
const level = levelDefinitions.get(raw.id)!,
  mission = missionDefinitions.get(raw.id)!;
const wings = ['skrzydlo-wsch', 'skrzydlo-zach', 'skrzydlo-pln'];
it('sprawdza trasę ośmiu sekcji, schody do sterowni, wejścia i bramy', () => {
  expect(level.sections.map((s) => s.id)).toEqual([
    'sluza',
    'magazyn',
    wings[0],
    wings[1],
    'bufor',
    wings[2],
    'hala',
    'winda',
  ]);
  expect(level.weather).toBe('indoorIndustrial');
  expect(
    mission.radio.find((e) => e.trigger === 'boss:defeated')?.lines.at(-1),
  ).toMatchObject({
    speaker: 'lind',
    text: 'My tylko produkujemy... Wiesz, kto kupuje? Myślisz, że robiliśmy to dla kilku patroli z Hut?',
  });
  expect(dialogueText.speakers).toHaveProperty('lind', 'Dr Agata Lind');
  expect(dialogueText.speakerIcons).toHaveProperty('lind', 'AL');
  expect(level.checkpoints).toHaveLength(6);
  expect(level.gates.find((g) => g.after.id === 'lind')?.block.position.x).toBe(
    192,
  );
  expect(level.checkpoints.at(-1)?.after?.id).toBe('lind');
  const stairs = level.blocks
    .filter((b) => b.walkable && b.position.z === -15 && b.size.x < 1)
    .sort((a, b) => a.position.x - b.position.x);
  expect(stairs).toHaveLength(10);
  const gallerySteps = level.blocks
    .filter((b) => b.walkable && b.position.z === 5.5 && b.size.x === 0.65)
    .sort((a, b) => b.position.x - a.position.x);
  expect(gallerySteps).toHaveLength(15);
  for (const [i, b] of gallerySteps.entries()) {
    expect(b.position.y + b.size.y / 2).toBeCloseTo(0.24 * (i + 1));
    expect(b.position.x + b.size.x / 2).toBeCloseTo(92.75 - i * 0.65);
  }
  expect(gallerySteps.at(-1)!.position.x - 0.325).toBeCloseTo(83);
  stairs.forEach((b, i) => {
    expect(b.position.y + b.size.y / 2).toBeCloseTo((i + 1) * 0.24);
    if (i)
      expect(b.position.x - stairs[i - 1]!.position.x).toBeCloseTo(b.size.x);
  });
  expect(level.objectivePositions.rejestr?.y).toBeCloseTo(2.4);
  expect(stairs.at(-1)!.position.x + 0.325).toBeCloseTo(172);
  for (const o of mission.objectives)
    expect(
      level.sections.some((s) =>
        insideLevelZone(level.objectivePositions[o.id]!, s.zone),
      ),
    ).toBe(true);
});
it('pilnuje oprawy, mocy i położenia opraw w każdej sekcji', () => {
  expect(level.blocks.length).toBeGreaterThanOrEqual(500);
  expect(level.lights).toHaveLength(50);
  expect(level.decor!.length).toBeGreaterThanOrEqual(120);
  expect(level.decals!.length).toBeGreaterThanOrEqual(100);
  expect(level.signs!.length).toBeGreaterThanOrEqual(14);
  expect(level.blocks.every((b) => !b.instance || b.model)).toBe(true);
  for (const section of level.sections) {
    const lights = level.lights!.filter((l) =>
      insideLevelZone(l.position, section.zone),
    );
    const warm = lights.filter((l) => l.color === '#ffd3a0');
    const hall = section.id === 'hala';
    expect(warm).toHaveLength(hall ? 6 : 4);
    for (const l of warm) {
      expect(l.intensity).toBeGreaterThanOrEqual(hall ? 16 : 18);
      expect(l.intensity).toBeLessThanOrEqual(hall ? 18 : 30);
      expect(l.range).toBeGreaterThanOrEqual(18);
      expect(l.range).toBeLessThanOrEqual(hall ? 18 : 22);
      expect(
        level.blocks.some(
          (b) =>
            b.material === 'light_panel' &&
            Math.hypot(
              b.position.x - l.position.x,
              b.position.y - l.position.y,
              b.position.z - l.position.z,
            ) < 0.5,
        ),
      ).toBe(true);
    }
    expect(
      lights
        .filter((l) => l.color !== '#ffd3a0')
        .every(
          (l) =>
            l.intensity! <= 8 &&
            ['#8652ff', '#4271ff', '#ffb549'].includes(l.color!),
        ),
    ).toBe(true);
  }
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

  const pods = level.blocks.filter((b) => b.model === 'bw_regen_pod');
  for (const o of mission.objectives)
    if (o.kind === 'shutdown') {
      expect(o.capsules).toHaveLength(6);
      for (const p of o.capsules!)
        expect(
          pods.some((b) => b.position.x === p.x && b.position.z === p.z),
        ).toBe(true);
    }
  expect(
    level.blocks.filter(
      (b) =>
        b.material === 'machine' &&
        b.size.x === 2 &&
        b.size.y === 9 &&
        b.size.z === 2,
    ),
  ).toHaveLength(6);
  expect(level.debrisAnchors!.length).toBeGreaterThanOrEqual(6);
  for (const p of level.debrisAnchors!)
    expect(
      level.blocks.some(
        (b) =>
          b.model && b.position.x === p.x && Math.abs(b.position.z - p.z) < 0.5,
      ),
    ).toBe(true);
  const boss = level.encounters.find((e) => e.bossFor === 'lind')!;
  expect(levelWaves.get(boss.wave)!.waves[0]!.groups).toEqual([
    { enemy: 'lind', count: 1 },
  ]);
  expect(mission.bonuses?.map((b) => b.reward)).toEqual([
    { data: 25 },
    { cores: 1 },
  ]);
});
it('diody kapsuł mają jeden bufor instancji, a ekran wskazuje przerwanie i wygaszenie', () => {
  const o = mission.objectives.find((o) => o.kind === 'shutdown')!;
  const model = new MissionObjectives(
    { objectives: [o] },
    [o.id],
    {},
    { signal() {}, explode() {} },
    2,
    1,
  );
  const view = new MissionView(model, 2);
  try {
    const lamps: InstancedMesh[] = [];
    view.root.traverse((object) => {
      if (object instanceof InstancedMesh) lamps.push(object);
    });
    expect(lamps).toHaveLength(1);
    const leds = lamps[0]!,
      color = new Color(),
      m = new Matrix4();
    expect(leds.count).toBe(13);
    model.shutdownHeld = true;
    model.step(o.holdS, o.position);
    view.update(1);
    leds.getColorAt(0, color);
    expect(color.getHexString()).toBe('5284ff');
    for (let i = 0; i < 6; i++) {
      leds.getColorAt(1 + i * 2, color);
      expect(color.getHexString()).toBe('7e326b');
      leds.getMatrixAt(1 + i * 2, m);
      const p = new Vector3().setFromMatrixPosition(m).add(o.position);
      expect(
        o.capsules!.some(
          (c) => Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < 0.2,
        ),
      ).toBe(true);
    }
    model.interruptShutdown(o.id);
    view.update(2);
    leds.getColorAt(0, color);
    expect(color.r).toBeGreaterThan(color.b);
    model.done(o.id);
    view.update(3);
    for (let i = 0; i < leds.count; i++) {
      leds.getColorAt(i, color);
      expect(color.getHexString()).toBe('66ee79');
    }
    for (const shape of [...level.blocks, ...level.decor!]) {
      if (!shape.model) continue;
      const asset = modelBounds[shape.model as keyof typeof modelBounds];
      expect(
        asset.materials.every((m) => !/_(red|cyan|magenta)$/.test(m)),
      ).toBe(true);
    }
  } finally {
    view.dispose();
  }
});

it.each([false, true])(
  'rozlicza noInterrupt, opcjonalny rejestr i zakończenie aktu przy przerwaniu = %s',
  async (interrupted) => {
    const store = createMemorySaveStore(),
      meta = createStarterMetaState();
    meta.campaign.completed = ['m12-sluza'];
    await saveMetaManager(store, new MetaManager(meta));
    const commands = new CommandRegistry(),
      context = {
        bus: new EventBus(),
        commands,
        rng: new Rng('kamerton'),
        tuning: structuredClone(tuning),
        debug: true,
        loop: new GameLoop({ step() {}, render() {} }),
      };
    const create = (resume = false) =>
      new MissionScene({
        store,
        loadModels: false,
        params: new URLSearchParams(
          'mission=' +
            raw.id +
            '&seed=kamerton' +
            (resume ? '&continue=1' : ''),
        ),
      });
    let scene = create();
    const tick = (frames: number, hold = false) => {
      const input: InputSnapshot = {
        held: new Set(hold ? ['power2'] : []),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      };
      for (let i = 0; i < frames; i++) scene.step(SIM_DT, input);
    };
    try {
      await scene.init(context, new Scene());
      commands.execute('god');
      commands.execute('tp 60 0 -90 0 0');
      tick(155, true);
      expect(JSON.parse(commands.execute('shutdown status')).active).toBe(
        wings[0],
      );
      if (interrupted) {
        // Gracz odchodzi od terminala. Pierwsza fala musi fizycznie dotrzeć do niego.
        commands.execute('tp 47 0 -90 0 0');
        for (let i = 0; i < 14; i++) {
          tick(60);
          if (
            JSON.parse(commands.execute('shutdown status')).interruptions[
              wings[0]!
            ]
          )
            break;
        }
        expect(
          JSON.parse(commands.execute('shutdown status')).interruptions[
            wings[0]!
          ],
        ).toBe(1);
        await expect
          .poll(
            async () =>
              (await store.loadMission!())?.shutdownInterruptions?.[wings[0]!],
          )
          .toBe(1);
        scene.dispose();
        scene = create(true);
        await scene.init(context, new Scene());
        commands.execute('god');
        expect(
          JSON.parse(commands.execute('shutdown status')).interruptions[
            wings[0]!
          ],
        ).toBe(1);
      }
      for (const id of wings)
        expect(commands.execute('shutdown done ' + id)).toBe('true');
      commands.execute('tp 164 -15 -90 0 0');
      for (let i = 0; i < 360; i++) {
        const at = scene.query('playerPos') as { x: number; y: number };
        if (at.x >= 176) break;
        commands.execute('look -90');
        scene.step(SIM_DT, {
          held: new Set(['moveForward']),
          pressed: new Set(),
          released: new Set(),
          lookDelta: { x: 0, y: 0 },
        });
      }
      expect((scene.query('playerPos') as { y: number }).y).toBeGreaterThan(
        2.4,
      );
      tick(125);
      expect(scene.query('mission')).toMatchObject({
        objectives: { rejestr: 'done' },
      });
      commands.execute('tp 178 0 -90 0 0');
      tick(90);
      expect(scene.query('mission')).toMatchObject({
        activeEncounters: expect.arrayContaining(['Lind']),
      });
      for (let i = 0; i < 12; i++) {
        commands.execute('kill all');
        tick(30);
        if (
          (scene.query('mission') as { objectives: { lind: string } })
            .objectives.lind === 'done'
        )
          break;
      }
      expect(scene.query('mission')).toMatchObject({
        objectives: { lind: 'done' },
        bonusStates: {
          zakupy: 'done',
          'bez-przerwan': interrupted ? 'failed' : 'done',
        },
      });
      commands.execute('tp 181 1.8 -90 0 0');
      tick(185);
      commands.execute('tp 201 0 -90 0 0.24');
      tick(65);
      await expect
        .poll(async () => (await store.loadMeta())?.meta.campaign.completed)
        .toContain(raw.id);
      const result = (await store.loadMeta())!.meta;
      expect(result.data - meta.data).toBe(
        rewards.rewards.dataVictory +
          165 +
          (result.stats.kills - meta.stats.kills) * rewards.rewards.dataPerKill,
      );
      expect(result.cores - meta.cores).toBe(
        rewards.rewards.coresVictory + (interrupted ? 2 : 3),
      );
    } finally {
      scene.dispose();
    }
  },
  120000,
);
