// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MetaManager } from '../../src/progression/meta';
import { powerShop } from '../../src/progression/powerShop';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { createMentorPanel } from '../../src/ui/hub/mentorPanel';
import type { HubPanel } from '../../src/ui/hub/hubPanel';
import { mentorTexts } from '../../src/world/hubMentor';
import text from '../../src/data/ui/mentor.pl.json';

vi.mock('../../src/audio/uiSounds', () => ({ playUiSound: vi.fn() }));
const confirm = vi.hoisted(() => vi.fn(() => Promise.resolve(true)));
vi.mock('../../src/ui/components/modal', () => ({ uiConfirm: confirm }));

const panels: HubPanel[] = [];
afterEach(() => {
  panels.splice(0).forEach((panel) => panel.dispose());
  document.body.replaceChildren();
  confirm.mockClear().mockResolvedValue(true);
});
const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};

function setup({
  nox = 5000,
  xp = 1_000_000,
  save = vi.fn(async () => {}),
} = {}) {
  const state = createStarterMetaState();
  state.data = nox;
  const manager = new MetaManager(state);
  if (xp) manager.debugAddXp(xp);
  const navigate = vi.fn();
  const panel = createMentorPanel({ manager, save, navigate, close: vi.fn() });
  panels.push(panel);
  document.body.append(panel.root);
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
    panel.root.querySelector<T>(selector)!;
  const pick = (id: string) => $(`.mentor__tile[data-power="${id}"]`).click();
  const level = (n: number) => $(`.mentor__level[data-level="${n}"]`);
  const learn = async () => {
    $('[data-action="buy"]').click();
    await flush();
  };
  const status = () => $('[role="status"]').textContent;
  return { manager, panel, save, navigate, $, pick, level, learn, status };
}
const paid = [...powerShop.entries()].filter(([, offer]) => offer.price > 0);
const starter = (manager: MetaManager) => manager.state.loadout.powers[0]!;

describe('nauka u Seweryna', () => {
  it('pokazuje 17 spelli i trzy poziomy wybranego obok siebie, z opisem, ceną i wymaganiem', () => {
    const { panel, pick, level } = setup();
    expect(panel.root.querySelectorAll('.mentor__tile')).toHaveLength(17);
    for (const [id, offer] of powerShop) {
      pick(id);
      const cards = [
        ...panel.root.querySelectorAll<HTMLElement>('.mentor__level'),
      ];
      expect(cards).toHaveLength(3);
      for (const card of cards)
        expect(
          card.querySelector('.mentor__level-text')!.textContent!.length,
        ).toBeGreaterThan(10);
      offer.upgrades.forEach(({ price, minLevel }, i) => {
        const card = level(i + 2).textContent!;
        expect(card).toContain(String(minLevel));
        expect(card.replace(/\s/g, '')).toContain(`${price}NOX`);
      });
    }
  });

  it('kupuje spell, zapisuje, wkłada go do wolnego slotu i mówi jego kwestię', async () => {
    const { manager, save, pick, learn, $, status } = setup();
    const before = manager.state.data;
    const [id, offer] = paid[0]!;
    pick(id);
    await learn();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(manager.powerLevel(id)).toBe(1);
    expect(manager.state.data).toBe(before - offer.price);
    expect(manager.state.loadout.powers).toContain(id);
    expect(save).toHaveBeenCalledTimes(1);
    expect($('.mentor__quote p').textContent).toBe(mentorTexts.spells[id]!.buy);
    expect(status()).toContain('2');
  });

  it('każdy spell da się kupić i ulepszyć do trzeciego poziomu, a ostatni krok ma własną kwestię', async () => {
    const { manager, pick, learn, $ } = setup({ nox: 1_000_000 });
    for (const id of powerShop.keys()) {
      pick(id);
      for (let owned = manager.powerLevel(id); owned < 3; owned++)
        await learn();
      expect(manager.powerLevel(id), id).toBe(3);
      expect($('.mentor__quote p').textContent).toBe(
        mentorTexts.spells[id]!.master,
      );
      expect($('[data-action="buy"]')).toBeNull();
      expect($(`.mentor__tile[data-power="${id}"]`).dataset.state).toBe(
        'maxed',
      );
    }
  });

  it('rezygnacja w oknie potwierdzenia niczego nie zmienia', async () => {
    confirm.mockResolvedValue(false);
    const { manager, save, pick, learn } = setup();
    const before = manager.state.data;
    pick(paid[0]![0]);
    await learn();
    expect(manager.powerLevel(paid[0]![0])).toBe(0);
    expect(manager.state.data).toBe(before);
    expect(save).not.toHaveBeenCalled();
  });

  it('brak NOX i za niski poziom blokują zakup z podanym powodem', async () => {
    const poor = setup({ nox: 0 });
    poor.pick(paid[0]![0]);
    expect(poor.$('[data-action="buy"]').getAttribute('aria-disabled')).toBe(
      'true',
    );
    await poor.learn();
    expect(poor.status()).toBe(
      text.card.lockNox.replace(
        '{n}',
        String(paid[0]![1].price - poor.manager.state.data),
      ),
    );
    expect(mentorTexts.poor).toContain(poor.$('.mentor__quote p').textContent);

    const fresh = setup({ xp: 0 });
    const [id, offer] = paid.find(([, { minLevel }]) => minLevel > 1)!;
    fresh.pick(id);
    await fresh.learn();
    expect(fresh.status()).toBe(
      text.card.lockLevel.replace('{n}', String(offer.minLevel)),
    );
    expect(fresh.manager.powerLevel(id)).toBe(0);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('nieudany zapis zostawia zakup, blokuje kolejne i pozwala ponowić', async () => {
    const save = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error('dysk'))
      .mockResolvedValue(undefined);
    const { manager, pick, learn, status, $ } = setup({ save });
    const [first, second] = paid.map(([id]) => id);
    pick(first!);
    await learn();
    expect(status()).toBe(text.saveError);
    pick(second!);
    await learn();
    expect(manager.powerLevel(second!)).toBe(0);
    $('[data-action="retry"]').click();
    await flush();
    expect(save).toHaveBeenCalledTimes(2);
    expect(status()).toBe('');
    expect($('[data-action="retry"]')).toBeNull();
    await learn();
    expect(manager.powerLevel(second!)).toBe(1);
  });

  it('ulepszenie kliknięte w trakcie zapisu zakupu czeka na niego, zamiast przepaść', async () => {
    let finish = (): void => {};
    const save = vi.fn(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );
    const { manager, pick, learn } = setup({ nox: 1_000_000, save });
    const id = paid[0]![0];
    pick(id);
    await learn();
    expect(manager.powerLevel(id)).toBe(1);
    await learn();
    await learn();
    expect(confirm).toHaveBeenCalledTimes(1);
    finish();
    await flush();
    await flush();
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(manager.powerLevel(id)).toBe(2);
    finish();
    await flush();
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('sloty: podmiana, wyjęcie, ostatni spell zostaje, trzeci slot zamknięty bez perka', async () => {
    const { manager, pick, learn, $, panel, status } = setup();
    const base = starter(manager);
    expect(panel.root.querySelectorAll('.mentor__slot')).toHaveLength(2);
    expect(panel.root.querySelectorAll('.mentor__slot-closed')).toHaveLength(1);
    const [a, b] = paid.map(([id]) => id);
    pick(a!);
    await learn();
    pick(b!);
    await learn();
    expect(manager.state.loadout.powers).toEqual([base, a]);
    $('[data-slot="1"]').click();
    await flush();
    expect(manager.state.loadout.powers).toEqual([b, a]);
    $('[data-slot="1"]').click();
    await flush();
    expect(manager.state.loadout.powers).toEqual([a]);
    pick(a!);
    $('[data-slot="1"]').click();
    await flush();
    expect(manager.state.loadout.powers).toEqual([a]);
    expect(status()).toBe(text.slots.last);
  });

  it('próba prowadzi do sali prób z wybranym spellem i poziomem', async () => {
    const { pick, navigate, $ } = setup({ nox: 0 });
    pick('gravityWell');
    $('[data-key="try:3"]').click();
    await flush();
    expect(navigate).toHaveBeenCalledWith(
      '?scene=spell-test&trial=1&spell=gravityWell&level=3',
    );
  });

  it('Q/E i zakładki pada przechodzą po spellach w kółko, a fokus zostaje na przycisku po zakupie', async () => {
    const { panel, $, pick, learn } = setup();
    const selected = () => $('.mentor__tile.is-selected').dataset.power;
    const ids = [...powerShop.keys()];
    pick(ids[0]!);
    panel.cycleTab!(-1);
    expect(selected()).toBe(ids.at(-1));
    panel.cycleTab!(1);
    expect(selected()).toBe(ids[0]);
    pick(paid[0]![0]);
    $('[data-action="buy"]').focus();
    await learn();
    expect(document.activeElement).toBe($('[data-action="buy"]'));
  });
});
