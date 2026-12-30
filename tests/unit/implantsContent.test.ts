import { describe, expect, it } from 'vitest';
import { Stats } from '../../src/core/stats';
import {
  implantTriggerSchema,
  loadImplantDefinitions,
  nextRarity,
} from '../../src/progression/implants';

const files = import.meta.glob('../../src/data/implants/*.json', {
  eager: true,
  import: 'default',
});

describe('Implanty runu', () => {
  it('20 ewolucji prowadzi do różnych kart wyższego poziomu bez cykli', () => {
    const definitions = loadImplantDefinitions(Object.values(files));
    expect(definitions.size).toBe(Object.keys(files).length);
    const targets = new Set<string>();
    for (const def of definitions.values()) {
      if (def.rarity === 'epic') expect(def.upgradesTo).toBeUndefined();
      else {
        expect(def.upgradesTo).toBeDefined();
        targets.add(def.upgradesTo!);
      }
      const visited = new Set<string>();
      let current = def;
      while (current.upgradesTo) {
        expect(visited.has(current.id)).toBe(false);
        visited.add(current.id);
        const next = definitions.get(current.upgradesTo);
        expect(next).toBeDefined();
        expect(next?.rarity).toBe(nextRarity(current.rarity));
        current = next!;
      }
      for (const trigger of def.triggers ?? []) {
        if (
          trigger.effects.some((e) =>
            ['heal', 'explode', 'apply_status_area'].includes(e.kind),
          )
        )
          expect(trigger.cooldownS).toBeGreaterThan(0);
      }
    }
    expect(targets.size).toBe(20);
  });

  it('Szklany rdzeń ma opisany koszt zdrowia w zamian za przeskok obrażeń', () => {
    const def = loadImplantDefinitions(Object.values(files)).get('glassCore')!;
    const stats = new Stats({ maxHealth: 100 });
    for (const modifier of def.modifiers)
      stats.add({ ...modifier, source: def.id });
    expect(stats.get('maxHealth')).toBe(80);
    expect(def.description).toMatch(/20%.*70%/);
    expect(def.triggers?.[0]?.effects).toContainEqual(
      expect.objectContaining({ kind: 'chain_on_hit', damageMult: 0.7 }),
    );
  });

  it('loader odrzuca nieznany status, a wyzwalacze implantów wymagają cooldownS i poprawnego celu', () => {
    const effect = {
      kind: 'apply_status_area',
      at: 'target',
      radiusM: 0,
      status: 'unknown',
      durationS: 2,
    };
    expect(() =>
      loadImplantDefinitions([
        {
          id: 'invalid',
          name: 'Błędny',
          rarity: 'rare',
          tags: ['#melee'],
          modifiers: [],
          triggers: [
            {
              when: { event: 'damage_dealt' },
              effects: [effect],
              cooldownS: 1,
            },
          ],
        },
      ]),
    ).toThrow(/Nieznany status/);
    for (const valid of [
      { ...effect, status: 'burning' },
      { kind: 'heal', amount: 1 },
      { kind: 'explode', at: 'user', radiusM: 1, damage: 0, tags: [] },
    ]) {
      expect(() =>
        implantTriggerSchema.parse({
          when: { event: 'damage_dealt' },
          effects: [valid],
        }),
      ).toThrow(/cooldownS/);
    }
    expect(() =>
      implantTriggerSchema.parse({
        when: { event: 'dash_used' },
        effects: [{ ...effect, status: 'burning' }],
        cooldownS: 1,
      }),
    ).toThrow(/target/);
  });
});
