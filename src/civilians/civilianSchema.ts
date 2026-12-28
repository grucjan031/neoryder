import { z } from 'zod';

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const positive = z.number().finite().positive();
export const civilianSchema = z.object({
  id: z.string().min(1),
  model: z.string().min(1),
  clothingVariants: z
    .array(
      z.object({
        parts: z.array(z.string().min(1)).min(1),
        coatColor: color,
        pantsColor: color,
        materialColors: z.record(z.string().min(1), color).optional(),
        /** Głowa z `npc_mapy.glb`; zastępuje głowę manekina i części `tv_face`, `tv_crop`, `tv_bun`. */
        face: z
          .string()
          .regex(/^m\d\d$/)
          .optional(),
        accent: z.enum(['#ffae1a', '#6dff4a', '#8a5cff', '#3d7bff', '#fff1d6']),
      }),
    )
    .min(1),
  maxHealth: positive,
  fleeSpeedMps: positive,
  visionRangeM: positive,
  visionAngleDeg: positive.max(360),
  reactionS: z.number().finite().nonnegative(),
  idleClip: z
    .enum(['Idle_Loop', 'Idle_Talking_Loop', 'Dance_Loop'])
    .default('Idle_Loop'),
  /** Wagi usposobienia losowanego dla osoby: ucieczka, ręce w górze, padnięcie na ziemię. */
  reactions: z
    .object({
      flee: z.number().finite().nonnegative(),
      surrender: z.number().finite().nonnegative(),
      prone: z.number().finite().nonnegative(),
    })
    .refine((w) => w.flee + w.surrender + w.prone > 0)
    .default({ flee: 4, surrender: 3, prone: 3 }),
  /**
   * Run20: pijany bezdomny śpi (`Prone_Loop` leżąc, `Cower_Loop` skulony pod ścianą). Hałas lub bliski
   * gracz budzi go z szansą `wakeChance`; obudzony chwiejnie łazi i gapi się, nie rozumiejąc, co się dzieje.
   */
  sleeper: z
    .object({
      clip: z.enum(['Prone_Loop', 'Cower_Loop']),
      wakeChance: z.number().min(0).max(1),
    })
    .optional(),
  /** Ciało (`state: dead`) bez plamy krwi, np. zmarli z wycieńczenia; czerwień jest zarezerwowana dla wrogów. */
  bloodless: z.boolean().optional(),
});
export type CivilianTemper = 'flee' | 'surrender' | 'prone';
export type CivilianDefinition = z.output<typeof civilianSchema>;
const modules = import.meta.glob('../data/civilians/*.json', {
  eager: true,
  import: 'default',
});
export const civilianDefinitions = new Map<string, CivilianDefinition>();
for (const raw of Object.values(modules)) {
  const def = civilianSchema.parse(raw);
  if (civilianDefinitions.has(def.id))
    throw new Error(`Powtórzone id cywila: ${def.id}`);
  civilianDefinitions.set(def.id, def);
}
