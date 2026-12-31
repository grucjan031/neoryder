import { describe, it, expect, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { Stats } from '../../src/core/stats';
import { Rng } from '../../src/core/rng';
import { RunManager } from '../../src/world/run';
import {
  runEvents,
  applyBoons,
  type EventChoice,
  type EventEffect,
} from '../../src/world/runEventSchema';
import { kuroganeSector } from '../../src/world/sectors';
import { RunEconomy } from '../../src/progression/runEconomy';
import {
  choiceStatus,
  pickEvent,
  resolveChoice,
} from '../../src/progression/runEvents';
import { loadImplantDefinitions } from '../../src/progression/implants';

const defs = loadImplantDefinitions(
  (['common', 'rare', 'epic'] as const).map((rarity, i) => ({
    id: rarity,
    name: rarity,
    rarity,
    tags: ['#gun'],
    modifiers: [],
    ...(i === 0 ? { upgradesTo: 'rare' } : {}),
  })),
);
function setup(seed = 'events') {
  const bus = new EventBus();
  const run = new RunManager(bus, {
    sector: kuroganeSector,
    generateMap: () => ({
      sectorId: 'kurogane',
      layers: [
        [{ id: 'A', index: 0, layer: 1, type: 'event', next: ['B'] }],
        [{ id: 'B', index: 0, layer: 2, type: 'boss', next: [] }],
      ],
    }),
  });
  run.newRun(seed);
  run.selectNode('A');
  const economy = new RunEconomy(run, bus, kuroganeSector, defs);
  function apply(...effects: EventEffect[]) {
    return resolveChoice(
      { id: 'c', label: 'c', outcomes: [{ weight: 1, text: 'ok', effects }] },
      run,
      economy,
    ).effects;
  }
  return { bus, run, economy, apply };
}
describe('zdarzenia na trasie', () => {
  it('losuje stabilnie z pominięciem rozegranych do wyczerpania puli', () => {
    const { run } = setup();
    const first = pickEvent(run.state, 'kurogane');
    expect(first).toBe(new Rng('events').fork('event:A').pick(runEvents));
    expect(
      pickEvent({ ...run.state, events: [first.id] }, 'kurogane'),
    ).not.toBe(first);
    expect(
      pickEvent(
        { ...run.state, events: runEvents.map((e) => e.id) },
        'kurogane',
      ),
    ).toBe(first);
  });
  it('losuje ważony wynik niezależnie od innych losowań', () => {
    const choice = runEvents.find((e) => e.id === 'vendingMachine')!
      .choices[0]!;
    const draws = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const seed = String(i);
      const draw = () => {
        const { run, economy } = setup(seed);
        run.addCredits(30);
        const result = resolveChoice(choice, run, economy);
        expect(run.state.credits).toBe(0);
        return result;
      };
      const result = draw();
      expect(draw()).toEqual(result);
      expect(result.text).toBe(
        choice.outcomes[new Rng(seed).fork('event:A:pay').next() < 0.7 ? 0 : 1]!
          .text,
      );
      draws.add(result.text);
    }
    expect(draws.size).toBe(2);
  });
  it('odrzuca każdy niespełniony warunek i sprawdza próg ostro', () => {
    const { run } = setup();
    run.setHp(30);
    const check = (requires: EventChoice['requires']) =>
      choiceStatus(
        { id: 'c', label: 'c', outcomes: [], requires },
        run.state,
        100,
        defs,
      );
    const requirements = [
      { credits: 1 },
      { implants: 2 },
      { healthAbove: 0.3 },
      { upgradable: true as const },
      { tag: '#gun', count: 2 },
    ];
    for (const req of requirements)
      expect(check(req)).toEqual({
        available: false,
        reason: expect.any(String),
      });
    run.setHp(31);
    run.addCredits(1);
    run.addImplant('common');
    run.addImplant('epic');
    for (const req of requirements)
      expect(check(req)).toEqual({ available: true });
  });
  it('przycina zdrowie, raportuje rzeczywistą zmianę i nakłada unikalne skutki', () => {
    const { run, economy, apply } = setup();
    const max = economy.maxHealth();
    run.setHp(3);
    expect(apply({ kind: 'health', fraction: -1 })[0]?.amountApplied).toBe(-2);
    expect(run.state.hp).toBe(1);
    apply({ kind: 'health', fraction: 1 });
    expect(run.state.hp).toBe(max);
    apply(
      { kind: 'boon', id: 'streetFavor' },
      { kind: 'boon', id: 'streetFavor' },
    );
    expect(run.state.hp).toBe(max + 20);
    expect(run.state.boons).toEqual(['streetFavor']);
    apply({ kind: 'boon', id: 'scarTissue' });
    expect(economy.maxHealth()).toBe(max + 5);
    expect(run.state.hp).toBe(max + 5);
    const stats = new Stats({ damage: 1 });
    applyBoons(stats, run.state.boons);
    expect(stats.get('damage')).toBeCloseTo(1.12);
    expect(stats.modifiers('damage')[0]?.source).toBe('boon:scarTissue');
  });
  it('przechodzi w dół rzadkości i wypłaca kredyty po wyczerpaniu', () => {
    const { bus, run, apply } = setup();
    run.addImplant('epic');
    const acquired = vi.fn();
    bus.on('implant_acquired', acquired);
    const implant = { kind: 'implant', rarity: 'epic' } as const;
    expect(apply(implant)[0]).toMatchObject({
      implantId: 'rare',
      rarity: 'rare',
    });
    expect(acquired).toHaveBeenCalledWith({
      id: 'rare',
      rarity: 'rare',
      source: 'event',
    });
    expect(apply(implant)[0]?.implantId).toBe('common');
    expect(apply(implant)).toEqual([
      { kind: 'credits', amount: kuroganeSector.economy!.emptyRewardCredits },
    ]);
    expect(run.state.credits).toBe(kuroganeSector.economy!.emptyRewardCredits);
  });
  it('ulepsza implant i chroni epicki do ostatniej utraty', () => {
    const { run, apply } = setup();
    run.addImplant('epic');
    run.addImplant('common');
    expect(apply({ kind: 'upgradeImplant' })[0]?.implantId).toBe('rare');
    expect(run.state.implants).toEqual(['epic', 'rare']);
    expect(apply({ kind: 'loseImplant' })[0]?.implantId).toBe('rare');
    expect(apply({ kind: 'loseImplant' })[0]?.implantId).toBe('epic');
    expect(run.state.implants).toEqual([]);
  });
  it('składa skutki walki i dodaje kredyty', () => {
    const { run, apply } = setup();
    apply(
      { kind: 'nextFight', budgetMult: 1.25, creditsMult: 2, rarityUp: true },
      { kind: 'nextFight', budgetMult: 0.8, creditsMult: 1.5 },
      { kind: 'credits', amount: 40 },
    );
    expect(run.state.nextFight).toEqual({
      budgetMult: 1,
      creditsMult: 3,
      rarityUp: true,
    });
    expect(run.state.credits).toBe(40);
  });
});
