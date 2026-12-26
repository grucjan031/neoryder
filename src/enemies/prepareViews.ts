import type { EnemyDefinition } from './enemySchema';
import { enemyDefinitions } from './registry';
import { prepareEnemyView } from './views';

/** Archetypy wymienione w danych (fale, strażnicy, przyzwania), razem z tymi, które same tworzą. */
export function referencedEnemies(...sources: unknown[]): EnemyDefinition[] {
  const found = new Map<string, EnemyDefinition>();
  const pending = [...sources];
  while (pending.length) {
    const value = pending.pop();
    if (typeof value === 'string') {
      const definition = enemyDefinitions.get(value);
      if (!definition || found.has(value)) continue;
      found.set(value, definition);
      pending.push(definition);
    } else if (value && typeof value === 'object')
      for (const [key, child] of Object.entries(value))
        // `id` i `kind` opisują sam wpis, a nie wroga, którego tworzy.
        if (key !== 'id' && key !== 'kind') pending.push(child);
  }
  return [...found.values()];
}

/** Przygotowuje wyglądy po kolei, oddając wątek między nimi, żeby ekran ładowania nie zamarzał. */
export async function prepareEnemyViews(
  definitions: readonly EnemyDefinition[],
  cancelled: () => boolean = () => false,
): Promise<void> {
  for (const definition of definitions) {
    if (cancelled()) return;
    await prepareEnemyView(definition);
    await new Promise<void>((resolve) => setTimeout(resolve));
  }
}
