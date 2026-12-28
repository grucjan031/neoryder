export type ItemImageKind = 'weapon' | 'blade' | 'module';

/**
 * Miniatura przedmiotu jako `url(...)`. Pliki `public/assets/ui/items/<rodzaj>-<id>.webp`
 * tworzy z modeli gry `node tools/ui/weaponThumbs.mjs`; komplet pilnuje `itemImage.test.ts`.
 */
export function itemImage(kind: ItemImageKind, id: string): string {
  return `url("/assets/ui/items/${kind}-${id}.webp")`;
}
