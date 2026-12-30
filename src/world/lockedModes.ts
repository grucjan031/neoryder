import { z } from 'zod';
import data from '../data/modes/locked.json';

const lockableModeSchema = z.enum([
  'freeplay',
  'weekly',
  'conquest',
  'heist',
  'assault',
]);
export type LockableMode = z.infer<typeof lockableModeSchema>;

const locked: ReadonlySet<LockableMode> = new Set(
  z.object({ locked: z.array(lockableModeSchema) }).parse(data).locked,
);

/** Tryb widoczny w menu jako „Dostępne wkrótce”, bez możliwości startu. */
export function isModeLocked(mode: LockableMode): boolean {
  return locked.has(mode);
}

/**
 * Czy adres prowadzi do zablokowanego trybu. Freeplay i Wyzwanie tygodnia działają dalej
 * z `debug=1` (mają mapę areny treningowej); pozostałe tryby czekają na nowe mapy.
 */
export function isLockedModeRequest(params: URLSearchParams): boolean {
  const scene = params.get('scene');
  const mode = lockableModeSchema.safeParse(
    scene === 'run' ? params.get('mode') : scene,
  ).data;
  if (!mode || !isModeLocked(mode)) return false;
  return !(
    (mode === 'freeplay' || mode === 'weekly') &&
    params.get('debug') === '1'
  );
}
