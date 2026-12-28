import { z } from 'zod';

/**
 * Rodzaje szyldów kryjówki (`src/render/signs/hubSign.ts`):
 * `channel` blacha z wypukłymi, świecącymi literami, `stencil` blacha z napisem od szablonu i lampą,
 * `blueprint` i `lightbox` skrzynki świetlne, `tube` litery z rurki neonowej, `marquee` tablica z żarówkami,
 * `enamel` emaliowana tabliczka, `letters` same litery bez tablicy, `paint` farba na ścianie, `led` tablica diodowa.
 */
export const HUB_SIGN_STYLES = [
  'channel',
  'stencil',
  'blueprint',
  'lightbox',
  'tube',
  'marquee',
  'enamel',
  'letters',
  'paint',
  'led',
] as const;
export type HubSignStyle = (typeof HUB_SIGN_STYLES)[number];

export const HUB_SIGN_ICONS = [
  'gear',
  'pack',
  'crane',
  'tree',
  'cup',
  'pin',
  'target',
  'fork',
  'cross',
  'bed',
  'drop',
  'letter',
  'mic',
  'book',
  'crate',
  'can',
  'nut',
  'glass',
  'tram',
  'bolt',
  'pot',
  'shirt',
  'shield',
  'chip',
  'pick',
  'drone',
  'eye',
  'exit',
  'star',
] as const;
export type HubSignIcon = (typeof HUB_SIGN_ICONS)[number];

/** Pola wyglądu wspólne dla szyldów stacji i napisów układu. */
export const hubSignLookFields = {
  style: z.enum(HUB_SIGN_STYLES).optional(),
  icon: z.enum(HUB_SIGN_ICONS).optional(),
  /** Szyld wisi na dwóch prętach tej długości (m) zamiast na ścianie. */
  hangM: z.number().positive().max(3).optional(),
};
