// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import type { Health } from '../../src/combat/damage/health';
import type { DamageSystem } from '../../src/combat/damage';
import { EventBus } from '../../src/core/events';
import { GameLoop } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { MetaManager } from '../../src/progression/meta';
import { saveMetaManager } from '../../src/progression/metaSave';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { perkParams, talentIndex } from '../../src/progression/talentSchema';
import type { TalentSystem } from '../../src/progression/talents';
import { Arena } from '../../src/scenes/arena';
import type { ScenePerks } from '../../src/scenes/scenePerks';
import { weeklyChallenge } from '../../src/world/weekly';

interface Inside {
  talentSystem: TalentSystem;
  perks: ScenePerks;
  health: Health;
  damage: DamageSystem;
}
const active: Arena[] = [];
afterEach(() => {
  for (const scene of active.splice(0)) scene.dispose();
  window.history.replaceState(null, '', '/');
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

async function arena(talents: string[], week?: string) {
  const store = createMemorySaveStore();
  await saveMetaManager(
    store,
    new MetaManager({ ...createStarterMetaState(), xp: 1e6, talents }),
  );
  window.history.replaceState(null, '', '/?scene=arena&loadout=classic');
  const scene = new Arena(
    false,
    false,
    week ? 'weekly' : 'arena',
    undefined,
    true,
    store,
  );
  const bus = new EventBus();
  await scene.init(
    {
      bus,
      rng: new Rng('arena-perks'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: false,
      camera: new PerspectiveCamera(),
      resume: vi.fn(),
      ...(week ? { replayWeek: week } : {}),
    },
    new ThreeScene(),
  );
  active.push(scene);
  return { bus, inside: scene as unknown as Inside };
}
const week = (preset: boolean) =>
  Array.from(
    { length: 52 },
    (_, i) => `2026-W${String(i + 1).padStart(2, '0')}`,
  ).find((id) => (weeklyChallenge(id).loadout !== 'any') === preset)!;
const TITAN = ['melHardGuard', 'melTitanArm', 'melBoomerang', 'melQuake'];

describe('perki talentów w arenie', () => {
  it('arena bierze kupione perki z zapisu mety', async () => {
    const { inside } = await arena(['resCapacitor']);
    expect(inside.talentSystem.has('resCapacitor')).toBe(true);
  });

  it('wyzwanie tygodnia z narzuconym ekwipunkiem gra bez perków, z wolnym — z nimi', async () => {
    const preset = await arena(['resCapacitor'], week(true));
    expect(preset.inside.talentSystem.has('resCapacitor')).toBe(false);
    const free = week(false);
    if (free) {
      const any = await arena(['resCapacitor'], free);
      expect(any.inside.talentSystem.has('resCapacitor')).toBe(true);
    }
  });

  it('Nieśmiertelny ratuje raz i wraca dopiero po wyznaczonej liczbie fal', async () => {
    const { bus, inside } = await arena([...TITAN, 'melUndying']);
    expect(talentIndex.has('melUndying')).toBe(true);
    const { arenaWaves } = perkParams('melUndying');
    const { lastStand } = inside.perks.blade;
    expect(lastStand()).toBe(true);
    expect(lastStand()).toBe(false);
    for (let wave = 1; wave < arenaWaves; wave++) {
      bus.emit('wave_cleared', { wave });
      expect(lastStand()).toBe(false);
    }
    bus.emit('wave_cleared', { wave: arenaWaves });
    expect(lastStand()).toBe(true);
  });
});
