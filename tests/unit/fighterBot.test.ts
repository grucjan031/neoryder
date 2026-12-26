import { describe, expect, it } from 'vitest';
import { fighterKits, kitMeta } from '../../src/bot/fighter/kit';
import { PATHS } from '../../src/bot/fighter/profile';
import { runFight, type FightConfig } from '../../src/bot/fighter/runFight';

const config: FightConfig = {
  path: 'gunner',
  skill: 'good',
  level: 1,
  threat: 0,
  sector: 'kurogane',
  difficulty: 'hard',
  seed: 'walka-test',
};

describe('bot walki w runie (balance:run)', () => {
  it('buduje zapis dla każdej ścieżki i poziomu z prawdziwych danych postępu', () => {
    for (const path of PATHS)
      for (const level of Object.keys(fighterKits.threatByLevel).map(Number)) {
        const meta = kitMeta(path, level, fighterKits.threatByLevel[level]!);
        expect(meta.loadout.powers.length).toBeGreaterThan(0);
        expect(meta.talents.length > 0).toBe(level > 1);
      }
  });

  it('ten sam seed daje ten sam run co do trafienia', async () => {
    const strip = ({ rooms, ...rest }: Awaited<ReturnType<typeof runFight>>) =>
      JSON.stringify({
        ...rest,
        rooms: rooms.map((room) => ({ ...room, stepMs: 0, stepMaxMs: 0 })),
      });
    const first = await runFight(config);
    expect(first.outcome).not.toBe('error');
    expect(first.rooms.length).toBeGreaterThan(0);
    expect(strip(await runFight(config))).toBe(strip(first));
  }, 180_000);
});
