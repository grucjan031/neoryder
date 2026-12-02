// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import trophyData from '../../src/data/hub/trophies.json';
import hideout from '../../src/data/hub/hideout.json';
import { defaultMetaRules } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { speedrun } from '../../src/world/speedrun';
import { missionCatalog } from '../../src/world/missionCatalog';
import {
  evaluateTrophies,
  loadTrophies,
  trophyDebug,
  trophyStatus,
} from '../../src/world/hubTrophies';
import { createTrophiesPanel } from '../../src/ui/hub/trophiesPanel';

const data = loadTrophies(trophyData);
const fresh = () => ({
  state: createStarterMetaState(defaultMetaRules.progression.starter),
});
const byId = (id: string) => data.trophies.find((t) => t.id === id)!;

afterEach(() => {
  trophyDebug.unlockAll = false;
  document.body.replaceChildren();
});

describe('schemat danych pamiątek', () => {
  it('dane są poprawne, a każdy warunek wskazuje istniejącą misję właściwego rodzaju', () => {
    for (const { unlock, id } of data.trophies) {
      const mission = missionCatalog.get(unlock.id);
      expect(mission, id).toBeDefined();
      if (unlock.type === 'sideMission') expect(mission!.kind, id).toBe('side');
      else expect(mission!.kind, id).not.toBe('side');
      if (unlock.type === 'speedrunMedal')
        expect(speedrun.missions[unlock.id], id).toBeDefined();
    }
  });

  it('odrzuca powtórzone id, nieznany typ, zły tier i niezgodną kategorię', () => {
    const base = structuredClone(trophyData);
    const bad = (mutate: (d: typeof base) => void) => {
      const copy = structuredClone(base);
      mutate(copy);
      return () => loadTrophies(copy);
    };
    expect(bad((d) => void (d.trophies[1]!.id = d.trophies[0]!.id))).toThrow(
      /Powtórzona/,
    );
    expect(
      bad(
        (d) =>
          void ((d.trophies[0] as { unlock: unknown }).unlock = {
            type: 'x',
            id: 'a',
          }),
      ),
    ).toThrow();
    expect(
      bad(
        (d) =>
          void ((d.trophies[0] as { unlock: unknown }).unlock = {
            type: 'speedrunMedal',
            id: 'm01-maszty',
            tier: 'platinum',
          }),
      ),
    ).toThrow();
    expect(bad((d) => void (d.trophies[0]!.category = 'side'))).toThrow(
      /Kategoria/,
    );
    expect(bad((d) => void (d.trophies[0]!.title = ' '))).toThrow();
  });

  it('nowa pamiątka to tylko nowy wpis danych', () => {
    const extended = structuredClone(trophyData);
    extended.trophies.push({
      id: 'boss_extra',
      category: 'boss',
      title: 'Test',
      description: 'Test',
      unlock: { type: 'mission', id: 'm01-maszty' },
    } as (typeof extended.trophies)[number]);
    const meta = fresh();
    meta.state.campaign.completed.push('m01-maszty');
    const statuses = evaluateTrophies(
      loadTrophies(extended).trophies,
      meta.state,
    );
    expect(statuses.find((s) => s.def.id === 'boss_extra')!.earned).toBe(true);
  });
});

describe('odblokowanie ze stanu zapisu', () => {
  it('świeży zapis nie ma żadnej pamiątki', () => {
    const statuses = evaluateTrophies(data.trophies, fresh().state);
    expect(statuses.every((s) => !s.earned)).toBe(true);
  });

  it('boss: ukończona misja z walką z bossem', () => {
    const meta = fresh();
    expect(trophyStatus(byId('boss_lind'), meta.state).earned).toBe(false);
    meta.state.campaign.completed.push('m13-kamerton');
    expect(trophyStatus(byId('boss_lind'), meta.state).earned).toBe(true);
    expect(trophyStatus(byId('boss_brandt'), meta.state).earned).toBe(false);
  });

  it('zlecenie poboczne: tylko z sideMissions.completed, nie z kampanii', () => {
    const meta = fresh();
    meta.state.campaign.completed.push('z01-lewy-prad');
    expect(trophyStatus(byId('side_z01'), meta.state).earned).toBe(false);
    meta.state.sideMissions = { accepted: [], completed: ['z01-lewy-prad'] };
    expect(trophyStatus(byId('side_z01'), meta.state).earned).toBe(true);
  });

  it('medal: stopień pokazuje najwyższy zdobyty, a tier ustala próg', () => {
    const meta = fresh();
    const entry = (medal: 'gold' | 'silver' | 'bronze' | null) => ({
      bestS: 100,
      medal,
      history: [],
    });
    expect(trophyStatus(byId('medal_m06'), meta.state)).toMatchObject({
      earned: false,
      medal: null,
    });
    meta.state.speedrun['m06-odlewnia'] = entry('silver');
    expect(trophyStatus(byId('medal_m06'), meta.state)).toMatchObject({
      earned: true,
      medal: 'silver',
    });
    meta.state.speedrun['m06-odlewnia'] = entry('gold');
    expect(trophyStatus(byId('medal_m06'), meta.state).medal).toBe('gold');
    meta.state.speedrun['m06-odlewnia'] = entry(null);
    expect(trophyStatus(byId('medal_m06'), meta.state).earned).toBe(false);
    const goldOnly = {
      ...byId('medal_m06'),
      unlock: {
        type: 'speedrunMedal' as const,
        id: 'm06-odlewnia',
        tier: 'gold' as const,
      },
    };
    meta.state.speedrun['m06-odlewnia'] = entry('silver');
    expect(trophyStatus(goldOnly, meta.state).earned).toBe(false);
  });

  it('flaga debug odblokowuje wszystko bez zmiany zapisu', () => {
    const meta = fresh();
    trophyDebug.unlockAll = true;
    const statuses = evaluateTrophies(data.trophies, meta.state);
    expect(statuses.every((s) => s.earned)).toBe(true);
    expect(meta.state.campaign.completed).toEqual([]);
  });
});

describe('panel ściany trofeów', () => {
  it('zdobyte pokazują nazwę, zablokowane „???” bez ujawniania tytułu', () => {
    const meta = fresh();
    meta.state.campaign.completed.push('m13-kamerton');
    const panel = createTrophiesPanel({ manager: meta });
    document.body.append(panel.root);
    const lind = panel.root.querySelector('[data-id="boss_lind"]')!;
    expect(lind.getAttribute('data-state')).toBe('earned');
    expect(lind.textContent).toContain('dr Agata Lind');
    const brandt = panel.root.querySelector('[data-id="boss_brandt"]')!;
    expect(brandt.getAttribute('data-state')).toBe('locked');
    expect(brandt.textContent).toContain('???');
    expect(brandt.textContent).not.toContain('Brandt');
    expect(panel.root.querySelector('[role="status"]')!.textContent).toBe(
      `Zdobyte: 1 z ${data.trophies.length}`,
    );
  });

  it('refresh po zmianie zapisu i fladze debug odświeża widok', () => {
    const meta = fresh();
    const panel = createTrophiesPanel({ manager: meta });
    document.body.append(panel.root);
    meta.state.speedrun['m01-maszty'] = {
      bestS: 1,
      medal: 'bronze',
      history: [],
    };
    panel.refresh();
    const medal = panel.root.querySelector('[data-id="medal_m01"]')!;
    expect(medal.getAttribute('data-medal')).toBe('bronze');
    expect(medal.textContent).toContain('Brąz');
    trophyDebug.unlockAll = true;
    panel.refresh();
    expect(panel.root.querySelectorAll('[data-state="locked"]').length).toBe(0);
    panel.dispose();
    expect(panel.root.isConnected).toBe(false);
  });
});

it('układ kryjówki ma stację trofeów z etykietą', () => {
  const station = hideout.stations.find((s) => s.id === 'trophies');
  expect(station?.label).toBe('TROFEA');
});
