import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Group, Mesh, BoxGeometry, MeshBasicMaterial } from 'three';
import en from '../../src/data/i18n/en/bestiary/entries.pl.json';
import enFamilies from '../../src/data/i18n/en/bestiary/families.pl.json';
import enUi from '../../src/data/i18n/en/ui/bestiary.pl.json';
import uiText from '../../src/data/ui/bestiary.pl.json';
import { EventBus } from '../../src/core/events';
import { AchievementTracker } from '../../src/progression/achievementTracker';
import {
  BestiaryTracker,
  bestiaryContent,
  bestiaryRules,
  bestiaryState,
} from '../../src/progression/bestiary';
import {
  bestiaryEntries,
  bestiaryLabels,
  bestiaryName,
  bestiaryNumbers,
  bestiaryRank,
  bestiaryTraits,
  sourcedName,
} from '../../src/progression/bestiaryCatalog';
import { MetaManager } from '../../src/progression/meta';
import { metaStateSchema } from '../../src/progression/metaStateSchema';
import { repairMetaState } from '../../src/progression/metaRepair';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { createMemorySaveStore } from '../../src/core/save';
import { registerMetaCommands } from '../../src/ui/metaCommands';
import { PreviewStage } from '../../src/ui/bestiary/previewStage';

const files = readdirSync('src/data/enemies')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.slice(0, -5));
const PLAYER = 1;

describe('bestiariusz: treść', () => {
  it('każdy plik wroga ma wpis albo stoi na liście pominiętych', () => {
    const listed = bestiaryEntries.map((e) => e.id);
    const hidden = bestiaryContent.hidden.map((e) => e.id);
    expect([...listed, ...hidden].sort()).toEqual([...files].sort());
    expect(listed.filter((id) => hidden.includes(id))).toEqual([]);
  });

  it('wpisy mają znane rodziny i frakcje, a bossowie własną rodzinę', () => {
    const families = bestiaryLabels.families.map((f) => f.id);
    const factions = bestiaryLabels.factions.map((f) => f.id);
    for (const entry of bestiaryEntries) {
      expect(families, entry.id).toContain(entry.family);
      expect(factions, entry.id).toContain(entry.faction);
      expect(entry.family === 'bosses', entry.id).toBe(
        bestiaryRank(entry.id) === 'boss',
      );
    }
    for (const family of families)
      expect(
        bestiaryEntries.some((e) => e.family === family),
        family,
      ).toBe(true);
  });

  it('nazwy biorą się z istniejących źródeł; własne ma tylko wróg bez nich', () => {
    for (const entry of bestiaryEntries) {
      expect(!!sourcedName(entry), entry.id).toBe(entry.name === undefined);
      expect(bestiaryName(entry), entry.id).not.toBe(entry.id);
    }
  });

  it('liczby i cechy pochodzą z danych wroga', () => {
    expect(bestiaryNumbers('gunner')).toEqual({
      health: 45,
      damage: 12,
      speed: 3.4,
    });
    expect(bestiaryNumbers('swarmNest').health).toBeLessThan(42);
    expect(bestiaryTraits('helixGuard')).toContainEqual({
      kind: 'weak',
      key: 'melee',
      value: 1.3,
    });
    expect(bestiaryTraits('spider')).toContainEqual({
      kind: 'resist',
      key: 'body',
      value: 0.6,
    });
    for (const { id } of bestiaryEntries)
      expect(bestiaryNumbers(id).health, id).toBeGreaterThan(0);
  });

  it('angielska nakładka obejmuje wszystkie teksty', () => {
    expect(en.entries.map((e) => e.id)).toEqual(
      bestiaryEntries.map((e) => e.id),
    );
    for (const [index, entry] of bestiaryEntries.entries()) {
      const translated: Record<string, string | undefined> = en.entries[index]!;
      for (const key of ['line', 'counter', 'lore'] as const) {
        expect(translated[key], `${entry.id}.${key}`).toBeTruthy();
        expect(translated[key], `${entry.id}.${key}`).not.toBe(entry[key]);
      }
      expect(!!translated.name, entry.id).toBe(!!entry.name);
    }
    expect(en.hidden.map((e) => e.id)).toEqual(
      bestiaryContent.hidden.map((e) => e.id),
    );
    expect(enFamilies.families.map((f) => f.id)).toEqual(
      bestiaryLabels.families.map((f) => f.id),
    );
    expect(enFamilies.factions.map((f) => f.id)).toEqual(
      bestiaryLabels.factions.map((f) => f.id),
    );
    const keys = (value: object, prefix = ''): string[] =>
      Object.entries(value).flatMap(([key, child]) =>
        typeof child === 'object'
          ? keys(child as object, `${prefix}${key}.`)
          : [prefix + key],
      );
    expect(keys(enUi)).toEqual(keys(uiText));
  });
});

describe('bestiariusz: progi i zliczanie', () => {
  it('odsłania wpis po progach z danych, szybciej dla elity i bossów', () => {
    expect(bestiaryState(undefined, 'normal')).toBe('unknown');
    expect(bestiaryState(0, 'normal')).toBe('met');
    expect(bestiaryState(2, 'normal')).toBe('met');
    expect(bestiaryState(3, 'normal')).toBe('identified');
    expect(bestiaryState(15, 'normal')).toBe('studied');
    for (const rank of ['elite', 'boss'] as const) {
      expect(bestiaryState(0, rank)).toBe('met');
      expect(bestiaryState(1, rank)).toBe('identified');
      expect(bestiaryState(3, rank)).toBe('studied');
    }
    expect(bestiaryRank('kane')).toBe('boss');
    expect(bestiaryRank('executor')).toBe('elite');
    expect(bestiaryRules.studied.normal).toBe(15);
  });

  function fight() {
    const bus = new EventBus();
    const tracker = new BestiaryTracker(bus);
    bus.emit('entity_spawned', { id: PLAYER, kind: 'player' });
    let next = 10;
    const spawn = (enemyId: string) => {
      bus.emit('enemy_spawned', { id: ++next, enemyId });
      return next;
    };
    const kill = (id: number, killer: number | null) =>
      bus.emit('enemy_killed', { id, killer, tags: [] });
    return { bus, tracker, spawn, kill };
  }

  it('liczy zabójstwa gracza i sojusznika, nie wroga ani otoczenia', () => {
    const { tracker, spawn, kill } = fight();
    const [a, b, c, d, other] = [
      spawn('gunner'),
      spawn('gunner'),
      spawn('gunner'),
      spawn('gunner'),
      spawn('chimera'),
    ];
    kill(a!, PLAYER);
    kill(b!, 2);
    kill(c!, other!);
    kill(d!, null);
    expect(tracker.tally).toEqual({ gunner: 2, chimera: 0 });
    // Gniazdo roju ginie bez sprawcy, gdy padnie ostatnia kula.
    kill(spawn('swarmNest'), null);
    spawn('swarmling');
    expect(tracker.tally.swarmNest).toBe(1);
    expect(tracker.tally.swarmling).toBeUndefined();
  });

  it('nie liczy po zakończeniu runu i oddaje przyrosty raz', () => {
    const bus = new EventBus();
    let live = true;
    const tracker = new BestiaryTracker(bus, { active: () => live });
    bus.emit('enemy_spawned', { id: 5, enemyId: 'sniper' });
    live = false;
    bus.emit('enemy_killed', { id: 5, killer: PLAYER, tags: [] });
    expect(tracker.drain()).toEqual({ sniper: 0 });
    expect(tracker.empty).toBe(true);
  });

  it('jedzie z postępem osiągnięć do meta i nie dolicza runu dwa razy', () => {
    const bus = new EventBus();
    const tracker = new AchievementTracker(bus, {
      base: { unlocked: [], counters: {} },
      clock: () => 0,
    });
    expect(tracker.tracked.bestiary).toBeUndefined();
    bus.emit('entity_spawned', { id: PLAYER, kind: 'player' });
    bus.emit('enemy_spawned', { id: 7, enemyId: 'hunter' });
    bus.emit('enemy_killed', { id: 7, killer: PLAYER, tags: [] });
    const achievements = tracker.tracked;
    expect(achievements.bestiary).toEqual({ hunter: 1 });

    const meta = new MetaManager(createStarterMetaState());
    meta.addBestiary({ hunter: 2 });
    const summary = {
      outcome: 'death' as const,
      seed: 's',
      loadoutId: 'classic',
      elapsedS: 1,
      kills: 1,
      roomsCleared: 0,
      elitesCleared: 0,
      layerReached: 1,
      threatLevel: 0,
      implants: [],
      damage: { melee: 0, power: 0, gun: 0, other: 0 },
      achievements,
    };
    meta.applyRun(summary, 'run-1');
    meta.applyRun(summary, 'run-1');
    expect(meta.state.bestiary).toEqual({ hunter: 3 });

    const resumed = new AchievementTracker(new EventBus(), {
      base: { unlocked: [], counters: {} },
      clock: () => 0,
    });
    resumed.restore(achievements);
    expect(resumed.tracked.bestiary).toEqual({ hunter: 1 });
  });
});

describe('bestiariusz: zapis', () => {
  it('stary zapis wczytuje się bez zmian, a popsute pole jest pomijane', () => {
    const old = createStarterMetaState();
    expect(metaStateSchema.parse(old)).toEqual(old);
    expect('bestiary' in metaStateSchema.parse(old)).toBe(false);
    const broken = { ...old, bestiary: { gunner: 'x', hunter: 3 } };
    expect(repairMetaState(broken)!.bestiary).toEqual({ hunter: 3 });
    const saved = { ...old, bestiary: { gunner: 4 } };
    expect(metaStateSchema.parse(saved).bestiary).toEqual({ gunner: 4 });
  });
});

describe('bestiariusz: konsola debug', () => {
  it('odsłania wszystko, jeden wpis i czyści, zapisując meta', async () => {
    const commands = new Map<string, (args: string[]) => string>();
    const store = createMemorySaveStore();
    const manager = new MetaManager(createStarterMetaState());
    const handle = registerMetaCommands(
      {
        register: (name, _help, run) => {
          commands.set(name, run);
          return () => {};
        },
      },
      manager,
      store,
    );
    const run = (...args: string[]) => commands.get('bestiary')!(args);
    run('all');
    expect(Object.keys(manager.state.bestiary!)).toHaveLength(
      bestiaryEntries.length,
    );
    expect(bestiaryState(manager.state.bestiary!.gunner, 'normal')).toBe(
      'studied',
    );
    run('reset');
    expect(manager.state.bestiary).toBeUndefined();
    run('sniper', '4');
    expect(manager.state.bestiary).toEqual({ sniper: 4 });
    expect(run('nikt', '1')).toContain('Użycie');
    await handle.settled();
    expect((await store.loadMeta())?.meta.bestiary).toEqual({ sniper: 4 });
    handle.dispose();
  });
});

describe('bestiariusz: podgląd modelu', () => {
  it('zmiana wroga i zamknięcie zwalniają poprzednie widoki', () => {
    const released: string[] = [];
    const made: Mesh[] = [];
    const stage = new PreviewStage((enemy) => {
      const root = new Group();
      const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
      root.add(mesh);
      made.push(mesh);
      return {
        root,
        render: () => {},
        dispose: () => released.push(enemy.definition.id),
      };
    });
    stage.show('gunner');
    stage.update(0.1);
    const original = made[0]!.material;
    stage.show('sniper', true);
    expect(released).toEqual(['gunner']);
    expect(stage.root.children).toHaveLength(1);
    stage.update(0.1);
    expect(made[1]!.material).not.toBe(original);
    stage.show('swarmNest');
    expect(released).toEqual(['gunner', 'sniper']);
    expect(stage.root.children.length).toBeGreaterThan(1);
    stage.dispose();
    expect(released.filter((id) => id === 'swarmling')).toHaveLength(6);
    expect(stage.root.children).toHaveLength(0);
  });
});
