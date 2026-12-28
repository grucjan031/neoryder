import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import art from '../../src/data/ui/missionArt.json';
import { missionArt } from '../../src/ui/missionArt';
import { missionDefinitions } from '../../src/world/missions';

it('każda misja ma własny obraz, a pliki istnieją', () => {
  const missions = [...missionDefinitions.keys()].map((id) => missionArt(id));
  expect(missions).not.toContain(null);
  expect(new Set(missions).size).toBe(missions.length);
  const missing = Object.keys(art).filter(
    (id) => !existsSync(`public${missionArt(id)}`),
  );
  expect(missing).toEqual([]);
});
