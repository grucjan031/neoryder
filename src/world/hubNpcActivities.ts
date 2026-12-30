import { z } from 'zod';
import data from '../data/hub/npcActivities.json';
import type { HubNpcDef } from './hubSchema';

const number = z.number().finite();
const angle = number.min(-90).max(90);
// Nadgarstek w cm względem miejsca NPC na podłodze, potem kierunek palców.
const hand = z
  .tuple([number, number, number, number, number, number])
  .refine(([, , , x, y, z]) => x !== 0 || y !== 0 || z !== 0)
  .nullable();
const key = z.tuple([
  number.nonnegative(),
  z.tuple([angle, angle, angle, angle]),
  hand,
  hand,
]);

export const npcActivitySchema = z
  .object({
    id: z.string().regex(/^[a-z][a-zA-Z]+$/),
    seated: z.boolean(),
    maxTurnRad: number
      .positive()
      .max(Math.PI / 2)
      .optional(),
    durationS: number.positive(),
    keys: z.array(key).min(3),
  })
  .strict()
  .refine(
    ({ durationS, keys }) =>
      keys.every(
        ([time], i) =>
          time < durationS && (i === 0 ? time === 0 : time > keys[i - 1]![0]),
      ),
    'Klucze muszą rosnąć od zera do czasu krótszego niż pętla',
  );

export type NpcActivity = z.infer<typeof npcActivitySchema>;
const activities = z.record(z.string().min(1), npcActivitySchema).parse(data);

export function npcActivity(def: HubNpcDef): NpcActivity | undefined {
  const activity = activities[def.id];
  if (
    !activity ||
    def.route ||
    def.rifle ||
    def.typing ||
    def.asleep ||
    def.lying ||
    def.bedRest
  )
    return;
  const clip = def.animation ?? 'Idle_Loop';
  const compatible = activity.seated
    ? clip === 'Sitting_Idle_Loop' || clip === 'Sitting_Talking_Loop'
    : clip === 'Idle_Loop' || clip === 'Idle_Talking_Loop';
  return compatible ? activity : undefined;
}
