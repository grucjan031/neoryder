import { z } from 'zod';

/** Liczniki Kataklizmu, Awatara i Arsenału Iskry: przechodzą między pokojami i zapisują się w stanie runu. */
export const perkCountersSchema = z.object({
  /** Spelle od ostatniego Kataklizmu. */
  casts: z.number().int().nonnegative(),
  /** Energia wydana od ostatniego Awatara. */
  spentEnergy: z.number().finite().nonnegative(),
  /** Zabójstwa od ostatniego strzału Arsenału; pełna liczba = ładunek czeka. */
  sparkKills: z.number().int().nonnegative(),
});
export type PerkCounters = z.infer<typeof perkCountersSchema>;

export const emptyPerkCounters = (): PerkCounters => ({
  casts: 0,
  spentEnergy: 0,
  sparkKills: 0,
});
