// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createStarterMetaState } from '../../src/progression/progressionSchema';
import { bestiaryEntries } from '../../src/progression/bestiaryCatalog';
import {
  BestiaryScreen,
  bestiaryProgress,
} from '../../src/ui/bestiary/bestiaryScreen';
import { createTrophiesPanel } from '../../src/ui/hub/trophiesPanel';

const tally = { assaulter: 0, hunter: 3, bomber: 15, kane: 1 };

function open(data: Record<string, number> = tally) {
  const shown: [string | null, boolean][] = [];
  let disposed = 0;
  const screen = new BestiaryScreen({
    tally: data,
    path: 'Menu',
    preview: () => ({
      element: document.createElement('canvas'),
      show: (id, silhouette) => shown.push([id, silhouette]),
      rotate: () => {},
      dispose: () => disposed++,
    }),
  });
  const tile = (id: string) =>
    screen.root.querySelector<HTMLButtonElement>(
      `.bestiary-tile[data-id="${id}"]`,
    )!;
  const card = () => screen.root.querySelector('.bestiary__card')!;
  const section = (id: string) =>
    card().querySelector(`[data-section="${id}"]`);
  const key = (name: string) =>
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true }),
    );
  return {
    screen,
    shown,
    disposed: () => disposed,
    tile,
    card,
    section,
    key,
  };
}

describe('ekran bestiariusza', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => document.body.replaceChildren());

  it('pokazuje licznik, stany kafelków i tyle treści, ile odsłonięto', () => {
    const t = open();
    expect(t.screen.root.textContent).toContain(
      `Poznani 4/${bestiaryEntries.length}`,
    );
    expect(
      t.screen.root.querySelector(
        '[data-family="attackers"] .bestiary-family__count',
      )!.textContent,
    ).toBe('3/10');
    expect(t.tile('gunner').textContent).toContain('???');
    expect(t.tile('gunner').dataset.state).toBe('unknown');

    t.tile('gunner').click();
    expect(t.shown.at(-1)).toEqual(['gunner', true]);
    expect(t.card().textContent).not.toContain('Strzelec ·');
    expect(t.section('line')).toBeNull();

    t.tile('assaulter').click();
    expect(t.shown.at(-1)).toEqual(['assaulter', false]);
    expect(t.section('line')).not.toBeNull();
    expect(t.section('counter')).toBeNull();

    t.tile('hunter').click();
    expect(t.section('counter')).not.toBeNull();
    expect(t.section('weak')).not.toBeNull();
    expect(t.section('lore')).toBeNull();
    expect(t.section('numbers')).toBeNull();

    t.tile('bomber').click();
    expect(t.section('lore')).not.toBeNull();
    expect(t.section('numbers')!.textContent).toContain('30');

    // Boss zbadany dopiero po trzech zwycięstwach.
    t.tile('kane').click();
    expect(t.section('counter')).not.toBeNull();
    expect(t.section('lore')).toBeNull();
    t.screen.close();
  });

  it('klawiatura chodzi po kafelkach i rodzinach', () => {
    const t = open({ assaulter: 0 });
    expect(document.activeElement).toBe(t.tile('assaulter'));
    t.key('ArrowRight');
    expect(document.activeElement).toBe(t.tile('hunter'));
    t.key('ArrowDown');
    expect(document.activeElement).toBe(t.tile('bomber'));
    t.key('End');
    expect(document.activeElement).toBe(t.tile('twin'));
    t.screen.root.dispatchEvent(
      Object.assign(new KeyboardEvent('keydown', { code: 'KeyE' }), {}),
    );
    expect(document.activeElement).toBe(t.tile('assaulter'));
    expect(t.card().getAttribute('data-id')).toBe('assaulter');
    t.screen.close();
  });

  it('znacznik „nowe” znika po otwarciu wpisu i nie wraca', () => {
    const first = open();
    expect(first.tile('hunter').querySelector('.bestiary-tile__new')).not.toBe(
      null,
    );
    first.tile('hunter').click();
    expect(
      first.tile('hunter').querySelector('.bestiary-tile__new'),
    ).toBeNull();
    expect(
      first.tile('gunner').querySelector('.bestiary-tile__new'),
    ).toBeNull();
    first.screen.close();
    const again = open();
    expect(
      again.tile('hunter').querySelector('.bestiary-tile__new'),
    ).toBeNull();
    again.screen.close();
  });

  it('zamknięcie zwalnia podgląd i usuwa okno', () => {
    const t = open();
    t.screen.root.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(t.disposed()).toBe(1);
    expect(document.querySelector('.bestiary')).toBeNull();
    t.screen.close();
    expect(t.disposed()).toBe(1);
  });

  it('stacja trofeów ma zakładkę z licznikami i wejściem do albumu', () => {
    const state = { ...createStarterMetaState(), bestiary: tally };
    const panel = createTrophiesPanel({ manager: { state } });
    document.body.append(panel.root);
    panel.cycleTab!(1);
    expect(panel.root.textContent).toContain(bestiaryProgress(tally));
    panel.root.querySelector<HTMLButtonElement>('.trophy-panel__open')!.click();
    expect(document.querySelector('dialog.bestiary')).not.toBeNull();
    panel.dispose();
    expect(document.querySelector('dialog.bestiary')).toBeNull();
  });
});
