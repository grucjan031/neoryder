// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/events';
import { AssaultView } from '../../src/ui/assaultUi';
import { ConquestView } from '../../src/ui/conquestUi';
import { setText } from '../../src/ui/domText';
import { HeistView } from '../../src/ui/heistUi';
import { MissionHud } from '../../src/ui/missionUi';
import { PrototypeHud } from '../../src/ui/prototypeHud';
import { Assault } from '../../src/world/assault';
import { Conquest } from '../../src/world/conquest';
import { Heist } from '../../src/world/heist';
import { MissionObjectives } from '../../src/world/missionObjectives';
import { missionDefinitions } from '../../src/world/missions';
import {
  assaultDefinition,
  conquestMode,
  heistMode,
} from '../../src/world/modes';
import { heistForArena, modeForArena } from '../../src/world/modeSchema';
import { roomDefinitions } from '../../src/world/rooms';

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** Wymiany węzłów tekstu i dzieci podczas `run`: to one unieważniają style i układ HUD-u. */
function writes(run: () => void): number {
  const observer = new MutationObserver(() => {});
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
  });
  run();
  const count = observer.takeRecords().length;
  observer.disconnect();
  return count;
}

it('setText wpisuje tekst tylko przy zmianie', () => {
  const node = document.createElement('p');
  document.body.append(node);
  expect(writes(() => setText(node, 'A'))).toBeGreaterThan(0);
  expect(writes(() => setText(node, 'A'))).toBe(0);
  expect(writes(() => setText(node, 'B'))).toBeGreaterThan(0);
  expect(node.textContent).toBe('B');
});

const room = roomDefinitions.get('combatRing')!;
const huds: Record<string, () => { update(): void; dispose(): void }> = {
  'ładunku i transmisji': () => {
    const hud = new PrototypeHud();
    return {
      update: () =>
        hud.update({
          title: 'Wagon',
          status: 'Pchaj wagon',
          detail: '120 m',
          hp: { label: 'Stan', current: 80, max: 100 },
          bar: { label: 'Trasa', value: 0.4 },
          outcome: null,
        }),
      dispose: () => hud.dispose(),
    };
  },
  Szturmu: () =>
    new AssaultView(
      new Assault(assaultDefinition, { signal: vi.fn(), explode: vi.fn() }),
    ),
  Podboju: () => {
    const context: object = new Proxy(
      {},
      { get: () => () => {}, set: () => true },
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as CanvasRenderingContext2D,
    );
    const bus = new EventBus();
    return new ConquestView(
      new Conquest(modeForArena(conquestMode, room), bus),
      bus,
    );
  },
  'Kradzieży rdzenia': () => {
    const view = new HeistView(new Heist(heistForArena(heistMode, room)));
    return {
      update: () => view.update({ x: 4, y: 0, z: 9 }, 0.3),
      dispose: () => view.dispose(),
    };
  },
  misji: () => {
    const mission = missionDefinitions.get('m01-maszty')!;
    const hud = new MissionHud(
      new MissionObjectives(
        mission,
        mission.objectives.map((o) => o.id),
        {},
        { signal() {}, explode() {} },
        1.6,
        1,
      ),
    );
    return { update: () => hud.step(), dispose: () => hud.dispose() };
  },
};
it.each(Object.keys(huds))(
  'HUD %s nie zapisuje tekstu, gdy stan się nie zmienił',
  (name) => {
    const hud = huds[name]!();
    hud.update();
    expect(document.body.textContent).not.toBe('');
    expect(
      writes(() => {
        for (let frame = 0; frame < 5; frame++) hud.update();
      }),
    ).toBe(0);
    hud.dispose();
  },
);

it('misje wpisują tekst HUD-u przez setText', () => {
  const direct = readFileSync('src/scenes/mission.ts', 'utf8')
    .split('\n')
    .filter((line) => /\.textContent =(?!=)/.test(line))
    .map((line) => line.trim());
  // Przycisk powrotu powstaje raz, na ekranie błędu.
  expect(direct).toEqual(['back.textContent = copy.back;']);
});
