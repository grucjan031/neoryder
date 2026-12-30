// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  MetaManager,
  defaultMetaRules,
  talentPoints,
} from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { talentIndex, talentTrees } from '../../src/progression/talentSchema';
import { describeTalent } from '../../src/progression/talents';
import { talentNodeState } from '../../src/ui/hub/talentState';
import type { HubPanel } from '../../src/ui/hub/hubPanel';
import { createTalentsPanel } from '../../src/ui/hub/talentsPanel';

const { xpToNext } = defaultMetaRules.progression.levels;

function managerWithPoints(points: number): MetaManager {
  const meta = new MetaManager(
    createStarterMetaState(defaultMetaRules.progression.starter),
  );
  meta.debugAddXp(xpToNext.slice(0, points).reduce((a, b) => a + b, 0));
  expect(meta.talentPoints).toBe(points);
  expect(talentPoints(meta.level)).toBe(points);
  return meta;
}

const nodeOf = (id: string) => talentIndex.get(id)!.node;
const pathOf = (id: string) => talentIndex.get(id)!.path.perks;

describe('talentNodeState', () => {
  const state = (id: string, talents: string[], freePoints: number) =>
    talentNodeState(talentIndex.get(id)!, { talents, freePoints });

  it('kupiony, dostępny, brak punktów i zablokowany kolejnością', () => {
    expect(state('melPerfectParry', [], 1)).toBe('available');
    expect(state('melPerfectParry', [], 0)).toBe('points');
    expect(state('melPerfectParry', ['melPerfectParry'], 0)).toBe('bought');
    expect(state('melRiposte', [], 9)).toBe('locked');
    expect(state('melReturnFire', ['melRiposte'], 1)).toBe('points');
    expect(state('melReturnFire', ['melRiposte'], 2)).toBe('available');
  });
});

const panels: HubPanel[] = [];
function mount(meta: MetaManager, save = vi.fn(async () => {})) {
  const panel = createTalentsPanel({
    manager: meta,
    save,
    navigate: vi.fn(),
    close: vi.fn(),
  });
  panels.push(panel);
  document.body.append(panel.root);
  return { panel, save };
}
const card = (id: string): HTMLButtonElement =>
  document.querySelector<HTMLButtonElement>(`[data-node-id=${id}]`)!;
const free = (): string =>
  document.querySelector('.talents-panel__free')!.textContent!;
const status = (): string =>
  document.querySelector('[role=status]')!.textContent!;
const details = (): string =>
  document.querySelector('.talents-panel__details')!.textContent!;
const buyButton = (): HTMLButtonElement =>
  document.querySelector<HTMLButtonElement>('[data-action=buy-talent]')!;
const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const confirmModal = async (): Promise<void> => {
  document
    .querySelector<HTMLButtonElement>(
      'dialog.ui-modal .ui-button--destructive',
    )!
    .click();
  await flush();
};
const visibleTree = (): string | null =>
  document
    .querySelector('.talents-tree:not([hidden])')
    ?.getAttribute('data-tree') ?? null;

afterEach(() => {
  panels.splice(0).forEach((p) => p.dispose());
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe('createTalentsPanel', () => {
  it('pokazuje trzy zakładki po trzy ścieżki, punkty, poziom i stany perków', () => {
    mount(managerWithPoints(1));
    expect(free()).toBe('1');
    expect(document.querySelector('.talents-panel__level')!.textContent).toBe(
      'Poziom 2 · Następny punkt na poziomie 3',
    );
    expect(
      [...document.querySelectorAll<HTMLElement>('.talents-tree')].map(
        (tree) => tree.dataset.tree,
      ),
    ).toEqual([...talentTrees.keys()]);
    expect(document.querySelectorAll('.talents-path')).toHaveLength(10);
    expect(document.querySelectorAll('.talents-node')).toHaveLength(47);
    expect(document.querySelectorAll('.talents-link')).toHaveLength(37);
    expect(card('melPerfectParry').dataset.state).toBe('available');
    expect(card('melRiposte').dataset.state).toBe('locked');
    expect(visibleTree()).toBe('resonance');
    // Na wejściu wybrany jest pierwszy perk, który można kupić.
    expect(details()).toContain(nodeOf('resCapacitor').name);
  });

  it('każdy perk ma własny obrazek, a stan nie jest podany samym kolorem', () => {
    mount(managerWithPoints(1));
    for (const [id, { node }] of talentIndex) {
      const button = card(id);
      expect(button.querySelector('img')!.src).toContain(`perks/${id}.webp`);
      const label = button.getAttribute('aria-label')!;
      expect(label).toContain(node.name);
      expect(label).toMatch(/dostępny|zablokowany/);
      expect(button.querySelector('.talents-node__status')!.textContent).toBe(
        `${node.cost} pkt`,
      );
      expect(button.querySelector('.talents-node__status svg') !== null).toBe(
        button.dataset.state === 'locked',
      );
    }
  });

  it('powód blokady widać w panelu szczegółów po wyborze perka', () => {
    mount(managerWithPoints(1));
    card('melRiposte').click();
    expect(details()).toContain(
      `Najpierw kup: ${nodeOf('melPerfectParry').name}.`,
    );
    expect(card('melRiposte').getAttribute('aria-pressed')).toBe('true');
    expect(buyButton().getAttribute('aria-disabled')).toBe('true');
  });

  it('za mało punktów to osobny stan z liczbą brakujących', async () => {
    const meta = managerWithPoints(2);
    meta.buyTalent('melPerfectParry');
    meta.buyTalent('melRiposte');
    const { save } = mount(meta);
    expect(card('melReturnFire').dataset.state).toBe('points');
    card('melReturnFire').click();
    expect(details()).toContain('Brakuje punktów: 2.');
    buyButton().click();
    await flush();
    expect(status()).toBe('Brakuje punktów: 2.');
    // Odmowa nie zostaje na ekranie, gdy gracz przejdzie do perku, na który go stać.
    card('resConduct').click();
    expect(status()).toBe('');
    expect(save).not.toHaveBeenCalled();
  });

  it('niedostępny perk nie wywołuje buyTalent ani save', async () => {
    const meta = managerWithPoints(1);
    const spy = vi.spyOn(meta, 'buyTalent');
    const { save } = mount(meta);
    card('melRiposte').click();
    buyButton().click();
    await flush();
    expect(spy).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(status()).toContain('Najpierw kup');
  });

  it('klik wybiera perk, a kupuje dopiero przycisk w szczegółach', async () => {
    const meta = managerWithPoints(2);
    const { save } = mount(meta);
    card('melPerfectParry').click();
    expect(meta.state.talents).toEqual([]);
    buyButton().click();
    await flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(free()).toBe('1');
    expect(document.querySelector('.talents-panel__spent')!.textContent).toBe(
      'Wydane: 1 z 2',
    );
    expect(card('melPerfectParry').dataset.state).toBe('bought');
    expect(card('melRiposte').dataset.state).toBe('available');
    expect(meta.state.talents).toEqual(['melPerfectParry']);
    expect(status()).toBe(`Kupiono: ${nodeOf('melPerfectParry').name}.`);
    expect(
      document.querySelectorAll('.talents-link[data-state=open]'),
    ).toHaveLength(1);
  });

  it('perk kupowany w trakcie zapisu poprzedniego czeka, a wybór zostaje przy nim', async () => {
    const meta = managerWithPoints(2);
    let finish = (): void => {};
    const save = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    mount(meta, save);
    card('melPerfectParry').click();
    buyButton().click();
    await flush();
    card('melRiposte').click();
    buyButton().click();
    await flush();
    expect(meta.state.talents).toEqual(['melPerfectParry']);
    finish();
    await flush();
    expect(meta.state.talents).toEqual(['melPerfectParry', 'melRiposte']);
    finish();
    await flush();
    expect(save).toHaveBeenCalledTimes(2);
    expect(status()).toBe(`Kupiono: ${nodeOf('melRiposte').name}.`);
    expect(document.activeElement).toBe(card('melRiposte'));
  });

  it('całą ścieżkę da się kupić z panelu, a postęp i zakładka to pokazują', async () => {
    const meta = managerWithPoints(9);
    mount(meta);
    for (const { id } of pathOf('melPerfectParry')) {
      card(id).click();
      buyButton().click();
      await flush();
    }
    expect(meta.freePoints).toBe(0);
    const lane = card('melPerfectParry').closest('.talents-path')!;
    expect(lane.querySelector('.talents-path__progress')!.textContent).toBe(
      '5/5',
    );
    expect(
      lane.querySelectorAll('.talents-link[data-state=bought]'),
    ).toHaveLength(4);
    expect(
      document.querySelector('[data-tab=blade] .talents-tab__points')!
        .textContent,
    ).toBe('9 pkt');
  });

  it('błąd z MetaManager trafia do linii statusu', async () => {
    const meta = managerWithPoints(1);
    vi.spyOn(meta, 'buyTalent').mockImplementation(() => {
      throw new Error('Wymagany talent: x.');
    });
    const { save } = mount(meta);
    card('melPerfectParry').click();
    buyButton().click();
    await flush();
    expect(status()).toBe('Wymagany talent: x.');
    expect(save).not.toHaveBeenCalled();
  });

  it('opis z liczbami pojawia się po fokusie (klawiatura i pad)', () => {
    mount(managerWithPoints(1));
    card('melRiposte').dispatchEvent(new Event('focus'));
    expect(details()).toContain(describeTalent(nodeOf('melRiposte')));
  });

  it('strzałki chodzą po ścieżce i między ścieżkami, cycleTab zmienia zakładkę', () => {
    const { panel } = mount(managerWithPoints(1));
    const press = (key: string) =>
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      );
    const focused = () =>
      (document.activeElement as HTMLElement).dataset.nodeId;
    card('resCapacitor').focus();
    press('ArrowRight');
    expect(focused()).toBe('resFlow');
    press('ArrowDown');
    expect(focused()).toBe('resSplit');
    press('ArrowLeft');
    expect(focused()).toBe('resConduct');
    press('ArrowLeft');
    expect(focused()).toBe('resConduct');
    press('ArrowUp');
    expect(focused()).toBe('resCapacitor');
    panel.cycleTab!(1);
    expect(visibleTree()).toBe('gunner');
    expect(document.activeElement?.getAttribute('role')).toBe('tab');
    panel.cycleTab!(-1);
    expect(visibleTree()).toBe('resonance');
  });

  it('Enter lub pad na dostępnym perku przenosi fokus na zakup, a po zakupie z powrotem', async () => {
    const meta = managerWithPoints(1);
    mount(meta);
    // `click()` ma detail 0, tak samo jak Enter i przycisk pada.
    card('gunColdBlood').click();
    expect(document.activeElement).toBe(buyButton());
    buyButton().click();
    await flush();
    expect(document.activeElement).toBe(card('gunColdBlood'));
  });

  it('reset prosi o potwierdzenie modalem i przywraca punkty', async () => {
    const meta = managerWithPoints(1);
    const { save } = mount(meta);
    card('melPerfectParry').click();
    buyButton().click();
    await flush();
    expect(free()).toBe('0');
    const reset = document.querySelector<HTMLButtonElement>(
      '.talents-panel__reset',
    )!;
    reset.click();
    // Anulowanie nic nie zmienia.
    document
      .querySelector<HTMLButtonElement>(
        'dialog.ui-modal .ui-button--secondary',
      )!
      .click();
    await flush();
    expect(meta.state.talents).toHaveLength(1);
    reset.click();
    await confirmModal();
    expect(meta.state.talents).toEqual([]);
    expect(free()).toBe('1');
    expect(save).toHaveBeenCalledTimes(2);
  });
});

it('Laboratorium pobiera 1 i 2 punkty za kolejne kostki i pozwala je odzyskać', () => {
  const manager = managerWithPoints(3);
  expect(() => manager.buyTalent('spareDieMaster')).toThrow();
  manager.buyTalent('spareDie');
  expect(manager.freePoints).toBe(2);
  manager.buyTalent('spareDieMaster');
  expect(manager.freePoints).toBe(0);
  manager.resetTalents();
  expect(manager.freePoints).toBe(3);
});
