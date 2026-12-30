import { implantDefinitions } from '../../src/progression/implants';
import { describe, expect, it, vi } from 'vitest';
import { DamageSystem, Health } from '../../src/combat/damage';
import { EntityRegistry } from '../../src/core/entities';
import { EventBus } from '../../src/core/events';
import type { EntityId, GameEvents } from '../../src/core/events';
import type { Vec3 } from '../../src/core/math';
import { Stats } from '../../src/core/stats';
import bladeDancerRaw from '../../src/data/synergies/bladeDancer.json';
import resonancePistoleroRaw from '../../src/data/synergies/resonancePistolero.json';
import stormGunnerRaw from '../../src/data/synergies/stormGunner.json';
import stormBringer from '../../src/data/synergies/stormBringer.json';
import orbisArmor from '../../src/data/implants/orbisArmor.json';
import { loadImplant } from '../../src/progression/implantSchema';
import { ImplantSystem } from '../../src/progression/implants';
import {
  loadSynergyDefinitions,
  SynergySystem,
  synergyDefinitions,
} from '../../src/progression/synergies';
import type {
  SynergyContext,
  SynergyDefinition,
} from '../../src/progression/synergies';

const BUILD = ['#build_blade', '#build_gunner', '#build_resonance'];

it('execute_performed wyzwala synergię gracza bez celu i używa tablicy Stats', () => {
  const bus = new EventBus();
  const addEnergy = vi.fn();
  const def = {
    id: 'executionReward',
    name: 'Wykończenie',
    requires: [],
    when: { event: 'execute_performed' },
    effects: [{ kind: 'add_energy', amount: 7 }],
  };
  const system = new SynergySystem(
    bus,
    {
      user: 1,
      stats: [new Stats({ damage: 1 }), new Stats({ damage: 1 })],
      addEnergy,
      coolWeapon() {},
      damage: { deal: () => 0 },
      targets: () => [],
      position: () => null,
    },
    loadSynergyDefinitions([def]),
  );
  bus.emit('execute_performed', {
    attacker: 2,
    target: 3,
    point: { x: 0, y: 0, z: 0 },
  });
  expect(addEnergy).not.toHaveBeenCalled();
  bus.emit('execute_performed', {
    attacker: 1,
    target: 3,
    point: { x: 0, y: 0, z: 0 },
  });
  expect(addEnergy).toHaveBeenCalledExactlyOnceWith(7);
  expect(() =>
    loadSynergyDefinitions([
      {
        ...def,
        effects: [
          {
            kind: 'explode',
            at: 'target',
            radiusM: 1,
            damage: 1,
            tags: ['#melee'],
          },
        ],
      },
    ]),
  ).toThrow();
  system.dispose();
  bus.emit('execute_performed', {
    attacker: 1,
    target: 3,
    point: { x: 0, y: 0, z: 0 },
  });
  expect(addEnergy).toHaveBeenCalledTimes(1);
});

it('czasowy damage trafia do obu Stats, odświeża się i znika po czasie oraz resecie', () => {
  const bus = new EventBus();
  const stats = [new Stats({ damage: 1 }), new Stats({ damage: 1 })] as const;
  const system = new SynergySystem(
    bus,
    {
      user: 1,
      stats,
      addEnergy() {},
      coolWeapon() {},
      damage: { deal: () => 0 },
      targets: () => [],
      position: () => null,
    },
    loadSynergyDefinitions([
      {
        id: 'timedDamage',
        name: 'Test',
        requires: [],
        when: { event: 'power_used' },
        effects: [
          {
            kind: 'stat_modifier_timed',
            stat: 'damage',
            type: 'percent',
            value: 0.15,
            durationS: 2,
          },
        ],
      },
    ]),
  );
  const trigger = () => bus.emit('power_used', { user: 1, power: 'push' });
  trigger();
  for (const s of stats) expect(s.get('damage')).toBeCloseTo(1.15);
  system.step(1);
  trigger();
  system.step(1.5);
  for (const s of stats) expect(s.get('damage')).toBeCloseTo(1.15);
  system.step(0.5);
  for (const s of stats) {
    expect(s.get('damage')).toBe(1);
    expect(s.modifiers()).toEqual([]);
  }
  trigger();
  system.reset();
  for (const s of stats) expect(s.get('damage')).toBe(1);
  trigger();
  system.dispose();
  for (const s of stats) expect(s.get('damage')).toBe(1);
});

function setupArea(
  effects: unknown[],
  when: unknown = { event: 'damage_dealt' },
) {
  const bus = new EventBus();
  const registry = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, registry);
  const user = registry.create('player', 'player');
  const target = registry.create('dummy', 'enemy');
  const edge = registry.create('dummy', 'enemy');
  const far = registry.create('dummy', 'enemy');
  const missing = registry.create('dummy', 'enemy');
  const health = new Health(() => 100);
  health.set(50);
  damage.register(user, health);
  for (const id of [target, edge, far, missing])
    damage.register(id, new Health(() => 100));
  const positions = new Map<EntityId, Vec3>([
    [target, { x: 10, y: 0, z: 0 }],
    [edge, { x: 10, y: 3, z: 4 }],
    [far, { x: 10, y: 0, z: 5.01 }],
  ]);
  const applyStatus = vi.fn();
  applyStatus.mockReturnValue(true);
  const ctx: SynergyContext = {
    user,
    damage,
    stats: new Stats({ damage: 1 }),
    addEnergy: vi.fn(),
    coolWeapon: vi.fn(),
    heal: (amount) => health.heal(amount),
    userPosition: () => ({ x: 10, y: 0, z: 0 }),
    applyStatus,
    targets: () => [target, edge, far, missing],
    position: (id) => positions.get(id) ?? null,
  };
  const system = new SynergySystem(
    bus,
    ctx,
    loadSynergyDefinitions([
      { id: 'area', name: 'Obszar', requires: [], when, effects, cooldownS: 2 },
    ]),
  );
  const triggered = vi.fn();
  const explosion = vi.fn();
  bus.on('synergy_triggered', triggered);
  bus.on('explosion', explosion);
  const deal = vi.spyOn(damage, 'deal');
  const hit = (
    source: EntityId | null = user,
    recipient = target,
    tags = ['#melee'],
  ) =>
    bus.emit('damage_dealt', {
      source,
      target: recipient,
      amount: 1,
      tags,
      point: null,
      dir: null,
      knockback: 0,
      killed: false,
    });
  return {
    bus,
    ctx,
    system,
    health,
    damage,
    deal,
    user,
    target,
    edge,
    far,
    positions,
    applyStatus,
    triggered,
    explosion,
    hit,
  };
}

function setup(
  raws: readonly unknown[],
  tags: readonly string[] = BUILD,
  context: Partial<SynergyContext> = {},
) {
  const bus = new EventBus();
  const registry = new EntityRegistry(bus);
  const damage = new DamageSystem(bus, registry);
  const player = registry.create('player', 'player');
  const positions = new Map<EntityId, Vec3>();
  const enemies: EntityId[] = [];
  const spawn = (x: number, hp = 1000): EntityId => {
    const id = registry.create('dummy', 'enemy');
    const s = new Stats({ maxHealth: hp });
    damage.register(id, new Health(() => s.get('maxHealth')), { stats: s });
    positions.set(id, { x, y: 0, z: 0 });
    enemies.push(id);
    return id;
  };
  const statusSet = new Set<string>();
  const stats = new Stats({ dashCooldown: 1 });
  const addEnergy = vi.fn();
  const coolWeapon = vi.fn();
  const system = new SynergySystem(
    bus,
    {
      user: player,
      addEnergy,
      coolWeapon,
      stats,
      damage,
      statuses: {
        has: (t, s) => statusSet.has(`${t}:${s}`),
        stacks: () => 0,
        remaining: () => 0,
      },
      targets: () => enemies,
      position: (id) => positions.get(id) ?? null,
      ...context,
    },
    loadSynergyDefinitions(raws),
  );
  system.setTags(tags);
  const triggered: GameEvents['synergy_triggered'][] = [];
  bus.on('synergy_triggered', (e) => triggered.push(e));
  const dealt: GameEvents['damage_dealt'][] = [];
  bus.on('damage_dealt', (e) => dealt.push(e));
  return {
    bus,
    damage,
    player,
    spawn,
    system,
    stats,
    addEnergy,
    coolWeapon,
    triggered,
    dealt,
    statusSet,
  };
}

const parry = { defender: 1, projectile: 1, attacker: null } as const;

it('Iskrownik modyfikuje wyłącznie statystyki przeskoków', () => {
  const stats = new Stats({ extraJumps: 2, damage: 1 });
  const implants = new ImplantSystem(stats);
  implants.add('sparkCoil');
  const chain = ImplantSystem.chainStats(stats)!;
  expect(chain.get('extraJumps')).toBe(1);
  expect(chain.get('damage')).toBeCloseTo(1);
  expect(stats.get('extraJumps')).toBe(2);
  implants.clear();
  expect(chain.get('extraJumps')).toBe(0);
  expect(chain.get('damage')).toBe(1);
});

it('Detonator spowalnia wyłącznie cele wybuchu gracza', () => {
  const { bus, system, ctx, user, target, edge, applyStatus } = setupArea([
    { kind: 'add_energy', amount: 1 },
  ]);
  const implants = new ImplantSystem(ctx.stats);
  implants.add('helixDetonator');
  system.setImplantTriggers(implants.triggers());
  const blast = {
    point: { x: 10, y: 0, z: 0 },
    radiusM: 5,
    tags: ['#explosion'],
  };
  bus.emit('explosion', { ...blast, owner: target });
  expect(applyStatus).not.toHaveBeenCalled();
  bus.emit('explosion', { ...blast, owner: user, tags: ['#synergy'] });
  expect(applyStatus).not.toHaveBeenCalled();
  bus.emit('explosion', { ...blast, owner: user });
  for (const id of [target, edge])
    expect(applyStatus).toHaveBeenCalledWith(id, {
      id: 'slowed',
      durationS: 2,
    });
  expect(applyStatus).toHaveBeenCalledTimes(2);
});

it('Saper zlicza zabójstwo gracza i przyspiesza tylko ostrze przez 3 s', () => {
  const { bus, player, system, stats } = setup(
    synergyDefinitions.filter((d) => d.id === 'sapper'),
  );
  stats.setBase('attackSpeed', 1);
  const hold = (held: 'blade' | 'gun') =>
    bus.emit('held_item_changed', { owner: player, held, weapon: null });
  const kill = (tags: string[], killer = player) =>
    bus.emit('enemy_killed', { id: 20, killer, tags });
  hold('blade');
  kill(['#gun']);
  kill(['#explosion'], 99);
  expect(stats.get('attackSpeed')).toBe(1);
  hold('gun');
  kill(['#explosion']);
  expect(stats.get('attackSpeed')).toBe(1);
  hold('blade');
  expect(stats.get('attackSpeed')).toBe(1.3);
  system.step(3);
  expect(stats.get('attackSpeed')).toBe(1);
});

it('Metronom i Kocioł działają na właściwy cios', () => {
  const { damage, spawn, player, system, stats, bus, coolWeapon } = setup([]);
  const target = spawn(0);
  const implants = new ImplantSystem(stats);
  const equip = (id: string) => {
    implants.set([id]);
    system.setImplantTriggers(implants.triggers());
  };
  const hit = (tag: string) =>
    damage.deal(target, { source: player, amount: 10, tags: [tag] });
  equip('choirMetronome');
  hit('#gun');
  system.step(3.1);
  for (let i = 1; i < 4; i++) expect(hit('#gun')).toBe(10);
  expect(hit('#gun')).toBe(15);
  equip('reactorBoiler');
  bus.emit('heat_changed', {
    id: player,
    overheated: true,
    current: 80,
    max: 80,
  });
  expect(hit('#gun')).toBe(10);
  expect(hit('#melee')).toBe(12.5);
  expect(hit('#power')).toBe(12.5);
  expect(coolWeapon).not.toHaveBeenCalled();
  system.step(3);
  expect(hit('#power')).toBe(10);
});

it('Łącze modyfikuje statystyki sojusznika i rozlicza zabójstwo', () => {
  const { damage, spawn, player, system, stats, bus, addEnergy } = setup([]);
  const ally = spawn(0);
  const allyStats = damage.stats(ally)!;
  allyStats.setBase('damage', 20);
  bus.emit('ally_spawned', { id: ally, ally: 'medic' });
  const implants = new ImplantSystem(stats);
  implants.add('squadLink');
  system.setImplantTriggers(implants.triggers());
  expect(allyStats.get('damage')).toBeCloseTo(23);
  bus.emit('enemy_killed', { id: spawn(1), killer: player, tags: [] });
  expect(addEnergy).not.toHaveBeenCalled();
  bus.emit('enemy_killed', { id: spawn(1), killer: ally, tags: [] });
  expect(addEnergy).toHaveBeenCalledExactlyOnceWith(4);
  system.setImplantTriggers([]);
  expect(allyStats.get('damage')).toBe(20);
});

it('Tancerz wzmacnia wyłącznie cios ostrza w spowolniony cel', () => {
  const { damage, spawn, player, statusSet } = setup(
    synergyDefinitions.filter((d) => d.id === 'cassetteDancer'),
  );
  const target = spawn(0);
  const hit = (tag: string) =>
    damage.deal(target, { source: player, amount: 20, tags: [tag] });
  expect(hit('#melee')).toBe(20);
  statusSet.add(`${target}:slowed`);
  expect(hit('#gun')).toBe(20);
  expect(hit('#melee')).toBe(23);
});

it('Rezonans przeciążenia daje energię przy wejściu w przegrzanie gracza po odnowieniu', () => {
  const defs = synergyDefinitions.filter((d) => d.id === 'overloadResonance');
  const { bus, player, system, addEnergy } = setup(defs, []);
  const heat = (overheated: boolean, id = player) =>
    bus.emit('heat_changed', { id, overheated, current: 100, max: 100 });
  heat(true);
  system.setTags(['#build_resonance']);
  heat(false);
  heat(true, player + 1);
  expect(addEnergy).not.toHaveBeenCalled();
  heat(true);
  heat(false);
  system.step(7);
  heat(true);
  system.step(1);
  heat(true);
  expect(addEnergy).toHaveBeenCalledExactlyOnceWith(20);
  heat(false);
  heat(true);
  expect(addEnergy).toHaveBeenCalledTimes(2);
});

it('Dowódca odsłania wyłącznie cel rozkazu focus przy obecności sojusznika i ścieżki', () => {
  const h = setupArea([{ kind: 'add_energy', amount: 1 }]);
  const system = new SynergySystem(
    h.bus,
    h.ctx,
    synergyDefinitions.filter((d) => d.id === 'squadCommander'),
  );
  const focus = () =>
    h.bus.emit('ally_order', { order: 'focus', targetId: h.target });
  system.setTags(['#build_blade']);
  focus();
  system.setTags([]);
  h.bus.emit('ally_spawned', { id: h.edge, ally: 'medic' });
  focus();
  system.setTags(['#build_resonance']);
  h.bus.emit('ally_order', { order: 'follow' });
  expect(h.applyStatus).not.toHaveBeenCalled();
  focus();
  expect(h.applyStatus).toHaveBeenCalledExactlyOnceWith(h.target, {
    id: 'exposed',
    durationS: 5,
    stacks: undefined,
  });
  h.bus.emit('entity_despawned', { id: h.edge });
  focus();
  expect(h.applyStatus).toHaveBeenCalledTimes(1);
  system.dispose();
});

it('Burzownik wymaga obu ścieżek i trafienia elektrycznego, a przeskok odnawia się po sekundzie', () => {
  const { system, damage, player, spawn, triggered, dealt } = setup(
    [stormBringer],
    ['#build_gunner'],
  );
  const target = spawn(0);
  const other = spawn(2);
  const hit = (tag: string) =>
    damage.deal(target, { source: player, tags: [tag], amount: 10 });
  hit('#elektrycznosc');
  system.setTags(stormBringer.requires);
  hit('#gun');
  expect(triggered).toHaveLength(0);
  hit('#elektrycznosc');
  expect(dealt.filter((e) => e.target === other).map((e) => e.amount)).toEqual([
    10,
  ]);
  system.step(0.75);
  hit('#elektrycznosc');
  expect(triggered).toHaveLength(1);
  system.step(0.25);
  hit('#elektrycznosc');
  expect(triggered).toHaveLength(2);
});

it.each([[orbisArmor, 6]] as const)(
  'Pancerz Orbis chroni po pierwszym ciosie i respektuje odnowienie %s',
  (raw, cooldown) => {
    const { damage, player, spawn, stats, system } = setup([]);
    const def = loadImplant(raw);
    system.setImplantTriggers(
      def.triggers!.map((trigger) => ({ implantId: def.id, trigger })),
    );
    const enemy = spawn(1);
    damage.register(player, new Health(() => 100), { stats });
    const hit = () =>
      damage.deal(player, { source: enemy, tags: ['#melee'], amount: 10 });
    expect(hit()).toBe(10);
    expect(hit()).toBe(7);
    system.step(1.5);
    expect(hit()).toBe(10);
    expect(hit()).toBe(10);
    system.step(cooldown - 1.5);
    expect(hit()).toBe(10);
    expect(hit()).toBe(7);
  },
);

describe('SynergySystem — definicje', () => {
  it('loads and validates the three shipped definitions', () => {
    expect(synergyDefinitions.map((d) => d.id).sort()).toEqual([
      'bladeDancer',
      'bladeMastery',
      'cassetteDancer',
      'closeCircuit',
      'emberRelay',
      'executionVent',
      'gunMastery',
      'killSwitch',
      'mirrorBurst',
      'overloadResonance',
      'parryLock',
      'resonanceMastery',
      'resonancePistolero',
      'resonanceSiphon',
      'sapper',
      'shockFracture',
      'squadCommander',
      'stormBringer',
      'stormGunner',
    ]);
  });

  it('rejects duplicate ids', () => {
    expect(() =>
      loadSynergyDefinitions([bladeDancerRaw, bladeDancerRaw]),
    ).toThrow(/Powtórzona synergia/);
  });

  it('rejects bad effects and inconsistent conditions', () => {
    const base = {
      id: 'x',
      name: 'X',
      requires: [],
      when: { event: 'parry_success' },
    };
    expect(() =>
      loadSynergyDefinitions([{ ...base, effects: [{ kind: 'nope' }] }]),
    ).toThrow();
    expect(() => loadSynergyDefinitions([{ ...base, effects: [] }])).toThrow();
    expect(() =>
      loadSynergyDefinitions([
        {
          ...base,
          effects: [
            { kind: 'chain_on_hit', jumpRangeM: 3, damageMult: 1, tags: [] },
          ],
        },
      ]),
    ).toThrow(/chain_on_hit/);
    expect(() =>
      loadSynergyDefinitions([
        {
          ...base,
          when: { event: 'parry_success', tagsAny: ['#gun'] },
          effects: [{ kind: 'add_energy', amount: 1 }],
        },
      ]),
    ).toThrow(/tagsAny/);
    expect(() =>
      loadSynergyDefinitions([
        {
          ...base,
          effects: [{ kind: 'cool_weapon', amount: 'half' }],
        },
      ]),
    ).toThrow();
  });
});

describe('SynergySystem — requires', () => {
  it('needs every required tag', () => {
    for (const tags of [
      ['#build_blade'],
      ['#build_resonance'],
      ['#build_blade', '#build_gunner'],
    ]) {
      const { bus, addEnergy, system } = setup([bladeDancerRaw], tags);
      expect(system.active()).toEqual([]);
      bus.emit('parry_success', parry);
      expect(addEnergy).not.toHaveBeenCalled();
    }
    const { bus, addEnergy, system } = setup(
      [bladeDancerRaw],
      ['#build_blade', '#build_resonance'],
    );
    expect(system.active()).toEqual(['bladeDancer']);
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledWith(10);
  });

  it('setTags changes active synergies', () => {
    const { system } = setup(
      [bladeDancerRaw, resonancePistoleroRaw, stormGunnerRaw],
      [],
    );
    expect(system.active()).toEqual([]);
    system.setTags(['#build_gunner', '#build_resonance']);
    expect(system.active()).toEqual(['resonancePistolero', 'stormGunner']);
  });
});

describe('SynergySystem — warunki', () => {
  it('enemy_killed: only the player as killer, with matching tagsAny', () => {
    const { bus, coolWeapon, spawn, player, triggered } = setup([
      resonancePistoleroRaw,
    ]);
    const a = spawn(0);
    bus.emit('enemy_killed', { id: a, killer: player, tags: ['#gun'] });
    bus.emit('enemy_killed', { id: a, killer: null, tags: ['#power'] });
    bus.emit('enemy_killed', { id: a, killer: a, tags: ['#power'] });
    expect(coolWeapon).not.toHaveBeenCalled();
    bus.emit('enemy_killed', {
      id: a,
      killer: player,
      tags: ['#melee', '#power'],
    });
    expect(coolWeapon).toHaveBeenCalledExactlyOnceWith('full');
    expect(triggered).toEqual([
      { synergy: 'resonancePistolero', user: player },
    ]);
  });

  it('damage_dealt: source must be the player, tagsAny and targetStatus must match', () => {
    const { damage, player, spawn, statusSet, system, dealt } = setup([
      stormGunnerRaw,
    ]);
    const a = spawn(0);
    const b = spawn(3);
    // Bez statusu: nic.
    damage.deal(a, { amount: 10, source: player, tags: ['#gun'] });
    expect(dealt).toHaveLength(1);
    statusSet.add(`${a}:overload`);
    // Zły tag.
    damage.deal(a, { amount: 10, source: player, tags: ['#melee'] });
    expect(dealt).toHaveLength(2);
    // Obce źródło.
    damage.deal(a, { amount: 10, source: b, tags: ['#gun'] });
    expect(dealt.filter((e) => e.tags.includes('#elektrycznosc'))).toHaveLength(
      0,
    );
    expect(system.active()).toEqual(['stormGunner']);
    // Wszystko pasuje.
    damage.deal(a, { amount: 10, source: player, tags: ['#gun'] });
    expect(dealt.filter((e) => e.tags.includes('#elektrycznosc'))).toHaveLength(
      1,
    );
  });

  it('power_used, dash_used, projectile_reflected match only the player', () => {
    const defs = (event: string) => ({
      id: event,
      name: event,
      requires: [],
      when: { event },
      effects: [{ kind: 'add_energy', amount: 1 }],
    });
    const { bus, player, addEnergy } = setup([
      defs('power_used'),
      defs('dash_used'),
      defs('projectile_reflected'),
    ]);
    const dir = { x: 0, y: 0, z: 1 };
    bus.emit('power_used', { power: 'push', user: player + 1 });
    bus.emit('dash_used', { user: player + 1, dir });
    bus.emit('projectile_reflected', { id: 1, newOwner: player + 1 });
    expect(addEnergy).not.toHaveBeenCalled();
    bus.emit('power_used', { power: 'push', user: player });
    bus.emit('dash_used', { user: player, dir });
    bus.emit('projectile_reflected', { id: 1, newOwner: player });
    expect(addEnergy).toHaveBeenCalledTimes(3);
  });

  it('does not react to other events', () => {
    const { bus, addEnergy, player } = setup([bladeDancerRaw]);
    bus.emit('power_used', { power: 'push', user: player });
    expect(addEnergy).not.toHaveBeenCalled();
  });
});

describe('SynergySystem — efekty', () => {
  it('cool_weapon accepts a number', () => {
    const { bus, coolWeapon } = setup([
      {
        id: 'c',
        name: 'C',
        requires: [],
        when: { event: 'parry_success' },
        effects: [{ kind: 'cool_weapon', amount: 25 }],
      },
    ]);
    bus.emit('parry_success', parry);
    expect(coolWeapon).toHaveBeenCalledWith(25);
  });

  it('stat_modifier_timed expires and refreshes without stacking', () => {
    const { bus, stats, system } = setup([bladeDancerRaw]);
    expect(stats.get('dashCooldown')).toBe(1);
    bus.emit('parry_success', parry);
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    system.step(2);
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    bus.emit('parry_success', parry);
    expect(stats.modifiers('dashCooldown')).toHaveLength(1);
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    system.step(2); // 2 s od odświeżenia — jeszcze działa
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    system.step(0); // dt <= 0 nic nie zmienia
    system.step(-1);
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    system.step(1.01);
    expect(stats.modifiers('dashCooldown')).toHaveLength(0);
    expect(stats.get('dashCooldown')).toBe(1);
    expect(stats.modifiers()).toHaveLength(0);
  });

  it('chain_on_hit hits the nearest other target in range for scaled damage', () => {
    const { damage, player, spawn, statusSet, dealt } = setup([stormGunnerRaw]);
    const a = spawn(0);
    const far = spawn(5.5);
    const near = spawn(-2);
    spawn(10);
    statusSet.add(`${a}:overload`);
    damage.deal(a, { amount: 20, source: player, tags: ['#gun'] });
    const chained = dealt.filter((e) => e.tags.includes('#synergy'));
    expect(chained).toHaveLength(1);
    expect(chained[0]).toMatchObject({
      target: near,
      amount: 10,
      source: player,
      // #derived: obrażenia liczone z już zadanych nie dostają drugi raz mnożnika źródła (R1).
      tags: ['#elektrycznosc', '#synergy', '#derived'],
    });
    expect(far).not.toBe(near);
  });

  it('chain_on_hit does nothing when no other target is in range', () => {
    const { damage, player, spawn, statusSet, dealt, triggered } = setup([
      stormGunnerRaw,
    ]);
    const a = spawn(0);
    spawn(6.5);
    statusSet.add(`${a}:overload`);
    damage.deal(a, { amount: 20, source: player, tags: ['#gun'] });
    expect(dealt).toHaveLength(1);
    // Łańcuch bez celu nie jest wyzwoleniem: bez synergy_triggered i bez odnowienia.
    expect(triggered).toHaveLength(0);
  });
});

describe('SynergySystem — pętle, odnowienie, cykl życia', () => {
  it('events tagged #synergy never trigger synergies', () => {
    const { bus, damage, player, spawn, statusSet, dealt, coolWeapon } = setup([
      stormGunnerRaw,
      {
        id: 'k',
        name: 'K',
        requires: [],
        when: { event: 'enemy_killed' },
        effects: [{ kind: 'cool_weapon', amount: 'full' }],
      },
    ]);
    const a = spawn(0);
    const b = spawn(2, 5);
    statusSet.add(`${a}:overload`);
    statusSet.add(`${b}:overload`);
    // Łańcuch zabija b — ani kolejny łańcuch, ani zabójstwo z #synergy nie wyzwalają.
    damage.deal(a, { amount: 100, source: player, tags: ['#gun'] });
    expect(dealt.filter((e) => e.tags.includes('#synergy'))).toHaveLength(1);
    expect(coolWeapon).not.toHaveBeenCalled();
    bus.emit('enemy_killed', { id: b, killer: player, tags: ['#synergy'] });
    expect(coolWeapon).not.toHaveBeenCalled();
  });

  it('cooldownS blocks re-triggering until simulation time passes', () => {
    const { bus, addEnergy, system } = setup([
      {
        id: 'cd',
        name: 'CD',
        requires: [],
        when: { event: 'parry_success' },
        effects: [{ kind: 'add_energy', amount: 1 }],
        cooldownS: 2,
      },
    ]);
    bus.emit('parry_success', parry);
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledTimes(1);
    system.step(1.9);
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledTimes(1);
    system.step(0.2);
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledTimes(2);
  });

  it('emits synergy_triggered once per trigger', () => {
    const { bus, player, triggered } = setup([bladeDancerRaw]);
    bus.emit('parry_success', parry);
    expect(triggered).toEqual([{ synergy: 'bladeDancer', user: player }]);
  });

  it('reset removes modifiers and cooldowns', () => {
    const { bus, addEnergy, stats, system } = setup([
      { ...(bladeDancerRaw as SynergyDefinition), cooldownS: 10 },
    ]);
    bus.emit('parry_success', parry);
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    system.reset();
    expect(stats.get('dashCooldown')).toBe(1);
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledTimes(2);
  });

  it('dispose detaches listeners and clears modifiers', () => {
    const { bus, addEnergy, stats, system } = setup([bladeDancerRaw]);
    bus.emit('parry_success', parry);
    system.dispose();
    expect(stats.modifiers()).toHaveLength(0);
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledTimes(1);
  });
});

describe('SynergySystem — dane z GDD', () => {
  it('Pistolero Rezonansu: power kill cools the weapon fully', () => {
    const { bus, coolWeapon, player, spawn } = setup(
      synergyDefinitions.map((d) => d),
    );
    const a = spawn(0);
    bus.emit('enemy_killed', { id: a, killer: player, tags: ['#power'] });
    expect(coolWeapon).toHaveBeenCalledWith('full');
  });

  it('Tancerz ostrzy: parry gives 10 energy and halves dash cooldown for 3 s', () => {
    const { bus, addEnergy, stats, system } = setup(
      synergyDefinitions.map((d) => d),
    );
    bus.emit('parry_success', parry);
    expect(addEnergy).toHaveBeenCalledWith(10);
    expect(stats.get('dashCooldown')).toBeCloseTo(0.5);
    system.step(3.01);
    expect(stats.get('dashCooldown')).toBe(1);
  });

  it('Burzowy strzelec: gun hit on an overloaded enemy jumps within 6 m at 50%', () => {
    const { damage, player, spawn, statusSet, dealt } = setup(
      synergyDefinitions.map((d) => d),
    );
    const a = spawn(0);
    const b = spawn(6);
    statusSet.add(`${a}:overload`);
    damage.deal(a, { amount: 8, source: player, tags: ['#gun'] });
    const chained = dealt.find((e) => e.tags.includes('#synergy'));
    expect(chained).toMatchObject({ target: b, amount: 4 });
  });
});

describe('Z4 — nowe efekty wyzwalaczy', () => {
  const blast = {
    kind: 'explode',
    at: 'target',
    radiusM: 5,
    damage: 12,
    knockback: 8,
    tags: ['#fire'],
  };
  const burn = {
    kind: 'apply_status_area',
    at: 'target',
    radiusM: 0,
    status: 'burning',
    durationS: 2,
    stacks: 1,
  };

  it('leczy; brak funkcji nie emituje wyzwolenia ani nie zużywa odnowienia', () => {
    const h = setupArea([{ kind: 'heal', amount: 8 }]);
    const heal = h.ctx.heal;
    delete h.ctx.heal;
    h.hit();
    expect(h.health.current).toBe(50);
    expect(h.triggered).not.toHaveBeenCalled();
    h.ctx.heal = heal;
    h.hit();
    h.hit();
    expect(h.health.current).toBe(58);
    expect(h.triggered).toHaveBeenCalledTimes(1);
    h.system.step(2);
    h.hit();
    expect(h.health.current).toBe(66);
  });

  it('wybuch trafia cel i granicę sfery, zachowuje kredyt, odrzut i nie tworzy pętli', () => {
    const h = setupArea([blast]);
    h.hit();
    expect(h.damage.health(h.target)?.current).toBe(88);
    expect(h.damage.health(h.edge)?.current).toBe(88);
    expect(h.damage.health(h.far)?.current).toBe(100);
    expect(h.deal).toHaveBeenCalledTimes(2);
    expect(h.deal).toHaveBeenCalledWith(h.edge, {
      amount: 12,
      source: h.user,
      tags: ['#fire', '#synergy'],
      point: { x: 10, y: 0, z: 0 },
      dir: { x: 0, y: 0.6, z: 0.8 },
      knockback: 8,
    });
    expect(h.deal).toHaveBeenCalledWith(
      h.target,
      expect.objectContaining({ dir: { x: 0, y: 0, z: 0 } }),
    );
    expect(h.explosion).toHaveBeenCalledExactlyOnceWith({
      point: { x: 10, y: 0, z: 0 },
      radiusM: 5,
      owner: h.user,
      tags: ['#fire', '#synergy'],
    });
    expect(h.triggered).toHaveBeenCalledTimes(1);
  });

  it('wybuch po zabójstwie ignoruje martwy cel, ale rani sąsiada bez kolejnej eksplozji', () => {
    const h = setupArea([{ ...blast, damage: 200 }], { event: 'enemy_killed' });
    h.damage.deal(h.target, { source: h.user, amount: 100, tags: ['#gun'] });
    expect(h.damage.health(h.target)?.dead).toBe(true);
    expect(h.damage.health(h.edge)?.dead).toBe(true);
    expect(h.damage.health(h.far)?.current).toBe(100);
    expect(h.explosion).toHaveBeenCalledTimes(1);
    expect(h.triggered).toHaveBeenCalledTimes(1);
  });

  it('radiusM = 0 nakłada status tylko na cel nawet bez jego pozycji', () => {
    const h = setupArea([burn]);
    h.positions.clear();
    h.hit();
    expect(h.applyStatus).toHaveBeenCalledExactlyOnceWith(h.target, {
      id: 'burning',
      durationS: 2,
      stacks: 1,
    });
    expect(h.triggered).toHaveBeenCalledTimes(1);
  });

  it('radiusM = 0 z at = user nakłada status na użytkownika, nie na cel', () => {
    const h = setupArea([{ ...burn, at: 'user' }]);
    h.hit();
    expect(h.applyStatus).toHaveBeenCalledExactlyOnceWith(h.user, {
      id: 'burning',
      durationS: 2,
      stacks: 1,
    });
  });

  it('obszar statusu uwzględnia promień, stosy i pozycję użytkownika', () => {
    const h = setupArea(
      [{ ...burn, at: 'user', radiusM: 5, status: 'overload', stacks: 2 }],
      { event: 'dash_used' },
    );
    h.bus.emit('dash_used', { user: h.user, dir: { x: 1, y: 0, z: 0 } });
    expect(h.applyStatus.mock.calls).toEqual([
      [h.target, { id: 'overload', durationS: 2, stacks: 2 }],
      [h.edge, { id: 'overload', durationS: 2, stacks: 2 }],
    ]);
  });

  it('brak applyStatus i pusty obszar nie zużywają odnowienia', () => {
    const h = setupArea([{ ...burn, radiusM: 5 }]);
    delete h.ctx.applyStatus;
    h.hit();
    expect(h.triggered).not.toHaveBeenCalled();
    h.ctx.applyStatus = h.applyStatus;
    const targets = h.ctx.targets;
    h.ctx.targets = () => [];
    h.hit();
    expect(h.triggered).not.toHaveBeenCalled();
    h.ctx.targets = targets;
    h.hit();
    expect(h.applyStatus).toHaveBeenCalledTimes(2);
  });

  it.each(['explode', 'apply_status_area'])(
    '%s pomija brak pozycji bez odnowienia',
    (kind) => {
      const effect = kind === 'explode' ? blast : { ...burn, radiusM: 5 };
      const h = setupArea([{ ...effect, at: 'user' }], { event: 'dash_used' });
      const fire = () =>
        h.bus.emit('dash_used', { user: h.user, dir: { x: 1, y: 0, z: 0 } });
      delete h.ctx.userPosition;
      fire();
      h.ctx.userPosition = () => null;
      fire();
      expect(h.triggered).not.toHaveBeenCalled();
      h.ctx.userPosition = () => ({ x: 10, y: 0, z: 0 });
      fire();
      expect(h.triggered).toHaveBeenCalledTimes(1);
    },
  );

  it('targetIsUser wybiera otrzymane obrażenia, także bez źródła, i ignoruje #synergy', () => {
    const h = setupArea([{ kind: 'heal', amount: 4 }], {
      event: 'damage_dealt',
      targetIsUser: true,
    });
    h.hit();
    h.hit(h.edge, h.target);
    h.hit(h.target, h.user, ['#synergy']);
    expect(h.triggered).not.toHaveBeenCalled();
    h.hit(h.target, h.user);
    expect(h.health.current).toBe(54);
    h.system.step(2);
    h.hit(null, h.user);
    expect(h.health.current).toBe(58);
  });

  it.each([undefined, false])(
    'targetIsUser=%s zachowuje filtr źródła gracza',
    (targetIsUser) => {
      const h = setupArea([{ kind: 'heal', amount: 4 }], {
        event: 'damage_dealt',
        targetIsUser,
      });
      h.hit(h.target, h.user);
      expect(h.triggered).not.toHaveBeenCalled();
      h.hit();
      expect(h.health.current).toBe(54);
    },
  );

  it('walidacja odrzuca cel przy zdarzeniu bez celu i błędne parametry efektów', () => {
    for (const event of [
      'dash_used',
      'power_used',
      'parry_success',
      'projectile_reflected',
    ]) {
      expect(() => setupArea([blast], { event })).toThrow(/target/);
      expect(() => setupArea([burn], { event })).toThrow(/target/);
    }
    for (const effect of [
      { ...blast, radiusM: -1 },
      { ...blast, radiusM: 0 },
      { ...blast, damage: -1 },
      { ...blast, knockback: -1 },
      { ...burn, radiusM: -1 },
      { ...burn, status: 'unknown' },
      { ...burn, durationS: 0 },
      { ...burn, stacks: 0 },
      { ...burn, stacks: 1.5 },
      { kind: 'heal', amount: 0 },
      { kind: 'heal', amount: -1 },
    ])
      expect(() => setupArea([effect])).toThrow();
    expect(() =>
      setupArea([burn], { event: 'enemy_killed', targetIsUser: false }),
    ).toThrow(/targetIsUser/);
  });
});

describe('F3 tag counts and implant triggers', () => {
  it('requires two sources and retains the presence requirements', () => {
    const def = { ...bladeDancerRaw, requiresCount: { '#melee': 2 } };
    const { system } = setup([def], [...BUILD, '#melee']);
    expect(system.active()).toEqual([]);
    system.setTags([...BUILD, '#melee', '#melee']);
    expect(system.active()).toEqual(['bladeDancer']);
    system.setTags(['#melee', '#melee']);
    expect(system.active()).toEqual([]);
  });
  it('implant effects share cooldowns, reject synergy damage and detach timed effects', () => {
    const { system, bus, player, addEnergy, stats } = setup([]);
    system.setImplantTriggers([
      {
        implantId: 'trigger',
        trigger: {
          when: { event: 'damage_dealt' },
          cooldownS: 2,
          effects: [
            { kind: 'add_energy', amount: 4 },
            {
              kind: 'stat_modifier_timed',
              stat: 'damage',
              type: 'flat',
              value: 3,
              durationS: 4,
            },
          ],
        },
      },
    ]);
    const hit = (tags: string[]) =>
      bus.emit('damage_dealt', {
        source: player,
        target: 100,
        amount: 10,
        tags,
        point: null,
        dir: null,
        knockback: 0,
        killed: false,
      });
    hit(['#synergy']);
    expect(addEnergy).not.toHaveBeenCalled();
    hit(['#melee']);
    hit(['#melee']);
    expect(addEnergy).toHaveBeenCalledTimes(1);
    system.step(2);
    hit(['#melee']);
    expect(addEnergy).toHaveBeenCalledTimes(2);
    expect(stats.get('damage')).toBe(3);
    system.setImplantTriggers([]);
    expect(stats.get('damage')).toBe(0);
    system.step(5);
    hit(['#melee']);
    expect(addEnergy).toHaveBeenCalledTimes(2);
  });
});

describe('Implanty runu — efekty kart', () => {
  function equip(id: string) {
    const applyStatus = vi.fn(() => true);
    const heal = vi.fn();
    const origin = { x: 0, y: 0, z: 0 };
    const h = setup([], [], { applyStatus, heal, userPosition: () => origin });
    const { player: user, bus, damage, spawn, system, stats } = h;
    stats.setBase('maxHealth', 100);
    stats.setBase('damageTaken', 1);
    const implants = new ImplantSystem(stats);
    implants.add(id);
    system.setImplantTriggers(implants.triggers());
    const target = spawn(0),
      second = spawn(2);
    const hit = (tag: string) =>
      damage.deal(target, { source: user, amount: 10, tags: [tag] });
    const kill = (tag: string) =>
      bus.emit('enemy_killed', { killer: user, id: target, tags: [tag] });
    const dash = () => bus.emit('dash_used', { user, dir: origin });
    const power = () => bus.emit('power_used', { user, power: 'push' });
    const execute = () =>
      bus.emit('execute_performed', { attacker: user, target, point: origin });
    const heat = () =>
      bus.emit('heat_changed', {
        id: user,
        current: 100,
        max: 100,
        overheated: true,
      });
    const hurt = () =>
      bus.emit('damage_dealt', {
        source: target,
        target: user,
        amount: 1,
        tags: ['#gun'],
        killed: false,
        point: null,
        dir: null,
        knockback: 0,
      });
    return {
      ...h,
      applyStatus,
      heal,
      target,
      second,
      hit,
      kill,
      dash,
      power,
      execute,
      heat,
      hurt,
    };
  }
  type Fixture = ReturnType<typeof equip>;
  const effects: Record<string, (h: Fixture) => void> = {
    servoTendons: (h) => {
      h.dash();
      h.hit('#gun');
      expect(h.applyStatus).not.toHaveBeenCalled();
      h.hit('#melee');
      h.system.step(2);
      h.hit('#melee');
      expect(h.applyStatus).toHaveBeenCalledExactlyOnceWith(
        h.target,
        expect.objectContaining({ id: 'stunned' }),
      );
    },
    subdermalWeave: (h) => {
      h.execute();
      expect(h.stats.get('maxHealth')).toBe(120);
      expect(h.heal).toHaveBeenCalledWith(8);
    },
    cortexCapacitor: (h) => {
      h.kill('#power');
      expect(h.addEnergy).toHaveBeenCalledWith(10);
    },
    cryoVents: (h) => {
      h.heat();
      status(h, 'slowed');
    },
    corePrimer: (h) => {
      h.dash();
      h.hit('#gun');
      status(h, 'burning');
    },
    stormSynapse: (h) => {
      h.power();
      h.system.step(5);
      h.dash();
      expect(h.dealt).toHaveLength(0);
      h.power();
      h.dash();
      blast(h, 18);
    },
    mirrorCoil: (h) => {
      h.bus.emit('projectile_reflected', { id: 3, newOwner: h.player });
      expect(h.coolWeapon).toHaveBeenCalledWith(12);
      expect(h.addEnergy).toHaveBeenCalledWith(5);
    },
    recoilCapacitor: (h) => {
      h.dash();
      blast(h, 6);
    },
    helixDetonator: (h) => {
      h.bus.emit('explosion', {
        owner: h.player,
        point: { x: 0, y: 0, z: 0 },
        radiusM: 3,
        tags: [],
      });
      status(h, 'slowed');
    },
    squadLink: (h) => {
      h.bus.emit('ally_spawned', { id: h.second, ally: 'medic' });
      h.bus.emit('enemy_killed', { killer: h.second, id: h.target, tags: [] });
      expect(h.addEnergy).toHaveBeenCalledWith(4);
    },
    emberEdge: (h) => {
      h.hit('#melee');
      status(h, 'burning');
    },
    nanoBloodstream: (h) => {
      h.kill('#melee');
      expect(h.heal).toHaveBeenCalledWith(6);
    },
    overclock: (h) => {
      h.bus.emit('parry_success', { ...parry, defender: h.player });
      expect(h.stats.get('dashCooldown')).toBe(0.5);
      expect(h.addEnergy).toHaveBeenCalledWith(8);
    },
    orbisArmor: (h) => {
      h.hurt();
      expect(h.stats.get('damageTaken')).toBeCloseTo(0.7);
      h.system.step(1.5);
      expect(h.stats.get('damageTaken')).toBe(1);
    },
    reactorBoiler: (h) => {
      h.heat();
      expect(h.hit('#melee')).toBe(12.5);
    },
    choirMetronome: (h) => {
      for (let i = 0; i < 3; i++) expect(h.hit('#gun')).toBe(10);
      expect(h.hit('#gun')).toBe(15);
    },
    resonanceLoop: (h) => {
      h.power();
      expect(h.heal).toHaveBeenCalledWith(4);
    },
    sparkCoil: (h) => {
      expect(ImplantSystem.chainStats(h.stats)?.get('extraJumps')).toBe(1);
    },
    phaseShell: (h) => {
      h.power();
      status(h, 'stunned');
    },
    fracture: (h) => {
      h.hit('#gun');
      status(h, 'brittle');
    },
    parrySpark: (h) => {
      h.bus.emit('parry_success', { ...parry, defender: h.player });
      status(h, 'overload');
    },
    reactiveArmor: (h) => {
      h.hurt();
      blast(h, 18);
    },
    thermalFuse: (h) => {
      h.kill('#gun');
      blast(h, 16);
      status(h, 'burning');
    },
    glassCore: (h) => {
      expect(h.stats.get('maxHealth')).toBe(80);
      h.hit('#gun');
      blast(h, 7);
    },
    overdriveHeart: (h) => {
      h.execute();
      expect(h.coolWeapon).toHaveBeenCalledWith('full');
      expect(h.addEnergy).toHaveBeenCalledWith(30);
    },
    nightfall: (h) => {
      h.kill('#power');
      status(h, 'stunned');
    },
    crossfire: (h) => {
      h.power();
      h.hit('#gun');
      blast(h, 24);
    },
    bladeStorm: (h) => {
      h.hit('#melee');
      blast(h, 5);
    },
    aftershock: (h) => {
      h.hit('#power');
      blast(h, 20);
    },
    firingLine: (h) => {
      h.kill('#gun');
      h.hit('#gun');
      expect(h.applyStatus).not.toHaveBeenCalled();
      h.kill('#melee');
      h.hit('#gun');
      status(h, 'stunned');
    },
  };
  function status(h: Fixture, id: string) {
    expect(h.applyStatus).toHaveBeenCalledWith(
      h.target,
      expect.objectContaining({ id }),
    );
  }
  function blast(h: Fixture, amount: number) {
    expect(h.dealt).toContainEqual(
      expect.objectContaining({
        target: h.second,
        amount,
        tags: expect.arrayContaining(['#synergy']),
      }),
    );
  }
  it.each([...implantDefinitions.keys()])('%s ma działający efekt', (id) => {
    const h = equip(id);
    effects[id]!(h);
    h.system.dispose();
  });
});
