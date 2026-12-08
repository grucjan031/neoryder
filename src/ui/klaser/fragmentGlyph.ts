import { legendaryDefinitions } from '../../progression/legendarySchema';
import { piecePath, pieceCell, type PuzzleGeometry } from './puzzle';

const SVG = 'http://www.w3.org/2000/svg';
/** Plansza puzzli w jednostkach SVG (proporcje strony księgi: 4 × 5,5). */
export const BOARD_WIDTH = 400;
export const BOARD_HEIGHT = 550;

export function legendGeometry(legendId: string): PuzzleGeometry {
  const legend = legendaryDefinitions.get(legendId);
  if (!legend) throw new Error(`Nieznana legenda: ${legendId}`);
  return {
    seed: legend.pieceSeed,
    cols: legend.grid[0],
    rows: legend.grid[1],
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
  };
}

/**
 * Kontur jednego fragmentu (bez obrazu — brak spojlera) na karcie nagrody: bursztynowy puzzel
 * na tle siatki, z podświetloną komórką i jej położeniem w siatce.
 */
export function createFragmentGlyph(fragment: {
  legendId: string;
  index: number;
}): SVGSVGElement {
  const geometry = legendGeometry(fragment.legendId);
  const { col, row } = pieceCell(fragment.index, geometry.cols);
  const cw = geometry.width / geometry.cols;
  const ch = geometry.height / geometry.rows;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'klaser-glyph');
  svg.setAttribute(
    'viewBox',
    `${col * cw - cw * 0.4} ${row * ch - ch * 0.4} ${cw * 1.8} ${ch * 1.8}`,
  );
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', piecePath(geometry, col, row));
  path.setAttribute('class', 'klaser-glyph__piece');
  svg.append(path);
  return svg;
}
