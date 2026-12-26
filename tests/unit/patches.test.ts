import { describe, expect, it, vi } from 'vitest';
import {
  bladeDefinitions,
  bladeSchema,
  loadBlade,
  plasmaBladeDefinition,
} from '../../src/combat/melee/bladeSchema';
import {
  powerDefinitions,
  powerSchema,
} from '../../src/combat/powers/registry';
import type { PowerDefinition } from '../../src/combat/powers/registry';
import type { ChainPowerDefinition } from '../../src/combat/powers/powerSchema';
import {
  weaponDefinitions,
  weaponSchema,
} from '../../src/combat/weapons/weaponSchema';
import type { DefinitionPatch } from '../../src/core/metaTypes';
import type { WeaponDefinition } from '../../src/combat/weapons/weaponSchema';
import { loadLoadout } from '../../src/progression/loadout';
import { applyPatches, resolveLoadout } from '../../src/progression/patches';

const patch = (
  target: DefinitionPatch['target'],
  op: DefinitionPatch['op'],
  path: string,
  value: unknown,
): DefinitionPatch => ({ target, op, path, value });

const chain = powerDefinitions.get('chain') as ChainPowerDefinition;
const blaster = weaponDefinitions.get('blaster')!;
const twin = bladeDefinitions.get('twinBlades')!;

const loadout = loadLoadout({
  id: 'custom',
  name: 'Test',
  blade: 'plasmaBlade',
  weapons: ['rifle', 'blaster'],
  powers: ['chain', 'push'],
  tags: [],
});

function chainOf(resolved: ReturnType<typeof resolveLoadout>): PowerDefinition {
  return resolved.powers.find((power) => power.id === 'chain')!;
}

describe('applyPatches', () => {
  it('append zachowuje istniejące statusy, tworzy opcjonalną tablicę i nie mutuje danych', () => {
    const burning = [{ id: 'burning', durationS: 3 }];
    const source = { ...blaster, statuses: [{ id: 'overload', durationS: 2 }] };
    const result = applyPatches<WeaponDefinition>(
      source,
      weaponSchema,
      [patch('weapon:blaster', 'append', 'statuses', burning)],
      'test',
    );
    expect(result.statuses).toEqual([...source.statuses, ...burning]);
    result.statuses![1]!.durationS = 9;
    expect(burning[0]!.durationS).toBe(3);
    expect(source.statuses).toEqual([{ id: 'overload', durationS: 2 }]);
    expect(
      applyPatches(
        blaster,
        weaponSchema,
        [patch('weapon:blaster', 'append', 'statuses', burning)],
        'test',
      ).statuses,
    ).toEqual(burning);
  });

  it('append odrzuca nieliczbowe pola nietablicowe, złe elementy i nieznane ścieżki', () => {
    for (const [path, value] of [
      ['damage', [1]],
      ['statuses', 1],
      ['statuses', [{ id: 'burning' }]],
      ['unknown', []],
      ['statuses', [{ id: 'burning', durationS: 1, unknown: true }]],
    ] as const) {
      expect(() =>
        applyPatches(
          blaster,
          weaponSchema,
          [patch('weapon:blaster', 'append', path, value)],
          'test',
        ),
      ).toThrow();
    }
  });
  it('add, mul i set zmieniają kopię i nie ruszają definicji globalnej', () => {
    const snapshot = structuredClone(chain);
    const result = applyPatches(
      chain,
      powerSchema,
      [
        patch('power:chain', 'add', 'jumps', 1),
        patch('power:chain', 'mul', 'damage', 1.5),
        patch('power:chain', 'set', 'cooldownS', 0.2),
      ],
      'test',
    ) as typeof chain;
    expect(result).not.toBe(chain);
    expect(result.jumps).toBe(chain.jumps + 1);
    expect(result.damage).toBe(chain.damage * 1.5);
    expect(result.cooldownS).toBe(0.2);
    expect(chain).toEqual(snapshot);
    expect(powerDefinitions.get('chain')).toBe(chain);
    expect(powerSchema.safeParse(result).success).toBe(true);
  });

  it('indeksuje tablice segmentem liczbowym', () => {
    const snapshot = structuredClone(twin);
    const result = applyPatches(
      twin,
      bladeSchema,
      [
        patch('blade:twinBlades', 'add', 'combo.2.knockback', 3),
        patch('blade:twinBlades', 'mul', 'heavy.damage', 2),
      ],
      'test',
    );
    expect(result.combo[2]!.knockback).toBe(twin.combo[2]!.knockback + 3);
    expect(result.combo[1]!.knockback).toBe(twin.combo[1]!.knockback);
    expect(result.heavy.damage).toBe(twin.heavy.damage * 2);
    expect(twin).toEqual(snapshot);
  });

  it('set dodaje pole dopuszczone przez schemat i podmienia tablice', () => {
    expect(blaster.statuses).toBeUndefined();
    const statuses = [{ id: 'burn', durationS: 2 }];
    const result = applyPatches(
      blaster,
      weaponSchema,
      [patch('weapon:blaster', 'set', 'statuses', statuses)],
      'test',
    );
    expect(result.statuses).toEqual(statuses);
    expect(result.statuses).not.toBe(statuses);
    expect(blaster.statuses).toBeUndefined();
  });

  it('bez łatek zwraca tę samą definicję', () => {
    expect(applyPatches(blaster, weaponSchema, [], 'test')).toBe(blaster);
  });

  it('nieistniejąca ścieżka daje czytelny błąd z labelem, celem i ścieżką', () => {
    for (const path of ['nope', 'combo.9.damage', 'heavy.nope', 'a.b.c']) {
      const run = () =>
        applyPatches(
          twin,
          bladeSchema,
          [patch('blade:twinBlades', 'add', path, 1)],
          'talent:xyz',
        );
      expect(run).toThrow(
        `talent:xyz: łatka blade:twinBlades add ${path}: nieznana ścieżka`,
      );
    }
    expect(() =>
      applyPatches(
        twin,
        bladeSchema,
        [patch('blade:twinBlades', 'set', 'combo.9', {})],
        'talent:xyz',
      ),
    ).toThrow('indeks poza tablicą');
  });

  it('set na polu spoza schematu daje błąd nieznanej ścieżki', () => {
    expect(() =>
      applyPatches(
        blaster,
        weaponSchema,
        [patch('weapon:blaster', 'set', 'fantasy', 1)],
        'talent:xyz',
      ),
    ).toThrow('talent:xyz: łatka weapon:blaster set fantasy: nieznana ścieżka');
  });

  it('add i mul na nieliczbie lub z nieliczbą dają błąd', () => {
    expect(() =>
      applyPatches(
        chain,
        powerSchema,
        [patch('power:chain', 'add', 'tags', 1)],
        'talent:xyz',
      ),
    ).toThrow('talent:xyz: łatka power:chain add tags: pole nie jest liczbą');
    expect(() =>
      applyPatches(
        chain,
        powerSchema,
        [patch('power:chain', 'mul', 'name', 2)],
        'talent:xyz',
      ),
    ).toThrow('pole nie jest liczbą');
    expect(() =>
      applyPatches(
        chain,
        powerSchema,
        [patch('power:chain', 'add', 'damage', '5')],
        'talent:xyz',
      ),
    ).toThrow('wartość musi być liczbą skończoną');
  });

  it('wynik niezgodny ze schematem daje błąd i nie zmienia definicji', () => {
    const snapshot = structuredClone(chain);
    expect(() =>
      applyPatches(
        chain,
        powerSchema,
        [patch('power:chain', 'mul', 'jumps', 1.5)],
        'talent:xyz',
      ),
    ).toThrow(
      'talent:xyz: łatka power:chain mul jumps: wynik nie przechodzi schematu',
    );
    expect(() =>
      applyPatches(
        chain,
        powerSchema,
        [patch('power:chain', 'add', 'damage', -1000)],
        'talent:xyz',
      ),
    ).toThrow('nie przechodzi schematu');
    expect(chain).toEqual(snapshot);
  });

  it('odrzuca puste segmenty i klucze prototypu', () => {
    for (const path of ['', 'a..b', '__proto__.x', 'constructor']) {
      expect(() =>
        applyPatches(
          blaster,
          weaponSchema,
          [patch('weapon:blaster', 'set', path, 1)],
          'test',
        ),
      ).toThrow();
    }
  });

  it('kolejność łatek decyduje o wyniku i jest deterministyczna', () => {
    const a = [
      patch('power:chain', 'set', 'damage', 10),
      patch('power:chain', 'add', 'damage', 5),
    ];
    const b = [a[1]!, a[0]!];
    const apply = (list: DefinitionPatch[]) =>
      applyPatches(chain, powerSchema, list, 'test') as typeof chain;
    expect(apply(a).damage).toBe(15);
    expect(apply(b).damage).toBe(10);
    expect(apply(a)).toEqual(apply(a));
  });
});

describe('resolveLoadout', () => {
  it('bez łatek zwraca definicje z globalnych map', () => {
    const resolved = resolveLoadout(loadout, []);
    expect(resolved.loadout).toBe(loadout);
    expect(resolved.blade).toBe(plasmaBladeDefinition);
    expect(resolved.weapons).toEqual([
      weaponDefinitions.get('rifle'),
      weaponDefinitions.get('blaster'),
    ]);
    expect(resolved.weapons[1]).toBe(blaster);
    expect(resolved.powers[0]).toBe(chain);
  });

  it('stosuje łatki i zachowuje rdzeń nowego ostrza z domyślnymi flagami', () => {
    const blade = loadBlade({
      ...twin,
      id: 'testBlade',
      hidden: undefined,
      upgradeable: undefined,
    });
    const catalog = new Map(bladeDefinitions).set(blade.id, blade);
    const get = vi
      .spyOn(bladeDefinitions, 'get')
      .mockImplementation((id) => catalog.get(id));
    const snapshot = structuredClone([blade, blaster, chain]);
    const cores = { blade: 'slashWave' };
    let resolved: ReturnType<typeof resolveLoadout>;
    try {
      resolved = resolveLoadout({ ...loadout, blade: blade.id, cores }, [
        patch('power:chain', 'add', 'jumps', 1),
        patch('weapon:blaster', 'mul', 'damage', 2),
        patch('blade:testBlade', 'add', 'combo.0.damage', 4),
      ]);
    } finally {
      get.mockRestore();
    }
    const patchedChain = chainOf(resolved);
    expect(patchedChain.kind === 'chain' && patchedChain.jumps).toBe(4);
    expect(resolved.weapons[1]!.id).toBe('blaster');
    expect('damage' in resolved.weapons[1]! && resolved.weapons[1].damage).toBe(
      'damage' in blaster && blaster.damage * 2,
    );
    expect(resolved.blade.combo[0]!.damage).toBe(blade.combo[0]!.damage + 4);
    expect(resolved.loadout.cores).toEqual(cores);
    expect(resolved.weapons[0]).toBe(weaponDefinitions.get('rifle'));
    expect(resolved.powers[1]).toBe(powerDefinitions.get('push'));
    expect([blade, blaster, chain]).toEqual(snapshot);
  });

  it('pomija łatki na przedmioty spoza ekwipunku', () => {
    const resolved = resolveLoadout(loadout, [
      patch('power:grab', 'add', 'rangeM', 100),
      patch('weapon:sniper', 'set', 'nope', 1),
      patch('blade:twinBlades', 'add', 'nope', 1),
      patch('power:chain', 'add', 'jumps', 1),
    ]);
    expect(resolved.powers[1]).toBe(powerDefinitions.get('push'));
    expect(resolved.blade).toBe(plasmaBladeDefinition);
    expect(
      chainOf(resolved).kind === 'chain' &&
        (chainOf(resolved) as { jumps: number }).jumps,
    ).toBe(4);
  });

  it.each(['plasmaBlade', 'twinBlades', 'staffBlade'])(
    'pomija rdzeń i łatki ostrza w wyposażeniu (%s)',
    (blade) => {
      const input = {
        ...loadout,
        blade,
        cores: { blade: 'slashWave', power: 'echo' },
      };
      const resolved = resolveLoadout(input, [
        patch('blade:plasmaBlade', 'add', 'combo.0.damage', 4),
        patch('blade:twinBlades', 'add', 'combo.0.damage', 5),
        patch('blade:staffBlade', 'add', 'combo.0.damage', 6),
        patch('power:chain', 'add', 'jumps', 1),
      ]);
      expect(resolved.blade).toBe(plasmaBladeDefinition);
      expect(resolved.loadout.blade).toBe(plasmaBladeDefinition.id);
      expect(resolved.loadout.cores).toEqual({ power: 'echo' });
      expect(chainOf(resolved)).toMatchObject({ jumps: 4 });
      expect(input.cores.blade).toBe('slashWave');
    },
  );

  it('łatki stosuje w kolejności tablicy, deterministycznie', () => {
    const list = [
      patch('weapon:blaster', 'set', 'damage', 10),
      patch('power:chain', 'add', 'jumps', 2),
      patch('weapon:blaster', 'add', 'damage', 5),
    ];
    const first = resolveLoadout(loadout, list);
    const second = resolveLoadout(loadout, list);
    expect(first).toEqual(second);
    expect('damage' in first.weapons[1]! && first.weapons[1].damage).toBe(15);
  });

  it('nieznany prefiks celu to błąd, także dla przedmiotu spoza ekwipunku', () => {
    expect(() =>
      resolveLoadout(loadout, [
        {
          target: 'item:x' as DefinitionPatch['target'],
          op: 'add',
          path: 'a',
          value: 1,
        },
      ]),
    ).toThrow('Nieznany prefiks celu łatki: item:x');
  });

  it('błąd łatki niesie cel jako label', () => {
    expect(() =>
      resolveLoadout(loadout, [patch('power:chain', 'add', 'nope', 1)]),
    ).toThrow('power:chain: łatka power:chain add nope: nieznana ścieżka');
  });

  it('nieznany przedmiot ekwipunku to błąd', () => {
    expect(() => resolveLoadout({ ...loadout, blade: 'missing' }, [])).toThrow(
      'Nieznany ekwipunek: missing',
    );
  });
});
