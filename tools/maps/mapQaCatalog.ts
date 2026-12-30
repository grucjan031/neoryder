import { loadRoom } from '../../src/world/roomSchema';
import hideout from '../../src/data/hub/hideout.json';
import type { QaMapData } from '../../src/world/mapQa';
import { EXPANDED_HUB, expandedHubLayout } from './hubRoom';

const files = import.meta.glob<unknown>('../../src/data/rooms/*.json', {
  eager: true,
  import: 'default',
});

/** Pokoje przechodzące walidację schematu. Mapy w budowie (błąd zod) trafiają do `invalid`. */
export const qaMaps = new Map<string, QaMapData>();
export const invalid = new Map<string, string>();
for (const [path, data] of Object.entries(files).sort(([a], [b]) =>
  a.localeCompare(b, 'en'),
)) {
  const id = path
    .split('/')
    .pop()!
    .replace(/\.json$/, '');
  try {
    loadRoom(data);
    // Surowe dane: pola spoza schematu pokoju (np. modelYaw) też są potrzebne.
    qaMaps.set(id, data as QaMapData);
  } catch (error) {
    invalid.set(
      id,
      error instanceof Error ? error.message.slice(0, 200) : String(error),
    );
  }
}
// Kryjówka ma własny schemat (hubSchema), ale te same bloki, modele i dekoracje.
// Obrót modelu bloku nazywa się tu `yaw`, a w pokojach `modelYaw`.
const hubQa = (layout: { blocks: readonly object[] }): QaMapData =>
  ({
    ...layout,
    blocks: layout.blocks.map((block) =>
      'yaw' in block ? { ...block, modelYaw: block.yaw } : block,
    ),
  }) as unknown as QaMapData;
qaMaps.set('hideout', hubQa(hideout));
// Wszystkie sale, pełny stan osobowy i ukończona kampania.
qaMaps.set(EXPANDED_HUB, hubQa(expandedHubLayout()));
/** Poziomy misji: sprawdzane na żądanie po id (`m04-…` albo skrót `m04`), poza `--all`. */
export const qaLevels = new Map<string, QaMapData>();
for (const [path, data] of Object.entries(
  import.meta.glob<unknown>('../../src/data/levels/*.json', {
    eager: true,
    import: 'default',
  }),
)) {
  const id = path
    .split('/')
    .pop()!
    .replace(/\.json$/, '');
  qaLevels.set(id, data as QaMapData);
}
