// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GearRarity } from '../../src/core/metaTypes';
import { gearConfig, gearDefinitions } from '../../src/progression/gear';
import { mergeOutcomes } from '../../src/progression/gearCrafting';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { createGearPanel } from '../../src/ui/hub/gearPanel';
import { mergeOdds, slotOf, swapEffect } from '../../src/ui/hub/gearState';
import type { HubPanel } from '../../src/ui/hub/hubPanel';
import text from '../../src/data/ui/gear.pl.json';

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

function setup(
  items: [string | null, GearRarity, number?][] = [],
  save = vi.fn(async () => {}),
) {
  const manager = new MetaManager(createStarterMetaState());
  for (const [id, rarity, n] of items) manager.debugGiveGear(id, rarity, n);
  const panel = createGearPanel({
    manager,
    save,
    navigate: vi.fn(),
    close: vi.fn(),
  });
  panels.push(panel);
  document.body.append(panel.root);
  const $ = <T extends HTMLElement = HTMLElement>(selector: string) =>
    panel.root.querySelector<T>(selector)!;
  const all = (selector: string) => [
    ...panel.root.querySelectorAll<HTMLElement>(selector),
  ];
  const press = async (key: string) => {
    $(`[data-key="${key}"]`).click();
    await flush();
  };
  const tab = (id: string) => $(`#gear-tab-${id}`).click();
  const status = () => $('[role="status"]').textContent;
  return { manager, panel, save, $, all, press, tab, status };
}

describe('panel ekwipunku', () => {
  it('pusty schowek mówi, skąd biorą się przedmioty', () => {
    const { $, all } = setup();
    expect($('.gear__blank').textContent).toBe(text.stashEmpty);
    expect(all('.gear__slot')).toHaveLength(4);
    expect($('.gear__detail')).toBeNull();
  });

  it('opisuje każdy przedmiot na każdym poziomie bez braków w tekście', () => {
    for (const rarity of [1, 2, 3, 4, 5] as const) {
      const { panel, press, $, manager } = setup(
        [...gearDefinitions.keys()].map((id) => [id, rarity]),
      );
      for (const { uid, defId } of manager.gearItems()) {
        void press(`item:${uid}`);
        const detail = $('.gear__detail').textContent!;
        expect(detail).toContain(gearDefinitions.get(defId)!.name);
        expect(detail).not.toMatch(/undefined|NaN|\{|#/);
      }
      panel.dispose();
    }
  });

  it('zakłada, zdejmuje i zapisuje; założonego nie da się rozebrać', async () => {
    const { manager, save, press, $, status } = setup([['fang_core', 3]]);
    const { uid } = manager.gearItems()[0]!;
    await press('equip');
    expect(manager.runGear().map((item) => item.uid)).toEqual([uid]);
    expect(save).toHaveBeenCalledTimes(1);
    expect($('.gear__tile-worn')).not.toBeNull();
    await press('salvage');
    expect(status()).toBe(text.blocked.worn);
    expect(confirm).not.toHaveBeenCalled();
    expect(manager.gearItems()).toHaveLength(1);
    await press('equip');
    expect(manager.runGear()).toEqual([]);
  });

  it('blokada chroni przed rozbiórką, a rozbiórka wypłaca NOX i wybiera sąsiada', async () => {
    const { manager, press, status, $ } = setup([['fang_core', 2, 2]]);
    const before = manager.state.data;
    await press('lock');
    await press('salvage');
    expect(status()).toBe(text.blocked.locked);
    await press('lock');
    await press('salvage');
    expect(manager.gearItems()).toHaveLength(1);
    expect(manager.state.data).toBe(before + gearConfig.salvage[1]!);
    expect($('.gear__tile.is-selected').dataset.uid).toBe(
      manager.gearItems()[0]!.uid,
    );
  });

  it('anulowana rozbiórka niczego nie zmienia', async () => {
    confirm.mockResolvedValue(false);
    const { manager, save, press } = setup([['fang_core', 5]]);
    await press('salvage');
    expect(manager.gearItems()).toHaveLength(1);
    expect(save).not.toHaveBeenCalled();
  });

  it('łączy dobrane przedmioty w lepszy, bez założonych i zablokowanych', async () => {
    const { manager, tab, press, $, all } = setup([['fang_core', 1, 7]]);
    const [worn, locked] = manager.gearItems();
    manager.equipGear(worn!.uid);
    manager.lockGear(locked!.uid, true);
    tab('merge');
    expect(all('.gear__grid .gear__tile')).toHaveLength(5);
    expect($<HTMLButtonElement>('[data-key="merge"]').disabled).toBe(true);
    await press('auto');
    expect(all('.gear__cell[data-rarity]')).toHaveLength(5);
    expect($('.gear__odds').textContent).toContain('100%');
    await press('merge');
    const items = manager.gearItems();
    expect(items).toHaveLength(3);
    expect(items.filter(({ rarity }) => rarity === 2)).toHaveLength(1);
    expect($('.gear__created').dataset.rarity).toBe('2');
    await press('show');
    expect($('.gear__detail').dataset.rarity).toBe('2');
  });

  it('nieudany zapis blokuje kolejne zmiany do ponowienia', async () => {
    const save = vi.fn(async () => {});
    save.mockRejectedValueOnce(new Error('dysk'));
    const { manager, press, status } = setup([['fang_core', 1]], save);
    await press('equip');
    expect(status()).toBe(text.saveError);
    await press('equip');
    expect(manager.runGear()).toHaveLength(1);
    await press('retry');
    await press('equip');
    expect(manager.runGear()).toHaveLength(0);
  });

  it('kliknięcie w trakcie zapisu czeka na jego koniec, a nie przepada', async () => {
    let finish = () => {};
    const save = vi.fn(
      () => new Promise<void>((resolve) => (finish = () => resolve())),
    );
    const { manager, press, $ } = setup(
      [
        ['fang_core', 1],
        ['ghost_lens', 1],
      ],
      save,
    );
    const [core, lens] = manager.gearItems();
    await press(`item:${core!.uid}`);
    await press('equip');
    await press(`item:${lens!.uid}`);
    await press('equip');
    expect(manager.runGear()).toHaveLength(1);
    finish();
    await flush();
    expect(manager.runGear()).toHaveLength(2);
    expect(save).toHaveBeenCalledTimes(2);
    finish();
    await flush();
    expect($('[role="status"]').textContent).toContain(
      gearDefinitions.get('ghost_lens')!.name,
    );
  });

  it('szanse w panelu zgadzają się z regułą łączenia', () => {
    const { manager } = setup([
      ['fang_core', 1, 2],
      ['ghost_lens', 1, 2],
      ['echo_servo', 1, 1],
    ]);
    const items = manager.gearItems();
    const odds = mergeOdds(items);
    for (const { defId, chance } of mergeOutcomes(items)) {
      const { slot, set } = gearDefinitions.get(defId)!;
      const bySlot = odds.slots.find(({ id }) => id === slot)!.chance;
      const bySet = odds.sets.find(({ id }) => id === set)!.chance;
      expect(bySlot * bySet).toBeCloseTo(chance, 9);
    }
  });

  it('porównanie uwzględnia zamianę slotu i to, że mniej bywa lepiej', () => {
    const { manager } = setup([
      ['ghost_servo', 1],
      ['ghost_servo', 5],
    ]);
    const [weak, strong] = manager.gearItems();
    manager.equipGear(weak!.uid);
    const effect = swapEffect(manager, strong!);
    expect(effect.length).toBeGreaterThan(0);
    expect(slotOf(strong!)).toBe('servo');
    expect(effect.every(({ trend }) => trend === 'better')).toBe(true);
  });
});
