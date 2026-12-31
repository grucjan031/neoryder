// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { loadoutDefinitions } from '../../src/progression/loadout';
import { HtmlRunScreens } from '../../src/ui/runScreens';
import { runEvents } from '../../src/world/runEventSchema';
import { navigationCandidates } from '../../src/ui/padNavigation';
import { ReplayChoices } from '../../src/core/replayChoices';
import { Input } from '../../src/core/input';
import type { RunScreenView } from '../../src/ui/runScreens';

const active = new Set<HtmlRunScreens>();
const nodes = Array.from({ length: 4 }, (_, index) => ({
  id: `L1N${index + 1}`,
  index,
  layer: 1,
  type: 'combat' as const,
  next: [],
}));
const view: RunScreenView = {
  screen: 'map',
  nodes,
  summary: null,
  busy: false,
  error: null,
  state: {
    seed: 'test',
    sectorId: 'test',
    loadoutId: 'classic',
    loadout: loadoutDefinitions.get('classic')!,
    talents: [],
    threatLevel: 0,
    startedAtMs: 0,
    elapsedS: 0,
    map: { sectorId: 'test', layers: [nodes] },
    currentNodeId: null,
    visited: [],
    hp: 100,
    energy: 100,
    credits: 0,
    implants: [],
    stats: { kills: 0, damage: { melee: 0, power: 0, gun: 0, other: 0 } },
  },
};

afterEach(() => {
  for (const screens of active) screens.dispose();
  active.clear();
  document.body.replaceChildren();
});

it('zdarzenie blokuje płatne opcje dla myszy, klawiatury i pada, a po wyborze pokazuje wynik', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const definition = runEvents.find((e) => e.id === 'alleyTable')!;
  const event = { definition, maxHp: 100 };
  const chooseEvent = vi.fn();
  const next = vi.fn();
  const actions = { chooseEvent, next, selectNode() {}, menu() {} };
  const state = { ...view.state, visited: ['L1N1'], currentNodeId: 'L1N1' };
  const show = () =>
    screens.show({ ...view, state, screen: 'event', event }, actions);
  screens.show(view, { ...actions, selectNode: show });
  const key = (code: string) =>
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code, cancelable: true }),
    );
  key('Digit1');
  const panel = document.querySelector<HTMLElement>('.run-event')!;
  const blocked = panel.querySelector<HTMLButtonElement>(
    '[data-choice="small"]',
  )!;
  expect(blocked.getAttribute('aria-disabled')).toBe('true');
  expect(blocked.textContent).toContain('Potrzeba 40 kredytów');
  expect(
    [...blocked.querySelectorAll('strong')].map((n) => n.textContent),
  ).toEqual(['50%', '50%']);
  expect(blocked.textContent).toContain('−40 kredytów');
  expect(blocked.textContent).toContain('+55 kredytów');
  expect(navigationCandidates(panel)).toEqual([
    panel.querySelector('[data-choice="leave"]'),
  ]);
  blocked.click();
  key('Digit1');
  key('Digit2');
  expect(chooseEvent).not.toHaveBeenCalled();
  key('Digit3');
  key('Enter');
  expect(chooseEvent.mock.calls).toEqual([['leave'], ['leave']]);
  screens.show(
    {
      ...view,
      state,
      screen: 'event',
      event: {
        ...event,
        result: {
          text: 'Wynik',
          effects: [{ kind: 'health', fraction: 0.4, amountApplied: 7 }],
        },
      },
    },
    actions,
  );
  expect(document.querySelector('[data-choice]')).toBeNull();
  expect(document.querySelector('.run-event__result')?.textContent).toContain(
    '+7 zdrowia',
  );
  key('Enter');
  expect(next).toHaveBeenCalledOnce();
});

it('cyfra przypisana też do broni wybiera nagrodę i opcję zdarzenia', () => {
  const input = new Input(document.createElement('canvas'));
  const screens = new HtmlRunScreens();
  active.add(screens);
  const press = () => {
    const event = new KeyboardEvent('keydown', {
      code: 'Digit1',
      cancelable: true,
    });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  };
  try {
    const chooseReward = vi.fn();
    const chooseEvent = vi.fn();
    const base = { selectNode() {}, next() {}, menu() {} };
    screens.show(
      {
        ...view,
        screen: 'reward',
        offers: [{ id: 'capacitor', label: 'A', description: 'B' }],
      },
      { ...base, chooseReward },
    );
    press();
    expect(chooseReward).toHaveBeenCalledOnce();
    const definition = runEvents.find((e) => e.id === 'evidenceRoom')!;
    const state = { ...view.state, visited: ['L1N1'], currentNodeId: 'L1N1' };
    screens.show(view, {
      ...base,
      selectNode: () =>
        screens.show(
          {
            ...view,
            state,
            screen: 'event',
            event: { definition, maxHp: 100 },
          },
          { ...base, chooseEvent },
        ),
    });
    // To samo wciśnięcie otwiera zdarzenie, ale nie wybiera w nim opcji.
    press();
    expect(document.querySelector('.run-event')).not.toBeNull();
    expect(chooseEvent).not.toHaveBeenCalled();
    press();
    expect(chooseEvent.mock.calls).toEqual([[definition.choices[0]!.id]]);
  } finally {
    input.dispose();
  }
});

it('obsługuje mysz, 1/2/3 i Enter, także dla czwartego węzła', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const selectNode = vi.fn();
  screens.show(view, { selectNode, next() {}, menu() {} });
  for (const code of ['Digit1', 'Digit2', 'Digit3'])
    window.dispatchEvent(new KeyboardEvent('keydown', { code }));
  const buttons =
    document.querySelectorAll<HTMLButtonElement>('.run-screen button');
  buttons[3]!.click();
  buttons[3]!.focus();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
  expect(selectNode.mock.calls.map(([id]) => id)).toEqual([
    'L1N1',
    'L1N2',
    'L1N3',
    'L1N4',
    'L1N4',
  ]);
  screens.hide();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1' }));
  expect(selectNode).toHaveBeenCalledTimes(5);
});

it.each(['Digit1', 'Enter'])(
  'klawisz %s otwierający odpoczynek z mapy nie wybiera w nim opcji',
  (code) => {
    const screens = new HtmlRunScreens();
    active.add(screens);
    const rest = vi.fn();
    const actions = {
      selectNode: () => screens.show({ ...view, screen: 'rest' }, actions),
      next() {},
      menu() {},
      rest,
    };
    const press = () =>
      window.dispatchEvent(
        new KeyboardEvent('keydown', { code, cancelable: true }),
      );
    screens.show(view, actions);
    press();
    expect(rest).not.toHaveBeenCalled();
    // Sterowanie gry oznacza klawisze jako obsłużone; ekran i tak ma na nie reagować.
    const claim = (event: Event) => event.preventDefault();
    window.addEventListener('keydown', claim, true);
    press();
    window.removeEventListener('keydown', claim, true);
    expect(rest).toHaveBeenCalledOnce();
  },
);

it('placeholder nagrody ma Dalej; pisanie w konsoli nie uruchamia ekranu', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const next = vi.fn();
  screens.show(
    { ...view, screen: 'reward' },
    { selectNode() {}, next, menu() {} },
  );
  expect(document.querySelector('.run-screen')?.textContent).toContain(
    'brak nagród',
  );
  const input = document.createElement('input');
  document.body.append(input);
  input.dispatchEvent(
    new KeyboardEvent('keydown', { code: 'Enter', bubbles: true }),
  );
  expect(next).not.toHaveBeenCalled();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
  expect(next).toHaveBeenCalledOnce();
  screens.dispose();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
  expect(next).toHaveBeenCalledOnce();
  expect(document.querySelector('.run-screen')).toBeNull();
});

it('renders real rewards and keyboard selection forwards their ids', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const chooseReward = vi.fn();
  screens.show(
    {
      ...view,
      screen: 'reward',
      offers: [
        { id: 'one', label: 'One' },
        { id: 'two', label: 'Two' },
        { id: 'three', label: 'Three' },
      ],
    },
    { selectNode() {}, next() {}, menu() {}, chooseReward },
  );
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>('.run-screen button'),
  ];
  expect(buttons.map((button) => button.textContent)).toEqual([
    'One',
    'Two',
    'Three',
  ]);
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2' }));
  expect(chooseReward).toHaveBeenCalledExactlyOnceWith('two');
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
/** Potwierdza okno zakupu (modal `uiConfirm`). */
const confirmModal = async (): Promise<void> => {
  document
    .querySelector<HTMLButtonElement>('dialog.ui-modal .ui-button--primary')!
    .click();
  await flush();
};

it('zapisuje wyjście ze sklepu jako decyzję next bez zdarzenia DOM', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const record = vi.fn();
  const choices = new ReplayChoices(record, false);
  screens.show(
    { ...view, screen: 'shop' },
    {
      selectNode() {},
      menu() {},
      next: choices.bind('next', () => {}),
    },
  );
  document
    .querySelector<HTMLButtonElement>('.run-screen__actions button:last-child')!
    .click();
  expect(record).toHaveBeenCalledExactlyOnceWith({ name: 'next', args: [] });
});

it('shop disables unaffordable items and rest forwards the upgrade id', async () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const buy = vi.fn();
  const rest = vi.fn();
  const actions = { selectNode() {}, next() {}, menu() {}, buy, rest };
  screens.show(
    {
      ...view,
      screen: 'shop',
      state: { ...view.state, credits: 40 },
      offers: [
        { id: 'cheap', label: 'Cheap', price: 30 },
        { id: 'costly', label: 'Costly', price: 75 },
      ],
      healPrice: 35,
    },
    actions,
  );
  const buttons = [
    ...document.querySelectorAll<HTMLButtonElement>('.run-screen button'),
  ];
  expect(buttons[0]!.textContent).toContain('30');
  expect(buttons[1]!.disabled).toBe(true);
  buttons[1]!.click();
  expect(buy).not.toHaveBeenCalled();
  // Zakup zawsze przez okno potwierdzenia z ceną i stanem po zakupie.
  buttons[0]!.click();
  expect(buy).not.toHaveBeenCalled();
  const modal = document.querySelector('dialog.ui-modal')!;
  expect(modal.textContent).toContain('Cheap');
  expect(modal.textContent).toContain('30');
  expect(modal.textContent).toContain('10');
  await confirmModal();
  expect(buy).toHaveBeenCalledExactlyOnceWith('cheap');
  screens.show(
    { ...view, screen: 'rest', offers: [{ id: 'old', label: 'Old' }] },
    actions,
  );
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2' }));
  expect(rest).toHaveBeenCalledExactlyOnceWith('upgrade', 'old');
});

it('shows implant details, rarity and new synergies on reward cards', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  screens.show(
    {
      ...view,
      screen: 'reward',
      offers: [
        {
          id: 'x',
          label: 'Implant',
          description: 'Opis',
          rarity: 'rare',
          tags: ['#power', '#elektrycznosc'],
          synergies: ['Reakcja'],
        },
      ],
    },
    { selectNode() {}, next() {}, menu() {} },
  );
  const button =
    document.querySelector<HTMLButtonElement>('.run-screen button')!;
  expect(button.dataset.rarity).toBe('rare');
  expect(button.textContent).toContain('Opis');
  expect(
    [...button.querySelectorAll('.run-screen__tag')].map((t) => t.textContent),
  ).toEqual(['Moc', 'Elektryczność']);
  expect(button.textContent).not.toContain('#');
  expect(button.textContent).toContain('Reakcja');
});

it('shows rest upgrade preview and omits upgrades when none are available', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const rest = vi.fn();
  const actions = { selectNode() {}, next() {}, menu() {}, rest };
  screens.show({ ...view, screen: 'rest', offers: [] }, actions);
  expect(document.querySelectorAll('.run-screen button')).toHaveLength(1);
  screens.show(
    {
      ...view,
      screen: 'rest',
      offers: [
        { id: 'old', label: 'Old', rarity: 'common', nextRarity: 'rare' },
      ],
    },
    actions,
  );
  expect(
    document.querySelectorAll('.run-screen button')[1]!.textContent,
  ).toContain('Splot');
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2' }));
  expect(rest).toHaveBeenCalledWith('upgrade', 'old');
});

it('odpoczynek pokazuje tracony efekt i odnowienie nowego implantu', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  screens.show(
    {
      ...view,
      screen: 'rest',
      offers: [
        {
          id: 'servoTendons',
          label: 'Serwościęgna',
          rarity: 'common',
          nextRarity: 'rare',
          evolution: 'Żarowa krawędź — Cięcie podpala cel na 2 s.',
        },
      ],
    },
    { selectNode() {}, next() {}, menu() {} },
  );
  const card = document.querySelector('.run-screen__card')!;
  expect(card.textContent).toContain('Oddajesz: Serwościęgna');
  expect(card.textContent).toContain('→ Splot · Żarowa krawędź');
  expect(card.textContent).toContain('Odnowienie · 1,5 s');
});

it('shows all summary data and dispatches navigation actions', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const newRun = vi.fn();
  const menu = vi.fn();
  screens.show(
    {
      ...view,
      screen: 'summary',
      summary: {
        outcome: 'death',
        seed: 'abc',
        loadoutId: 'classic',
        elapsedS: 125,
        kills: 7,
        elitesCleared: 0,
        threatLevel: 0,
        roomsCleared: 3,
        layerReached: 4,
        implants: ['unknown'],
        damage: { melee: 10, power: 20, gun: 30, other: 5 },
      },
    },
    { selectNode() {}, next() {}, menu, newRun },
  );
  const content = document.querySelector('.run-screen')!.textContent!;
  for (const value of [
    'Porażka',
    '02:05',
    '7',
    '3',
    '4',
    'abc',
    'unknown',
    '10',
    '20',
    '30',
    '5',
  ])
    expect(content).toContain(value);
  expect(document.querySelectorAll('.run-screen__bar')).toHaveLength(4);
  const buttons =
    document.querySelectorAll<HTMLButtonElement>('.run-screen button');
  buttons[0]!.click();
  buttons[1]!.click();
  expect(newRun).toHaveBeenCalledOnce();
  expect(menu).toHaveBeenCalledOnce();
});

const summaryView: RunScreenView = {
  ...view,
  screen: 'summary',
  summary: {
    outcome: 'victory',
    seed: 'abc',
    loadoutId: 'custom',
    elapsedS: 60,
    kills: 7,
    elitesCleared: 1,
    threatLevel: 2,
    roomsCleared: 3,
    layerReached: 4,
    implants: [],
    damage: { melee: 10, power: 20, gun: 30, other: 5 },
  },
};

it('podsumowanie pokazuje nagrody meta, awans poziomu i odblokowany Poziom zagrożenia', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const hub = vi.fn();
  const newRun = vi.fn();
  const menu = vi.fn();
  screens.show(
    {
      ...summaryView,
      meta: {
        rewards: { xp: 120, data: 85 },
        levelBefore: 3,
        levelAfter: 4,
        threatUnlocked: true,
      },
    },
    { selectNode() {}, next() {}, menu, newRun, hub },
  );
  const rewards = document.querySelector('[data-testid="run-meta-rewards"]')!;
  expect(rewards.textContent).toContain('Doświadczenie: +120');
  expect(rewards.textContent).toContain('NOX: +85');
  expect(rewards.textContent).toContain('Poziom 3 → 4');
  expect(rewards.textContent).toContain('Odblokowano Poziom zagrożenia 3');
  const buttons =
    document.querySelectorAll<HTMLButtonElement>('.run-screen button');
  expect(buttons[0]!.textContent).toBe('Wróć do kryjówki');
  buttons[0]!.click();
  buttons[1]!.click();
  buttons[2]!.click();
  expect(hub).toHaveBeenCalledOnce();
  expect(newRun).toHaveBeenCalledOnce();
  expect(menu).toHaveBeenCalledOnce();
});

it('podsumowanie bez awansu i odblokowania nie pokazuje tych wierszy, a bez meta - sekcji nagród', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  screens.show(
    {
      ...summaryView,
      meta: {
        rewards: { xp: 10, data: 5 },
        levelBefore: 2,
        levelAfter: 2,
        threatUnlocked: false,
      },
    },
    { selectNode() {}, next() {}, menu() {} },
  );
  const text = document.querySelector('.run-screen')!.textContent!;
  expect(text).not.toContain('Awans');
  expect(text).not.toContain('Odblokowano Poziom zagrożenia');
  expect(text).not.toContain('Wróć do kryjówki');
  screens.show(summaryView, { selectNode() {}, next() {}, menu() {} });
  expect(document.querySelector('[data-testid="run-meta-rewards"]')).toBeNull();
});

it('podsumowanie z błędem zapisu nagrody pokazuje komunikat i „Ponów zapis”; błąd naliczenia bez ponowienia', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const retrySave = vi.fn();
  screens.show(
    { ...summaryView, rewardError: 'save' },
    { selectNode() {}, next() {}, menu() {}, retrySave },
  );
  const box = document.querySelector('.run-screen__reward-error')!;
  expect(box.getAttribute('role')).toBe('alert');
  expect(box.textContent).toContain('Nie udało się zapisać nagrody.');
  const retry = [...box.querySelectorAll('button')].find(
    (b) => b.textContent === 'Ponów zapis',
  )!;
  retry.click();
  expect(retrySave).toHaveBeenCalledOnce();
  screens.show(
    { ...summaryView, rewardError: 'apply' },
    { selectNode() {}, next() {}, menu() {} },
  );
  const apply = document.querySelector('.run-screen__reward-error')!;
  expect(apply.textContent).toContain('Nie udało się rozliczyć nagrody.');
  expect(apply.querySelector('button')).toBeNull();
  screens.show(summaryView, { selectNode() {}, next() {}, menu() {} });
  expect(document.querySelector('.run-screen__reward-error')).toBeNull();
});

it('podsumowanie: „Zapisywanie nagrody…” zamiast nagród, „Porzuć nagrodę” w dwóch krokach, wyjście w stanie zapisywania', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const actions = { selectNode() {}, next() {}, menu: vi.fn(), hub: vi.fn() };
  screens.show({ ...summaryView, rewardPending: true }, actions);
  const root = document.querySelector('.run-screen')!;
  expect(root.textContent).toContain('Zapisywanie nagrody…');
  expect(root.querySelector('[data-testid="run-meta-rewards"]')).toBeNull();
  screens.show({ ...summaryView, rewardAlreadySaved: true }, actions);
  expect(root.textContent).toContain('Nagroda została już zapisana.');
  const abandonReward = vi.fn();
  screens.show(
    { ...summaryView, rewardError: 'apply' },
    { ...actions, abandonReward },
  );
  const abandon = [...root.querySelectorAll('button')].find(
    (b) => b.textContent === 'Porzuć nagrodę',
  )!;
  abandon.click();
  expect(abandonReward).not.toHaveBeenCalled();
  expect(abandon.textContent).toBe('Na pewno? Porzuć nagrodę');
  abandon.click();
  expect(abandonReward).toHaveBeenCalledOnce();
  screens.show({ ...summaryView, leaving: true }, actions);
  expect(root.textContent).toContain('Zapisywanie…');
  const nav = [...root.querySelectorAll<HTMLButtonElement>('button')].filter(
    (b) => ['Wróć do kryjówki', 'Nowy run', 'Menu'].includes(b.textContent!),
  );
  expect(nav).toHaveLength(3);
  for (const button of nav) expect(button.disabled).toBe(true);
});

it('podsumowanie zaokrągla ułamkowe obrażenia na ścieżkę', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  screens.show(
    {
      ...summaryView,
      summary: {
        ...summaryView.summary!,
        damage: { melee: 73.60000000000001, power: 20, gun: 30.4, other: 5 },
      },
    },
    { selectNode() {}, next() {}, menu() {} },
  );
  const labels = [...document.querySelectorAll('.run-screen__damage span')]
    .map((node) => node.textContent)
    .join(' ');
  expect(labels).toContain('74');
  expect(labels).not.toContain('73.6');
  expect(labels).not.toContain('30.4');
});

it('każdy tag implantów ma czytelną nazwę na kartach', async () => {
  const { implantDefinitions } = await import('../../src/progression/implants');
  const { default: run } = await import('../../src/data/ui/run.pl.json');
  const known = new Set([...Object.keys(run.tags), 'melee', 'power', 'gun']);
  const missing = [...implantDefinitions.values()]
    .flatMap((def) => def.tags.map((tag) => tag.slice(1)))
    .filter((tag) => !known.has(tag));
  expect([...new Set(missing)]).toEqual([]);
});

it('leczenie podaje liczbę punktów, a w sklepie przy pełnym zdrowiu jest wyłączone', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const actions = { selectNode() {}, next() {}, menu() {} };
  const heal = () =>
    document.querySelector<HTMLButtonElement>('.run-screen__heal')!;
  screens.show(
    { ...view, screen: 'rest', offers: [], healAmount: 40 },
    actions,
  );
  expect(heal().textContent).toContain('Leczenie: +40 zdrowia');
  screens.show(
    {
      ...view,
      state: { ...view.state, credits: 99 },
      screen: 'shop',
      healPrice: 35,
      healAmount: 0,
    },
    actions,
  );
  expect(heal().textContent).toContain('masz pełne zdrowie');
  expect(heal().disabled).toBe(true);
});

it('osobne przyciski wymiany nie zmieniają skrótów wyboru i działają przez Enter', () => {
  const screens = new HtmlRunScreens();
  active.add(screens);
  const reroll = vi.fn();
  const chooseReward = vi.fn();
  const actions = {
    selectNode() {},
    next() {},
    menu() {},
    reroll,
    chooseReward,
  };
  const reward = {
    ...view,
    screen: 'reward' as const,
    state: { ...view.state, implantDice: 2 },
    canReroll: true,
    offers: ['emberEdge', 'cryoVents', 'overclock'].map((id) => ({
      id,
      label: id,
    })),
  };
  screens.show(reward, actions);
  const swaps =
    document.querySelectorAll<HTMLButtonElement>('.run-screen__swap');
  expect(swaps.length).toBe(3);
  expect(
    document.querySelectorAll('.run-screen__detail--cooldown')[1]?.textContent,
  ).toBe('Odnowienie · 4 s');
  expect(document.querySelectorAll('.run-screen__art').length).toBe(3);
  expect(document.querySelector('.run-screen__dice')?.textContent).toContain(
    '2',
  );
  swaps[1]!.focus();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
  expect(reroll).toHaveBeenCalledExactlyOnceWith('cryoVents');
  expect(chooseReward).not.toHaveBeenCalled();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit3' }));
  expect(chooseReward).toHaveBeenCalledExactlyOnceWith('overclock');
  screens.show({ ...reward, canReroll: false }, actions);
  expect(document.querySelectorAll('.run-screen__swap:disabled').length).toBe(
    3,
  );
});
