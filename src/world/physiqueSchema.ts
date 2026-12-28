import { z } from 'zod';

const finite = z.number().finite();

/** Proporcje ciała względem manekina `npc_civilian.glb`; `belly` i `bust` to wypukłość w metrach. */
export const physiqueSchema = z
  .object({
    shoulders: finite.min(0.75).max(1.15).optional(),
    arms: finite.min(0.65).max(1.2).optional(),
    chest: finite.min(0.8).max(1.2).optional(),
    waist: finite.min(0.75).max(1.35).optional(),
    hips: finite.min(0.85).max(1.3).optional(),
    legs: finite.min(0.75).max(1.2).optional(),
    belly: finite.min(0).max(0.1).optional(),
    bust: finite.min(0).max(0.05).optional(),
  })
  .strict();
