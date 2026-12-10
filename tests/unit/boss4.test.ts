import { describe, expect, it } from 'vitest';
import { enemyDefinitions } from '../../src/enemies/registry';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import {
  SimulationVoid,
  outlineDistance,
} from '../../src/render/simulationVoid';
import { infernexPose } from '../../src/render/infernexPose';
import type { EnemySnapshot } from '../../src/enemies/types';

describe('boss4 — Zainfekowana symulacja', () => {
  it('jest pokojem bossa z Infernexem w pulach obu sektorów', () => {
    const room = roomDefinitions.get('boss4')!;
    expect(room.type).toBe('boss');
    expect(room.bossEnemy).toBe('infernex');
    expect(room.simulation?.variant).toBe('infected');
    expect(enemyDefinitions.get('infernex')?.kind).toBe('boss');
    for (const sector of [kuroganeSector, bulwarSector])
      expect(sector.roomPools?.boss).toContain('boss4');
  });

  it('każdy zadający obrażenia atak Infernexa podpala', () => {
    const boss = enemyDefinitions.get('infernex')!.boss!;
    for (const phase of boss.phases)
      for (const pattern of phase.patterns) {
        if (pattern.kind === 'swarm') continue;
        const burns =
          ('burnS' in pattern && !!pattern.burnS) ||
          ('statuses' in pattern &&
            !!pattern.statuses?.some((s) => s.id === 'burning'));
        expect(burns, `${pattern.kind}`).toBe(true);
      }
    expect(enemyDefinitions.get('infernexSpore')?.drone?.kamikaze?.burnS).toBe(
      3,
    );
  });

  it('pola wysuwanych filarów leżą na arenie, z dala od startu gracza i spawnu bossa', () => {
    const room = roomDefinitions.get('boss4')!;
    const sim = room.simulation!;
    expect(sim.outline).toBe('hex');
    expect(sim.risers!.cells.length).toBeGreaterThan(50);
    for (const c of [...sim.risers!.cells, ...(sim.columns ?? [])]) {
      expect(outlineDistance(c.x, c.z, 'hex')).toBeLessThan(sim.arenaRadiusM);
      expect(
        Math.hypot(c.x - room.playerSpawn.x, c.z - room.playerSpawn.z),
      ).toBeGreaterThan(2);
      expect(Math.hypot(c.x, c.z + 8)).toBeGreaterThan(3);
    }
  });

  it('wariant zainfekowany i bryła wirusa liczą się bez WebGL', () => {
    const view = new SimulationVoid({
      arenaRadiusM: 22,
      hexRadiusM: 1.25,
      floorY: 0,
      variant: 'infected',
      outline: 'hex',
      riserCount: 2,
      columns: [{ x: 0, z: 3.75, heightM: 3.2 }],
    });
    view.setRisers([{ x: 2, z: 0, heightM: 3.2, level: 0.5, warn: 0.3 }]);
    view.update(1 / 60);
    view.dispose();
    const base = {
      state: 'telegraph',
      stateTimeS: 0.9,
      speed: 0,
      attack: { kind: 'charge', telegraphS: 1, recoveryS: 0.5 },
    } as unknown as EnemySnapshot;
    expect(infernexPose(base, 0).ball).toBeGreaterThan(0.9);
    const idle = infernexPose({ ...base, state: 'idle', attack: undefined }, 0);
    expect(idle.ball).toBe(0);
  });
});
