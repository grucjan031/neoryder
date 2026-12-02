import { Scene } from 'three';
import { MissionScene } from '../../src/scenes/mission';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { EventBus } from '../../src/core/events';
import { Rng } from '../../src/core/rng';
import { tuning } from '../../src/core/tuning';
import { createMemorySaveStore } from '../../src/core/save';
import { saveMetaManager } from '../../src/progression/metaSave';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { expect, it } from 'vitest';
import { missionDefinitions } from '../../src/world/missions';
import { missionSchema } from '../../src/world/missionSchema';
import { levelForMission, levelDefinitions } from '../../src/world/levels';
import { auditMap } from '../../src/world/mapAudit';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { metaStateSchema } from '../../src/progression/metaStateSchema';

const contracts = [...missionDefinitions.values()].filter(
  (m) => m.kind === 'side',
);
it('odrzuca próbę Na czas bez progów medali przed rozpoczęciem zlecenia', async () => {
  const mission = missionDefinitions.get('z01-lewy-prad')!;
  const store = createMemorySaveStore();
  const meta = new MetaManager(createStarterMetaState());
  meta.acceptContract(
    mission.contract!.contact,
    new Set([mission.contract!.after]),
  );
  await saveMetaManager(store, meta);
  const scene = new MissionScene({
    store,
    loadModels: false,
    params: new URLSearchParams({ mission: mission.id, speedrun: '1' }),
  });
  try {
    await expect(
      scene.init(
        {
          commands: new CommandRegistry(),
          bus: new EventBus(),
          rng: new Rng('z01'),
          tuning,
          debug: true,
          loop: new GameLoop({ step() {}, render() {} }),
        },
        new Scene(),
      ),
    ).rejects.toThrow('Tryb Na czas jest niedostępny dla tej misji.');
  } finally {
    scene.dispose();
  }
});
it('bramka R23 wymaga sześciu zleceń od różnych mieszkańców', () => {
  expect(
    new Set(contracts.map((m) => m.contract?.giver)).size,
  ).toBeGreaterThanOrEqual(6);
  expect(
    missionSchema.safeParse({ ...contracts[0], contract: undefined }).success,
  ).toBe(false);
});
it.each(contracts)(
  '$id ładuje własne cele na tej samej geometrii',
  (mission) => {
    const base = levelDefinitions.get(mission.level!)!;
    const level = levelForMission(mission);
    expect(level.blocks).toEqual(base.blocks);
    expect(level.objectiveOrder).toEqual(mission.objectives.map((o) => o.id));
    for (const [id, point] of Object.entries(level.objectivePositions)) {
      const onFloor = base.blocks.some(
        ({ position, size }) =>
          Math.abs(position.y + size.y / 2 - point.y) < 0.05 &&
          Math.abs(position.x - point.x) <= size.x / 2 &&
          Math.abs(position.z - point.z) <= size.z / 2,
      );
      expect(onFloor, id).toBe(true);
    }
    const errors = (map: typeof base, objectives: typeof mission.objectives) =>
      auditMap({ ...map, objectives })
        .filter((f) => f.severity === 'error')
        .map((f) => f.rule + ':' + f.path);
    const known = new Set(
      errors(base, missionDefinitions.get(base.id)!.objectives),
    );
    expect(
      errors(level, mission.objectives).filter((e) => !known.has(e)),
    ).toEqual([]);
  },
);
it.each(contracts)(
  '$id wymaga rozmowy po właściwej misji i przetrwa odczyt starego zapisu',
  (m) => {
    const state = createStarterMetaState();
    delete state.sideMissions;
    const meta = new MetaManager(metaStateSchema.parse(state));
    const job = m.contract!;
    expect(meta.state.sideMissions).toEqual({ accepted: [], completed: [] });
    expect(meta.acceptContract(job.contact, new Set())).toBeUndefined();
    expect(meta.acceptContract('brak', new Set([job.after]))).toBeUndefined();
    expect(meta.acceptContract(job.contact, new Set([job.after]))).toBe(
      job.offer,
    );
    expect(
      meta.acceptContract(job.contact, new Set([job.after])),
    ).toBeUndefined();
    expect(
      MetaManager.restore(meta.state).state.sideMissions?.accepted,
    ).toEqual([m.id]);
    expect(meta.state.campaign.completed).toEqual([]);
  },
);

it.each(contracts)(
  '$id rozlicza cele, nagrodę i debrief na scenie liniowej',
  async (mission) => {
    const store = createMemorySaveStore();
    const meta = new MetaManager(createStarterMetaState());
    meta.acceptContract(
      mission.contract!.contact,
      new Set([mission.contract!.after]),
    );
    await saveMetaManager(store, meta);
    const scene = new MissionScene({
      store,
      loadModels: false,
      params: new URLSearchParams({ mission: mission.id }),
    });
    const commands = new CommandRegistry();
    try {
      await scene.init(
        {
          commands,
          bus: new EventBus(),
          rng: new Rng(mission.id),
          tuning: structuredClone(tuning),
          debug: true,
          loop: new GameLoop({ step() {}, render() {} }),
        },
        new Scene(),
      );
      const step = () =>
        scene.step(SIM_DT, {
          held: new Set(),
          pressed: new Set(),
          released: new Set(),
          lookDelta: { x: 0, y: 0 },
        });
      if (mission.countdown) {
        step();
        expect(commands.execute('countdown set 0')).toBe('OK');
        step();
        expect(scene.query('screen')).toBe('respawning');
        for (
          let i = 0;
          i < Math.ceil(tuning.level.respawnDelayS / SIM_DT) + 2;
          i++
        )
          step();
        expect(JSON.parse(commands.execute('countdown status'))).toMatchObject({
          running: true,
        });
      }
      if (mission.contract!.giver === 'wolan') {
        commands.execute('god');
        commands.execute('tp 60 0');
        step();
        commands.execute('encounter clear');
        commands.execute('escort tp');
      }
      for (const o of mission.objectives)
        expect(commands.execute('objective done ' + o.id), o.id).toBe(
          'Cel ukończony.',
        );
      await expect
        .poll(
          async () => (await store.loadMeta())?.meta.campaign.pendingDebrief,
        )
        .toBe(mission.id);
      const saved = (await store.loadMeta())!.meta;
      expect(saved.sideMissions?.completed).toEqual([mission.id]);
      expect(saved.campaign.completed).toEqual([]);
      expect(saved.data - meta.state.data).toBe(
        mission.rewards.firstClear.data,
      );
      expect(saved.cores - meta.state.cores).toBe(
        mission.rewards.firstClear.cores ?? 0,
      );
    } finally {
      scene.dispose();
    }
  },
);
