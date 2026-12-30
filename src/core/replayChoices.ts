import { z } from 'zod';
const id = z.string().max(256);
const optionalId = id.nullish().transform((v) => v ?? undefined);
export const choiceSchemas = {
  selectNode: z.tuple([id]),
  chooseEvent: z.tuple([id]),
  buy: z.tuple([id]),
  reroll: z.tuple([id]),
  next: z.tuple([]),
  chooseReward: z.tuple([optionalId, optionalId]),
  rest: z.tuple([z.enum(['heal', 'upgrade']), optionalId]),
  build: z.tuple([id, optionalId, z.array(id)]),
  implant: z.tuple([optionalId]),
  retry: z.tuple([]),
};
type Name = keyof typeof choiceSchemas;
type Args<K extends Name> = z.output<(typeof choiceSchemas)[K]>;
export const choiceSchema = z
  .object({
    step: z.int().positive(),
    name: z.enum(Object.keys(choiceSchemas) as [Name, ...Name[]]),
    args: z.array(z.union([id, z.array(id), z.null()])).max(3),
  })
  .refine(
    (c) => choiceSchemas[c.name].safeParse(c.args).success,
    'Niepoprawna decyzja w przebiegu.',
  );
export type ReplayChoice = z.infer<typeof choiceSchema>;
export class ReplayChoices {
  private handlers = new Map<Name, (args: ReplayChoice['args']) => void>();
  constructor(
    private record: (choice: Omit<ReplayChoice, 'step'>) => void,
    readonly playback: boolean,
  ) {}
  bind<K extends Name>(name: K, fn: (...args: Args<K>) => void) {
    this.handlers.set(name, (args) =>
      fn(...(choiceSchemas[name].parse(args) as Args<K>)),
    );
    return (...args: Args<K>) => {
      if (this.playback) return;
      this.record({ name, args: args.map((v) => v ?? null) });
      fn(...args);
    };
  }
  play(choice: ReplayChoice) {
    this.handlers.get(choice.name)?.(choice.args);
  }
}
export function replayChoice<K extends Name>(
  choices: ReplayChoices | undefined,
  name: K,
  fn: (...args: Args<K>) => void,
) {
  return choices?.bind(name, fn) ?? fn;
}
