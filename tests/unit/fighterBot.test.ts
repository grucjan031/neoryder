import { describe, expect, it } from 'vitest';
import { fighterKits, kitMeta, type GearKit } from '../../src/bot/fighter/kit';
import { PATHS } from '../../src/bot/fighter/profile';
import { runFight, type FightConfig } from '../../src/bot/fighter/runFight';
import { MetaManager } from '../../src/progression/meta';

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

  it('zakłada ekwipunek typowy dla poziomu i komplet V, a bez opcji nic', () => {
    for (const path of PATHS)
      for (const level of [1, 5, 10, 20, 30]) {
        const worn = (gear?: GearKit) =>
          new MetaManager(kitMeta(path, level, 0, gear)).runGear();
        expect(worn()).toEqual([]);
        expect(worn('typical')).toHaveLength(
          level === 1 ? 0 : level < 10 ? 1 : level < 15 ? 3 : 4,
        );
        expect(worn('max').map((item) => item.rarity)).toEqual([5, 5, 5, 5]);
      }
  });

  it('nowy gracz, który stoi bez ruchu, żyje ponad 2 s od pierwszego trafienia', async () => {
    for (const seed of ['start6', 'start74']) {
      let start = -1;
      let end = 0;
      const { outcome } = await runFight(
        { ...config, path: 'blade', seed, idle: true },
        (_room, _fighter, view, timeS) => {
          if (start < 0 && view.hp < view.maxHp) start = timeS;
          end = timeS;
        },
      );
      expect(outcome).toBe('death');
      expect(end - start).toBeGreaterThan(2);
    }
  }, 60_000);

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
