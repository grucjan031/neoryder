import { expect, it } from 'vitest';
import { actPalettesSchema, loadMusic } from '../../src/audio/musicSchema';
import { ambienceSourceSchema } from '../../src/audio/ambienceSchema';
import acts from '../../src/data/audio/acts.json';
import music from '../../src/data/audio/music.json';
import type { MissionDefinition } from '../../src/world/missionSchema';

it('20 misji ma różne sygnatury palety i rodzajów źródeł', () => {
  const palettes = actPalettesSchema.parse(acts);
  const scores = loadMusic(music).loops;
  expect(scores.act1Combat).toBe(scores.combat);
  const levels = import.meta.glob<{ id: string; ambience: unknown[] }>(
    '../../src/data/levels/m*.json',
    { eager: true, import: 'default' },
  );
  const missions = import.meta.glob<MissionDefinition>(
    '../../src/data/missions/m*.json',
    { eager: true, import: 'default' },
  );
  const signatures = new Set<string>();
  for (const mission of Object.values(missions)) {
    const level = Object.values(levels).find((l) => l.id === mission.level);
    const sources = ambienceSourceSchema.array().parse(level?.ambience);
    expect(sources.length).toBeGreaterThanOrEqual(3);
    const kinds = [...new Set(sources.map((s) => s.kind))].sort();
    expect(kinds.length).toBeGreaterThanOrEqual(2);
    const palette = { ...palettes[mission.act], ...mission.music };
    signatures.add(JSON.stringify([palette, kinds]));
  }
  expect(Object.values(missions)).toHaveLength(20);
  expect(signatures.size).toBe(20);
});
