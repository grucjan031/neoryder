import { describe, expect, it } from 'vitest';
import { enemyDefinitions } from '../../src/enemies/registry';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import {
  SimulationVoid,
  hexTilesWithin,
} from '../../src/render/simulationVoid';

describe('boss1 — Wnętrze symulacji', () => {
  it('jest pokojem bossa z Wzorcem i oprawą symulacji', () => {
    const room = roomDefinitions.get('boss1')!;
    expect(room.type).toBe('boss');
    expect(room.bossEnemy).toBe('paragon');
    expect(room.theme).toBe('simulation');
    expect(room.simulation?.arenaRadiusM).toBeGreaterThan(10);
    expect(enemyDefinitions.get('paragon')?.kind).toBe('boss');
  });

  it('runy losują bossa tylko z map bossX, bossRoom zostaje dla misji', () => {
    for (const sector of [kuroganeSector, bulwarSector])
      for (const id of sector.roomPools?.boss ?? [])
        expect(id).toMatch(/^boss\d+$/);
    expect(roomDefinitions.get('bossRoom')?.type).toBe('boss');
  });

  it('punkty spawnu i start gracza leżą wewnątrz areny', () => {
    const room = roomDefinitions.get('boss1')!;
    const radius = room.simulation!.arenaRadiusM;
    for (const p of [room.playerSpawn, ...room.spawnPoints])
      expect(Math.hypot(p.x, p.z)).toBeLessThan(radius - 2);
  });

  it('render pustki działa bez WebGL i reaguje na fazy', () => {
    const view = new SimulationVoid({
      arenaRadiusM: 20,
      hexRadiusM: 1.25,
      floorY: 0,
      portal: { x: 0, y: 1.5, z: 20 },
    });
    expect(hexTilesWithin(20, 1.25)).toBeGreaterThan(200);
    view.setPhase(1, 0, -8);
    view.ripple(0, 0, 1, 0.5);
    view.setBoss({ x: 0, y: 0, z: -8 });
    view.setBoss({ x: 10, y: 0, z: 5 });
    for (let i = 0; i < 120; i++) view.update(1 / 60);
    view.derez(0, 0);
    view.update(1 / 60);
    view.dispose();
  });
});
