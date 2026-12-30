import { existsSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { Scene as ThreeScene } from 'three';
import { statusDefinitions } from '../../src/combat/status';
import { EventBus } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { TREE_IDS } from '../../src/core/metaTypes';
import { Rng } from '../../src/core/rng';
import type { RunState, SectorMap } from '../../src/core/runTypes';
import { Stats } from '../../src/core/stats';
import { tuning } from '../../src/core/tuning';
import { loadoutDefinitions } from '../../src/progression/loadout';
import {
  PERK_PARAMS,
  perkParams,
  talentIndex,
  talentTrees,
} from '../../src/progression/talentSchema';
import {
  describeTalent,
  resolveTalents,
  TalentSystem,
} from '../../src/progression/talents';
import { MetaManager, defaultMetaRules } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { RoomScene } from '../../src/scenes/roomScene';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { RunManager } from '../../src/world/run';
import { roomDefinitions } from '../../src/world/rooms';
import { loadWaves } from '../../src/world/waves';
import wavesData from '../../src/data/waves/roomTest.json';

const places = [...talentIndex.values()];
const nodes = places.map(({ node }) => node);

describe('dane zakładek talentów', () => {
  it('ma trzy zakładki ze ścieżkami walki i Laboratorium, w kolejności z kontraktu', () => {
    expect([...talentTrees.keys()]).toEqual(['resonance', 'gunner', 'blade']);
    expect([...TREE_IDS]).toEqual(['resonance', 'gunner', 'blade']);
    expect([...talentTrees.values()].map(({ name }) => name)).toEqual([
      'Rezonant',
      'Strzelec',
      'Walka wręcz',
    ]);
    for (const { paths, tree } of talentTrees.values()) {
      expect(paths).toHaveLength(tree === 'gunner' ? 4 : 3);
      for (const { perks, id } of paths)
        expect(perks).toHaveLength(id === 'implantLab' ? 2 : 5);
    }
    expect(nodes.map(({ id }) => id)).toEqual(Object.keys(PERK_PARAMS));
    expect(talentIndex.size).toBe(47);
  });

  it('opis perka to jedno zdanie z liczbami z danych, bez nazw chronionych', () => {
    for (const node of nodes) {
      const description = describeTalent(node);
      expect(description, node.id).not.toMatch(/[{}]|NaN|undefined/);
      expect(description, node.id).toMatch(/[.!]$/);
      expect(`${node.name} ${description}`, node.id).not.toMatch(
        /jedi|sith|lightsaber|the force|superhot/i,
      );
    }
  });

  it('każdy perk ma obrazek w repo', () => {
    for (const { id } of nodes)
      expect(existsSync(`public/assets/ui/perks/${id}.webp`), id).toBe(true);
  });

  it('pierwszy perk każdej ścieżki daje tag buildu dla synergii', () => {
    for (const { node, tree, index } of places)
      expect(node.effects.tags ?? [], node.id).toEqual(
        index === 0 && node.id !== 'spareDie' ? [`#build_${tree.tree}`] : [],
      );
  });

  it('premie w statusach zgadzają się z liczbami w opisach perków', () => {
    const bonus = (id: string) =>
      statusDefinitions.get(id)?.damageTakenPerStack;
    expect(bonus('brittle')).toBe(perkParams('resBrittle').bonus);
    expect(bonus('marked')).toBe(perkParams('gunDeathMark').bonus);
    expect(bonus('sundered')).toBe(perkParams('melTitanArm').bonus);
  });
});

describe('resolveTalents', () => {
  it('składa modyfikatory ze źródłem talent:<id>, tagi i zasady ekwipunku', () => {
    expect(resolveTalents(['resThirdPower', 'resCapacitor'])).toEqual({
      modifiers: [
        {
          stat: 'maxEnergy',
          type: 'flat',
          value: 40,
          source: 'talent:resCapacitor',
        },
      ],
      tags: ['#build_resonance'],
      perks: ['thirdPower'],
    });
  });

  it('jest deterministyczne, ignoruje duplikaty i odrzuca nieznany id', () => {
    const ids = ['melLightStep', 'resCapacitor', 'gunShrapnel'];
    const a = resolveTalents(ids);
    expect(resolveTalents([...ids, ...ids].reverse())).toEqual(a);
    expect(a.modifiers).toHaveLength(3);
    expect(resolveTalents(['melPerfectParry', 'melHardGuard']).tags).toEqual([
      '#build_blade',
    ]);
    expect(() => resolveTalents(['bladeRoot'])).toThrow('Nieznany talent');
  });
});

describe('TalentSystem', () => {
  it('nakłada modyfikatory raz na obie instancje Stats i zdejmuje je po źródle', () => {
    const a = new Stats({ extraJumps: 0 });
    const b = new Stats({ extraJumps: 0 });
    const system = new TalentSystem({ stats: [a, b] });
    expect(system.add('melLightStep')).toBe(true);
    expect(system.add('melLightStep')).toBe(false);
    system.set(['melLightStep', 'melLightStep']);
    for (const stats of [a, b]) expect(stats.get('extraJumps')).toBe(1);
    system.clear();
    for (const stats of [a, b]) expect(stats.modifiers()).toEqual([]);
    expect(system.ids()).toEqual([]);
  });

  it('udostępnia tagi i zgłasza zmianę', () => {
    let changes = 0;
    const system = new TalentSystem({ onChange: () => (changes += 1) });
    system.set(['melPerfectParry', 'resCapacitor']);
    expect(system.tags().sort()).toEqual(['#build_blade', '#build_resonance']);
    system.clear();
    expect(changes).toBe(2);
    expect(system.tags()).toEqual([]);
    expect(() => system.add('nope')).toThrow('Nieznany talent');
  });
});

describe('RunManager.newRun z talentami', () => {
  const map: SectorMap = {
    sectorId: 's',
    layers: [[{ id: 'a', layer: 1, index: 0, type: 'combat', next: [] }]],
  };
  const manager = (): RunManager => new RunManager(new EventBus(), () => map);

  it('startuje z energią podniesioną talentem', () => {
    expect(manager().newRun('t', 'classic').energy).toBe(100);
    const state = manager().newRun('t', 'classic', {
      talents: ['resCapacitor', 'resCapacitor'],
    });
    expect(state.energy).toBe(140);
    expect(state.talents).toEqual(['resCapacitor']);
  });

  it('odrzuca nieznany talent', () => {
    expect(() =>
      manager().newRun('t', 'classic', { talents: ['bladeRoot'] }),
    ).toThrow('Nieznany talent');
  });
});

describe('talenty w pokoju', () => {
  const idle: InputSnapshot = {
    held: new Set(),
    pressed: new Set(),
    released: new Set(),
    lookDelta: { x: 0, y: 0 },
  };
  const active = new Set<RoomScene>();

  afterEach(() => {
    for (const scene of active) scene.dispose();
    active.clear();
  });

  function runState(talents: string[], hp = 100): RunState {
    return {
      seed: 'room-talents',
      sectorId: 'test',
      loadoutId: 'resonance',
      loadout: loadoutDefinitions.get('resonance')!,
      talents,
      threatLevel: 0,
      startedAtMs: 0,
      elapsedS: 0,
      map: {
        sectorId: 'test',
        layers: [
          [{ id: 'node', layer: 2, index: 0, type: 'combat', next: [] }],
        ],
      },
      currentNodeId: 'node',
      visited: [],
      hp,
      energy: 100,
      credits: 0,
      implants: [],
      stats: { kills: 0, damage: { melee: 0, power: 0, gun: 0, other: 0 } },
    };
  }

  async function setup(talents: string[], hp = 100) {
    const run = runState(talents, hp);
    const room = roomDefinitions.get('combatYard')!;
    const waves = loadWaves({
      ...wavesData,
      maxAlive: 8,
      spawnPoints: room.spawnPoints,
    });
    const scene = new RoomScene(room, run, waves, { loadModels: false });
    const commands = new CommandRegistry();
    const bus = new EventBus();
    await scene.init(
      {
        bus,
        commands,
        rng: new Rng(run.seed).fork('room:node'),
        loop: new GameLoop({ step() {}, render() {} }),
        tuning: structuredClone(tuning),
        debug: false,
      },
      new ThreeScene(),
    );
    active.add(scene);
    return { scene, commands, bus };
  }

  it('Lekki krok daje dodatkowy skok w pokoju i kosztuje wytrzymałość', async () => {
    const meta = new MetaManager(createStarterMetaState());
    meta.debugAddXp(defaultMetaRules.progression.levels.xpToNext[0]!);
    meta.buyTalent('melLightStep');
    expect(meta.freePoints).toBe(0);
    const { scene, bus } = await setup(meta.state.talents);
    expect(scene.query('extraJumps')).toBe(1);
    for (let i = 0; i < 10; i++) scene.step(SIM_DT, idle);
    const jumps: boolean[] = [];
    bus.on('player_jumped', ({ double }) => jumps.push(double));
    const jump = { ...idle, pressed: new Set(['jump'] as const) };
    scene.step(SIM_DT, jump);
    scene.step(SIM_DT, jump);
    expect(jumps).toEqual([false, true]);
    expect(scene.query('stamina')).toBe(75);
  });

  it('bez talentów synergia bladeDancer jest nieaktywna', async () => {
    const { scene } = await setup([]);
    expect(scene.query('talents')).toEqual([]);
    expect(scene.query('extraJumps')).toBe(0);
    expect(scene.query('synergies')).not.toContain('bladeDancer');
  });

  it('pierwsze perki Rezonanta i Walki wręcz włączają synergię bladeDancer', async () => {
    const { scene } = await setup(['melHardGuard', 'resMindShield']);
    expect(scene.query('synergies')).toContain('bladeDancer');
  });

  it('talent <id>, all i reset działają na żywo, bez podwójnego naliczania', async () => {
    const { scene, commands } = await setup([]);
    const energy = () => (scene['energy'] as { max: number }).max;
    expect(energy()).toBe(100);
    for (let i = 0; i < 3; i++) {
      commands.execute('talent resCapacitor');
      expect(energy()).toBe(140);
      commands.execute('talent resCapacitor');
      expect(energy()).toBe(100);
    }
    expect(commands.execute('talent nope')).toContain('Podaj znany');
    commands.execute('talent all');
    expect(scene.query('talents')).toHaveLength(47);
    expect(energy()).toBe(140);
    scene.step(SIM_DT, idle);
    commands.execute('talent reset');
    expect(scene.query('talents')).toEqual([]);
    expect(energy()).toBe(100);
    scene.step(SIM_DT, idle);
  });

  it('każdy zestaw startowy pokoju z kompletem perków przechodzi 5 s bez błędu', async () => {
    const { scene } = await setup(nodes.map(({ id }) => id));
    const input: InputSnapshot = {
      ...idle,
      held: new Set(['attack', 'moveForward']),
      pressed: new Set(['attack', 'power', 'power2']),
    };
    for (let i = 0; i < 300; i++) scene.step(SIM_DT, i % 20 ? idle : input);
    expect(scene.query('state')).toBeDefined();
  });
});
