import { z } from 'zod';
import data from '../../data/balance/fighterBot.json';

const positive = z.number().finite().positive();
const chance = z.number().min(0).max(1);
/** Ograniczenia człowieka: reakcja, celność, trafność decyzji. Opis pól: docs/systems/bot.md. */
const skillSchema = z.object({
  reactionS: positive,
  decideS: positive,
  turnDegS: positive,
  aimErrorDeg: positive,
  aimDriftS: positive,
  settleS: positive,
  headChance: chance,
  parryChance: chance,
  parryErrorS: positive,
  blockChance: chance,
  dodgeChance: chance,
  zoneChance: chance,
  rearNoticeS: positive,
  coverHp: chance,
  coverChance: chance,
  waitContactS: positive,
  strafeFlipS: positive,
  spellDelayS: positive,
  heatStop: chance,
  healHp: chance,
  leadSkill: chance,
});
const styleSchema = z.object({
  nearM: z.number().nonnegative(),
  farM: positive,
  held: z.enum(['blade', 'gun']),
});
export type FighterSkill = z.infer<typeof skillSchema>;
export type FighterStyle = z.infer<typeof styleSchema>;
export const SKILLS = ['average', 'good'] as const;
export const PATHS = ['resonance', 'gunner', 'blade'] as const;
export type SkillId = (typeof SKILLS)[number];
export type PathId = (typeof PATHS)[number];

const parsed = z
  .object({
    skills: z.record(z.enum(SKILLS), skillSchema),
    styles: z.record(z.enum(PATHS), styleSchema),
  })
  .parse(data);
export const fighterSkills = parsed.skills;
export const fighterStyles = parsed.styles;
