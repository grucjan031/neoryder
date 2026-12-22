import { z } from 'zod';
import chronicleData from '../data/hub/chronicle.pl.json';

const text = z.string().trim().min(1);

/** Charaktery pisma: krój, pochylenie i kolor atramentu nadaje `src/ui/chronicle/chronicle.css`. */
export const CHRONICLE_HANDS = [
  'tomasz',
  'wiesia',
  'bajt',
  'mira',
  'ida',
  'iga',
  'szron',
  'wolan',
  'kaja',
  'hela',
  'kuba',
  'ola',
] as const;
const hand = z.enum(CHRONICLE_HANDS);

/** Szkice na marginesie (`src/ui/chronicle/sketches.ts`). */
export const CHRONICLE_SKETCHES = [
  'notebook',
  'masts',
  'container',
  'letter',
  'clock',
  'shoe',
  'folder',
  'paper',
  'sofa',
  'padlock',
  'cups',
  'speaker',
  'coat',
  'tally',
  'barrel',
  'coldbarrel',
  'valve',
  'chair',
  'bulbs',
  'lockparts',
  'hand',
  'pencil',
] as const;
export type ChronicleSketch = (typeof CHRONICLE_SKETCHES)[number];

const entrySchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+$/),
    /** Wpis pojawia się po tej misji; brak = od początku. */
    after: text.optional(),
    hand,
    sketch: z.enum(CHRONICLE_SKETCHES),
    title: text.optional(),
    text: text.max(330),
    signature: text,
    /** Dopiski innych osób, czasem dodane dużo później niż sam wpis. */
    notes: z
      .array(
        z.object({ hand, after: text.optional(), text: text.max(90) }).strict(),
      )
      .optional(),
  })
  .strict();
export type ChronicleEntry = z.infer<typeof entrySchema>;

export const chronicleSchema = z
  .object({
    ui: z
      .object({
        title: text,
        label: text,
        labelNew: text,
        prev: text,
        next: text,
        close: text,
        keys: text,
        pageOf: text,
        blank: text,
      })
      .strict(),
    entries: z.array(entrySchema).min(1),
  })
  .strict();

export const hubChronicle = chronicleSchema.parse(chronicleData);

/** Kartki, które są już zapisane, z dopiskami widocznymi na tym etapie kampanii. */
export function chroniclePages(
  entries: readonly ChronicleEntry[],
  completed: ReadonlySet<string>,
): ChronicleEntry[] {
  const shown = ({ after }: { after?: string | undefined }) =>
    after === undefined || completed.has(after);
  return entries
    .filter(shown)
    .map((entry) =>
      entry.notes ? { ...entry, notes: entry.notes.filter(shown) } : entry,
    );
}

/** Ile jest do przeczytania: kartki i dopiski razem, więc nowy dopisek też liczy się jako nowość. */
export const chronicleSize = (pages: readonly ChronicleEntry[]): number =>
  pages.reduce((sum, { notes }) => sum + 1 + (notes?.length ?? 0), 0);
