import fontData from '../../data/hub/signFont.json';
import type { HubSignIcon } from '../../world/hubSignSchema';

/** Punkt [x, y] w jednostkach znaku (y w górę). */
export type Pt = readonly [number, number];
/** Kształt: obrys (przeciwnie do zegara) i ewentualne otwory (zgodnie z zegarem). */
export type SignShape = readonly (readonly Pt[])[];

const font = fontData as {
  em: number;
  cap: number;
  glyphs: Record<string, { w: number; s: number[][][] }>;
};

const parsed = new Map<string, { w: number; shapes: SignShape[] }>();

/** Znak kroju gry (Chakra Petch) w jednostkach wysokości wersalików; nieznany znak = odstęp. */
function glyph(char: string): { w: number; shapes: SignShape[] } {
  let found = parsed.get(char);
  if (found) return found;
  const raw = font.glyphs[char] ?? font.glyphs[' ']!;
  const k = 1 / font.cap;
  found = {
    w: raw.w * k,
    shapes: raw.s.map((contours) =>
      contours.map((flat) => {
        const points: Pt[] = [];
        for (let i = 0; i < flat.length; i += 2)
          points.push([flat[i]! * k, flat[i + 1]! * k]);
        return points;
      }),
    ),
  };
  parsed.set(char, found);
  return found;
}

/** Czy krój szyldów ma każdy znak napisu. */
export const signFontHas = (text: string): boolean =>
  [...text].every((char) => char in font.glyphs);

export interface SignText {
  shapes: SignShape[];
  /** Szerokość napisu przy wysokości wersalików 1. */
  width: number;
}

/** Napis z konturów kroju: wysokość wersalików 1, początek w (0, 0). */
export function textShapes(text: string, tracking = 0.06): SignText {
  const shapes: SignShape[] = [];
  let x = 0;
  for (const char of text) {
    const { w, shapes: own } = glyph(char);
    for (const shape of own)
      shapes.push(
        shape.map((contour) => contour.map(([px, py]): Pt => [px + x, py])),
      );
    x += w + tracking;
  }
  return { shapes, width: Math.max(0, x - tracking) };
}

/** Litery z jednej rurki neonowej: łamane `x,y x,y`, kreski rozdziela `;` (wysokość 1). */
const TUBES: Record<string, string> = {
  A: '0,0 0,.7 .18,1 .42,1 .6,.7 .6,0;0,.38 .6,.38',
  B: '0,0 0,1 .42,1 .56,.88 .56,.66 .42,.54 0,.54;.42,.54 .6,.4 .6,.14 .44,0 0,0',
  C: '.6,.82 .44,1 .16,1 0,.82 0,.18 .16,0 .44,0 .6,.18',
  D: '0,0 0,1 .4,1 .6,.8 .6,.2 .4,0 0,0',
  E: '.54,1 0,1 0,0 .54,0;0,.52 .44,.52',
  F: '.54,1 0,1 0,0;0,.52 .44,.52',
  G: '.6,.82 .44,1 .16,1 0,.82 0,.18 .16,0 .44,0 .6,.18 .6,.48 .34,.48',
  H: '0,0 0,1;.6,0 .6,1;0,.52 .6,.52',
  I: '0,0 0,1',
  J: '.42,1 .42,.18 .28,0 .12,0 0,.14',
  K: '0,0 0,1;.56,1 .05,.5 .58,0',
  L: '0,1 0,0 .5,0',
  M: '0,0 0,1 .36,.45 .72,1 .72,0',
  N: '0,0 0,1 .6,0 .6,1',
  O: '0,.5 0,.82 .16,1 .44,1 .6,.82 .6,.18 .44,0 .16,0 0,.18 0,.5',
  P: '0,0 0,1 .42,1 .6,.85 .6,.6 .42,.45 0,.45',
  Q: '0,.5 0,.82 .16,1 .44,1 .6,.82 .6,.18 .44,0 .16,0 0,.18 0,.5;.38,.26 .66,-.06',
  R: '0,0 0,1 .42,1 .6,.85 .6,.62 .42,.48 0,.48;.32,.48 .6,0',
  S: '.56,.84 .42,1 .15,1 0,.86 0,.68 .15,.55 .42,.49 .58,.35 .58,.15 .42,0 .14,0 0,.16',
  T: '0,1 .6,1;.3,1 .3,0',
  U: '0,1 0,.18 .16,0 .44,0 .6,.18 .6,1',
  V: '0,1 .3,0 .6,1',
  W: '0,1 .2,0 .42,.62 .64,0 .84,1',
  X: '0,0 .58,1;0,1 .58,0',
  Y: '0,1 .3,.5 .6,1;.3,.5 .3,0',
  Z: '0,1 .56,1 0,0 .56,0',
  0: '0,.5 0,.82 .16,1 .44,1 .6,.82 .6,.18 .44,0 .16,0 0,.18 0,.5',
  1: '0,.8 .22,1 .22,0',
  2: '0,.84 .16,1 .42,1 .56,.86 .56,.62 0,0 .58,0',
  3: '0,1 .54,1 .26,.6 .44,.6 .58,.44 .58,.16 .42,0 .14,0 0,.14',
  4: '.44,0 .44,1 0,.32 .6,.32',
  5: '.52,1 .04,1 0,.56 .4,.6 .56,.44 .56,.16 .4,0 .14,0 0,.14',
  6: '.54,.88 .42,1 .16,1 0,.82 0,.18 .16,0 .42,0 .58,.16 .58,.42 .42,.56 0,.5',
  7: '0,1 .56,1 .2,0',
  8: '.15,.54 .02,.68 .02,.86 .16,1 .42,1 .56,.86 .56,.68 .43,.54 .15,.54;.15,.54 0,.4 0,.15 .15,0 .43,0 .58,.15 .58,.4 .43,.54',
  9: '.04,.12 .16,0 .42,0 .58,.18 .58,.82 .42,1 .16,1 0,.84 0,.58 .16,.44 .58,.5',
  '-': '0,.5 .36,.5',
  '·': '.05,.48 .09,.52',
  '.': '.03,0 .06,.03',
  '’': '.08,1.02 .02,.84',
  '←': '.24,.24 0,.5 .24,.76;0,.5 .8,.5',
  '→': '.56,.24 .8,.5 .56,.76;.8,.5 0,.5',
};
const ACUTE = '.26,1.12 .42,1.28';
const TAIL = '.52,0 .46,-.13 .56,-.22 .66,-.18';
const ACCENTED: Record<string, readonly [string, string]> = {
  Ą: ['A', '.6,0 .52,-.13 .6,-.22 .7,-.18'],
  Ć: ['C', ACUTE],
  Ę: ['E', TAIL],
  Ł: ['L', '-.12,.38 .26,.66'],
  Ń: ['N', ACUTE],
  Ó: ['O', ACUTE],
  Ś: ['S', ACUTE],
  Ź: ['Z', ACUTE],
  Ż: ['Z', '.26,1.17 .32,1.2'],
};

const paths = (source: string): Pt[][] =>
  source.split(';').map((stroke) =>
    stroke
      .trim()
      .split(' ')
      .map((pair): Pt => {
        const [x, y] = pair.split(',').map(Number);
        return [x!, y!];
      }),
  );

const SPACE_W = 0.5;

/** Napis z rurek (wielkie litery) albo null, gdy brakuje któregoś znaku. */
export function tubeText(
  text: string,
  tracking = 0.24,
): { strokes: Pt[][]; width: number } | null {
  const strokes: Pt[][] = [];
  let x = 0;
  for (const char of text.toUpperCase()) {
    if (char === ' ') {
      x += SPACE_W;
      continue;
    }
    const accented = ACCENTED[char];
    const base = TUBES[accented ? accented[0] : char];
    if (!base) return null;
    const own = paths(base);
    const width = Math.max(...own.flat().map(([px]) => px));
    for (const stroke of accented ? [...own, ...paths(accented[1])] : own)
      strokes.push(stroke.map(([px, py]): Pt => [px + x, py]));
    x += width + tracking;
  }
  return { strokes, width: Math.max(0, x - tracking) };
}

const RING_POINTS = 20;
/** Zamknięta łamana koła (ostatni punkt = pierwszy). */
export const ring = (
  cx: number,
  cy: number,
  r: number,
  count = RING_POINTS,
): Pt[] =>
  Array.from({ length: count + 1 }, (_, i): Pt => {
    const a = ((i % count) / count) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });

const GEAR_TEETH = 8;
const gear = (): Pt[] => {
  const points: Pt[] = [];
  for (let i = 0; i < GEAR_TEETH; i++) {
    const at = (turn: number, r: number): Pt => {
      const a = ((i + turn) / GEAR_TEETH) * Math.PI * 2;
      return [0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r];
    };
    points.push(at(0.02, 0.33), at(0.13, 0.46), at(0.37, 0.46), at(0.48, 0.33));
  }
  points.push(points[0]!);
  return points;
};

/**
 * Piktogramy w kwadracie 0..1: łamane jak w `TUBES`; `o cx,cy r` to okrąg, `d cx,cy r` krążek,
 * `f` wypełniony wielokąt.
 */
const ICONS: Readonly<Record<HubSignIcon, string>> = {
  gear: 'o .5,.5 .15',
  pack: '.3,.94 .4,.94 .43,.74 .57,.74 .6,.94 .7,.94 .74,.66 .88,.54 .88,.08 .12,.08 .12,.54 .26,.66 .3,.94;.5,.74 .5,.08;f .2,.2 .41,.2 .41,.42 .2,.42;f .59,.2 .8,.2 .8,.42 .59,.42',
  crane:
    '.3,.06 .3,.92;.1,.06 .5,.06;.08,.74 .94,.74;.08,.74 .3,.92 .94,.74;.78,.74 .78,.46;f .64,.2 .92,.2 .92,.46 .64,.46',
  tree: '.5,.04 .5,.8;.5,.26 .24,.48 .24,.68;.5,.26 .76,.48 .76,.68;.24,.48 .08,.56;.76,.48 .92,.56;d .5,.88 .09;d .24,.74 .08;d .76,.74 .08;d .07,.6 .065;d .93,.6 .065',
  cup: '.28,.94 .28,.62 .4,.44 .6,.44 .72,.62 .72,.94 .28,.94;.28,.84 .1,.84 .1,.68 .3,.56;.72,.84 .9,.84 .9,.68 .7,.56;.5,.44 .5,.2;f .28,.05 .72,.05 .72,.18 .28,.18',
  pin: '.5,.04 .2,.5 .2,.74 .35,.92 .65,.92 .8,.74 .8,.5 .5,.04;d .5,.64 .12',
  target: 'o .5,.5 .42;o .5,.5 .24;d .5,.5 .09',
  fork: '.35,.94 .35,.52 .43,.42 .57,.42 .65,.52 .65,.94;.5,.42 .5,.05;.16,.92 .08,.74 .16,.56;.84,.92 .92,.74 .84,.56',
  cross:
    'f .36,.08 .64,.08 .64,.36 .92,.36 .92,.64 .64,.64 .64,.92 .36,.92 .36,.64 .08,.64 .08,.36 .36,.36',
  bed: '.06,.18 .06,.82;.06,.36 .94,.36 .94,.18;.94,.36 .94,.52 .42,.62 .42,.36;d .24,.52 .09',
  drop: '.5,.94 .2,.42 .2,.26 .36,.08 .64,.08 .8,.26 .8,.42 .5,.94',
  letter: '.06,.18 .06,.82 .94,.82 .94,.18 .06,.18;.06,.82 .5,.44 .94,.82',
  mic: '.36,.52 .36,.84 .44,.94 .56,.94 .64,.84 .64,.52 .56,.42 .44,.42 .36,.52;.18,.58 .18,.42 .34,.26 .66,.26 .82,.42 .82,.58;.5,.26 .5,.07;.3,.06 .7,.06',
  book: '.5,.18 .5,.84;.5,.84 .36,.92 .06,.86 .06,.16 .36,.24 .5,.18 .64,.24 .94,.16 .94,.86 .64,.92 .5,.84',
  crate:
    '.1,.1 .1,.9 .9,.9 .9,.1 .1,.1;.1,.64 .9,.64;.1,.36 .9,.36;.36,.9 .36,.64;.64,.36 .64,.1',
  can: '.24,.08 .24,.92 .76,.92 .76,.08 .24,.08;.24,.68 .76,.68;.24,.32 .76,.32',
  nut: '.5,.94 .1,.72 .1,.28 .5,.06 .9,.28 .9,.72 .5,.94;o .5,.5 .18',
  glass: '.14,.92 .86,.92 .5,.48 .14,.92;.5,.48 .5,.08;.26,.07 .74,.07',
  tram: '.2,.22 .2,.78 .34,.94 .66,.94 .8,.78 .8,.22 .2,.22;.32,.52 .32,.76 .68,.76 .68,.52 .32,.52;d .34,.36 .055;d .66,.36 .055;.32,.22 .18,.04;.68,.22 .82,.04',
  bolt: 'f .6,.98 .2,.44 .45,.44 .38,.02 .8,.58 .54,.58',
  pot: '.2,.62 .2,.2 .3,.08 .7,.08 .8,.2 .8,.62 .2,.62;.06,.5 .2,.5;.8,.5 .94,.5;.35,.74 .35,.88;.5,.74 .5,.94;.65,.74 .65,.88',
  shirt:
    '.36,.92 .06,.72 .18,.52 .28,.58 .28,.08 .72,.08 .72,.58 .82,.52 .94,.72 .64,.92 .5,.8 .36,.92',
  shield:
    '.5,.04 .14,.38 .14,.82 .5,.95 .86,.82 .86,.38 .5,.04;.3,.52 .46,.36 .72,.68',
  chip: '.24,.24 .24,.76 .76,.76 .76,.24 .24,.24;.38,.76 .38,.94;.62,.76 .62,.94;.38,.24 .38,.06;.62,.24 .62,.06;.24,.38 .06,.38;.24,.62 .06,.62;.76,.38 .94,.38;.76,.62 .94,.62;d .5,.5 .1',
  pick: '.2,.06 .62,.72;.2,.7 .44,.88 .7,.84 .9,.62 .94,.38',
  drone:
    '.34,.38 .34,.6 .66,.6 .66,.38 .34,.38;.34,.6 .16,.78;.66,.6 .84,.78;.02,.8 .32,.8;.68,.8 .98,.8;.34,.38 .24,.2;.66,.38 .76,.2',
  eye: '.04,.5 .28,.76 .72,.76 .96,.5 .72,.24 .28,.24 .04,.5;o .5,.5 .13',
  exit: '.52,.92 .14,.92 .14,.08 .52,.08;.36,.5 .92,.5;.7,.74 .92,.5 .7,.26',
  star: 'f .5,.98 .38,.63 .02,.62 .31,.4 .2,.06 .5,.27 .8,.06 .69,.4 .98,.62 .62,.63',
};

export interface IconPaths {
  strokes: Pt[][];
  fills: Pt[][];
}

/** Piktogram w kwadracie 0..1. */
export function signIcon(id: HubSignIcon): IconPaths {
  const strokes: Pt[][] = id === 'gear' ? [gear()] : [];
  const fills: Pt[][] = [];
  for (const part of ICONS[id].split(';')) {
    const kind = part[0]!;
    if (kind === 'o' || kind === 'd') {
      const [center, radius] = part.slice(2).split(' ');
      const [[cx, cy]] = paths(center!)[0] as [Pt];
      const points = ring(cx, cy, Number(radius));
      if (kind === 'o') strokes.push(points);
      else fills.push(points.slice(0, -1));
    } else if (kind === 'f') fills.push(...paths(part.slice(2)));
    else strokes.push(...paths(part));
  }
  return { strokes, fills };
}
