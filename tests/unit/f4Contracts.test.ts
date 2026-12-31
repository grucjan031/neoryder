import { describe, expect, it } from 'vitest';
import { availableLegends } from '../../src/progression/legendarySchema';
import { EventBus } from '../../src/core/events';
import { moduleDefinitions } from '../../src/progression/moduleSchema';
import { droneModules } from '../../src/allies/drone/droneSchema';
import type { MetaState } from '../../src/core/metaTypes';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { loadoutDefinitions } from '../../src/progression/loadout';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { definitionPatchSchema } from '../../src/progression/patchSchema';
import {
  loadProgression,
  progression,
} from '../../src/progression/progressionSchema';
import {
  loadTalentTrees,
  talentTreeSchema,
  talentTrees,
} from '../../src/progression/talentSchema';
import {
  loadThreatLevels,
  threatLevels,
} from '../../src/progression/threatSchema';
import {
  loadUnlockDefinitions,
  unlockDefinitions,
} from '../../src/progression/unlocksSchema';
import { powerShop } from '../../src/progression/powerShop';
import { bladeDefinitions } from '../../src/combat/melee/bladeSchema';
import { powerDefinitions } from '../../src/combat/powers/registry';
import { weaponDefinitions } from '../../src/combat/weapons/weaponSchema';
import bladeTalentsRaw from '../../src/data/talents/blade.json';
import progressionRaw from '../../src/data/meta/progression.json';
import threatRaw from '../../src/data/meta/threat.json';
import unlocksRaw from '../../src/data/meta/unlocks.json';
import { RunManager } from '../../src/world/run';
import { generateSectorMap } from '../../src/world/sectorMap';
import { kuroganeSector } from '../../src/world/sectors';

/** Dane jednej zakładki do psucia w testach schematu. */
type RawTree = {
  tree: string;
  paths: { id: string; perks: Record<string, unknown>[] }[];
};
const tree = (change: (raw: RawTree) => void = () => {}): RawTree => {
  const raw = structuredClone(bladeTalentsRaw) as unknown as RawTree;
  change(raw);
  return raw;
};
const perk = (raw: RawTree, index = 0) => raw.paths[0]!.perks[index]!;
const threat = (level: number, overrides: Record<string, unknown> = {}) => ({
  level,
  name: `Poziom ${level}`,
  enemyHealth: level === 0 ? 0 : 0.1 * level,
  enemyDamage: level === 0 ? 0 : 0.05 * level,
  budgetMult: level === 0 ? 1 : 1 + 0.1 * level,
  rewardMult: level === 0 ? 1 : 1 + 0.15 * level,
  victoryData: level === 0 ? 0 : 10,
  ...overrides,
});

describe('dane meta F4 przechodzą schematy', () => {
  it('progression.json: stan startowy, krzywa 29 progów i nagrody', () => {
    const data = loadProgression(progressionRaw);
    expect(data).toEqual(progression);
    expect(data.levels.xpToNext).toHaveLength(29);
    expect(data.levels.xpToNext[0]).toBeGreaterThanOrEqual(50);
    expect(data.levels.xpToNext[0]).toBeLessThanOrEqual(150);
    expect(data.starter).toMatchObject({
      xp: 0,
      data: 0,
      talents: [],
      threat: { max: 0, selected: 0 },
      loadout: {
        blade: 'plasmaBlade',
        weapons: ['blaster'],
        powers: ['push'],
      },
    });
    expect(data.starter.unlocks).toEqual([
      'blade:plasmaBlade',
      'weapon:blaster',
      'weapon:pistol',
      'power:push',
    ]);
  });

  it('createStarterMetaState zwraca poprawny pełny MetaState bez wspólnych referencji z danymi', () => {
    const state = createStarterMetaState();
    expect(metaStateSchema.safeParse(state).success).toBe(true);
    expect(state.stats).toEqual({
      runs: 0,
      victories: 0,
      deaths: 0,
      kills: 0,
      bestVictoryS: null,
    });
    state.unlocks.push('weapon:rifle');
    expect(createStarterMetaState().unlocks).toHaveLength(4);
  });

  it('unlocks.json: wszystkie bronie, ostrza i sloty poza startowymi', () => {
    const loaded = loadUnlockDefinitions(unlocksRaw);
    expect(
      [...unlockDefinitions.keys()].filter((id) => !id.startsWith('core:')),
    ).toEqual([...loaded.keys()]);
    const starter = new Set(progression.starter.unlocks);
    const expected = [
      ...[...weaponDefinitions.values()]
        .filter(
          (weapon) => weapon.source !== 'drop' && weapon.source !== 'legendary',
        )
        .map((weapon) => `weapon:${weapon.id}`),
      ...[...bladeDefinitions.keys()]
        .map((id) => `blade:${id}`)
        .filter((id) => !availableLegends().some((l) => l.unlock === id)),
      'drone:base',
      ...[...droneModules.keys()].map((id) => 'droneModule:' + id),
      ...[...moduleDefinitions.keys()].map((id) => `module:${id}`),
    ].filter((id) => !starter.has(id));
    const nonSkins = [...loaded.keys()].filter((id) => !id.startsWith('skin:'));
    expect(nonSkins.sort()).toEqual(expected.sort());
    expect(
      [...loaded.keys()].filter((id) => id.startsWith('skin:')).sort(),
    ).toEqual([
      'skin:biala-ceramika',
      'skin:bursztynowa-linia',
      'skin:miejski-kamuflaz',
      'skin:nocny-karbon',
      'skin:zielony-sygnal',
    ]);
    for (const id of starter) expect(loaded.has(id)).toBe(false);
    // Sloty broni 1/2/3 są stałe; dawnych slotów broni nie ma w sklepie.
    expect(loaded.has('slot:weapon2')).toBe(false);
    expect(loaded.has('slot:weapon3')).toBe(false);
    // Spelle i ich poziomy sprzedaje mentor (powerShop.json), a dwa sloty są od początku.
    expect([...powerShop.keys()].sort()).toEqual(
      [...powerDefinitions.keys()].sort(),
    );
    expect(powerShop.get('focus')!.price).toBeGreaterThan(0);
    expect(loaded.has('slot:power2')).toBe(false);
    expect(loaded.get('blade:staffBlade')?.cost.data).toBeGreaterThan(0);
    const levelPrices = new Map<string, [number, number]>([
      ['weapon:rifle', [32, 1]],
      ['weapon:sg8', [170, 6]],
      ['weapon:pm45', [180, 7]],
      ['weapon:r90', [200, 8]],
      ['weapon:ar19', [64, 3]],
      ['weapon:ak94', [96, 5]],
      ['weapon:augA9', [120, 7]],
      ['weapon:scarX', [144, 9]],
      ['weapon:famasF3', [168, 11]],
      ['blade:infernoBlade', [120, 8]],
      ['blade:voltBlade', [168, 14]],
    ]);
    // Poziomy karabinów i ostrzy żywiołów rozkładają zakupy w czasie (docs/balance-ekonomia.md).
    for (const [id, [price, level]] of levelPrices)
      expect(loaded.get(id)).toMatchObject({
        cost: { data: price },
        minLevel: level,
      });
    const convertedPrices: Record<string, number> = {
      'droneModule:designator': 245,
      'droneModule:stream': 225,
      'droneModule:armor': 285,
      'module:superconductor': 240,
      'module:pulseCell': 280,
      'module:overloadCell': 180,
      'module:stunCell': 200,
      'weapon:sniper': 190,
      'weapon:beam': 280,
      'weapon:crossbow': 220,
      'weapon:arcCaster': 315,
      'weapon:clusterLauncher': 315,
      'module:splitter': 240,
      'module:overloadCapacitor': 240,
      'module:stickyCharge': 240,
      'blade:staffBlade': 350,
      'skin:biala-ceramika': 200,
    };
    for (const unlock of loaded.values()) {
      expect(unlock.minLevel).toBeGreaterThanOrEqual(1);
      if (!levelPrices.has(unlock.id))
        expect(unlock.minLevel).toBeLessThanOrEqual(6);
      const convertedPrice = convertedPrices[unlock.id];
      if (convertedPrice !== undefined) {
        expect(unlock.cost).toEqual({ data: convertedPrice });
      } else if (!unlock.id.startsWith('slot:')) {
        if (!levelPrices.has(unlock.id) || unlock.id.startsWith('blade:'))
          expect(unlock.cost.data).toBeGreaterThanOrEqual(80);
        expect(unlock.cost.data).toBeLessThanOrEqual(
          unlock.id.startsWith('module:')
            ? 240
            : unlock.id.startsWith('weapon:')
              ? 450
              : unlock.id === 'drone:base'
                ? 300
                : unlock.id.startsWith('droneModule:')
                  ? 260
                  : 200,
        );
      }
    }
  });

  it('threat.json: poziomy 0-10 kolejne, poziom 0 neutralny, wartości rosnące', () => {
    expect(loadThreatLevels(threatRaw)).toEqual(threatLevels);
    expect(threatLevels).toHaveLength(11);
    expect(threatLevels[0]).toMatchObject({
      level: 0,
      enemyHealth: 0,
      enemyDamage: 0,
      budgetMult: 1,
      rewardMult: 1,
    });
    expect(threatLevels[1]).toMatchObject({
      enemyHealth: 0.07,
      enemyDamage: 0.1,
      budgetMult: 1.25,
      rewardMult: 1.15,
      victoryData: 10,
    });
    for (let i = 1; i < threatLevels.length; i++) {
      const prev = threatLevels[i - 1]!;
      const cur = threatLevels[i]!;
      expect(cur.enemyHealth).toBeGreaterThan(prev.enemyHealth);
      expect(cur.rewardMult).toBeGreaterThan(prev.rewardMult);
    }
  });

  it('talenty: schemat działa na pustym zbiorze (dane w zadaniu 04)', () => {
    expect(loadTalentTrees([]).size).toBe(0);
    expect(talentTrees).toBeInstanceOf(Map);
  });
});

describe('schematy odrzucają błędne przykłady', () => {
  it('unlocks: nieznane id, nieznany slot, duplikat, brak kosztu i ujemny koszt', () => {
    const ok = { id: 'weapon:rifle', cost: { data: 32 }, minLevel: 1 };
    expect(() => loadUnlockDefinitions([ok])).not.toThrow();
    expect(() =>
      loadUnlockDefinitions([{ ...ok, id: 'weapon:nieistnieje' }]),
    ).toThrow();
    expect(() =>
      loadUnlockDefinitions([{ ...ok, id: 'slot:weapon9' }]),
    ).toThrow();
    expect(() => loadUnlockDefinitions([{ ...ok, id: 'rifle' }])).toThrow();
    expect(() => loadUnlockDefinitions([ok, ok])).toThrow();
    expect(() => loadUnlockDefinitions([{ ...ok, cost: {} }])).toThrow();
    expect(() =>
      loadUnlockDefinitions([{ ...ok, cost: { data: -5 } }]),
    ).toThrow();
    expect(() =>
      loadUnlockDefinitions([{ ...ok, cost: { data: 1, unknown: 1 } }]),
    ).toThrow();
  });

  it('threat: brak poziomu 0, poziom 0 nieneutralny i luka w poziomach', () => {
    expect(() => loadThreatLevels([threat(0), threat(1)])).not.toThrow();
    expect(() => loadThreatLevels([threat(1), threat(2)])).toThrow();
    expect(() => loadThreatLevels([threat(0), threat(2)])).toThrow();
    expect(() =>
      loadThreatLevels([threat(0, { budgetMult: 1.2 }), threat(1)]),
    ).toThrow();
    expect(() =>
      loadThreatLevels([threat(0, { rewardMult: 2 }), threat(1)]),
    ).toThrow();
    expect(() => loadThreatLevels([])).toThrow();
  });

  it('progression: ekwipunek startowy spoza odblokowań lub nieznany', () => {
    const base = structuredClone(progressionRaw);
    expect(() => loadProgression(base)).not.toThrow();
    const locked = structuredClone(base);
    locked.starter.loadout.weapons = ['rifle'];
    expect(() => loadProgression(locked)).toThrow();
    const unknown = structuredClone(base);
    unknown.starter.unlocks.push('weapon:nieistnieje');
    expect(() => loadProgression(unknown)).toThrow();
  });

  it('talentTree: koszt poza 1-3, zła zakładka, liczba ścieżek i perków, nieznany perk', () => {
    const ok = (raw: RawTree) => talentTreeSchema.safeParse(raw).success;
    expect(ok(tree())).toBe(true);
    for (const cost of [0, 4, 1.5])
      expect(ok(tree((raw) => (perk(raw).cost = cost)))).toBe(false);
    expect(ok(tree((raw) => (raw.tree = 'hybrid')))).toBe(false);
    expect(ok(tree((raw) => raw.paths.pop()))).toBe(false);
    expect(ok(tree((raw) => raw.paths[0]!.perks.pop()))).toBe(false);
    expect(ok(tree((raw) => (perk(raw).id = 'bladeRoot')))).toBe(false);
  });

  it('talentTree: parametry, opis i efekty muszą się zgadzać z listą liczb perka', () => {
    const ok = (raw: RawTree) => talentTreeSchema.safeParse(raw).success;
    expect(ok(tree((raw) => (perk(raw).params = {})))).toBe(false);
    expect(
      ok(
        tree((raw) => {
          perk(raw).params = { ...(perk(raw).params as object), extra: 1 };
        }),
      ),
    ).toBe(false);
    expect(ok(tree((raw) => (perk(raw).description = 'Daje {nic}.')))).toBe(
      false,
    );
    for (const effects of [
      { modifiers: [{ stat: 'nope', type: 'flat', param: 'energy' }] },
      { modifiers: [{ stat: 'damage', type: 'flat', param: 'nope' }] },
      { tags: ['bez-krzyżyka'] },
      { perks: ['nope'] },
      { patches: [] },
    ])
      expect(ok(tree((raw) => (perk(raw).effects = effects)))).toBe(false);
  });

  it('loadTalentTrees: powtórzona zakładka, ścieżka i perk', () => {
    expect(() => loadTalentTrees([tree(), tree()])).toThrow(
      'Powtórzone id: blade',
    );
    expect(() =>
      loadTalentTrees([tree((raw) => (raw.paths[1]!.id = raw.paths[0]!.id))]),
    ).toThrow('Powtórzone id');
    expect(() =>
      loadTalentTrees([
        tree((raw) => (raw.paths[1]!.perks = raw.paths[0]!.perks)),
      ]),
    ).toThrow('Powtórzone id');
  });

  it('definitionPatch: nieznany op, zły prefiks celu, pusta ścieżka i nieliczba dla add/mul', () => {
    const ok = {
      target: 'power:chain',
      op: 'add',
      path: 'jumps',
      value: 1,
    };
    expect(definitionPatchSchema.safeParse(ok).success).toBe(true);
    expect(
      definitionPatchSchema.safeParse({
        target: 'weapon:rifle',
        op: 'set',
        path: 'statuses',
        value: [{ id: 'burning' }],
      }).success,
    ).toBe(true);
    expect(definitionPatchSchema.safeParse({ ...ok, op: 'div' }).success).toBe(
      false,
    );
    expect(
      definitionPatchSchema.safeParse({ ...ok, target: 'enemy:drone' }).success,
    ).toBe(false);
    expect(definitionPatchSchema.safeParse({ ...ok, path: '' }).success).toBe(
      false,
    );
    expect(
      definitionPatchSchema.safeParse({ ...ok, value: 'dużo' }).success,
    ).toBe(false);
    expect(
      definitionPatchSchema.safeParse({ ...ok, op: 'mul', value: Infinity })
        .success,
    ).toBe(false);
  });

  it('metaState: ujemne wartości, za długa historia i wybór ponad max', () => {
    const base = createStarterMetaState();
    expect(metaStateSchema.safeParse(base).success).toBe(true);
    expect(metaStateSchema.safeParse({ ...base, xp: -1 }).success).toBe(false);
    const record = {
      runId: 'a:1',
      outcome: 'death' as const,
      elapsedS: 1,
      layerReached: 1,
      threatLevel: 0,
      rewards: { xp: 1, data: 1 },
    };
    const tooMany: MetaState = {
      ...base,
      lastRuns: Array.from({ length: 11 }, () => record),
    };
    expect(metaStateSchema.safeParse(tooMany).success).toBe(false);
    expect(
      metaStateSchema.safeParse({
        ...base,
        threat: { max: 0, selected: 1 },
      }).success,
    ).toBe(false);
  });
});

describe('RunManager a pola F4', () => {
  const create = (bus = new EventBus()) =>
    new RunManager(bus, (seed) => generateSectorMap(kuroganeSector, seed), {
      sector: kuroganeSector,
      now: () => 1,
    });

  it('newRun wypełnia loadout z presetu, talents [] i threatLevel 0', () => {
    const manager = create();
    const state = manager.newRun('f4', 'bladeDancer');
    expect(state.loadout).toEqual(loadoutDefinitions.get('bladeDancer'));
    expect(state.loadout).not.toBe(loadoutDefinitions.get('bladeDancer'));
    expect(state.talents).toEqual([]);
    expect(state.threatLevel).toBe(0);
    expect(() => manager.newRun('f4', 'missing')).toThrow('Nieznany ekwipunek');
    manager.dispose();
  });

  it('newRun przyjmuje własne opcje (ekwipunek, talenty, poziom zagrożenia)', () => {
    const manager = create();
    const custom = {
      ...loadoutDefinitions.get('classic')!,
      id: 'custom',
      tags: [],
    };
    const state = manager.newRun('f4', 'custom', {
      loadout: custom,
      talents: ['melPerfectParry'],
      threatLevel: 3,
    });
    expect(state.loadout).toEqual(custom);
    expect(state.talents).toEqual(['melPerfectParry']);
    expect(state.threatLevel).toBe(3);
    expect(manager.restore(state)).toEqual(state);
    expect(() =>
      manager.newRun('f4', 'classic', { threatLevel: -1 }),
    ).toThrow();
    manager.dispose();
  });

  it('RunSummary niesie threatLevel i liczy ukończone węzły elite', () => {
    const bus = new EventBus();
    const manager = create(bus);
    manager.newRun('f4-elites', 'classic', { threatLevel: 2 });
    const elite = manager.state.map.layers
      .flat()
      .find((candidate) => candidate.type === 'elite');
    expect(elite).toBeDefined();
    bus.emit('room_cleared', {
      nodeId: elite!.id,
      type: 'elite',
      timeS: 10,
    });
    const summary = manager.finish('death');
    expect(summary.elitesCleared).toBe(1);
    expect(summary.threatLevel).toBe(2);
    manager.dispose();
  });
});
