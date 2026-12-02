// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { Scene } from 'three';
import { EventBus } from '../../src/core/events';
import { GameLoop, SIM_DT } from '../../src/core/loop';
import { Rng } from '../../src/core/rng';
import {
  createMemorySaveStore,
  loadSettings,
  saveSettings,
} from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { MissionScene } from '../../src/scenes/mission';
import { CommandRegistry } from '../../src/ui/debugCommands';
import { SpeedrunClock } from '../../src/ui/hudSpeedrun';
import { medalBadge, showRaceSummary } from '../../src/ui/speedrunSummary';

HTMLDialogElement.prototype.showModal ??= function () {
  this.open = true;
};

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
  localStorage.clear();
});

it.each([
  ['gold', 'Złoto'],
  ['silver', 'Srebro'],
  ['bronze', 'Brąz'],
  [null, 'Bez medalu'],
] as const)('renderuje odznakę %s z etykietą %s', (medal, label) => {
  const badge = medalBadge(medal);
  expect(badge.dataset.medal).toBe(medal ?? 'none');
  expect(badge.textContent).toBe(label);
});

it('zegar pokazuje budżet do złota do granicy włącznie', () => {
  const clock = new SpeedrunClock(150);
  expect(clock.root.textContent).toContain('Do złota 2:30');
  clock.update(44.2);
  expect(clock.root.textContent).toContain('0:44.2Do złota 1:46');
  clock.update(150);
  expect(clock.root.textContent).toContain('Do złota 0:00');
  clock.update(150.01);
  expect(
    clock.root.querySelector('.mission-race__target--passed')?.textContent,
  ).toBe('Próg złota przekroczony');
});

it.each([
  [89, null, false, 'Pierwszy rekord', false],
  [89, 90, false, 'Różnica do rekordu · −0:01.0', true],
  [91, 90, false, 'Różnica do rekordu · +0:01.0', false],
  [90, 90, false, 'Różnica do rekordu · 0:00.0', false],
  [20, 90, true, 'Próba nieudana.', false],
] as const)(
  'wynik %ss przy rekordzie %s i porażce %s',
  (s, previousS, failed, label, better) => {
    const dispose = showRaceSummary(
      { id: 'm01-maszty', title: 'Maszty' },
      {
        s,
        previousS,
        medal: failed ? null : 'gold',
        history: failed ? [] : [{ s, date: '2026-01-01T10:00:00.000Z' }],
        reward: previousS === null ? { data: 40, cores: 1 } : null,
        rank: failed ? null : 1,
        failure: failed ? label : undefined,
      },
      { retry: vi.fn(), back: vi.fn() },
    );
    try {
      const dialog = document.querySelector('[data-speedrun-summary]')!;
      expect(dialog.textContent).toContain(label);
      expect(dialog.textContent).toContain(
        'Złoto ≤ 2:30 · Srebro ≤ 3:15 · Brąz ≤ 4:15',
      );
      expect(!!dialog.querySelector('.race-summary__delta--better')).toBe(
        better,
      );
      expect(!!dialog.querySelector('.run-screen__rewards')).toBe(
        previousS === null,
      );
      expect(!!dialog.querySelector('tr[aria-current="true"]')).toBe(!failed);
      expect(document.activeElement?.textContent).toBe('Jeszcze raz');
    } finally {
      dispose();
    }
  },
);

it.each([false, true])(
  'M01 pokazuje podpowiedzi tylko w kampanii (Na czas = %s)',
  async (timed) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    saveSettings({
      ...loadSettings(),
      missionHints: true,
      seenMissionHints: {},
    });
    const scene = new MissionScene({
      store: createMemorySaveStore(),
      loadModels: false,
      params: new URLSearchParams({
        mission: 'm01-maszty',
        speedrun: timed ? '1' : '0',
      }),
    });
    try {
      await scene.init(
        {
          bus: new EventBus(),
          commands: new CommandRegistry(),
          rng: new Rng('speedrun-ui'),
          tuning: structuredClone(tuning),
          debug: true,
          loop: new GameLoop({ step() {}, render() {} }),
        },
        new Scene(),
      );
      const idle = {
        held: new Set(),
        pressed: new Set(),
        released: new Set(),
        lookDelta: { x: 0, y: 0 },
      } satisfies Parameters<MissionScene['step']>[1];
      for (let tick = 0; tick < 125; tick++) scene.step(SIM_DT, idle);
      expect(!!document.querySelector('.mission-hint')).toBe(!timed);
      expect(!!document.querySelector('[data-mission-hint="ruch"]')).toBe(
        !timed,
      );
      expect(!!document.querySelector('[data-speedrun-clock]')).toBe(timed);
    } finally {
      scene.dispose();
    }
  },
);
