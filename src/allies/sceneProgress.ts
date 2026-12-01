import type { MetaState } from '../core/metaTypes';
import { allyDefinitions } from './allySchema';
import { addAllyXp, allyLevel, setAllyGear } from './progression';
import type { SquadCommandRegister } from './squad';

type Rows = MetaState['allies'];

export function queryAllyProgress(rows: Rows) {
  return Object.fromEntries(
    [...allyDefinitions.keys()].map((id) => {
      const progress = rows[id] ?? { xp: 0, gear: null };
      return [id, { ...progress, level: allyLevel(progress.xp) }];
    }),
  );
}

interface AllyDebugActions {
  addXp(id: string, value: number): void;
  equip(id: string, gear: string | null): void;
  changed(id: string): void;
}

export function registerAllyProgressCommands(
  register: SquadCommandRegister,
  actions: AllyDebugActions,
): void {
  const change = (id: string, apply: () => void): string => {
    try {
      apply();
      actions.changed(id);
      return `Zmieniono rozwój sojusznika: ${id}.`;
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };
  register('ally xp', 'ally xp <id> <n>', ([id, value, ...extra]) => {
    if (!id || !value || extra.length)
      return 'Użycie: ally xp <id> <liczba całkowita ≥ 0>';
    return change(id, () => actions.addXp(id, Number(value)));
  });
  register(
    'ally gear',
    'ally gear <id> <gearId|none>',
    ([id, gear, ...extra]) => {
      if (!id || !gear || extra.length)
        return 'Użycie: ally gear <id> <gearId|none>';
      return change(id, () => actions.equip(id, gear === 'none' ? null : gear));
    },
  );
}

/** Kopia na czas sceny. Komendy inspekcji walki nie zapisują zmian w kryjówce. */
export class SceneAllyProgress {
  private rows: Rows;

  constructor(rows: Rows = {}) {
    this.rows = structuredClone(rows);
  }

  replace(rows: Rows): void {
    this.rows = structuredClone(rows);
  }

  get(id: string) {
    return this.rows[id];
  }

  query() {
    return queryAllyProgress(this.rows);
  }

  register(
    register: SquadCommandRegister,
    refresh: (id: string) => void,
  ): void {
    registerAllyProgressCommands(register, {
      addXp: (id, value) => addAllyXp(this.rows, id, value),
      equip: (id, gear) => setAllyGear(this.rows, id, gear),
      changed: refresh,
    });
  }
}
