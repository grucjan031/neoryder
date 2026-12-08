import { describe, expect, it } from 'vitest';
import { enemyDefinitions } from '../../src/enemies/registry';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';

describe('boss2 — Złomowisko Kurogane Arms', () => {
  it('jest pokojem bossa ze Złomiarzem w puli bossów obu sektorów', () => {
    const room = roomDefinitions.get('boss2')!;
    expect(room.type).toBe('boss');
    expect(room.bossEnemy).toBe('scrapMech');
    for (const sector of [kuroganeSector, bulwarSector])
      expect(sector.roomPools?.boss).toContain('boss2');
  });

  it('Złomiarz: wolny mech z ciężkimi pociskami, rojem, robotami i awarią', () => {
    const mech = enemyDefinitions.get('scrapMech')!;
    expect(mech.kind).toBe('boss');
    expect(mech.boss?.view).toBe('scrapMech');
    expect(mech.moveSpeed).toBeLessThan(2);
    const kinds = new Set(
      mech.boss!.phases.flatMap((p) => p.patterns.map((x) => x.kind)),
    );
    for (const kind of ['fan', 'slam', 'summon', 'swarm', 'malfunction'])
      expect(kinds.has(kind as never)).toBe(true);
    for (const pattern of mech.boss!.phases.flatMap((p) => p.patterns)) {
      if (pattern.kind === 'fan') {
        expect(pattern.projectileSpeed).toBeLessThan(12);
        expect(pattern.damage).toBeGreaterThanOrEqual(20);
        expect(pattern.explode).toBeDefined();
      }
      if (pattern.kind === 'swarm')
        expect(
          enemyDefinitions.get(pattern.enemyId)?.drone?.kamikaze,
        ).toBeDefined();
      if (pattern.kind === 'summon')
        expect(enemyDefinitions.get(pattern.enemyId)?.drone?.look).toBe(
          'scrapBot',
        );
    }
    expect(
      enemyDefinitions.get('kamikazeDrone')!.projectileDamage,
    ).toBeLessThan(10);
  });

  it('spawny, start gracza i boss leżą w polu walki', () => {
    const room = roomDefinitions.get('boss2')!;
    for (const p of [room.playerSpawn, ...room.spawnPoints]) {
      expect(Math.abs(p.x)).toBeLessThan(20);
      expect(Math.abs(p.z)).toBeLessThan(20);
    }
  });
});
