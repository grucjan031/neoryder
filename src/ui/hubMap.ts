import { z } from 'zod';
import { resolveBindings } from '../core/input';
import { loadSettings } from '../core/save';
import textData from '../data/ui/meta.pl.json';
import { hubMapFrame, hubMapModel, hubMapPlayer } from '../world/hubMap';
import type { HubMapFrame, HubMapPlayer } from '../world/hubMap';
import type { HubLayout } from '../world/hubSchema';
import inputText from '../data/ui/input.pl.json';
import { setInputHint } from './inputGlyphs';
import './hubMap.css';

const text = z
  .object({
    hub: z.object({
      map: z.object({
        kicker: z.string(),
        title: z.string(),
        hint: z.string(),
        padHint: z.string(),
        north: z.string(),
        legendLabel: z.string(),
        legendStation: z.string(),
        legendProp: z.string(),
        legendPlayer: z.string(),
      }),
    }),
  })
  .parse(textData).hub.map;

/** Drobne sprawy na planie: lista w wolnym rogu i numerowane znaczniki, dokąd iść. */
export interface HubMapFavors {
  title: string;
  empty: string;
  items: {
    title: string;
    note: string;
    at: { x: number; z: number } | null;
  }[];
  /** Np. „Załatwione 3/12”. */
  summary: string;
}

/** Podgląd planu stacji wstrzykiwany do `HubScene` (w testach atrapa). */
export interface HubMapView {
  readonly isOpen: boolean;
  toggle(): void;
  close(): void;
  setFavors?(favors: HubMapFavors): void;
  /** Wywoływane co klatkę renderu; przesuwa tylko znacznik gracza i tylko przy otwartym planie. */
  update(pos: { x: number; z: number }, yaw: number): void;
  dispose(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Wysokość viewBox; szerokość to VIEW × aspect, więc jednostka jest jednakowa w obu osiach. */
const VIEW = 100;
const STATION_FONT = 2.7;
const LABEL_H = STATION_FONT + 1.1;
const MARK_R = 1.6;
const num = (value: number): string => String(Math.round(value * 1000) / 1000);

function svgEl<K extends keyof SVGElementTagNameMap>(
  name: K,
  attrs: Record<string, string> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

interface Label {
  x: number;
  y: number;
  w: number;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Największy wolny prostokąt planu sięgający prawego dolnego rogu (ułamki planu): miejsce na listę spraw.
 * Po rozbudowie kryjówki strefy się przesuwają, więc nie da się wpisać go na stałe.
 */
export function freeCorner(zones: readonly Box[]): { x: number; y: number } {
  let best = { x: 0.5, y: 1 };
  for (const x of [0, ...zones.map((zone) => zone.x + zone.w)]) {
    const y = Math.max(
      0,
      ...zones
        .filter((zone) => zone.x + zone.w > x + 1e-6)
        .map((zone) => zone.y + zone.h),
    );
    if ((1 - x) * (1 - y) > (1 - best.x) * (1 - best.y)) best = { x, y };
  }
  return best;
}

/** Najwięcej prób układania podpisów; przy zwykłym układzie wystarcza kilkanaście. */
const LABEL_TRIES = 20000;

/**
 * Podpisy stacji przy znacznikach: pierwszy układ, w którym żaden nie zasłania
 * innego podpisu, cudzego znacznika ani nazwy strefy (`captions`). Gdy takiego nie ma, nazwy stref
 * schodzą na drugi plan, a w ostateczności każdy bierze pierwsze wolne miejsce.
 */
export function placeLabels(
  marks: readonly { x: number; y: number; w: number }[],
  width: number,
  captions: readonly Box[] = [],
): Label[] {
  const gap = MARK_R + 0.8;
  const covered = (a: Label): number =>
    captions.reduce(
      (sum, b) =>
        sum +
        Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
          Math.max(0, Math.min(a.y + LABEL_H, b.y + b.h) - Math.max(a.y, b.y)),
      0,
    );
  const spotsOf = ({ x, y, w }: (typeof marks)[number]): Label[] => [
    { x: x - w / 2, y: y + gap, w },
    { x: x - w / 2, y: y - gap - LABEL_H, w },
    { x: x + gap, y: y - LABEL_H / 2, w },
    { x: x - gap - w, y: y - LABEL_H / 2, w },
    { x: x - MARK_R, y: y + gap, w },
    { x: x + MARK_R - w, y: y + gap, w },
    { x: x - MARK_R, y: y - gap - LABEL_H, w },
    { x: x + MARK_R - w, y: y - gap - LABEL_H, w },
    ...(captions.length
      ? [
          { x: x - w / 2, y: y + gap + LABEL_H, w },
          { x: x - w / 2, y: y - gap - 2 * LABEL_H, w },
          { x: x + gap, y: y + MARK_R, w },
          { x: x - gap - w, y: y + MARK_R, w },
          { x: x + gap, y: y - MARK_R - LABEL_H, w },
          { x: x - gap - w, y: y - MARK_R - LABEL_H, w },
        ]
      : []),
  ];
  const spots = marks.map((mark) =>
    spotsOf(mark)
      .map((spot) => ({ spot, cost: covered(spot) }))
      .sort((a, b) => a.cost - b.cost),
  );
  const free = (a: Label, own: number, placed: readonly Label[]): boolean =>
    a.x >= 0 &&
    a.x + a.w <= width &&
    placed.every(
      (b) =>
        a.x >= b.x + b.w ||
        a.x + a.w <= b.x ||
        a.y >= b.y + LABEL_H ||
        a.y + LABEL_H <= b.y,
    ) &&
    marks.every(
      (m, i) =>
        i === own ||
        m.x + MARK_R <= a.x ||
        m.x - MARK_R >= a.x + a.w ||
        m.y + MARK_R <= a.y ||
        m.y - MARK_R >= a.y + LABEL_H,
    );
  let tries = 0;
  const fit = (
    limit: number,
    placed: readonly Label[] = [],
  ): readonly Label[] | null => {
    const own = placed.length;
    if (own === marks.length) return placed;
    for (const { spot, cost } of spots[own]!) {
      if (cost > limit) break;
      if (tries-- <= 0) return null;
      if (!free(spot, own, placed)) continue;
      const done = fit(limit, [...placed, spot]);
      if (done) return done;
    }
    return null;
  };
  for (const limit of [0, 1, 4, Infinity]) {
    tries = LABEL_TRIES;
    const full = fit(limit);
    if (full) return [...full];
  }
  const placed: Label[] = [];
  spots.forEach((list, own) => {
    const spot = list.find((at) => free(at.spot, own, placed)) ?? list[0]!;
    placed.push(spot.spot);
  });
  return placed;
}

const ZONE_FONT = 2;
const ZONE_FONT_MIN = 1.35;
/** Szerokość wielkiej litery względem rozmiaru pisma (z odstępem). */
const ZONE_CHAR = 0.74;

/** Podpis strefy mieści się w jej prostokącie: łamie się na słowa, a potem maleje. */
export function wrapCaption(
  label: string,
  width: number,
): { lines: string[]; font: number } {
  // Jednoliterowe „i”, „z” trzyma się następnego słowa.
  const words = label.replace(/(^| )(\p{L}) /gu, '$1$2\u00a0').split(' ');
  const longest = Math.max(...words.map((word) => word.length));
  const font = Math.max(
    ZONE_FONT_MIN,
    Math.min(ZONE_FONT, width / (longest * ZONE_CHAR)),
  );
  const chars = Math.max(longest, Math.floor(width / (font * ZONE_CHAR)));
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + 1 + word.length <= chars)
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return { lines, font };
}

/** Nakładka „Plan stacji” (M): SVG budowany raz, w klatce przesuwa się tylko znacznik gracza. */
export class HubMap implements HubMapView {
  private readonly root = document.createElement('section');
  private readonly player = svgEl('g', { class: 'hub-map__player' });
  private readonly favorMarks = svgEl('g', { class: 'hub-map__favor-marks' });
  private readonly favorList = document.createElement('aside');
  private built = false;
  private lastKey = '';
  private readonly frame: HubMapFrame;
  private sx = VIEW;
  private readonly onKey = (event: KeyboardEvent): void => {
    if (
      this.root.hidden ||
      event.repeat ||
      !(
        event.code === 'Escape' ||
        (this.root.contains(document.activeElement) &&
          resolveBindings(loadSettings().bindings)[event.code] === 'map')
      )
    )
      return;
    this.close();
  };

  constructor(
    private readonly layout: HubLayout,
    parent: Element = document.querySelector('#app') ?? document.body,
    private readonly openStation?: (
      id: HubLayout['stations'][number]['id'],
    ) => void,
  ) {
    this.frame = hubMapFrame(layout);
    this.root.className = 'hub-map';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'false');
    this.root.setAttribute('aria-label', text.title);
    parent.append(this.root);
    window.addEventListener('keydown', this.onKey);
  }

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  close(): void {
    this.root.hidden = true;
  }

  update(pos: { x: number; z: number }, yaw: number): void {
    if (!this.isOpen) return;
    if (this.built) this.place(hubMapPlayer(this.frame, pos, yaw));
  }

  setFavors({ title, empty, items, summary }: HubMapFavors): void {
    const heading = document.createElement('h3');
    heading.textContent = title;
    const count = document.createElement('span');
    count.textContent = summary;
    heading.append(count);
    const list = document.createElement('ol');
    this.favorMarks.replaceChildren();
    items.forEach((item, i) => {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = item.title;
      row.append(name, item.note);
      list.append(row);
      if (!item.at) return;
      const { point } = hubMapPlayer(this.frame, item.at, 0);
      const mark = svgEl('g', {
        transform: `translate(${num(point.x * this.sx)} ${num(point.y * VIEW)})`,
      });
      const tip = svgEl('title');
      tip.textContent = item.title;
      const digit = svgEl('text');
      digit.textContent = String(i + 1);
      mark.append(
        tip,
        svgEl('path', { d: 'M0 -2.3 L2.3 0 L0 2.3 L-2.3 0 Z' }),
        digit,
      );
      this.favorMarks.append(mark);
    });
    if (items.length === 0) {
      const row = document.createElement('p');
      row.textContent = empty;
      this.favorList.replaceChildren(heading, row);
    } else this.favorList.replaceChildren(heading, list);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    this.root.remove();
  }

  private open(): void {
    if (!this.built) this.build();
    this.lastKey = '';
    this.root.hidden = false;
    this.root.querySelector('button')?.focus();
  }

  private place(player: HubMapPlayer): void {
    const x = player.point.x * this.sx;
    const y = player.point.y * VIEW;
    const deg = (player.headingRad * 180) / Math.PI;
    const key = `${num(x)}:${num(y)}:${num(deg)}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.player.setAttribute(
      'transform',
      `translate(${num(x)} ${num(y)}) rotate(${num(deg)})`,
    );
  }

  private build(): void {
    this.built = true;
    const model = hubMapModel(this.layout, this.layout.playerSpawn, 0);
    this.sx = VIEW * model.aspect;
    const sx = this.sx;
    this.favorList.className = 'hub-map__favors';
    const kicker = document.createElement('p');
    kicker.className = 'hub-map__kicker';
    kicker.textContent = text.kicker;
    const title = document.createElement('h2');
    title.textContent = text.title;
    const svg = svgEl('svg', {
      viewBox: `0 0 ${num(sx)} ${VIEW}`,
      class: 'hub-map__svg',
      'aria-hidden': 'true',
    });
    const captions: Box[] = [];
    const corner = freeCorner(model.zones);
    this.favorList.style.left = `${num(corner.x * 100 + 2)}%`;
    this.favorList.style.top = `${num(corner.y * 100 + 3)}%`;
    for (const zone of model.zones) {
      const g = svgEl('g', {
        class: 'hub-map__zone',
        'data-zone': zone.id,
        'data-color': zone.color,
      });
      const rect = svgEl('rect', {
        x: num(zone.x * sx),
        y: num(zone.y * VIEW),
        width: num(zone.w * sx),
        height: num(zone.h * VIEW),
      });
      const tip = svgEl('title');
      tip.textContent = zone.label;
      g.append(tip, rect);
      if (zone.caption) {
        const x = zone.caption.x * sx;
        const { lines, font } = wrapCaption(zone.label, zone.w * sx - 1);
        const fits = lines.length * font * 1.15 <= zone.h * VIEW;
        // Podpis wyższy niż strefa zostaje tylko w <title>.
        (fits ? lines : []).forEach((line, i) => {
          const label = svgEl('text', {
            x: num(x),
            y: num(zone.caption!.y * VIEW + i * font * 1.15),
            class: 'hub-map__zone-label',
            'text-anchor': zone.caption!.anchor,
          });
          label.style.fontSize = `${num(font)}px`;
          label.textContent = line;
          g.append(label);
          const w = line.length * font * ZONE_CHAR;
          captions.push({
            x: zone.caption!.anchor === 'end' ? x - w : x,
            y: zone.caption!.y * VIEW + i * font * 1.15,
            w,
            h: font,
          });
        });
      }
      svg.append(g);
    }
    for (const prop of model.props) {
      const dot = svgEl('circle', {
        cx: num(prop.point.x * sx),
        cy: num(prop.point.y * VIEW),
        r: '0.7',
        class: 'hub-map__prop',
        'data-prop': prop.id,
      });
      const tip = svgEl('title');
      tip.textContent = prop.label;
      dot.append(tip);
      svg.append(dot);
    }
    const labels = placeLabels(
      model.stations.map(({ label, point }) => ({
        x: point.x * sx,
        y: point.y * VIEW,
        w: label.length * STATION_FONT * 0.74 + 2,
      })),
      sx,
      captions,
    );
    for (const [i, station] of model.stations.entries()) {
      const g = svgEl('g', {
        class: 'hub-map__station',
        'data-station': station.id,
        'data-color': station.color,
      });
      const cx = station.point.x * sx;
      const cy = station.point.y * VIEW;
      const mark = svgEl('circle', {
        cx: num(cx),
        cy: num(cy),
        r: String(MARK_R),
      });
      const at = labels[i]!;
      const pad = svgEl('rect', {
        x: num(at.x),
        y: num(at.y),
        width: num(at.w),
        height: num(LABEL_H),
        rx: '0.6',
        class: 'hub-map__station-pad',
      });
      const label = svgEl('text', {
        x: num(at.x + at.w / 2),
        y: num(at.y + 0.65),
        class: 'hub-map__station-label',
      });
      label.textContent = station.label;
      g.append(mark, pad, label);
      svg.append(g);
    }
    this.player.append(
      svgEl('path', { d: 'M0 -2.2 L1.6 1.6 L0 0.7 L-1.6 1.6 Z' }),
    );
    svg.append(this.favorMarks, this.player);
    this.place(model.player);
    const north = document.createElement('span');
    north.className = 'hub-map__north';
    north.textContent = `↑ ${text.north}`;
    const frame = document.createElement('div');
    frame.className = 'hub-map__frame';
    frame.style.setProperty('--map-aspect', String(model.aspect));
    frame.append(svg, north, this.favorList);
    const legend = document.createElement('ul');
    legend.className = 'hub-map__legend';
    legend.setAttribute('aria-label', text.legendLabel);
    for (const [kind, label] of [
      ['station', text.legendStation],
      ['prop', text.legendProp],
      ['player', text.legendPlayer],
    ] as const) {
      const item = document.createElement('li');
      const mark = document.createElement('i');
      mark.className = `hub-map__legend-mark hub-map__legend-mark--${kind}`;
      mark.setAttribute('aria-hidden', 'true');
      item.append(mark, label);
      legend.append(item);
    }
    const hint = document.createElement('p');
    hint.className = 'hub-map__hint';
    setInputHint(hint, text.hint, text.padHint);
    const stations = document.createElement('nav');
    stations.className = 'hub-map__stations';
    stations.setAttribute('aria-label', text.legendStation);
    if (this.openStation)
      for (const station of this.layout.stations) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = station.label;
        button.addEventListener('click', () => this.openStation?.(station.id));
        stations.append(button);
      }
    // Widoczny tylko przy dotyku, gdzie nie ma klawisza zamykającego plan.
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'hub-map__close';
    close.textContent = inputText.touch.back;
    close.addEventListener('click', () => this.close());
    this.root.append(kicker, title, frame, legend, stations, hint, close);
  }
}
