// @vitest-environment jsdom
import hideoutData from '../../src/data/hub/hideout.json';
import { afterEach, expect, it } from 'vitest';
import {
  freeCorner,
  HubMap,
  placeLabels,
  wrapCaption,
} from '../../src/ui/hubMap';
import { loadHubLayout } from '../../src/world/hubSchema';

const layout = loadHubLayout(hideoutData);
afterEach(() => document.body.replaceChildren());

it('startuje ukryty, ma rolę dialogu i tytuł; toggle otwiera i zamyka', () => {
  const map = new HubMap(layout, document.body);
  const root = document.querySelector<HTMLElement>('.hub-map')!;
  expect(root.hidden).toBe(true);
  expect(root.getAttribute('role')).toBe('dialog');
  expect(root.getAttribute('aria-label')).toBe('Plan stacji Kamienna');
  map.toggle();
  expect(map.isOpen).toBe(true);
  expect(root.querySelector('h2')?.textContent).toBe('Plan stacji Kamienna');
  expect(root.textContent).toContain('M — zamknij');
  expect(root.querySelectorAll('.hub-map__zone')).toHaveLength(
    layout.zones!.length,
  );
  expect(root.querySelectorAll('.hub-map__station')).toHaveLength(
    layout.stations.length,
  );
  map.toggle();
  expect(map.isOpen).toBe(false);
  map.dispose();
});

it('znacznik gracza przesuwa się bez przebudowy SVG', () => {
  const map = new HubMap(layout, document.body);
  map.toggle();
  const svg = document.querySelector('.hub-map__svg')!;
  const zone = svg.querySelector('.hub-map__zone')!;
  const player = svg.querySelector('.hub-map__player')!;
  const before = player.getAttribute('transform');
  map.update({ x: 10, z: 10 }, 1);
  expect(player.getAttribute('transform')).not.toBe(before);
  expect(document.querySelector('.hub-map__svg')).toBe(svg);
  expect(svg.querySelector('.hub-map__zone')).toBe(zone);
  expect(svg.querySelector('.hub-map__player')).toBe(player);
  map.dispose();
});

it('Esc zamyka plan, a dispose usuwa nakładkę', () => {
  const map = new HubMap(layout, document.body);
  map.toggle();
  window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape' }));
  expect(map.isOpen).toBe(false);
  map.dispose();
  expect(document.querySelector('.hub-map')).toBeNull();
});

it('żaden podpis stacji nie zasłania innego podpisu ani znacznika', () => {
  const map = new HubMap(layout, document.body);
  map.toggle();
  const num = (el: Element, key: string) => Number(el.getAttribute(key));
  const stations = [...document.querySelectorAll('.hub-map__station')].map(
    (g) => {
      const pad = g.querySelector('rect')!;
      const mark = g.querySelector('circle')!;
      return {
        id: g.getAttribute('data-station'),
        x0: num(pad, 'x'),
        y0: num(pad, 'y'),
        x1: num(pad, 'x') + num(pad, 'width'),
        y1: num(pad, 'y') + num(pad, 'height'),
        cx: num(mark, 'cx'),
        cy: num(mark, 'cy'),
      };
    },
  );
  const hits: string[] = [];
  for (const a of stations)
    for (const b of stations) {
      if (a === b) continue;
      if (a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0)
        hits.push(`${a.id} na ${b.id}`);
      if (b.cx > a.x0 && b.cx < a.x1 && b.cy > a.y0 && b.cy < a.y1)
        hits.push(`${a.id} na znaczniku ${b.id}`);
    }
  expect(hits).toEqual([]);
  map.dispose();
});

it('podpis strefy łamie się na słowa, a długie słowo maleje', () => {
  expect(wrapCaption('Bar Ostatni Kurs', 18).lines).toEqual([
    'Bar Ostatni',
    'Kurs',
  ]);
  const long = wrapCaption('Serwerownia', 12);
  expect(long.lines).toEqual(['Serwerownia']);
  expect(long.font).toBeLessThan(2);
});

it('podpis stacji omija nazwę strefy, a lista spraw staje w wolnym rogu', () => {
  const mark = { x: 50, y: 50, w: 16 };
  const [free] = placeLabels([mark], 100);
  // Nazwa strefy dokładnie tam, gdzie podpis stanąłby bez niej.
  const caption = { x: free!.x, y: free!.y, w: 16, h: 3 };
  const [label] = placeLabels([mark], 100, [caption]);
  expect(label).not.toEqual(free);
  // Skrzydło u góry po lewej, wysoka hala po prawej: wolny jest dół po lewej.
  const corner = freeCorner([
    { x: 0, y: 0, w: 0.5, h: 0.3 },
    { x: 0.5, y: 0, w: 0.5, h: 0.5 },
  ]);
  expect(corner).toEqual({ x: 0, y: 0.5 });
});
