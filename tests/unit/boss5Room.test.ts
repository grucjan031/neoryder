import { describe, expect, it } from 'vitest';
import room from '../../src/data/rooms/boss5.json';
import { roomSchema } from '../../src/world/roomSchema';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import { enemyDefinitions } from '../../src/enemies/registry';
import { weatherDefinitions } from '../../src/render/weatherSchema';
import { tuning } from '../../src/core/tuning';
import {
  domeHeight,
  rimRadius,
  summitHeight,
} from '../../src/render/mountainLayout';
import { MountainPanorama } from '../../src/render/mountainPanorama';

describe('boss5 — dziki szczyt', () => {
  it('parsuje się schematem, boss to Kane, jest w pulach obu sektorów', () => {
    const parsed = roomSchema.parse(room);
    expect(parsed.type).toBe('boss');
    expect(parsed.bossEnemy).toBe('kane');
    expect(enemyDefinitions.get('kane')?.kind).toBe('boss');
    expect(roomDefinitions.get('boss5')?.theme).toBe('summit');
    for (const sector of [kuroganeSector, bulwarSector])
      expect(sector.roomPools?.boss).toContain('boss5');
    expect(
      weatherDefinitions.get(parsed.weather!)?.lighting?.panoramaKind,
    ).toBe('mountain');
  });

  it('gracz i boss stoją na podłodze, w obrębie ściany areny i poza osłonami', () => {
    const parsed = roomSchema.parse(room);
    const boss = parsed.props!.find((p) => p.kind === 'bossSpawn')!.position;
    for (const p of [parsed.playerSpawn, boss]) {
      expect(p.y ?? 0).toBe(0);
      const r = Math.hypot(p.x, p.z);
      expect(r).toBeLessThan(rimRadius(Math.atan2(p.x, -p.z), 25.5) - 2);
      for (const b of parsed.blocks) {
        if (b.size.y < 1.5 || b.position.y < 0.2) continue;
        const reach = Math.hypot(b.size.x, b.size.z) / 2 + 0.6;
        expect(
          Math.hypot(b.position.x - p.x, b.position.z - p.z),
        ).toBeGreaterThan(reach);
      }
    }
  });

  it('ma co najmniej 6 wysokich osłon w polu walki', () => {
    const tall = room.blocks.filter(
      (b) =>
        b.size.y >= 2 &&
        b.size.y < 8 &&
        Math.hypot(b.position.x, b.position.z) < 21,
    );
    expect(tall.length).toBeGreaterThanOrEqual(6);
  });

  it('tylko natura: bez świateł, szyldów i budowli', () => {
    const parsed = roomSchema.parse(room);
    expect(parsed.lights ?? []).toHaveLength(0);
    expect(parsed.signs ?? []).toHaveLength(0);
    for (const d of parsed.decor ?? [])
      expect(d.model).toMatch(/^nat_(tor|ledge|boulder|scree|drift|pine)/);
  });

  it('dekoracje stoją na kopule szczytu (generator = panorama)', () => {
    for (const d of room.decor) {
      const y = d.position.y;
      expect(
        Math.abs(y - (domeHeight(d.position.x, d.position.z) - 0.04)),
      ).toBeLessThan(0.02);
    }
  });

  it('kopuła łączy się ze zboczem, które opada do chmur; miasto stoi w jednym wycinku horyzontu', () => {
    const t = tuning.mountain;
    expect(summitHeight(0, 10)).toBe(0);
    const edge = rimRadius(Math.PI, t.rimApothemM);
    expect(summitHeight(0, edge)).toBeCloseTo(domeHeight(0, edge), 3);
    expect(summitHeight(0, edge + 200)).toBeLessThan(t.cloudSeaY);
    const enabled = tuning.render.panoramaEnabled;
    tuning.render.panoramaEnabled = 1;
    const panorama = new MountainPanorama('boss5', 0);
    panorama.sync(1 / 60);
    tuning.render.panoramaEnabled = enabled;
    for (const name of [
      'mountain-terrain',
      'mountain-ground',
      'mountain-grass',
      'mountain-city-band-near',
      'mountain-city-band-far',
      'mountain-sky-dome',
    ])
      expect(panorama.getObjectByName(name)).toBeDefined();
    panorama.dispose();
  });
});
