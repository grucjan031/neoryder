// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { PerspectiveCamera, Scene as ThreeScene } from 'three';
import { EventBus, type GameEvents } from '../../src/core/events';
import type { InputSnapshot } from '../../src/core/input';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import type { Vec3 } from '../../src/core/math';
import { Rng } from '../../src/core/rng';
import { createMemorySaveStore } from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { Arena, ARENA_MUTATORS_SCENE } from '../../src/scenes/arena';
import { CommandRegistry } from '../../src/ui/debugCommands';
import {
  arenaMutators,
  arenaMutatorSchema,
  loadArenaMutators,
  mutatorsCompatible,
  type ArenaMutator,
} from '../../src/world/arenaMutators';
import {
  endless,
  endlessMutators,
  endlessProfiles,
} from '../../src/world/endless';
import { weeklyChallenge } from '../../src/world/weekly';

const active: Arena[] = [];
afterEach(() => {
  for (const scene of active.splice(0)) scene.dispose();
  document.body.innerHTML = '';
});

const idle: InputSnapshot = {
  held: new Set(),
  pressed: new Set(),
  released: new Set(),
  lookDelta: { x: 0, y: 0 },
};

type Mode = 'arena' | typeof ARENA_MUTATORS_SCENE | 'endless';

/** Arena bez fal; `id` nakłada mutator, brak `id` to zwykła arena (punkt odniesienia). */
async function setup(id?: string, mode?: Mode) {
  const bus = new EventBus();
  const commands = new CommandRegistry();
  const store = createMemorySaveStore();
  const scene = new Arena(
    false,
    false,
    mode ?? (id ? ARENA_MUTATORS_SCENE : 'arena'),
    store.endless,
    true,
    store,
  );
  await scene.init(
    {
      bus,
      rng: new Rng('mutator-effects'),
      loop: new GameLoop({ step() {}, render() {} }),
      tuning: structuredClone(tuning),
      debug: true,
      camera: new PerspectiveCamera(),
      commands,
    },
    new ThreeScene(),
  );
  active.push(scene);
  const player = scene['player'].id;
  const events: { [K in keyof GameEvents]?: GameEvents[K][] } = {};
  const record = <K extends keyof GameEvents>(name: K): GameEvents[K][] => {
    const list: GameEvents[K][] = [];
    bus.on(name, (event) => list.push(event));
    events[name] = list as never;
    return list;
  };
  const use = (next: string): void => {
    commands.execute(`mutator ${next}`);
    scene['director'].stop();
  };
  if (mode === 'endless') scene['director'].stop();
  else if (id) use(id);
  const game = {
    scene,
    bus,
    commands,
    player,
    record,
    use,
    step(seconds: number, input: InputSnapshot = idle): void {
      for (let i = 0; i < Math.round(seconds / SIM_DT); i++)
        scene.step(SIM_DT, input);
    },
    position: (): Vec3 => scene['player'].getState().position,
    spawn(kind: string, dx: number, dz: number): number {
      const at = scene['player'].getState().position;
      return scene['manager'].spawn(kind, {
        x: at.x + dx,
        y: 0,
        z: at.z + dz,
      }).id;
    },
    health: (entity: number): number => scene['damage'].health(entity)!.current,
    hit(source: number, target: number, amount: number): number {
      return scene['damage'].deal(target, {
        source,
        amount,
        tags: ['#test'],
      });
    },
    get hp() {
      return scene['health'].current;
    },
    get maxHp() {
      return scene['health'].max;
    },
  };
  return game;
}
type Game = Awaited<ReturnType<typeof setup>>;

/** Dwa te same przebiegi: zwykła arena i arena z mutatorem. */
async function compare<T>(id: string, measure: (game: Game) => T) {
  const base = measure(await setup());
  const mutated = measure(await setup(id));
  return { base, mutated };
}

/** Czas trzech pełnych cykli ataku: od pierwszej do czwartej zapowiedzi. */
const threeCycles = (game: Game, kind: string): number => {
  const times: number[] = [];
  let elapsed = 0;
  let enemy = -1;
  game.bus.on('enemy_telegraph', ({ id }) => {
    if (id === enemy) times.push(elapsed);
  });
  game.commands.execute('god');
  enemy = game.spawn(kind, 0, -8);
  for (; times.length < 4 && elapsed < 40; elapsed += SIM_DT) game.step(SIM_DT);
  return times[3]! - times[0]!;
};

const dealtAndTaken = (game: Game) => {
  const enemy = game.spawn('executor', 0, -10);
  return {
    dealt: game.hit(game.player, enemy, 10),
    taken: game.hit(enemy, game.player, 10),
  };
};

/** Obrażenia pierwszego prawdziwego ciosu Szturmowca stojącego obok gracza. */
const assaulterHit = (game: Game): number => {
  const seen = game.record('damage_dealt');
  const enemy = game.spawn('assaulter', 0, -1.5);
  game.step(6);
  return seen.find((e) => e.source === enemy && e.target === game.player)!
    .amount;
};

describe('schemat mutatorów', () => {
  const base = { id: 'x', name: 'X', description: 'opis' };
  const effect = { target: 'player', stat: 'damage', value: 1.5 };
  const parse = (extra: object) =>
    arenaMutatorSchema.safeParse({ ...base, effect, ...extra }).success;

  it('przyjmuje cele, dodatkowe efekty, wyzwalacze i wykluczenia', () => {
    expect(
      parse({
        also: [{ target: 'enemies', stat: 'attackSpeed', value: 1.2 }],
        triggers: [
          {
            when: { event: 'enemy_killed' },
            effects: [{ kind: 'heal', amount: 1 }],
            cooldownS: 1,
          },
        ],
        excludes: ['darkness'],
      }),
    ).toBe(true);
  });

  it.each([
    [
      'statystyka po złej stronie',
      { effect: { ...effect, stat: 'attackSpeed' } },
    ],
    [
      'energia u wrogów',
      { effect: { target: 'enemies', stat: 'energyRegen', value: 2 } },
    ],
    ['mnożnik ponad granicę', { effect: { ...effect, value: 10 } }],
    ['mnożnik zerowy', { effect: { ...effect, value: 0 } }],
    ['pusta lista dodatków', { also: [] }],
    [
      'leczenie bez odnowienia (reguła implantów)',
      {
        triggers: [
          {
            when: { event: 'enemy_killed' },
            effects: [{ kind: 'heal', amount: 1 }],
          },
        ],
      },
    ],
    [
      'wybuch przy celu bez celu',
      {
        triggers: [
          {
            when: { event: 'overheated' },
            effects: [
              {
                kind: 'explode',
                at: 'target',
                radiusM: 1,
                damage: 1,
                tags: [],
              },
            ],
            cooldownS: 1,
          },
        ],
      },
    ],
  ])('odrzuca: %s', (_name, extra) => {
    expect(parse(extra)).toBe(false);
  });

  it('nieznane id w excludes to błąd ładowania', () => {
    expect(() =>
      loadArenaMutators([{ ...base, effect, excludes: ['nie-ma'] }]),
    ).toThrow('nie-ma');
    expect(() =>
      loadArenaMutators([{ ...base, effect, excludes: ['x'] }]),
    ).toThrow();
  });

  it('katalog ma dwanaście mutatorów z kompletem angielskich tekstów', () => {
    expect([...arenaMutators.keys()]).toEqual([
      'adrenaline',
      'blood-price',
      'chain-reaction',
      'colossi',
      'darkness',
      'fast-enemies',
      'glass',
      'limited-ammo',
      'low-gravity',
      'mirror',
      'overheat',
      'resonance-storm',
    ]);
    for (const { id, name, description } of arenaMutators.values()) {
      const en = JSON.parse(
        readFileSync(resolve(`src/data/i18n/en/mutators/${id}.json`), 'utf8'),
      ) as { name: string; description: string };
      expect(en.name.trim()).not.toBe('');
      expect(en.name).not.toBe(name);
      expect(en.description.trim()).not.toBe('');
      expect(en.description).not.toBe(description);
    }
  });
});

describe('działanie mutatorów zmierzone w grze', () => {
  it('Szkło: zadane i otrzymane obrażenia rosną o 60%', async () => {
    const { base, mutated } = await compare('glass', dealtAndTaken);
    expect(base).toEqual({ dealt: 10, taken: 10 });
    expect(mutated.dealt).toBeCloseTo(16);
    expect(mutated.taken).toBeCloseTo(16);
  });

  it('Adrenalina: szybszy bieg i unik, częstsze ataki wrogów', async () => {
    const run = await compare('adrenaline', (game) => {
      const from = game.position();
      game.step(0.6, { ...idle, held: new Set(['moveForward']) });
      const to = game.position();
      game.step(SIM_DT, {
        ...idle,
        held: new Set(['moveForward']),
        pressed: new Set(['dash']),
      });
      return {
        distance: Math.hypot(to.x - from.x, to.z - from.z),
        dashCooldown: game.scene['player'].getState().dashCooldownS,
      };
    });
    expect(run.mutated.distance / run.base.distance).toBeGreaterThan(1.1);
    expect(run.mutated.dashCooldown / run.base.dashCooldown).toBeCloseTo(
      0.45,
      1,
    );
    for (const kind of ['gunner', 'assaulter', 'drone']) {
      const cycles = await compare('adrenaline', (game) =>
        threeCycles(game, kind),
      );
      expect(cycles.mutated / cycles.base, kind).toBeLessThan(0.95);
    }
  });

  it('Burza Rezonansu: energia wraca szybciej, broń stygnie wolniej', async () => {
    const { base, mutated } = await compare('resonance-storm', (game) => {
      const energy = game.scene['energy'].pool;
      const heat = game.scene['weapon'].heat;
      energy.spend(energy.current);
      heat.add(90, { resetDelay: true });
      game.step(1);
      const cooled = 90 - heat.current;
      // Energia rusza po opóźnieniu, mierzona jest sekunda regeneracji.
      game.step(game.scene['ctx'].tuning.powers.energyRegenDelayS);
      return { energy: energy.current, cooled };
    });
    expect(mutated.energy / base.energy).toBeCloseTo(2.5, 1);
    expect(mutated.cooled / base.cooled).toBeCloseTo(0.6, 1);
  });

  it('Kolosy: więcej zdrowia i obrażeń, wolniejszy ruch', async () => {
    const stats = await compare('colossi', (game) => {
      const enemy = game.spawn('assaulter', 0, -14);
      const max = game.scene['damage'].health(enemy)!.max;
      const position = () =>
        game.scene['enemyPosition'](enemy) as unknown as Vec3;
      game.step(0.5);
      const from = { ...position() };
      game.step(1);
      const to = position();
      return { max, distance: Math.hypot(to.x - from.x, to.z - from.z) };
    });
    expect(stats.mutated.max / stats.base.max).toBeCloseTo(1.5);
    expect(stats.mutated.distance / stats.base.distance).toBeLessThan(0.9);
    const hits = await compare('colossi', assaulterHit);
    expect(hits.mutated / hits.base).toBeCloseTo(1.2);
  });

  it('Lustro: częstsze ataki, odbicie daje energię i chwilowe obrażenia', async () => {
    for (const kind of ['gunner', 'assaulter', 'drone']) {
      const cycles = await compare('mirror', (game) => threeCycles(game, kind));
      expect(cycles.mutated / cycles.base, kind).toBeLessThan(0.95);
    }

    const game = await setup('mirror');
    const enemy = game.spawn('executor', 0, -10);
    game.commands.execute('freeze');
    const energy = game.scene['energy'].pool;
    energy.spend(50);
    const before = energy.current;
    const reflect = () =>
      game.bus.emit('projectile_reflected', {
        id: 999,
        newOwner: game.player,
      });
    reflect();
    expect(energy.current - before).toBeCloseTo(8);
    expect(game.hit(game.player, enemy, 10)).toBeCloseTo(12.5);
    game.step(3.1);
    expect(game.hit(game.player, enemy, 10)).toBeCloseTo(10);
  });

  it('Cena krwi: 60% zdrowia, procent zachowany, zabójstwo leczy', async () => {
    const game = await setup('low-gravity');
    expect(game.maxHp).toBe(100);
    game.scene['health'].set(50);
    const swap = (id: string) => {
      game.scene['mutator'] = arenaMutators.get(id)!;
      game.scene['applyMutator']();
    };
    swap('blood-price');
    expect([game.hp, game.maxHp]).toEqual([30, 60]);
    for (let i = 0; i < 5; i++) swap('blood-price');
    expect([game.hp, game.maxHp]).toEqual([30, 60]);
    swap('low-gravity');
    expect([game.hp, game.maxHp]).toEqual([50, 100]);
    swap('blood-price');
    game.scene['health'].set(1);
    swap('low-gravity');
    swap('blood-price');
    expect(game.hp).toBeCloseTo(1);

    game.scene['health'].set(10);
    const enemy = game.spawn('assaulter', 0, -10);
    game.hit(game.player, enemy, 1000);
    expect(game.hp).toBeCloseTo(15);
    // Trzy pokonania w jednym kroku to trzy leczenia.
    const three = [-2, 0, 2].map((dx) => game.spawn('assaulter', dx, -12));
    for (const id of three) game.hit(game.player, id, 1000);
    expect(game.hp).toBeCloseTo(30);
    for (let i = 0; i < 30; i++) {
      const id = game.spawn('drone', 0, -10);
      game.hit(game.player, id, 1000);
    }
    expect(game.hp).toBe(60);
  });

  it('Cena krwi: pełne zdrowie zostaje pełne po wielu próbach i restartach', async () => {
    const game = await setup('blood-price');
    for (let i = 0; i < 3; i++) {
      game.scene.reset();
      expect([game.hp, game.maxHp]).toEqual([60, 60]);
    }
    game.use('low-gravity');
    expect([game.hp, game.maxHp]).toEqual([100, 100]);
  });

  it('Reakcja łańcuchowa: wybuch rani sąsiada, nie gracza, i nie idzie dalej', async () => {
    const game = await setup('chain-reaction');
    const explosions = game.record('explosion');
    const first = game.spawn('assaulter', 0, -8);
    const near = game.spawn('assaulter', 2, -8);
    const far = game.spawn('assaulter', 9, -8);
    const hp = game.hp;
    // Sąsiad na resztce zdrowia ginie od wybuchu i sam już nie wybucha.
    game.hit(game.player, near, 50);
    game.scene['damage'].step(1);
    const farHp = game.health(far);
    game.hit(game.player, first, 1000);
    expect(game.health(near)).toBe(0);
    expect(game.health(far)).toBe(farHp);
    expect(game.hp).toBe(hp);
    expect(explosions).toHaveLength(1);
    expect(explosions[0]!.radiusM).toBe(3.5);

    game.step(0.1);
    const lone = game.spawn('assaulter', 0, -8);
    const neighbour = game.spawn('assaulter', 1.5, -8);
    const before = game.health(neighbour);
    game.hit(game.player, lone, 1000);
    expect(before - game.health(neighbour)).toBeCloseTo(16);

    const hits = await compare('chain-reaction', assaulterHit);
    expect(hits.mutated / hits.base).toBeCloseTo(1.2);
  });

  it('Reakcja łańcuchowa: dwadzieścia zabójstw w jednym kroku to jeden wybuch', async () => {
    const game = await setup('chain-reaction');
    const explosions = game.record('explosion');
    const ids = Array.from({ length: 20 }, (_, i) =>
      game.spawn('assaulter', (i % 5) - 2, -8 - Math.floor(i / 5)),
    );
    for (const id of ids) game.hit(game.player, id, 1000);
    expect(explosions).toHaveLength(1);
  });

  it('Przegrzanie: wolniejsze stygnięcie i fala, która nie rani gracza', async () => {
    const cooled = await compare('overheat', (game) => {
      const heat = game.scene['weapon'].heat;
      heat.add(80, { resetDelay: true });
      game.step(2);
      return 80 - heat.current;
    });
    expect(cooled.mutated / cooled.base).toBeCloseTo(0.7, 1);

    const game = await setup('overheat');
    const explosions = game.record('explosion');
    game.commands.execute('freeze');
    const near = game.spawn('executor', 3, 0);
    const far = game.spawn('executor', 9, 0);
    const [nearHp, farHp, hp] = [game.health(near), game.health(far), game.hp];
    game.commands.execute('hold gun');
    const fire: InputSnapshot = { ...idle, held: new Set(['attack']) };
    for (let i = 0; i < 600 && explosions.length === 0; i++)
      game.step(SIM_DT, fire);
    expect(game.scene['weapon'].overheated).toBe(true);
    expect(explosions).toHaveLength(1);
    expect(explosions[0]!.radiusM).toBe(5);
    expect(nearHp - game.health(near)).toBeGreaterThanOrEqual(21);
    expect(game.health(far)).toBe(farHp);
    expect(game.hp).toBe(hp);
  });

  it('po zmianie mutatora nie zostają statystyki ani wyzwalacze', async () => {
    const game = await setup('glass');
    const explosions = game.record('explosion');
    const stats = () => [
      ...game.scene['playerStats'].modifiers(),
      ...game.scene['player'].stats.modifiers(),
    ];
    const clean = () =>
      stats().filter(({ source }) => source.startsWith('arena:mutator'));
    for (const id of arenaMutators.keys()) game.use(id);
    game.use('glass');
    game.use('glass');
    expect(clean()).toHaveLength(2);
    game.use('low-gravity');
    expect(clean()).toHaveLength(1);
    expect(dealtAndTaken(game)).toEqual({ dealt: 10, taken: 10 });
    const enemy = game.spawn('assaulter', 0, -8);
    expect(game.health(enemy)).toBe(60);
    game.hit(game.player, enemy, 1000);
    expect(explosions).toHaveLength(0);
  });

  it('implanty i mutator działają razem, także po wyborze kolejnego implantu', async () => {
    const game = await setup(undefined, 'endless');
    const explosions = game.record('explosion');
    const synergies = game.record('synergy_triggered');
    game.scene['mutator'] = arenaMutators.get('chain-reaction')!;
    game.scene['secondMutator'] = arenaMutators.get('blood-price')!;
    game.scene['applyMutator']();
    game.scene['implants']!.add('thermalFuse');
    game.scene['implants']!.add('mirrorCoil');
    expect(game.maxHp).toBeCloseTo(60);
    game.scene['health'].set(20);
    const enemy = game.spawn('assaulter', 0, -8);
    game.scene['damage'].deal(enemy, {
      source: game.player,
      amount: 1000,
      tags: ['#gun'],
    });
    expect(explosions.map((e) => e.radiusM).sort()).toEqual([2.5, 3.5]);
    expect(game.hp).toBeCloseTo(25);
    // Komunikat synergii dostają implanty, mutator nie.
    expect(synergies.length).toBeGreaterThan(0);
    expect(synergies.every((e) => e.synergy.startsWith('implant:'))).toBe(true);
    game.scene.reset();
    expect(game.scene['mutator']).toBeNull();
    game.step(0.5);
    const after = game.spawn('assaulter', 0, -8);
    explosions.length = 0;
    game.hit(game.player, after, 1000);
    expect(explosions).toHaveLength(0);
  });
});

describe('komunikat o nowych warunkach', () => {
  const toast = () => document.querySelector<HTMLElement>('.hud__toast')!;

  it('pokazuje się w przerwie, a w walce znika', async () => {
    const game = await setup('glass');
    game.commands.execute('mutator glass');
    game.step(SIM_DT);
    const { name, description } = arenaMutators.get('glass')!;
    expect(toast().textContent).toBe(`${name}: ${description}`);
    expect(toast().hidden).toBe(false);
    expect(toast().classList.contains('hud__toast--notice')).toBe(true);
    game.step(game.scene['director']['def'].firstBreakS + 0.1);
    expect(game.scene.query('phase')).not.toBe('break');
    expect(toast().hidden).toBe(true);
  });

  it('przy dwóch mutatorach pokazuje oba i nie powtarza bez zmiany', async () => {
    const game = await setup(undefined, 'endless');
    game.scene['director'].start(3);
    game.scene['mutator'] = arenaMutators.get('glass')!;
    game.scene['secondMutator'] = arenaMutators.get('mirror')!;
    game.scene['preparedWave'] = 3;
    game.step(SIM_DT);
    expect(toast().textContent!.split('\n')).toEqual(
      ['glass', 'mirror'].map((id) => {
        const m = arenaMutators.get(id)!;
        return `${m.name}: ${m.description}`;
      }),
    );
    toast().textContent = 'inny';
    game.step(SIM_DT);
    expect(toast().textContent).toBe('inny');
  });
});

describe('wykluczone pary', () => {
  const ids = (list: readonly ArenaMutator[]) => list.map((m) => m.id);
  const check = (list: readonly ArenaMutator[]) => {
    const [a, b] = list;
    if (!a || !b) return;
    expect(a.id).not.toBe(b.id);
    expect(mutatorsCompatible(a, b), ids(list).join('+')).toBe(true);
  };

  it('relacja działa w obie strony', () => {
    for (const [a, b] of [
      ['glass', 'blood-price'],
      ['colossi', 'fast-enemies'],
      ['resonance-storm', 'overheat'],
      ['limited-ammo', 'overheat'],
    ]) {
      const [x, y] = [arenaMutators.get(a!)!, arenaMutators.get(b!)!];
      expect(mutatorsCompatible(x, y)).toBe(false);
      expect(mutatorsCompatible(y, x)).toBe(false);
    }
  });

  it('nie trafiają się na 500 seedach freeplaya i Nieskończonej strefy', () => {
    const freeplay = endlessProfiles.get('freeplay')!;
    const stacked = { ...endless, stackMutatorsFromWave: 15 };
    for (let i = 0; i < 500; i++) {
      const rng = new Rng(`pary-${i}`);
      for (let wave = 15; wave <= 60; wave += 3) {
        check(endlessMutators(wave, rng, freeplay));
        check(endlessMutators(wave, rng, stacked));
      }
      expect(rng.getState()).toBe(new Rng(`pary-${i}`).getState());
    }
  });

  it('nie trafiają się w 200 tygodniach', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const week = `${2020 + Math.floor(i / 50)}-W${String((i % 50) + 1).padStart(2, '0')}`;
      const { mutators } = weeklyChallenge(week);
      expect(mutators).toHaveLength(2);
      check(mutators);
      expect(ids(weeklyChallenge(week).mutators)).toEqual(ids(mutators));
      for (const m of mutators) seen.add(m.id);
    }
    expect(seen.size).toBe(arenaMutators.size);
  });
});
