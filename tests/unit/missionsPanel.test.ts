// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { threatLevels } from '../../src/progression/threatSchema';
import { createMissionsPanel } from '../../src/ui/hub/missionsPanel';
import type { HubPanel } from '../../src/ui/hub/hubPanel';
import { missionDefinitions } from '../../src/world/missions';
import text from '../../src/data/ui/missions.pl.json';

const active: HubPanel[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  active.splice(0).forEach((panel) => panel.dispose());
  document.body.replaceChildren();
});

function setup(max = 0, selected = 0, completed: string[] = []) {
  const state = createStarterMetaState();
  state.campaign.completed = completed;
  const manager = new MetaManager(state, new EventBus());
  manager.debugSetThreatMax(max);
  if (selected > 0) manager.selectThreat(selected);
  const save = vi.fn(async () => {});
  const navigate = vi.fn();
  const close = vi.fn();
  const panel = createMissionsPanel({ manager, save, navigate, close });
  document.body.append(panel.root);
  active.push(panel);
  const level = (n: number) =>
    panel.root.querySelector<HTMLButtonElement>(`[data-level="${n}"]`)!;
  return { manager, save, navigate, panel, level };
}

it('umieszcza akcję Na czas i odznakę rekordu w tym samym kafelku co misję', () => {
  const { manager, navigate, panel } = setup(0, 0, ['m01-maszty']);
  const mission = panel.root.querySelector('[data-mission="m01-maszty"]')!;
  const race = panel.root.querySelector<HTMLButtonElement>(
    '[data-speedrun="m01-maszty"]',
  )!;
  const tile = mission.closest('.mission-tile')!;
  expect(tile.contains(race)).toBe(true);
  expect(mission.contains(race)).toBe(false);
  expect(race.closest('[hidden]')).toBeNull();
  expect(
    panel.root
      .querySelector('[data-speedrun="m02-punkt-kontrolny"]')
      ?.closest('[hidden]'),
  ).not.toBeNull();
  expect(race.textContent).toBe('Na czas');
  manager.recordSpeedrun('m01-maszty', 73.2, '2026-01-01');
  panel.refresh();
  expect(race.textContent).toContain('1:13.2');
  expect(race.querySelector('[data-medal="gold"]')?.textContent).toBe('Złoto');
  race.click();
  expect(navigate).toHaveBeenCalledWith(
    '?scene=mission&mission=m01-maszty&speedrun=1',
  );
});

it('blokada pokazuje tytuł wymaganej misji (bez numeracji), a nieznany wymóg zachowuje id', () => {
  const original = missionDefinitions.get('m01-maszty')!;
  const required = [...missionDefinitions.values()].find(
    (m) => m.id !== original.id,
  )!;
  const get = missionDefinitions.get.bind(missionDefinitions);
  vi.spyOn(missionDefinitions, 'values').mockImplementation(() =>
    [{ ...original, requires: [required.id, 'missing-definition'] }].values(),
  );
  vi.spyOn(missionDefinitions, 'get').mockImplementation(get);
  const { panel } = setup();
  const button = panel.root.querySelector<HTMLButtonElement>(
    '[data-mission="m01-maszty"]',
  )!;
  expect(button.getAttribute('aria-disabled')).toBe('true');
  expect(button.textContent).toContain(
    `Wymagane misje: ${required.title}, missing-definition`,
  );
  expect(button.textContent).not.toContain('01 ·');
  expect(button.textContent).not.toContain(required.id);
});

it.each([0, 1, 2, 5, 12, 22, 123])(
  'nagroda pierwszego ukończenia: %i NOX',
  (data) => {
    const original = missionDefinitions.get('m01-maszty')!;
    vi.spyOn(missionDefinitions, 'values').mockImplementation(() =>
      [{ ...original, rewards: { firstClear: { data } } }].values(),
    );
    HTMLElement.prototype.scrollIntoView ??= () => {};
    const { panel } = setup();
    panel.root
      .querySelector<HTMLButtonElement>('[data-mission="m01-maszty"]')!
      .click();
    const reward = panel.root.querySelector<HTMLElement>('[data-first-clear]')!;
    expect(reward.hidden).toBe(false);
    expect(reward.textContent).toBe(
      `Nagroda za pierwsze ukończenie: +${data} NOX`,
    );
    panel.root
      .querySelector<HTMLButtonElement>('[data-mission-briefing] > button')!
      .click();
    expect(reward.hidden).toBe(true);
  },
);

it('ukrywa nagłówek poziomów po wyborze misji i przywraca po powrocie', () => {
  HTMLElement.prototype.scrollIntoView ??= () => {};
  const { panel } = setup();
  const heading = [...panel.root.querySelectorAll('h3')].find(
    (node) => node.textContent === text.missions.threat.heading,
  )!;
  expect(heading.hidden).toBe(false);
  panel.root
    .querySelector<HTMLButtonElement>('[data-mission="m01-maszty"]')!
    .click();
  expect(heading.hidden).toBe(true);
  panel.root
    .querySelector<HTMLButtonElement>('[data-mission-briefing] > button')!
    .click();
  expect(heading.hidden).toBe(false);
});

it('ukończona misja pokazuje odebraną nagrodę', () => {
  HTMLElement.prototype.scrollIntoView ??= () => {};
  const { panel } = setup(0, 0, ['m01-maszty']);
  panel.root
    .querySelector<HTMLButtonElement>('[data-mission="m01-maszty"]')!
    .click();
  expect(panel.root.querySelector('[data-first-clear]')!.textContent).toBe(
    text.missions.firstClear.claimed.replace('{percent}', '25'),
  );
});

it('pokazuje kartę runu bez wyboru dzielnicy i poziomy 0..ostatni z nazwami', () => {
  const { panel, level } = setup();
  expect(panel.root.textContent).toContain(text.missions.sector.name);
  expect(panel.root.textContent).not.toContain('Dzielnica');
  expect(panel.root.querySelectorAll('[data-level]')).toHaveLength(
    threatLevels.length,
  );
  expect(level(0).textContent).toContain('Poziom 0');
  expect(level(0).textContent).toContain(threatLevels[0]!.name);
});

it('poziomy powyżej max są nieaktywne z podpowiedzią, a kliknięcie nic nie zmienia ani nie zapisuje', async () => {
  const { manager, save, level } = setup(2);
  expect(level(2).getAttribute('aria-disabled')).toBe('false');
  expect(level(3).getAttribute('aria-disabled')).toBe('true');
  expect(level(3).textContent).toContain(
    'Wygraj na poziomie 2, aby odblokować',
  );
  expect(level(5).textContent).toContain(
    'Wygraj na poziomie 4, aby odblokować',
  );
  level(3).click();
  await Promise.resolve();
  expect(manager.state.threat.selected).toBe(0);
  expect(save).not.toHaveBeenCalled();
});

it('wybór dostępnego poziomu zapisuje threat.selected, zapisuje meta i odświeża opis', async () => {
  const { manager, save, panel, level } = setup(2);
  level(2).click();
  await vi.waitFor(() => expect(save).toHaveBeenCalledOnce());
  expect(manager.state.threat.selected).toBe(2);
  const details = panel.root.querySelector('.missions-panel__details')!;
  const threat = threatLevels[2]!;
  expect(details.textContent).toContain(
    `Wrogowie +${Math.round(threat.enemyHealth * 100)}% zdrowia, +${Math.round(threat.enemyDamage * 100)}% obrażeń, +${Math.round((threat.budgetMult - 1) * 100)}% liczebności`,
  );
  expect(details.textContent).toContain(
    `Nagrody +${Math.round((threat.rewardMult - 1) * 100)}%`,
  );
  expect(details.textContent).toContain(
    `+${threat.victoryData} NOX za zwycięstwo`,
  );
  await vi.waitFor(() =>
    expect(level(2).getAttribute('aria-pressed')).toBe('true'),
  );
  expect(level(0).getAttribute('aria-pressed')).toBe('false');
});

it('poziom 0 nie ma modyfikatorów, poziom zalecany (max) jest oznaczony', () => {
  const { panel, level } = setup(3);
  expect(
    panel.root.querySelector('.missions-panel__details')!.textContent,
  ).toContain('Bez modyfikatorów wrogów');
  expect(level(3).textContent).toContain('zalecany');
  expect(level(2).textContent).not.toContain('zalecany');
});

it('Rozpocznij run nawiguje na run z ekwipunkiem meta i seedem z pola lub losowym', () => {
  const { panel, navigate } = setup();
  const start = panel.root.querySelector<HTMLButtonElement>(
    '[data-action=start-run]',
  )!;
  const input = panel.root.querySelector<HTMLInputElement>('input')!;
  input.value = '  mój seed ';
  start.click();
  const first = new URLSearchParams(
    (navigate.mock.calls[0]![0] as string).slice(1),
  );
  expect(first.get('scene')).toBe('run');
  expect(first.get('loadout')).toBe('meta');
  expect(first.get('seed')).toBe('mój seed');
  expect(first.has('randomSeed')).toBe(false);
  input.value = '';
  start.click();
  const second = new URLSearchParams(
    (navigate.mock.calls[1]![0] as string).slice(1),
  );
  expect(second.get('seed')).toMatch(/^[0-9a-f]+(-[0-9a-f]+){3}$/);
  expect(second.get('randomSeed')).toBe('1');
});

it.each(['freeplay', 'weekly', 'conquest', 'assault', 'heist'])(
  'tryb %s jest zablokowany z napisem „Dostępne wkrótce”',
  (mode) => {
    const { panel, navigate } = setup();
    const tile = panel.root.querySelector<HTMLButtonElement>(
      `[data-mode=${mode}]`,
    )!;
    expect(tile.getAttribute('aria-disabled')).toBe('true');
    expect(tile.querySelector('.mission-card__state')!.textContent).toBe(
      'Dostępne wkrótce',
    );
    tile.click();
    expect(navigate).not.toHaveBeenCalled();
    panel.refresh();
    expect(tile.querySelector('.mission-card__state')!.textContent).toBe(
      'Dostępne wkrótce',
    );
    // Kliknięcie zablokowanego kafelka nie zmienia wyboru: startuje zwykły run.
    panel.root
      .querySelector<HTMLButtonElement>('[data-action=start-run]')!
      .click();
    expect(navigate.mock.calls[0]![0]).not.toContain('mode=');
  },
);

it('refresh czyta stan meta, a błąd zapisu trafia do statusu', async () => {
  const { manager, panel, level, save } = setup(3);
  manager.selectThreat(1);
  panel.refresh();
  expect(level(1).getAttribute('aria-pressed')).toBe('true');
  save.mockRejectedValueOnce(new Error('dysk pełny'));
  level(2).click();
  await vi.waitFor(() =>
    expect(panel.root.querySelector('[role=status]')!.textContent).toBe(
      'dysk pełny',
    ),
  );
});

it('dispose usuwa panel z DOM', () => {
  const { panel } = setup();
  panel.dispose();
  expect(document.querySelector('.missions-panel')).toBeNull();
});

it('odprawa misji ukrywa nagłówek Poziomu zagrożenia i listę, a Wstecz je przywraca', () => {
  Element.prototype.scrollIntoView = vi.fn();
  const { panel } = setup();
  const heading = [...panel.root.querySelectorAll('h3')].find(
    (node) => node.textContent === text.missions.threat.heading,
  )!;
  const list = panel.root.querySelector<HTMLElement>(
    '.missions-panel__levels',
  )!;
  const mission = [
    ...panel.root.querySelectorAll<HTMLButtonElement>('[data-mission]'),
  ].find(
    (button) =>
      button.dataset.mission !== 'regular' &&
      button.getAttribute('aria-disabled') !== 'true',
  )!;
  mission.click();
  const briefing = panel.root.querySelector<HTMLElement>(
    '[data-mission-briefing]',
  )!;
  expect(briefing.hidden).toBe(false);
  expect(heading.textContent).toContain('Poziom zagrożenia');
  expect(heading.hidden).toBe(true);
  expect(list.hidden).toBe(true);
  const dialogue = briefing.querySelector<HTMLElement>(
    '.mission-dialogue-player',
  )!;
  const briefingHeading = briefing.querySelector<HTMLElement>('h3')!;
  expect(briefingHeading.hidden).toBe(!dialogue.hidden);
  [...briefing.querySelectorAll('button')]
    .find((button) => button.textContent === 'Wróć do tablicy')
    ?.click();
  expect(heading.hidden).toBe(false);
  expect(list.hidden).toBe(false);
});

it('karty są pogrupowane: Fabuła, Tryby, Run; typ i zagrożenie widać na karcie', () => {
  const { panel } = setup(2, 2);
  const groups = [
    ...panel.root.querySelectorAll(
      '.missions-panel__group:not([hidden]) > .missions-panel__group-title',
    ),
  ].map((node) => node.textContent);
  expect(groups).toEqual(['Fabuła', 'Tryby', 'Run']);
  const story = panel.root.querySelector<HTMLElement>(
    '[data-mission="m01-maszty"]',
  )!;
  expect(story.textContent).toContain('Misja');
  expect(story.textContent).toContain('Zagrożenie 2');
  expect(story.textContent).toContain('Nagroda: +');
  expect(
    panel.root.querySelector('[data-mode="heist"]')!.textContent,
  ).toContain('Tryb areny');
});

it('zablokowana karta nie otwiera odprawy; dostępna zaznacza się i otwiera', () => {
  Element.prototype.scrollIntoView = vi.fn();
  const { panel } = setup();
  const locked = panel.root.querySelector<HTMLButtonElement>(
    '[data-mission="m03-list-przewozowy"]',
  )!;
  locked.click();
  expect(
    panel.root.querySelector<HTMLElement>('[data-mission-briefing]')!.hidden,
  ).toBe(true);
  const regular = panel.root.querySelector<HTMLElement>(
    '[data-mission="regular"]',
  )!;
  expect(regular.getAttribute('aria-pressed')).toBe('true');
  const open = panel.root.querySelector<HTMLButtonElement>(
    '[data-mission="m01-maszty"]',
  )!;
  open.click();
  expect(open.getAttribute('aria-pressed')).toBe('true');
  expect(regular.getAttribute('aria-pressed')).toBe('false');
  expect(
    panel.root.querySelector('[data-action=start-run]')!.textContent,
  ).toContain('Rozpocznij misję');
});

it('kafelki zagrożenia są przyciskami z pełną nazwą dla czytników', () => {
  const { panel, level } = setup(3, 1);
  expect(level(1).getAttribute('aria-pressed')).toBe('true');
  expect(level(3).textContent).toContain(threatLevels[3]!.name);
  expect(
    panel.root.querySelector('.missions-panel__caption')!.textContent,
  ).toBe(`Wybrany poziom: 1 · ${threatLevels[1]!.name}`);
});
