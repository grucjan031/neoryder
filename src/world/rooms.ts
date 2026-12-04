import { loadRoom } from './roomSchema';
import type { RoomDefinition } from './roomSchema';

export function loadRoomDefinitions(
  data: readonly unknown[],
): ReadonlyMap<string, RoomDefinition> {
  const definitions = new Map<string, RoomDefinition>();
  for (const raw of data) {
    const definition = loadRoom(raw);
    if (definitions.has(definition.id))
      throw new Error(`Powtórzone id pokoju: ${definition.id}`);
    definitions.set(definition.id, definition);
  }
  return definitions;
}

class LazyRoomMap implements ReadonlyMap<string, RoomDefinition> {
  private readonly raws = new Map<string, unknown>();
  private readonly parsed = new Map<string, RoomDefinition>();

  constructor(data: readonly unknown[]) {
    for (const raw of data) {
      const id = (raw as { id?: unknown } | null)?.id;
      if (typeof id !== 'string') {
        loadRoom(raw);
        throw new Error('Pokój bez poprawnego id');
      }
      if (this.raws.has(id)) throw new Error(`Powtórzone id pokoju: ${id}`);
      this.raws.set(id, raw);
    }
  }

  get size(): number {
    return this.raws.size;
  }

  has(id: string): boolean {
    return this.raws.has(id);
  }

  get(id: string): RoomDefinition | undefined {
    const cached = this.parsed.get(id);
    if (cached) return cached;
    const raw = this.raws.get(id);
    if (raw === undefined) return undefined;
    const definition = loadRoom(raw);
    this.parsed.set(id, definition);
    return definition;
  }

  keys(): MapIterator<string> {
    return this.raws.keys();
  }

  *values(): MapIterator<RoomDefinition> {
    for (const id of this.raws.keys()) yield this.get(id)!;
  }

  *entries(): MapIterator<[string, RoomDefinition]> {
    for (const id of this.raws.keys()) yield [id, this.get(id)!];
  }

  [Symbol.iterator](): MapIterator<[string, RoomDefinition]> {
    return this.entries();
  }

  forEach(
    callback: (
      value: RoomDefinition,
      key: string,
      map: ReadonlyMap<string, RoomDefinition>,
    ) => void,
    thisArg?: unknown,
  ): void {
    for (const [id, room] of this.entries())
      callback.call(thisArg, room, id, this);
  }
}

/** Jak `loadRoomDefinitions`, ale pokój jest walidowany przy pierwszym dostępie. */
export function loadLazyRoomDefinitions(
  data: readonly unknown[],
): ReadonlyMap<string, RoomDefinition> {
  return new LazyRoomMap(data);
}

const modules = import.meta.glob('../data/rooms/*.json', {
  eager: true,
  import: 'default',
});

export const roomDefinitions = loadLazyRoomDefinitions(Object.values(modules));
