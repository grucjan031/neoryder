import { expect, it } from 'vitest';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { compareBuilds } from '../../src/ui/hub/workshopState';

it('zapisuje niezależny zestaw modułów i porównuje skutki modułu na tej samej broni', () => {
  const manager = new MetaManager(createStarterMetaState());
  manager.debugUnlockAll();
  const original = manager.state.loadout;
  manager.setLoadout({ ...original, modules: { blaster: ['pulseCell'] } });
  manager.saveBuild(1, 'Ogniwo');
  manager.setLoadout(original);
  const saved = manager.state.savedBuilds![0]!.loadout;
  const [weapon] = compareBuilds(manager.state.loadout, saved).weapons;
  expect(weapon?.lines.find((line) => line.key === 'damage')).toMatchObject({
    before: '20',
    after: '28',
    trend: 'better',
  });
  expect(weapon?.lines.find((line) => line.key === 'fireRate')?.trend).toBe(
    'worse',
  );
  expect(manager.applyBuild(1)).toEqual([]);
  expect(manager.state.loadout.modules.blaster).toEqual(['pulseCell']);
});

it('otwiera starszy zapis i zachowuje numery niezależnych slotów po usunięciu', () => {
  const legacy = createStarterMetaState();
  delete legacy.savedBuilds;
  const manager = MetaManager.restore(legacy);
  expect(manager.state.savedBuilds).toEqual([]);
  manager.saveBuild(1, 'Pierwszy');
  manager.saveBuild(3, 'Trzeci');
  manager.saveBuild(1, 'Nowy');
  const restored = MetaManager.restore(manager.serialize());
  expect(restored.applyBuild(1)).toEqual([]);
  restored.deleteBuild(1);
  expect(restored.state.savedBuilds?.map((s) => s.id)).toEqual([3]);
  expect(() => restored.saveBuild(4, 'Poza zakresem')).toThrow();
});

it('uzupełnia rdzenie w starym zapisie i zachowuje oba sloty w zapisie gracza i buildu', () => {
  const legacy = createStarterMetaState();
  delete legacy.loadout.cores;
  const manager = MetaManager.restore(legacy);
  expect(manager.loadout().cores).toEqual({});
  expect(() =>
    manager.setLoadout({ ...manager.state.loadout, cores: { power: 'echo' } }),
  ).toThrow('nieodblokowany');
  manager.debugUnlockAll();
  const cores = { blade: 'slashWave', power: 'echo' };
  manager.setLoadout({ ...manager.state.loadout, cores });
  manager.saveBuild(2, 'Fala i echo');
  const restored = MetaManager.restore(manager.serialize());
  expect(restored.missionEquipment().loadout.cores).toEqual(cores);
  expect(() =>
    restored.setLoadout({
      ...restored.state.loadout,
      cores: { power: 'slashWave' },
    }),
  ).toThrow();
  restored.setLoadout({ ...restored.state.loadout, cores: {} });
  expect(
    compareBuilds(
      restored.state.loadout,
      restored.state.savedBuilds![0]!.loadout,
    ).cores,
  ).toEqual([
    { path: 'blade', before: undefined, after: cores.blade },
    { path: 'power', before: undefined, after: cores.power },
  ]);
  expect(restored.applyBuild(2)).toEqual([]);
  expect(restored.loadout().cores).toEqual(cores);
});

it('wymienia wszystkie brakujące odblokowania i zachowuje aktualny ekwipunek', () => {
  const manager = new MetaManager(createStarterMetaState());
  manager.saveBuild(2, 'Test');
  const data = manager.serialize();
  const saved = data.savedBuilds![0]!.loadout;
  saved.weapons = ['rifle'];
  saved.blade = 'unknown';
  const restored = MetaManager.restore(data);
  expect(restored.applyBuild(2)).toEqual(['blade:unknown', 'weapon:rifle']);
  expect(restored.state.loadout).toEqual(data.loadout);
});

it('porównuje wyposażenie według slotów z perspektywy zapisanego buildu', () => {
  const current = createStarterMetaState().loadout;
  const saved = {
    ...current,
    weapons: ['rifle', 'blaster'],
    powers: ['push'],
    blade: 'test',
  };
  const diff = compareBuilds(current, saved);
  expect(diff.weapons[0]?.lines.some((line) => line.trend !== 'same')).toBe(
    true,
  );
  expect(diff.weapons[1]?.before).toBeUndefined();
  expect(diff.blade).toEqual([current.blade, saved.blade]);
  expect(diff.powers).toEqual([current.powers, saved.powers]);
});
