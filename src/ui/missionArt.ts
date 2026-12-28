import { z } from 'zod';
import data from '../data/ui/missionArt.json';
import { el } from './components/dom';

/** Obraz misji, trybu albo treningu: id → plik z `public/assets/splash/`. */
const art = z
  .record(z.string(), z.string().regex(/^[a-z0-9-]+\.webp$/))
  .parse(data);

export function missionArt(id: string): string | null {
  const file = art[id];
  return file ? `/assets/splash/${file}` : null;
}

/** Ozdobny obraz karty; ładuje się dopiero, gdy karta wchodzi w kadr. */
export function missionArtImage(
  id: string,
  className: string,
): HTMLImageElement {
  const image = el('img', className);
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.draggable = false;
  const url = missionArt(id);
  if (url) image.src = url;
  else image.hidden = true;
  return image;
}
