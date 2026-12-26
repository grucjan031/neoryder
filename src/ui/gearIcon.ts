import type { GearRarity, GearSlot } from '../core/metaTypes';
import './gearIcon.css';

const NS = 'http://www.w3.org/2000/svg';

/** Kształt przedmiotu mówi o slocie, godło w środku o zestawie, kolor (CSS) o rzadkości. */
const SHAPES: Record<GearSlot, readonly string[]> = {
  core: [
    'M32 4 56 18v28L32 60 8 46V18Z',
    'M32 11 50 21.5v21L32 53 14 42.5v-21Z',
    'M32 4v7M56 18l-6 3.5M56 46l-6-3.5M32 60v-7M8 46l6-3.5M8 18l6 3.5',
  ],
  weave: [
    'M20 6 32 12 44 6 58 16 52 28 48 26V58H16V26L12 28 6 16Z',
    'M20 6 24 18 32 22 40 18 44 6',
    'M16 50H48M16 54H48',
  ],
  servo: [
    'M22 4H42L46 18 40 24V38L48 44V60H16V44L24 38V24L18 18Z',
    'M18 18H46M24 24H40M24 38H40M16 52H48',
    'M28 8H36M28 12H36',
  ],
  lens: [
    'M4 32C12 16 22 10 32 10S52 16 60 32C52 48 42 54 32 54S12 48 4 32Z',
    'M32 14A18 18 0 1 1 31.99 14Z',
    'M32 4V10M32 54V60M8 14 14 19M56 14 50 19',
  ],
};
const EMBLEMS: Record<string, string> = {
  fang: 'M25 24 32 42 39 24 35 27H29Z',
  edge: 'M24 41 38 23 41 26 27 42Z M25 34 31 40',
  echo: 'M32 29a3 3 0 1 1-.01 0Z M25 25a10 10 0 0 0 0 14 M39 25a10 10 0 0 1 0 14',
  pulse: 'M22 32H27L30 25 34 39 37 32H42',
  scope: 'M32 23V41M23 32H41M32 27a5 5 0 1 1-.01 0Z',
  salvo:
    'M24 40V28L26 24 28 28V40Z M30 40V28L32 24 34 28V40Z M36 40V28L38 24 40 28V40Z',
  spark: 'M34 22 26 33H31L29 42 38 30H33Z',
  ghost: 'M25 41V30a7 7 0 0 1 14 0V41L35.5 38 32 41 28.5 38Z',
};

function path(d: string, className: string): SVGPathElement {
  const node = document.createElementNS(NS, 'path');
  node.setAttribute('d', d);
  node.setAttribute('class', className);
  return node;
}

/** Ozdobna ikona ekwipunku; nazwę podaje element, który ją zawiera. */
export function createGearIcon(
  slot: GearSlot,
  set?: string,
  rarity?: GearRarity,
): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'gear-icon');
  if (rarity) svg.dataset.rarity = String(rarity);
  const [body, inner, detail] = SHAPES[slot];
  svg.append(
    path(body!, 'gear-icon__body'),
    path(inner!, 'gear-icon__line'),
    path(detail!, 'gear-icon__line'),
  );
  const emblem = set && EMBLEMS[set];
  if (emblem) svg.append(path(emblem, 'gear-icon__emblem'));
  return svg;
}
