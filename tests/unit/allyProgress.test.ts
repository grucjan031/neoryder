import { describe, expect, it } from 'vitest';
import { allyDefinitions } from '../../src/allies/allySchema';
import {
  allyLevel,
  allyStats,
  gearDefinitions,
} from '../../src/allies/progression';
import type { RunSummary } from '../../src/core/runTypes';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';

const plates = 'plytyBalistyczne';
const nadia = allyDefinitions.get('nadia')!;
const szron = allyDefinitions.get('szron')!;

function richMeta() {
  const state = createStarterMetaState();
  state.data = 1000;
  state.cores = 10;
  state.campaign.completed.push(nadia.unlock!.mission);
  return new MetaManager(state);
}

describe('rozwój sojuszników', () => {
  it('wczytuje poprzedni zapis i zachowuje walutę oraz odblokowania', () => {
    const state = richMeta().serialize();
    const old = { ...state, allies: undefined };
    expect(
      MetaManager.restore(JSON.parse(JSON.stringify(old))).serialize(),
    ).toEqual(state);
    expect(state.allies).toEqual({});
  });

  it.each([
    [0, 1],
    [119, 1],
    [120, 2],
    [319, 2],
    [320, 3],
    [649, 3],
    [650, 4],
    [1099, 4],
    [1100, 5],
    [1500, 5],
  ])('przy %i XP osiąga poziom %i', (xp, level) => {
    expect(allyLevel(xp)).toBe(level);
  });

  it('rozlicza każdego uczestnika raz i zachowuje wynik po przywróceniu zapisu', () => {
    const meta = richMeta();
    const allies = [
      { id: 'szron', kills: 4 },
      { id: 'nadia', kills: 0 },
    ];
    const summary: RunSummary = {
      outcome: 'victory',
      allies,
      seed: 'xp',
      loadoutId: 'custom',
      elapsedS: 10,
      kills: 8,
      roomsCleared: 1,
      elitesCleared: 0,
      threatLevel: 0,
      layerReached: 1,
      implants: [],
      damage: { gun: 0, melee: 0, power: 0, other: 0 },
    };
    expect(meta.applyRun(summary, 'r1').applied).toBe(true);
    expect(meta.state.allies).toEqual({
      szron: { xp: 52, gear: null },
      nadia: { xp: 40, gear: null },
    });
    const restored = MetaManager.restore(meta.serialize());
    expect(restored.applyRun(summary, 'r1').applied).toBe(false);
    expect(restored.applyAllyOutcome(allies, 'death', 'r1')).toBe(false);
    expect(restored.applyAllyOutcome([allies[0]!], 'death', 'r2')).toBe(true);
    expect(restored.state.allies.szron?.xp).toBe(79);
    expect(restored.state.allies.nadia?.xp).toBe(40);
  });

  it('sumuje premie poziomu i wyposażenia przez modyfikatory statystyk', () => {
    const stats = allyStats(szron, { xp: 400, gear: plates });
    expect(stats.get('maxHealth')).toBeCloseTo(szron.hp * 1.37);
    expect(stats.get('damage')).toBeCloseTo(szron.weapon.damage * 1.1);
    expect(stats.modifiers('maxHealth').map((mod) => mod.value)).toEqual([
      0.12, 0.25,
    ]);
    expect(
      allyStats(nadia, { xp: 0, gear: 'amunicjaPrzeciwpancerna' }).get(
        'damage',
      ),
    ).toBeCloseTo(nadia.weapon.damage * 1.15);
    const scope = allyStats(nadia, { xp: 0, gear: 'celownikZwiadowczy' });
    expect(scope.get('accuracy')).toBeCloseTo(nadia.accuracy * 1.1);
    expect(scope.get('engageRange')).toBeCloseTo(nadia.engageRangeM * 1.2);
    expect(
      allyStats(szron, { xp: 0, gear: 'chlodnicaLufy' }).get('reloadTime'),
    ).toBeCloseTo(szron.weapon.reloadS * 0.75);
  });

  it('zakup jest trwały, zmiana właściciela darmowa, przedmiot ma jeden slot', () => {
    const meta = richMeta();
    meta.buyAllyGear('szron', plates);
    const restored = MetaManager.restore(meta.serialize());
    const wallet = restored.state.data;
    expect(restored.isUnlocked('allyGear:' + plates)).toBe(true);
    expect(restored.state.allies.szron?.gear).toBeUndefined();
    expect(() => restored.buyAllyGear('nadia', plates)).toThrow();
    restored.equipAllyGear('szron', plates);
    expect(() => restored.equipAllyGear('nadia', plates)).toThrow();
    restored.equipAllyGear('szron', null);
    restored.equipAllyGear('nadia', plates);
    expect(restored.state.allies.nadia?.gear).toBe(plates);
    expect(restored.state.data).toBe(wallet);
  });

  it('odrzuca niedostępne wyposażenie i brak obu walut bez częściowego zakupu', () => {
    const state = createStarterMetaState();
    const meta = new MetaManager(state);
    expect(() => meta.buyAllyGear('szron', plates)).toThrow();
    meta.debugAddData(1000);
    const before = meta.serialize();
    expect(() => meta.buyAllyGear('szron', 'autostrzykawka')).toThrow();
    expect(() => meta.buyAllyGear('nadia', plates)).toThrow();
    expect(() => meta.buyAllyGear('szron', 'celownikZwiadowczy')).toThrow();
    expect(() => meta.equipAllyGear('szron', plates)).toThrow();
    expect(meta.serialize()).toEqual(before);
    expect(gearDefinitions.get('autostrzykawka')?.reviveAfterS).toBe(4);
  });
});
