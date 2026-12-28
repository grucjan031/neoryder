import type { EntityId, EventBus } from '../../core/events';
import type { RunState } from '../../core/runTypes';
import type { SectorDefinition } from '../../world/sectorSchema';
import { planTraits } from './plan';
import { trait } from './traitSchema';
import text from '../../data/ui/traits.pl.json';

export function watchTraits(
  bus: EventBus,
  bonus: number,
  addCredits: (amount: number) => void,
  history?: () => {
    state: Readonly<RunState>;
    sector: SectorDefinition;
    forced?: string;
  },
) {
  const counts = new Map<EntityId, number>(),
    seen = new Set<string>();
  const off = [
    bus.on('run_started', () => {
      counts.clear();
      seen.clear();
      if (!history) return;
      const { state, sector, forced } = history();
      if (state.missionId || state.modeId || !state.visited.length) return;
      // Checkpoint odtwarza mapę sprzed wejścia. Ukończone fale można
      // odtworzyć z seeda bez nowego pola w zapisie.
      for (const layer of state.map.layers)
        for (const node of layer) {
          if (!state.visited.includes(node.id)) continue;
          const plan = planTraits(
            sector,
            node,
            state.seed,
            state.threatLevel,
            forced,
          );
          if (plan) for (const key of plan.traits) seen.add(key);
        }
    }),
    bus.on('enemy_trait', ({ id, trait: key, phase }) => {
      if (phase !== 'spawned') return;
      counts.set(id, (counts.get(id) ?? 0) + 1);
      if (seen.has(key)) return;
      seen.add(key);
      const t = trait(key);
      bus.emit('trait_message', {
        text: text.prefix + ': ' + t.name + ' — ' + t.description,
      });
    }),
    bus.on('trait_reinforcement', ({ id }) => counts.set(id, 0)),
    bus.on('entity_despawned', ({ id }) => counts.delete(id)),
  ];
  return {
    credit(id: EntityId) {
      const n = counts.get(id);
      if (n) addCredits(n * bonus);
      return n !== 0;
    },
    dispose() {
      for (const f of off) f();
    },
  };
}
