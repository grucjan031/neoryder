// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SpellLab } from '../../src/balance/spellLab';
import {
  defaultMinimap,
  loadSettings,
  saveSettings,
  settingsSchema,
} from '../../src/core/save';
import { tuning } from '../../src/core/tuning';
import { Minimap, type AddMark, type MinimapMark } from '../../src/ui/minimap';
import {
  addSummonMarks,
  addUnitMarks,
  openGoals,
} from '../../src/ui/minimapMarks';

/** Płótno zastępcze: liczy rysunki, reszta operacji nic nie robi. */
const calls = { drawImage: 0, font: 0, rotate: [] as number[] };
function fakeContext(): CanvasRenderingContext2D {
  return new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) =>
      target[key] ??
      ((...args: number[]) => {
        if (key === 'drawImage') calls.drawImage++;
        if (key === 'rotate') calls.rotate.push(args[0]!);
      }),
    set: (target, key: string, value) => {
      if (key === 'font') calls.font++;
      target[key] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}
let created = 0;
beforeEach(() => {
  calls.drawImage = calls.font = 0;
  calls.rotate = [];
  created = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
    created++;
    return fakeContext() as never;
  });
  const settings = loadSettings();
  settings.minimap = defaultMinimap();
  saveSettings(settings);
});
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

const layout = {
  playerSpawn: { x: 0, y: 0, z: 0 },
  blocks: [
    {
      position: { x: 0, y: -0.1, z: 0 },
      size: { x: 20, y: 0.2, z: 20 },
      walkable: true,
    },
  ],
};
const view = { x: 0, y: 0, z: 0, yaw: 0.7 };
const root = () =>
  document.querySelector<HTMLElement>('[data-minimap].minimap');
const make = (marks: (add: AddMark) => void = () => {}) =>
  new Minimap({ layout, marks });

it('rzut, obręcz i napis powstają raz, klatka tylko je obraca', () => {
  const map = make();
  map.render(view, true);
  // Tarcza, obręcz, litera północy i jeden rzut piętra.
  expect(created).toBe(4);
  expect(calls.font).toBe(1);
  const width = vi.spyOn(HTMLCanvasElement.prototype, 'width', 'set');
  calls.drawImage = 0;
  // Ukrycie i powrót też nie odtwarzają płótna: to kosztowało dziesiątki ms.
  for (const visible of [true, true, false, true]) map.render(view, visible);
  expect(calls.drawImage).toBe(3 * 3);
  expect(created).toBe(4);
  expect(calls.font).toBe(1);
  expect(width).not.toHaveBeenCalled();
  expect(calls.rotate).toContain(0.7);
  map.dispose();
  expect(root()).toBeNull();
});

it('widoczność odsuwa panele HUD, ukrycie i sprzątanie oddają miejsce', () => {
  const map = make();
  map.render(view, true);
  const html = document.documentElement;
  expect(root()!.hidden).toBe(false);
  expect(root()!.getAttribute('aria-hidden')).toBe('true');
  expect(html.dataset.minimap).toBe('on');
  map.render(view, false);
  expect(root()!.hidden).toBe(true);
  expect(html.dataset.minimap).toBeUndefined();
  map.render(view, true);
  map.dispose();
  expect(html.dataset.minimap).toBeUndefined();
});

it('ustawienia działają od razu: wyłączenie, rozmiar i stała północ', () => {
  const map = make();
  const s = loadSettings();
  map.render(view, true);
  const html = document.documentElement;
  const medium = html.style.getPropertyValue('--minimap-size');
  s.minimap.size = 'large';
  s.minimap.rotate = false;
  calls.rotate = [];
  map.render(view, true);
  expect(
    parseInt(html.style.getPropertyValue('--minimap-size')),
  ).toBeGreaterThan(parseInt(medium));
  expect(calls.rotate).not.toContain(0.7);
  // Stała północ: obraca się strzałka gracza.
  expect(calls.rotate).toContain(-0.7);
  s.minimap.enabled = false;
  map.render(view, true);
  expect(root()!.hidden).toBe(true);
  map.dispose();
});

it('stary zapis i zepsute pole dostają ustawienia domyślne', () => {
  const parsed = settingsSchema.parse({ minimap: { size: 'olbrzymia' } });
  expect(parsed.minimap).toEqual({
    enabled: true,
    size: 'medium',
    rotate: true,
  });
  expect(settingsSchema.parse({}).minimap).toEqual(defaultMinimap());
});

it('jednostki: rodzaj znaku, interpolacja, bez ukrytych i powalonych', () => {
  const at = (x: number) => ({ position: { x, y: 0, z: 0 } });
  const enemy = (definition: object, extra: object = {}) => ({
    removed: false,
    definition,
    previous: at(0),
    current: { ...at(2), state: 'chase', ...extra },
  });
  const found: [MinimapMark, number][] = [];
  addUnitMarks(
    (kind, p) => found.push([kind, p.x]),
    {
      forEach: (cb: (e: never) => void) =>
        [
          enemy({}),
          enemy({ elite: true }),
          { ...enemy({}), traits: ['beacon'] },
          enemy({ boss: {} }),
          enemy({}, { cloak: { hidden: true } }),
        ].forEach((e) => cb(e as never)),
    } as never,
    {
      forEachPose: (cb: (...args: never[]) => void) => {
        cb({ down: false } as never, at(4) as never, at(6) as never);
        cb({ down: true } as never, at(4) as never, at(6) as never);
      },
    } as never,
    0.5,
  );
  expect(found).toEqual([
    ['enemy', 1],
    ['elite', 1],
    ['elite', 1],
    ['boss', 1],
    ['ally', 5],
  ]);
});

it.each(['spectralWolf', 'quantumAllies'])(
  'przywołańcy (%s) mają znak sojusznika, dopóki trwają',
  async (id) => {
    const lab = await SpellLab.create(id, {
      enemies: [{ x: 0, z: -5, hp: 1e5 }],
    });
    const kinds = () => {
      const found: MinimapMark[] = [];
      addSummonMarks((kind) => found.push(kind), [null, lab.power], 1);
      return found;
    };
    try {
      expect(kinds()).toEqual([]);
      lab.cast();
      lab.run(0.5);
      expect(new Set(kinds())).toEqual(new Set(['ally']));
      lab.run(20);
      expect(kinds()).toEqual([]);
    } finally {
      lab.dispose();
    }
  },
);

it('cele: tylko odblokowane, nieukończone i z pozycją', () => {
  const goal = (id: string, position: object | null) => ({ id, position });
  const goals = [
    goal('a', { x: 1, y: 0, z: 0 }),
    goal('b', { x: 2, y: 0, z: 0 }),
    goal('c', { x: 3, y: 0, z: 0 }),
    goal('d', null),
  ];
  expect(
    openGoals({
      mission: { objectives: goals },
      ids: ['a', 'b', 'c', 'd'],
      objectives: { a: 'done', b: 'pending', c: 'pending', d: 'pending' },
      unlocked: (o: { id: string }) => o.id !== 'c',
      position: (o: { position: object }) => o.position,
    } as never),
  ).toEqual([{ x: 2, y: 0, z: 0 }]);
});

it('rozmiary tarczy rosną, a niskie okno je zmniejsza', () => {
  const { small, medium, large } = tuning.ui.minimap.sizePx;
  expect(small < medium && medium < large).toBe(true);
  expect(tuning.ui.minimap.lowWindowScale).toBeLessThan(1);
});
