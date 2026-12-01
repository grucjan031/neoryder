import { describe, expect, it } from 'vitest';
import { SceneAllyProgress } from '../../src/allies/sceneProgress';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { squadCards } from '../../src/ui/hub/workshopState';

describe('karty drużyny w warsztacie', () => {
  it('pokazują warunek kampanii, właściwy sprzęt i bazowe statystyki', () => {
    const cards = squadCards(createStarterMetaState());
    const nadia = cards.find((card) => card.id === 'nadia')!;
    const szron = cards.find((card) => card.id === 'szron')!;
    expect(nadia.lockedHint).toContain('ukończ misję');
    expect(szron.lockedHint).toBeNull();
    expect(szron.lines.map((line) => line.trend)).toEqual([
      'same',
      'same',
      'same',
    ]);
    expect(
      szron.gear.some(({ item }) => item.name === 'Celownik zwiadowczy'),
    ).toBe(false);
    expect(nadia.gear.some(({ item }) => item.name === 'Chłodnica lufy')).toBe(
      false,
    );
  });

  it('liczy pasek, zdolności, porównania i zajęcie slotu z jednego stanu', () => {
    const state = createStarterMetaState();
    state.allies.szron = { xp: 400, gear: 'plytyBalistyczne' };
    state.unlocks.push('allyGear:plytyBalistyczne');
    const cards = squadCards(state);
    const szron = cards.find((card) => card.id === 'szron')!;
    expect(szron).toMatchObject({ level: 3, floor: 320, xp: 400, next: 650 });
    expect(szron.abilities.map(({ unlocked }) => unlocked)).toEqual([
      true,
      false,
    ]);
    expect(szron.lines).toMatchObject([
      { key: 'maxHealth', trend: 'better' },
      { key: 'damage', trend: 'better' },
      { key: 'accuracy', trend: 'same' },
    ]);
    const plates = (id: string) =>
      cards
        .find((card) => card.id === id)
        ?.gear.find(({ item }) => item.id === 'plytyBalistyczne');
    expect(plates('szron')).toMatchObject({ owned: true, equipped: true });
    expect(plates('nadia')).toMatchObject({ owner: 'Szron', equipped: false });
    state.allies.szron.xp = 1500;
    expect(squadCards(state).find((card) => card.id === 'szron')).toMatchObject(
      { level: 5, next: undefined },
    );
  });
});

it('komendy walki używają kopii mety i pozostają aktywne po zmianie próby', () => {
  const rows = { szron: { xp: 0, gear: null } };
  const scene = new SceneAllyProgress(rows);
  const commands = new Map<string, (args: string[]) => string>();
  const refreshed: string[] = [];
  scene.register(
    (name, _help, run) => commands.set(name, run),
    (id) => refreshed.push(id),
  );
  commands.get('ally xp')!(['szron', '400']);
  commands.get('ally gear')!(['szron', 'plytyBalistyczne']);
  commands.get('ally gear')!(['nadia', 'plytyBalistyczne']);
  commands.get('ally xp')!(['szron', '-1']);
  expect(refreshed).toEqual(['szron', 'szron']);
  expect(rows.szron).toEqual({ xp: 0, gear: null });
  expect(scene.query()).toMatchObject({
    szron: { level: 3, gear: 'plytyBalistyczne' },
    nadia: { xp: 0, gear: null },
  });
  scene.replace(rows);
  commands.get('ally xp')!(['szron', '120']);
  expect(scene.query()).toMatchObject({ szron: { level: 2, gear: null } });
});
