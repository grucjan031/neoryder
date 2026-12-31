import type { MetaState } from '../core/metaTypes';
import { metaStateSchema } from './metaStateSchema';
import { createStarterMetaState } from './progressionSchema';

type Path = readonly PropertyKey[];

/** Bezpiecznik pętli: więcej uszkodzeń niż tyle to zapis nie do uratowania. */
const MAX_REPAIRS = 1000;

const child = (value: unknown, key: PropertyKey): unknown =>
  typeof value === 'object' && value !== null
    ? (value as Record<PropertyKey, unknown>)[key]
    : undefined;
const at = (root: unknown, path: Path): unknown => path.reduce(child, root);

/** Usuwa element listy, a w obiekcie wstawia wartość startową albo kasuje pole. Zwraca, czy skrócono listę. */
function reset(root: unknown, path: Path, starter: MetaState): boolean {
  const parent = at(root, path.slice(0, -1));
  const key = path[path.length - 1]!;
  if (Array.isArray(parent)) return parent.splice(Number(key), 1).length > 0;
  if (typeof parent !== 'object' || parent === null) return false;
  const fallback = at(starter, path);
  const record = parent as Record<PropertyKey, unknown>;
  if (fallback === undefined) delete record[key];
  else record[key] = structuredClone(fallback);
  return false;
}

/**
 * Ratuje stan meta z pojedynczymi uszkodzeniami: każde miejsce wskazane przez schemat naprawia
 * najmniejszym kosztem (liczba → zaokrąglona w dół i nieujemna, element listy → usunięty, pole →
 * wartość startowa), a gdy to nie pomaga, sięga poziom wyżej. `null` = nie da się naprawić.
 */
export function repairMetaState(raw: unknown): MetaState | null {
  const state: unknown = structuredClone(raw);
  const starter = createStarterMetaState();
  const attempts = new Map<string, number>();
  for (let i = 0; i < MAX_REPAIRS; i++) {
    const parsed = metaStateSchema.safeParse(state);
    if (parsed.success) return parsed.data;
    const path: Path = parsed.error.issues[0]!.path;
    const id = path.map(String).join('/');
    let attempt = attempts.get(id) ?? 0;
    const value = at(state, path);
    if (attempt === 0 && typeof value === 'number' && Number.isFinite(value)) {
      const parent = at(state, path.slice(0, -1)) as Record<string, unknown>;
      parent[path[path.length - 1] as string] = Math.max(0, Math.floor(value));
      attempts.set(id, 1);
      continue;
    }
    attempt = Math.max(1, attempt);
    if (attempt > path.length) return null;
    attempts.set(id, attempt + 1);
    // Po usunięciu elementu listy te same ścieżki wskazują już inne wpisy.
    if (reset(state, path.slice(0, path.length - attempt + 1), starter))
      attempts.clear();
  }
  return null;
}
