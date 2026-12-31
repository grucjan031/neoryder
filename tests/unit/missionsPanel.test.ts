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

import { HtmlHubScreens } from '../../src/ui/hubScreens';
import {
  PadNavigation,
  bindKeyboardNavigation,
} from '../../src/ui/padNavigation';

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
  const mission = panel.root.querySelector<HTMLButtonElement>(
    '[data-mission="m01-maszty"]',
  )!;
  expect(panel.root.querySelector('[data-speedrun]')).toBeNull();
  mission.click();
  const race = panel.root.querySelector<HTMLButtonElement>(
    '[data-speedrun="m01-maszty"]',
  )!;
  const tile = panel.root.querySelector(
    '.mission-card[data-selection="m01-maszty"]',
  )!;
  expect(tile.contains(race)).toBe(true);
  expect(mission.contains(race)).toBe(false);
  expect(race.closest('[hidden]')).toBeNull();
  expect(
    panel.root.querySelector('[data-speedrun="m02-punkt-kontrolny"]'),
  ).toBeNull();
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
    expect(reward.hidden).toBe(false);
    expect(
      panel.root.querySelector('.mission-card')?.getAttribute('data-selection'),
    ).toBe('m01-maszty');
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
  panel.root
    .querySelector<HTMLButtonElement>('[data-mission=regular]')!
    .click();
  expect(panel.root.querySelector('h2')!.textContent).toBe(
    text.missions.sector.name,
  );
  expect(
    panel.root.querySelector('.missions-panel__sector-text')?.textContent,
  ).toBe(text.missions.sector.description);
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
  panel.root
    .querySelector<HTMLButtonElement>('[data-mission=regular]')!
    .click();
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
    const shortcut = panel.root.querySelector<HTMLButtonElement>(
      `[data-mode=${mode}]`,
    )!;
    const start = panel.root.querySelector<HTMLButtonElement>(
      '[data-action=start-run]',
    )!;
    expect(shortcut.hidden).toBe(false);
    expect(shortcut.getAttribute('aria-disabled')).toBe('true');
    shortcut.click();
    panel.refresh();
    const card = panel.root.querySelector<HTMLElement>('.mission-card')!;
    expect(card.dataset.selection).toBe(mode);
    expect(card.dataset.state).toBe('locked');
    expect(card.querySelector('.mission-card__state')?.textContent).toBe(
      'Dostępne wkrótce',
    );
    expect(start.getAttribute('aria-disabled')).toBe('true');
    expect(start.textContent).toBe('Dostępne wkrótce');
    start.click();
    expect(navigate).not.toHaveBeenCalled();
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

it('zaczyna od najnowszej dostępnej misji i zachowuje wybór po odświeżeniu', () => {
  const { panel } = setup(2, 2, ['m01-maszty']);
  const root = panel.root;
  expect(root.querySelectorAll('.mission-card')).toHaveLength(1);
  const card = root.querySelector('.mission-card')!;
  expect(card.getAttribute('data-selection')).toBe('m02-punkt-kontrolny');
  expect(card.textContent).toContain('Misja 02');
  expect(card.textContent).toContain('Otwórz rygiel pierwszej celi');
  expect(card.textContent).toContain('Wybrany poziom: 2');
  expect(card.textContent).toContain('Nagroda za pierwsze ukończenie');
  expect(root.querySelector('.missions-panel__count')!.textContent).toContain(
    '1 / 20',
  );
  panel.cycleTab!(-1);
  panel.refresh();
  expect(card.getAttribute('data-selection')).toBe('m01-maszty');
  expect(card.getAttribute('data-state')).toBe('completed');
  expect(
    root
      .querySelector('[data-mission=m01-maszty]')
      ?.getAttribute('aria-pressed'),
  ).toBe('true');
});

it('pokazuje wymaganie blokady, uniemożliwia start i wraca z odprawy z zachowanym seedem', () => {
  const { panel, navigate } = setup();
  const { root } = panel;
  const start = root.querySelector<HTMLButtonElement>(
    '[data-action=start-run]',
  )!;
  const seed = root.querySelector('input')!;
  seed.value = 'ad';
  const press = (target: HTMLElement, key: string) =>
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  seed.focus();
  press(seed, 'd');
  press(seed, 'ArrowRight');
  panel.cycleTab!(1);
  expect(root.querySelector('h2')?.textContent).toBe('Maszty');
  start.focus();
  press(start, 'd');
  expect(root.querySelector('.mission-card__state')?.textContent).toContain(
    'Wymagane misje: Maszty',
  );
  expect(start.getAttribute('aria-disabled')).toBe('true');
  start.click();
  expect(navigate).not.toHaveBeenCalled();
  expect(
    root.querySelector<HTMLElement>('[data-mission-briefing]')!.hidden,
  ).toBe(true);
  press(root, 'ArrowLeft');
  start.click();
  expect(start.textContent).toBe('Rozpocznij misję');
  press(root, 'd');
  panel.cycleTab!(1);
  root.querySelector<HTMLButtonElement>('[data-pad-back]')!.click();
  expect(root.querySelector('h2')!.textContent).toBe('Maszty');
  expect(document.activeElement).toBe(start);
  expect(seed.value).toBe('ad');
});

it('warunek rewanży wybiera się strzałkami i trafia do adresu próby', () => {
  const { manager, navigate, panel } = setup();
  Reflect.get(manager, 'current').achievements.unlocked.push(
    'pierwsze-zwyciestwo',
  );
  Reflect.get(manager, 'current').rematchConditions = ['adrenaline'];
  panel.refresh();
  const { root } = panel;
  const card = root.querySelector<HTMLElement>('.mission-card')!;
  root
    .querySelector('.missions-panel__stage')!
    .dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
  const picker = root.querySelector<HTMLElement>('.missions-panel__condition')!;
  const start = root.querySelector<HTMLButtonElement>(
    '.missions-panel__start',
  )!;
  expect(picker.closest('[hidden]')).toBeNull();
  expect(picker.getAttribute('aria-valuetext')).toBe('Bez warunku');
  expect(card.textContent).toContain('Polecany poziom postaci: 20');
  start.click();
  expect(navigate).toHaveBeenLastCalledWith('?scene=rematch&tier=1');
  const right = () =>
    picker.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowRight',
        bubbles: true,
        cancelable: true,
      }),
    );
  right();
  // Strzałki na przełączniku nie przewijają karuzeli misji.
  expect(card.dataset.selection).toBe('rematch');
  expect(picker.getAttribute('aria-valuetext')).toBe('Adrenalina ✓');
  expect(card.textContent).toContain('ukończone 1/8');
  expect(card.textContent).toContain('Już ukończone.');
  expect(card.textContent).toContain('Polecany poziom postaci: 20');
  expect(card.textContent).not.toContain('Nagroda za pierwsze ukończenie');
  right();
  expect(picker.getAttribute('aria-valuetext')).toBe('Kolosy');
  start.click();
  expect(navigate).toHaveBeenLastCalledWith(
    '?scene=rematch&tier=1&condition=colossi',
  );
});

it('kółko, strzałki i A/D przechodzą przez koniec listy bez uruchamiania scen', () => {
  const { panel, navigate } = setup();
  const { root } = panel;
  const stage = root.querySelector<HTMLElement>('.missions-panel__stage')!;
  const card = stage.querySelector<HTMLElement>('.mission-card')!;
  stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
  expect(card.dataset.selection).toBe('rematch');
  stage.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
  );
  expect(card.dataset.selection).toBe('m01-maszty');
  stage.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'A', bubbles: true }),
  );
  expect(card.dataset.selection).toBe('rematch');
  stage
    .querySelectorAll('button.missions-panel__peek')[1]!
    .dispatchEvent(new MouseEvent('click'));
  expect(card.dataset.selection).toBe('m01-maszty');
  expect(navigate).not.toHaveBeenCalled();
});

it('przesunięcie palcem działa tylko w poziomie, anulowany gest nie zmienia misji', () => {
  const { panel } = setup();
  const stage = panel.root.querySelector<HTMLElement>(
    '.missions-panel__stage',
  )!;
  const swipe = (x: number, y: number, cancel = false) => {
    const send = (type: string, clientX: number, clientY: number) =>
      stage.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          isPrimary: true,
          pointerType: 'touch',
          clientX,
          clientY,
        }),
      );
    send('pointerdown', 200, 100);
    if (cancel) send('pointercancel', 100, 100);
    send('pointerup', x, y);
  };
  swipe(100, 100, true);
  swipe(120, 250);
  swipe(195, 100);
  expect(stage.querySelector('h2')?.textContent).toBe('Maszty');
  swipe(100, 112);
  expect(stage.querySelector('h2')?.textContent).toBe('Punkt kontrolny');
  swipe(300, 112);
  expect(stage.querySelector('h2')?.textContent).toBe('Maszty');
});

it('przełącznik na niskim ekranie pokazuje bieżący poziom i zwija ustawienia po zmianie karty', async () => {
  const { panel, level } = setup(2);
  const toggle = panel.root.querySelector<HTMLButtonElement>(
    '.missions-panel__threat-toggle',
  )!;
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
  const options = document.getElementById(
    toggle.getAttribute('aria-controls')!,
  );
  expect(options?.contains(level(2))).toBe(true);
  toggle.click();
  expect(toggle.getAttribute('aria-expanded')).toBe('true');
  level(2).click();
  await Promise.resolve();
  expect(toggle.textContent).toContain(threatLevels[2]!.name);
  panel.cycleTab!(1);
  expect(toggle.getAttribute('aria-expanded')).toBe('false');
});

it('kafelki zagrożenia są przyciskami z pełną nazwą dla czytników', () => {
  const { panel, level } = setup(3, 1);
  expect(level(1).getAttribute('aria-pressed')).toBe('true');
  expect(level(3).textContent).toContain(threatLevels[3]!.name);
  expect(
    panel.root.querySelector('.missions-panel__caption')!.textContent,
  ).toBe(`Wybrany poziom: 1 · ${threatLevels[1]!.name}`);
});

it('pad zmienia kartę krzyżakiem i bumperami, A otwiera odprawę, B wraca na kartę', () => {
  const state = createStarterMetaState();
  state.campaign.completed = ['m01-maszty'];
  const screens = new HtmlHubScreens(document.body, {
    host: {
      manager: new MetaManager(state),
      save: vi.fn(async () => {}),
      navigate: vi.fn(),
    },
    panels: { missions: createMissionsPanel },
  });
  const unbind = bindKeyboardNavigation(document);
  const close = vi.fn();
  const pad = new PadNavigation();
  const press = (button: number) => {
    pad.update(
      {
        pad: {
          id: 'Xbox',
          buttons: [],
          axes: [],
          index: 0,
          connected: true,
          mapping: 'standard',
          timestamp: 0,
        },
        layout: 'xbox',
        buttons: new Set([button]),
        pressed: new Set([button]),
        move: { x: 0, y: 0 },
        look: { x: 0, y: 0 },
        active: true,
      },
      1 / 60,
    );
  };
  try {
    screens.show('missions', { close });
    const card = document.querySelector<HTMLElement>('.mission-card')!;
    expect(document.activeElement?.getAttribute('data-mission')).toBe(
      'm02-punkt-kontrolny',
    );
    press(15);
    expect(card.dataset.state).toBe('locked');
    press(14);
    expect(card.dataset.selection).toBe('m02-punkt-kontrolny');
    expect(document.activeElement?.getAttribute('data-action')).toBe(
      'start-run',
    );
    press(4);
    expect(card.dataset.selection).toBe('m01-maszty');
    press(5);
    expect(card.dataset.selection).toBe('m02-punkt-kontrolny');
    press(4);
    expect(card.dataset.selection).toBe('m01-maszty');
    press(0);
    const briefing = card.querySelector<HTMLElement>(
      '[data-mission-briefing]',
    )!;
    expect(briefing.hidden).toBe(false);
    press(1);
    expect(briefing.hidden).toBe(true);
    expect(close).not.toHaveBeenCalled();
    expect(document.activeElement?.getAttribute('data-action')).toBe(
      'start-run',
    );
  } finally {
    unbind();
    screens.dispose();
  }
});

it('dodaje przyjęte zlecenie bez zmiany wyboru ani licznika fabuły', () => {
  const { panel, manager, navigate } = setup(0, 0, ['m03-list-przewozowy']);
  const { root } = panel;
  const marker = root.querySelector<HTMLButtonElement>(
    '[data-mission=z01-lewy-prad]',
  )!;
  expect(marker.hidden).toBe(true);
  manager.acceptContract('iga', new Set(manager.state.campaign.completed));
  panel.refresh();
  expect(marker.hidden).toBe(false);
  expect(
    root.querySelector('.mission-card')?.getAttribute('data-selection'),
  ).toBe('m04-ladunek-klasy-k');
  marker.click();
  expect(root.querySelector('h2')?.textContent).toBe('Lewy prąd');
  expect(root.querySelector('.missions-panel__count')!.textContent).toContain(
    '1 / 20',
  );
  const start = root.querySelector<HTMLButtonElement>(
    '[data-action=start-run]',
  )!;
  start.click();
  start.click();
  expect(new URLSearchParams(navigate.mock.calls[0]![0]).get('mission')).toBe(
    'z01-lewy-prad',
  );
});

it('po finale kampanii Freeplay i tydzień pozostają zablokowane', () => {
  const { panel, navigate } = setup(0, 0, ['m20-cisza']);
  const { root } = panel;
  const start = root.querySelector<HTMLButtonElement>(
    '[data-action=start-run]',
  )!;
  root.querySelector<HTMLInputElement>('input')!.value = ' test ';
  root.querySelector<HTMLButtonElement>('[data-mode=freeplay]')!.click();
  expect(navigate).not.toHaveBeenCalled();
  start.click();
  expect(navigate).not.toHaveBeenCalled();
  root.querySelector<HTMLButtonElement>('[data-mode=weekly]')!.click();
  expect(root.querySelector('.mission-card')?.textContent).toContain(
    'Przetrwaj',
  );
  start.click();
  expect(navigate).not.toHaveBeenCalled();
});
