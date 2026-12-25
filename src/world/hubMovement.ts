import { z } from 'zod';
import movementData from '../data/hub/movement.json';

const count = z.number().int().nonnegative();
export const hubMovementSchema = z
  .object({
    /** Ludzie w Kamiennej na początku gry. */
    base: count.positive(),
    perPlayerLevel: count,
    perHideoutLevel: count,
    perMission: count,
    /** Etapy rozwoju Kamiennej Dolnej, rosnąco po liczbie ludzi. */
    stages: z
      .array(
        z.object({ id: z.string().regex(/^[a-z]+$/), from: count }).strict(),
      )
      .min(1),
  })
  .strict()
  .superRefine(({ stages }, ctx) => {
    stages.forEach(({ from }, i) => {
      if (i === 0 ? from !== 0 : from <= stages[i - 1]!.from)
        ctx.addIssue({
          code: 'custom',
          path: ['stages', i, 'from'],
          message: 'Progi etapów rosną, a pierwszy zaczyna się od zera.',
        });
    });
  });
export type HubMovement = z.infer<typeof hubMovementSchema>;
export const hubMovement = hubMovementSchema.parse(movementData);

export interface MovementProgress {
  /** Poziom gracza, od 1. */
  playerLevel: number;
  /** Poziom kryjówki, 1–10. */
  hideoutLevel: number;
  /** Ukończone misje kampanii. */
  missions: number;
}

/** Stan osobowy ruchu: ilu ludzi jest teraz w Kamiennej. Jedna liczba steruje tłumem, sprzętem i tablicą. */
export function movementHeadcount(
  { playerLevel, hideoutLevel, missions }: MovementProgress,
  rules: HubMovement = hubMovement,
): number {
  return (
    rules.base +
    rules.perPlayerLevel * Math.max(0, Math.floor(playerLevel) - 1) +
    rules.perHideoutLevel * Math.max(0, Math.floor(hideoutLevel) - 1) +
    rules.perMission * Math.max(0, Math.floor(missions))
  );
}

/** Numer etapu (od 1) dla stanu osobowego. */
export const movementStage = (
  headcount: number,
  rules: HubMovement = hubMovement,
): number =>
  Math.max(1, rules.stages.filter(({ from }) => headcount >= from).length);
