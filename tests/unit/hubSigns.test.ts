import { describe, expect, it } from 'vitest';
import type { Mesh, MeshBasicMaterial } from 'three';
import hideout from '../../src/data/hub/hideout.json';
import expansion from '../../src/data/hub/expansion.json';
import english from '../../src/data/i18n/en/hub/hideout.json';
import englishExpansion from '../../src/data/i18n/en/hub/expansion.json';
import { buildHubSign } from '../../src/render/signs/hubSign';
import { HubSigns } from '../../src/render/signs/hubSigns';
import { signFontHas, tubeText } from '../../src/render/signs/signGlyphs';
import { HUB_SIGN_ICONS, HUB_SIGN_STYLES } from '../../src/world/hubSignSchema';
import { loadHubLayout } from '../../src/world/hubSchema';

const layout = loadHubLayout(hideout);
const spec = {
  text: 'ŻÓŁĆ',
  size: { w: 2, h: 0.5 },
  color: '#ffae1a',
} as const;

describe('szyldy kryjówki', () => {
  it('każda stacja ma jeden szyld z własnym rodzajem lub piktogramem', () => {
    const looks = layout.stations.map(({ id, sign }) => {
      expect(sign?.icon, id).toBeDefined();
      return `${sign!.style}/${sign!.icon}`;
    });
    expect(new Set(looks).size).toBe(layout.stations.length);
  });

  it('napisy PL i EN mają wszystkie znaki kroju, a neonowe także rurki', () => {
    const texts = [
      ...hideout.stations.map(({ label }) => label),
      ...hideout.neonTexts.map(({ text }) => text),
      ...english.stations.map(({ label }) => label),
      ...english.neonTexts.map(({ text }) => text),
      ...[...expansion.pieces, ...englishExpansion.pieces].flatMap(
        (piece) =>
          (piece as { neonTexts?: { text: string }[] }).neonTexts?.map(
            ({ text }) => text.replace(/\{\w+\}/g, '10'),
          ) ?? [],
      ),
    ];
    for (const text of texts) expect(signFontHas(text), text).toBe(true);
    const tubes = [
      ...hideout.stations.flatMap(({ sign, label }, i) =>
        sign.style === 'tube' ? [label, english.stations[i]!.label] : [],
      ),
      ...hideout.neonTexts.flatMap(({ style, text }, i) =>
        style === 'tube' ? [text, english.neonTexts[i]!.text] : [],
      ),
    ];
    expect(tubes.length).toBeGreaterThan(0);
    for (const text of tubes) expect(tubeText(text), text).not.toBeNull();
  });

  it.each(HUB_SIGN_STYLES)(
    'rodzaj %s mieści się w obrysie i nie ma błędnych liczb',
    (style) => {
      const { solid, glow } = buildHubSign({ ...spec, style, icon: 'gear' });
      const points = [...solid.position, ...glow.position];
      expect(points.length).toBeGreaterThan(0);
      expect(points.every(Number.isFinite)).toBe(true);
      const xs = points.filter((_, i) => i % 3 === 0);
      expect(Math.max(...xs.map(Math.abs))).toBeLessThan(1.05);
      // Budżet: szyld ma być tańszy niż mebel.
      expect(solid.triangles + glow.triangles).toBeLessThan(3200);
    },
  );

  it('każdy piktogram daje geometrię', () => {
    for (const icon of HUB_SIGN_ICONS) {
      const plain = buildHubSign({ ...spec, style: 'enamel' });
      const own = buildHubSign({ ...spec, style: 'enamel', icon });
      expect(own.solid.triangles, icon).toBeGreaterThan(plain.solid.triangles);
    }
  });

  it('sąsiednie szyldy dzielą siatki, a migoczący ma własne i gaśnie z zasilaniem', () => {
    const at = (x: number) => ({ position: { x, y: 2, z: 1 }, yaw: 0 });
    const signs = new HubSigns([
      { ...spec, style: 'channel', name: 'a', ...at(1) },
      { ...spec, style: 'channel', name: 'b', ...at(4) },
      {
        ...spec,
        style: 'channel',
        name: 'c',
        ...at(6),
        flicker: { pattern: 'buzz' },
      },
    ]);
    expect(signs.root.children).toHaveLength(6);
    signs.update(0.8, (name) => (name === 'c' ? 0.5 : 1));
    const level = (name: string) =>
      (signs.root.getObjectByName(name) as Mesh<never, MeshBasicMaterial>)
        .material.color.r;
    expect(level('signs:0,0:glow')).toBeCloseTo(0.8);
    expect(level('c:glow')).toBeCloseTo(0.4);
    signs.dispose();
    expect(signs.root.children).toHaveLength(0);
  });
});
