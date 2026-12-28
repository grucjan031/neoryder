import { describe, expect, it } from 'vitest';
import { Sprite } from 'three';
import hideout from '../../src/data/hub/hideout.json';
import {
  HubStationMarkers,
  STATION_MARKER_COLORS,
} from '../../src/render/hubStationMarkers';
import { GlowQuads } from '../../src/render/city/glowQuads';
import { loadHubLayout } from '../../src/world/hubSchema';

describe('znaczniki stacji kryjówki', () => {
  const layout = loadHubLayout(hideout);
  const floorY = layout.playerSpawn.y;

  // ADR 0006: cyan gracza, czerwień wrogów i magenta Rezonansu.
  const reservedColors = ['#00e5ff', '#e0262b', '#ff2bd6'];

  it('paleta znaczników omija kolory zarezerwowane, a warsztat jest zielony', () => {
    for (const color of Object.values(STATION_MARKER_COLORS))
      expect(reservedColors).not.toContain(color.toLowerCase());
    expect(STATION_MARKER_COLORS.workshop).toBe('#6dff4a');
  });

  it('nieznana stacja używa ciepłej bieli poza kolorami zarezerwowanymi', () => {
    const station = { ...layout.stations[0]!, id: 'unknown' };
    delete station.sign;
    const markers = new HubStationMarkers([station], floorY);
    try {
      const sprite = markers.root.getObjectByName(
        'hub-station-marker:unknown',
      ) as Sprite;
      const color = `#${sprite.material.color.getHexString()}`;
      expect(reservedColors).not.toContain(color);
      expect(color).toBe('#fff1d6');
    } finally {
      markers.dispose();
    }
  });

  it('tworzy znacznik dla każdej stacji, także warsztatu', () => {
    const markers = new HubStationMarkers(layout.stations, floorY);
    const sprites = markers.root.children.filter(
      (child): child is Sprite => child instanceof Sprite,
    );
    expect(sprites.map((sprite) => sprite.name).sort()).toEqual(
      layout.stations.map(({ id }) => `hub-station-marker:${id}`).sort(),
    );
    expect(layout.stations.some(({ id }) => id === 'workshop')).toBe(true);
    markers.dispose();
  });

  it('jest mocniejszy z daleka niż przy stacji', () => {
    const markers = new HubStationMarkers(layout.stations, floorY);
    const workshop = layout.stations.find(({ id }) => id === 'workshop')!;
    const sprite = (): Sprite =>
      markers.root.getObjectByName('hub-station-marker:workshop') as Sprite;
    markers.update(1 / 60, {
      x: workshop.position.x,
      y: 1.6,
      z: workshop.position.z,
    });
    const near = sprite().material.opacity;
    markers.update(1 / 60, {
      x: workshop.position.x + 40,
      y: 1.6,
      z: workshop.position.z,
    });
    const far = sprite().material.opacity;
    expect(far).toBeGreaterThan(near);
    expect(far).toBeCloseTo(1, 5);
    // Przy stacji napis znika: z bliska widać jej szyld, a dwa napisy nachodziły na siebie.
    expect(near).toBe(0);
    expect(far).toBe(1);
    // Z daleka, ale na wprost szyldu: wystarcza szyld.
    markers.update(1 / 60, {
      x: workshop.position.x,
      y: 1.6,
      z: workshop.position.z + 40,
    });
    expect(sprite().material.opacity).toBe(0);
    // Niewidoczny piktogram nie kosztuje wywołania rysowania.
    expect(sprite().visible).toBe(false);
    markers.dispose();
    expect(markers.root.parent).toBeNull();
  });

  it('plamy światła to jedna siatka, a cel przewodnika świeci mocniej', () => {
    const markers = new HubStationMarkers(layout.stations, floorY);
    const pools = markers.root.children.filter(
      (child): child is GlowQuads => child instanceof GlowQuads,
    );
    expect(pools).toHaveLength(1);
    expect(pools[0]!.count).toBe(layout.stations.length);
    const at = layout.stations.findIndex(({ id }) => id === 'missions');
    const viewer = { x: 0, y: 1.6, z: 0 };
    markers.update(0, viewer);
    const idle = pools[0]!.opacityAt(at);
    markers.update(0, viewer, 'missions');
    expect(pools[0]!.opacityAt(at)).toBeGreaterThan(idle);
    expect(pools[0]!.opacityAt(at === 0 ? 1 : 0)).toBe(idle);
    markers.dispose();
  });
});
