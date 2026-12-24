// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MetaManager } from '../../src/progression/meta';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { hideoutUpgrades } from '../../src/progression/hideout';
import { createUpgradesPanel } from '../../src/ui/hub/upgradesPanel';
import type { HubPanel } from '../../src/ui/hub/hubPanel';
import text from '../../src/data/ui/hideout.pl.json';

vi.mock('../../src/audio/uiSounds', () => ({ playUiSound: vi.fn() }));
const panels: HubPanel[] = [];
afterEach(() => {
  panels.splice(0).forEach((panel) => panel.dispose());
  document.body.replaceChildren();
});
const flush = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
function setup(
  data = 1000,
  save = vi.fn(() => Promise.resolve()),
  max = false,
) {
  const state = createStarterMetaState();
  state.data = data;
  if (max)
    state.hideout = {
      tiers: Object.fromEntries(
        hideoutUpgrades.facilities.map((f) => [f.id, f.tiers.length]),
      ),
      carry: 0,
      earned: 123,
    };
  const manager = new MetaManager(state);
  const panel = createUpgradesPanel({
    manager,
    save,
    navigate: vi.fn(),
    close: vi.fn(),
  });
  panels.push(panel);
  document.body.append(panel.root);
  const button = (id: string) =>
    panel.root.querySelector<HTMLButtonElement>(
      `button[data-facility="${id}"]`,
    )!;
  return { manager, panel, save, button };
}

describe('panel rozbudowy', () => {
  it('rysuje sześć placówek, ich znaki, stopnie i dziesięć segmentów poziomu', () => {
    const { panel } = setup();
    expect(panel.root.querySelectorAll('article')).toHaveLength(6);
    expect(panel.root.querySelectorAll('svg')).toHaveLength(6);
    expect(panel.root.querySelectorAll('.upgrades__tiers span')).toHaveLength(
      18,
    );
    expect(
      panel.root.querySelectorAll('.upgrades__segments span'),
    ).toHaveLength(10);
    expect(panel.root.textContent).toContain(text.levels[0]);
    expect(panel.root.textContent).toContain('Do poziomu 2: 1 zakup');
    expect(panel.root.textContent).toContain('24 h');
  });
  it('kupuje, zapisuje i zachowuje fokus na tej samej karcie po odświeżeniu', async () => {
    const { panel, manager, save, button } = setup();
    button('hackers').focus();
    button('hackers').click();
    await flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(manager.state.hideout?.tiers.hackers).toBe(1);
    expect(manager.state.data).toBe(920);
    expect(panel.root.querySelector('[role="status"]')?.textContent).toBe(
      text.panel.built,
    );
    expect(document.activeElement).toBe(button('hackers'));
    expect(
      panel.root.querySelectorAll('.upgrades__segments .is-filled'),
    ).toHaveLength(2);
    expect(panel.root.textContent).toContain('Do poziomu 3: 2 zakupy');
    expect(
      panel.root
        .querySelector('article[data-facility="hackers"]')
        ?.classList.contains('upgrades__flash'),
    ).toBe(true);
  });
  it('opisuje blokady kosztu, poziomu i maksymalnego stopnia bez zakupu', async () => {
    const { panel, manager, save, button } = setup(0);
    expect(button('hackers').getAttribute('aria-disabled')).toBe('true');
    expect(button('miners').getAttribute('aria-disabled')).toBe('true');
    expect(panel.root.textContent).toContain('Brakuje 80 NOX');
    expect(panel.root.textContent).toContain('Wymaga poziomu kryjówki 2');
    button('hackers').click();
    button('miners').click();
    await flush();
    expect(save).not.toHaveBeenCalled();
    expect(manager.state.hideout).toBeUndefined();
    const full = setup(
      1000,
      vi.fn(() => Promise.resolve()),
      true,
    );
    expect(full.panel.root.textContent).toContain(text.panel.levelMax);
    expect(full.button('hackers').getAttribute('aria-disabled')).toBe('true');
    full.button('hackers').click();
    expect(full.save).not.toHaveBeenCalled();
  });
  it('blokuje ponowny zakup oraz inną kartę w trakcie zapisu', async () => {
    let finish!: () => void;
    const save = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const { manager, button } = setup(1000, save);
    button('hackers').click();
    expect(button('hackers').getAttribute('aria-disabled')).toBe('true');
    button('hackers').click();
    button('radio').click();
    expect(manager.state.hideout?.tiers).toEqual({ hackers: 1 });
    expect(save).toHaveBeenCalledTimes(1);
    finish();
    await flush();
    expect(button('hackers').getAttribute('aria-disabled')).toBe('false');
  });
  it('pokazuje błąd zapisu i ponawia sam zapis bez ponownego pobrania NOX', async () => {
    const save = vi
      .fn(() => Promise.resolve())
      .mockRejectedValueOnce(new Error('dysk'));
    const { panel, manager, button } = setup(1000, save);
    button('hackers').click();
    await flush();
    expect(panel.root.querySelector('[role="status"]')?.textContent).toBe(
      text.panel.saveError,
    );
    button('hackers').click();
    await flush();
    expect(save).toHaveBeenCalledTimes(2);
    expect(manager.state.data).toBe(920);
    expect(manager.state.hideout?.tiers.hackers).toBe(1);
    expect(panel.root.querySelector('[role="status"]')?.textContent).toBe(
      text.panel.built,
    );
  });
  it('nie odtwarza usuniętego panelu po zakończeniu zapisu', async () => {
    let finish!: () => void;
    const { panel, button } = setup(
      1000,
      vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      ),
    );
    button('hackers').click();
    panel.dispose();
    finish();
    await flush();
    expect(panel.root.childElementCount).toBe(0);
  });
});
