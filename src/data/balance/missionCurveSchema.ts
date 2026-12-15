import { z } from 'zod';
import data from './missionCurve.json';

export const missionCurveSchema = z
  .strictObject({
    start: z.number().positive(),
    step: z.number().positive(),
    lower: z.number().positive().max(1),
    upper: z.number().min(1),
    breatherLower: z.number().positive(),
    peakUpper: z.number().positive(),
    actGrowth: z.number().gt(1),
    encounterLimit: z.number().positive(),
    breathers: z
      .array(
        z.strictObject({
          mission: z.int().min(1).max(20),
          reason: z.string().trim().min(1),
        }),
      )
      .max(3),
    peaks: z.array(z.literal([6, 13, 20])),
  })
  .refine((c) => {
    const exceptions = [...c.peaks, ...c.breathers.map((b) => b.mission)];
    return (
      new Set(exceptions).size === exceptions.length &&
      c.breatherLower <= c.lower &&
      c.peakUpper >= c.upper
    );
  }, 'Sprawdź zakresy i powtarzające się wyjątki krzywej.');

export const missionCurve = missionCurveSchema.parse(data);
