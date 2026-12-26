// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { isWorkshopOffer } from '../../src/progression/unlocksSchema';
import type { HubPanel } from '../../src/ui/hub/hubPanel';
import {
  createEquipmentPanel,
  createWorkshopPanel,
} from '../../src/ui/hub/workshopPanel';
import {
  equipWeaponLoadout,
  equipmentState,
  groupRows,
  loadoutSlots,
  unequipWeaponLoadout,
  nextModuleLoadout,
  toggleSelection,
  unlockRows,
} from '../../src/ui/hub/workshopState';

it('oferuje rdzenie ostrza tylko dla odblokowanego, widocznego i ulepszalnego ostrza', () => {
  const blades = new Map([
    ['hidden', { hidden: true, upgradeable: true }],
    ['base', { hidden: false, upgradeable: false }],
    ['new', { hidden: false, upgradeable: true }],
  ]);
  const owned = ['blade:base', 'blade:hidden'];
  for (const id of ['core:slashWave', 'core:homingMirror']) {
    expect(isWorkshopOffer(id, owned, blades)).toBe(false);
    expect(isWorkshopOffer(id, [...owned, 'blade:new'], blades)).toBe(true);
  }
  for (const id of ['core:echo', 'core:feedbackLoop'])
    expect(isWorkshopOffer(id, [], blades)).toBe(true);
});

it('blokuje bezpośredni zakup rdzenia ostrza i zachowuje stary zakup bez zwrotu', () => {
  const state = createStarterMetaState();
  state.data = 1000;
  state.unlocks.push('core:homingMirror');
  const manager = MetaManager.restore(state);
  expect(() => manager.buyUnlock('core:slashWave')).toThrow(
    'Nieznane odblokowanie: core:slashWave',
  );
  expect(manager.isUnlocked('core:slashWave')).toBe(false);
  expect(manager.isUnlocked('core:homingMirror')).toBe(true);
  expect(manager.state).toMatchObject({ data: 1000 });
});

const panels: HubPanel[] = [];
afterEach(() => {
  panels.splice(0).forEach((panel) => panel.dispose());
  document.body.replaceChildren();
});

function setup(prepare?: (manager: MetaManager) => void) {
  const manager = new MetaManager(createStarterMetaState());
  prepare?.(manager);
  const save = vi.fn(() => Promise.resolve());
  const panel = createWorkshopPanel({
    manager,
    save,
    navigate: vi.fn(),
    close: vi.fn(),
  });
  panels.push(panel);
  document.body.append(panel.root);
  return { manager, save, panel };
}

/** Pole slotu modułu to własna lista (`ui-select`): przycisk z `data-weapon`/`data-slot`. */
const slotTrigger = (root: HTMLElement, weapon: string, slot: number) =>
  root.querySelector<HTMLButtonElement>(
    `button[data-weapon="${weapon}"][data-slot="${slot}"]`,
  )!;
const slotValue = (root: HTMLElement, weapon: string, slot: number): string =>
  slotTrigger(root, weapon, slot).dataset.value ?? '';
/** Otwiera listę i zwraca wartości pozycji (zamyka ją z powrotem). */
const slotOptions = (root: HTMLElement, weapon: string, slot: number) => {
  const trigger = slotTrigger(root, weapon, slot);
  trigger.click();
  const values = [
    ...document.querySelectorAll<HTMLElement>('.ui-select__option'),
  ].map((option) => option.dataset.value);
  trigger.click();
  return values;
};
/** Otwiera listę slotu i klika pozycję. */
const pickModule = (
  root: HTMLElement,
  weapon: string,
  slot: number,
  value: string,
): void => {
  slotTrigger(root, weapon, slot).click();
  document
    .querySelector<HTMLElement>(`.ui-select__option[data-value="${value}"]`)!
    .click();
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const isDisabled = (node: Element | null): boolean =>
  node?.getAttribute('aria-disabled') === 'true' ||
  (node as HTMLButtonElement | null)?.disabled === true;
/** Wybiera wiersz sklepu i zwraca główny przycisk jego karty. */
const openCard = (root: HTMLElement, id: string): HTMLButtonElement => {
  root.querySelector<HTMLElement>(`[data-key="row:${id}"]`)!.click();
  return root.querySelector<HTMLButtonElement>(
    `[data-card="${id}"] [data-action="card"]`,
  )!;
};
/** Potwierdza okno zakupu (modal `uiConfirm`). */
const confirmModal = async (): Promise<void> => {
  document
    .querySelector<HTMLButtonElement>('dialog.ui-modal .ui-button--primary')!
    .click();
  await flush();
};

it('wydobywa jeden moduł, pozwala ponowić zapis i od razu udostępnia montaż', async () => {
  const manager = new MetaManager({
    ...createStarterMetaState(),
    pendingExtractions: [
      { runId: 'elite:1', moduleIds: ['pierce', 'ricochet'] },
    ],
  });
  const save = vi
    .fn(async () => {})
    .mockRejectedValueOnce(new Error('Błąd dysku'));
  const panel = createWorkshopPanel({
    manager,
    save,
    close: vi.fn(),
    navigate: vi.fn(),
  });
  panels.push(panel);
  const button = panel.root.querySelector<HTMLButtonElement>(
    '[data-key="extract:elite:1:pierce"]',
  )!;
  button.click();
  await flush();
  expect(status(panel.root)).toContain('Błąd dysku');
  panel.root
    .querySelector<HTMLButtonElement>('[data-section="extraction"] button')!
    .click();
  await flush();
  expect(save).toHaveBeenCalledTimes(2);
  expect(panel.root.querySelector('[data-section="extraction"]')).toBeNull();
  expect(manager.isUnlocked('module:ricochet')).toBe(false);
  pickModule(panel.root, 'blaster', 0, 'pierce');
  await flush();
  expect(manager.loadout().modules?.blaster).toEqual(['pierce']);
});
const row = (root: HTMLElement, id: string) =>
  root.querySelector<HTMLElement>(`[data-unlock="${id}"]`)!;
const choice = (root: HTMLElement, part: string, item: string) =>
  root.querySelector<HTMLButtonElement>(
    `button[data-part="${part}"][data-item="${item}"]`,
  );
/** Pole slotu broni palnej (2 — główna, 3 — podręczna). */
const gunTrigger = (root: HTMLElement, slot: 'primary' | 'secondary') =>
  root.querySelector<HTMLButtonElement>(`button[data-gun-slot="${slot}"]`);
const gunOptions = (root: HTMLElement, slot: 'primary' | 'secondary') => {
  const trigger = gunTrigger(root, slot)!;
  trigger.click();
  const values = [
    ...document.querySelectorAll<HTMLElement>('.ui-select__option'),
  ].map((option) => option.dataset.value);
  trigger.click();
  return values;
};
const pickGun = (
  root: HTMLElement,
  slot: 'primary' | 'secondary',
  value: string,
): void => {
  gunTrigger(root, slot)!.click();
  document
    .querySelector<HTMLElement>(`.ui-select__option[data-value="${value}"]`)!
    .click();
};
const status = (root: HTMLElement) =>
  root.querySelector('[role="status"]')!.textContent;

describe('workshopState', () => {
  it('zmiana modułu pomija nieznane id w starym zapisie i sortuje po slotach', () => {
    const state = createStarterMetaState();
    state.loadout.modules = { blaster: ['scope', 'unknown', 'incendiary'] };
    const manager = new MetaManager(state);
    expect(nextModuleLoadout(manager, 'blaster', 0, 'pierce').modules).toEqual({
      blaster: ['pierce', 'incendiary', 'scope'],
    });
    expect(manager.state).toEqual(state);
  });
  it('moduł z innego slotu jest odrzucany z komunikatem', () => {
    const manager = new MetaManager(createStarterMetaState());
    expect(() => nextModuleLoadout(manager, 'blaster', 0, 'scope')).toThrow(
      'Moduł nie pasuje do slotu.',
    );
  });
  it('statusy wierszy: posiadane, poziom, NOX, do kupienia', () => {
    const manager = new MetaManager(createStarterMetaState());
    let rows = unlockRows(manager);
    const find = (id: string) => rows.find((r) => r.id === id)!;
    expect(find('weapon:blaster').status).toBe('owned');
    expect(find('weapon:rifle').status).toBe('data');
    manager.debugAddData(1000);
    rows = unlockRows(manager);
    expect(find('weapon:rifle').status).toBe('buyable');
    expect(find('weapon:scatter').status).toBe('level');
    expect(find('weapon:scatter').minLevel).toBe(2);
    manager.debugAddXp(1_000_000);
    rows = unlockRows(manager);
    const poor = new MetaManager({ ...manager.state, data: 31 });
    rows = unlockRows(poor);
    expect(find('weapon:rifle').status).toBe('data');
    poor.debugAddData(1);
    expect(unlockRows(poor).find((r) => r.id === 'weapon:rifle')!.status).toBe(
      'buyable',
    );
  });

  it('grupy: Bronie, Ostrza, Moduły, Rdzenie; spelle i sloty nie są towarem warsztatu', () => {
    const groups = groupRows(
      unlockRows(new MetaManager(createStarterMetaState())),
    );
    expect(groups.map((g) => g.kind)).toEqual([
      'weapon',
      'blade',
      'module',
      'core',
    ]);
    expect(groups[0]!.rows[0]!.status).toBe('owned');
  });

  it('toggleSelection: limit slotów i ostatnia pozycja', () => {
    expect(toggleSelection(['a'], 'b', 1)).toBeNull();
    expect(toggleSelection(['a'], 'a', 2)).toBeNull();
    expect(toggleSelection(['a'], 'b', 2)).toEqual(['a', 'b']);
    expect(toggleSelection(['a', 'b'], 'a', 2)).toEqual(['b']);
  });

  it('equipmentState: slot 2 pusty na starcie, slot 3 z podręczną; perk otwiera slot 3 dla głównej', () => {
    const manager = new MetaManager(createStarterMetaState());
    const [primary, secondary] = equipmentState(manager).guns;
    expect(primary).toMatchObject({ slot: 'primary', key: 2, selected: '' });
    expect(primary!.options).toEqual([]);
    expect(secondary).toMatchObject({
      slot: 'secondary',
      key: 3,
      selected: 'blaster',
    });
    expect(secondary!.options.map((o) => o.id)).toEqual(['blaster', 'pistol']);
    expect(loadoutSlots(manager).map((s) => [s.key, s.name])).toEqual([
      [1, 'Ostrze plazmowe'],
      [2, null],
      [3, 'Blaster'],
      [4, null],
    ]);
    // Podręczna zastępuje podręczną; ostatniej broni nie da się zdjąć.
    expect(equipWeaponLoadout(manager, 'pistol', 'secondary')?.weapons).toEqual(
      ['pistol'],
    );
    expect(equipWeaponLoadout(manager, 'pistol', 'primary')).toBeNull();
    expect(unequipWeaponLoadout(manager, 'blaster')).toBeNull();
    manager.debugUnlockAll();
    expect(equipWeaponLoadout(manager, 'rifle', 'primary')?.weapons).toEqual([
      'rifle',
      'blaster',
    ]);
    expect(equipWeaponLoadout(manager, 'rifle', 'secondary')).toBeNull();
    manager.debugGrantTalent('gunDualPrimary');
    const guns = equipmentState(manager).guns;
    expect(guns[1]!.options.map((o) => o.id)).toContain('sniper');
    expect(guns[1]!.label).toBe('Podręczna / druga główna');
    // Sama broń główna włożona do slotu 3 ląduje w slocie 2.
    expect(equipWeaponLoadout(manager, 'sniper', 'secondary')?.weapons).toEqual(
      ['sniper'],
    );
  });
});

describe('createWorkshopPanel', () => {
  it('odrzucona zmiana podczas zapisu przywraca pole slotu do stanu meta', async () => {
    const { manager, save, panel } = setup((m) => m.debugUnlockAll());
    let finishSave: () => void = () => {};
    save.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    const spy = vi.spyOn(manager, 'setLoadout');
    const value = (slot: number) => slotValue(panel.root, 'blaster', slot);
    pickModule(panel.root, 'blaster', 0, 'pierce');
    pickModule(panel.root, 'blaster', 1, 'incendiary');
    expect(value(0)).toBe('pierce');
    expect(value(1)).toBe('');
    expect(manager.state.loadout.modules).toEqual({ blaster: ['pierce'] });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
    finishSave();
    await flush();
    expect(value(1)).toBe('');
    pickModule(panel.root, 'blaster', 1, 'incendiary');
    await flush();
    expect(manager.state.loadout.modules.blaster).toEqual([
      'pierce',
      'incendiary',
    ]);
  });

  it('błąd setLoadout i odrzucony zapis odświeżają pole slotu ze stanu meta', async () => {
    const { manager, save, panel } = setup((m) => m.debugUnlockAll());
    const value = () => slotValue(panel.root, 'blaster', 0);
    vi.spyOn(manager, 'setLoadout').mockImplementationOnce(() => {
      throw new Error('Odrzucono moduł.');
    });
    pickModule(panel.root, 'blaster', 0, 'pierce');
    await flush();
    expect(status(panel.root)).toBe('Odrzucono moduł.');
    expect(value()).toBe('');
    expect(save).not.toHaveBeenCalled();
    save.mockRejectedValueOnce(new Error('Błąd zapisu.'));
    pickModule(panel.root, 'blaster', 0, 'ricochet');
    await flush();
    expect(status(panel.root)).toBe('Błąd zapisu.');
    expect(value()).toBe('ricochet');
    expect(manager.state.loadout.modules).toEqual({ blaster: ['ricochet'] });
  });

  it('montuje i usuwa moduły przez setLoadout i save, filtruje duplikaty oraz typ broni', async () => {
    const { manager, save, panel } = setup((m) => m.debugUnlockAll());
    const spy = vi.spyOn(manager, 'setLoadout');
    const value = (weapon: string, slot: number) =>
      slotValue(panel.root, weapon, slot);
    expect(row(panel.root, 'module:ricochet').textContent).toContain(
      'Rykoszet',
    );
    expect(
      panel.root.querySelectorAll('button[data-weapon="blaster"]'),
    ).toHaveLength(4);
    pickModule(panel.root, 'blaster', 0, 'ricochet');
    await flush();
    expect(spy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        modules: { blaster: ['ricochet'] },
      }),
    );
    expect(save).toHaveBeenCalledTimes(1);
    expect(value('blaster', 0)).toBe('ricochet');
    expect(slotOptions(panel.root, 'blaster', 1)).not.toContain('ricochet');
    pickModule(panel.root, 'blaster', 1, 'incendiary');
    await flush();
    expect(manager.state.loadout.modules.blaster).toEqual([
      'ricochet',
      'incendiary',
    ]);
    pickModule(panel.root, 'blaster', 0, '');
    await flush();
    expect(manager.state.loadout.modules.blaster).toEqual(['incendiary']);
    expect(value('blaster', 1)).toBe('incendiary');
    expect(value('blaster', 0)).toBe('');
    expect(
      panel.root.querySelector('[data-module-weapon="blaster"]')?.textContent,
    ).toContain('Ogniwo');
    expect(
      panel.root.querySelector('[data-module-weapon="blaster"]')?.textContent,
    ).toContain('Optyka');
    expect(
      panel.root.querySelector(
        '[data-module-weapon="blaster"] .workshop__module-description',
      )?.textContent,
    ).toBe('');
    expect(
      slotTrigger(panel.root, 'blaster', 1)
        .closest('.workshop__module-slot')
        ?.querySelector('.workshop__module-description')?.textContent,
    ).toContain('Trafienie podpala');
    pickGun(panel.root, 'primary', 'beam');
    await flush();
    expect(slotOptions(panel.root, 'beam', 1)).toEqual([
      '',
      'extendedCell',
      'incendiary',
      'overloadCapacitor',
    ]);
    pickGun(panel.root, 'secondary', '');
    await flush();
    expect(manager.state.loadout.modules).toEqual({});
    expect(
      panel.root.querySelector('button[data-weapon="blaster"]'),
    ).toBeNull();
    expect(save).toHaveBeenCalledTimes(5);
  });

  it('sloty nie oferują nieodblokowanych modułów', () => {
    const { panel } = setup();
    const trigger = panel.root.querySelector<HTMLButtonElement>(
      'button[data-weapon]',
    )!;
    expect(
      slotOptions(
        panel.root,
        trigger.dataset.weapon!,
        Number(trigger.dataset.slot),
      ),
    ).toEqual(['']);
  });
  it('kupuje rdzeń mocy, zakłada go i pozwala go zdjąć', async () => {
    const { manager, panel, save } = setup((m) => {
      m.debugAddData(390);
      m.debugGrantAchievement('pierwszy-zakup');
    });
    const trigger = () =>
      panel.root.querySelector<HTMLButtonElement>('[data-core-path="power"]')!;
    const select = (value: string) =>
      document.querySelector<HTMLElement>(
        `.ui-select__option[data-value="${value}"]`,
      );
    trigger().click();
    expect(select('echo')).toBeNull();
    trigger().click();
    expect(row(panel.root, 'core:homingMirror')).toBeNull();
    expect(row(panel.root, 'core:slashWave')).toBeNull();
    expect(row(panel.root, 'core:feedbackLoop').dataset.status).toBe(
      'achievement',
    );
    const offer = row(panel.root, 'core:echo');
    expect(offer.textContent).toContain('GEN II');
    offer.querySelector('button')!.click();
    await confirmModal();
    expect(manager.state).toMatchObject({ data: 0 });
    trigger().click();
    select('echo')!.click();
    await flush();
    expect(manager.loadout().cores).toEqual({ power: 'echo' });
    expect(save).toHaveBeenCalledTimes(2);
    trigger().click();
    select('')!.click();
    await flush();
    expect(manager.loadout().cores).toEqual({});
  });

  it('pokazuje NOX i poziom w nagłówku', () => {
    const { root } = setup((m) => {
      m.debugAddData(42);
    }).panel;
    expect(root.querySelector('[data-stat="data"] strong')!.textContent).toBe(
      '42',
    );
    expect(root.querySelector('[data-stat="level"] strong')!.textContent).toBe(
      '1',
    );
  });

  it('zakup bez waluty i poniżej poziomu jest nieaktywny (brak buyUnlock)', async () => {
    const { manager, panel } = setup();
    const spy = vi.spyOn(manager, 'buyUnlock');
    const poor = openCard(panel.root, 'weapon:rifle');
    expect(isDisabled(poor)).toBe(true);
    expect(row(panel.root, 'weapon:rifle').textContent).toContain(
      'Za mało NOX',
    );
    poor.click();
    expect(status(panel.root)).toBe('Za mało NOX');
    manager.debugAddData(1000);
    panel.refresh();
    const lowLevel = openCard(panel.root, 'weapon:scatter');
    expect(isDisabled(lowLevel)).toBe(true);
    expect(row(panel.root, 'weapon:scatter').textContent).toContain(
      'Wymagany poziom 2',
    );
    lowLevel.click();
    await flush();
    expect(document.querySelector('dialog.ui-modal')).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('zakup odejmuje walutę, zapisuje i pokazuje pozycję jako posiadaną w edytorze', async () => {
    const { manager, save, panel } = setup((m) => {
      m.debugAddData(100);
      m.debugGrantAchievement('pierwszy-zakup');
    });
    expect(gunOptions(panel.root, 'primary')).toEqual(['']);
    openCard(panel.root, 'weapon:rifle').click();
    // Zakup wymaga potwierdzenia: Anuluj nic nie zmienia, Kup kupuje.
    document
      .querySelector<HTMLButtonElement>(
        'dialog.ui-modal .ui-button--secondary',
      )!
      .click();
    await flush();
    expect(manager.state.data).toBe(100);
    expect(save).not.toHaveBeenCalled();
    openCard(panel.root, 'weapon:rifle').click();
    expect(document.querySelector('dialog.ui-modal')!.textContent).toContain(
      'Cena: 32 NOX',
    );
    await confirmModal();
    expect(manager.state.data).toBe(68);
    expect(manager.isUnlocked('weapon:rifle')).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
    expect(row(panel.root, 'weapon:rifle').textContent).toContain('Posiadane');
    expect(row(panel.root, 'weapon:rifle').querySelector('button')).toBeNull();
    expect(gunOptions(panel.root, 'primary')).toEqual(['', 'rifle']);
    expect(
      panel.root.querySelector('[data-stat="data"] strong')!.textContent,
    ).toBe('68');
    expect(status(panel.root)).toBe('Kupiono: M417N.');
  });

  it('broń podręczna nie trafia do slotu 2, a ostatniej broni nie da się zdjąć', async () => {
    const { manager, save, panel } = setup((m) => {
      m.debugAddData(10_000);
      m.debugAddXp(1_000_000);
      m.buyUnlock('weapon:rifle');
      m.buyPower('grab');
    });
    panel.refresh();
    const spy = vi.spyOn(manager, 'setLoadout');
    expect(gunOptions(panel.root, 'primary')).toEqual(['', 'rifle']);
    expect(gunOptions(panel.root, 'secondary')).toEqual([
      '',
      'blaster',
      'pistol',
    ]);
    expect(isDisabled(choice(panel.root, 'powers', 'push')!)).toBe(true);
    pickGun(panel.root, 'secondary', '');
    await flush();
    expect(spy).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    expect(status(panel.root)).toBe(
      'W ekwipunku musi zostać co najmniej jedna broń.',
    );
    expect(
      panel.root.querySelector('[data-slot="primary"] .workshop__strip-name')!
        .textContent,
    ).toBe('Pusty slot');
  });

  it('zmiana ekwipunku woła setLoadout i save, kolejność = kolejność wyboru', async () => {
    const { manager, save, panel } = setup((m) => {
      m.debugUnlockAll();
    });
    // Slot 2 przyjmuje broń główną, slot 3 podręczną (bez perka).
    const spy = vi.spyOn(manager, 'setLoadout');
    pickGun(panel.root, 'primary', 'rifle');
    await flush();
    pickGun(panel.root, 'secondary', 'pistol');
    await flush();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenCalledTimes(2);
    expect(manager.state.loadout.weapons).toEqual(['rifle', 'pistol']);
    expect(gunOptions(panel.root, 'secondary')).not.toContain('sniper');
    expect(
      [
        ...panel.root.querySelectorAll(
          '#workshop-pane-equipment .workshop__strip-name',
        ),
      ].map((node) => node.textContent),
    ).toEqual(['Ostrze plazmowe', 'M417N', 'Pistolet', 'Pusty slot']);
    pickGun(panel.root, 'primary', 'sniper');
    await flush();
    expect(manager.state.loadout.weapons).toEqual(['sniper', 'pistol']);
    choice(panel.root, 'powers', 'grab')!.click();
    await flush();
    expect(manager.state.loadout.powers).toEqual(['push', 'grab']);
    expect(manager.state.loadout.blade).toBe('plasmaBlade');
  });

  it('błąd zakupu i błąd setLoadout trafiają do linii statusu bez zmiany stanu', async () => {
    const { manager, save, panel } = setup((m) => m.debugAddData(500));
    vi.spyOn(manager, 'buyUnlock').mockImplementation(() => {
      throw new Error('Za mało NOX.');
    });
    openCard(panel.root, 'weapon:rifle').click();
    await confirmModal();
    expect(status(panel.root)).toBe('Za mało NOX.');
    expect(save).not.toHaveBeenCalled();

    manager.debugUnlockAll();
    panel.refresh();
    const before = manager.state.loadout;
    vi.spyOn(manager, 'setLoadout').mockImplementation(() => {
      throw new Error('Nieodblokowane (broń): rifle.');
    });
    pickGun(panel.root, 'primary', 'rifle');
    await flush();
    expect(status(panel.root)).toBe('Nieodblokowane (broń): rifle.');
    expect(manager.state.loadout).toEqual(before);
    expect(save).not.toHaveBeenCalled();
  });

  it('ukrywa wycofane ostrza i blokuje tylko gniazdo rdzenia ostrza plazmowego', () => {
    const { panel } = setup((m) => m.debugUnlockAll());
    for (const id of ['twinBlades', 'staffBlade']) {
      expect(
        panel.root.querySelector(`[data-unlock="blade:${id}"]`),
      ).toBeNull();
      expect(
        panel.root.querySelector(`[data-action="blade"][data-item="${id}"]`),
      ).toBeNull();
    }
    expect(panel.root.querySelector('[data-core-path="blade"]')).toBeNull();
    expect(panel.root.querySelector('[data-core-path="power"]')).not.toBeNull();
    expect(
      panel.root.querySelector('#workshop-pane-equipment')?.textContent,
    ).toContain('Ostrze podstawowe nie przyjmuje ulepszeń');
  });

  it('nazwy ostrzy pochodzą z tekstów, a spelli i ich slotów nie ma w sprzedaży', () => {
    const { panel } = setup();
    expect(row(panel.root, 'blade:plasmaBlade').textContent).toContain(
      'Ostrze plazmowe',
    );
    expect(panel.root.querySelector('[data-unlock^="power:"]')).toBeNull();
    expect(panel.root.querySelector('[data-unlock^="slot:"]')).toBeNull();
  });

  it('bez WebGL (jsdom) podgląd się nie tworzy, a panel działa i niesie atrybuty', () => {
    const { panel } = setup();
    const box = panel.root.querySelector<HTMLElement>(
      '[data-testid="weapon-preview"]',
    )!;
    expect(box.dataset.weapon).toBe('blaster');
    expect(box.dataset.modules).toBe('');
    expect(box.querySelector('canvas')!.hidden).toBe(true);
    expect(box.querySelector('p')!.hidden).toBe(false);
    expect(() => panel.refresh()).not.toThrow();
  });
});

describe('warsztat: nawigacja klawiaturą i padem, porównanie statystyk', () => {
  const tab = (root: HTMLElement, id: string) =>
    root.querySelector<HTMLButtonElement>(
      `[data-action="tab"][data-tab="${id}"]`,
    )!;
  const selectedTab = (root: HTMLElement) =>
    root
      .querySelector('[role="tab"][aria-selected="true"]')!
      .getAttribute('data-tab');

  it('stacja „Ekwipunek” otwiera ten sam panel na założonym sprzęcie', () => {
    const { manager } = setup();
    const panel = createEquipmentPanel({
      manager,
      save: () => Promise.resolve(),
      navigate: vi.fn(),
      close: vi.fn(),
    });
    panels.push(panel);
    document.body.append(panel.root);
    expect(selectedTab(panel.root)).toBe('equipment');
    expect(
      panel.root.querySelector<HTMLElement>('[data-pane="equipment"]')!.hidden,
    ).toBe(false);
  });

  it('kategorie to pionowa lista zakładek: strzałki góra/dół, Home/End i cycleTab (Q/E, LB/RB)', () => {
    const { panel } = setup((m) => m.debugAddData(100));
    const list = panel.root.querySelector('[role="tablist"]')!;
    expect(list.getAttribute('aria-orientation')).toBe('vertical');
    // Zakładka Wydobycie jest ukryta, gdy nie ma ofert.
    expect(tab(panel.root, 'extraction').hidden).toBe(true);
    expect(selectedTab(panel.root)).toBe('weapon');
    tab(panel.root, 'weapon').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect(selectedTab(panel.root)).toBe('module');
    expect(
      panel.root.querySelector<HTMLElement>('[data-pane="module"]')!.hidden,
    ).toBe(false);
    panel.cycleTab!(1);
    expect(selectedTab(panel.root)).toBe('equipment');
    panel.cycleTab!(1);
    expect(selectedTab(panel.root)).toBe('unlocks');
    panel.cycleTab!(1);
    expect(selectedTab(panel.root)).toBe('builds');
    expect(panel.root.querySelector('#workshop-pane-builds')).not.toBeNull();
    panel.cycleTab!(1);
    expect(selectedTab(panel.root)).toBe('squad');
    expect(panel.root.querySelector('#workshop-pane-squad')).not.toBeNull();
    panel.cycleTab!(1);
    expect(selectedTab(panel.root)).toBe('drone');
    expect(panel.root.querySelector('#workshop-pane-drone')).not.toBeNull();
    panel.cycleTab!(1);
    expect(selectedTab(panel.root)).toBe('klaser');
    expect(panel.root.querySelector('#workshop-pane-klaser')).not.toBeNull();
    panel.cycleTab!(1);
    // Zapętlenie pomija ukrytą zakładkę Wydobycie.
    expect(selectedTab(panel.root)).toBe('weapon');
    panel.cycleTab!(-1);
    expect(selectedTab(panel.root)).toBe('klaser');
    panel.cycleTab!(-1);
    expect(selectedTab(panel.root)).toBe('drone');
    panel.cycleTab!(-1);
    expect(selectedTab(panel.root)).toBe('squad');
    panel.cycleTab!(-1);
    expect(selectedTab(panel.root)).toBe('builds');
  });

  it('wiersz sklepu wybiera się Enterem, a karta pokazuje ▲ lepiej i ▼ gorzej', () => {
    const { panel } = setup((m) => m.debugAddData(500));
    // Pistolet porównuje się z Blasterem, który wyparłby ze slotu 3.
    const rifle = panel.root.querySelector<HTMLElement>(
      '[data-key="row:weapon:pistol"]',
    )!;
    rifle.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    const better = panel.root.querySelector<HTMLElement>(
      '.workshop__trend[data-trend="better"]',
    )!;
    const worse = panel.root.querySelector<HTMLElement>(
      '.workshop__trend[data-trend="worse"]',
    )!;
    expect(better.textContent).toContain('▲');
    expect(better.textContent).toContain('lepiej');
    expect(worse.textContent).toContain('▼');
  });
});
