import { describe, expect, it } from 'vitest';
import room from '../../src/data/rooms/boss6.json';
import bounds from '../../src/data/render/mapModelBounds.json';
import { roomSchema } from '../../src/world/roomSchema';
import { roomDefinitions } from '../../src/world/rooms';
import { bulwarSector, kuroganeSector } from '../../src/world/sectors';
import { weatherDefinitions } from '../../src/render/weatherSchema';
import { enemyDefinitions } from '../../src/enemies/registry';
import { themeDefinitions } from '../../src/render/themes';

/** Czerwień (wrogowie), cyan (gracz) i magenta (Rezonans) są zastrzeżone: nasycony odcień w tych zakresach. */
function reserved(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  );
  const max = Math.max(r!, g!, b!),
    min = Math.min(r!, g!, b!);
  if (max === 0 || (max - min) / max < 0.45) return false;
  const d = max - min;
  let h =
    max === r
      ? ((g! - b!) / d) % 6
      : max === g
        ? (b! - r!) / d + 2
        : (r! - g!) / d + 4;
  h = (h * 60 + 360) % 360;
  return h < 18 || h > 290 || (h > 170 && h < 200);
}

describe('boss6 — jaskinia Twina', () => {
  it('parsuje się schematem, boss to Twin, jest w pulach obu sektorów', () => {
    const parsed = roomSchema.parse(room);
    expect(parsed.type).toBe('boss');
    expect(parsed.bossEnemy).toBe('twin');
    expect(enemyDefinitions.get('twin')?.kind).toBe('boss');
    expect(roomDefinitions.get('boss6')?.theme).toBe('cave');
    expect(themeDefinitions.get('cave')).toBeDefined();
    for (const sector of [kuroganeSector, bulwarSector])
      expect(sector.roomPools?.boss).toContain('boss6');
    const weather = weatherDefinitions.get(parsed.weather!);
    expect(weather?.precipitation.kind).toBe('none');
    expect(weather?.lighting?.panoramaEnabled).toBe(false);
  });

  it('gracz i boss stoją na podłodze, z dala od osłon', () => {
    const parsed = roomSchema.parse(room);
    const boss = parsed.props!.find((p) => p.kind === 'bossSpawn')!.position;
    for (const p of [parsed.playerSpawn, boss]) {
      expect(p.y ?? 0).toBe(0);
      for (const b of parsed.blocks) {
        if (b.size.y < 1.5 || b.position.y < 0.2) continue;
        const reach = Math.hypot(b.size.x, b.size.z) / 2 + 0.6;
        expect(
          Math.hypot(b.position.x - p.x, b.position.z - p.z),
        ).toBeGreaterThan(reach);
      }
    }
  });

  it('ma kolumny i stalagmity jako osłony, a środek komory zostaje wolny', () => {
    const cover = room.blocks.filter(
      (b) =>
        b.visible === false &&
        b.size.y >= 1.2 &&
        b.size.y < 12 &&
        Math.hypot(b.position.x, b.position.z) < 15,
    );
    expect(cover.length).toBeGreaterThanOrEqual(10);
    for (const b of cover)
      expect(Math.hypot(b.position.x, b.position.z + 2)).toBeGreaterThan(4.5);
  });

  it('stalaktyty zwisają pod sklepieniem, spadają na dno poza startem bossa i gracza', () => {
    const parsed = roomSchema.parse(room);
    const drops = parsed.mechanisms!.flatMap((m) =>
      m.effects.flatMap((e) => (e.kind === 'mover' ? [e] : [])),
    );
    expect(drops).toHaveLength(3);
    for (const d of drops) {
      expect(d.motion).toBe('drop');
      // Dolny koniec wysoko nad głową; po upadku zostaje osłona wyższa od gracza.
      expect(d.from.y - d.size.y / 2).toBeGreaterThan(6);
      expect(d.to.y + d.size.y / 2).toBeGreaterThan(2);
      expect(Math.hypot(d.to.x, d.to.z + 5)).toBeGreaterThan(4);
      expect(Math.hypot(d.to.x, d.to.z - 18)).toBeGreaterThan(8);
    }
  });

  it('jaskinia jest zamknięta: powłoka skały i ściana kolizji dookoła', () => {
    const parsed = roomSchema.parse(room);
    expect(parsed.decor?.some((d) => d.model === 'cave_shell')).toBe(true);
    const shell = bounds['cave_shell' as keyof typeof bounds] as {
      min: number[];
      max: number[];
    };
    expect(shell.max[1]).toBeGreaterThan(10);
    // Każdy kierunek z środka trafia na wysoki segment ściany (bez dziur w obrysie).
    const walls = parsed.blocks.filter((b) => b.size.y >= 10 && b.size.x < 3);
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const hit = walls.some((b) => {
        const r = Math.hypot(b.position.x, b.position.z);
        const ba = Math.atan2(b.position.x, -b.position.z);
        const d = Math.abs(Math.atan2(Math.sin(ba - a), Math.cos(ba - a)));
        return d * r < b.size.x / 2 + 0.3;
      });
      expect(hit, `kierunek ${i * 5}°`).toBe(true);
    }
  });

  it('wszystkie modele mają obwiednie, światła bez kolorów zastrzeżonych', () => {
    const parsed = roomSchema.parse(room);
    for (const d of parsed.decor ?? []) expect(d.model in bounds).toBe(true);
    for (const l of parsed.lights ?? [])
      expect(reserved(l.color), l.color).toBe(false);
    expect((parsed.lights ?? []).length).toBeLessThanOrEqual(16);
  });
});
